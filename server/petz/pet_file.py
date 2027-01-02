"""Strict reader for one Petz 5 adopted-pet file (.pet, version 0xacb0003).

Rehoming (server/petz/rehoming.py) treats every uploaded pet as hostile input. The
native loader (web/petz/native-pet-save-deserialization.js and the readers it
composes) trusts its counts and lengths: a file with valid checksums but a
huge or negative count makes it allocate or loop without bound. This reader
walks the whole file in the native StreamIn order and accepts only what the
game's own writer produces for a standalone adopted pet: the exact fixed
counts, bounded variable counts and strings, the three section markers, both
checksums, the picture marker, one 108x80 24-bit picture and nothing after it.
A dependent newborn, or a mother whose newborns are stored in her file, is
refused (the game never lets either be returned). web/petz/browser-rehoming-pet-file.js
is the same reader for the browser; tests keep the two in step.

sanitize() rewrites the text the previous owner typed: the owner name (Petz
Profile) is emptied (the zero-length text the game writes for no owner name; the
adopting game offers the adopting player's own remembered name whatever a file
holds, native-adoption-rehome.js clearNativeRehomingOwner); every adopter name in
the family tree becomes "unknown", the game's own word for an owner who never
entered a name (string 0x1c02, the Shell's first "Last User Name Entered"), so the
Family Tree names no person and no place as a relative's adopter;
the profile comment and the saved comment rows are emptied. The pet's own name
and the names of its ancestors stay, except that sanitize(blocked=...) replaces a relative's name or breed
text that fails the caller's name check (server/petz/name_filter.py) by "Unknown". The checksums are recomputed and
the result is read again. The pet's own name is the caller's to refuse: read_pet() gives where its family
record repeats it ('ownName') and where the relatives' names and breeds are ('relatives').

sanitize() also repairs, in its copy, three things the game's loader reads without a check but its writer does not
produce (hand-edited pets hold them, and a player's own game accepts them): a sex or spayed byte above 1 becomes 1
(the game reads each as a flag); a saved trait outside 0..100 becomes the nearer of the two, as the trait's own
setter would store it; an LnZ byte the game does not write becomes a space or a question mark (LNZ_WRITTEN). Each
keeps its length. read_pet() refuses all three unless it is asked to note the repairs, so what is stored and handed
to another player always passes the strict reading, here and in the browser.

read_pet() also returns the few facts the Petz Profile shows that a player may see before a pet
changes hands ('facts'), each read where the game's loader reads it: the sex, spayed/neutered and
pregnancy bytes after the appearance, the age (trait 8 of the nine saved traits), and from the pet's
own family record its two dates, the purebred bit and whether it has a first parent (born, not
adopted), and bit 3 of the header's flags (0x314), for which the profile shows no pregnancy line.
'picture' is where the picture block (marker, size, DIB) starts.
"""
from __future__ import annotations

import base64
import struct

from server.petz.species import ENGINE_TYPES, SPECIES

HEADER = 0x330
VERSION = 0x0ACB0003
STATE = b'p.f.magicpetzIII\0'
FAMILY = b'PfMaGiCpEtZIII\0'
PICTURE = b'PFMAGICPETZIII\0'
LNZ_END = b'\xaa\xcc\xbb\x03'
OWNER = b'unknown'
UNKNOWN = b'Unknown'
# Bounds well above anything the game writes for one pet.
MAX_LNZ = 65536
MAX_TEXT = 255
MAX_ROWS = 4096
MAX_RECORDS = 1024
MAX_ANCESTRY = 1024
MAX_DEPTH = 64
PICTURE_SIZE = (40 + 108 * 3 * 80, 65536)
FILE_NAME = set(b'\\/:*?"<>|')
# LnZ text as the game writes it: printable ASCII, tab, CR and LF. The table gives each other byte the one sanitize()
# puts in its place. The game's LnZ readers tell a space from a digit from any other character and read no byte
# from 128 as either, so a vertical tab or a form feed becomes a space and every other byte a question mark: the
# text keeps its length, its lines and how each row is read. Only a name with such a byte (a texture file's) changes.
LNZ_WRITTEN = bytes(c if 0x20 <= c < 0x7f or c in (9, 10, 13) else 0x20 if c in (11, 12) else 0x3f for c in range(256))
# A species' run-time folder: its breed files' ending and, for an engine's own species, the species number a pet
# of it has (the pig and the bunny are taken with either).
FOLDERS = {row['folder']: (row['extension'][1:], None if ('breed' in row or row.get('port')) else ENGINE_TYPES[row['engine']])
           for row in SPECIES}
