"""Native brain defaults through the real importer and bundle; synthetic NE only."""
from hashlib import sha256
import json
from pathlib import Path
import struct
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from tools.oddballz.assets.extract import extract, ExtractError
from tools.oddballz.assets.tree import TreeError
from tools.oddballz.assets.build import rebuild, module_bytes, BuildError
from tests.oddballz import test_oddballz_food_bundle as food

START, SIZE, FILE_OFFSET = 0x2d56, 5276, 1024
TABLES = {'events': {'offset': 0, 'rows': 198, 'stride': 20},
          'responses': {'offset': 3960, 'rows': 179, 'stride': 4},
          'groups': {'offset': 4676, 'rows': 25, 'stride': 24}}


def wad(*, data_flag=1, segment_size=0x4300):
    """A real, tiny NE with sixty segments, only the data segment populated."""
    raw = bytearray(FILE_OFFSET + segment_size)
    raw[:2] = b'MZ'; struct.pack_into('<I', raw, 0x3c, 0x40)
    raw[0x40:0x42] = b'NE'
    struct.pack_into('<H', raw, 0x40 + 0x1c, 60)
    struct.pack_into('<HHH', raw, 0x40 + 0x22, 0x40, 0x220, 0x220)
    struct.pack_into('<H', raw, 0x40 + 0x32, 9)
    struct.pack_into('<HHHH', raw, 0x80 + 59 * 8, 2, segment_size, data_flag, segment_size)
    for i in range(segment_size):
        raw[FILE_OFFSET + i] = (i * 17 + 83) & 255
    return bytes(raw)


def record(raw):
    payload = raw[FILE_OFFSET + START:FILE_OFFSET + START + SIZE]
    return {'file': 'native/brain-defaults.bin', 'size': SIZE, 'sha256': sha256(payload).hexdigest(),
            'source': {'segment': 60, 'selector': 0x11d8, 'offset': START, 'fileOffset': FILE_OFFSET + START},
            'tables': TABLES}


