import json
from pathlib import Path
import tempfile
import unittest

from tools.shared.prepare_http_compression import prepare, gzip_bytes, digest

from deploy import compression


class NegotiationTests(unittest.TestCase):
    def test_quality_and_identity(self):
        cases = [(None, 'identity'), ('', 'identity'), ('gzip', 'gzip'),
                 ('br, gzip, deflate', 'gzip'), ('gzip;q=0', 'identity'),
                 ('gzip;q=0.5', 'identity'), ('gzip;q=0.5,identity;q=0.1', 'gzip'),
                 ('identity;q=0,gzip', 'gzip'), ('*;q=0', None),
                 ('identity;q=0', None), ('br,identity;q=0', None),
                 ('*;q=1', 'gzip'), ('gzip;q=0,*;q=1', 'identity'),
                 ('*;q=0,identity;q=1', 'identity'), ('GZIP;Q=1.000', 'gzip'),
                 ('gzip;q=invalid', 'identity'), ('gzip;q=1;q=0', 'identity'),
                 ('gzip;q=0,gzip;q=1', 'identity'), ('gzip;q=1.001,identity;q=0', None)]
        for header, expected in cases:
            with self.subTest(header=header):
                self.assertEqual(compression.negotiate_encoding(header, True), expected)
        self.assertEqual(compression.negotiate_encoding('gzip', False), 'identity')
        self.assertIsNone(compression.negotiate_encoding('gzip,identity;q=0', False))


class IndexTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / 'raw'; self.root.mkdir()
        self.out = Path(self.temp.name) / 'encoded'
        self.path = self.root / 'app.js'; self.raw = b'original code ' * 400
        self.path.write_bytes(self.raw)
        self.manifest = prepare(self.root, self.out, 'engine')

    def index(self):
        return compression.CompressionIndex(self.root, self.out, 'engine')

    def rewrite(self):
        (self.out / compression.MANIFEST).write_text(json.dumps(self.manifest))

    def test_validated_prepared_representation(self):
        index = self.index()
        self.assertEqual(index.encoded_body(self.path, self.raw), gzip_bytes(self.raw))
        self.assertIsNone(index.encoded_body(self.root / 'unlisted.js', self.raw))

    def test_same_length_source_mutation_falls_back_identity(self):
        index = self.index(); changed = b'x' * len(self.raw)
        self.path.write_bytes(changed)
        self.assertIsNone(index.encoded_body(self.path, changed))
        with self.assertRaisesRegex(ValueError, 'checksum'): self.index()

    def test_encoded_mutation_or_deletion_falls_back_identity(self):
        index = self.index(); encoded = self.out / self.manifest['entries'][0]['gzip']
        encoded.write_bytes(b'x' * encoded.stat().st_size)
        self.assertIsNone(index.encoded_body(self.path, self.raw))
        with self.assertRaisesRegex(ValueError, 'checksum'): self.index()
        encoded.unlink()
        self.assertIsNone(index.encoded_body(self.path, self.raw))

    def test_hashes_cannot_disguise_wrong_decoded_contents(self):
        entry = self.manifest['entries'][0]; wrong = gzip_bytes(b'z' * len(self.raw))
        entry.update(gzip=digest(wrong) + '.gz', gzipSha256=digest(wrong), gzipSize=len(wrong))
        (self.out / entry['gzip']).write_bytes(wrong); self.rewrite()
        with self.assertRaisesRegex(ValueError, 'does not match'): self.index()

    def test_corrupt_gzip_with_matching_encoded_hash_fails_readiness(self):
        entry = self.manifest['entries'][0]
        invalid = b'not a gzip representation'
        entry.update(gzip=digest(invalid) + '.gz', gzipSha256=digest(invalid), gzipSize=len(invalid))
        (self.out / entry['gzip']).write_bytes(invalid); self.rewrite()
        with self.assertRaisesRegex(ValueError, 'Invalid gzip'):
            self.index()

    def test_decompression_is_bounded_by_declared_raw_size(self):
        entry = self.manifest['entries'][0]; wrong = gzip_bytes(b'z' * (len(self.raw) * 10))
        entry.update(gzip=digest(wrong) + '.gz', gzipSha256=digest(wrong), gzipSize=len(wrong))
        (self.out / entry['gzip']).write_bytes(wrong); self.rewrite()
        with self.assertRaisesRegex(ValueError, 'does not match'): self.index()

    def test_paths_duplicate_entries_and_dynamic_catalog_are_rejected(self):
        original = json.loads(json.dumps(self.manifest))
        changes = [lambda e: e.update(path='../app.js'), lambda e: e.update(gzip='../outside.gz'),
                   lambda e: e.update(rawSize=True), lambda e: e.update(path='browser-i18n.js')]
        (self.root / 'browser-i18n.js').write_bytes(self.raw)
        for change in changes:
            self.manifest = json.loads(json.dumps(original)); change(self.manifest['entries'][0]); self.rewrite()
            with self.assertRaises(ValueError): self.index()
        self.manifest = original; self.manifest['entries'].append(dict(original['entries'][0])); self.rewrite()
        with self.assertRaisesRegex(ValueError, 'Duplicate'): self.index()

    def test_bundle_requires_exact_source_manifest(self):
        source = {'format': 'petz-native-application-v1', 'strings': {}, 'entries': []}
        def descriptor(raw):
            value = {'sha256': digest(raw), 'file': digest(raw) + '.json', 'size': len(raw)}
            (self.root / value['file']).write_bytes(raw); return value
        source['strings'] = descriptor(b'"strings"' * 400)
        source['entries'] = [{'key': 'case', **descriptor(b'"packet"' * 400)}]
        (self.root / 'manifest.json').write_text(json.dumps(source))
        prepare(self.root, self.out, 'bundle')
        compression.CompressionIndex(self.root, self.out, 'bundle')
        (self.root / 'manifest.json').write_text(json.dumps(source) + ' ')
        with self.assertRaisesRegex(ValueError, 'different application manifest'):
            compression.CompressionIndex(self.root, self.out, 'bundle')