_FOLDERS_BY_KEY = {name.lower(): kind for name, kind in FOLDERS.items()}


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
    # repairs: None for the strict reading; a list for sanitize(), which takes what the game's loader reads without
    # a check but its writer does not produce, and notes there the bytes to put in its place (start, length, bytes).
    def __init__(self, data, position, repairs=None):
        self.data, self.position, self.repairs = data, position, repairs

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

    def flag(self, label):
        # A byte the game reads as a flag (set when it is not 0) and writes as 0 or 1.
        value = self.byte(label, (0, 1) if self.repairs is None else None)
        if value > 1:
            self.repairs.append((self.position - 1, 1, b'\1'))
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
    text = reader.data[start:end]
    written = text.translate(LNZ_WRITTEN)
    if written != text:
        if reader.repairs is None:
            raise PetFileError(f'{label} LnZ has characters the game does not write')
        reader.repairs.append((start, end - start, written))
    reader.position = end + 1
    reader.marker(LNZ_END, label + ' LnZ end')
    return start, end


_SIRE_BEGIN = b'; reframed-sire-begin'
_SIRE_PREFIX = b'; reframed-sire '
_SIRE_END = b'; reframed-sire-end'


def _format_unborn_sire_block(sire_bytes):
    encoded = base64.b64encode(sire_bytes).decode('ascii')
    lines = ['; reframed-sire-begin']
    for index in range(0, len(encoded), 72):
        lines.append('; reframed-sire ' + encoded[index:index + 72])
    lines.append('; reframed-sire-end')
    return '\r\n'.join(lines).encode('ascii')


def _check_unborn_sire(reader, start, end, state):
    segment = reader.data[start:end]
    if b'reframed-sire' not in segment:
        return
    offset = 0
    block_start = None
    block_end = None
    inside = False
    chunks = []
    for raw_line in segment.splitlines(keepends=True):
        body = raw_line.rstrip(b'\r\n')
        stripped = body.strip(b' \t')
        if not inside:
            if stripped == _SIRE_BEGIN:
                if block_start is not None:
                    raise PetFileError('Duplicate unborn sire block')
                block_start = offset
                inside = True
            elif b'reframed-sire' in stripped:
                raise PetFileError('Malformed unborn sire block')
        else:
            if stripped == _SIRE_END:
                block_end = offset + len(body)
                inside = False
            elif stripped.startswith(_SIRE_PREFIX):
                chunks.append(stripped[len(_SIRE_PREFIX):].strip(b' \t'))
            else:
                raise PetFileError('Malformed unborn sire line')
        offset += len(raw_line)
    if block_start is None or inside or block_end is None:
        raise PetFileError('Malformed unborn sire block')
    joined = b''.join(chunks)
    if not joined or len(joined) % 4 != 0:
        raise PetFileError('Malformed unborn sire encoding')
    try:
        sire_bytes = base64.b64decode(joined, validate=True)
    except ValueError as exc:
        raise PetFileError('Malformed unborn sire encoding') from exc
    sire_reader = _Reader(sire_bytes, 0)
    _genome(sire_reader)
    sire_state = {'nodes': state['nodes'], 'adopters': [], 'relatives': []}
    _ancestry(sire_reader, sire_state, 0)
    state['nodes'] = sire_state['nodes']
    if sire_reader.position != len(sire_bytes):
        raise PetFileError('Unexpected unborn sire bytes')
    state['unborn_sires'].append((start + block_start, start + block_end, sire_bytes, sire_state))


def _aggregate(reader, state=None, *, unborn_slot=False):
    # LnzInfo 4c7320: adult and juvenile LnZ, a DWORD, the 0xdc8-byte descriptor, records.
    adult_start, adult_end = _lnz(reader, 'adult')
    if unborn_slot and state is not None:
        _check_unborn_sire(reader, adult_start, adult_end, state)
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


