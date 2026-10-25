import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class AlpoEventSoundEvidence(unittest.TestCase):
 def test_complete_dispatch_static_constructor_and_tables(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,n,h in [(0x4a8ce0,1403,'38814d5a2409758bede8ae323756a3f2b8e09727f60435874b21d0487a40941b'),(0x4a66c0,22,'614b59669c743c4aab6a728655192c471f4bb51fb676776a616117b6dfc6f204'),(0x4a66e0,31,'d6e27bc6eff3ef33ba137d7c03e98ac7db1e336c4c0ea32b734b941b2be98873')]:self.assertEqual(sha256(p.get_data(a-0x400000,n)).hexdigest(),h)
  self.assertEqual(p.get_data(0xa9270,16),bytes([0,4,1,2,2,3,4,4,4,1,4,1,4,1,4,2]))
  self.assertEqual(p.get_data(0xa9304,22),bytes([0,1,2,3,4,12,12,12,12,12,12,12,12,12,12,5,6,7,8,9,10,11]))
  self.assertEqual(p.get_data(0x2473f0,80).split(b'\0')[0],b'\\Art\\AutoBuild\\Sounds_Global.txt')
  d={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(p.get_data(0xa8ce0,1403),0x4a8ce0)}
  self.assertEqual(d[0x4a8d1f],('call','dword ptr [eax + 0x2ac]'))
  self.assertEqual(d[0x4a8d04],('mov','byte ptr [0x66a0c0], al'))
  self.assertEqual(d[0x4a8ce5],('sub','esp, 0x280'))

 def test_original_sound_static_span_is_loader_zero_fill(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  section=next(s for s in p.sections if s.VirtualAddress<=0x269f30<s.VirtualAddress+s.Misc_VirtualSize)
  self.assertEqual(section.Name.rstrip(b'\0'),b'.data')
  for rva in [0x269f30,0x269f40,0x26a0c0,0x26a0c3]:
   self.assertGreaterEqual(rva,section.VirtualAddress+section.SizeOfRawData)
   self.assertLess(rva,section.VirtualAddress+section.Misc_VirtualSize)

 def test_six_original_toys_share_event_fallback_and_surface_sound(self):
  root=Path(os.environ['PETZ_GAME_DIR']);e=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:0x400000+x.address for x in e.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,local,iat in [('Cuckoo Clock',0x1580,0x237c),('Yellow Picture Frame',0x11d0,0x21cc),('White Pillow',None,None),('Blue Pillow',None,None),('Wool Scratching Post',0x1220,0x2390),('Blue Dog Brush',0x1260,0x2390)]:
   p=pefile.PE(str(root/'Resource/Toyz'/(name+'.toy')));imports={x.address:x for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports};table=0x24a0 if name=='Cuckoo Clock' else 0x24fc if 'Pillow' in name else 0x249c
   address=struct.unpack('<I',p.get_data(table+0x2ac,4))[0];thunk=p.get_data(address-0x10000000,6);self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]].ordinal],0x4a9320)
   address=struct.unpack('<I',p.get_data(table+0x2a8,4))[0]
   if local is None:
    thunk=p.get_data(address-0x10000000,6);self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]].ordinal],0x4a8ce0)
   else:
    self.assertEqual(address,0x10000000+local);self.assertIn(b'\xff\x15'+struct.pack('<I',0x10000000+iat),p.get_data(local,48));self.assertEqual(exports[imports[0x10000000+iat].ordinal],0x4a8ce0)
 def test_surface_release_and_download_area_material_lookup(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:0x400000+x.address for x in p.DIRECTORY_ENTRY_EXPORT.symbols}
  for a,n,h in [(0x4a9320,157,'634930f6ef80886d20b8ce12a914f38b932d702a7b5858528391c6303e731af6'),(0x4afc60,187,'9d54bf2e673fab73844e82cf22fedeb2fd47129d3152f31ab2abf89288c16e3e'),(0x4b04e0,75,'1e4105b4884835c45fbbda1d7917b41e37b3ae921e269d920cdcde68276fe7d2')]:self.assertEqual(sha256(p.get_data(a-0x400000,n)).hexdigest(),h)
  for name,table in [('Family Room',0x73e0),('Adoption Center',0x5cc0)]:
   q=pefile.PE(str(root/'Resource/Area'/(name+'.env')));imports={x.address:x for d in q.DIRECTORY_ENTRY_IMPORT for x in d.imports}
   for slot,target in [(0xb4,0x4afc60),(0xb8,0x4b04e0)]:
    a=struct.unpack('<I',q.get_data(table+slot,4))[0];thunk=q.get_data(a-0x10000000,6);self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]].ordinal],target)

 def test_global_pool_stop_and_xsound_destructor_complete_bodies(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,n,h in [(0x431690,231,'4f001c02697493ad6a7e75e05365c81c8161426a48a28e08d8c01a352d02996c'),(0x48ba10,122,'6742cbbcbedf2fb7e8cb68999f95fb7c5b019d851022f704bef1390e24e0a384')]:self.assertEqual(sha256(p.get_data(a-0x400000,n)).hexdigest(),h)
  d={i.address:(i.mnemonic,i.op_str)for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(p.get_data(0x31690,231),0x431690)}
  self.assertEqual(d[0x431691],('mov','ebx, dword ptr [0x5a7140]'));self.assertEqual(d[0x431723],('call','dword ptr [ecx + 0x48]'));self.assertEqual(d[0x431745],('call','dword ptr [edx + 0x34]'));self.assertEqual(d[0x431753],('mov','eax, dword ptr [0x65b390]'))
 def test_picture_and_post_special_sound_branches(self):
  root=Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz'
  for name,a,n,h in [('Yellow Picture Frame',0x11d0,86,'7d8e663d619933ddce98354a2d56cc2079d4bd9f6d09ad6147d16919b2b5661b'),('Wool Scratching Post',0x1220,90,'5a31911eb96325b523f5c508b0689baa62f56dc72a79c9524bb2cad25e7ec352')]:
   p=pefile.PE(str(root/(name+'.toy')));self.assertEqual(sha256(p.get_data(a,n)).hexdigest(),h)
