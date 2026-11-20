import os, unittest, hashlib, struct
from pathlib import Path
import pefile, capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePetGoalSocialFilterTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_social_filter_and_data_value(self):
  self.assertEqual(hashlib.sha256(self.read(5576784,1299)).hexdigest(),'ae4ae7b9c8b5ebdba77e34b4acc30b32a2801d8346c2bedf14417a124fc9cd11')
  self.assertEqual(hashlib.sha256(self.read(4972784,57)).hexdigest(),'220839161606fe59d99baaabc1f4b41fa0ee8234f1a4b66caf1e7603177a4a97')
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack("<I",self.read(table+0x810,4))[0],0x551850)
 def test_social_completion_uses_primary_target_and_null_sprite(self):
  dis=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
  helper=[(i.mnemonic,i.op_str)for i in dis.disasm(self.read(0x4eace0,6),0x4eace0)]
  self.assertEqual(helper,[('mov','eax, dword ptr [0x66acf8]'),('ret','')])
  for start,end,pins in [
   (0x55edd0,0x55edf5,{0x55eddb:('mov','edi, dword ptr [eax + 0x14]'),0x55ede6:('call','0x4eace0'),0x55edeb:('push','eax'),0x55edec:('push','edi'),0x55edef:('call','dword ptr [ebx + 0x8a8]')}),
   (0x56661e,0x566644,{0x566629:('mov','edi, dword ptr [eax + 0x14]'),0x566635:('call','0x4eace0'),0x56663a:('push','eax'),0x56663b:('push','edi'),0x56663e:('call','dword ptr [ebx + 0x8a8]')}),
   (0x551a09,0x551a97,{0x551a09:('call','0x4eace0'),0x551a37:('mov','dword ptr [esp + 0x34], eax'),0x551a56:('mov','esi, dword ptr [esp + 0x34]'),0x551a7a:('mov','dword ptr [edi + 0xc], esi')}),
  ]:
   code={i.address:(i.mnemonic,i.op_str)for i in dis.disasm(self.read(start,end-start),start)}
   for address,instruction in pins.items():self.assertEqual(code[address],instruction)