def _ancestry(reader, state, depth, facts=None):
    # AncestryInfo 4ef490: GUID, name, breed, adopter, three DWORDs, flags, two parents.
    # facts: the pet's own record (native-pet-identity-reading.js readAncestry: +18, +14, +2c, flag bits 30/31, parents +0/+4).
    if depth > MAX_DEPTH:
        raise PetFileError('Family tree is too deep')
    state['nodes'] += 1
    if state['nodes'] > MAX_ANCESTRY:
        raise PetFileError('Family tree is too large')
    reader.take(16, 'ancestry GUID')
    name = reader.text('ancestry name')
    if facts is not None:
        state['ownName'] = name
    else:
        state['relatives'].append(name)
    state['relatives'].append(reader.text('ancestry breed'))
    state['adopters'].append(reader.text('ancestry adopter'))
    first, second, _ = struct.unpack_from('<iii', reader.data, reader.take(12, 'ancestry fields'))
    flags = reader.byte('ancestry flags', range(4))
    for parent in range(2):
        present = reader.byte('ancestry parent', (0, 1))
        if facts is not None and parent == 0:
            # The Petz Profile (4140d0): born when the first parent is known, the date +14 or else +18, the breed named when bit 0 is set.
            facts.update(born=bool(present), date=second or first, purebred=bool(flags & 1))
        if present:
            _ancestry(reader, state, depth + 1)


def _indexes(reader):
    reader.take(4 * reader.count('relationship index', MAX_ROWS), 'relationship indexes')


def _petz_info(reader, state):
    # PetzInfo virtual+8 (4db7d0), native-petz-info-reading.js.
    reader.marker(STATE, 'state')
    reader.take(1 + 4 * 8 + 1 + 4 * 8 + 0x960, 'saved state')
    facts = state['facts'] = {}
    for index in range(9):
        value = reader.int32('brain value')
        if not 0 <= value <= 100:
            if reader.repairs is None:
                raise PetFileError(f'Saved brain value {index} is out of range')
            # The value the trait's own setter (XBrain::SetVal 45b590) would keep.
            value = min(100, max(0, value))
            reader.repairs.append((reader.position - 4, 4, struct.pack('<i', value)))
        if index == 8:
            facts['age'] = value
    reader.take(4, 'post-brain field')
    reader.take(6, 'saved-color fields')
    for size, stride in ((512, 1), (15, 4), (512, 4)):
        reader.count('saved-color', size, exact=size)
        reader.take(size * stride, 'saved colors')
    reader.take(4, 'post-color field')
    reader.marker(STATE, 'appearance')
    _aggregate(reader)
    reader.marker(STATE, 'post-appearance')
    facts['female'] = bool(reader.flag('sex'))
    facts['fixed'] = bool(reader.flag('spayed flag'))
    if reader.byte('dependent flag', (0, 1)):
        raise PetFileError('A dependent newborn is kept with its mother')
    unborn = reader.byte('pregnancy flag', (0, 1))
    facts['pregnant'] = bool(unborn)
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
            _aggregate(reader, state, unborn_slot=True)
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
    _ancestry(reader, state, 0, facts)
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
    # Local Files accepts Windows case differences between a module and its breed string.
    if FILE_NAME & set(breed) or breed != breed.strip(b' ') or breed.endswith(b'.'):
        raise PetFileError('Unexpected breed path')
    folder, _, file = path.decode('latin-1').lower().removeprefix('\\resource\\').partition('\\')
    stem, _, extension = file.rpartition('.')
    kind = _FOLDERS_BY_KEY.get(folder)
    if (not path.lower().startswith(b'\\resource\\') or kind is None or kind[0] != extension or stem != breed.decode('latin-1').lower()
            or kind[1] not in (None, species)):
        raise PetFileError('Unexpected breed path')
    return name, breed, species, payload


