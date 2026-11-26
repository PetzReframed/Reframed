import os,tempfile,unittest
from base64 import b64decode
from hashlib import sha256
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from server.petz.assets import AssetStore,AssetError,PeFile
from server.petz import native_application_ui_resources as ui
from tests.petz.fixtures.application_ui_pe import VERSIONS,build_pe,payload
from server.petz.native_application_ui_resources import APPLICATION_UI_BUNDLE_FILE,extract_application_ui_resources,decode_application_ui_resources,native_application_ui_sources,_SOURCES
SIZES=[742, 96, 1648, 238, 570, 1256, 2194, 259606, 766, 1938, 24106, 376, 296, 1172, 562, 773866, 466, 886, 1164, 710, 886, 1190, 1588, 1000, 668, 1154, 720, 724, 666, 998, 1100, 1054, 856, 732, 1432, 1030, 708, 448, 930, 916, 190, 630, 316, 442, 1076, 236, 804, 434, 416, 154, 773866, 104, 120, 486, 554, 626, 9702, 1424, 224, 1100, 172, 486, 696, 738, 5418, 578, 396618, 396618, 396618, 396618, 5418,532,212,236,432,212,396,658,332,424]
class AuthoredApplicationUiTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.assets = SimpleNamespace(root=self.root, pe=PeFile)
        image, self.sources = build_pe()
        (self.root / "Petz 5.exe").write_bytes(image)
        self.digest = sha256(image).hexdigest()
        self.keys = [key for version in VERSIONS for key in version]
        self.assertEqual([(str(k), str(n)) for k, n in self.keys], [(k, n) for k, n, *_ in _SOURCES])
        self.headers = [b"P5APPUI" + bytes([version]) + bytes.fromhex(self.digest)
                        for version in range(1, len(VERSIONS) + 1)]
        # Inject the fixture's trust manifest only. PE lookup, digest verification,
        # packet decoding, version selection and public response all run normally.
        headers = {f"_HEADER_V{i}": header for i, header in enumerate(self.headers[:-1], 1)}
        trusted = patch.multiple(ui, ORIGINAL_SHA256=self.digest, _SOURCES=self.sources,
                                 _HEADER=self.headers[-1], **headers)
        trusted.start()
        self.addCleanup(trusted.stop)

    def test_authored_pe_and_all_portable_versions(self):
        bundle = extract_application_ui_resources(self.assets)
        expected = [payload(k, n) for k, n in self.keys]
        self.assertEqual(bundle, self.headers[-1] + b"".join(expected))
        direct = native_application_ui_sources(self.assets)
        (self.root / "Petz 5.exe").unlink()
        count = 0
        for version, added in enumerate(VERSIONS, 1):
            count += len(added)
            with self.subTest(version=version):
                data = self.headers[version-1] + b"".join(expected[:count])
                (self.root / APPLICATION_UI_BUNDLE_FILE).write_bytes(data)
                packet = native_application_ui_sources(self.assets)
                self.assertEqual(packet["format"], f"petz-native-application-ui-v{version}")
                self.assertEqual(packet["sourceSha256"], self.digest)
                self.assertEqual([(r["kind"], r["name"], r["offset"], r["size"], r["sha256"], r["path"])
                                  for r in packet["resources"]], list(self.sources[:count]))
                self.assertEqual([r["language"] for r in packet["resources"]], ["1033"] * count)
                self.assertEqual([b64decode(r["encoded"], validate=True) for r in packet["resources"]], expected[:count])
        self.assertEqual(packet, direct)

    def test_authored_packet_rejects_corruption_and_wrong_version_length(self):
        data = extract_application_ui_resources(self.assets)
        for at in (0, 8, len(data) - 1):
            with self.subTest(offset=at):
                damaged = bytearray(data)
                damaged[at] ^= 1
                with self.assertRaises(AssetError):
                    decode_application_ui_resources(bytes(damaged))
        with self.assertRaisesRegex(AssetError, "length"):
            decode_application_ui_resources(self.headers[0] + data[40:])

    def test_authored_exe_rejects_wrong_row_identity_and_untrusted_source(self):
        kind, name, offset, size, digest, path = self.sources[0]
        with patch.object(ui, "_SOURCES", ((kind, name, offset + 1, size, digest, path),) + self.sources[1:]):
            with self.assertRaisesRegex(AssetError, "identity mismatch: 4/120"):
                extract_application_ui_resources(self.assets)
        with patch.object(ui, "ORIGINAL_SHA256", "0" * 64):
            with self.assertRaisesRegex(AssetError, "verified original executable"):
                extract_application_ui_resources(self.assets)


