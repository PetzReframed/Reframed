import os,unittest,struct,hashlib
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class SpotUnwindEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));cls.dis=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_four_state_table_and_complete_unwind_helpers(self):
  self.assertEqual(struct.unpack('<8I',self.read(0x5daa08,32)),(0x19930520,4,0x5daa28,0,0,0,0,0))
  self.assertEqual([struct.unpack('<iI',self.read(0x5daa28+i*8,8))for i in range(4)],[(-1,0x596fb0),(0,0x596fbb),(1,0x596fc6),(2,0x596fd1)])
  for a,n,digest in [(0x596fb0,51,'a0b133d202b673948e77c1266e3f0478cec31e497827a14b2c44297b7b1f370e'),(0x482160,26,'de71b7856041bdaab81596c11532506815fc3000ea762bcafe04344dcfc18b36'),(0x489830,5,'69f9807ada689ca78104ba4d01ec98e72752560299c3253ee4db5254516eebd0'),(0x490570,27,'4745fab223107b454eb172c8da41f4acf1104f1970f3650d723d823cbde4b526')]:
   self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),digest)
 def test_seed_entry_and_normal_tail_ownership_order(self):
  for a,n,digest in [(0x488f73,120,'a2a5fd7c3dd9ef508cc18ef81fcbf7293556d33e612e7ac99e6091dcfb67b355'),(0x489743,105,'7ff8d737b42d6ac22ae77f3eca4ec51a7539a83997859c737df6418e3daf0318')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),digest)
  instructions={i.address:(i.mnemonic,i.op_str) for i in self.dis.disasm(self.read(0x488f50,2163),0x488f50)}
  for address,instruction in {0x488f8a:('mov','dword ptr [esp + 0xfc], edi'),0x488fa7:('mov','byte ptr [esp + 0x100], 1'),0x488fcb:('call','dword ptr [0x5a73d4]'),0x488fde:('mov','byte ptr [esp + 0xf8], 3'),0x489743:('mov','byte ptr [esp + 0xf4], 2'),0x48974b:('call','0x490570'),0x489750:('mov','eax, dword ptr [esp + 0x4c]'),0x489758:('mov','byte ptr [esp + 0xf4], 1'),0x48976b:('mov','dword ptr [esp + 0x4c], esi'),0x48976f:('mov','eax, dword ptr [esp + 0x2c]'),0x489773:('mov','byte ptr [esp + 0xf4], 0'),0x489788:('mov','dword ptr [esp + 0x2c], esi'),0x48978c:('mov','eax, dword ptr [esp + 0x38]'),0x489795:('mov','dword ptr [esp + 0xe8], 0xffffffff'),0x4897a4:('call','0x463fe0')}.items():self.assertEqual(instructions[address],instruction)
  # Last pointer is captured and freed after disarming, without a null store.
  self.assertFalse(any(m=='mov' and o.startswith('dword ptr [esp') for a,(m,o) in instructions.items() if 0x4897a4<a<0x4897ac))
 def test_reseed_import_identity_and_unsigned_divide(self):
  imports={s.address:(entry.dll,s.name)for entry in self.pe.DIRECTORY_ENTRY_IMPORT for s in entry.imports}
  self.assertEqual(imports[0x5a7624],(b'WINMM.dll',b'timeGetTime'));self.assertEqual(imports[0x5a73d4],(b'MSVCRT.dll',b'srand'))
  # Native reciprocal multiply computes floor(uint32(timeGetTime)/17).
  for value in [0,1,16,17,18,0x7fffffff,0x80000000,0xffffffff]:self.assertEqual(((value*0xf0f0f0f1)>>32)>>4,value//17)