def read_pet(data, breeds=None, repairs=None):
    """Validate the whole file. Returns its name, breed, species and text spans. repairs, when a list, is for the
    file a player offers (sanitize() and the upload's first reading): a sex or spayed byte above 1, a saved trait
    outside 0..100 and LnZ bytes the game does not write are then not refused; each is noted there with the bytes
    sanitize() stores in its place. Everything else is checked as always, and the facts returned are the repaired ones."""
    if not isinstance(data, (bytes, bytearray)):
        raise PetFileError('Expected pet file bytes')
    data = bytes(data)
    name, breed, species, payload = _header(data)
    if breeds is not None and breed.decode('latin-1') not in breeds:
        raise PetFileError('Unknown breed')
    reader, state = _Reader(data, HEADER, repairs), {'nodes': 0, 'adopters': [], 'relatives': [], 'unborn_sires': []}
    _petz_info(reader, state)
    state['facts']['noPregnancyLine'] = bool(struct.unpack_from('<I', data, 0x314)[0] & 8)
    end = reader.position
    if _sum16(data[HEADER:end]) != payload:
        raise PetFileError('Pet payload checksum mismatch')
    block = reader.position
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
            'adopters': state['adopters'], 'commentRows': state['rows'], 'facts': state['facts'], 'picture': block,
            'ownName': state['ownName'], 'relatives': state['relatives'], 'unbornSires': state['unborn_sires']}


def _span(data, span):
    return data[span[0] + 4:span[0] + 4 + span[1]].decode('latin-1')


def shared_texts(data, pet):
    """The typed text a sanitized pet still carries: its name, its name in its own family record, then its
    relatives' names and breed texts."""
    extra = [_span(sire_bytes, span) for _, _, sire_bytes, sire_state in pet.get('unbornSires', ())
             for span in sire_state['relatives']]
    return [pet['name'], _span(data, pet['ownName'])] + [_span(data, span) for span in pet['relatives']] + extra


def sanitize(data, breeds=None, blocked=None):
    """A copy without the previous owner's typed text and with the values the game reads but does not write
    repaired (read_pet's repairs), read again strictly before it is returned. blocked(text), when given, names the
    relatives' names and breed texts to replace. The bytes passed in are not changed."""
    repairs = []
    pet = read_pet(data, breeds, repairs)
    end = pet['payloadEnd']
    owner = struct.pack('<i', len(OWNER)) + OWNER
    # Each replacement: (start, old length including its 4-byte length, new bytes). A repair keeps its length.
    edits = repairs + [(start, 4 + length, owner) for start, length in pet['adopters']]
    for block_start, block_end, sire_bytes, sire_state in pet.get('unbornSires', ()):
        sire_edits = [(start, 4 + length, owner) for start, length in sire_state['adopters']]
        if blocked is not None:
            sire_edits += [(start, 4 + length, struct.pack('<i', len(UNKNOWN)) + UNKNOWN)
                           for start, length in sire_state['relatives'] if blocked(_span(sire_bytes, (start, length)))]
        sire_out, sire_at = bytearray(), 0
        for start, length, value in sorted(sire_edits):
            sire_out += sire_bytes[sire_at:start] + value
            sire_at = start + length
        sire_out += sire_bytes[sire_at:]
        replacement = _format_unborn_sire_block(bytes(sire_out))
        merged = False
        for index, (r_start, r_length, r_value) in enumerate(edits):
            if r_start <= block_start and block_end <= r_start + r_length:
                rel_start = block_start - r_start
                rel_end = block_end - r_start
                patched = r_value[:rel_start] + replacement + r_value[rel_end:]
                if len(patched) > MAX_LNZ:
                    raise PetFileError('adult LnZ is unterminated or too long')
                edits[index] = (r_start, r_length, patched)
                merged = True
                break
        if not merged:
            edits.append((block_start, block_end - block_start, replacement))
    start, length = pet['owner']
    edits.append((start, 4 + length, struct.pack('<i', 0)))
    start, length = pet['comment']
    edits.append((start, 4 + length, struct.pack('<i', 0)))
    first, last = pet['commentRows']
    edits.append((first, last - first, struct.pack('<i', 0)))
    if blocked is not None:
        edits += [(start, 4 + length, struct.pack('<i', len(UNKNOWN)) + UNKNOWN) for start, length in pet['relatives'] if blocked(_span(data, (start, length)))]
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
