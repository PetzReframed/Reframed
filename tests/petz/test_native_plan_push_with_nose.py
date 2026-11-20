import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PushWithNoseEvidence(unittest.TestCase):
 def test_complete_body_phase_tables_descriptor_and_eh(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',r(0x5bee9c,4))[0],0x564bf0);raw=r(0x564bf0,1090)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'6cecdf02e35d2c5bb3edd6a6d0edef2756d84eccca175c5ce0ab6e069b03f023')
  self.assertEqual(hashlib.sha256(r(0x565034,73)).hexdigest(),'1e89f896c38db0d865b64808299e92fb42525e9f43aed1263f31ac9a702ab299')
  self.assertEqual(struct.unpack('<II',r(0x5e8588,8)),(0x19930520,1));self.assertEqual(struct.unpack('<II',r(0x5e85a8,8)),(0xffffffff,0x5a3af0))
  self.assertEqual(struct.unpack('<d',r(0x5a9578,8))[0],0.0)
  c={i.address:(i.mnemonic,i.op_str)for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x564bf0)}
  for a,w in {0x564c05:('sub','esp, 0x20'),0x564c3a:('mov','dword ptr [esp + 0x40], ecx'),0x564d48:('call','0x469b20'),0x564d50:('mov','ebp, dword ptr [esi + 0x4aec]'),0x564d59:('mov','ebx, dword ptr [ebp]'),0x564d77:('call','dword ptr [ebx + 0x38]'),0x564e66:('call','0x490a00'),0x564e92:('test','ah, 0x40'),0x564f4b:('mov','dword ptr [esp + 0x38], 0xffffffff'),0x564f53:('mov','dword ptr [esp + 0x20], 0x5a76ac'),0x564fae:('cmp','edx, ebp'),0x56502f:('ret','8')}.items():self.assertEqual(c[a],w)
