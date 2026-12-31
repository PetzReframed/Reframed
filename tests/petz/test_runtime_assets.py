import base64
import hashlib
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from server.petz import runtime_assets as runtime


class RuntimeAssetsTests(unittest.TestCase):
    def fixture(self, root):
        (root/'native-application').mkdir(parents=True)
        (root/'help').mkdir()
        (root/runtime.HELP).write_bytes(b'{"help":"fixture"}')
        def entry(data, extension='json'):
            digest = hashlib.sha256(data).hexdigest(); name = digest+'.'+extension
            (root/'native-application'/name).write_bytes(data)
            return {'file': name, 'size': len(data), 'sha256': digest}
        strings, packet, blob = entry(b'{"strings":true}'), entry(b'{"packet":true}'), entry(b'\x00native bytes\xff', 'bin')
        deferred = entry(b'{"deferred":true}')
        manifest = {'format': 'petz-native-application-v1', 'strings': strings, 'entries': [packet], 'bytes': {'parts': [blob], 'size': blob['size']}, 'scenes': [{'packet': deferred, 'bytes': blob}]}
        (root/'native-application/manifest.json').write_bytes(runtime.canonical(manifest))
        (root/'source').mkdir(); (root/'source/private.pet').write_bytes(b'MUST NOT EXPORT')
        (root/'native-application/unreferenced.bin').write_bytes(b'MUST NOT EXPORT')
        (root/'audio').mkdir(); (root/'audio/research.wav').write_bytes(b'MUST NOT EXPORT')
        vocab = [{'module': 'Petz 5 Rez.dll', 'resource': 'VOICEREC_GLOBAL', 'bytes': base64.b64encode(b'actual fixture vocabulary').decode()}]
        (root/runtime.VOCABULARY).write_bytes(runtime.canonical({'resources': vocab}))
        (root/'notices').mkdir(); (root/runtime.BUNNY_NOTICE).write_bytes(b'CC0 provenance')
        self.record(root)
        return manifest

    def record(self, root):
        # A build's record (build.json): the SHA-256 of each file it wrote.
        files = {p.relative_to(root).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in root.rglob('*') if p.is_file() and p.name != 'build.json'}
        (root/'build.json').write_text(json.dumps({'format': 'petz-build-v2', 'files': files}), encoding='utf-8')

    def export(self, source, output):
        return runtime.export_runtime_assets(source, output)

    def test_restored_rooms_export_and_reopen_only_indexed_art(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self.fixture(root / 'source')
            rooms = root / 'rooms'
            family = rooms / 'Family Room'
            family.mkdir(parents=True)
            index = [{'room': 'Family Room', 'backdrop': 'FAMILYROOM', 'films': ['FIRE'], 'files': ['1.str']}]
            (rooms / 'rooms.json').write_text(json.dumps(index))
            for filename in ('FAMILYROOM.json', 'FAMILYROOM.jxl', 'FIRE.spr', 'FIRE.flh', '1.str', 'extra.env'):
                (family / filename).write_bytes(b'sample')
            export = runtime.export_runtime_assets(root / 'source', root / 'out', restored_rooms=rooms)
            files = {f.name for f in (export.restored_rooms_root / 'Family Room').iterdir()}
            self.assertEqual(files, {'FAMILYROOM.json', 'FAMILYROOM.jxl', 'FIRE.spr', 'FIRE.flh', '1.str'})
            (export.restored_rooms_root / 'Family Room' / 'FIRE.flh').write_bytes(b'broken')
            with self.assertRaisesRegex(ValueError, 'integrity'):
                runtime.load_runtime_assets(root / 'out')
            from server.petz.restored_room_files import restored_room_inventory
            for invalid in ('../1.str', 'C:/test.wav', 'FAMILYROOM.json', '1.env', '/A.wav'):
                index[0]['files'] = [invalid]
                (rooms / 'rooms.json').write_text(json.dumps(index))
                with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                    restored_room_inventory(rooms)
            index[0]['files'] = []
            index[0]['room'] = '../Family Room'
            (rooms / 'rooms.json').write_text(json.dumps(index))
            with self.assertRaisesRegex(ValueError, 'resource name'):
                runtime.export_runtime_assets(root / 'source', root / 'second', restored_rooms=rooms)

    def test_export_hashes_each_referenced_native_payload_once_per_tree(self):
        with tempfile.TemporaryDirectory() as tmp:
            source, output = Path(tmp) / 'source', Path(tmp) / 'output'
            manifest = self.fixture(source)
            # The root byte table and the deferred scene both point to this file.
            payload = Path('native-application') / manifest['scenes'][0]['bytes']['file']
            with patch.object(runtime, 'digest_file', wraps=runtime.digest_file) as digest:
                self.export(source, output)
            for root in (source, output):
                self.assertEqual(sum(call.args == (root / payload,) for call in digest.call_args_list), 1)

            shared = manifest['scenes'][0]['bytes']
            manifest['scenes'][0]['bytes'] = {**shared, 'size': shared['size'] + 1}
            (source / 'native-application/manifest.json').write_bytes(runtime.canonical(manifest))
            self.record(source)
            with self.assertRaisesRegex(ValueError, 'Native payload integrity mismatch'):
                self.export(source, Path(tmp) / 'conflict')

    def test_widescreen_export_requires_complete_room_set_and_checks_copied_bytes(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source, art, output = root / 'source', root / 'art', root / 'output'
            self.fixture(source)
            art.mkdir()
            art_files = runtime.WIDESCREEN_FILES | {'wide-p4-circusn.jxl', 'wide-p4-beachr.jxl', 'wide-p4-toycloset.jxl',
                                                     'wide-familyroom-window.jxl', 'wide-p4-familyroomr-window.jxl',
                                                     'wide-p4-kitchenn-fridge-door.jxl', 'wide-p4-snowscene-smoke.jxl',
                                                     'wide-p4-snowscenen-fixtures.jxl', 'wide-p4-circus-fixtures.jxl',
                                                     'wide-p4-backyard-twig.jxl', 'wide-p4-backyardn-twig.jxl',
                                                     'wide-p4-backyardr-twig.jxl', 'wide-p4-beachn-lighting.jxl',
                                                     'wide-p4-beachr-lighting.jxl', 'wide-p4-wildwestn-lighting.jxl'}
            for name in art_files:
                (art / name).write_bytes(name.encode())
            (art / 'unrelated.jxl').write_bytes(b'unlisted')
            for unused in ('wide-fantasycastlen.jxl', 'wide-oldadoptioncenter.jxl', 'wide-p4-circusr.jxl',
                           'wide-p4-southseas-wave.jxl', 'wide-p4-southseasn-wave.jxl', 'wide-p4-southseasr-wave.jxl'):
                (art / unused).write_bytes(b'unused room picture')
            runtime.export_runtime_assets(source, output, widescreen_art=art)
            folder = output / 'widescreen'
            self.assertEqual({path.name for path in folder.iterdir()}, art_files)
            self.assertTrue((folder / 'wide-fantasycastle.jxl').is_file())
            self.assertTrue((folder / 'wide-adoptioncenter.jxl').is_file())
            self.assertFalse((folder / 'wide-fantasycastlen.jxl').exists())
            self.assertFalse((folder / 'wide-oldadoptioncenter.jxl').exists())
            target = folder / 'wide-kitchenn.jxl'
            self.assertEqual(target.read_bytes(), target.name.encode())
            target.write_bytes(b'X' * target.stat().st_size)
            with self.assertRaisesRegex(ValueError, 'Runtime payload integrity mismatch'):
                runtime.load_runtime_assets(output)
            (art / target.name).unlink()
            with self.assertRaises(FileNotFoundError):
                runtime.export_runtime_assets(source, root / 'incomplete', widescreen_art=art)

    def test_export_checks_copied_help_against_the_approved_build(self):
        with tempfile.TemporaryDirectory() as tmp:
            source, output = Path(tmp) / 'source', Path(tmp) / 'output'
            self.fixture(source)
            copyfile = runtime.shutil.copyfile

            def copy(src, dst):
                copyfile(src, dst)
                if src == source / runtime.HELP:
                    dst.write_bytes(b'X' * dst.stat().st_size)

            with patch.object(runtime.shutil, 'copyfile', side_effect=copy):
                with self.assertRaisesRegex(ValueError, 'Runtime payload integrity mismatch: help/'):
                    self.export(source, output)

    def oddballz_fixture(self, folder):
        folder.mkdir()
        data = b'original authored pixels'
        digest = hashlib.sha256(data).hexdigest()
        row = {'file': digest + '.bin', 'size': len(data), 'sha256': digest}
        (folder / row['file']).write_bytes(data)
        manifest = {'format': 'oddballz-bundle-v1', 'eggs': [], 'playpens': [],
                    'files': {'egg-info/strings/441': row.copy(), 'egg-tips/WA': row.copy(), 'cat-sounds/WA': row.copy(), 'art/alias': row.copy()}}
        (folder / 'manifest.json').write_bytes(runtime.canonical(manifest))
        return manifest, row

    def test_babyz_export_contains_only_the_stock_page_and_its_referenced_assets(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self.fixture(root / 'source')
            house = root / 'house'
            (house / 'assets').mkdir(parents=True)
            module = b'export const room = "Nursery";'
            asset = 'assets/' + hashlib.sha256(module).hexdigest() + '.mjs'
            (house / asset).write_bytes(module)
            page = f'<form id="babyz-stock-form"></form><script src="./{asset}"></script>'.encode()
            (house / 'index.html').write_bytes(page)
            (house / 'stock-house.sha256').write_text(hashlib.sha256(page).hexdigest())
            (house / 'private.baby').write_bytes(b'private')
            (house / 'assets' / ('0' * 64 + '.png')).write_bytes(b'unreferenced')
            result = runtime.export_runtime_assets(root / 'source', root / 'runtime', babyz_house=house)
            self.assertEqual(result.babyz_house_root, root / 'runtime/babyz')
            self.assertEqual({p.relative_to(result.babyz_house_root).as_posix()
                              for p in result.babyz_house_root.rglob('*') if p.is_file()},
                             {'index.html', 'stock-house.sha256', asset})
            (result.babyz_house_root / asset).write_bytes(b'damaged')
            with self.assertRaisesRegex(ValueError, 'integrity'):
                runtime.load_runtime_assets(root / 'runtime')
            (house / asset).write_bytes(b'damaged')
            with self.assertRaisesRegex(ValueError, 'integrity'):
                runtime.export_runtime_assets(root / 'source', root / 'corrupt', babyz_house=house)

    def test_babyz_export_rejects_personal_pages_changed_builds_and_unsafe_references(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self.fixture(root / 'source')
            house = root / 'house'
            house.mkdir()
            form = b'<form id="babyz-stock-form"></form>'
            shell = b'<div id="babyz-start" data-babyz-stock-house="true"></div>'
            (house / 'index.html').write_bytes(shell)
            (house / 'stock-house.sha256').write_text(hashlib.sha256(shell).hexdigest())
            self.assertEqual(runtime.export_runtime_assets(root / 'source', root / 'shell', babyz_house=house).babyz_house_root,
                             root / 'shell/babyz')
            for index, page in enumerate((b'<main>private</main>', form + b'<div id="babyz-saved-baby"></div>',
                                          shell + b'<span id="babyz-saved-baby"></span>',
                                          form + b'<img src="./assets/../private.baby">', form)):
                with self.subTest(index=index):
                    (house / 'index.html').write_bytes(page)
                    digest = hashlib.sha256(page).hexdigest() if page != form else '0' * 64
                    (house / 'stock-house.sha256').write_text(digest)
                    with self.assertRaises(ValueError):
                        runtime.export_runtime_assets(root / 'source', root / str(index), babyz_house=house)

    def test_optional_oddballz_exports_only_authored_files_and_verifies_each_blob_once(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp); source = root / 'input'; self.fixture(source)
            bundle = root / 'bundle'; _, row = self.oddballz_fixture(bundle)
            (bundle / ('0' * 64 + '.bin')).write_bytes(b'unreferenced')
            (bundle / 'source.txt').write_text('unused', encoding='utf8')
            out = root / 'prepared'
            with patch.object(runtime, 'digest_file', wraps=runtime.digest_file) as during_export:
                exported = runtime.export_runtime_assets(source, out, oddballz_bundle=bundle)
            for blob in (bundle / row['file'], exported.oddballz_bundle_root / row['file']):
                self.assertEqual(sum(call.args == (blob,) for call in during_export.call_args_list), 1)
            self.assertEqual(exported.oddballz_bundle_root, out / 'oddballz/bundle')
            self.assertEqual({p.name for p in exported.oddballz_bundle_root.iterdir()}, {'manifest.json', row['file']})
            self.assertEqual((exported.oddballz_bundle_root / 'manifest.json').read_bytes(), (bundle / 'manifest.json').read_bytes())
            with patch.object(runtime, 'digest_file', wraps=runtime.digest_file) as digest_file:
                loaded = runtime.load_runtime_assets(out)
            blob = loaded.oddballz_bundle_root / row['file']
            self.assertEqual(sum(call.args == (blob,) for call in digest_file.call_args_list), 1)
            self.assertEqual(blob.read_bytes(), (bundle / row['file']).read_bytes())
            self.assertIsNone(self.export(source, root / 'old').oddballz_bundle_root)

    def test_optional_oddballz_rejects_invalid_rows_and_mismatched_descriptor(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp); source = root / 'input'; self.fixture(source)
            bundle = root / 'bundle'; manifest, row = self.oddballz_fixture(bundle)
            path = bundle / 'manifest.json'
            for change in [{'file': '../private.bin'}, {'file': row['file'].upper()},
                           {'sha256': '0' * 64}, {'size': row['size'] + 1}, {'size': True}]:
                with self.subTest(change=change):
                    manifest['files']['art/alias'] = {**row, **change}
                    path.write_bytes(runtime.canonical(manifest))
                    with self.assertRaises(ValueError):
                        runtime.export_runtime_assets(source, root / 'bad', oddballz_bundle=bundle)
                    self.assertFalse((root / 'bad').exists())
            manifest['files']['art/alias'] = row
            path.write_bytes(runtime.canonical(manifest))
            source_blob = bundle / row['file']
            original = source_blob.read_bytes()
            source_blob.unlink()
            with self.assertRaisesRegex(ValueError, 'integrity'):
                runtime.export_runtime_assets(source, root / 'missing', oddballz_bundle=bundle)
            source_blob.write_bytes(b'x' * len(original))
            with self.assertRaisesRegex(ValueError, 'integrity'):
                runtime.export_runtime_assets(source, root / 'corrupt', oddballz_bundle=bundle)
            source_blob.write_bytes(original)
            out = root / 'prepared'
            prepared = runtime.export_runtime_assets(source, out, oddballz_bundle=bundle)
            blob = prepared.oddballz_bundle_root / row['file']
            blob.write_bytes(b'x' * row['size'])
            with self.assertRaisesRegex(ValueError, 'integrity'):
                runtime.load_runtime_assets(out)
            # A descriptor agreeing with tampered file bytes still disagrees
            # with the digest named by the authored Oddballz manifest.
            for entry in prepared.manifest['files']:
                if entry['path'].endswith(row['file']):
                    entry['sha256'] = hashlib.sha256(blob.read_bytes()).hexdigest()
            (out / runtime.DESCRIPTOR).write_bytes(runtime.canonical(prepared.manifest))
            with self.assertRaisesRegex(ValueError, 'integrity'):
                runtime.load_runtime_assets(out)

    def test_optional_oddballz_packets_are_payload_files_and_a_packed_row_names_one(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp); source = root / 'input'; self.fixture(source)
            bundle = root / 'bundle'; manifest, row = self.oddballz_fixture(bundle)
            data = b'a packet that holds many items'
            digest = hashlib.sha256(data).hexdigest()
            packet = {'file': digest + '.bin', 'size': len(data), 'sha256': digest, 'bytes': 64}
            (bundle / packet['file']).write_bytes(data)
            # A packed row's size and hash describe decoded data: no file of that name exists.
            item = {'packet': 'eggs/WA', 'offset': 2, 'size': 6, 'sha256': '1' * 64}
            manifest['packets'] = {'eggs/WA': packet}
            manifest['files']['egg-tips/WA'] = item
            path = bundle / 'manifest.json'; path.write_bytes(runtime.canonical(manifest))
            self.assertEqual(runtime.oddballz_file_records(bundle),
                             {row['file']: (row['size'], row['sha256']), packet['file']: (len(data), digest)})
            out = root / 'prepared'
            exported = runtime.export_runtime_assets(source, out, oddballz_bundle=bundle)
            self.assertEqual({p.name for p in exported.oddballz_bundle_root.iterdir()}, {'manifest.json', row['file'], packet['file']})
            self.assertEqual(runtime.load_runtime_assets(out).oddballz_bundle_root, out / 'oddballz/bundle')
            for change in [lambda m: m['files'].__setitem__('egg-tips/WA', {**item, 'packet': 'eggs/HK'}),
                           lambda m: m['files'].__setitem__('egg-tips/WA', {**item, 'packet': 7}),
                           lambda m: m['files'].__setitem__('egg-tips/WA', {**item, 'file': row['file']}),
                           # A packed item's own descriptor: its place must lie inside the packet's unpacked bytes (64).
                           lambda m: m['files'].__setitem__('egg-tips/WA', {**item, 'offset': -1}),
                           lambda m: m['files'].__setitem__('egg-tips/WA', {**item, 'offset': 59}),
                           lambda m: m['files'].__setitem__('egg-tips/WA', {**item, 'offset': 2.0}),
                           lambda m: m['files'].__setitem__('egg-tips/WA', {**item, 'size': 0}),
                           lambda m: m['files'].__setitem__('egg-tips/WA', {**item, 'size': -6}),
                           lambda m: m['files'].__setitem__('egg-tips/WA', {**item, 'sha256': 'not-a-hash'}),
                           lambda m: m['files'].__setitem__('egg-tips/WA', {'packet': 'eggs/WA'}),
                           lambda m: m['packets'].__setitem__('eggs/WA', {**packet, 'bytes': 0}),
                           lambda m: m.__setitem__('packets', [packet]),
                           lambda m: m['packets'].__setitem__('eggs/WA', {**packet, 'file': '../' + packet['file']}),
                           lambda m: m['packets'].__setitem__('eggs/WA', {**packet, 'size': len(data) + 1}),
                           lambda m: m['packets'].__setitem__('eggs/WA', {**item}),
                           lambda m: m['packets'].__setitem__('../x', packet)]:
                changed = json.loads(json.dumps(manifest)); change(changed)
                path.write_bytes(runtime.canonical(changed))
                with self.assertRaises(ValueError):
                    runtime.export_runtime_assets(source, root / 'bad', oddballz_bundle=bundle)
                self.assertFalse((root / 'bad').exists())
            path.write_bytes(runtime.canonical(manifest))
            (bundle / packet['file']).write_bytes(data[::-1])
            with self.assertRaisesRegex(ValueError, 'integrity'):
                runtime.export_runtime_assets(source, root / 'corrupt', oddballz_bundle=bundle)

    def test_optional_oddballz_rejects_symlinked_payload(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp); source = root / 'input'; self.fixture(source)
            bundle = root / 'bundle'; _, row = self.oddballz_fixture(bundle)
            blob = bundle / row['file']; outside = root / 'outside'; blob.rename(outside)
            try: blob.symlink_to(outside)
            except OSError: self.skipTest('Host does not permit creating symlinks')
            with self.assertRaisesRegex(ValueError, 'symlink'):
                runtime.export_runtime_assets(source, root / 'bad', oddballz_bundle=bundle)
            self.assertFalse((root / 'bad').exists())

    def test_export_is_exact_runtime_only_and_deterministic(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); source=root/'input'; self.fixture(source)
            first=self.export(source,root/'one'); second=self.export(source,root/'two')
            self.assertEqual(first.manifest,second.manifest)
            self.assertEqual((first.root/runtime.DESCRIPTOR).read_bytes(),(second.root/runtime.DESCRIPTOR).read_bytes())
            self.assertFalse((first.root/'source').exists()); self.assertFalse((first.root/'audio').exists())
            self.assertFalse((first.application_bundle_root/'unreferenced.bin').exists())
            self.assertFalse(hasattr(first,'resource_root'))
            for row in first.manifest['files']:
                if row['path'] != runtime.VOCABULARY:self.assertEqual((first.root/row['path']).read_bytes(),(source/row['path']).read_bytes())
            self.assertEqual(first.voice_vocabulary[0]['resource'],'VOICEREC_GLOBAL')

    def test_v2_native_manifest_exports_every_named_byte_file(self):
        with tempfile.TemporaryDirectory() as temp:
            source = Path(temp)/'imported'; self.fixture(source)
            bundle = source/'native-application'; manifest = json.loads((bundle/'manifest.json').read_bytes())
            def blob(data):
                digest = hashlib.sha256(data).hexdigest(); (bundle/(digest+'.bin')).write_bytes(data)
                return {'file': digest+'.bin', 'size': len(data), 'sha256': digest}
            room, toy = blob(b'room bytes'), blob(b'toy bytes!')
            manifest.update(format='petz-native-application-v2', bytes={'size': 20, 'files': [{'name': 'Area/Room.env', **room}, {'name': 'Toyz/Ball.toy', **toy}]})
            (bundle/'manifest.json').write_bytes(runtime.canonical(manifest))
            names = runtime.native_inventory(source)
            self.assertLessEqual({'native-application/'+room['file'], 'native-application/'+toy['file']}, names)
            (bundle/toy['file']).write_bytes(b'toy bytes?')
            with self.assertRaisesRegex(ValueError, 'integrity'): runtime.native_inventory(source)
            (bundle/toy['file']).write_bytes(b'toy bytes!'); manifest['bytes']['size'] = 21
            (bundle/'manifest.json').write_bytes(runtime.canonical(manifest))
            with self.assertRaisesRegex(ValueError, 'size mismatch'): runtime.native_inventory(source)

    def test_corruption_extra_files_and_traversal_are_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); source=root/'input'; self.fixture(source); exported=self.export(source,root/'out')
            (exported.root/'private.pet').write_bytes(b'not permitted')
            with self.assertRaisesRegex(ValueError,'unlisted'):runtime.load_runtime_assets(exported.root)
            (exported.root/'private.pet').unlink()
            target=exported.help_packet; original=target.read_bytes();target.write_bytes(b'x'*len(original))
            with self.assertRaisesRegex(ValueError,'integrity'):runtime.load_runtime_assets(exported.root)
            target.write_bytes(original)
            descriptor=exported.manifest; descriptor['files'][0]['path']='../outside'
            (exported.root/runtime.DESCRIPTOR).write_bytes(runtime.canonical(descriptor))
            with self.assertRaisesRegex(ValueError,'path'):runtime.load_runtime_assets(exported.root)

    def test_unapproved_native_manifest_cannot_escape_or_copy_unknown_payload(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); source=root/'input'; manifest=self.fixture(source)
            manifest['entries'][0]['file']='../private.pet'
            (source/'native-application/manifest.json').write_bytes(runtime.canonical(manifest))
            with self.assertRaisesRegex(ValueError,'descriptor'):self.export(source,root/'out')
            self.assertFalse((root/'out').exists())

    def test_a_file_changed_since_its_build_or_not_built_is_not_exported(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); source=root/'input'; self.fixture(source)
            (source/runtime.HELP).write_bytes(b'{"help":"changed"}')
            with self.assertRaisesRegex(ValueError,'build recorded'):self.export(source,root/'out')
            self.record(source); (source/runtime.VOCABULARY).unlink(); self.record(source)
            with self.assertRaisesRegex(ValueError,'build recorded'):self.export(source,root/'out')
            self.assertFalse((root/'out').exists())

    def test_the_voice_files_a_browser_keeps_are_never_exported(self):
        # Vosk and the dictionary table are served from the server's own voice folder (PETZ_VOICE_ENGINE_DIR), not
        # from the export: installed and listed in the source, they still stay out, and so does their folder.
        from server.petz import voice_engine
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); source=root/'input'; self.fixture(source)
            names=[*voice_engine.kept_file_names(),*voice_engine.kept_licence_files()]
            for name in names:
                (source/'voice'/name).parent.mkdir(parents=True,exist_ok=True);(source/'voice'/name).write_bytes(b'kept '+name.encode())
            listed={name:(len(b'kept '+name.encode()),hashlib.sha256(b'kept '+name.encode()).hexdigest()) for name in voice_engine.kept_file_names()}
            with patch.object(voice_engine,'kept_files',lambda:listed):
                self.assertTrue(voice_engine.vosk_engine_available(source/'voice'))
                exported=self.export(source,root/'out')
            self.assertEqual(exported.manifest['voice'],{'engines':[]})
            self.assertFalse(exported.voice_root.exists())
            self.assertFalse(any(row['path'].startswith('voice/') for row in exported.manifest['files']))
            # A copy of them inside the export is an unlisted file like any other.
            (exported.voice_root/'dictionary').mkdir(parents=True);(exported.voice_root/'dictionary/LICENSE').write_bytes(b'licence')
            with self.assertRaisesRegex(ValueError,'unlisted'):runtime.load_runtime_assets(exported.root)

    def test_the_optional_moonshine_engine_is_exported_when_installed(self):
        from server.petz import voice_engine
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); source=root/'input'; self.fixture(source)
            for name in (*voice_engine.ENGINE_FILES,*voice_engine.MOONSHINE_LICENSE_FILES):
                (source/'voice/engine'/name).parent.mkdir(parents=True,exist_ok=True);(source/'voice/engine'/name).write_bytes(b'// '+name.encode())
            for name in voice_engine.MODEL_FILES:
                (source/'voice/model'/voice_engine.MODEL_NAME/name).parent.mkdir(parents=True,exist_ok=True);(source/'voice/model'/voice_engine.MODEL_NAME/name).write_bytes(b'model')
            (source/'voice/engine/index.js.map').write_bytes(b'incidental file not served')
            exported=self.export(source,root/'out')
            self.assertEqual(exported.manifest['voice'],{'engines':['moonshine']})
            self.assertTrue((exported.voice_root/'engine/LICENSE').is_file())
            self.assertFalse((exported.voice_root/'engine/index.js.map').exists())

    def test_symlink_rejected_if_platform_permits_creation(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); source=root/'input'; self.fixture(source); exported=self.export(source,root/'out')
            original=exported.help_packet; original.unlink(); outside=root/'outside';outside.write_bytes(b'unsafe')
            try:original.symlink_to(outside)
            except OSError:self.skipTest('Host does not permit creating symlinks')
            with self.assertRaisesRegex(ValueError,'symlink'):runtime.load_runtime_assets(exported.root)

    def test_windows_reparse_attributes_rejected_without_symlink_privilege(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            with patch.object(Path,'is_symlink',return_value=False), patch.object(Path,'is_junction',return_value=False,create=True), patch.object(Path,'lstat',return_value=SimpleNamespace(st_file_attributes=stat.FILE_ATTRIBUTE_REPARSE_POINT)):
                with self.assertRaisesRegex(ValueError,'symlink'):runtime.checked_path(root,'native-application/manifest.json')
            with patch.object(Path,'is_symlink',return_value=False), patch.object(Path,'is_junction',return_value=True,create=True):
                with self.assertRaisesRegex(ValueError,'symlink'):runtime.checked_path(root,'native-application/manifest.json')

    @unittest.skipUnless(os.name=='nt','Windows junction test')
    def test_real_windows_directory_junction_is_rejected_and_target_preserved(self):
        pwsh=shutil.which('pwsh')
        if not pwsh:self.skipTest('PowerShell 7 unavailable')
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);source=root/'input';self.fixture(source);exported=self.export(source,root/'out')
            target=root/'target';target.mkdir();marker=target/'keep.txt';marker.write_bytes(b'preserve me')
            link=exported.root/'unexpected-junction'
            result=subprocess.run([str(pwsh),'-NoProfile','-NonInteractive','-Command',"$ErrorActionPreference='Stop'; New-Item -ItemType Junction -Path $env:PETZ_TEST_JUNCTION -Target $env:PETZ_TEST_TARGET | Out-Null"],env={**os.environ,'PETZ_TEST_JUNCTION':str(link),'PETZ_TEST_TARGET':str(target)},capture_output=True,text=True,timeout=15,creationflags=subprocess.CREATE_NO_WINDOW)
            if result.returncode:self.skipTest('Host junction creation unavailable: '+result.stderr)
            try:
                self.assertTrue(runtime.is_link(link))
                with self.assertRaisesRegex(ValueError,'symlink|reparse'):runtime.load_runtime_assets(exported.root)
            finally:
                self.assertEqual(link.parent,exported.root)
                os.rmdir(link)  # Remove only the junction itself, never recurse into its target.
            self.assertEqual(marker.read_bytes(),b'preserve me')

    def test_bunny_notice_follows_embedded_packet_without_copying_wav_sources(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);source=root/'input';manifest=self.fixture(source)
            packet=runtime.canonical({'source':'port: CC0 rabbit recording (assets/source/bunny-sounds/LICENSE.md)'})
            digest=hashlib.sha256(packet).hexdigest();filename=digest+'.json'
            (source/'native-application'/filename).write_bytes(packet)
            manifest['entries']=[{'key':'breeds','file':filename,'size':len(packet),'sha256':digest}]
            (source/'native-application/manifest.json').write_bytes(runtime.canonical(manifest))
            folder=source/'source/bunny-sounds';folder.mkdir();(folder/'original.wav').write_bytes(b'no raw source')
            self.record(source)
            exported=self.export(source,root/'out')
            self.assertEqual((exported.root/runtime.BUNNY_NOTICE).read_bytes(),b'CC0 provenance')
            self.assertFalse((exported.root/'source').exists())


if __name__=='__main__':unittest.main()
