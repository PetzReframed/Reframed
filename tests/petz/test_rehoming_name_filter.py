"""The name check in rehoming (server/petz/rehoming.py with server/petz/name_filter.py): an upload whose pet name fails is refused
and nothing is stored; the previous owner's name and comments never travel; a relative's name that fails is stored as
"Unknown"; a stored pet that fails is kept but hidden; the settings. The pets are the synthetic ones of test_rehoming.py."""
from dataclasses import replace
import base64
import logging
from pathlib import Path
import struct
import tempfile
import unittest

from server.petz.pet_file import PICTURE, UNKNOWN, read_pet, sanitize, shared_texts
from server.petz.rehoming import NAME_WORK, RehomingConfig, RehomingRejected, RehomingStore, load_rehoming_config
from tests.petz.built_pets import names
from tests.petz.test_rehoming import BREEDS, ancestry, build_pet, claim, http_server, pet_name, request, reseal, store, text, upload


def family(name=None, mother=b'Mother', grandmother=b'Granny', breed=None):
    """The pet's own family record with a mother and a grandmother; name (bytes) defaults to the built cat's."""
    name = pet_name().encode() if name is None else name
    old = ancestry(grandmother, b'Owner Gamma')
    return ancestry(name, b'Owner Alpha', [ancestry(mother, b'Owner Beta', [old if breed is None else old.replace(text(b'Calico'), text(breed), 1)])])


def refused(case, target, data, address='198.51.100.1'):
    with case.assertRaises(RehomingRejected) as caught:
        upload(target, data, address)
    return caught.exception.status, str(caught.exception)


class PetTextTests(unittest.TestCase):
    def test_reader_finds_the_own_name_and_the_relatives_texts(self):
        pet = build_pet(family=family(), unborn=1, litter=1)
        texts = shared_texts(pet, read_pet(pet, BREEDS))
        # Header name, own family record, then the unborn litter's record (it comes first in the file) and the family tree.
        self.assertEqual(texts[:2], [pet_name(), pet_name()])
        self.assertEqual(sorted(texts[2:]), sorted(['Kitten', 'Calico', 'Calico', 'Mother', 'Calico', 'Granny', 'Calico']))

    def test_sanitize_replaces_only_the_relatives_texts_that_fail(self):
        pet = build_pet(family=family(mother=b'Zorp', breed=b'Zorp Breed'))
        clean = sanitize(pet, BREEDS, lambda value: 'Zorp' in value)
        self.assertNotIn(b'Zorp', clean)
        self.assertEqual(clean.count(UNKNOWN), 2)
        texts = shared_texts(clean, read_pet(clean, BREEDS))
        self.assertEqual(texts, [pet_name(), pet_name(), 'Calico', 'Unknown', 'Calico', 'Granny', 'Unknown'])
        self.assertEqual(sanitize(pet, BREEDS), sanitize(pet, BREEDS, lambda value: False))  # nothing fails: the copy is the plain one
        self.assertEqual(read_pet(clean, BREEDS)['facts'], read_pet(pet, BREEDS)['facts'])


