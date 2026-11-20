import json
import base64
import tempfile
from types import SimpleNamespace
from unittest.mock import patch
from pathlib import Path
import unittest
from tests.petz.prepare_native_circus_candidate import ROOT,candidate_rows,family_inventory_overlay,prepare,candidate_payload

class CircusCandidateTransport(unittest.TestCase):
    def test_overlay_preserves_existing_common_export_and_exact_prior_rows(self):
        path=ROOT/'web/petz/native-family-room-toy-resource-inventory.js'
        before=path.read_bytes()
        prefix,existing=before.decode().split('export const NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY = ',1)
        result=family_inventory_overlay().decode()
        self.assertTrue(result.startswith(prefix))
        rows=json.loads(result.split('export const NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY = ',1)[1].strip().removesuffix(';'))
        original=json.loads(existing.strip().removesuffix(';'))
        self.assertEqual(rows[:len(original)],original)
        self.assertEqual(len({r['container'] for r in rows}),len(rows))
        for row in candidate_rows():self.assertIn(row,rows)
        self.assertEqual(path.read_bytes(),before)

    def test_candidate_exposes_module_bytes_and_host_clothing_without_publishing(self):
        import server.petz.native_application_resources as resources
        original=resources.HOST_SCENES
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);(root/'Area').mkdir()
            raw=b'original module bytes\x00\xff';(root/'Area/Circus.env').write_bytes(raw)
            assets=SimpleNamespace(resource_root=root)
            def startup(store, *, fonts):
                self.assertIs(store, assets)
                self.assertIn('Area/Circus.env',resources.HOST_SCENES)
                self.assertEqual(resources.HOST_SCENES.count('Area/Circus.env'),1)
                return {'files':[], 'clothes':['selected from extended scene inventory']}
            with patch.object(resources,'application_startup_payload',side_effect=startup), patch('server.petz.native_circus_resources.native_circus_resource_packet',return_value={'originalPacket':True}):
                result=candidate_payload(assets, {'font':True})
            self.assertEqual(result['files'],[{'path':'C:/Petz/Resource/Area/Circus.env','encoded':base64.b64encode(raw).decode()}])
            self.assertEqual(result['circus'],{'originalPacket':True})
            self.assertIs(resources.HOST_SCENES,original)
            with patch.object(resources,'application_startup_payload',side_effect=RuntimeError('construction failed')):
                with self.assertRaisesRegex(RuntimeError,'construction failed'):candidate_payload(assets,{})
            self.assertIs(resources.HOST_SCENES,original)

    def test_candidate_builder_rejects_published_destination_before_export(self):
        for destination in [ROOT/'build/resources/petz/native-application',ROOT/'build/resources/petz/arbitrary-candidate',ROOT/'resources/petz/arbitrary-candidate']:
            with self.assertRaisesRegex(ValueError,'outside published assets'):prepare(destination)

if __name__=='__main__':unittest.main()
