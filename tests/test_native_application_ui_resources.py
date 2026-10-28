import os,tempfile,unittest
from pathlib import Path
from types import SimpleNamespace
from petz.assets import AssetStore,AssetError
from petz.native_application_ui_resources import APPLICATION_UI_BUNDLE_FILE,extract_application_ui_resources,decode_application_ui_resources,native_application_ui_sources
class ApplicationUiTests(unittest.TestCase):
 def test_original_resources_and_portable_bundle(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));bundle=extract_application_ui_resources(assets);self.assertEqual([len(b) for b in decode_application_ui_resources(bundle)],[742,96,1648,238,570,1256,2194,259606,766,1938,24106,376,296])
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(bundle)
   self.assertEqual(native_application_ui_sources(SimpleNamespace(root=Path(folder))),native_application_ui_sources(assets))
  for at in [0,len(bundle)-1]:
   bad=bytearray(bundle);bad[at]^=1
   with self.assertRaises(AssetError):decode_application_ui_resources(bytes(bad))

 def test_previous_bundle_remains_exact_three_resource_packet(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));bundle=extract_application_ui_resources(assets)
  old=bundle[:7]+b'\x01'+bundle[8:40+742+96+1648]
  self.assertEqual([len(b) for b in decode_application_ui_resources(old)],[742,96,1648])
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual(packet['format'],'petz-native-application-ui-v1')
   self.assertEqual(len(packet['resources']),3)

 def test_v2_bundle_remains_exact_four_resource_packet(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));bundle=extract_application_ui_resources(assets)
  old=bundle[:7]+bytes([2])+bundle[8:40+742+96+1648+238]
  self.assertEqual([len(b) for b in decode_application_ui_resources(old)],[742,96,1648,238])
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v2',4))
  self.assertEqual(native_application_ui_sources(assets)['format'],'petz-native-application-ui-v6')

 def test_v3_bundle_remains_exact_eight_resource_packet(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));bundle=extract_application_ui_resources(assets)
  old=bundle[:7]+bytes([3])+bundle[8:len(bundle)-766-1938-24106-376-296]
  self.assertEqual(len(decode_application_ui_resources(old)),8)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v3',8))

 def test_v5_bundle_remains_exact_eleven_resource_packet(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));bundle=extract_application_ui_resources(assets)
  old=bundle[:7]+bytes([5])+bundle[8:len(bundle)-376-296]
  self.assertEqual(len(decode_application_ui_resources(old)),11)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v5',11))

 def test_v4_bundle_remains_exact_nine_resource_packet(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));bundle=extract_application_ui_resources(assets)
  old=bundle[:7]+bytes([4])+bundle[8:len(bundle)-1938-24106-376-296]
  self.assertEqual(len(decode_application_ui_resources(old)),9)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v4',9))
