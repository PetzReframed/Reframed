"""Original Confetti/Cannon bodies, canonical interfaces and staged resource metadata."""
import hashlib,json,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
DATA={'Circus Cannon': {'bodies': {4368: (241, '827220b826306d344b18aa37bd5f9c2263adf23d8c8be3aa156ad59638a925d2'),
                              4624: (43, 'f87fdd9af4dd8f46691c63dc5522c7c96a94200b4824931326f531bd2ef331f4'),
                              4672: (194, '40f791bbd7d3cc3d115a43703123543beec34f0323614c5ba67b48e1df8cf7bf'),
                              4880: (137, 'e0f6debe850c778b2d854bd07c4520e09e87b682db5f5fc3caa7397df194f97d'),
                              5024: (361, '751cae09978b53e16185b9ae9cbefcc5f91ad1959fcfba9511cb9151954c9a91'),
                              5424: (19, '5a84b9b780b58e87546a96b399578e35ee7e0588344e4695d4ee69a34f695653'),
                              5456: (201, 'bd75559d9bd5c69cb73076ab25de22bdfb7d57f8f8d243da956be89f3ffc8eb4'),
                              5664: (492, 'e7c0b2cbb740d24fcdd1713401cddd7d415af67f4895995db10b2e0be7aede3b'),
                              6160: (160, '2c08d6005f921949a9d92010a242d4a392d7df46b77886871053c429cf05b659'),
                              6320: (141, 'd3ebbd0b16cf15fc6e4d4d34cff52a608e3a8b2c3e183da038538fc6dad4b7d8'),
                              6464: (402, '59abda8c66cec73d270e069a7197390bea0aca709124e3aca47de35cab0f4db6'),
                              6880: (283, '505b3674287fcde91fe8c82406c0d08c8c25bdb8ceb79cfa05b441f212826e94'),
                              7168: (69, 'aa3053b32bc9144caf0fbc3b8cf9099f3f7834cb3f036fee2f621e2f5ed8e53f'),
                              7248: (284, 'a4b8216096c0797c73b2a0a0908a5d5ecec9039523b843dfbdebc9246972748a'),
                              7536: (81, '977de151294df1330e60a75119dedfc462150ca636094c73f3418fb04f79fa82'),
                              7632: (78, '68ab3e56a3cb4ae7ea18c0e1fcfaa0793ffa0a7cdb61f5e0847e446f65f3aec2')},
                   'sha256': 'd9f2c133a76fb4dda9b99d6d7dd3a7bc8719a418e2b44cfb4efb1077115473ce',
                   'unwind': [(10318, 15128, 268450616, [(-1, 268445744)]),
                              (10345, 15168, 268450656, [(-1, 268445792)]),
                              (10382, 15208, 268450696, [(-1, 268445824)]),
                              (10417, 15248, 268450736, [(-1, 268445856), (0, 268445864)])]},
 'Confetti Ball': {'bodies': {4368: (299, '902946b8eda6b9098925de8fe4521b40d960c0381be8ea1e1c696c5d77f729af'),
                              4672: (5, 'f4c6d7ae520f88aecb3ea65952e885437fa4a6ce4b5c3439a161d1c5d8e42863'),
                              4688: (68, 'f3a4f1a18a559cebd1e29be5e1eff978b72a774a698a9e9f619d6c4acaedc843'),
                              4768: (22, '5bd9b7a898e04b823c76803da904fa97b35f09b83ce68a8cd06886349b13a871'),
                              4800: (43, 'b61450857e34bbb03a38717f5d845da4e890b0c5a21b66eaa5ebea438a4d23e5'),
                              4848: (238, '73b8517a9019a4dd1271de4d5e076506fc80e11da3b34274ece97dee8c046cc0'),
                              5088: (214, '43f02849f9858ff496693c6adf7aa6f748640ecd80904807a5ff461592ba4b7f'),
                              5312: (152, '7d28cbdf22ffa784b221304319bd65b0aa0732abcb68c168ed9cbc999f5a8788'),
                              5504: (332, '52a8e6bd63595a5e046b601cc6ef951821b0d43d1b64f34e3aa6e2ab3a008121'),
                              5840: (300, 'f1b408668f1822a6387f94a1e17230169a5e128f342a960c7c21cf4ca77a2dad'),
                              6144: (143, '025d38e444c816f84c6081031bfbbf0e7431e54f8d8015d48df9acf4bf5f379e'),
                              6288: (8, 'f7f8657a3ddd475085f848c798a4a65053d74454ba0c32e86629d78f34060975'),
                              6304: (615, '1adc15b2e39273518f3046953d492e1e4d096d6c211ed490aefcb3e874538bac'),
                              6928: (62, '47c454e6bd9a073094b775285f0054d0c0dd82b1d1a8c71331be23981c09bd5a')},
                   'sha256': '2de063ab61b4e049eee5e5f1ee333a00cbf6b761e9d32b402163b3708171a1fe',
                   'unwind': [(9358, 15224, 268450712, [(-1, 268444784)]),
                              (9394, 15264, 268450752, [(-1, 268444832), (-1, 268444841)]),
                              (9419, 15312, 268450800, [(-1, 268444864)])]}}
