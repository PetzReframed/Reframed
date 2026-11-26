import hashlib
import io
import json
import unittest
from unittest.mock import Mock
from zipfile import ZIP_STORED, ZipFile

from tests.petz.check_browser_packed_breed import CAT, DOG, NOTICE, check_player_backup, fulfill_closed_breed_intake, package
from tests.petz.packed_breed_scene import score
from tests.petz.built_pets import names


class PackedBreedFixtureTests(unittest.TestCase):
    def test_closed_intake_recomputes_response_length(self):
        original = '{"mods":{"allowBreedPacks":true,"localImport":true}}'
        route = Mock()
        route.fetch.return_value = Mock(status=200, headers={'content-length':str(len(original)), 'content-encoding':'gzip'})
        route.fetch.return_value.json.return_value = json.loads(original)
        fulfill_closed_breed_intake(route)
        expected = {'mods':{'allowBreedPacks':False,'localImport':True}}
        self.assertEqual(len(json.dumps(expected,separators=(',',':'))), len(original)+1)
        route.fulfill.assert_called_once_with(status=200,content_type='application/json',json=expected)

    def test_named_actor_pixels_require_stable_background_and_exclude_prior_actor(self):
        width = 32
        background = bytes(3*width*width)
        image = bytearray(background)
        colour = bytes.fromhex('304fb0')
        for y in range(8,20):
            for x in range(8,20):
                k = 3*(width*y+x)
                image[k:k+3] = colour
        rect, view = (16,16,40,40), (0,0,64,64)
        def compare(ref, avoid=(), target=rect):
            return score([background,ref],(width,width,image),target,avoid,view,[0x304fb0])
        changed, coat, ring, quiet = compare(background)
        self.assertEqual((changed,coat), (144,144))
        self.assertGreater(ring,24)
        self.assertEqual(quiet,ring)
        self.assertEqual(compare(image)[:2], (0,0))
        self.assertEqual(compare(background,[rect])[:2], (0,0))
        self.assertEqual(compare(background,target=(42,42,52,52))[:2], (0,0))

    def test_player_backup_references_the_exact_pack_without_copying_it(self):
        for spec, expected_path in [(CAT, rb'\Resource\Catz\Hexcat.cat'), (DOG, rb'\Resource\Dogz\Dexdog.dog')]:
            with self.subTest(breed=spec.name):
                self.check_transfer(spec, expected_path)

    def check_transfer(self, spec, path):
        packed = package(b'private fixture', spec)
        pet = bytearray(0x306)
        pet[0x202:0x202+len(path)] = path
        key = spec.pack_id + '@1.0.0'
        sha = lambda data: hashlib.sha256(data).hexdigest()
        lock = json.dumps({'engineVersion': 'git-'+'1'*40, 'order': [key], 'packs': [{'key': key, 'source': 'local',
                          'packageSha256': sha(packed), 'packageBytes': len(packed)}]}).encode()
        name = names()['adopted']  # the backed-up pet (tests/petz/test-pets.js ADOPTION_NAMES)
        manifest = {'pets': [{'path': f'Adopted Petz\\{name}.pet', 'id': sha(pet)}], 'mods': {'id': sha(lock)}}
        buffer = io.BytesIO()
        with ZipFile(buffer, 'w') as archive:
            archive.writestr('backup.json', json.dumps(manifest))
            archive.writestr(f'Pets/{name}.pet', bytes(pet))
            archive.writestr('Mods/lock.json', lock)
        self.assertFalse(check_player_backup(buffer.getvalue(), packed, name, spec, engine_commit='1'*40))
        with self.assertRaises(AssertionError):
            check_player_backup(buffer.getvalue(), packed, name, spec, engine_commit='2'*40)
        with self.assertRaises(AssertionError):
            check_player_backup(buffer.getvalue(), package(b'another breed', spec), name, spec)

    def test_archive_preserves_member_name_bytes_and_notice(self):
        for spec, member in [(CAT, 'assets/breeds/Hexcat.cat'), (DOG, 'assets/breeds/Dexdog.dog')]:
            with self.subTest(breed=spec.name):
                self.check_archive(spec, member)

    def check_archive(self, spec, member):
        source = b'fixture-only bytes\x00\xff'
        raw = package(source, spec)
        self.assertEqual(raw, package(source, spec))
        with ZipFile(io.BytesIO(raw)) as archive:
            self.assertEqual(archive.namelist(), ['manifest.json', member, NOTICE])
            self.assertEqual(archive.read(member), source)
            self.assertTrue(all(row.compress_type == ZIP_STORED for row in archive.infolist()))
            manifest = json.loads(archive.read('manifest.json'))
            self.assertEqual(manifest['notices'], [NOTICE])
            self.assertEqual(manifest['categories'], ['breeds'])
            self.assertEqual([(row['path'],row['type']) for row in manifest['files']], [(member,'breeds'),(NOTICE,'notice')])
            for row in manifest['files']:
                data = archive.read(row['path'])
                self.assertEqual((row['bytes'],row['sha256']), (len(data),hashlib.sha256(data).hexdigest()))
