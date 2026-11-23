"""Complete original Propeller Plane bodies, tables, and flight rules."""
import hashlib,json,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from tests.petz.native_propeller_plane_motion import read_motion_tables
BODIES=[
 (0x1c20,257,'99ccb759a6d326792debcf54503645d8f3a0b3b8361758db385fcf404bce7513'),
 (0x1d30,43,'eff39df89607f0865e24da07724dbb96ea1a108e73734462a803bfa45e22bf29'),
 (0x1d60,247,'05e4baaa159783a8b9e4d5dc7a6678845e820edb85eb773281208927b9fca6dc'),
 (0x1e60,138,'129edbc5cd4384b33457322ce03a3d8b97487eff87d726f85ca016da87dab734'),
 (0x1f10,291,'ecdbb68cd70ffa79e59f5133a116ce3427ef209c361c114cac9d4f372af401e6'),
 (0x2040,272,'5972011b7260576feaaa3e8348da09931325babeee73725ed7e47887dcbb3378'),
 (0x2150,86,'6c05a6a7c80c060c0ab9563d062f76bcfe2b1e2ae641a9f89191249aae67edb2'),
 (0x21c0,113,'cea4c47a43cdf63d5b12502436ae6fe88b1fcd25f73438e303c0dbf6f3fa762c'),
 (0x2240,681,'e9a9e51799532c2e13e7fdfe0293d8067846154e01310a6b912f2828845ac4f8'),
 (0x2510,1011,'ccc1c7f2166fc85f0bb92b6398b394a65efde50523136c9bada45eb8c5c024e4'),
 (0x2910,391,'04007721de6ce49eb9f6ba4591190bc21428cfd0820d8d6d0f1227a6732ae860'),
 (0x2aa0,176,'5d410037738150c07daf64f43e9dd50629046987fb957603f379001801dc2520'),
 (0x2b50,206,'694f4dcaf1cfd2efcc286a3454fc4780b925561143bec72c3591226bc93ecd2d'),
 (0x2c20,117,'793d7a6ef4b06f31635f2e1d5e0537c076314c820c7513bd40347bf8fd8ba595'),
 (0x2ca0,474,'ce74a9d9e4590bf7a70f13524f897c0fc1594ad3a1737816d930f779a5f5db35'),
 (0x2e80,14,'b979ad29c49033e6e7db974c09749781d73585e9cbf8c0006e6c5a736afff1c4'),
 (0x2e90,256,'59b08089c6c3786b8dc0bb5f7ecaf4a4ac453e88893cd8db5c9a1ebf7242c292'),
 (0x2f90,339,'840027fb6e66a8dfb0f507a868e0d67e3ca1dd9c8b2041fdc51fc4d41a14e012'),
 (0x3120,158,'457338409ab844cedf9edb1e0c663e623c896d2be5f3d83d96401180c27398f3'),
 (0x1110,527,'4a0a31fb783bd557ecd57adc9cb1807d975d9cdcf97913d6ff3336de4cf0be1d'),
 (0x1320,523,'99de1e296bb318bad7f5e1c13d76dc78bc37ab6aa049a72cbf1120d667ac37aa'),
 (0x1530,1278,'146a4a4948fd32cfb60919852df2348ab27651e36c2df51cd5f759d3b32e5483'),
 (0x1a30,485,'ef2512c8731a5a72516293fa479e3778c8daaa25ea09f71befb388c2f0c8a695'),
 ]
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class PlaneSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  game=Path(os.environ['PETZ_GAME_DIR']);raw=(game/'Resource/Toyz/Propeller Plane.toy').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='646e6f170f805b65023f2385dd177640db4b1744771a4e9761c0d653d45928d4'
  exe=(game/'Petz 5.exe').read_bytes();assert hashlib.sha256(exe).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw);cls.exe=pefile.PE(data=exe);cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
  cls.exports={e.ordinal:e.address+0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  cls.imports={i.address:cls.exports.get(i.ordinal) for m in cls.pe.DIRECTORY_ENTRY_IMPORT for i in m.imports}
 def asm(self,a,n):return[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(a,n),0x10000000+a)]
 def test_complete_bodies(self):
  for address,size,digest in BODIES:
   with self.subTest(address=hex(address)):
    self.assertEqual(hashlib.sha256(self.pe.get_data(address,size)).hexdigest(),digest)
    self.assertTrue(self.asm(address,size)[-1].startswith('ret'))
 def test_every_root_and_host_slot(self):
  own={0:0x1d30,0x198:0x2e80,0x19c:0x2f90,0x2a8:0x2150,0x2e0:0x1f10,0x2e4:0x2040}
  for table,count,base in [(0x4540,0x2ec,0x1ab954),(0x450c,0x30,0x1ab920)]:
   for offset in range(0,count,4):
    target=struct.unpack('<I',self.pe.get_data(table+offset,4))[0];code=self.pe.get_data(target-0x10000000,6)
    if code[:2]==b'\xff\x25':target=self.imports[struct.unpack('<I',code[2:])[0]]
    expected=0x10002910 if table==0x450c and offset==8 else 0x10000000+own[offset] if table==0x4540 and offset in own else struct.unpack('<I',self.exe.get_data(base+offset,4))[0]
    self.assertEqual(target,expected,(hex(table),hex(offset)))
 def test_factory_geometry_resources_and_ownership(self):
  factory=self.asm(0x3120,158);self.assertIn('push 0x3c9c',factory);self.assertIn('call 0x10001c20',factory)
  ctor=self.asm(0x1c20,257);self.assertIn('lea eax, [esi + 0x3c90]',ctor);self.assertIn('mov dword ptr [esi + 0x3c68], 0xffffffff',ctor)
  dtor=self.asm(0x1d60,247);self.assertLess(dtor.index('mov dword ptr [esi + 0x3c24], edi'),dtor.index('mov ecx, dword ptr [esi + 0x3c84]'))
  self.assertLess(dtor.index('mov ecx, dword ptr [esi + 0x3c84]'),dtor.index('mov ecx, dword ptr [esi + 0x3c88]'))
  self.assertEqual(self.imports[0x10004350],0x492df0);self.assertEqual(self.imports[0x10004354],0x4a6bf0)
  self.assertIn('jmp dword ptr [0x10004350]',self.asm(0x3a50,9));self.assertIn('jmp dword ptr [0x10004354]',self.asm(0x3a59,9))
  self.assertEqual(self.pe.get_data(0x6378,80).split(b'\0')[0],b'\\Art\\NewDownloads\\Toyz\\Plan_B1\\Plan_B1B.spr')
 def test_motion_tables_are_exact_original_initializer_results(self):
  code=(Path(__file__).parents[2]/'web/petz/native-propeller-plane-motion.js').read_text();rows=json.loads(code.split('const data=',1)[1].split(';',1)[0])
  self.assertEqual(rows,read_motion_tables(self.pe));self.assertEqual([len(rows[n]) for n in ['BankUpA','BankDownA','LoopA','UTurnA']],[24,24,43,25])
  self.assertNotEqual(rows['BankUpA'][1][0],-rows['BankDownA'][1][0])
 def test_throw_threshold_timer_and_native_sound_capture(self):
  drop=self.asm(0x2f90,339);self.assertIn('fadd qword ptr [0x10004878]',drop);self.assertIn('call 0x10002ca0',drop)
  self.assertEqual(struct.unpack('<d',self.pe.get_data(0x4460,8))[0],20);self.assertEqual(struct.unpack('<d',self.pe.get_data(0x4878,8))[0],10)
  host=self.asm(0x2910,391);self.assertIn('sub esp, 0x1c',host);self.assertLess(host.index('call dword ptr [0x100043b4]'),host.index('call dword ptr [eax + 0x170]'))
  self.assertIn('mov dword ptr [edi + 0x838], 0xffffffff',host);self.assertIn('call dword ptr [eax + 0x2c8]',host)
  flight=self.asm(0x2510,1011);self.assertIn('sub esp, 0x2c',flight);self.assertIn('fsub qword ptr [0x10004468]',flight);self.assertEqual(struct.unpack('<d',self.pe.get_data(0x4468,8))[0],4)
  self.assertIn('lea ecx, [esp + 0x34]',flight);self.assertIn('call dword ptr [edx + 0x38]',flight)
if __name__=='__main__':unittest.main()
