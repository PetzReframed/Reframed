"""Read-only original Snow Scene resource identities and packet boundaries."""
import json
import os
import re
import unittest
from hashlib import sha256
from pathlib import Path
from server.petz.assets import PeFile
from server.petz.import_assets import load_project_assets
from server.petz.native_snow_scene_inventory import INVENTORY
from server.petz.native_snow_scene_resources import native_snow_scene_resource_packet
from server.petz.native_clothing_resources import native_clothing_resource_packet


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class SnowSceneResourceEvidence(unittest.TestCase):
    def test_all_original_data_resources_match_both_inventory_consumers(self):
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Snow Scene.env')
        self.assertEqual(len(pe.data),9620897)
        self.assertEqual(sha256(pe.data).hexdigest(),'3648acbad9c0cf02f4ebc93ca745dd267264668358a227c9cf9988a8210d0d63')
        self.assertEqual(len(pe.resources),36)
        self.assertEqual(sum(r.size for r in pe.resources),9446494)
        originals = {(r.kind, r.name, r.language): r for r in pe.resources}
        expected_rows = INVENTORY[0]['resources']
        self.assertEqual(set(originals), {(r['type'], r['name'], r['language']) for r in expected_rows})
        for expected in expected_rows:
            source = originals[(expected['type'], expected['name'], expected['language'])]
            self.assertEqual((source.kind,source.name,source.language,source.offset,source.size),(expected['type'],expected['name'],expected['language'],expected['offset'],expected['size']))
            self.assertEqual(sha256(pe.data[source.offset:source.offset+source.size]).hexdigest(),expected['sha256'])
        js = (Path(__file__).parents[2]/'web/petz/native-snow-scene-resource-inventory.js').read_text()
        self.assertEqual(json.loads(js.split(' = ',1)[1].rstrip(';\n')),INVENTORY)

    def test_packet_contains_only_the_verified_data_inventory(self):
        packet=native_snow_scene_resource_packet(load_project_assets())
        self.assertEqual(packet['scope'],'snow-scene-startup-resources')
        self.assertEqual(len(packet['modules']),1)
        module=packet['modules'][0]
        self.assertNotIn('encoded',module)
        self.assertEqual(len(module['resources']),36)
        self.assertEqual({r['type'] for r in module['resources']},{'BMP','LNZ','SPR','SRF','TXT','WAV','6','10'})


    def test_both_original_host_outfits_have_loadable_clz_and_bitmap_packets(self):
        assets = load_project_assets()
        pe = assets.pe(assets.resource_root / 'Area/Snow Scene.env')
        expected = {
            'RD-SNOWHOST': {'Glasses SnowHost.clo', 'Hat SnowHost.clo', 'Sox Preppy SnowHost.clo', 'Sweater Pink SnowHost.clo'},
            'SD-SNOWHOST': {'Earmuffs SnowHost.clo', 'Sox Dark SnowHost.clo', 'Sweater Plaid SnowHost.clo'},
        }
        # This verifies resource closure, not host admission or garment rendering.
        for host, names in expected.items():
            lnz = pe.get('LNZ', host).decode('ascii')
            references = re.findall(r'"\\Resource\\Clothes\\([^"\r\n]+)"\s+"([^"\r\n]+)"', lnz)
            self.assertEqual({name for name, _ in references}, names)
            for name in names:
                identity = 'clothing-' + sha256(name.lower().encode('ascii')).hexdigest()[:16]
                packet = native_clothing_resource_packet(assets, identity)
                module = packet['modules'][0]
                self.assertEqual(module['container'], 'Clothes/' + name)
                available = {r['name'] for r in module['resources'] if r['type'] == 'CLZ'}
                required = {path.rsplit('\\', 1)[-1].rsplit('.', 1)[0].upper() for filename, path in references if filename == name}
                self.assertTrue(required <= available, (host, name, required, available))
                self.assertTrue(any(r['type'] == 'BMP' for row in packet['modules'] for r in row['resources']))


if __name__ == '__main__':
    unittest.main()
