"""Synthetic offline compression tests; no original installation or network."""
import gzip
import hashlib
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from tools.shared import prepare_http_compression as tool


class CompressionTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / 'raw'
        self.out = Path(self.temp.name) / 'compressed'
        self.root.mkdir()

    def test_unknown_compression_kind_is_rejected_before_writing_output(self):
        with self.assertRaisesRegex(ValueError, '^Compression kind must be '):
            tool.prepare(self.root, self.out, 'other')
        self.assertFalse(self.out.exists())

    def entry(self, raw, extension='.json'):
        sha = hashlib.sha256(raw).hexdigest()
        name = sha + extension
        (self.root / name).write_bytes(raw)
        return {'file': name, 'sha256': sha, 'size': len(raw)}

    def bundle(self):
        strings = self.entry(b'{"strings":"' + b'word ' * 300 + b'"}')
        startup = self.entry(b'{"startup":"' + b'row ' * 300 + b'"}')
        binary = self.entry(b'original bytes' * 500, '.bin')
        deferred = self.entry(b'{"scene":"' + b'room ' * 300 + b'"}')
        scene_bytes = self.entry(b'scene bytes' * 500, '.bin')
        value = {'format': 'petz-native-application-v1', 'strings': strings,
                 'entries': [{'key': 'wildWest', **startup}],
                 'bytes': {'size': binary['size'], 'parts': [binary]},
                 'scenes': [{'key': 'wildWest', 'packet': deferred, 'bytes': scene_bytes}]}
        self.write_manifest(value)
        return value

    def write_manifest(self, value):
        (self.root / 'manifest.json').write_text(json.dumps(value))

    def test_v2_bundle_lists_every_named_byte_file(self):
        value = self.bundle()
        room, toy = self.entry(b'room bytes ' * 500, '.bin'), self.entry(b'toy bytes ' * 500, '.bin')
        value.update(format='petz-native-application-v2', bytes={'size': room['size'] + toy['size'], 'files': [
            {'name': 'Area/Room.env', **room}, {'name': 'Toyz/Ball.toy', **toy}]})
        self.write_manifest(value)
        result = tool.prepare(self.root, self.out, 'bundle')
        self.assert_encoded(result)
        self.assertLessEqual({room['file'], toy['file']}, {entry['path'] for entry in result['entries']})
        value['bytes']['size'] += 1; self.write_manifest(value)
        with self.assertRaisesRegex(ValueError, 'size mismatch'):
            tool.prepare(self.root, self.out, 'bundle')
        value['bytes'] = {'size': room['size'], 'parts': [room]}; self.write_manifest(value)
        with self.assertRaisesRegex(ValueError, 'descriptor'):
            tool.prepare(self.root, self.out, 'bundle')

    def assert_encoded(self, result):
        for entry in result['entries']:
            raw = (self.root / entry['path']).read_bytes()
            encoded = (self.out / entry['gzip']).read_bytes()
            self.assertEqual(gzip.decompress(encoded), raw)
            self.assertLess(len(encoded), len(raw))
            self.assertEqual(len(raw), entry['rawSize'])
            self.assertEqual(len(encoded), entry['gzipSize'])
            self.assertEqual(tool.digest(raw), entry['rawSha256'])
            self.assertEqual(tool.digest(encoded), entry['gzipSha256'])
            self.assertEqual(encoded[4:8], b'\0' * 4)
            self.assertEqual(encoded[3], 0)  # no original filename

    def test_bundle_inventory_includes_deferred_and_excludes_unlisted_files(self):
        self.bundle()
        (self.root / 'private.pet').write_bytes(b'private save' * 100)
        extra = self.entry(b'unlisted resource' * 100, '.bin')
        before = {p.name: (p.read_bytes(), p.stat().st_mtime_ns) for p in self.root.iterdir()}
        result = tool.prepare(self.root, self.out, 'bundle')
        self.assertEqual(len(result['entries']), 5)
        self.assertNotIn(extra['file'], [entry['path'] for entry in result['entries']])
        self.assert_encoded(result)
        self.assertEqual(before, {p.name: (p.read_bytes(), p.stat().st_mtime_ns) for p in self.root.iterdir()})
        self.assertEqual(result['sourceManifestSha256'], tool.file_digest(self.root / 'manifest.json'))

    def test_engine_is_deterministic_skips_dynamic_catalog_and_larger_gzip(self):
        for name in ('app.js', 'style.css', 'index.html', 'kernel.wasm'):
            (self.root / name).write_bytes(b'repeated code' * 100)
        (self.root / 'tiny.js').write_bytes(b'x')
        (self.root / 'browser-i18n.js').write_bytes(b'dynamic catalog' * 100)
        (self.root / 'secret.pet').write_bytes(b'private' * 100)
        result = tool.prepare(self.root, self.out, 'engine')
        first = {p.name: p.read_bytes() for p in self.out.iterdir()}
        self.assertEqual(len(result['entries']), 4)
        self.assert_encoded(result)
        self.assertEqual(result, tool.prepare(self.root, self.out, 'engine'))
        self.assertEqual(first, {p.name: p.read_bytes() for p in self.out.iterdir()})

    def test_legacy_single_binary_descriptor(self):
        value = self.bundle()
        value['bytes'] = value['bytes']['parts'][0]
        self.write_manifest(value)
        self.assertEqual(len(tool.prepare(self.root, self.out, 'bundle')['entries']), 5)

    def test_invalid_inventory_is_rejected_before_publication(self):
        changes = [lambda value: value['strings'].update(file='../escape.json'),
                   lambda value: value['strings'].update(size=True),
                   lambda value: value['bytes'].update(size=-1),
                   lambda value: value['bytes'].update(parts=[]),
                   lambda value: value['entries'].append(dict(value['entries'][0])),
                   lambda value: value['scenes'][0].update(key=[]),
                   lambda value: value['scenes'][0]['bytes'].update(file='bad.bin')]
        for change in changes:
            with self.subTest(change=change):
                value = self.bundle(); change(value); self.write_manifest(value)
                with self.assertRaises(ValueError): tool.prepare(self.root, self.out, 'bundle')
                self.assertFalse((self.out / tool.MANIFEST).exists())

    def test_duplicate_json_fields_are_rejected(self):
        self.bundle()
        path = self.root / 'manifest.json'
        path.write_text(path.read_text().replace('{', '{"format":"wrong",', 1))
        with self.assertRaisesRegex(ValueError, 'Duplicate'): tool.prepare(self.root, self.out, 'bundle')

    def test_wrong_resource_bytes_do_not_replace_previous_manifest(self):
        value = self.bundle()
        tool.prepare(self.root, self.out, 'bundle')
        previous = (self.out / tool.MANIFEST).read_bytes()
        (self.root / value['strings']['file']).write_bytes(b'corrupt')
        with self.assertRaisesRegex(ValueError, 'checksum'): tool.prepare(self.root, self.out, 'bundle')
        self.assertEqual((self.out / tool.MANIFEST).read_bytes(), previous)

    def test_input_change_preserves_previous_manifest_and_representations(self):
        path = self.root / 'app.js'; path.write_bytes(b'old code ' * 200)
        tool.prepare(self.root, self.out, 'engine')
        previous = {p.name: p.read_bytes() for p in self.out.iterdir()}
        path.write_bytes(b'new code ' * 200)
        compress = tool.gzip_bytes
        def mutate(raw):
            encoded = compress(raw)
            path.write_bytes(b'changed again ' * 200)
            return encoded
        with patch.object(tool, 'gzip_bytes', side_effect=mutate):
            with self.assertRaisesRegex(ValueError, 'changed'): tool.prepare(self.root, self.out, 'engine')
        for name, data in previous.items():
            self.assertEqual((self.out / name).read_bytes(), data)

    def test_engine_inventory_addition_prevents_publication(self):
        (self.root / 'app.js').write_bytes(b'code ' * 200)
        compress = tool.gzip_bytes
        def add_file(raw):
            (self.root / 'new.js').write_bytes(b'new source')
            return compress(raw)
        with patch.object(tool, 'gzip_bytes', side_effect=add_file):
            with self.assertRaisesRegex(ValueError, 'inventory changed'):
                tool.prepare(self.root, self.out, 'engine')
        self.assertFalse((self.out / tool.MANIFEST).exists())

    def test_output_cannot_overlap_raw_tree(self):
        for out in (self.root, self.root / 'compressed', self.root.parent):
            with self.assertRaisesRegex(ValueError, 'separate'): tool.prepare(self.root, out, 'engine')

    def test_manifest_is_published_last(self):
        (self.root / 'app.js').write_bytes(b'code ' * 200)
        real = tool.os.replace; targets = []
        def replace(source, target):
            targets.append(Path(target).name)
            return real(source, target)
        with patch.object(tool.os, 'replace', side_effect=replace):
            tool.prepare(self.root, self.out, 'engine')
        self.assertTrue(targets[0].endswith('.gz'))
        self.assertEqual(targets[-1], tool.MANIFEST)
        self.assertFalse(list(self.out.glob('.compression-*')))

    def test_permissions_are_set_before_each_atomic_publication(self):
        (self.root / 'app.js').write_bytes(b'code ' * 200)
        chmod, replace = tool.os.chmod, tool.os.replace
        readable = set(); published = []
        def make_readable(path, mode):
            self.assertEqual(mode, 0o644)
            self.assertTrue(Path(path).read_bytes())
            chmod(path, mode)
            readable.add(Path(path))
        def publish(source, target):
            self.assertIn(Path(source), readable)
            published.append(Path(target).name)
            return replace(source, target)
        with patch.object(tool.os, 'chmod', side_effect=make_readable), \
                patch.object(tool.os, 'replace', side_effect=publish):
            result = tool.prepare(self.root, self.out, 'engine')
        self.assertEqual(published, [entry['gzip'] for entry in result['entries']] + [tool.MANIFEST])

    @unittest.skipUnless(os.name == 'posix', 'POSIX permission bits are required')
    def test_gzip_and_manifest_are_readable_by_other_users_under_private_umask(self):
        self.bundle()
        (self.root / 'app.js').write_bytes(b'code ' * 200)
        previous_umask = os.umask(0o077)
        try:
            for kind in ('engine', 'bundle'):
                with self.subTest(kind=kind):
                    result = tool.prepare(self.root, self.out, kind)
                    self.assertTrue(result['entries'])
                    for name in [entry['gzip'] for entry in result['entries']] + [tool.MANIFEST]:
                        self.assertEqual(stat.S_IMODE((self.out / name).stat().st_mode), 0o644, name)
        finally:
            os.umask(previous_umask)

    def test_permission_failure_preserves_target_and_removes_temporary_file(self):
        self.out.mkdir()
        target = self.out / tool.MANIFEST
        for previous in (None, b'previous manifest'):
            with self.subTest(existing=previous is not None):
                if previous is not None: target.write_bytes(previous)
                with patch.object(tool.os, 'chmod', side_effect=PermissionError('chmod failed')), \
                        patch.object(tool.os, 'replace') as replace:
                    with self.assertRaisesRegex(PermissionError, 'chmod failed'):
                        tool.atomic_write(self.out.resolve(), tool.MANIFEST, b'new manifest')
                    replace.assert_not_called()
                if previous is None:
                    self.assertFalse(target.exists())
                else:
                    self.assertEqual(target.read_bytes(), previous)
                self.assertFalse(list(self.out.glob('.compression-*')))


