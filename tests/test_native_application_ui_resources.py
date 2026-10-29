import os,tempfile,unittest
from pathlib import Path
from types import SimpleNamespace
from petz.assets import AssetStore,AssetError
from petz.native_application_ui_resources import APPLICATION_UI_BUNDLE_FILE,extract_application_ui_resources,decode_application_ui_resources,native_application_ui_sources
SIZES=[742, 96, 1648, 238, 570, 1256, 2194, 259606, 766, 1938, 24106, 376, 296, 1172, 562, 773866, 466, 886, 1164, 710, 886, 1190, 1588, 1000, 668, 1154, 720, 724, 666, 998, 1100, 1054, 856, 732, 1432, 1030, 708, 448, 930, 916]
class ApplicationUiTests(unittest.TestCase):
 def test_original_resources_and_portable_bundle(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));bundle=extract_application_ui_resources(assets);self.assertEqual([len(b) for b in decode_application_ui_resources(bundle)],SIZES)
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
  self.assertEqual(native_application_ui_sources(assets)['format'],'petz-native-application-ui-v10')

 def test_v3_bundle_remains_exact_eight_resource_packet(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));bundle=extract_application_ui_resources(assets)
  old=bundle[:7]+bytes([3])+bundle[8:40+sum(SIZES[:8])]
  self.assertEqual(len(decode_application_ui_resources(old)),8)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v3',8))

 def test_v5_bundle_remains_exact_eleven_resource_packet(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));bundle=extract_application_ui_resources(assets)
  old=bundle[:7]+bytes([5])+bundle[8:40+sum(SIZES[:11])]
  self.assertEqual(len(decode_application_ui_resources(old)),11)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v5',11))

 def test_v4_bundle_remains_exact_nine_resource_packet(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));bundle=extract_application_ui_resources(assets)
  old=bundle[:7]+bytes([4])+bundle[8:40+sum(SIZES[:9])]
  self.assertEqual(len(decode_application_ui_resources(old)),9)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v4',9))

 def test_v6_bundle_remains_exact_thirteen_resource_packet(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));bundle=extract_application_ui_resources(assets)
  old=bundle[:7]+bytes([6])+bundle[8:40+sum(SIZES[:13])]
  self.assertEqual(len(decode_application_ui_resources(old)),13)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v6',13))

 def test_v7_bundle_retains_runaway_without_birth_template(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));bundle=extract_application_ui_resources(assets)
  old=bundle[:7]+bytes([7])+bundle[8:40+sum(SIZES[:14])]
  self.assertEqual(len(decode_application_ui_resources(old)),14)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v7',14))
   self.assertEqual(packet['resources'][-1]['name'],'180')

 def test_v8_bundle_retains_birth_without_independence_dialogs(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));bundle=extract_application_ui_resources(assets)
  old=bundle[:7]+bytes([8])+bundle[8:40+sum(SIZES[:16])]
  self.assertEqual(len(decode_application_ui_resources(old)),16)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v8',16))
   self.assertEqual(packet['resources'][-1]['name'],'510')

 def test_v9_bundle_retains_independence_without_editor_resources(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  bundle=extract_application_ui_resources(AssetStore(Path(os.environ['PETZ_GAME_DIR'])))
  old=bundle[:7]+bytes([9])+bundle[8:40+sum(SIZES[:18])]
  self.assertEqual(len(decode_application_ui_resources(old)),18)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v9',18))
   self.assertEqual(packet['resources'][-1]['name'],'187')

 def test_v10_editor_resources_match_original_graph_and_leave_absent_273_missing(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));pe=assets.pe(assets.root/'Petz 5.exe');packet=native_application_ui_sources(assets)
  expected=[('5',str(i)) for i in range(252,273)]+[('4','206')]
  self.assertEqual([(r['kind'],r['name']) for r in packet['resources'][18:]],expected)
  from base64 import b64decode
  for row in packet['resources'][18:]:
   original=[r for r in pe.resources if (r.kind,r.name,r.language)==(row['kind'],row['name'],'1033')]
   self.assertEqual(len(original),1);self.assertEqual((original[0].offset,original[0].size),(row['offset'],row['size']))
   self.assertEqual(b64decode(row['encoded']),pe.data[row['offset']:row['offset']+row['size']])
  self.assertFalse(any((r.kind,r.name)==('5','273') for r in pe.resources))
