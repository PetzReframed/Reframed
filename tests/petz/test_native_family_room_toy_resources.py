import base64
import unittest
from server.petz.import_assets import load_project_assets
from server.petz.native_family_room_toy_resources import native_family_room_toy_resource_packet
from server.petz.legacy_filmstrip import legacy_filmstrip_sprite
from server.petz.ballz_version_conversion import ballz_version15

class FamilyRoomToyResourceTests(unittest.TestCase):
    def test_all_original_resource_modules(self):
        assets=load_project_assets();packet=native_family_room_toy_resource_packet(assets)
        self.assertEqual(len(packet['modules']),125)
        self.assertEqual(packet['modules'][124]['container'],'Petz 5 Rez.dll')
        self.assertEqual(sum(len(m['resources']) for m in packet['modules']),1514)
        self.assertEqual(sum(r['size'] for m in packet['modules'] for r in m['resources']),47202388)  # the Music Box dog BDT grows by 32 bytes as version 15
        for module in packet['modules']:
            pe=assets.pe(assets.resource_root/module['container'])
            for row in module['resources']:
                self.assertIn(row['type'],['SPR','TXT','WAV','6','10','BMP','SCP','BHD','BDT','FLH','FLM'])
                if row.get('conversion')=='bhd14-to-bhd15-v1':
                    # Only the Music Box dog dance frames (bug fix): they replace their source rows.
                    self.assertEqual((module['container'],row['type'],row['name']) in {('Toyz/Music Box.toy','BHD','_DOG_MBOX_H1'),('Toyz/Music Box.toy','BDT','_DOG_MBOX_H10')},True)
                    source=next(r for r in pe.resources if (r.kind,r.name)==(row['type'],row['name']))
                    self.assertEqual(row['offset'],source.offset)
                    expected=ballz_version15(row['type'],pe.data[source.offset:source.offset+source.size])
                elif 'conversion' in row:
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
