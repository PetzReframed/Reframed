import base64
import unittest
from petz.import_assets import load_project_assets
from petz.native_family_room_toy_resources import native_family_room_toy_resource_packet
from petz.legacy_filmstrip import legacy_filmstrip_sprite

class FamilyRoomToyResourceTests(unittest.TestCase):
    def test_all_original_resource_modules(self):
        assets=load_project_assets();packet=native_family_room_toy_resource_packet(assets)
        self.assertEqual(len(packet['modules']),125)
        self.assertEqual(packet['modules'][124]['container'],'Petz 5 Rez.dll')
        self.assertEqual(sum(len(m['resources']) for m in packet['modules']),1514)
        self.assertEqual(sum(r['size'] for m in packet['modules'] for r in m['resources']),47202356)
        for module in packet['modules']:
            pe=assets.pe(assets.resource_root/module['container'])
            for row in module['resources']:
                self.assertIn(row['type'],['SPR','TXT','WAV','6','10','BMP','SCP','BHD','BDT','FLH','FLM'])
                if 'conversion' in row:
                    self.assertEqual(row['conversion'],'flh101-flm-to-spr-v1')
                    self.assertEqual(row['type'],'SPR')
                    inputs={item['type']:item for item in module['resources']
                            if item['name']==row['name'] and item['language']==row['language']
                            and item['type'] in ('FLH','FLM')}
                    self.assertEqual(set(inputs),{'FLH','FLM'})
                    self.assertEqual(row['offset'],inputs['FLH']['offset'])
                    expected=legacy_filmstrip_sprite(pe.get('FLH',row['name']),pe.get('FLM',row['name']))
                else:
                    expected=pe.data[row['offset']:row['offset']+row['size']]
                self.assertEqual(base64.b64decode(row['encoded']),expected)

if __name__=='__main__':unittest.main()