class CircusToySource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.root=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))/'Resource/Toyz'
  if not (cls.root/'Circus Cannon.toy').exists():raise unittest.SkipTest('Original Circus resources required')
  cls.pes={name:pefile.PE(str(cls.root/(name+'.toy'))) for name in DATA};cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,name,rva,n):return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pes[name].get_data(rva,n),0x10000000+rva)]
 def test_complete_bodies_and_module_identity(self):
  for name,d in DATA.items():
   self.assertEqual(hashlib.sha256((self.root/(name+'.toy')).read_bytes()).hexdigest(),d['sha256'])
   for rva,(n,digest) in d['bodies'].items():
    with self.subTest(name=name,rva=hex(rva)):self.assertEqual(hashlib.sha256(self.pes[name].get_data(rva,n)).hexdigest(),digest)
 def test_full_exception_state_tables(self):
  for name,d in DATA.items():
   p=self.pes[name]
   for handler,info,table,rows in d['unwind']:
    with self.subTest(name=name,handler=hex(handler)):
     self.assertEqual(p.get_dword_at_rva(handler+1),0x10000000+info)
     self.assertEqual(struct.unpack('<III',p.get_data(info,12)),(0x19930520,len(rows),table))
     self.assertEqual(list(struct.iter_unpack('<iI',p.get_data(table-0x10000000,len(rows)*8))),rows)
 def test_exact_custom_tables_and_member_interfaces(self):
  c=self.pes['Circus Cannon'];f=self.pes['Confetti Ball']
  for table,slot,target in [(0x3518,0,0x1210),(0x3518,0x74,0x1c50),(0x3518,0x1a4,0x1ae0),(0x3518,0x2e0,0x13a0),(0x3518,0x2e4,0x1310),(0x3518,0x2e8,0x1530),(0x34e4,0,0x1940),(0x34e4,8,0x1550),(0x34e4,0x14,0x1c00),(0x34e4,0x28,0x1d70),(0x34e4,0x2c,0x1dd0)]:self.assertEqual(c.get_dword_at_rva(table+slot),0x10000000+target)
  for table,slot,target in [(0x34f0,0,0x12c0),(0x34f0,0x204,0x12a0),(0x34f0,0x274,0x1b10),(0x34f0,0x2e0,0x14c0),(0x34f0,0x2e4,0x13e0),(0x34bc,8,0x18a0),(0x349c,0,0x1240),(0x349c,4,0x1250),(0x349c,8,0x1890)]:self.assertEqual(f.get_dword_at_rva(table+slot),0x10000000+target)
  self.assertEqual(struct.unpack('<ii',c.get_data(0x380c,8)),(-0x130,0x3b48));self.assertEqual(struct.unpack('<ii',f.get_data(0x37f4,8)),(-0x130,0x3b60))
 def test_exact_destructor_and_fire_cleanup_helpers(self):
  self.assertEqual(self.asm('Confetti Ball',0x24a0,9),['mov ecx, dword ptr [ebp - 0x10]','jmp dword ptr [0x10003354]'])
  self.assertEqual(self.asm('Confetti Ball',0x24a9,9),['mov ecx, dword ptr [ebp - 0x10]','jmp dword ptr [0x10003358]'])
  self.assertEqual(self.asm('Circus Cannon',0x2860,9),['mov ecx, dword ptr [ebp - 0x10]','jmp dword ptr [0x10003350]'])
  self.assertEqual(self.asm('Circus Cannon',0x28a0,8),['lea ecx, [ebp - 0x3c]','jmp 0x10002010'])
  self.assertEqual(self.asm('Circus Cannon',0x28a8,9),['lea ecx, [ebp - 0x4c]','jmp dword ptr [0x100033a8]'])
  for name,rva,n in [('Circus Cannon',0x1240,194),('Confetti Ball',0x12f0,238)]:
   self.assertIn('mov dword ptr [esp + 4], esi',self.asm(name,rva,n))
 def test_cannon_captured_empty_queue_rng_and_exact_launch_constants(self):
  body=self.asm('Circus Cannon',0x1550,201)
  self.assertEqual(body.count('call edi'),2)
  self.assertIn('mov dword ptr [esi + 0x83c], 0x28',body)
  fire=self.asm('Circus Cannon',0x1620,492);self.assertEqual(fire.count('call ebp'),3)
  p=self.pes['Circus Cannon']
  for rva,value in [(0x3480,3.141592653589793),(0x34a8,1/180),(0x3498,30),(0x3848,3),(0x3850,.03)]:self.assertEqual(struct.unpack('<d',p.get_data(rva,8))[0],value)
  self.assertIn('fstp qword ptr [esi + 0x3bd0]',fire);self.assertIn('fstp qword ptr [esi + 0x3bd8]',fire)
 def test_confetti_native_shake_snapshots_and_launch_state(self):
  shake=self.asm('Confetti Ball',0x1580,332)
  self.assertEqual(shake.count('call ebx'),3)
  for value in ['mov dword ptr [ebp + 0x3c80], ecx','mov dword ptr [ebp + 0x3c84], edx','mov dword ptr [ebp + 0x3c88], eax','mov dword ptr [ebp + 0x3c8c], ecx']:self.assertIn(value,shake)
  self.assertEqual(self.pes['Confetti Ball'].get_data(0x1890,8),bytes.fromhex('c7411003000000c3'))
 def test_confetti_and_cannon_inherit_actual_deferred_removal(self):
  exe=pefile.PE(str(self.root.parent.parent/'Petz 5.exe'));exports={e.ordinal:0x400000+e.address for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,root in [('Confetti Ball',0x34f0),('Circus Cannon',0x3518),('Red Balloon',0x24a0),('Green Balloon',0x24a0),('Blue Balloon',0x2490)]:
   p=pefile.PE(str(self.root/(name+'.toy')));ptr=p.get_dword_at_rva(root+0x6c)-0x10000000;self.assertEqual(p.get_data(ptr,2),b'\xff\x25');iat=p.get_dword_at_rva(ptr+2);imp=next(i for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.address==iat);self.assertEqual(exports[imp.ordinal],0x4a85e0)
 def test_tracked_candidate_resources_are_exact_original_bytes(self):
  rows=json.loads((Path(__file__).parent/'fixtures/circus-toy-candidates/inventory.json').read_text())
  for row in rows:
   path=self.root/Path(row['container']).name;p=pefile.PE(str(path));self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),row['sha256']);actual={}
   for t in p.DIRECTORY_ENTRY_RESOURCE.entries:
    for n in t.directory.entries:
     for l in n.directory.entries:
      d=l.data.struct;key=(str(t.name if t.name is not None else t.id),str(n.name if n.name is not None else n.id),str(l.id));actual[key]=(p.get_offset_from_rva(d.OffsetToData),d.Size,hashlib.sha256(p.get_data(d.OffsetToData,d.Size)).hexdigest())
   self.assertEqual({(r['type'],r['name'],r['language']):(r['offset'],r['size'],r['sha256']) for r in row['resources']},actual)
if __name__=='__main__':unittest.main()
