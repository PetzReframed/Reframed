"""Original Circus data transport and host-outfit dependency closure."""
import base64
import json
import os
import re
import unittest
from collections import Counter
from hashlib import sha256
from pathlib import Path

from server.petz.assets import PeFile
from server.petz.import_assets import load_project_assets
from server.petz.native_circus_inventory import INVENTORY
from server.petz.native_circus_resources import native_circus_resource_packet
from server.petz.native_clothing_resources import native_clothing_resource_packet


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class CircusResourceEvidence(unittest.TestCase):
    def test_complete_original_resource_inventory_matches_browser(self):
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Resource/Area/Circus.env')
        self.assertEqual(len(pe.data), 9077261)
        self.assertEqual(sha256(pe.data).hexdigest(), '3e38b03c3bc5c99e71a8027bbc93da3d1759b0eeafd5387427b52cfdcd632768')
        self.assertEqual(len(pe.resources), 56)
        self.assertEqual(sum(r.size for r in pe.resources), 8928160)
        rows = [{'type': r.kind, 'name': r.name, 'language': r.language,
                 'offset': r.offset, 'size': r.size,
                 'sha256': sha256(pe.data[r.offset:r.offset+r.size]).hexdigest()}
                for r in pe.resources]
        self.assertEqual(INVENTORY[0]['resources'], rows)
        js = (Path(__file__).parents[2] / 'web/petz/native-circus-resource-inventory.js').read_text()
        self.assertEqual(json.loads(js.split(' = ', 1)[1].rstrip(';\n')), INVENTORY)

    def test_packet_preserves_original_bytes_without_executable_payload(self):
        assets = load_project_assets()
        packet = native_circus_resource_packet(assets)
        self.assertEqual(packet['scope'], 'circus-startup-resources')
        self.assertEqual(len(packet['modules']), 1)
        module = packet['modules'][0]
        self.assertNotIn('encoded', module)
        pe = assets.pe(assets.resource_root / module['container'])
        self.assertEqual(len(module['resources']), 56)
        self.assertEqual({r['type'] for r in module['resources']}, {'BMP', 'LNZ', 'SPR', 'SRF', 'TXT', 'WAV', '6', '10'})
        for row in module['resources']:
            self.assertEqual(base64.b64decode(row['encoded']), pe.get(row['type'], row['name']))
        self.assertEqual({r['name'] for r in module['resources'] if r['type'] == 'SPR'},
                         {'BAND_X1', 'BLLN_M1', 'DIAL01', 'DIAL02', 'HANDLE'})

    def test_host_outfits_resolve_each_original_clz_and_bitmap(self):
        # Resource closure only: host admission and rendering need gameplay tests.
        assets = load_project_assets()
        pe = assets.pe(assets.resource_root / 'Area/Circus.env')
        expected = {
            'DH-CIRCHOST': {'Clown Sweater CircHost.clo': 1, 'Clown Pants CircHost.clo': 1,
                            'Jughead Hat CircHost.clo': 1},
            'RB-CIRCHOST': {'RingMaster Sweater CircHost.clo': 1, 'Sox Dark CircHost.clo': 2,
                            'RingMaster Hat CircHost.clo': 1},
        }
        for host, counts in expected.items():
            references = re.findall(r'"\\Resource\\Clothes\\([^"\r\n]+)"\s+"([^"\r\n]+)"',
                                    pe.get('LNZ', host).decode('ascii'))
            self.assertEqual(Counter(name for name, _ in references), counts)
            for name in counts:
                identity = 'clothing-' + sha256(name.lower().encode('ascii')).hexdigest()[:16]
                packet = native_clothing_resource_packet(assets, identity)
                module = packet['modules'][0]
                self.assertEqual(module['container'], 'Clothes/' + name)
                available = {r['name'] for r in module['resources'] if r['type'] == 'CLZ'}
                required = {path.rsplit('\\', 1)[-1].rsplit('.', 1)[0].upper()
                            for filename, path in references if filename == name}
                self.assertTrue(required <= available, (host, name, required, available))
                self.assertTrue(any(r['type'] == 'BMP' for row in packet['modules'] for r in row['resources']))


if __name__ == '__main__':
    unittest.main()