class UploadTests(unittest.TestCase):
    def test_blocked_pet_name_is_refused_and_nothing_is_stored(self):
        with store(uploads_per_ip=50) as (target, clock, root):
            for name in (b'Shit', b'sh1t', b'S H I T', b'Fluffyshit', b'Sh\xeft', b'\x8ahit', b'Ass2', b'Big Dick'):
                with self.subTest(name=name), self.assertLogs('server.petz.rehoming', logging.INFO) as logs:
                    self.assertEqual(refused(self, target, build_pet(name=name)), (422, 'name-blocked'))
                # The log says that a name was refused, never which.
                self.assertEqual(logs.output, ['INFO:server.petz.rehoming:Rehoming: an upload was refused by the name check'])
            self.assertEqual(list(root.rglob('*.pet')) + list(root.rglob('.pending-*')), [])
            self.assertEqual(target.list(), [])
            # The same pet under an innocent name is stored; names that only contain or resemble a blocked word pass.
            for index, name in enumerate((pet_name().encode(), b'Cassie', b'Shitake', b'Cockapoo', b'Pussycat', b'Bass Hit')):
                upload(target, build_pet(name=name), f'198.51.100.{index + 2}')
            self.assertEqual(sorted(pet['name'] for pet in target.list()), sorted(['Bass Hit', pet_name(), 'Cassie', 'Cockapoo', 'Pussycat', 'Shitake']))

    def test_the_name_in_the_pets_own_family_record_is_checked_too(self):
        # A crafted file: an innocent header name over a blocked name in the pet's own family record (the Family Tree shows it).
        with store() as (target, clock, root):
            self.assertEqual(refused(self, target, build_pet(family=family(name=b'Shit'))), (422, 'name-blocked'))
            self.assertEqual(list(root.rglob('*.pet')), [])

    def test_owner_name_and_comments_never_travel(self):
        # Whatever the previous owner typed about themselves stays behind: the owner name (also where the family tree
        # repeats it as the adopter), the Petz Profile comment and the saved comment rows. None of it is name-checked.
        with store() as (target, clock, root):
            typed = (b'Shitty Owner', b'Owner Beta', b'a fucking comment', b'an old shit note')
            pet = build_pet(owner=typed[0], comment=typed[2], rows=(typed[3], b'second row'), family=ancestry(pet_name().encode(), typed[0], [ancestry(b'Mother', typed[1])]))
            for value in typed:
                self.assertIn(value, pet)
            receipt = upload(target, pet)
            stored = next((root / 'available').glob('*.pet')).read_bytes()
            served = base64.b64decode(claim(target, receipt['id'])['pet'])
            self.assertEqual(served, stored)
            for value in typed + (b'second row',):
                self.assertNotIn(value, stored)
            # The stored copy is what the game writes for a pet without an owner name or comments: zero-length texts,
            # no comment rows; every adopter in the family tree is "unknown", the game's word for no name. It still reads as a whole pet.
            loaded = read_pet(stored, BREEDS)
            self.assertEqual((loaded['owner'][1], loaded['comment'][1], loaded['commentRows'][1] - loaded['commentRows'][0]), (0, 0, 4))
            self.assertEqual(struct.unpack_from('<i', stored, loaded['commentRows'][0])[0], 0)
            self.assertEqual({stored[start + 4:start + 4 + length] for start, length in loaded['adopters']}, {b'unknown'})
            self.assertNotIn(b'Adoption Center', stored)
            self.assertEqual((loaded['name'], loaded['facts']), (pet_name(), read_pet(pet, BREEDS)['facts']))
            self.assertEqual(stored[loaded['picture']:], pet[pet.rindex(PICTURE):])
            self.assertEqual(reseal(stored), stored)  # both checksums are those of the changed file

    def test_a_pet_stored_by_an_earlier_version_is_handed_over_as_this_version_stores_pets(self):
        # In the directory: a readable pet that still has an owner name, a person as adopter and comments (as a
        # version that kept them would have stored it). The claim hands it over without them; the file is not rewritten.
        with store() as (target, clock, root):
            receipt = upload(target, build_pet())
            path = next((root / 'available').glob('*.pet'))
            old = build_pet(owner=b'Adoption Center', comment=b'kept note', family=ancestry(pet_name().encode(), b'Adoption Center', [ancestry(b'Mother', b'Owner Beta')]))
            path.write_bytes(old)
            served = base64.b64decode(claim(target, receipt['id'])['pet'])
            self.assertEqual(served, sanitize(old))
            loaded = read_pet(served, BREEDS)
            self.assertEqual((loaded['owner'][1], loaded['comment'][1]), (0, 0))
            self.assertEqual({served[start + 4:start + 4 + length] for start, length in loaded['adopters']}, {b'unknown'})
            for value in (b'Adoption Center', b'Owner Beta', b'kept note', b'An old note'):
                self.assertNotIn(value, served)
            self.assertEqual(next((root / 'claimed').glob('*.pet')).read_bytes(), old)
            self.assertEqual(sanitize(served), served)  # sanitizing again changes nothing

    def test_relatives_names_that_fail_are_stored_as_unknown(self):
        with store() as (target, clock, root):
            receipt = upload(target, build_pet(family=family(mother=b'Sh1thead', grandmother=b'Granny', breed=b'Fuck Breed')))
            stored = next((root / 'available').glob('*.pet')).read_bytes()
            for value in (b'Sh1thead', b'Fuck'):
                self.assertNotIn(value, stored)
            self.assertEqual(shared_texts(stored, read_pet(stored, BREEDS)), [pet_name(), pet_name(), 'Calico', 'Unknown', 'Calico', 'Granny', 'Unknown'])
            self.assertEqual([pet['id'] for pet in target.list()], [receipt['id']])

    def test_work_for_a_crafted_family_tree_is_bounded(self):
        # More text than NAME_WORK allows: the rest of the tree is not read, and is stored as "Unknown".
        made = []
        def node(depth):
            # In file order: sixty 64-character names of look-alike symbols (the slowest kind to read), then plain names.
            made.append(b'1!1!' * 15 + b'%04d' % len(made) if len(made) < 60 else b'Kit%d' % len(made))
            return ancestry(made[-1], b'x', [node(depth - 1), node(depth - 1)] if depth else ())
        tree = ancestry(pet_name().encode(), b'x', [node(7), node(7)])
        self.assertEqual(len(made), 510)
        self.assertGreater(60 * (64 + 4 * 64), NAME_WORK)
        with store() as (target, clock, root):
            upload(target, build_pet(family=tree))
            stored = next((root / 'available').glob('*.pet')).read_bytes()
            texts = shared_texts(stored, read_pet(stored, BREEDS))
            # The first names were read (and pass); from where the work ran out, every name not yet seen is "Unknown".
            self.assertEqual(texts[:4], [pet_name(), pet_name(), 'Calico', made[0].decode()])
            kept = [value for value in texts[2:] if value not in ('Calico', 'Unknown')]
            self.assertEqual(kept, [name.decode() for name in made[:len(kept)]])
            self.assertTrue(40 < len(kept) < 60, len(kept))
            self.assertEqual(texts.count('Unknown'), len(made) - len(kept))
            self.assertEqual(len(target.list()), 1)

    def test_filter_off_stores_any_name(self):
        with store(name_filter=False) as (target, clock, root):
            self.assertIsNone(target.names)
            upload(target, build_pet(name=b'Shit', family=family(name=b'Shit', mother=b'Fuck')))
            self.assertEqual([pet['name'] for pet in target.list()], ['Shit'])
            self.assertIn(b'Fuck', next((root / 'available').glob('*.pet')).read_bytes())
            with self.assertRaises(RehomingRejected) as caught:
                target.name_rules()
            self.assertEqual(caught.exception.status, 404)