class BrainBundleTests(unittest.TestCase):
    def import_fixture(self, raw, target, *, recognized=True):
        item = SimpleNamespace(path='ODDBALLZ.WAD', archive='ODDLINGZ.1', data=raw)
        disk = SimpleNamespace(files={}, archives=[], installed=lambda: iter([item]))
        # The only fingerprint bypass is this test patch. Production admits
        # the known retail WAD, never arbitrary code/data at guessed offsets.
        fingerprint = sha256(raw).hexdigest() if recognized else '0' * 64
        # This NE has no image resources. Bypass only unused codec discovery;
        # parsing, conversion, native extraction, indexing and writes stay real.
        with patch('tools.oddballz.assets.extract.pictures.encoder', return_value=None), \
             patch('tools.oddballz.assets.extract.Disk', return_value=disk), \
             patch('tools.oddballz.assets.extract._BRAIN_WAD_SHA256', fingerprint, create=True):
            return extract(Path('synthetic-disk'), target, log=lambda _: None)

    def test_importer_preserves_exact_data_packet_source_and_index_without_copying_code(self):
        raw = wad()
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / 'tree'
            index = self.import_fixture(raw, out)
            doc = json.loads((out / 'program/module.json').read_text())
            found = doc.get('nativeData', {}).get('brain')
            self.assertEqual(found, record(raw))
            self.assertEqual((out / 'program' / found['file']).read_bytes(), raw[FILE_OFFSET + START:FILE_OFFSET + START + SIZE])
            self.assertIsNone(doc['ne']); self.assertEqual(doc['entries'], [])
            self.assertEqual(doc['sha256'], sha256(raw).hexdigest())
            rows = [row for row in index['assets'] if row['path'] == 'program/native/brain-defaults.bin']
            self.assertEqual(len(rows), 1); self.assertEqual(rows[0]['size'], SIZE)
            self.assertEqual(rows[0]['sha256'], found['sha256'])
            self.assertFalse((out / 'program/ne').exists())
            again = self.import_fixture(raw, out)
            self.assertEqual(again, index, 're-import is byte/provenance deterministic')

    def test_unknown_program_version_remains_resources_only_without_fabricated_defaults(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / 'tree'; self.import_fixture(wad(), out, recognized=False)
            self.assertNotIn('nativeData', json.loads((out / 'program/module.json').read_text()))
            self.assertFalse((out / 'program/native/brain-defaults.bin').exists())

    def test_recognized_source_requires_real_data_segment_and_complete_fixed_window(self):
        for raw in [wad(data_flag=0), wad(segment_size=0x4000)]:
            with self.subTest(size=len(raw)), tempfile.TemporaryDirectory() as tmp:
                with self.assertRaisesRegex(ExtractError, 'brain|native|segment'):
                    self.import_fixture(raw, Path(tmp) / 'tree')

    def bundle_fixture(self):
        helper = food.FoodBundleTests(); f = helper.fixture(); tree, _, contents, _, _ = f
        raw = wad(); rec = record(raw)
        doc = json.loads(contents[tree / 'program/module.json'])
        doc.update(format='oddballz-module-v1', install='ODDBALLZ.WAD', rebuild='resources', ne=None,
                   size=len(raw), sha256=sha256(raw).hexdigest(), nativeData={'brain': rec})
        contents[tree / 'program/module.json'] = json.dumps(doc).encode()
        contents[tree / 'program' / rec['file']] = raw[FILE_OFFSET + START:FILE_OFFSET + START + SIZE]
        index = json.loads(contents[tree / 'index.json'])
        index['modules'].append({'tree': 'program', 'install': 'ODDBALLZ.WAD', 'size': len(raw), 'sha256': doc['sha256']})
        index['assets'] = [{'path': 'program/' + rec['file'], 'module': 'program', 'kind': 'native',
                            'size': rec['size'], 'sha256': rec['sha256']}]
        contents[tree / 'index.json'] = json.dumps(index).encode()
        return helper, f, doc

    def test_bundle_exports_optional_native_packet_with_original_source_and_exact_table_ranges(self):
        helper, f, doc = self.bundle_fixture(); tree, out, contents, written, _ = f
        manifest = helper.export(f)
        self.assertEqual(manifest.get('brain'), {'file': 'brain/defaults'})
        row = manifest['files']['brain/defaults']; rec = doc['nativeData']['brain']
        self.assertEqual(row['size'], SIZE); self.assertEqual(row['sha256'], rec['sha256']); self.assertEqual(row['tables'], TABLES)
        self.assertEqual(row['source'], {'module': 'program', 'install': 'ODDBALLZ.WAD', 'path': rec['file'],
                         'size': doc['size'], 'sha256': doc['sha256'], **rec['source']})
        self.assertEqual(written[out / row['file']], contents[tree / 'program' / rec['file']])

    def test_bundle_rejects_changed_packet_or_misidentified_native_input(self):
        for damage in ['bytes', 'path', 'segment', 'tables', 'source']:
            with self.subTest(damage=damage):
                helper, f, doc = self.bundle_fixture(); tree, _, contents, _, _ = f
                rec = doc['nativeData']['brain']
                if damage == 'bytes': contents[tree / 'program' / rec['file']] = b'\0' * SIZE
                elif damage == 'path': rec['file'] = '../brain.bin'
                elif damage == 'segment': rec['source']['segment'] = 59
                elif damage == 'tables': rec['tables'] = {**TABLES, 'groups': {'offset': 4678, 'rows': 25, 'stride': 24}}
                else: doc['sha256'] = '0' * 64
                contents[tree / 'program/module.json'] = json.dumps(doc).encode()
                with self.assertRaisesRegex(TreeError, 'brain|native|source|module'):
                    helper.export(f)

    def test_old_tree_exports_no_brain_metadata_or_packet(self):
        helper = food.FoodBundleTests(); manifest = helper.export(helper.fixture())
        self.assertNotIn('brain', manifest); self.assertNotIn('brain/defaults', manifest['files'])

    def test_rebuild_checks_declared_native_packet_before_resource_only_early_return(self):
        raw = wad()
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / 'tree'; self.import_fixture(raw, out)
            # Seed the declared record explicitly so baseline exercises the
            # old rebuild early return, independent of importer support.
            path = out / 'program/module.json'; doc = json.loads(path.read_text())
            rec = record(raw); doc['nativeData'] = {'brain': rec}; path.write_text(json.dumps(doc))
            packet = out / 'program' / rec['file']; packet.parent.mkdir(exist_ok=True)
            packet.write_bytes(raw[FILE_OFFSET + START:FILE_OFFSET + START + SIZE])
            result = list(rebuild(out)); self.assertEqual(len(result), 1); self.assertIsNone(result[0][1])
            self.assertIsNone(module_bytes(out, result[0][0])[0], 'direct calls obtain the same real index context')
            packet.write_bytes(b'\0' * SIZE)
            with self.assertRaisesRegex(BuildError, 'brain|native'):
                list(rebuild(out))

    def test_bundle_rejects_indexed_packet_downgrade_or_unindexed_metadata(self):
        for damage in ['metadata', 'module', 'missing', 'hash', 'kind', 'duplicate']:
            with self.subTest(damage=damage):
                helper, f, doc = self.bundle_fixture(); tree, _, contents, _, _ = f
                index = json.loads(contents[tree / 'index.json'])
                if damage == 'metadata':
                    del doc['nativeData']; contents[tree / 'program/module.json'] = json.dumps(doc).encode()
                elif damage == 'module': del contents[tree / 'program/module.json']
                elif damage == 'missing': index['assets'] = []
                elif damage == 'hash': index['assets'][0]['sha256'] = '0' * 64
                elif damage == 'kind': index['assets'][0]['kind'] = 'ne'
                else: index['assets'].append(dict(index['assets'][0]))
                contents[tree / 'index.json'] = json.dumps(index).encode()
                with self.assertRaisesRegex(TreeError, 'brain|native|index'):
                    helper.export(f)

    def test_rebuild_rejects_indexed_packet_downgrade_or_unindexed_metadata(self):
        for damage in ['metadata', 'module', 'missing', 'hash', 'kind', 'duplicate']:
            with self.subTest(damage=damage), tempfile.TemporaryDirectory() as tmp:
                out = Path(tmp) / 'tree'; index = self.import_fixture(wad(), out)
                path = out / 'program/module.json'; doc = json.loads(path.read_text())
                if damage == 'metadata': del doc['nativeData']; path.write_text(json.dumps(doc))
                elif damage == 'module': path.unlink()
                elif damage == 'missing': index['assets'] = []
                elif damage == 'hash': index['assets'][0]['sha256'] = '0' * 64
                elif damage == 'kind': index['assets'][0]['kind'] = 'ne'
                else: index['assets'].append(dict(index['assets'][0]))
                (out / 'index.json').write_text(json.dumps(index))
                # Missing module.json already fails loudly in rebuild; the
                # other variants must not silently become legacy absence.
                with self.assertRaises((BuildError, FileNotFoundError)):
                    list(rebuild(out))
                with self.assertRaises((BuildError, FileNotFoundError)):
                    module_bytes(out, index['modules'][0])
