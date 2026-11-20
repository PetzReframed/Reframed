import os,struct,hashlib,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class MouseActivityEvidence(unittest.TestCase):
 def test_complete_gate_and_mouse_peer_and_shell_children(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));data=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(data(0x52de50,351)).hexdigest(),'e39cb421df37ed557ec1ef8f0d6376a3cea70f13ba35e5d7c9daac5a125692ad')
  for slot,target in [(0x4a0,0x52de50),(0x43c,0x4cc200),(0x45c,0x4cc220)]:self.assertEqual(struct.unpack('<I',data(0x5b7124+slot,4))[0],target)
  self.assertEqual(data(0x4cc200,25),bytes.fromhex('8a815c3d000084c0740332c0c3e8dec1faff8a80ef030000c3'))
  self.assertEqual(data(0x4cc220,17),bytes.fromhex('8b15c0a766008b420c3bc175038b421cc3'))
  self.assertEqual(struct.unpack('<d',data(0x5b9db0,8))[0],0.000011574074074074073)
  imports={x.address:x.name for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
  self.assertEqual(imports[0x5a740c],b'time');self.assertEqual(imports[0x5a742c],b'difftime')
 def test_cockroaches_stay_idle_outside_the_kitchen(self):
  # Mouse state 1 (52ad70) returns at once (52b75c) for a Cockroach (+3d5c) when the
  # current Area's +e4 is false, and for a Mouse when +e8 is false; +4a0 (52de50) also
  # refuses a Cockroach before Shell tick 24000 (+368) or 7 days since Shell +24.
  # The Family Room's +e4 is the EXE's false 4b2670 and its +e8 true; only the Kitchen's
  # +e4 (10002430) is true, so the Family Room's three Cockroaches never leave their holes.
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'));data=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(data(0x52ad95,0x18).hex(),'8a865c3d000084c074168b0d20a866008b01ff90e4000000')
  self.assertEqual(data(0x52add9,0x10).hex(),'84db0f857b09000084c00f8573090000')
  self.assertEqual(data(0x52de55,0x18).hex(),'8a875c3d000084c074178b0d20a866008b01ff90e4000000')
  self.assertEqual(data(0x52df60,0xf).hex(),'81b868030000c05d00007c0583fe07')
  self.assertEqual(data(0x4b2670,3).hex(),'32c0c3')
  exports={s.ordinal:0x400000+s.address for s in p.DIRECTORY_ENTRY_EXPORT.symbols}
  def slot(name,table,offset):
   m=pefile.PE(str(root/'Resource'/'Area'/name));d=lambda a,n:m.get_data(a-m.OPTIONAL_HEADER.ImageBase,n)
   target=struct.unpack('<I',d(table+offset,4))[0];code=d(target,6)
   if code[:2]!=b'\xff\x25':return code[:3].hex()
   imports={i.address:exports.get(i.ordinal) for e in m.DIRECTORY_ENTRY_IMPORT for i in e.imports}
   return imports[struct.unpack('<I',code[2:])[0]]
  self.assertEqual((slot('Family Room.env',0x100073e0,0xe4),slot('Family Room.env',0x100073e0,0xe8)),(0x4b2670,'b001c3'))
  self.assertEqual((slot('Kitchen.env',0x10005d48,0xe4),slot('Kitchen.env',0x10005d48,0xe8)),('b001c3',0x4b2670))
