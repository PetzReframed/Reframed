"""Rehoming server storage (server/petz/rehoming.py) and its strict pet reader (server/petz/pet_file.py).

The pets are built here in the layout the game writes (native-petz-info-reading.js order), so no
saved pet or original installation is needed; the browser check (check_browser_rehoming.py) uploads
pets the game itself made."""
from contextlib import contextmanager
from dataclasses import replace
import base64
import hashlib
import http.client
import json
import os
from pathlib import Path
import struct
import tempfile
import threading
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from server.shared.crash_reports import CrashReportConfig
from server.petz.pet_file import PetFileError, read_pet, sanitize, STATE, FAMILY, PICTURE, LNZ_END
from server.petz.rehoming import (CLAIM_MARGIN, CLAIM_SECONDS, PORTRAIT_MASK_BYTES, RehomingConfig, RehomingRejected, RehomingStore, load_breeds,
                          load_rehoming_config)
from server.shared.server import PetzHTTPServer, handler_for
from tests.petz.built_pets import names

BREEDS = frozenset({'Calico', 'Scottie'})


def pet_name():
    """The built cat's name: the role adopted of tests/petz/test-pets.js ADOPTION_NAMES."""
    return names()['adopted']


def text(value):
    return struct.pack('<i', len(value)) + value


def ancestry(name, adopter, parents=(), dates=(0, 0), flags=0):
    out = os.urandom(16) + text(name) + text(b'Calico') + text(adopter) + struct.pack('<iii', dates[0], dates[1], 0) + bytes([flags])
    for index in range(2):
        out += (b'\1' + parents[index]) if index < len(parents) else b'\0'
    return out


def aggregate(lnz=b'[Species]\n1\n'):
    return lnz + b'\0' + LNZ_END + lnz + b'\0' + LNZ_END + bytes(4 + 0xdc8) + struct.pack('<i', 0)


def genome():
    return b''.join(struct.pack('<i', n) + bytes(15 * n) for n in (41, 22, 25)) * 2


def build_pet(name=None, breed=b'Calico', path=None, species=0, owner=b'Owner Alpha', comment=b'Likes yarn',
              rows=(b'An old note',), lnz=b'[Species]\n1\n', brain=50, dependent=0, offspring=0, unborn=0, litter=0,
              history=0, family=None, picture=None, tail=b'', guid=None, sex=0, fixed=0, age=None):
    """A pet in the game's layout; name (bytes) defaults to pet_name()."""
    name = pet_name().encode('ascii') if name is None else name
    header = bytearray(0x330)
    struct.pack_into('<h', header, 0, 3000)
    header[2:2 + len(name)] = name
    header[0x102:0x102 + len(breed)] = breed
    path = path if path is not None else b'\\Resource\\Catz\\' + breed + b'.cat'
    header[0x202:0x202 + len(path)] = path
    struct.pack_into('<iiI', header, 0x310, species, 0x10000, 0x0ACB0003)
    header[0x320:0x330] = guid or os.urandom(16)
    payload = STATE + bytes(1 + 32 + 1 + 32 + 0x960) + struct.pack('<9i', *([brain] * 8 + [brain if age is None else age])) + bytes(4 + 6)
    payload += struct.pack('<i', 512) + bytes(512) + struct.pack('<i', 15) + bytes(60) + struct.pack('<i', 512) + bytes(2048) + bytes(4)
    payload += STATE + aggregate(lnz) + STATE + bytes([sex, fixed, dependent, unborn])
    payload += struct.pack('<i', history) + b''.join(bytes(8) + struct.pack('<i', 0) * 2 for _ in range(history if 0 <= history < 100 else 0))
    payload += struct.pack('<i', 0) + genome() + struct.pack('<i', litter)
    if unborn:
        payload += genome() + aggregate(lnz) * litter + ancestry(b'Kitten', b'Owner Alpha') + bytes(5)
    payload += STATE + struct.pack('<i', 41) + bytes(41 * 23) + struct.pack('<i', 22) + bytes(22 * 23) + struct.pack('<5i', 0, 0, 0, 0, 0)
    payload += FAMILY + bytes(4) + (family if family is not None else ancestry(name, owner, [ancestry(b'Mother', b'Owner Beta')]))
    payload += text(owner) + text(comment) + bytes(4) + struct.pack('<i', len(rows)) + b''.join(text(r) + bytes(4) for r in rows)
    payload += bytes([offspring]) + bytes(77) + struct.pack('<3i', 0, 0, 0)
    struct.pack_into('<H', header, 0x31e, sum(payload) & 0xffff)
    struct.pack_into('<H', header, 0x31c, sum(header) & 0xffff)
    dib = picture if picture is not None else struct.pack('<IiiHHIIiiII', 40, 108, 80, 1, 24, 0, 25920, 0, 0, 0, 0) + bytes(25920) + bytes(5024)
    return bytes(header) + payload + PICTURE + struct.pack('<i', len(dib)) + dib + tail


def reseal(data):
    """Recompute both checksums of a mutated synthetic pet (payload end found by the picture marker)."""
    data = bytearray(data)
    end = data.rindex(PICTURE)
    struct.pack_into('<H', data, 0x31e, sum(data[0x330:end]) & 0xffff)
    struct.pack_into('<H', data, 0x31c, 0)
    struct.pack_into('<H', data, 0x31c, sum(data[:0x330]) & 0xffff)
    return bytes(data)


class Clock:
    def __init__(self):
        self.now = 1_800_000_000.0

    def __call__(self):
        return self.now