@unittest.skipUnless(shutil.which('node'), 'Brotli representations are made by Node (tools/shared/http_brotli.mjs)')
class BrotliTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / 'raw'
        self.out = Path(self.temp.name) / 'compressed'
        self.root.mkdir()
        (self.root / 'app.js').write_bytes(b'export const game = "petz";\n' * 300)
        (self.root / 'style.css').write_bytes(b'.case{color:red}\n' * 300)
        (self.root / 'browser-i18n.js').write_bytes(b'dynamic catalog' * 100)

    def node(self, *args):
        return subprocess.run(['node', str(tool.BROTLI_SCRIPT), *map(str, args)], capture_output=True, text=True)

    def test_brotli_beside_gzip_decodes_to_the_raw_file_and_is_made_once(self):
        first = tool.prepare(self.root, self.out, 'engine', brotli='node')
        self.assertEqual([entry['path'] for entry in first['entries']], ['app.js', 'style.css'])
        for entry in first['entries']:
            body = (self.out / entry['br']).read_bytes()
            self.assertEqual(entry['br'], hashlib.sha256(body).hexdigest() + '.br')
            self.assertEqual((entry['brSize'], entry['brSha256']), (len(body), hashlib.sha256(body).hexdigest()))
            self.assertLess(entry['brSize'], entry['gzipSize'])
            self.assertEqual(stat.S_IMODE((self.out / entry['br']).stat().st_mode) & 0o444, 0o444)
        # The tool that made them decodes each one and compares it with the raw file.
        verified = self.node('--root', self.root, '--out', self.out, '--verify')
        self.assertEqual(verified.returncode, 0, verified.stderr)
        self.assertIn('Verified 2 brotli representations', verified.stdout)
        # Unchanged files are not compressed again: neither gzip nor brotli.
        with patch.object(tool, 'gzip_bytes', side_effect=AssertionError('compressed again')):
            self.assertEqual(tool.prepare(self.root, self.out, 'engine', brotli='node'), first)
        again = self.node('--root', self.root, '--out', self.out)
        self.assertIn('(0 compressed, 2 reused)', again.stdout)
        (self.root / 'app.js').write_bytes(b'export const game = "petz 5";\n' * 300)
        changed = self.node('--root', self.root, '--out', self.out)
        self.assertIn('(1 compressed, 1 reused)', changed.stdout)

    def test_a_cache_directory_supplies_unchanged_files_to_a_fresh_output(self):
        first = tool.prepare(self.root, self.out, 'engine', brotli='node')
        fresh = Path(self.temp.name) / 'fresh'
        with patch.object(tool, 'gzip_bytes', side_effect=AssertionError('compressed again')):
            self.assertEqual(tool.prepare(self.root, fresh, 'engine', brotli='node', cache=self.out), first)
        names = {name for entry in first['entries'] for name in (entry['gzip'], entry['br'])}
        self.assertEqual({p.name for p in fresh.iterdir()}, names | {tool.MANIFEST, tool.BROTLI_MANIFEST})
        for name in names:
            self.assertEqual((fresh / name).read_bytes(), (self.out / name).read_bytes())

    def test_identical_files_share_compression_but_keep_separate_routes(self):
        script = (self.root / 'app.js').read_bytes()
        (self.root / 'second.js').write_bytes(script)
        for name in ('tiny.js', 'tiny.css'):
            (self.root / name).write_bytes(b'x')
        prepared = Path(self.temp.name) / 'brotli'
        result = self.node('--root', self.root, '--out', prepared)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('(3 compressed, 2 reused)', result.stdout)
        with patch.object(tool, 'gzip_bytes', wraps=tool.gzip_bytes) as compress, \
                patch.object(tool, 'atomic_write', wraps=tool.atomic_write) as write:
            served = tool.prepare(self.root, self.out, 'engine', brotli=prepared)
        writes = [call.args[1] for call in write.call_args_list if call.args[1].endswith('.br')]
        self.assertEqual(len(writes), 2)
        self.assertEqual(len(set(writes)), 2)
        self.assertCountEqual([call.args[0] for call in compress.call_args_list],
                              [script, b'x', (self.root / 'style.css').read_bytes()])
        rows = {row['path']: row for row in served['entries']}
        self.assertEqual(set(rows), {'app.js', 'second.js', 'style.css'})
        self.assertEqual(rows['second.js'], {**rows['app.js'], 'path': 'second.js'})
        self.assertEqual(gzip.decompress((self.out / rows['second.js']['gzip']).read_bytes()), script)
        verified = self.node('--root', self.root, '--out', self.out, '--verify')
        self.assertEqual(verified.returncode, 0, verified.stderr)
        self.assertIn('(2 distinct streams decoded)', verified.stdout)
        (self.root / 'second.js').write_bytes(script[::-1])
        mismatch = self.node('--root', self.root, '--out', self.out, '--verify')
        self.assertNotEqual(mismatch.returncode, 0)
        self.assertIn('second.js', mismatch.stderr)
        (self.root / 'second.js').write_bytes(script)
        rows['second.js']['brSize'] += 1
        (self.out / tool.MANIFEST).write_text(json.dumps(served))
        mismatch = self.node('--root', self.root, '--out', self.out, '--verify')
        self.assertNotEqual(mismatch.returncode, 0)
        self.assertIn('Conflicting brotli representation: second.js', mismatch.stderr)

    def test_valid_gzip_from_another_route_is_rebuilt_on_cache_reuse(self):
        original = tool.prepare(self.root, self.out, 'engine')
        stale = json.loads((self.out / tool.MANIFEST).read_bytes())
        script, style = stale['entries']
        for field in ('gzip', 'gzipSize', 'gzipSha256'):
            script[field] = style[field]
        (self.out / tool.MANIFEST).write_text(json.dumps(stale), encoding='utf-8')
        fresh = Path(self.temp.name) / 'fresh'
        with patch.object(tool, 'gzip_bytes', wraps=tool.gzip_bytes) as compressed:
            self.assertEqual(tool.prepare(self.root, fresh, 'engine', cache=self.out), original)
        compressed.assert_called_once_with((self.root / 'app.js').read_bytes())

    def test_representations_prepared_by_node_alone_are_taken_only_for_the_same_raw_files(self):
        prepared = Path(self.temp.name) / 'brotli'
        made = self.node('--root', self.root, '--out', prepared)
        self.assertEqual(made.returncode, 0, made.stderr)
        listed = json.loads((prepared / tool.BROTLI_MANIFEST).read_text())
        self.assertEqual([entry['path'] for entry in listed['entries']], ['app.js', 'style.css'])  # the engine inventory
        result = tool.prepare(self.root, self.out, 'engine', brotli=prepared)
        self.assertTrue(all((self.out / entry['br']).read_bytes() == (prepared / entry['br']).read_bytes() for entry in result['entries']))
        self.assertFalse((self.out / tool.BROTLI_MANIFEST).exists())
        (self.root / 'app.js').write_bytes(b'export const game = "changed";\n' * 300)
        with self.assertRaisesRegex(ValueError, 'Missing or stale brotli'):
            tool.prepare(self.root, self.out, 'engine', brotli=prepared)
        damaged = prepared / listed['entries'][1]['br']
        damaged.write_bytes(b'x' * damaged.stat().st_size)
        (self.root / 'app.js').write_bytes(b'export const game = "petz";\n' * 300)
        with self.assertRaisesRegex(ValueError, 'checksum mismatch'):
            tool.prepare(self.root, self.out, 'engine', brotli=prepared)

    def test_node_refuses_a_representation_that_does_not_decode_to_its_raw_file(self):
        tool.prepare(self.root, self.out, 'engine', brotli='node')
        listed = json.loads((self.out / tool.MANIFEST).read_text())
        a, b = listed['entries']
        a.update(br=b['br'], brSize=b['brSize'], brSha256=b['brSha256'])  # an intact file, of another raw file
        (self.out / tool.MANIFEST).write_text(json.dumps(listed))
        refused = self.node('--root', self.root, '--out', self.out, '--verify')
        self.assertNotEqual(refused.returncode, 0)
        self.assertIn('does not decode to its raw file', refused.stderr)

    def test_help_packet_kind_lists_only_the_help_packet(self):
        help_root = Path(self.temp.name) / 'help'; help_root.mkdir()
        (help_root / 'petz5-help.json').write_bytes(b'{"topics":"' + b'help ' * 400 + b'"}')
        (help_root / 'other.json').write_bytes(b'{"other":"' + b'data ' * 400 + b'"}')
        result = tool.prepare(help_root, self.out, 'help', brotli='node')
        self.assertEqual([entry['path'] for entry in result['entries']], ['petz5-help.json'])
        self.assertIn('br', result['entries'][0])

    def test_voice_kind_lists_the_installed_vosk_files_and_nothing_else(self):
        from server.petz import voice_engine
        voice = Path(self.temp.name) / 'voice'; model = 'vosk/model/' + voice_engine.VOSK_MODEL_NAME + '/'
        files = {**{model + name: (name + ' ').encode() * 300 for name in voice_engine.VOSK_MODEL_FILES}, model + 'conf/mfcc.conf': b'--low-freq=20',
                 'vosk/model/LICENSE.txt': b'licence ' * 300, 'vosk/engine/' + voice_engine.VOSK_ENGINE[0]: b'export default 1;\n' * 300,
                 'dictionary/' + voice_engine.DICTIONARY_TABLE: b'table ' * 300, 'dictionary/LICENSE': b'licence ' * 300,
                 'engine/moonshine.mjs': b'export default 2;\n' * 300, 'model/base-en/tokenizer.bin': b'tokens ' * 300}
        for name, body in files.items():
            (voice / name).parent.mkdir(parents=True, exist_ok=True); (voice / name).write_bytes(body)
        # The files a browser keeps are the listed ones (server/petz/voice_engine_files.py): these stand in for them.
        listed = {name: (len(files[name]), hashlib.sha256(files[name]).hexdigest()) for name in voice_engine.kept_file_names()}
        patcher = patch.object(voice_engine, 'kept_files', lambda: listed); patcher.start(); self.addCleanup(patcher.stop)
        # Vosk is installed only with its licence files (server/petz/voice_engine.py): until then nothing is listed.
        self.assertEqual(tool.prepare(voice, self.out, 'voice')['entries'], [])
        for name in voice_engine.VOSK_LICENSE_FILES: (voice / 'vosk/engine' / name).write_bytes(b'licence ' * 300)
        result = tool.prepare(voice, self.out, 'voice', brotli='node')
        self.assertEqual(result['kind'], 'voice'); self.assertNotIn('sourceManifestSha256', result)
        # The served Vosk files; one too small to gain is left plain, as in every kind.
        self.assertEqual({entry['path'] for entry in result['entries']},
                         {'vosk/engine/' + voice_engine.VOSK_ENGINE[0], *(model + name for name in voice_engine.VOSK_MODEL_FILES)} - {model + 'conf/mfcc.conf'})
        self.assertTrue(all('br' in entry for entry in result['entries']))
        verified = self.node('--root', voice, '--out', self.out, '--verify')
        self.assertEqual(verified.returncode, 0, verified.stderr)
        self.assertIn(f"Verified {len(result['entries'])} brotli representations", verified.stdout)
        # Representations are made only of the listed bytes: other bytes of the same size under a listed name stop it.
        graph = voice / (model + 'graph/Gr.fst'); graph.write_bytes(bytes(reversed(graph.read_bytes())))
        with self.assertRaisesRegex(ValueError, 'Resource size or checksum mismatch: ' + model + 'graph/Gr.fst'):
            tool.prepare(voice, self.out, 'voice')

    def test_babyz_kind_lists_the_page_and_its_text_files_not_its_pictures_or_recordings(self):
        page = Path(self.temp.name) / 'babyz'; (page / 'assets').mkdir(parents=True)
        (page / 'index.html').write_bytes(b'<svg><g data-frame="0"></g></svg>\n' * 300)
        files = {extension: (extension + ' content ').encode() * 300 for extension in ('js', 'mjs', 'css', 'json', 'png', 'wav', 'flac')}
        names = {extension: hashlib.sha256(body).hexdigest() + '.' + extension for extension, body in files.items()}
        for extension, body in files.items():
            (page / 'assets' / names[extension]).write_bytes(body)
        result = tool.prepare(page, self.out, 'babyz', brotli='node')
        self.assertEqual((result['kind'], 'sourceManifestSha256' in result), ('babyz', False))
        self.assertEqual([entry['path'] for entry in result['entries']],
                         sorted(['index.html', *('assets/' + names[extension] for extension in ('js', 'mjs', 'css', 'json'))]))
        self.assertTrue(all('br' in entry for entry in result['entries']))
        verified = self.node('--root', page, '--out', self.out, '--verify')
        self.assertEqual(verified.returncode, 0, verified.stderr)
        # A text file is taken only as the bytes its name is the SHA-256 of.
        (page / 'assets' / names['mjs']).write_bytes(files['js'])
        with self.assertRaisesRegex(ValueError, 'Resource size or checksum mismatch: assets/' + names['mjs']):
            tool.prepare(page, self.out, 'babyz')


if __name__ == '__main__':
    unittest.main()
