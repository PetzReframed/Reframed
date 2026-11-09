"""Synthetic offline compression tests; no original installation or network."""
import gzip
import hashlib
import json
import os
from pathlib import Path
import stat
import tempfile
import unittest
from unittest.mock import patch

from tools import prepare_http_compression as tool


class CompressionTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / 'raw'
        self.out = Path(self.temp.name) / 'compressed'
        self.root.mkdir()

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


if __name__ == '__main__':
    unittest.main()