class StoredPetTests(unittest.TestCase):
    def test_stored_pet_that_fails_is_kept_but_not_listed_previewed_or_claimed(self):
        with tempfile.TemporaryDirectory() as temporary:
            config = RehomingConfig(enabled=True, directory=Path(temporary) / 'rehoming', name_filter=False)
            before = RehomingStore(config, breeds=BREEDS)
            bad = upload(before, build_pet(name=b'Shit'), '1.1.1.1')
            second = names()['secondAdopted'].encode()  # a second pet (tests/petz/test-pets.js ADOPTION_NAMES)
            relative = upload(before, build_pet(name=second, family=family(name=second, mother=b'Fuckface')), '1.1.1.2')
            good = upload(before, build_pet(name=pet_name().encode()), '1.1.1.3')
            # The same directory with the check on, as after an upgrade or a restart with a new word.
            target = RehomingStore(replace(config, name_filter=True), breeds=BREEDS)
            with self.assertLogs('server.petz.rehoming', logging.WARNING) as logs:
                self.assertEqual([pet['id'] for pet in target.list()], [good['id']])
            self.assertEqual(sorted(logs.output), sorted(f'WARNING:server.petz.rehoming:Rehoming: stored pet {pet["id"]} is hidden by the name check' for pet in (bad, relative)))
            with self.assertNoLogs('server.petz.rehoming', logging.WARNING):  # read once per pet, warned once
                self.assertEqual(len(target.list()), 1)
            for pet in (bad, relative):
                with self.assertRaises(RehomingRejected) as caught:
                    target.preview(pet['id'])
                self.assertEqual((caught.exception.status, str(caught.exception)), (404, 'adopted'))
                with self.assertRaises(RehomingRejected) as caught:
                    claim(target, pet['id'])
                self.assertEqual((caught.exception.status, str(caught.exception)), (409, 'adopted'))
            self.assertEqual(len(list((Path(temporary) / 'rehoming' / 'available').glob('*.pet'))), 3)  # kept for the owner to review
            self.assertEqual(target.preview(good['id'])['name'], pet_name())
            # The uploader's own withdrawal still removes a hidden pet.
            self.assertEqual(target.withdraw(bad['id'], {'withdraw': bad['withdraw']}), {'withdrawn': True})
            # An allowed word lists the pet again after a restart.
            allowed = Path(temporary) / 'allowed.txt'
            allowed.write_text('# reviewed\nfuckface\n', encoding='utf-8')
            again = RehomingStore(replace(config, name_filter=True, allowed_words=allowed), breeds=BREEDS)
            self.assertEqual(sorted(pet['name'] for pet in again.list()), sorted([pet_name(), second.decode()]))

    def test_review_command_lists_the_hidden_pets(self):
        import contextlib
        import io
        from unittest import mock
        from server.petz import name_filter
        with tempfile.TemporaryDirectory() as temporary:
            config = RehomingConfig(enabled=True, directory=Path(temporary) / 'rehoming', name_filter=False)
            target = RehomingStore(config, breeds=BREEDS)
            upload(target, build_pet(name=b'Shit'), '1.1.1.1')
            upload(target, build_pet(name=pet_name().encode()), '1.1.1.2')
            out = io.StringIO()
            with mock.patch('server.petz.rehoming.load_rehoming_config', return_value=replace(config, name_filter=True)), contextlib.redirect_stdout(out):
                name_filter.main()
            self.assertIn("pet name: 'Shit'", out.getvalue())
            self.assertIn('1 stored pet(s) hidden', out.getvalue())
            self.assertNotIn(pet_name(), out.getvalue())


