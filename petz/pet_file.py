"""Strict reader for one Petz 5 adopted-pet file (.pet, version 0xacb0003).

Rehoming (petz/rehoming.py) treats every uploaded pet as hostile input. The
native loader (web/native-pet-save-deserialization.js and the readers it
composes) trusts its counts and lengths: a file with valid checksums but a
huge or negative count makes it allocate or loop without bound. This reader
walks the whole file in the native StreamIn order and accepts only what the
game's own writer produces for a standalone adopted pet: the exact fixed
counts, bounded variable counts and strings, the three section markers, both
checksums, the picture marker, one 108x80 24-bit picture and nothing after it.
A dependent newborn, or a mother whose newborns are stored in her file, is
refused (the game never lets either be returned). web/browser-rehoming-pet-file.js
is the same reader for the browser; tests keep the two in step.

sanitize() rewrites the text the previous owner typed: the owner name (Petz
Profile) is emptied, so the adopting player's own name is offered when they
name the pet; every adopter name in the family tree becomes "Adoption Center";
the profile comment and the saved comment rows are emptied. The pet's own name
and the names of its ancestors stay. The checksums are recomputed and the result is read again.
"""
from __future__ import annotations

import struct

HEADER = 0x330
VERSION = 0x0ACB0003
STATE = b'p.f.magicpetzIII\0'
FAMILY = b'PfMaGiCpEtZIII\0'
PICTURE = b'PFMAGICPETZIII\0'
LNZ_END = b'\xaa\xcc\xbb\x03'
OWNER = b'Adoption Center'
# Bounds well above anything the game writes for one pet.
MAX_LNZ = 65536
MAX_TEXT = 255
MAX_ROWS = 4096
MAX_RECORDS = 1024
MAX_ANCESTRY = 1024
MAX_DEPTH = 64
PICTURE_SIZE = (40 + 108 * 3 * 80, 65536)
FILE_NAME = set(b'\\/:*?"<>|')
FOLDERS = {'Catz': ('cat', 0), 'Dogz': ('dog', 1), 'Pigz': ('pig', None), 'Bunnyz': ('bunny', None)}


class PetFileError(ValueError):
    """The bytes are not a pet file this server or game will accept."""


def _sum16(data):
    return sum(data) & 0xffff


def _cstring(field, label):
    end = field.find(b'\0')
    if end <= 0:
        raise PetFileError(f'{label} is empty or not terminated')
    return field[:end]


def _printable(text, label, *, empty=False):
    if not text and not empty:
        raise PetFileError(f'{label} is empty')
    if any(c < 0x20 or c == 0x7f for c in text):
        raise PetFileError(f'{label} has control characters')


class _Reader:
    def __init__(self, data, position):
        self.data, self.position = data, position

    def take(self, count, label):
        if count < 0 or self.position + count > len(self.data):
            raise PetFileError(f'Truncated {label} at byte {self.position}')
        start = self.position
        self.position += count
        return start

    def int32(self, label):
        return struct.unpack_from('<i', self.data, self.take(4, label))[0]

    def byte(self, label, allowed=None):
        value = self.data[self.take(1, label)]
        if allowed is not None and value not in allowed:
            raise PetFileError(f'Unexpected {label} value {value}')
        return value

    def count(self, label, high, *, low=0, exact=None):
        value = self.int32(label + ' count')
        if exact is not None and value != exact:
            raise PetFileError(f'Unexpected {label} count {value}')
        if not low <= value <= high:
            raise PetFileError(f'Invalid {label} count {value}')
        return value

    def marker(self, expected, label):
        start = self.take(len(expected), label)
        if self.data[start:self.position] != expected:
            raise PetFileError(f'Missing {label} marker at byte {start}')

    def text(self, label, high=MAX_TEXT):
        # A 32-bit length, then that many bytes without a terminator.
        length = self.count(label + ' length', high)
        start = self.take(length, label)
        _printable(self.data[start:self.position], label, empty=True)
        return start - 4, length


def _lnz(reader, label):
    start = reader.position
    end = reader.data.find(b'\0', start, start + MAX_LNZ + 1)
    if end < 0:
        raise PetFileError(f'{label} LnZ is unterminated or too long')
    if any(not (0x20 <= c < 0x7f or c in (9, 10, 13)) for c in reader.data[start:end]):
        raise PetFileError(f'{label} LnZ has characters the game does not write')
    reader.position = end + 1
    reader.marker(LNZ_END, label + ' LnZ end')


