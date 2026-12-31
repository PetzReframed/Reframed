"""Private player uploads use the Rehome reader's generated pet and file fixtures."""

import sqlite3
import unittest

from server.online import pets
from server.petz.pet_file import read_pet
from tests.petz.test_rehoming import bitmap, build_pet, companion, module_header, package, sound_bank


class PetUploadTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.db.execute('PRAGMA foreign_keys = ON')
        self.db.execute('CREATE TABLE players (id TEXT PRIMARY KEY)')
        pets.init(self.db)
        with self.db:
            self.db.execute("INSERT INTO players VALUES ('first'), ('second')")

    def store(self, player, payload):
        upload = pets.validate_upload(payload)
        with self.db:
            return pets.replace(self.db, player, upload)

    def test_private_original_survives_a_runner_edit_and_has_only_public_summary_fields(self):
        original = build_pet()
        expected = read_pet(original)
        payload = package(original, [companion('textures', 'Coat.bmp', bitmap())])
        shown = self.store('first', payload)
        self.assertEqual(shown, {key: expected[key] for key in ('name', 'breed', 'species')})
        self.assertEqual(pets.describe(self.db, 'first'), shown)
        self.assertIsNone(pets.load(self.db, 'second'))
        self.assertIsNone(pets.describe(self.db, 'second'))
        game = pets.load(self.db, 'first')
        game['pet'] = ''
        game['files'].clear()
        self.assertEqual(pets.load(self.db, 'first'), payload)

    def test_matching_hex_breed_and_assets_are_replaced_and_deleted_with_the_pet(self):
        original = build_pet(breed=b'Patchwork')
        files = [companion('catz', 'Patchwork.cat', module_header()),
                 companion('textures', 'Coat.bmp', bitmap()),
                 companion('palettes', 'Autumn.bmp', bitmap()),
                 companion('sounds', 'Voice.pzsound', sound_bank())]
        payload = package(original, files)
        self.assertEqual(pets.validate_upload(payload).bundle(), payload)
        self.store('first', payload)
        self.store('second', payload)
        self.assertEqual(pets.load(self.db, 'first'), payload)
        replacement = package(build_pet(), [])
        self.store('first', replacement)
        self.assertEqual(pets.load(self.db, 'first'), replacement)
        self.assertEqual(pets.load(self.db, 'second'), payload)
        with self.db:
            pets.delete(self.db, 'second')
        self.assertIsNone(pets.load(self.db, 'second'))
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM pet_files').fetchone()[0], 0)
        self.assertEqual(pets.load(self.db, 'first'), replacement)

    def test_expired_player_rejoining_under_same_id_has_no_old_pet_or_files(self):
        self.store('first', package(build_pet(), [companion('textures', 'Coat.bmp', bitmap())]))
        with self.db:
            self.db.execute("DELETE FROM players WHERE id = 'first'")
            self.db.execute("INSERT INTO players VALUES ('first')")
        self.assertIsNone(pets.describe(self.db, 'first'))
        self.assertIsNone(pets.load(self.db, 'first'))
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM pet_files').fetchone()[0], 0)

    def test_invalid_uploads_and_broken_file_references_leave_previous_pet_untouched(self):
        prior = package(build_pet(), [])
        self.store('first', prior)
        custom = build_pet(breed=b'Patchwork')
        cat = companion('catz', 'Patchwork.cat', module_header())
        texture = companion('textures', 'Coat.bmp', bitmap())
        cases = [None, {'pet': '%'}, dict(prior, player_id='second'), package(b'PK', []),
                 package(custom, []), package(custom, [dict(cat, name='Other.cat')]),
                 package(custom, [cat, dict(texture, name='../Coat.bmp')]),
                 package(custom, [cat, texture, dict(texture, name='COAT.bmp')]),
                 package(custom, [cat, dict(texture, name='Coat.zip')]),
                 package(custom, [cat, companion('textures', 'Coat.bmp', b'MZ')]),
                 package(custom, [cat] * (pets.MAX_FILES + 1))]
        for index, payload in enumerate(cases):
            with self.subTest(index=index), self.assertRaises(pets.UploadError):
                self.store('first', payload)
        self.assertEqual(pets.load(self.db, 'first'), prior)

    def test_limits_apply_before_json_or_base64_expansion(self):
        with self.assertRaises(pets.UploadError) as request:
            pets.check_upload_body(b'[' * 65537)
        self.assertEqual(request.exception.status, 413)
        with self.assertRaises(pets.UploadError) as pet:
            pets.validate_upload({'pet': 'A' * (4 * ((pets.MAX_PET_BYTES + 2) // 3) + 1)})
        self.assertEqual(pet.exception.status, 413)

    def test_rollback_restores_original_and_companions_on_failed_replacement(self):
        prior = package(build_pet(), [companion('textures', 'Coat.bmp', bitmap())])
        self.store('first', prior)
        self.db.execute("""CREATE TRIGGER fail_write BEFORE INSERT ON pet_files
                           BEGIN SELECT RAISE(ABORT, 'file write failed'); END""")
        with self.assertRaises(sqlite3.IntegrityError):
            self.store('first', package(build_pet(), [companion('palettes', 'Autumn.bmp', bitmap())]))
        self.assertEqual(pets.load(self.db, 'first'), prior)
