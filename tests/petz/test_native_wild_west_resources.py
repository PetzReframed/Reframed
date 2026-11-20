"""Original Wild West data identity, conservative clothing dependencies and active outfits."""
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
from server.petz.native_wild_west_inventory import INVENTORY
from server.petz.native_wild_west_resources import native_wild_west_resource_packet
from server.petz.native_clothing_resources import native_clothing_resource_packet


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class WildWestResourceEvidence(unittest.TestCase):
    def test_original_identity_and_complete_browser_inventory(self):
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Resource/Area/Wild West.env')
        self.assertEqual(len(pe.data), 16222940)
        self.assertEqual(sha256(pe.data).hexdigest(), '8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c')
        self.assertEqual(len(pe.resources), 82)
        self.assertEqual(sum(r.size for r in pe.resources), 16028207)
        self.assertEqual(max(r.size for r in pe.resources), 4801091)
        rows = [{'type': r.kind, 'name': r.name, 'language': r.language,
                 'offset': r.offset, 'size': r.size,
                 'sha256': sha256(pe.data[r.offset:r.offset+r.size]).hexdigest()}
                for r in pe.resources]
        self.assertEqual(INVENTORY[0]['resources'], rows)
        js = (Path(__file__).parents[2] / 'web/petz/native-wild-west-resource-inventory.js').read_text('utf-8')
        self.assertEqual(json.loads(js.split(' = ', 1)[1].rstrip(';\n')), INVENTORY)

    def test_packet_contains_exact_data_and_all_seven_prop_films(self):
        assets = load_project_assets()
        packet = native_wild_west_resource_packet(assets)
        self.assertEqual(packet['scope'], 'wild-west-startup-resources')
        self.assertEqual(len(packet['modules']), 2)
        module = packet['modules'][0]
        self.assertNotIn('encoded', module)
        pe = assets.pe(assets.resource_root / module['container'])
        self.assertEqual(len(module['resources']), 82)
        self.assertEqual(Counter(r['type'] for r in module['resources']),
                         {'BMP': 3, 'LNZ': 2, 'SPR': 7, 'SRF': 1, 'TXT': 9, 'WAV': 57, '6': 2, '10': 1})
        for row in module['resources']:
            self.assertEqual(base64.b64decode(row['encoded']), pe.get(row['type'], row['name']))
        self.assertEqual({r['name'] for r in module['resources'] if r['type'] == 'SPR'},
                         {'DOOR_X1', 'HUMMINGBIRD', 'PMPH_X1', 'PUMP_X1', 'PUMP_X2', 'TRGH_X1', 'WANT_X1'})

    def test_shared_gopher_film_is_exact_rez_resource(self):
        assets=load_project_assets()
        packet=native_wild_west_resource_packet(assets)
        shared=packet['modules'][1]
        self.assertEqual(shared['container'],'Petz 5 Rez.dll')
        self.assertEqual(len(shared['resources']),1)
        row=shared['resources'][0]
        self.assertEqual((row['type'],row['name'],row['offset'],row['size']),('SPR','PRARIEDOGHOST',36365576,604234))
        self.assertEqual(row['sha256'],'51b2e1ef43815a80cfe86041efaee2d4864f36a5bf1fc0932a657d8961b32468')
        self.assertEqual(base64.b64decode(row['encoded']),assets.pe(assets.resource_root/shared['container']).get('SPR','PRARIEDOGHOST'))
        self.assertEqual(sum(r['size'] for m in packet['modules'] for r in m['resources']),16632441)

    def test_conservative_host_references_resolve_nine_modules_but_active_outfits_are_five_and_three(self):
        assets = load_project_assets()
        pe = assets.pe(assets.resource_root / 'Area/Wild West.env')
        expected = {
            'AC-WESTHOST': {'Cowboy Boots WestHost.clo': 2, 'Cowboy Vest WestHost.clo': 1,
                            'Cowboy Hat WestHost.clo': 1, 'Sherrif Star WestHost.clo': 1,
                            'Spur Left WestHost.clo': 1, 'Spur Right WestHost.clo': 1},
            'CH-WESTHOST': {'Mexican Shirt WestHost.clo': 1, 'Sombrero WestHost.clo': 1,
                            'Mustache WestHost.clo': 1},
        }
        # Keep commented references packaged; they are dependencies, not worn garments.
        all_names = set()
        for host, counts in expected.items():
            refs = re.findall(r'"\\Resource\\Clothes\\([^"\r\n]+)"\s+"([^"\r\n]+)"',
                              pe.get('LNZ', host).decode('ascii'))
            self.assertEqual(Counter(name for name, _ in refs), counts)
            active = '\n'.join(line.split(';', 1)[0] for line in pe.get('LNZ', host).decode('ascii').splitlines())
            active_refs = re.findall(r'"\\Resource\\Clothes\\([^"\r\n]+)"', active)
            active_counts = dict(counts)
            if host == 'AC-WESTHOST':
                del active_counts['Cowboy Boots WestHost.clo']
            self.assertEqual(Counter(active_refs), active_counts)
            self.assertEqual(sum(active_counts.values()), 5 if host == 'AC-WESTHOST' else 3)
            all_names.update(counts)
            for name in counts:
                identity = 'clothing-' + sha256(name.lower().encode('ascii')).hexdigest()[:16]
                packet = native_clothing_resource_packet(assets, identity)
                module = packet['modules'][0]
                self.assertEqual(module['container'], 'Clothes/' + name)
                available = {r['name'] for r in module['resources'] if r['type'] == 'CLZ'}
                required = {path.rsplit('\\', 1)[-1].rsplit('.', 1)[0].upper()
                            for filename, path in refs if filename == name}
                self.assertTrue(required <= available, (host, name, required, available))
                self.assertTrue(any(r['type'] == 'BMP' for m in packet['modules'] for r in m['resources']))
        self.assertEqual(len(all_names), 9)


if __name__ == '__main__':
    unittest.main()