def _aggregate(reader):
    # LnzInfo 4c7320: adult and juvenile LnZ, a DWORD, the 0xdc8-byte descriptor, records.
    _lnz(reader, 'adult')
    _lnz(reader, 'juvenile')
    reader.take(4 + 0xdc8, 'appearance fields')
    for _ in range(reader.count('appearance record', MAX_RECORDS)):
        reader.take(2, 'appearance record id')
        reader.text('appearance record', 1024)


def _genome(reader):
    for _ in range(2):
        for alleles in (41, 22, 25):
            reader.count('chromosome', alleles, exact=alleles)
            reader.take(alleles * 15, 'alleles')


def _ancestry(reader, state, depth):
    # AncestryInfo 4ef490: GUID, name, breed, adopter, three DWORDs, flags, two parents.
    if depth > MAX_DEPTH:
        raise PetFileError('Family tree is too deep')
    state['nodes'] += 1
    if state['nodes'] > MAX_ANCESTRY:
        raise PetFileError('Family tree is too large')
    reader.take(16, 'ancestry GUID')
    reader.text('ancestry name')
    reader.text('ancestry breed')
    state['adopters'].append(reader.text('ancestry adopter'))
    reader.take(12, 'ancestry fields')
    reader.byte('ancestry flags', range(4))
    for _ in range(2):
        if reader.byte('ancestry parent', (0, 1)):
            _ancestry(reader, state, depth + 1)


def _indexes(reader):
    reader.take(4 * reader.count('relationship index', MAX_ROWS), 'relationship indexes')


def _petz_info(reader, state):
    # PetzInfo virtual+8 (4db7d0), native-petz-info-reading.js.
    reader.marker(STATE, 'state')
    reader.take(1 + 4 * 8 + 1 + 4 * 8 + 0x960, 'saved state')
    for index in range(9):
        if not 0 <= reader.int32('brain value') <= 100:
            raise PetFileError(f'Saved brain value {index} is out of range')
    reader.take(4, 'post-brain field')
    reader.take(6, 'saved-color fields')
    for size, stride in ((512, 1), (15, 4), (512, 4)):
        reader.count('saved-color', size, exact=size)
        reader.take(size * stride, 'saved colors')
    reader.take(4, 'post-color field')
    reader.marker(STATE, 'appearance')
    _aggregate(reader)
    reader.marker(STATE, 'post-appearance')
    reader.byte('sex', (0, 1))
    reader.byte('spayed flag', (0, 1))
    if reader.byte('dependent flag', (0, 1)):
        raise PetFileError('A dependent newborn is kept with its mother')
    unborn = reader.byte('pregnancy flag', (0, 1))
    for _ in range(reader.count('history', MAX_ROWS)):
        reader.take(8, 'history row')
        for _ in range(2):
            reader.take(4 * reader.count('history value', MAX_ROWS), 'history values')
    reader.take(40 * reader.count('history event', MAX_ROWS), 'history events')
    _genome(reader)
    litter = reader.count('litter', 4)
    if unborn:
        _genome(reader)
        for _ in range(litter):
            _aggregate(reader)
        _ancestry(reader, state, 0)
        reader.take(5, 'pregnancy fields')
    reader.marker(STATE, 'attitude')
    for size in (41, 22):
        reader.count('attitude', size, exact=size)
        reader.take(size * 23, 'attitudes')
    for _ in range(reader.count('sprite association', MAX_ROWS)):
        _indexes(reader)
        reader.take(18, 'sprite association')
    for _ in range(reader.count('goal association', MAX_ROWS)):
        _indexes(reader)
        reader.take(2, 'goal association')
    for label in ('association value', 'association time'):
        reader.take(4 * reader.count(label, MAX_ROWS), label + 's')
    reader.take(33 * reader.count('affinity', MAX_ROWS), 'affinities')
    reader.marker(FAMILY, 'family')
    reader.take(4, 'family field')
    _ancestry(reader, state, 0)
    state['owner'] = reader.text('owner')
    state['comment'] = reader.text('comment', 4096)
    reader.take(4, 'comment field')
    rows = state['rows'] = [reader.position]
    for _ in range(reader.count('comment row', MAX_ROWS)):
        reader.text('comment row', 4096)
        reader.take(4, 'comment row field')
    rows.append(reader.position)
    if reader.byte('offspring flag', (0, 1)):
        raise PetFileError('A mother with dependent newborns cannot be rehomed')
    reader.take(40 + 24 + 13, 'game results')
    for label in ('timed record', 'timed record', 'timed record'):
        reader.take(24 * reader.count(label, MAX_ROWS), label + 's')