@unittest.skipUnless(os.environ.get("PETZ_VERIFY_RETAIL") == "1" and os.environ.get("PETZ_GAME_DIR"),
                     "local comparison requires PETZ_VERIFY_RETAIL=1 and PETZ_GAME_DIR")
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
  self.assertEqual(native_application_ui_sources(assets)['format'],'petz-native-application-ui-v25')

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
  self.assertEqual([(r['kind'],r['name']) for r in packet['resources'][18:40]],expected)
  from base64 import b64decode
  for row in packet['resources'][18:]:
   original=[r for r in pe.resources if (r.kind,r.name,r.language)==(row['kind'],row['name'],'1033')]
   self.assertEqual(len(original),1);self.assertEqual((original[0].offset,original[0].size),(row['offset'],row['size']))
   self.assertEqual(b64decode(row['encoded']),pe.data[row['offset']:row['offset']+row['size']])
  self.assertFalse(any((r.kind,r.name)==('5','273') for r in pe.resources))

 def test_v12_adds_petz_profile_dialogs_and_v11_bundles_still_decode(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));pe=assets.pe(assets.root/'Petz 5.exe');bundle=extract_application_ui_resources(assets);packet=native_application_ui_sources(assets)
  self.assertEqual(len(packet['resources']),80)
  from base64 import b64decode
  self.assertEqual([(r['kind'],r['name']) for r in packet['resources'][41:49]],[('5',n) for n in ['160','161','162','167','172','183','184','185']])
  for row in packet['resources'][41:49]:
   original=[r for r in pe.resources if (r.kind,r.name,r.language)==(row['kind'],row['name'],'1033')]
   self.assertEqual(len(original),1);self.assertEqual((original[0].offset,original[0].size),(row['offset'],row['size']))
   self.assertEqual(b64decode(row['encoded']),pe.data[row['offset']:row['offset']+row['size']])
  self.assertEqual(sha256(b64decode(packet['resources'][46]['encoded'])).hexdigest(),'e8a92b3c1bb098db37806bdb67e27d1dc4ac53a9fa8853df8cea4acdccb20eb6')
  old=bundle[:7]+bytes([11])+bundle[8:len(bundle)-sum(r[3] for r in _SOURCES[41:])]
  self.assertEqual(len(decode_application_ui_resources(old)),41)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v11',41))

 def test_v13_adds_happy_pet_certificate_and_v12_bundles_still_decode(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));pe=assets.pe(assets.root/'Petz 5.exe');bundle=extract_application_ui_resources(assets);packet=native_application_ui_sources(assets)
  self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v25',80))
  from base64 import b64decode
  self.assertEqual([(r['kind'],r['name'],r['offset'],r['size']) for r in packet['resources'][49:51]],[('5','235',8330216,154),('2','237',7435784,773866)])
  for row in packet['resources'][49:51]:
   original=[r for r in pe.resources if (r.kind,r.name,r.language)==(row['kind'],row['name'],'1033')]
   self.assertEqual(len(original),1);self.assertEqual(b64decode(row['encoded']),pe.data[row['offset']:row['offset']+row['size']])
  old=bundle[:7]+bytes([12])+bundle[8:len(bundle)-sum(r[3] for r in _SOURCES[49:])]
  self.assertEqual(len(decode_application_ui_resources(old)),49)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v12',49))

 def test_v11_adds_editor_area_menu_205_and_v10_bundles_still_decode(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));pe=assets.pe(assets.root/'Petz 5.exe');bundle=extract_application_ui_resources(assets);packet=native_application_ui_sources(assets)
  self.assertEqual(len(packet['resources']),80)
  row=packet['resources'][40];self.assertEqual((row['kind'],row['name'],row['offset'],row['size']),('4','205',8342472,190))
  from base64 import b64decode
  self.assertEqual(b64decode(row['encoded']),pe.data[8342472:8342472+190])
  v12=sum(r[3] for r in _SOURCES[41:]);old=bundle[:7]+bytes([10])+bundle[8:len(bundle)-v12-190]
  self.assertEqual(len(decode_application_ui_resources(old)),40)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v10',40))

 def test_v14_adds_editor_outline_menus_and_v13_bundles_still_decode(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));pe=assets.pe(assets.root/'Petz 5.exe');bundle=extract_application_ui_resources(assets);packet=native_application_ui_sources(assets)
  self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v25',80))
  from base64 import b64decode
  self.assertEqual([(r['kind'],r['name'],r['offset'],r['size']) for r in packet['resources'][51:56]],
                   [('4','200',8342664,104),('4','202',8342768,120),('4','204',8341984,486),('4','207',8343808,554),('4','220',8344368,626)])
  for row in packet['resources'][51:56]:
   original=[r for r in pe.resources if (r.kind,r.name,r.language)==(row['kind'],row['name'],'1033')]
   self.assertEqual(len(original),1);self.assertEqual(b64decode(row['encoded']),pe.data[row['offset']:row['offset']+row['size']])
  self.assertIn('Select This Mousehole'.encode('utf-16le'),b64decode(packet['resources'][52]['encoded']))
  # The Editor.env outline constructors store these ids at +3cb0 (mov dword [reg+0x3cb0], id).
  editor=(assets.root/'Resource/Area/Editor.env').read_bytes()
  for menu in (200,202,204,205,207,220):
   self.assertTrue(any(editor.find(bytes([0xc7,modrm,0xb0,0x3c,0,0])+menu.to_bytes(4,'little'))>=0 for modrm in (0x80,0x81,0x82,0x83,0x85,0x86,0x87)),menu)
  old=bundle[:7]+bytes([13])+bundle[8:len(bundle)-sum(r[3] for r in _SOURCES[51:])]
  self.assertEqual(len(decode_application_ui_resources(old)),51)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v13',51))

 def test_v15_adds_family_tree_bitmap_and_v14_bundles_still_decode(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));pe=assets.pe(assets.root/'Petz 5.exe');bundle=extract_application_ui_resources(assets);packet=native_application_ui_sources(assets)
  self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v25',80))
  from base64 import b64decode
  row=packet['resources'][56];self.assertEqual((row['kind'],row['name'],row['offset'],row['size']),('2','509',4483608,9702))
  self.assertEqual(b64decode(row['encoded']),pe.data[4483608:4483608+9702])
  old=bundle[:7]+bytes([14])+bundle[8:len(bundle)-sum(r[3] for r in _SOURCES[56:])]
  self.assertEqual(len(decode_application_ui_resources(old)),56)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v14',56))

 def test_v16_adds_import_from_dialogs_and_v15_bundles_still_decode(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));pe=assets.pe(assets.root/'Petz 5.exe');bundle=extract_application_ui_resources(assets);packet=native_application_ui_sources(assets)
  self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v25',80))
  from base64 import b64decode
  self.assertEqual([(r['kind'],r['name']) for r in packet['resources'][57:63]],[('5',n) for n in ['168','169','171','178','189','192']])
  for row in packet['resources'][57:63]:
   original=[r for r in pe.resources if (r.kind,r.name,r.language)==(row['kind'],row['name'],'1033')]
   self.assertEqual(len(original),1);self.assertEqual((original[0].offset,original[0].size),(row['offset'],row['size']))
   self.assertEqual(b64decode(row['encoded']),pe.data[row['offset']:row['offset']+row['size']])
  self.assertIn("Don't search network drives".encode('utf-16le'),b64decode(packet['resources'][57]['encoded']))
  old=bundle[:7]+bytes([15])+bundle[8:len(bundle)-sum(r[3] for r in _SOURCES[57:])]
  self.assertEqual(len(decode_application_ui_resources(old)),57)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v15',57))

 def test_v17_adds_petz_photo_dialogs_and_v16_bundles_still_decode(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));pe=assets.pe(assets.root/'Petz 5.exe');bundle=extract_application_ui_resources(assets);packet=native_application_ui_sources(assets)
  self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v25',80))
  from base64 import b64decode
  self.assertEqual([(r['kind'],r['name'],r['offset'],r['size']) for r in packet['resources'][63:66]],[('5','135',8287576,738),('2','234',7430360,5418),('5','225',8329632,578)])
  for row in packet['resources'][63:66]:
   original=[r for r in pe.resources if (r.kind,r.name,r.language)==(row['kind'],row['name'],'1033')]
   self.assertEqual(len(original),1);self.assertEqual(b64decode(row['encoded']),pe.data[row['offset']:row['offset']+row['size']])
  self.assertIn('Take &Other Petz Photo'.encode('utf-16le'),b64decode(packet['resources'][63]['encoded']))
  self.assertIn('&Browse For Picture'.encode('utf-16le'),b64decode(packet['resources'][65]['encoded']))
  old=bundle[:7]+bytes([16])+bundle[8:len(bundle)-sum(r[3] for r in _SOURCES[63:])]
  self.assertEqual(len(decode_application_ui_resources(old)),63)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v16',63))
 def test_v18_adds_postcard_pictures_and_v17_bundles_still_decode(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));pe=assets.pe(assets.root/'Petz 5.exe');bundle=extract_application_ui_resources(assets);packet=native_application_ui_sources(assets)
  self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v25',80))
  from base64 import b64decode
  import struct
  self.assertEqual([(r['kind'],r['name'],r['offset'],r['size']) for r in packet['resources'][66:71]],[('2','227',5838440,396618),('2','228',6235064,396618),('2','229',6631688,396618),('2','230',7028312,396618),('2','233',7424936,5418)])
  for row in packet['resources'][66:71]:
   original=[r for r in pe.resources if (r.kind,r.name,r.language)==(row['kind'],row['name'],'1033')]
   self.assertEqual(len(original),1);self.assertEqual(b64decode(row['encoded']),pe.data[row['offset']:row['offset']+row['size']])
  # The postcard pictures are BI_RGB 24-bit 432 by 306 DIBs (417010 LoadBitmapA; the postcard is 0x1b0 by 0x132).
  for row in packet['resources'][66:70]:
   self.assertEqual(struct.unpack_from('<IiiHHI',b64decode(row['encoded'])),(40,432,306,1,24,0))
  old=bundle[:7]+bytes([17])+bundle[8:len(bundle)-sum(r[3] for r in _SOURCES[66:])]
  self.assertEqual(len(decode_application_ui_resources(old)),66)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v17',66))

 def test_v19_adds_editor_colour_and_sound_dialogs_and_v18_bundles_still_decode(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));pe=assets.pe(assets.root/'Petz 5.exe');bundle=extract_application_ui_resources(assets);packet=native_application_ui_sources(assets)
  from base64 import b64decode
  self.assertEqual([(r['kind'],r['name'],r['offset'],r['size']) for r in packet['resources'][71:73]],[('5','221',8329096,532),('5','208',8325656,212)])
  for row in packet['resources'][71:73]:self.assertEqual(b64decode(row['encoded']),pe.data[row['offset']:row['offset']+row['size']])
  old=bundle[:7]+bytes([18])+bundle[8:len(bundle)-sum(r[3] for r in _SOURCES[71:])]
  self.assertEqual(len(decode_application_ui_resources(old)),71)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v18',71))

 def test_v20_adds_editor_slider_dialog_and_v19_bundles_still_decode(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));pe=assets.pe(assets.root/'Petz 5.exe');bundle=extract_application_ui_resources(assets);packet=native_application_ui_sources(assets)
  from base64 import b64decode
  self.assertEqual([(r['kind'],r['name'],r['offset'],r['size']) for r in packet['resources'][73:74]],[('5','224',8328568,236)])
  self.assertEqual(b64decode(packet['resources'][73]['encoded']),pe.data[8328568:8328568+236])
  old=bundle[:7]+bytes([19])+bundle[8:len(bundle)-sum(r[3] for r in _SOURCES[73:])]
  self.assertEqual(len(decode_application_ui_resources(old)),73)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v19',73))

 def test_v21_adds_editor_browse_hook_dialog_and_v20_bundles_still_decode(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));pe=assets.pe(assets.root/'Petz 5.exe');bundle=extract_application_ui_resources(assets);packet=native_application_ui_sources(assets)
  from base64 import b64decode
  self.assertEqual([(r['kind'],r['name'],r['offset'],r['size']) for r in packet['resources'][74:75]],[('5','250',8307536,432)])
  self.assertEqual(b64decode(packet['resources'][74]['encoded']),pe.data[8307536:8307536+432])
  old=bundle[:7]+bytes([20])+bundle[8:len(bundle)-sum(r[3] for r in _SOURCES[74:])]
  self.assertEqual(len(decode_application_ui_resources(old)),74)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   packet=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v20',74))

 def test_goto_scene_list_and_previous_bundle(self):
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));bundle=extract_application_ui_resources(assets);packet=native_application_ui_sources(assets)
  self.assertEqual((packet['format'],len(packet['resources'])),('petz-native-application-ui-v25',80))
  row=packet['resources'][75]
  self.assertEqual((row['kind'],row['name'],row['offset'],row['size'],row['sha256']),('5','215',8328880,212,'02c2c00d613fb5d53204dad88f5044ef9244d810eadb5e962f7dbc62961a84ec'))
  old=bundle[:7]+bytes([21])+bundle[8:-(212+396+658+332+424)]
  self.assertEqual(len(decode_application_ui_resources(old)),75)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   previous=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((previous['format'],len(previous['resources'])),('petz-native-application-ui-v21',75))

 def test_v23_adds_import_duplicate_name_dialog_and_v22_bundles_still_decode(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));pe=assets.pe(assets.root/'Petz 5.exe');bundle=extract_application_ui_resources(assets);packet=native_application_ui_sources(assets)
  from base64 import b64decode
  self.assertEqual([(r['kind'],r['name'],r['offset'],r['size']) for r in packet['resources'][76:77]],[('5','170',8296568,396)])
  self.assertEqual(b64decode(packet['resources'][76]['encoded']),pe.data[8296568:8296568+396])
  old=bundle[:7]+bytes([22])+bundle[8:-(396+658+332+424)]
  self.assertEqual(len(decode_application_ui_resources(old)),76)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   previous=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((previous['format'],len(previous['resources'])),('petz-native-application-ui-v22',76))

 def test_v24_adds_web_confirmation_dialog_and_v23_bundles_still_decode(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));pe=assets.pe(assets.root/'Petz 5.exe');bundle=extract_application_ui_resources(assets);packet=native_application_ui_sources(assets)
  from base64 import b64decode
  self.assertEqual([(r['kind'],r['name'],r['offset'],r['size']) for r in packet['resources'][77:78]],[('5','175',8293488,658)])
  self.assertEqual(b64decode(packet['resources'][77]['encoded']),pe.data[8293488:8293488+658])
  old=bundle[:7]+bytes([23])+bundle[8:-(658+332+424)]
  self.assertEqual(len(decode_application_ui_resources(old)),77)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   previous=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((previous['format'],len(previous['resources'])),('petz-native-application-ui-v23',77))

 def test_v25_editor_naming_templates_and_v24_compatibility(self):
  if not os.environ.get('PETZ_GAME_DIR'):self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));bundle=extract_application_ui_resources(assets);packet=native_application_ui_sources(assets)
  self.assertEqual([(r['kind'],r['name'],r['size']) for r in packet['resources'][78:]],[('5','209',332),('5','302',424)])
  old=bundle[:7]+bytes([24])+bundle[8:-(332+424)]
  self.assertEqual(len(decode_application_ui_resources(old)),78)
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_UI_BUNDLE_FILE).write_bytes(old)
   previous=native_application_ui_sources(SimpleNamespace(root=Path(folder)))
   self.assertEqual((previous['format'],len(previous['resources'])),('petz-native-application-ui-v24',78))
