import ctypes,hashlib,json,math,os,struct,subprocess,unittest
from pathlib import Path
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class MixTraitsEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_body_switch_and_float_constants(self):
  self.assertEqual(hashlib.sha256(self.read(0x4899c0,1330)).hexdigest(),'e69f7acd9f3b5b11d7708e41c3df2fb1543390b412162e64fcb0ad16c5bd13bd')
  self.assertEqual(hashlib.sha256(self.read(0x489ef4,70)).hexdigest(),'bcee8c3b448d4313528f67c7a3f367efbaa3baca0a1df9ea7694547a403adeb5')
  self.assertEqual(list(self.read(0x489f24,22)),[0,11,1,2,3,4,5,6,7,8,9,11,11,11,11,11,11,11,11,11,10,10])
  self.assertEqual(struct.unpack('<12I',self.read(0x489ef4,48)),(0x489a8d,0x489a9a,0x489ab4,0x489b39,0x489b49,0x489b80,0x489d02,0x489d10,0x489e28,0x489e42,0x489e4f,0x489e99))
  for a,v in [(0x5a9540,1.),(0x5aa920,.4),(0x5a9578,0.),(0x5a9570,.5)]:self.assertEqual(struct.unpack('<d',self.read(a,8))[0],v)
  ins=list(self.audit.dis.disasm(self.read(0x4899c0,1330),0x4899c0));self.assertEqual((ins[-1].mnemonic,ins[-1].op_str),('ret','4'));self.assertFalse(any(i.mnemonic=='fldcw' for i in ins));self.assertTrue(any(i.mnemonic=='call' and i.op_str=='0x594300' for i in ins))

@unittest.skipUnless(os.name=='nt' and ctypes.sizeof(ctypes.c_void_p)==8,'Windows x64 x87 corroboration')
class MixTraitsFloatingEvidence(unittest.TestCase):
 def test_owned_x87_53_bit_ratio_multiply_matches_binary64_on_native_integer_domain(self):
  # Original ratio/subtract/multiply order, adapted to Win64 pointer arguments.
  # Startup CW provenance is separately captured in the source audit log.
  code=bytes.fromhex('4883ec18 d93c24 0fb70424 6625fff0 660d0002 6689442402 d96c2402 db01 da7104 dc6910 da4908 dc4918 dd1a d92c24 4883c418 c3')
  k=ctypes.WinDLL('kernel32',use_last_error=True);k.VirtualAlloc.argtypes=[ctypes.c_void_p,ctypes.c_size_t,ctypes.c_uint32,ctypes.c_uint32];k.VirtualAlloc.restype=ctypes.c_void_p;k.VirtualProtect.argtypes=[ctypes.c_void_p,ctypes.c_size_t,ctypes.c_uint32,ctypes.POINTER(ctypes.c_uint32)];k.VirtualFree.argtypes=[ctypes.c_void_p,ctypes.c_size_t,ctypes.c_uint32]
  p=k.VirtualAlloc(None,len(code),0x3000,4);self.assertTrue(p)
  cases=[(n,d,v) for d in[-50,-20,20,30] for n in[-2147483648,-50,-1,0,1,5,10,19,20,30,2147483647] for v in[-2147483648,-20,-5,-1,0,1,5,13,20,2147483647]];expected=[]
  try:
   ctypes.memmove(p,code,len(code));old=ctypes.c_uint32();self.assertTrue(k.VirtualProtect(p,len(code),0x20,ctypes.byref(old)));fn=ctypes.WINFUNCTYPE(None,ctypes.c_void_p,ctypes.POINTER(ctypes.c_double))(p)
   for n,d,v in cases:
    data=ctypes.create_string_buffer(struct.pack('<iiii dd',n,d,v,0,1.,.4));out=ctypes.c_double();fn(data,ctypes.byref(out));expected.append(bytes(out).hex())
  finally:self.assertTrue(k.VirtualFree(p,0,0x8000))
  root=Path(__file__).resolve().parents[2];node=root/'.venv/Lib/site-packages/playwright/driver/node.exe'
  script="import fs from 'node:fs';console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(([n,d,v])=>{const b=Buffer.alloc(8);b.writeDoubleLE((v*(1-n/d))*.4);return b.toString('hex');})));"
  actual=json.loads(subprocess.run([str(node),'--input-type=module','-e',script],input=json.dumps(cases),text=True,capture_output=True,check=True,cwd=root).stdout)
  self.assertEqual(actual,expected)