class PetFileTests(unittest.TestCase):
    def test_valid_pet_reads_and_sanitizes(self):
        pet = build_pet()
        self.assertEqual({k: read_pet(pet, BREEDS)[k] for k in ('name', 'breed', 'species')}, {'name': pet_name(), 'breed': 'Calico', 'species': 'cat'})
        clean = sanitize(pet, BREEDS)
        for typed in (b'Owner Alpha', b'Owner Beta', b'Likes yarn', b'An old note'):
            self.assertNotIn(typed, clean)
        self.assertIn(pet_name().encode('ascii'), clean)
        self.assertIn(b'Mother', clean)
        self.assertEqual(clean.count(b'unknown'), 2)  # both adopters; the owner is emptied
        cleaned = read_pet(clean, BREEDS)
        self.assertEqual((cleaned['name'], cleaned['owner'][1], cleaned['comment'][1]), (pet_name(), 0, 0))

    def test_windows_breed_paths_ignore_case_but_still_check_species(self):
        path = b'\\reSOURCE\\cAtZ\\CALICO.CAT'
        self.assertEqual(read_pet(build_pet(path=path), BREEDS)['breed'], 'Calico')
        with self.assertRaises(PetFileError):
            read_pet(build_pet(path=path, species=1), BREEDS)

    def test_pregnant_pet_is_accepted(self):
        read_pet(build_pet(unborn=1, litter=2), BREEDS)

    def test_facts_are_read_where_the_game_reads_them(self):
        # The default synthetic pet: a male with a known first parent (born), no dates, not purebred, age = its ninth trait.
        self.assertEqual(read_pet(build_pet(), BREEDS)['facts'], {'age': 50, 'female': False, 'fixed': False, 'pregnant': False, 'born': True, 'date': 0, 'purebred': False, 'noPregnancyLine': False})
        own = pet_name().encode('ascii')
        adopted = build_pet(sex=1, fixed=1, age=12, family=ancestry(own, b'Owner Alpha', dates=(1_700_000_000, 1_650_000_000), flags=1))
        self.assertEqual(read_pet(adopted, BREEDS)['facts'], {'age': 12, 'female': True, 'fixed': True, 'pregnant': False, 'born': False, 'date': 1_650_000_000, 'purebred': True, 'noPregnancyLine': False})
        flagged = bytearray(adopted); struct.pack_into('<I', flagged, 0x314, 0x10008); self.assertTrue(read_pet(reseal(flagged), BREEDS)['facts']['noPregnancyLine'])
        # The date is +14 (the second value) or, when that is zero, +18 (the first); bit 1 of the flags is not the purebred bit.
        first_only = build_pet(family=ancestry(own, b'x', dates=(1_700_000_000, 0), flags=2))
        self.assertEqual({k: read_pet(first_only, BREEDS)['facts'][k] for k in ('date', 'purebred', 'born')}, {'date': 1_700_000_000, 'purebred': False, 'born': False})
        # A pregnant pet: the facts are the mother's, not those of the unborn litter's family record.
        mother = build_pet(sex=1, unborn=1, litter=1, family=ancestry(own, b'x', dates=(5, 7), flags=1))
        self.assertEqual({k: read_pet(mother, BREEDS)['facts'][k] for k in ('pregnant', 'date', 'purebred', 'born')}, {'pregnant': True, 'date': 7, 'purebred': True, 'born': False})
        # The facts survive the sanitizing copy, and the picture block starts at its marker.
        clean = sanitize(adopted, BREEDS); pet = read_pet(clean, BREEDS)
        self.assertEqual(pet['facts'], read_pet(adopted, BREEDS)['facts']); self.assertEqual(clean[pet['picture']:pet['picture'] + len(PICTURE)], PICTURE)
        self.assertEqual(len(clean) - pet['picture'], len(PICTURE) + 4 + 40 + 25920 + 5024)

    def test_sanitize_repairs_what_the_game_reads_but_does_not_write(self):
        # A hand-edited pet: what the game's loader takes without a check. The strict reading refuses each kind; the
        # sanitized copy holds the repaired value and reads strictly; the bytes passed in are not changed.
        for label, pet in {'sex': build_pet(sex=2), 'spayed': build_pet(fixed=200), 'trait above': build_pet(brain=101),
                           'trait below': build_pet(age=-5), 'lnz control': build_pet(lnz=b'[Species]\x7f\n'),
                           'lnz high': build_pet(lnz=b'[Species]\n1\n;caf\xe9\n'), 'unborn lnz': build_pet(unborn=1, litter=2, lnz=b'[Species]\n\x80\n')}.items():
            with self.subTest(label):
                with self.assertRaises(PetFileError):
                    read_pet(pet, BREEDS)
                read_pet(sanitize(pet, BREEDS), BREEDS)
        traits = 0x330 + len(STATE) + 1 + 32 + 1 + 32 + 0x960
        odd = bytearray(build_pet(sex=7, fixed=255, unborn=1, litter=2, lnz=b'[Species]\n1\n;\xe9\x80\xff\x01\x0b\x0c\x1a\x7f\n'))
        struct.pack_into('<9i', odd, traits, -1, 101, 255, 100000, 0x7fffffff, -0x80000000, 0, 100, 50)
        odd = reseal(odd)
        given = bytearray(odd)
        clean = sanitize(given, BREEDS)
        self.assertEqual(given, odd)
        pet = read_pet(clean, BREEDS)
        self.assertEqual(struct.unpack_from('<9i', clean, traits), (0, 100, 100, 100, 100, 0, 0, 100, 50))
        self.assertEqual({k: pet['facts'][k] for k in ('female', 'fixed', 'age', 'pregnant')}, {'female': True, 'fixed': True, 'age': 50, 'pregnant': True})
        flags = clean.index(STATE, clean.index(STATE, traits) + 1) + len(STATE)
        self.assertEqual(clean[flags:flags + 2], b'\1\1')
        # The pet's two texts and its two unborn kittens' two each: a vertical tab and a form feed are spaces, the rest question marks.
        self.assertEqual(clean.count(b'[Species]\n1\n;????  ??\n\0' + LNZ_END), 6)
        self.assertEqual(sanitize(clean, BREEDS), clean)

    def test_sanitize_leaves_a_pet_the_game_wrote_as_it_did_before(self):
        # Nothing to repair: the copy differs from the file only where the owner's typed text was (from the family
        # record on) and in the two checksums.
        pet = build_pet(sex=1, fixed=1, brain=0, age=100, lnz=b'[Species]\n1\n\t; a note\r\n')
        repairs = []
        read_pet(pet, BREEDS, repairs)
        self.assertEqual(repairs, [])
        clean = sanitize(pet, BREEDS)
        family = pet.index(FAMILY)
        self.assertEqual(clean[:0x31c] + clean[0x320:family], pet[:0x31c] + pet[0x320:family])
        self.assertEqual(sanitize(clean, BREEDS), clean)

    def test_rejected_classes(self):
        pet = build_pet()
        end = pet.rindex(PICTURE)
        family = pet.index(FAMILY)
        cases = {
            'empty': b'', 'garbage': os.urandom(len(pet)), 'png': b'\x89PNG\r\n\x1a\n' + bytes(2000),
            'zip': b'PK\x03\x04' + bytes(2000), 'text': b'hello world' * 200,
            'version': reseal(pet[:0x318] + struct.pack('<I', 0x0ACB0002) + pet[0x31c:]),
            'header checksum': pet[:0x31c] + bytes([pet[0x31c] ^ 1]) + pet[0x31d:],
            'payload checksum': pet[:0x400] + bytes([pet[0x400] ^ 1]) + pet[0x401:],
            'trailing bytes': pet + b'\0',
            'missing picture': pet[:end],
            'picture size': reseal(build_pet(picture=struct.pack('<IiiHHIIiiII', 40, 4000, 4000, 1, 24, 0, 0, 0, 0, 0, 0) + bytes(25920))),
            'picture depth': build_pet(picture=struct.pack('<IiiHHIIiiII', 40, 108, 80, 1, 8, 0, 0, 0, 0, 0, 0) + bytes(25920)),
            'huge count': build_pet(history=0x7fffffff),
            'negative count': build_pet(history=-1),
            'brain range': build_pet(brain=101),
            'long owner': build_pet(owner=b'x' * 300),
            'control text': build_pet(comment=b'bad\x01text'),
            'lnz too long': build_pet(lnz=b'A' * 70000),
            'lnz binary': build_pet(lnz=b'[Species]\x7f\n'),
            'dependent newborn': build_pet(dependent=1),
            'mother of newborns': build_pet(offspring=1),
            'litter count': build_pet(unborn=1, litter=5),
            'path traversal': build_pet(path=b'\\Resource\\Catz\\..\\..\\Calico.cat'),
            'path breed': build_pet(path=b'\\Resource\\Catz\\Siamese.cat'),
            'species path': build_pet(species=1),
            'unknown breed': build_pet(breed=b'Unicorn'),
            'file name': build_pet(name=b'..\\evil'),
            'name dots': build_pet(name=pet_name().encode('ascii') + b'.'),
            'deep family': build_pet(family=self.deep(80)),
            'family flag': build_pet(family=os.urandom(16) + text(b'A') + text(b'B') + text(b'C') + bytes(12) + b'\x09\0\0'),
        }
        for label, data in cases.items():
            with self.subTest(label), self.assertRaises(PetFileError):
                read_pet(data, BREEDS)
        for cut in range(0, len(pet), 997):
            with self.subTest(truncated=cut), self.assertRaises(PetFileError):
                read_pet(pet[:cut], BREEDS)

    @staticmethod
    def deep(levels):
        node = ancestry(b'Root', b'x')
        for _ in range(levels):
            node = ancestry(b'Kit', b'x', [node])
        return node


@contextmanager
def store(**options):
    with tempfile.TemporaryDirectory() as temporary:
        clock = Clock()
        config = replace(RehomingConfig(enabled=True, directory=Path(temporary) / 'rehoming'), **options)
        yield RehomingStore(config, breeds=BREEDS, clock=clock), clock, Path(temporary) / 'rehoming'