def _header(data):
    if len(data) < HEADER:
        raise PetFileError('Truncated pet header')
    version, stored, payload = struct.unpack_from('<IHH', data, 0x318)
    if version != VERSION:
        raise PetFileError('Not a Petz 5 pet file')
    if (_sum16(data[:HEADER]) - data[0x31c] - data[0x31d]) & 0xffff != stored:
        raise PetFileError('Pet header checksum mismatch')
    name = _cstring(data[2:0x102], 'Pet name')
    breed = _cstring(data[0x102:0x202], 'Breed name')
    path = _cstring(data[0x202:0x306], 'Breed path')
    species = struct.unpack_from('<i', data, 0x310)[0]
    if species not in (0, 1):
        raise PetFileError('Unsupported species')
    _printable(name, 'Pet name')
    if len(name) > 64 or FILE_NAME & set(name) or name != name.strip(b' .'):
        raise PetFileError('The pet name cannot be a file name')
    _printable(breed, 'Breed name')
    folder, _, file = path.decode('latin-1').removeprefix('\\Resource\\').partition('\\')
    stem, _, extension = file.rpartition('.')
    kind = FOLDERS.get(folder)
    if (not path.startswith(b'\\Resource\\') or kind is None or kind[0] != extension or stem.encode('latin-1') != breed
            or kind[1] not in (None, species)):
        raise PetFileError('Unexpected breed path')
    return name, breed, species, payload


def read_pet(data, breeds=None):
    """Validate the whole file. Returns its name, breed, species and text spans."""
    if not isinstance(data, (bytes, bytearray)):
        raise PetFileError('Expected pet file bytes')
    data = bytes(data)
    name, breed, species, payload = _header(data)
    if breeds is not None and breed.decode('latin-1') not in breeds:
        raise PetFileError('Unknown breed')
    reader, state = _Reader(data, HEADER), {'nodes': 0, 'adopters': []}
    _petz_info(reader, state)
    end = reader.position
    if _sum16(data[HEADER:end]) != payload:
        raise PetFileError('Pet payload checksum mismatch')
    reader.marker(PICTURE, 'picture')
    size = reader.count('picture', PICTURE_SIZE[1], low=PICTURE_SIZE[0])
    start = reader.take(size, 'picture')
    header = struct.unpack_from('<IiiHHIIiiII', data, start)
    if header[:7] not in ((40, 108, 80, 1, 24, 0, 0), (40, 108, 80, 1, 24, 0, 108 * 3 * 80)) or any(header[9:]):
        raise PetFileError('Unexpected pet picture format')
    if reader.position != len(data):
        raise PetFileError('Unexpected bytes after the pet picture')
    return {'name': name.decode('latin-1'), 'breed': breed.decode('latin-1'), 'species': 'dog' if species else 'cat',
            'payloadEnd': end, 'owner': state['owner'], 'comment': state['comment'],
            'adopters': state['adopters'], 'commentRows': state['rows']}


def sanitize(data, breeds=None):
    """A copy without the previous owner's typed text, read again before it is returned."""
    pet = read_pet(data, breeds)
    end = pet['payloadEnd']
    owner = struct.pack('<i', len(OWNER)) + OWNER
    # Each replacement: (start, old length including its 4-byte length, new bytes).
    edits = [(start, 4 + length, owner) for start, length in pet['adopters']]
    start, length = pet['owner']
    edits.append((start, 4 + length, struct.pack('<i', 0)))
    start, length = pet['comment']
    edits.append((start, 4 + length, struct.pack('<i', 0)))
    first, last = pet['commentRows']
    edits.append((first, last - first, struct.pack('<i', 0)))
    out, at = bytearray(), 0
    for start, length, value in sorted(edits):
        out += data[at:start] + value
        at = start + length
    delta = len(out) - at
    out += data[at:]
    end += delta
    struct.pack_into('<H', out, 0x31e, _sum16(out[HEADER:end]))
    struct.pack_into('<H', out, 0x31c, 0)
    struct.pack_into('<H', out, 0x31c, _sum16(out[:HEADER]))
    result = bytes(out)
    read_pet(result, breeds)
    return result
