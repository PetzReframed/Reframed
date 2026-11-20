"""Exact preserved legacy identities and collision range; no source mutations."""
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import struct
import unittest
import pefile

from server.petz.additional_assets import load_identity
from server.petz.assets import PeFile
from tools.petz.assets.source import game_file


ROOT = Path(__file__).resolve().parents[2]
SOURCE = game_file('Resource')


@unittest.skipUnless((SOURCE / 'Toyz/Menorah.toy').exists(), 'Preserved legacy assets required')
class LegacyToyLoadInfoSourceTests(unittest.TestCase):
    def mappings(self):
        text = (ROOT / 'web/petz/native-legacy-toy-load-info.js').read_text()
        modules = []
        for container, checksum, records in re.findall(
                r'container:"([^"]+)",sha256:"([0-9a-f]{64})",records:Object.freeze\(\[(.*?)\]\)', text):
            parsed = [dict(selector=int(selector), internalName=name,
                           originalId=int(original), id=int(mapped))
                      for selector, name, original, mapped in re.findall(
                          r'selector:(\d+),internalName:"([^"]+)",originalId:(\d+),id:(\d+)', records)]
            modules.append(dict(container=container, sha256=checksum, records=parsed))
        self.assertEqual(len(modules), 12)
        return modules

    def test_all_twelve_sources_and_every_selector_match_exact_rcdata(self):
        modules = self.mappings()
        from tests.petz.legacy_downloads import legacy_downloads
        preserved = {r['destination'].removeprefix('Resource/'): r['sha256']
                     for r in legacy_downloads(ROOT) if r['destination'].endswith('.toy')}
        self.assertEqual(set(preserved), {m['container'] for m in modules})
        for module in modules:
            with self.subTest(container=module['container']):
                path = SOURCE / module['container']
                pe = PeFile(path)
                self.assertEqual(sha256(pe.data).hexdigest(), module['sha256'])
                self.assertEqual(preserved[module['container']], module['sha256'])
                data = pe.get('10', '1003')
                count, = struct.unpack_from('<I', data)
                self.assertEqual(len(data), 4 + 72 * count)
                self.assertEqual(count, len(module['records']))
                for selector, record in enumerate(load_identity(path)['records']):
                    mapped = module['records'][selector]
                    self.assertEqual(mapped['selector'], selector)
                    self.assertEqual(mapped['internalName'], record['internalName'])
                    self.assertEqual(mapped['originalId'], record['numericId'])

    def test_reserved_ids_are_unused_and_only_proven_legacy_collisions_move(self):
        source_ids = {}
        for folder, suffix in [('Toyz', '*.toy'), ('Clothes', '*.clo')]:
            for path in (SOURCE / folder).glob(suffix):
                for selector, record in enumerate(load_identity(path)['records']):
                    source_ids.setdefault(record['numericId'], []).append((path.name, selector))
        self.assertFalse(set(range(14000, 14005)) & source_ids.keys())
        moved = []
        for module in self.mappings():
            for record in module['records']:
                collision = len(source_ids[record['originalId']]) > 1
                self.assertEqual(record['id'] != record['originalId'], collision,
                                 (module['container'], record))
                if collision:
                    moved.append(record['id'])
        self.assertEqual(moved, list(range(14000, 14005)))
        self.assertCountEqual(source_ids[10177], [('Snow Globe.toy', 0), ('Surprise.toy', 1)])
        self.assertCountEqual(source_ids[10178], [('Skateboard.toy', 0), ('Surprise.toy', 2)])


PETZ4 = Path(os.environ.get('PETZ4_GAME_DIR', r'D:\Others\Petz 4')) / 'Petz 4.exe'


@unittest.skipUnless(PETZ4.exists(), 'Original Petz 4 executable required')
class LegacyToyEligibilitySourceTests(unittest.TestCase):
    def test_legacy_flag_gate_is_not_the_separate_species_run_mode(self):
        pe = pefile.PE(str(PETZ4))
        self.assertEqual(sha256(PETZ4.read_bytes()).hexdigest(),
                         '6f492e37b4fb76aff970b80e2fd7ac1e2de01caedd5551ddc505e80ff714bdae')
        # 45b4c5..45b4f2: record DWORD+68 -> descriptor+314; bit1 permits
        # admission, otherwise null shell or shell+30!=0 permits it as in P5.
        gate = pe.get_data(0x5b4c5, 46)
        self.assertEqual(gate, bytes.fromhex(
            '8b4748a8018984245c0300007520a19871630085c074178b483085c97510'
            'c7842484050000ffffffffe9fa020000'))
        self.assertEqual(pe.get_data(0x747da, 7), bytes.fromhex('c7453001000000'))
        # Species selection is +278, using the separately loaded Dogz/Catz
        # libraries. It is never the +30 gate tested above.
        self.assertEqual(pe.get_data(0x758ce, 34), bytes.fromhex(
            'c7837802000002000000eb16c7837802000001000000eb0a'
            'c7837802000000000000'))
        for address, name in [(0x60e840, br'\Resource\Dogz 4 Rez.dll'),
                              (0x60e85c, br'\Resource\Catz 4 Rez.dll')]:
            self.assertEqual(pe.get_data(address - 0x400000, len(name) + 1), name + b'\0')


if __name__ == '__main__':
    unittest.main()