def upload(target, data, address='198.51.100.1'):
    with target.admission('upload', address):
        return target.upload({'pet': base64.b64encode(data).decode()})


def claim(target, pet, address='203.0.113.9'):
    with target.admission('visit', address):
        return target.claim(pet, address)


def companion(folder, name, data):
    return {'folder': folder, 'name': name, 'data': base64.b64encode(data).decode('ascii')}


def module_header():
    # Only the PE32 signature is checked here. The game's Local Files importer inspects the program and resources.
    data = bytearray(512)
    data[:2] = b'MZ'
    struct.pack_into('<I', data, 60, 64)
    data[64:70] = b'PE\0\0\x4c\x01'
    struct.pack_into('<H', data, 88, 0x10b)
    return bytes(data)


def bitmap(bits=8, width=1, height=1):
    start = 1078 if bits == 8 else 54
    size = start + ((width * bits + 31) // 32) * 4 * height
    data = bytearray(size)
    struct.pack_into('<2sI4xIIiiHH', data, 0, b'BM', size, start, 40, width, height, 1, bits)
    return bytes(data)


def sound_bank():
    clip = b'RIFF' + struct.pack('<I', 38) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, 8000, 8000, 1, 8)
    clip += b'data' + struct.pack('<I', 2) + b'\x80\x80'
    return struct.pack('<4sIBI', b'PZS1', 1, 8, len(clip)) + b'clip.wav' + clip


def package(data, files):
    return {'pet': base64.b64encode(data).decode('ascii'), 'files': files}