class SettingsTests(unittest.TestCase):
    def test_settings(self):
        default = load_rehoming_config(path='missing', environ={})
        self.assertEqual((default.name_filter, default.blocked_words, default.allowed_words), (True, None, None))
        self.assertEqual(RehomingConfig().name_filter, True)
        self.assertFalse(load_rehoming_config(path='missing', environ={'PETZ_REHOMING_NAME_FILTER': 'false'}).name_filter)
        with self.assertRaises(ValueError):
            load_rehoming_config(path='missing', environ={'PETZ_REHOMING_NAME_FILTER': 'off'})
        with tempfile.TemporaryDirectory() as temporary:
            blocked, allowed = Path(temporary) / 'blocked.txt', Path(temporary) / 'allowed.txt'
            blocked.write_text('zorp\n*blarg*\n', encoding='utf-8')
            allowed.write_text('dick\n', encoding='utf-8')
            env = Path(temporary) / '.env'
            env.write_text(f'PETZ_REHOMING_ENABLED=true\nPETZ_REHOMING_DIR={temporary}/pets\nPETZ_REHOMING_BLOCKED_WORDS_FILE={blocked}\nPETZ_REHOMING_ALLOWED_WORDS_FILE="{allowed}" # reviewed weekly\n', encoding='utf-8')
            config = load_rehoming_config(path=env, environ={})
            self.assertEqual((config.name_filter, config.blocked_words, config.allowed_words), (True, blocked.resolve(), allowed.resolve()))
            target = RehomingStore(config, breeds=BREEDS)
            self.assertEqual(refused(self, target, build_pet(name=b'Zorp')), (422, 'name-blocked'))
            self.assertEqual(refused(self, target, build_pet(name=b'Megablarg')), (422, 'name-blocked'))
            upload(target, build_pet(name=b'Dick'), '1.1.1.9')
            self.assertEqual(target.name_rules()['word'][-1], 'zorp')
            # A relative path is read from the project folder, like PETZ_REHOMING_DIR.
            relative = load_rehoming_config(path='missing', environ={'PETZ_REHOMING_BLOCKED_WORDS_FILE': 'local/words/blocked.txt'})
            self.assertEqual(relative.blocked_words.parts[-3:], ('local', 'words', 'blocked.txt'))
            self.assertTrue(relative.blocked_words.is_absolute())
            # A missing or malformed file stops an enabled server at its start; a disabled one never reads it.
            for bad in (replace(config, blocked_words=Path(temporary) / 'gone.txt'), replace(config, allowed_words=env)):
                with self.assertRaises(ValueError):
                    RehomingStore(bad, breeds=BREEDS)
            self.assertIsNone(RehomingStore(replace(config, enabled=False, blocked_words=Path(temporary) / 'gone.txt')).names)
            self.assertIsNone(RehomingStore(replace(config, name_filter=False, blocked_words=Path(temporary) / 'gone.txt'), breeds=BREEDS).names)


