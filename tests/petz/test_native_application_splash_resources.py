from types import SimpleNamespace
import os,tempfile,unittest
from pathlib import Path
from server.petz.assets import AssetStore,AssetError
from server.petz.native_application_splash_resources import extract_application_splash_resources,decode_application_splash_resources,native_application_splash_sources,APPLICATION_SPLASH_BUNDLE_FILE
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original game required')
class ApplicationSplashResources(unittest.TestCase):
 def test_original_and_portable_graph(self):
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));bundle=extract_application_splash_resources(assets);payload=native_application_splash_sources(assets);self.assertEqual(len(payload['resources']),7)
  with tempfile.TemporaryDirectory() as name:
   root=Path(name);(root/APPLICATION_SPLASH_BUNDLE_FILE).write_bytes(bundle);self.assertEqual(native_application_splash_sources(SimpleNamespace(root=root)),payload)
  changed=bytearray(bundle);changed[-1]^=1
  with self.assertRaises(AssetError):decode_application_splash_resources(bytes(changed))
