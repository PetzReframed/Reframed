"""Read-only original Editor resource identities and packet boundaries."""
import json
import os
import unittest
from hashlib import sha256
from pathlib import Path
from server.petz.assets import PeFile
from server.petz.import_assets import load_project_assets
from server.petz.native_editor_inventory import INVENTORY
from server.petz.native_editor_resources import native_editor_resource_packet


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class EditorResourceEvidence(unittest.TestCase):
    def test_all_original_data_resources_match_both_inventory_consumers(self):
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Editor.env')
        self.assertEqual(len(pe.data),4236333)
        self.assertEqual(sha256(pe.data).hexdigest(),'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba')
        self.assertEqual(len(pe.resources),20)
        self.assertEqual(sum(r.size for r in pe.resources),3917105)
        for source, expected in zip(pe.resources,INVENTORY[0]['resources']):
            self.assertEqual((source.kind,source.name,source.language,source.offset,source.size),(expected['type'],expected['name'],expected['language'],expected['offset'],expected['size']))
            self.assertEqual(sha256(pe.data[source.offset:source.offset+source.size]).hexdigest(),expected['sha256'])
        js = (Path(__file__).parents[2]/'web/petz/native-editor-resource-inventory.js').read_text()
        self.assertEqual(json.loads(js.split(' = ',1)[1].rstrip(';\n')),INVENTORY)

    def test_packet_contains_only_the_verified_data_inventory(self):
        packet=native_editor_resource_packet(load_project_assets())
        self.assertEqual(packet['scope'],'editor-startup-resources')
        self.assertEqual(len(packet['modules']),1)
        module=packet['modules'][0]
        self.assertNotIn('encoded',module)
        self.assertEqual(len(module['resources']),20)
        self.assertEqual({r['type'] for r in module['resources']},{'BMP','SPR','SRF','TXT','WAV','6','10'})


if __name__ == '__main__':
    unittest.main()