class StoreTests(unittest.TestCase):
    def test_files_follow_only_the_reviewed_claim_through_release_expiry_and_adoption(self):
        with store(adopted_retention_hours=7) as (target, clock, root):
            pet = build_pet(breed=b'Patchwork', species=1, path=b'\\Resource\\Dogz\\PATCHWORK.DOG', sex=255)
            files = [companion('dogz', 'Patchwork.dog', module_header()), companion('textures', 'Coat.bmp', bitmap(24)),
                     companion('palettes', 'Colors.bmp', bitmap()), companion('sounds', 'Voice.pzsound', sound_bank())]
            mask = bytes(range(216)) * 5
            receipt = target.upload({**package(pet, files), 'portraitMask': base64.b64encode(mask).decode('ascii')})
            key = receipt['id']
            self.assertEqual(target.list(), [{'id': key, 'name': pet_name(), 'breed': 'Patchwork', 'species': 'dog', 'files': True}])
            shown = target.preview(key)
            self.assertEqual(shown['files'], [{'name': f['name'], 'folder': f['folder'], 'bytes': len(base64.b64decode(f['data'])),
                                             'sha256': hashlib.sha256(base64.b64decode(f['data'])).hexdigest()}
                                              for f in files])
            with self.assertRaises(RehomingRejected) as caught:
                claim(target, key)
            self.assertEqual(str(caught.exception), 'files-changed')
            visit = target.claim(key, 'one', files=True)
            self.assertEqual(visit['files'], files)
            self.assertEqual(base64.b64decode(visit['pet']), sanitize(pet))
            self.assertEqual(target.list(), [])
            target.release(key, {'claim': visit['claim']})
            other = RehomingStore(target.config, breeds=BREEDS, clock=clock)
            self.assertEqual(other.claim(key, 'two', files=True)['files'], files)
            clock.now += CLAIM_SECONDS
            self.assertEqual(other.preview(key)['files'], shown['files'])
            final = other.claim(key, 'three', files=True)
            other.adopted(key, {'claim': final['claim']}, 'three')
            recovery = root / 'adopted' / f'{key}.{int(clock.now)}.pet'
            folder, portrait = root / 'files' / key, root / 'portraits' / f'{key}.mask'
            restarted = RehomingStore(target.config, breeds=BREEDS, clock=clock)
            self.assertEqual(restarted.list(), [])
            clock.now += 7 * 3600 - 1
            waiting = upload(restarted, build_pet())['id']
            self.assertEqual(recovery.read_bytes(), sanitize(pet))
            self.assertEqual(portrait.read_bytes(), mask)
            self.assertEqual(json.loads((folder / 'manifest.json').read_bytes()), shown['files'])
            for index, row in enumerate(files):
                self.assertEqual((folder / f'{index}.bin').read_bytes(), base64.b64decode(row['data']))
            clock.now += 1
            self.assertEqual([p['id'] for p in restarted.list()], [waiting])
            for path in (recovery, folder, portrait):
                self.assertFalse(path.exists())

    def test_custom_breed_requires_its_own_file_and_only_supported_companions(self):
        with store() as (target, clock, root):
            pet = build_pet(breed=b'Patchwork')
            cat = companion('catz', 'Patchwork.cat', module_header())
            texture = companion('textures', 'Coat.bmp', bitmap())
            sounds = companion('sounds', 'Voice.pzsound', sound_bank())
            palette = companion('palettes', 'Coat.bmp', bitmap())
            cases = [[], [texture], [{**cat, 'folder': 'dogz', 'name': 'Patchwork.dog'}], [{**cat, 'name': 'Other.cat'}],
                     [cat, cat], [cat, texture, {**texture, 'name': 'COAT.BMP'}], [cat, sounds, {**sounds, 'name': 'Other.pzsound'}],
                     [cat, palette, {**palette, 'name': 'Other.bmp'}],
                     [cat, {**texture, 'folder': 'settings'}], [cat, {**texture, 'enabled': True}], [cat, {**texture, 'data': '?'}],
                     [cat, companion('textures', 'Coat.bmp', b'BM')], [cat, companion('palettes', 'Coat.bmp', bitmap(24))],
                     [cat, companion('sounds', 'Voice.pzsound', b'RIFF')], [companion('catz', 'Patchwork.cat', b'MZ'+bytes(510))],
                     [cat] * 65, None]
            cases.extend([cat, {**texture, 'name': name}] for name in
                         ('../x.bmp', 'dir\\x.bmp', 'a:b.bmp', 'a.exe', 'NUL.bmp', 'mod_alias.bmp', '.bmp', 'a .bmp', 'x\0.bmp',
                          '.hidden.bmp', 'Coat.BMP', 'a' * 101 + '.bmp'))
            for index, files in enumerate(cases):
                with self.subTest(index=index), self.assertRaises(RehomingRejected):
                    target.upload(package(pet, files))
            with self.assertRaises(RehomingRejected):
                target.upload({**package(pet, [cat]), 'config': {}})
            self.assertEqual(target.list(), [])
            self.assertFalse((root / 'files').exists())

    def test_replacement_and_loose_files_are_counted_during_visits_and_reclaimed(self):
        pet = build_pet()
        replacement = companion('catz', 'Calico.cat', module_header())
        texture = companion('textures', 'Coat.bmp', bitmap(24, 128, 128))
        with store(max_total_bytes=len(sanitize(pet)) + len(bitmap(24, 128, 128)) + 4096) as (target, clock, root):
            key = target.upload(package(pet, [replacement, texture]))['id']
            visit = target.claim(key, 'one', files=True)
            with self.assertRaises(RehomingRejected) as caught:
                upload(target, build_pet())
            self.assertEqual(caught.exception.status, 507)
            target.adopted(key, {'claim': visit['claim']}, 'one')
            with self.assertRaises(RehomingRejected) as caught:
                upload(target, build_pet())
            self.assertEqual(caught.exception.status, 507)
            clock.now += target.config.adopted_retention_hours * 3600
            receipt = target.upload(package(pet, [texture]))
            target.withdraw(receipt['id'], {'withdraw': receipt['withdraw']})
            self.assertEqual(list((root / 'files').iterdir()), [])

    def test_companion_name_filter_applies_before_publication_and_after_restart(self):
        with store() as (target, clock, root):
            rules = root.parent / 'words.txt'
            rules.write_text('zorp\n', encoding='utf-8')
            moderated = RehomingStore(replace(target.config, blocked_words=rules), breeds=BREEDS, clock=clock)
            for data, file in [(build_pet(), companion('textures', 'Zorp.bmp', bitmap())),
                               (build_pet(breed=b'Zorp'), companion('catz', 'Zorp.cat', module_header()))]:
                payload = package(data, [file])
                with self.assertRaises(RehomingRejected) as caught:
                    moderated.upload(payload)
                self.assertEqual(str(caught.exception), 'name-blocked')
                key = target.upload(payload)['id']
                self.assertEqual(moderated.list(), [])
                with self.assertRaises(RehomingRejected) as caught:
                    moderated.preview(key)
                self.assertEqual(caught.exception.status, 404)
                with self.assertRaises(RehomingRejected) as caught:
                    moderated.claim(key, 'one', files=True)
                self.assertEqual(caught.exception.status, 409)

    def test_long_companion_stems_are_checked_in_full_and_rechecked_if_the_manifest_changes(self):
        with store() as (target, clock, root):
            stem = 'a' * 95 + ' Coat'
            blocked = 'a' * 95 + ' Shit'
            self.assertTrue(target.names.blocked(stem))
            with self.assertRaises(RehomingRejected) as caught:
                target.upload(package(build_pet(), [companion('textures', blocked + '.bmp', bitmap())]))
            self.assertEqual(str(caught.exception), 'name-blocked')
            key = target.upload(package(build_pet(), [companion('textures', stem + '.bmp', bitmap())]))['id']
            self.assertTrue(target.list())
            with patch.object(target.names, 'blocked', side_effect=AssertionError('repeated name check')):
                self.assertEqual(target.preview(key)['files'][0]['name'], stem + '.bmp')
            manifest = root / 'files' / key / 'manifest.json'
            original = manifest.read_bytes()
            manifest.write_bytes(original.replace(stem.encode(), blocked.encode()))
            self.assertEqual(target.list(), [])
            manifest.write_bytes(original)
            self.assertTrue(target.list())

    def test_file_byte_budget_is_shared_and_pet_limit_is_independent(self):
        with store(max_total_bytes=65536, max_pet_bytes=65536) as (target, clock, root):
            large = bitmap(24, 128, 128)
            payload = package(build_pet(), [companion('textures', name, large) for name in ('A.bmp', 'B.bmp')])
            with self.assertRaises(RehomingRejected) as caught:
                target.upload(payload)
            self.assertEqual(caught.exception.status, 413)
            with self.assertRaises(RehomingRejected) as caught:
                target.upload(package(build_pet() + bytes(65536), payload['files'][:1]))
            self.assertEqual(caught.exception.status, 413)
            self.assertFalse((root / 'files').exists())

    def test_partial_or_corrupt_package_is_not_offered_or_claimed(self):
        with store() as (target, clock, root):
            file = companion('textures', 'Coat.bmp', bitmap())
            key = target.upload(package(build_pet(), [file]))['id']
            folder = root / 'files' / key
            for path in (folder / '0.bin', folder / 'manifest.json'):
                saved = path.read_bytes()
                self.assertTrue(target.list())
                path.unlink()
                self.assertEqual(target.list(), [])
                path.write_bytes(saved[:-1] + bytes([saved[-1] ^ 1]))
                with self.assertRaises(RehomingRejected):
                    target.claim(key, 'one', files=True)
                self.assertEqual(list((root / 'claimed').iterdir()), [])
                path.write_bytes(saved)
            self.assertEqual(target.claim(key, 'two', files=True)['files'], [file])

    def test_failed_publication_removes_companions_and_portrait(self):
        with store() as (target, clock, root):
            payload = package(build_pet(), [companion('palettes', 'Coat.bmp', bitmap())])
            payload['portraitMask'] = base64.b64encode(bytes(PORTRAIT_MASK_BYTES)).decode('ascii')
            with patch('server.petz.rehoming.os.rename', side_effect=OSError), self.assertRaises(OSError):
                target.upload(payload)
            for folder in ('files', 'available', 'portraits'):
                self.assertEqual(list((root / folder).iterdir()), [])

    def test_adoption_retention_from_env_file_and_process(self):
        key = 'PETZ_REHOMING_ADOPTED_RETENTION_HOURS'
        with tempfile.TemporaryDirectory() as temporary:
            path = Path(temporary) / '.env'
            path.write_text(f'{key}=7\n', encoding='utf-8')
            self.assertEqual(load_rehoming_config(path, {}).adopted_retention_hours, 7)
            self.assertEqual(load_rehoming_config(path, {key: '120'}).adopted_retention_hours, 120)
            for invalid in ('0', '-1', '1.5', 'hours', ''):
                with self.subTest(value=invalid), self.assertRaisesRegex(ValueError, key):
                    load_rehoming_config(path, {key: invalid})

    def test_config(self):
        default = load_rehoming_config(path='missing', environ={})
        self.assertEqual((default.enabled, default.max_pets, default.max_total_bytes, default.max_pet_bytes, default.uploads_per_ip,
                          default.adoptions_per_ip, default.visit_seconds, default.visits_per_ip), (False, 300, 83886080, 262144, 3, 5, 60, 20))
        self.assertEqual(default.adopted_retention_hours, 72)
        self.assertGreaterEqual(default.max_total_bytes, default.max_pets * (default.max_pet_bytes + PORTRAIT_MASK_BYTES))
        for requested, effective in ((12, 12), (300, 300), (10000, 300)):
            config = load_rehoming_config(path='missing', environ={'PETZ_REHOMING_MAX_PETS': str(requested),
                                                                   'PETZ_REHOMING_MAX_TOTAL_BYTES': '1048576'})
            self.assertEqual((config.max_pets, config.max_total_bytes), (effective, 1048576))
        self.assertEqual(default.directory.parts[-2:], ('local', 'rehoming'))
        config = load_rehoming_config(path='missing', environ={'PETZ_REHOMING_ENABLED': 'true', 'PETZ_REHOMING_UPLOADS_PER_IP_DAY': '7'})
        self.assertTrue(config.enabled)
        self.assertEqual(config.uploads_per_ip, 7)
        for key, value in (('PETZ_REHOMING_ENABLED', 'yes'), ('PETZ_REHOMING_MAX_PETS', '0'), ('PETZ_REHOMING_MAX_PET_BYTES', '1'),
                           ('PETZ_REHOMING_VISIT_SECONDS', '29'), ('PETZ_REHOMING_VISIT_SECONDS', '1801'), ('PETZ_REHOMING_VISITS_PER_IP_DAY', '0')):
            with self.subTest(key=key), self.assertRaises(ValueError):
                load_rehoming_config(path='missing', environ={key: value})
        self.assertIn('B+W Shorthair', load_breeds(Path(__file__).resolve().parents[2] / 'web'))

    def test_disabled_store_refuses_everything(self):
        target = RehomingStore(RehomingConfig(enabled=False))
        for action in (lambda: target.list(), lambda: target.admission('upload', 'x').__enter__()):
            with self.assertRaises(RehomingRejected) as caught:
                action()
            self.assertEqual(caught.exception.status, 404)

    def test_enabled_store_needs_private_directory_and_breeds(self):
        with tempfile.TemporaryDirectory() as temporary:
            with self.assertRaises(ValueError):
                RehomingStore(RehomingConfig(enabled=True, directory=Path(temporary) / 'web' / 'x'), served_roots=[Path(temporary) / 'web'], breeds=BREEDS)
            with self.assertRaises(ValueError):
                RehomingStore(RehomingConfig(enabled=True, directory=Path(temporary) / 'x'))

    def test_portrait_mask_follows_preview_and_released_claim_then_is_removed(self):
        with store() as (target, clock, root):
            payload = {'pet': base64.b64encode(build_pet()).decode('ascii')}
            for invalid in ('A' * 1439, 'A' * 1439 + '='):
                with self.assertRaises(RehomingRejected):
                    target.upload({**payload, 'portraitMask': invalid})
            mask = bytes(range(216)) * 5
            encoded = base64.b64encode(mask).decode('ascii')
            receipt = target.upload({**payload, 'portraitMask': encoded})
            pet = receipt['id']
            sidecar = root / 'portraits' / (pet + '.mask')
            self.assertEqual(sidecar.read_bytes(), mask)
            self.assertEqual(target.preview(pet)['portraitMask'], encoded)
            visitor = claim(target, pet)
            self.assertEqual(visitor['portraitMask'], encoded)
            target.release(pet, {'claim': visitor['claim']})
            target.withdraw(pet, {'withdraw': receipt['withdraw']})
            self.assertFalse(sidecar.exists())

    def test_upload_list_claim_adopted(self):
        with store() as (target, clock, root):
            receipt = upload(target, build_pet())
            listed = target.list()
            self.assertEqual(listed, [{'id': receipt['id'], 'name': pet_name(), 'breed': 'Calico', 'species': 'cat'}])
            stored = next((root / 'available').glob('*.pet')).read_bytes()
            self.assertNotIn(b'Owner Alpha', stored)
            self.assertNotIn(b'Likes yarn', stored)
            result = claim(target, receipt['id'])
            pet = base64.b64decode(result['pet'])
            self.assertEqual(pet, stored)
            self.assertEqual(target.list(), [])
            with self.assertRaises(RehomingRejected) as caught:
                claim(target, receipt['id'])
            self.assertEqual((caught.exception.status, str(caught.exception)), (409, 'adopted'))
            self.assertEqual(target.adopted(receipt['id'], {'claim': result['claim']}, '203.0.113.9'), {'adopted': True})
            recovery = root / 'adopted' / f"{receipt['id']}.{int(clock.now)}.pet"
            self.assertEqual(list(root.rglob('*.pet')), [recovery])
            self.assertEqual(recovery.read_bytes(), stored)

    def test_expiry_refuses_redirected_companion_storage(self):
        with store() as (target, clock, root):
            key = upload(target, build_pet())['id']
            target.adopted(key, {'claim': claim(target, key)['claim']}, '203.0.113.9')
            outside = root.parent / 'outside'
            outside.mkdir()
            mask = outside / f'{key}.mask'
            mask.write_bytes(bytes(PORTRAIT_MASK_BYTES))
            try:
                (root / 'portraits').symlink_to(outside, target_is_directory=True)
            except OSError as error:
                self.skipTest(f'Directory links unavailable: {error}')
            clock.now += target.config.adopted_retention_hours * 3600
            with self.assertRaises(RehomingRejected) as caught:
                target.list()
            self.assertEqual(caught.exception.status, 503)
            self.assertTrue(mask.exists())
            self.assertEqual(len(list((root / 'adopted').glob('*.pet'))), 1)

    def test_failed_adoption_move_preserves_claim_and_allowance(self):
        with store(adoptions_per_ip=1) as (target, clock, root):
            key = upload(target, build_pet())['id']
            payload = {'claim': claim(target, key)['claim']}
            source = next((root / 'claimed').glob('*.pet'))
            with patch('server.petz.rehoming.os.rename', side_effect=OSError), self.assertRaises(OSError):
                target.adopted(key, payload, '203.0.113.9')
            self.assertEqual(list(root.rglob('*.pet')), [source])
            self.assertEqual(target.adopted(key, payload, '203.0.113.9'), {'adopted': True})

    def test_upload_of_a_hand_edited_pet_stores_a_repaired_copy_and_says_nothing(self):
        with store() as (target, clock, root):
            odd = build_pet(sex=7, fixed=255, brain=101, age=-3, lnz=b'[Species]\n1\n;caf\xe9\n')
            receipt = upload(target, odd)
            self.assertEqual(set(receipt), {'id', 'withdraw', 'name', 'breed'})
            stored = next((root / 'available').glob('*.pet')).read_bytes()
            facts = read_pet(stored, BREEDS)['facts']  # the strict reading, as the adopting browser's
            self.assertEqual((facts['female'], facts['fixed'], facts['age']), (True, True, 0))
            self.assertIn(b'[Species]\n1\n;caf?\n\0', stored)
            self.assertEqual(target.preview(receipt['id'])['facts'], facts)
            self.assertEqual(base64.b64decode(claim(target, receipt['id'])['pet']), stored)
            # A file damaged in another way is refused as before.
            with self.assertRaises(RehomingRejected) as caught:
                upload(target, odd[:0x400] + bytes([odd[0x400] ^ 1]) + odd[0x401:])
            self.assertEqual((caught.exception.status, str(caught.exception)), (422, 'invalid'))

    def test_invalid_uploads_rejected_and_count_against_allowance(self):
        with store(uploads_per_ip=3) as (target, clock, root):
            for data in (b'not a pet', build_pet(history=-1)):
                with self.assertRaises(RehomingRejected) as caught:
                    upload(target, data)
                self.assertEqual(caught.exception.status, 422)
            with self.assertRaises(RehomingRejected):
                with target.admission('upload', '198.51.100.1'):
                    target.upload({'pet': '***'})
            with self.assertRaises(RehomingRejected) as caught:
                upload(target, build_pet())
            self.assertEqual((caught.exception.status, str(caught.exception)), (429, 'upload-limit'))
            self.assertEqual(list(root.rglob('*.pet')), [])

    def test_quotas(self):
        pet = build_pet()
        with store(max_pet_bytes=65536) as (target, clock, root):
            with self.assertRaises(RehomingRejected) as caught:
                upload(target, pet + bytes(70000))
            self.assertEqual(caught.exception.status, 413)
        with store(max_pets=2) as (target, clock, root):
            upload(target, build_pet(), '1.1.1.1')
            upload(target, build_pet(), '1.1.1.2')
            with self.assertRaises(RehomingRejected) as caught:
                upload(target, build_pet(), '1.1.1.3')
            self.assertEqual((caught.exception.status, str(caught.exception)), (507, 'full'))
        with store(max_total_bytes=1048576) as (target, clock, root):
            for index in range(1048576 // len(pet)):
                upload(target, build_pet(), f'10.0.0.{index}')
            with self.assertRaises(RehomingRejected) as caught:
                upload(target, build_pet(), '10.0.1.1')
            self.assertEqual(str(caught.exception), 'full')

    def test_waiting_pet_survives_years_and_a_full_center(self):
        with store(max_pets=2) as (target, clock, root):
            waiting = upload(target, build_pet())['id']
            stored = next((root / 'available').glob('*.pet'))
            os.utime(stored, (clock.now, clock.now))
            offered_at = int(clock.now)
            clock.now += 10 * 365 * 86400
            visiting = upload(target, build_pet())['id']
            visit = claim(target, visiting)
            restarted = RehomingStore(target.config, breeds=BREEDS, clock=clock)
            with self.assertRaises(RehomingRejected) as caught:
                upload(restarted, build_pet())
            self.assertEqual((caught.exception.status, str(caught.exception)), (507, 'full'))
            self.assertEqual([row['id'] for row in restarted.list()], [waiting])
            self.assertEqual(restarted.preview(waiting)['since'], offered_at)
            restarted.adopted(visiting, {'claim': visit['claim']}, '203.0.113.9')
            new = upload(restarted, build_pet())['id']
            self.assertEqual({row['id'] for row in restarted.list()}, {waiting, new})

    def test_servers_competing_for_last_place_keep_one_upload(self):
        with store(max_pets=2) as (first, clock, root):
            waiting = upload(first, build_pet())['id']
            second = RehomingStore(first.config, breeds=BREEDS, clock=clock)
            barrier = threading.Barrier(2)
            results = []
            def offer(target):
                pet = build_pet()
                barrier.wait()
                try:
                    results.append(upload(target, pet)['id'])
                except RehomingRejected as error:
                    results.append(error.status)
            threads = [threading.Thread(target=offer, args=(target,)) for target in (first, second)]
            for thread in threads:
                thread.start()
            for thread in threads:
                thread.join()
            accepted = [result for result in results if isinstance(result, str)]
            self.assertEqual(len(accepted), 1, results)
            self.assertEqual(len(results), 2)
            self.assertTrue(503 in results or 507 in results, results)
            self.assertEqual({row['id'] for row in first.list()}, {waiting, accepted[0]})

    def test_duplicate_pet_refused(self):
        with store() as (target, clock, root):
            guid = os.urandom(16)
            upload(target, build_pet(guid=guid), '1.1.1.1')
            with self.assertRaises(RehomingRejected) as caught:
                upload(target, build_pet(guid=guid), '1.1.1.2')
            self.assertEqual(str(caught.exception), 'duplicate')

    def test_daily_limits_per_address(self):
        with store(uploads_per_ip=3, adoptions_per_ip=2, visits_per_ip=4) as (target, clock, root):
            ids = [upload(target, build_pet())['id'] for _ in range(3)]
            with self.assertRaises(RehomingRejected) as caught:
                upload(target, build_pet())
            self.assertEqual(str(caught.exception), 'upload-limit')
            upload(target, build_pet(), '198.51.100.2')
            # Visits that end without an adoption use the visit allowance, not the adoption allowance.
            for _ in range(4):
                taken = claim(target, ids[0])
                target.release(ids[0], {'claim': taken['claim']})
            with self.assertRaises(RehomingRejected) as caught:
                claim(target, ids[0])
            self.assertEqual(str(caught.exception), 'visit-limit')
            with self.assertRaises(RehomingRejected) as caught:
                claim(target, 'f' * 24, '203.0.113.10')
            self.assertEqual(caught.exception.status, 409)  # a failed claim is not a visit
            for pet, address in ((ids[0], '203.0.113.10'), (ids[1], '203.0.113.10')):
                taken = claim(target, pet, address)
                target.adopted(pet, {'claim': taken['claim']}, address)
            # Two adoptions used: no further visit, and no adoption, for that address today.
            with self.assertRaises(RehomingRejected) as caught:
                claim(target, ids[2], '203.0.113.10')
            self.assertEqual(str(caught.exception), 'adoption-limit')
            clock.now += 86401
            upload(target, build_pet())
            claim(target, ids[2], '203.0.113.10')

    def test_last_visit_and_adoption_allowances_leave_other_pets_in_place(self):
        with store(visits_per_ip=1, adoptions_per_ip=1) as (target, clock, root):
            first, second = [upload(target, build_pet())['id'] for _ in range(2)]
            address = '203.0.113.9'
            with target.admission('visit', address):
                # A second request uses today's last visit before the first one claims its pet.
                visit = claim(target, first, address)
                with self.assertRaisesRegex(RehomingRejected, 'visit-limit'):
                    target.claim(second, address)
            self.assertEqual([row['id'] for row in target.list()], [second])
            other = claim(target, second, '203.0.113.10')
            target.adopted(first, {'claim': visit['claim']}, address)
            with self.assertRaisesRegex(RehomingRejected, 'adoption-limit'):
                target.adopted(second, {'claim': other['claim']}, address)
            self.assertTrue(target.renew(second, {'claim': other['claim']})['renewed'])

    def test_concurrent_claims_take_the_pet_once(self):
        with store(adoptions_per_ip=100) as (target, clock, root):
            for _ in range(5):
                pet = upload(target, build_pet(), '1.1.1.%d' % _)['id']
                results, barrier = [], threading.Barrier(8)
                def attempt(index):
                    barrier.wait()
                    try:
                        results.append(claim(target, pet, f'2.2.2.{index}')['claim'])
                    except RehomingRejected as error:
                        results.append((error.status, str(error)))
                threads = [threading.Thread(target=attempt, args=(i,)) for i in range(8)]
                for thread in threads: thread.start()
                for thread in threads: thread.join()
                won = [r for r in results if isinstance(r, str)]
                self.assertEqual(len(won), 1, results)
                self.assertTrue(all(r[0] in (409, 503) for r in results if not isinstance(r, str)), results)

    def test_claim_lives_while_renewed_up_to_its_cap(self):
        with store(visit_seconds=180) as (target, clock, root):
            pet = upload(target, build_pet())['id']
            taken = claim(target, pet)
            self.assertEqual((taken['renew'], taken['visitSeconds']), (30, 180))
            # A page that keeps renewing keeps the pet out, even through a long pause...
            for _ in range((180 + CLAIM_MARGIN) // 60 - 1):
                clock.now += 60
                self.assertEqual(target.renew(pet, {'claim': taken['claim']})['renewed'], True)
                self.assertEqual(target.list(), [])
            # ...but never past the visit limit plus the margin.
            clock.now += 120
            self.assertEqual([p['id'] for p in target.list()], [pet])
            with self.assertRaises(RehomingRejected) as caught:
                target.renew(pet, {'claim': taken['claim']})
            self.assertEqual(str(caught.exception), 'adopted')

    def test_unrenewed_claim_returns_and_cannot_be_confirmed(self):
        with store() as (target, clock, root):
            pet = upload(target, build_pet())['id']
            first = claim(target, pet)
            clock.now += CLAIM_SECONDS + 1
            self.assertEqual([p['id'] for p in target.list()], [pet])
            # The page went away: its confirmation is refused, so the game does not complete that adoption.
            with self.assertRaises(RehomingRejected) as caught:
                target.adopted(pet, {'claim': first['claim']}, '203.0.113.9')
            self.assertEqual((caught.exception.status, str(caught.exception)), (409, 'adopted'))
            self.assertEqual([p['id'] for p in target.list()], [pet])

    def test_two_claimants_only_the_holder_adopts(self):
        with store() as (target, clock, root):
            pet = upload(target, build_pet())['id']
            first = claim(target, pet, '203.0.113.1')
            clock.now += CLAIM_SECONDS + 1  # the first page stopped renewing
            second = claim(target, pet, '203.0.113.2')
            with self.assertRaises(RehomingRejected):
                target.adopted(pet, {'claim': first['claim']}, '203.0.113.1')
            self.assertEqual(target.adopted(pet, {'claim': second['claim']}, '203.0.113.2'), {'adopted': True})
            with self.assertRaises(RehomingRejected):
                target.adopted(pet, {'claim': second['claim']}, '203.0.113.2')
            self.assertEqual(list(root.rglob('*.pet')), [root / 'adopted' / f'{pet}.{int(clock.now)}.pet'])

    def test_claimed_files_of_the_earlier_layout_still_expire(self):
        with store() as (target, clock, root):
            pet = upload(target, build_pet())['id']
            source = next((root / 'available').glob('*.pet'))
            pet_id, withdraw, _, _ = source.name.split('.')
            source.rename(root / 'claimed' / f'{pet_id}.{withdraw}.{"1" * 32}.{int(clock.now) - 1}.pet')
            self.assertEqual([p['id'] for p in target.list()], [pet])

    def test_release_and_withdraw(self):
        with store() as (target, clock, root):
            receipt = upload(target, build_pet())
            taken = claim(target, receipt['id'])
            with self.assertRaises(RehomingRejected):
                target.release(receipt['id'], {'claim': '0' * 32})
            self.assertEqual(target.release(receipt['id'], {'claim': taken['claim']}), {'released': True})
            self.assertEqual(len(target.list()), 1)
            with self.assertRaises(RehomingRejected):
                target.withdraw(receipt['id'], {'withdraw': '0' * 32})
            self.assertEqual(target.withdraw(receipt['id'], {'withdraw': receipt['withdraw']}), {'withdrawn': True})
            self.assertEqual(target.list(), [])
            with self.assertRaises(RehomingRejected):
                target.adopted(receipt['id'], {'claim': 'nothex'}, '203.0.113.9')

    def test_preview_of_a_listed_pet_gives_facts_and_the_picture_block_only(self):
        with store() as (target, clock, root):
            dib = struct.pack('<IiiHHIIiiII', 40, 108, 80, 1, 24, 0, 25920, 0, 0, 0, 0) + bytes(range(256)) * 101 + bytes(64) + bytes(5024)
            receipt = upload(target, build_pet(sex=1, fixed=1, age=30, picture=dib, family=ancestry(pet_name().encode('ascii'), b'Owner Alpha', dates=(9, 1_650_000_000), flags=1)))
            stored = next((root / 'available').glob('*.pet')); os.utime(stored, (clock.now - 3600, clock.now - 3600))
            shown = target.preview(receipt['id'])
            self.assertEqual({k: shown[k] for k in ('id', 'name', 'breed', 'species', 'since', 'facts')}, {'id': receipt['id'], 'name': pet_name(), 'breed': 'Calico', 'species': 'cat',
                             'since': int(clock.now - 3600), 'facts': {'age': 30, 'female': True, 'fixed': True, 'pregnant': False, 'born': False, 'date': 1_650_000_000, 'purebred': True, 'noPregnancyLine': False}})
            block = base64.b64decode(shown['picture'])
            self.assertEqual(block, PICTURE + struct.pack('<i', len(dib)) + dib, 'the marker, the size and the DIB, nothing else of the file')
            text = json.dumps(shown)
            for hidden in (str(root), 'available', '.pet', 'Owner', 'yarn', 'withdraw', 'claim'):
                self.assertNotIn(hidden, text)
            self.assertEqual(set(shown), {'id', 'name', 'breed', 'species', 'since', 'facts', 'picture'})
            # Only a listed pet: not one out on a visit, not an unknown or malformed id; nothing when rehoming is off.
            claim(target, receipt['id'])
            for pet_id in (receipt['id'], 'a' * 24, 'nothex', '../x'):
                with self.assertRaises(RehomingRejected) as caught:
                    target.preview(pet_id)
                self.assertEqual((caught.exception.status, str(caught.exception)), (404, 'adopted'))
        with store(enabled=False) as (target, clock, root):
            with self.assertRaises(RehomingRejected) as caught:
                target.preview('a' * 24)
            self.assertEqual(caught.exception.status, 404)

    def test_listing_exposes_only_name_breed_species(self):
        with store() as (target, clock, root):
            upload(target, build_pet())
            listed = json.dumps(target.list())
            for hidden in (str(root), 'available', '.pet', 'Owner', 'yarn', 'withdraw', 'claim'):
                self.assertNotIn(hidden, listed)


@contextmanager
def http_server(enabled=True, *, name_filter=True, allowed_origins=(), adopted_retention_hours=RehomingConfig.adopted_retention_hours):
    with tempfile.TemporaryDirectory() as temporary:
        root = Path(temporary)
        names = root / 'web' / 'content' / 'pet-names' / 'en'
        names.mkdir(parents=True)
        (names / 'calico.json').write_text('{"breed": "Calico", "names": ["A", "B"]}', encoding='utf-8')
        audio_root, texture_root = root / 'audio', root / 'textures'
        audio_root.mkdir()
        texture_root.mkdir()
        handler = handler_for(SimpleNamespace(breeds={}, scenes={}), audio_root=audio_root, texture_root=texture_root,
                              web_root=root / 'web', content_images=root / 'web' / 'images', runtime_config={},
                              crash_report_config=CrashReportConfig(enabled=False),
                              rehoming_config=RehomingConfig(enabled=enabled, directory=root / 'rehoming', name_filter=name_filter,
                                                             allowed_origins=allowed_origins, adopted_retention_hours=adopted_retention_hours))
        handler.log_message = lambda *args: None
        server = PetzHTTPServer(('127.0.0.1', 0), handler)
        thread = threading.Thread(target=server.serve_forever, kwargs={'poll_interval': .02}, daemon=True)
        thread.start()
        try:
            yield server
        finally:
            server.shutdown(); server.server_close(); thread.join(2)


def request(server, method, path, body=None, origin=True):
    connection = http.client.HTTPConnection('127.0.0.1', server.server_port, timeout=10)
    headers = {'Content-Type': 'application/json'}
    if origin:
        headers['Origin'] = f'http://127.0.0.1:{server.server_port}'
    connection.request(method, path, body=None if body is None else json.dumps(body), headers=headers)
    response = connection.getresponse()
    data = json.loads(response.read() or b'null')
    connection.close()
    return response.status, data


class HttpTests(unittest.TestCase):
    def test_companion_files_need_explicit_claim_and_are_not_public(self):
        with http_server() as server:
            route = '/api/rehoming/pets'
            file = companion('textures', 'Coat.bmp', bitmap(24, 384, 384))
            status, receipt = request(server, 'POST', route, package(build_pet(), [file]))
            self.assertEqual(status, 201)
            pet = route + '/' + receipt['id']
            self.assertTrue(request(server, 'GET', route)[1]['pets'][0]['files'])
            self.assertNotIn('data', request(server, 'GET', pet + '/preview')[1]['files'][0])
            for body, status in (({}, 409), ({'files': 1}, 400), ({'files': True, 'extra': True}, 400)):
                self.assertEqual(request(server, 'POST', pet + '/claim', body)[0], status)
            status, claimed = request(server, 'POST', pet + '/claim', {'files': True})
            self.assertEqual(status, 200)
            self.assertEqual(claimed['files'], [file])
            payload = {'claim': claimed['claim']}
            self.assertEqual(request(server, 'POST', pet + '/adopted', payload), (200, {'adopted': True}))
            self.assertEqual(request(server, 'GET', route), (200, {'pets': []}))
            self.assertEqual(request(server, 'GET', pet + '/preview'), (404, {'error': 'adopted'}))
            self.assertEqual(request(server, 'POST', pet + '/claim', {'files': True}), (409, {'error': 'adopted'}))
            self.assertEqual(request(server, 'POST', pet + '/adopted', payload), (409, {'error': 'adopted'}))

    def test_custom_game_origins_must_be_exact_http_origins(self):
        def origins(value):
            return load_rehoming_config(path='missing', environ={'PETZ_REHOMING_ALLOWED_ORIGINS': value}).allowed_origins
        self.assertEqual(origins('https://Game.Example:443, http://[::1]:8080'), ('https://game.example', 'http://[::1]:8080'))
        for value in ('*', 'null', 'https://user@host', 'https://example/path', 'https://example?x', 'https://*.example'):
            with self.subTest(value=value), self.assertRaises(ValueError):
                origins(value)

    def test_custom_game_cors_is_credentialless_and_limited_to_rehoming_routes(self):
        game = 'https://game.example'
        with http_server(allowed_origins=(game,)) as server:
            def send(method, route, extra=None, body=None):
                connection = http.client.HTTPConnection('127.0.0.1', server.server_port, timeout=5)
                try:
                    connection.request(method, route, body=body, headers={'Origin': game, 'Sec-Fetch-Site': 'cross-site', **(extra or {})})
                    response = connection.getresponse()
                    return response.status, response.headers, response.read()
                finally:
                    connection.close()
            pets = '/api/rehoming/pets'
            preflight = {'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type'}
            status, headers, _ = send('OPTIONS', pets, preflight)
            self.assertEqual((status, headers['Access-Control-Allow-Origin'], headers['Access-Control-Allow-Methods']), (204, game, 'POST'))
            self.assertIn('Origin', headers['Vary'])
            self.assertNotIn('Access-Control-Allow-Credentials', headers)
            self.assertEqual(send('GET', pets)[1]['Access-Control-Allow-Origin'], game)
            self.assertEqual(headers['Access-Control-Allow-Headers'], 'Content-Type')
            for expected in (400, 400, 400, 429):
                status, headers, _ = send('POST', pets, {'Content-Type': 'application/json'}, '{}')
                self.assertEqual(status, expected)
                self.assertEqual(headers['Access-Control-Allow-Origin'], game)
            for method, path, extra in [
                ('GET', '/api/runtime-config', {}), ('GET', pets, {'Origin': 'https://other.example'}),
                ('OPTIONS', pets + '/deadbeef/claim', preflight),
                ('OPTIONS', pets, {**preflight, 'Access-Control-Request-Headers': 'Authorization'}),
                ('OPTIONS', pets, {'Access-Control-Request-Method': 'DELETE'}),
                ('POST', pets, {'Content-Type': 'application/json', 'Cookie': 'session=fixture'}),
            ]:
                with self.subTest(method=method, path=path, extra=extra):
                    status, headers, _ = send(method, path, extra, '{}' if method == 'POST' else None)
                    self.assertNotIn('Access-Control-Allow-Origin', headers)
                    if method != 'GET':
                        self.assertGreaterEqual(status, 400)

    def test_flag_off_endpoints_absent(self):
        with http_server(False) as server:
            self.assertNotIn('rehoming', request(server, 'GET', '/api/runtime-config')[1])
            self.assertEqual(request(server, 'GET', '/api/rehoming/pets')[0], 404)
            self.assertEqual(request(server, 'POST', '/api/rehoming/pets', {'pet': ''})[0], 404)
            self.assertEqual(request(server, 'POST', '/api/rehoming/pets/' + 'a' * 24 + '/claim', {})[0], 404)
            self.assertEqual(request(server, 'GET', '/api/rehoming/pets/' + 'a' * 24 + '/preview')[0], 404)

    def test_round_trip_and_origin(self):
        with http_server(adopted_retention_hours=96) as server:
            self.assertEqual(request(server, 'GET', '/api/runtime-config')[1]['rehoming'], {'enabled': True, 'maxPetBytes': 262144, 'visitSeconds': 60, 'adoptedRetentionHours': 96, 'nameFilter': True})
            pet = {'pet': base64.b64encode(build_pet(breed=b'Calico')).decode()}
            self.assertEqual(request(server, 'POST', '/api/rehoming/pets', pet, origin=False)[0], 403)
            status, receipt = request(server, 'POST', '/api/rehoming/pets', pet)
            self.assertEqual(status, 201, receipt)
            self.assertEqual(request(server, 'GET', '/api/rehoming/pets')[1]['pets'][0]['name'], pet_name())
            status, shown = request(server, 'GET', f"/api/rehoming/pets/{receipt['id']}/preview")
            self.assertEqual((status, shown['name'], shown['facts']['female'], base64.b64decode(shown['picture'])[:len(PICTURE)]), (200, pet_name(), False, PICTURE))
            self.assertEqual(request(server, 'GET', f"/api/rehoming/pets/{receipt['id']}/preview?x=1")[0], 400)
            self.assertEqual(request(server, 'GET', '/api/rehoming/pets/' + 'b' * 24 + '/preview'), (404, {'error': 'adopted'}))
            self.assertEqual(request(server, 'POST', f"/api/rehoming/pets/{receipt['id']}/claim", {'extra': 1})[0], 400)
            status, taken = request(server, 'POST', f"/api/rehoming/pets/{receipt['id']}/claim", {})
            self.assertEqual(status, 200)
            self.assertEqual(request(server, 'POST', f"/api/rehoming/pets/{receipt['id']}/claim", {}), (409, {'error': 'adopted'}))
            self.assertEqual(request(server, 'POST', f"/api/rehoming/pets/{receipt['id']}/renew", {'claim': taken['claim']}), (200, {'renewed': True, 'seconds': 120}))
            self.assertEqual(request(server, 'POST', f"/api/rehoming/pets/{receipt['id']}/adopted", {'claim': taken['claim']}), (200, {'adopted': True}))
            self.assertEqual(request(server, 'POST', f"/api/rehoming/pets/{receipt['id']}/renew", {'claim': taken['claim']}), (409, {'error': 'adopted'}))
            self.assertEqual(request(server, 'GET', '/api/rehoming/pets?x=1')[0], 400)
            self.assertEqual(request(server, 'POST', '/api/rehoming/pets/../../x/claim', {})[0], 404)

    def test_pregnant_unborn_sire_comment_validation_and_sanitization(self):
        from server.petz.pet_file import _format_unborn_sire_block, shared_texts
        sire_tree = ancestry(b'Kitten', b'Private Adopter', [
            ancestry(b'MotherCat', b'Private Mother Owner'),
            ancestry(b'BlockedSire', b'Private Father Owner'),
        ])
        sire_payload = genome() + sire_tree
        lnz_with_sire = b'[Species]\r\n0\r\n' + _format_unborn_sire_block(sire_payload) + b'\r\n'
        pregnant = build_pet(breed=b'Calico', sex=1, unborn=1, litter=2, lnz=lnz_with_sire)
        # Put the comment only on unborn slots by building slot 0 clean and slot 1 with sire comment.
        clean_pet = build_pet(breed=b'Calico', sex=1, unborn=1, litter=1, lnz=b'[Species]\r\n0\r\n')
        assert read_pet(pregnant, BREEDS)['facts']['pregnant'] is True
        cleaned = sanitize(pregnant, BREEDS, blocked=lambda word: word == 'BlockedSire')
        self.assertNotIn(b'Private Adopter', cleaned)
        self.assertNotIn(b'Private Father Owner', cleaned)
        parsed = read_pet(cleaned, BREEDS)
        self.assertEqual(len(parsed['unbornSires']), 2)  # 2 unborn aggregates in synthetic build_pet(litter=2)
        for _, _, sire_bytes, sire_state in parsed['unbornSires']:
            self.assertNotIn(b'Private', sire_bytes)
            self.assertIn(b'unknown', sire_bytes)
            self.assertNotIn(b'BlockedSire', sire_bytes)
            self.assertIn(b'Unknown', sire_bytes)
        self.assertIn('Unknown', shared_texts(cleaned, parsed))
        self.assertEqual(read_pet(clean_pet, BREEDS)['unbornSires'], [])
        # Truncated, unclosed, or repeated `; reframed-sire` markers are rejected in linear time.
        for bad_lnz in (
            b'[Species]\r\n0\r\n' + _format_unborn_sire_block(sire_payload + b'\x00') + b'\r\n',
            b'[Species]\r\n0\r\n' + (b'; reframed-sire-begin\r\na\r\n' * 1500),
            b'[Species]\r\n0\r\n; reframed-sire-end\r\n',
        ):
            bad_pet = build_pet(breed=b'Calico', sex=1, unborn=1, litter=1, lnz=bad_lnz)
            with self.assertRaises(PetFileError):
                read_pet(bad_pet, BREEDS)


if __name__ == '__main__':
    unittest.main()
