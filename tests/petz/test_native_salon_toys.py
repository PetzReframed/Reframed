import os,struct,unittest,hashlib
from pathlib import Path
import pefile

BODIES = {'Sponge': [(4368, 337, 'aa09ef898b412d343fc58162a2d76b052d74c1b32de2e5ee2881fbe9c03292d8'), (4720, 90, '43f16215fb122fb7278dc088c5e38faa617d05c2fdb80a441c818d3ed1ef2912'), (4864, 261, '944c41a4981cbb11ec231dae627e52b83bcb1988c4a79a480b64535967289672'), (5152, 150, '140e71de5f18fe9b7d55356fff72fa2e27b0e07e88ecf84982e71e964e7594db'), (5344, 43, '4603cf1d9f51edb28b991dff43cec84a4baffd49898f79e5b5fac0ec2eaf3f11'), (5392, 148, 'aeab21e87575269f414e597c3de00dbaaf314464d7f6798c76a719f9a9831b0b')], 'Towel': [(4368, 560, '9438ad3bc04f67f884a4ca984f1788db7ae8e438f5450b0c36d2a476a616a41a'), (4928, 337, '4977b382e6395de3746d4557f2edbcc979ad9165c67d3ff32bd255292310b5cc'), (5280, 90, '6232cb19486615a3614ef8eba467fe86704c8ae7ea730d8d5987755837cc7e5f'), (5424, 261, 'ed52083af427472b4a0140083facb3d8331b09c153a86785cd0feffd622da40c'), (5712, 150, '140e71de5f18fe9b7d55356fff72fa2e27b0e07e88ecf84982e71e964e7594db'), (5904, 43, '0f6feb2498f5598148e657903aac731006e3b4fdbb73bf00707e24e51bc9f4cf'), (5952, 148, 'df95d3e7f5a369dfe0bf5973a2c3f0003a51c9550fade7163f2ccdb7f5c9b71e'), (6208, 27, '65a536adbcef0a87db6d8a3fb0bffb6054532b4679f965a20a84bb31fa9a22d4'), (6240, 361, 'af8c1f4830d5acfde113af408c694d7e94ae0326338049552defe04b8b32df98'), (6608, 31, '399777aaffdea0b971554de8ad0a7d45a089439ae8cc9316a58a2c868496b0d4'), (6640, 88, 'f7f138dbfb5919ea867fd88209a519b002ad6e9c0a3f0c16b64f967a42dec9c5'), (6736, 17, '4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c'), (6768, 40, 'e05fe99679e52adbed26a486997a389c82cff1ee10e45e5147f66cd78bd8cf72'), (6816, 55, 'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0')]}
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original game required')
class NativeSalonToyEvidence(unittest.TestCase):
 def module(self,name):return pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Toyz'/(name+'.toy')))
 def test_complete_module_bodies(self):
  for name,rows in BODIES.items():
   p=self.module(name)
   for address,size,digest in rows:self.assertEqual(hashlib.sha256(p.get_data(address,size)).hexdigest(),digest,(name,hex(address)))
 def test_canonical_sprite_brus_layout_and_overrides(self):
  exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));exports={e.ordinal:e.address+0x400000 for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  def imported(p,address):
   code=p.get_data(address-0x10000000,6)
   if code[:2]!=b'\xff\x25':return None
   pointer=struct.unpack('<I',code[2:])[0]
   return next((exports[x.ordinal] for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports if x.address==pointer and x.ordinal is not None),None)
  brush=self.module('Blue Dog Brush')
  for name,root,host,ctor,hold,properties in [('Sponge',0x249c,0x2468,0x2358,0x1420,0x1110),('Towel',0x34bc,0x3488,0x3388,0x1650,0x1340)]:
   p=self.module(name)
   self.assertEqual(next(exports[x.ordinal] for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports if x.address==0x10000000+ctor),0x495140)
   for slot in range(4,0x2ec,4):
    target=struct.unpack('<I',p.get_data(root+slot,4))[0]
    if slot in [0x40,0x2a8,0x2e4]:continue
    reference=struct.unpack('<I',brush.get_data(0x249c+slot,4))[0]
    self.assertEqual(imported(p,target),imported(brush,reference),(name,hex(slot)))
    self.assertIsNotNone(imported(p,target),(name,hex(slot)))
   self.assertEqual(struct.unpack('<I',p.get_data(root+0x40,4))[0],0x10000000+hold)
   self.assertEqual(struct.unpack('<I',p.get_data(root+0x2e4,4))[0],0x10000000+properties)
   update=struct.unpack('<I',p.get_data(host+8,4))[0]
   if name=='Towel':self.assertEqual(update,0x10001110)
   else:self.assertEqual(imported(p,update),0x4952d0)
 def test_hold_bodies_are_identical_and_dirty_after_live_rectangle_set(self):
  sponge=self.module('Sponge').get_data(0x1420,150);towel=self.module('Towel').get_data(0x1650,150)
  self.assertEqual(sponge,towel)
  self.assertIn(bytes.fromhex('ff522c8b166a018bceff524c'),sponge)
 def test_towel_color_restore_import_and_late_registry_reload(self):
  p=self.module('Towel');imports={x.address:x.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
  self.assertEqual(imports[0x10003098],3432)
  self.assertEqual(p.get_data(0x1295,19).hex(),'ff15383000108b153430001033c08b4a043bcb')
  self.assertEqual(p.get_data(0x12d0,14).hex(),'3bc1740a50ff159830001083c404')