class HttpTests(unittest.TestCase):
    def test_rules_endpoint_and_refusal(self):
        with http_server() as server:
            self.assertIs(request(server, 'GET', '/api/runtime-config')[1]['rehoming']['nameFilter'], True)
            status, rules = request(server, 'GET', '/api/rehoming/name-rules')
            self.assertEqual((status, set(rules)), (200, {'maxLength', 'cp1252', 'letters', 'symbols', 'anywhere', 'word', 'allowed'}))
            self.assertEqual(request(server, 'GET', '/api/rehoming/name-rules?x=1')[0], 400)
            self.assertEqual(request(server, 'POST', '/api/rehoming/name-rules', {})[0], 404)
            pet = {'pet': base64.b64encode(build_pet(name=b'Sh1t')).decode()}
            self.assertEqual(request(server, 'POST', '/api/rehoming/pets', pet), (422, {'error': 'name-blocked'}))
            self.assertEqual(request(server, 'GET', '/api/rehoming/pets')[1], {'pets': []})
        with http_server(False) as server:
            self.assertEqual(request(server, 'GET', '/api/rehoming/name-rules')[0], 404)

    def test_filter_off_gives_the_page_no_rules(self):
        import threading
        from types import SimpleNamespace
        from server.shared.crash_reports import CrashReportConfig
        from server.shared.server import PetzHTTPServer, handler_for
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            names = root / 'web' / 'content' / 'pet-names' / 'en'
            names.mkdir(parents=True)
            (names / 'calico.json').write_text('{"breed": "Calico", "names": ["A"]}', encoding='utf-8')
            handler = handler_for(SimpleNamespace(breeds={}, scenes={}), web_root=root / 'web', content_images=root / 'web' / 'images', runtime_config={},
                                  crash_report_config=CrashReportConfig(enabled=False), rehoming_config=RehomingConfig(enabled=True, directory=root / 'rehoming', name_filter=False))
            handler.log_message = lambda *args: None
            server = PetzHTTPServer(('127.0.0.1', 0), handler)
            thread = threading.Thread(target=server.serve_forever, kwargs={'poll_interval': .02}, daemon=True)
            thread.start()
            try:
                self.assertEqual(request(server, 'GET', '/api/runtime-config')[1]['rehoming'], {'enabled': True, 'maxPetBytes': 262144, 'visitSeconds': 60})
                self.assertEqual(request(server, 'GET', '/api/rehoming/name-rules'), (404, {'error': 'The name check is off'}))
                self.assertEqual(request(server, 'POST', '/api/rehoming/pets', {'pet': base64.b64encode(build_pet(name=b'Sh1t')).decode()})[0], 201)
            finally:
                server.shutdown(); server.server_close(); thread.join(2)


if __name__ == '__main__':
    unittest.main()