class BrotliIndexTests(unittest.TestCase):
    """Python cannot decode brotli: these use a stand-in file, since the index checks identity, not content."""
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / 'raw'; self.root.mkdir()
        self.out = Path(self.temp.name) / 'encoded'
        self.path = self.root / 'app.js'; self.raw = b'original code ' * 400
        self.path.write_bytes(self.raw)
        self.manifest = prepare(self.root, self.out, 'engine')
        self.packed = b'stand-in for a brotli stream'
        self.manifest['entries'][0].update(br=digest(self.packed) + '.br', brSize=len(self.packed), brSha256=digest(self.packed))
        (self.out / (digest(self.packed) + '.br')).write_bytes(self.packed)
        self.rewrite()

    def rewrite(self):
        (self.out / compression.MANIFEST).write_text(json.dumps(self.manifest))

    def index(self):
        return compression.CompressionIndex(self.root, self.out, 'engine')

    def test_negotiation_prefers_brotli_then_gzip_then_identity(self):
        cases = [('br, gzip, deflate', 'br'), ('gzip, br', 'br'), ('gzip', 'gzip'), ('br;q=0.5, gzip', 'gzip'),
                 ('br;q=0, gzip;q=0', 'identity'), ('br', 'br'), ('*', 'br'), ('br;q=0,*', 'gzip'),
                 ('br,identity;q=0', 'br'), ('identity', 'identity'), (None, 'identity'), ('br;q=0.2,identity;q=0.5', 'identity'),
                 ('*;q=0', None), ('BR;Q=1', 'br')]
        for header, expected in cases:
            with self.subTest(header=header):
                self.assertEqual(compression.negotiate_encoding(header, True, True), expected)
        self.assertEqual(compression.negotiate_encoding('br, gzip', True, False), 'gzip')
        self.assertEqual(compression.negotiate_encoding('br', False, False), 'identity')

    def test_both_representations_are_indexed_and_checked_against_the_raw_bytes(self):
        index = self.index()
        self.assertEqual(set(index.codings(self.path)), {'gzip', 'br'})
        self.assertEqual(index.codings(self.root / 'unlisted.js'), ())
        self.assertEqual(index.encoded_body(self.path, self.raw, 'br'), self.packed)
        self.assertEqual(index.encoded_body(self.path, self.raw), gzip_bytes(self.raw))
        self.assertIsNone(index.encoded_body(self.path, b'x' * len(self.raw), 'br'))

    def test_a_brotli_file_that_is_not_the_recorded_one_fails_readiness(self):
        entry = self.manifest['entries'][0]
        (self.out / entry['br']).write_bytes(b'y' * len(self.packed))
        with self.assertRaisesRegex(ValueError, 'checksum'): self.index()
        (self.out / entry['br']).write_bytes(self.packed)
        for change in (lambda e: e.update(br='../outside.br'), lambda e: e.update(brSize=e['rawSize']),
                       lambda e: e.update(brSha256='0' * 64), lambda e: e.pop('brSize')):
            original = dict(entry); change(entry); self.rewrite()
            with self.assertRaises(ValueError): self.index()
            entry.clear(); entry.update(original)

    def test_verified_body_serves_from_the_start_check_until_a_file_changes(self):
        index = self.index(); entry = self.manifest['entries'][0]
        self.assertEqual(index.verified_body(self.path, 'identity'), (self.raw, entry['rawSha256']))
        self.assertEqual(index.verified_body(self.path, 'gzip'), (gzip_bytes(self.raw), entry['gzipSha256']))
        self.assertEqual(index.verified_body(self.path, 'br'), (self.packed, entry['brSha256']))
        self.assertIsNone(index.verified_body(self.root / 'unlisted.js', 'identity'))
        self.assertIsNone(index.verified_body(self.path, 'deflate'))
        encoded = self.out / entry['br']; encoded.write_bytes(self.packed + b'!')
        self.assertIsNone(index.verified_body(self.path, 'br'))
        self.assertIsNotNone(index.verified_body(self.path, 'gzip'))
        self.path.write_bytes(self.raw + b'!')  # the raw file changed: none of its representations is served
        for coding in ('identity', 'gzip', 'br'):
            self.assertIsNone(index.verified_body(self.path, coding))

    def test_help_packet_index(self):
        help_root = Path(self.temp.name) / 'help'; help_root.mkdir(); out = Path(self.temp.name) / 'help-encoded'
        (help_root / 'petz5-help.json').write_bytes(b'{"topics":"' + b'help ' * 400 + b'"}')
        manifest = prepare(help_root, out, 'help')
        index = compression.CompressionIndex(help_root, out, 'help')
        self.assertEqual(index.codings(help_root / 'petz5-help.json'), ('gzip',))
        manifest['entries'][0]['path'] = 'other.json'; (help_root / 'other.json').write_bytes((help_root / 'petz5-help.json').read_bytes())
        (out / compression.MANIFEST).write_text(json.dumps(manifest))
        with self.assertRaisesRegex(ValueError, 'help'): compression.CompressionIndex(help_root, out, 'help')

    def test_voice_index_takes_only_vosk_files(self):
        voice = Path(self.temp.name) / 'voice'; out = Path(self.temp.name) / 'voice-encoded'; raw = b'graph arcs ' * 400
        for name in ('vosk/model/Gr.fst', 'engine/moonshine.mjs'):
            (voice / name).parent.mkdir(parents=True); (voice / name).write_bytes(raw)
        encoded = gzip_bytes(raw); out.mkdir(); (out / (digest(encoded) + '.gz')).write_bytes(encoded)
        entry = {'path': 'vosk/model/Gr.fst', 'rawSize': len(raw), 'rawSha256': digest(raw),
                 'gzip': digest(encoded) + '.gz', 'gzipSize': len(encoded), 'gzipSha256': digest(encoded)}
        def write(): (out / compression.MANIFEST).write_text(json.dumps({'format': 'petz-http-compression-v1', 'kind': 'voice', 'entries': [entry]}))
        write(); index = compression.CompressionIndex(voice, out, 'voice')
        self.assertEqual(index.codings(voice / 'vosk/model/Gr.fst'), ('gzip',))
        self.assertEqual(index.verified_body(voice / 'vosk/model/Gr.fst', 'gzip'), (encoded, digest(encoded)))
        with self.assertRaisesRegex(ValueError, 'Invalid compression manifest'): compression.CompressionIndex(voice, out, 'help')
        entry['path'] = 'engine/moonshine.mjs'; write()
        with self.assertRaisesRegex(ValueError, 'voice'): compression.CompressionIndex(voice, out, 'voice')

    def test_babyz_index_takes_the_page_and_its_content_addressed_text_files(self):
        page = Path(self.temp.name) / 'babyz'; out = Path(self.temp.name) / 'babyz-encoded'; raw = b'export const babble = 1;\n' * 400
        (page / 'assets').mkdir(parents=True); (page / 'index.html').write_bytes(b'<p>nursery</p>\n' * 400)
        name = 'assets/' + digest(raw) + '.mjs'; (page / name).write_bytes(raw)
        manifest = prepare(page, out, 'babyz')
        self.assertEqual([entry['path'] for entry in manifest['entries']], ['assets/' + digest(raw) + '.mjs', 'index.html'])
        index = compression.CompressionIndex(page, out, 'babyz')
        self.assertEqual((index.codings(page / 'index.html'), index.codings(page / name)), (('gzip',), ('gzip',)))
        # A recording, or a text file not named by its content, is no input of a page's representations.
        for path in ('assets/' + digest(raw) + '.wav', 'assets/' + '0' * 64 + '.mjs'):
            with self.subTest(path=path):
                (page / path).write_bytes(raw)
                manifest['entries'][0]['path'] = path; (out / compression.MANIFEST).write_text(json.dumps(manifest))
                with self.assertRaisesRegex(ValueError, 'Ineligible compressed Babyz input'): compression.CompressionIndex(page, out, 'babyz')


if __name__ == '__main__': unittest.main()
