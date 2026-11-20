import os,unittest,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original modules')
class TargetTypesEvidence(unittest.TestCase):
 def test_bodies_and_exact_exe_module_slots(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={s.ordinal:0x400000+s.address for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(exe.get_data(0x20b10,21).hex(),'8b4c240485c974088b01ff5010c2040032c0c20400')
  self.assertEqual(exe.get_data(0x20b30,21).hex(),'8b4c240485c974088b01ff501cc2040032c0c20400')
  self.assertEqual(exe.get_data(0xcfdb0,3).hex(),'b001c3');self.assertEqual(exe.get_data(0xb2670,3).hex(),'32c0c3')
  self.assertEqual(exe.get_data(0x20940,7).hex(),'8a8167360000c3')
  for table,pet,toy in [(0x5b7e28,1,0),(0x5b88c0,1,0),(0x5b92d8,1,0),(0x5b5510,0,0),(0x5b7648,0,0),(0x5bbe20,0,0),(0x5b64c8,0,0)]:
   for slot,target in [(0x10,0x4cfdb0 if pet else 0x4b2670),(0x1c,0x4b2670),(0x20,0x4cfdb0 if toy else 0x4b2670),(0x26c,0x420b10),(0x214,0x420940),(0x260,0x4b2670),(0x264,0x4b2670),(0x27c,0x420b50)]:self.assertEqual(struct.unpack('<I',exe.get_data(table+slot-0x400000,4))[0],target)
  for name,table in [('Milk Bottle',0x24dc),('Bone',0x24cc),('Yarn Ball',0x34a0),('Rubber Star Ball',0x249c)]:
   p=pefile.PE(str(root/'Resource/Toyz'/f'{name}.toy'));imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in [(0x10,0x4b2670),(0x1c,0x4b2670),(0x20,0x4cfdb0),(0x26c,0x420b10),(0x188,0x492cf0),(0x214,0x420940),(0x260,0x4b2670),(0x264,0x4b2670),(0x27c,0x420b50)]:
    pointer=struct.unpack('<I',p.get_data(table+slot,4))[0];code=p.get_data(pointer-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],target)

  self.assertEqual(exe.get_data(0x92cf0,5).hex(),'e9eb420100')
  self.assertEqual(exe.get_data(0xa6fe0,8).hex(),'668b8192360000c3')
  self.assertEqual(exe.get_data(0xeadb0,5).hex(),'66b8d300c3')
  self.assertEqual(exe.get_data(0xba690,5).hex(),'66b86400c3')
  for table,target in [(0x5b64c8,0x4ba690),(0x5bbe20,0x4eadb0),(0x5b5510,0x594306),(0x5b7648,0x594306)]:self.assertEqual(struct.unpack('<I',exe.get_data(table+0x188-0x400000,4))[0],target)

 def test_family_case_lair_canonical_predicate_and_scalar_targets(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={s.ordinal:0x400000+s.address for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  slots=[(0x10,0x4b2670),(0x1c,0x4b2670),(0x20,0x4b2670),(0x68,0x420c90),(0x18c,0x4206c0),(0x214,0x420940),(0x260,0x4b2670),(0x264,0x4b2670),(0x27c,0x420b50),(0x26c,0x420b10),(0x270,0x420b30)]
  for table,id_target in [(0x5ba5c8,0x4e0f00),(0x5b0ac0,0x49cc00)]:
   for slot,target in slots+[(0x188,id_target)]:self.assertEqual(struct.unpack('<I',exe.get_data(table+slot-0x400000,4))[0],target)
  p=pefile.PE(str(root/'Resource/Area/Family Room.env'));imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
  for table in [0x6a14,0x6d80,0x66a0,0x70c4,0x7544]:
   for slot,target in slots:
    pointer=struct.unpack('<I',p.get_data(table+slot,4))[0];code=p.get_data(pointer-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],target)

 def test_registered_adoption_door_hart_weather_ids_and_inherited_queries(self):
  root=Path(os.environ['PETZ_GAME_DIR']);e=pefile.PE(str(root/'Petz 5.exe'));exports={s.ordinal:0x400000+s.address for s in e.DIRECTORY_ENTRY_EXPORT.symbols}
  slots=[(0x10,0x4b2670),(0x1c,0x4b2670),(0x20,0x4b2670),(0x214,0x420940),(0x260,0x4b2670),(0x264,0x4b2670),(0x26c,0x420b10),(0x270,0x420b30)]
  for t,fn,id in [(0x5b9e98,0x4dd280,200),(0x5bad18,0x4e7320,204),(0x5bb3d8,0x4e85b0,206),(0x5bcc40,0x584210,209),(0x5bcf94,0x584210,209),(0x5bd990,0x4f09f0,209),(0x5bd63c,0x4f09f0,209)]:
   for o,target in slots:self.assertEqual(struct.unpack('<I',e.get_data(t-0x400000+o,4))[0],target)
   actual=struct.unpack('<I',e.get_data(t-0x400000+0x188,4))[0];self.assertEqual(e.get_data(actual-0x400000,5),b'\x66\xb8'+struct.pack('<H',id)+b'\xc3')
  p=pefile.PE(str(root/'Resource/Area/Adoption Center.env'));imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
  for t in [0x5e34,0x5638,0x59a8]:
   for o,target in slots:
    a=struct.unpack('<I',p.get_data(t+o,4))[0];raw=p.get_data(a-0x10000000,6);self.assertEqual(exports[imports[struct.unpack('<I',raw[2:])[0]]],target)
   a=struct.unpack('<I',p.get_data(t+0x188,4))[0];raw=p.get_data(a-0x10000000,6)
   if t==0x5e34:self.assertEqual(exports[imports[struct.unpack('<I',raw[2:])[0]]],0x4dd280)
   else:self.assertEqual(raw[:5],bytes.fromhex('66b8d100c3'))

 def test_mouse_and_banner_canonical_queries(self):
  exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for table in [0x5b7124,0x5b60a0]:
   for slot,target in [(0x10,0x4b2670),(0x1c,0x4cfdb0 if table==0x5b7124 else 0x4b2670),(0x20,0x4b2670),(0x188,0x4cae90 if table==0x5b7124 else 0x4b3ec0),(0x214,0x420940),(0x260,0x4b2670),(0x264,0x4b2670),(0x26c,0x420b10),(0x270,0x420b30)]:self.assertEqual(struct.unpack('<I',exe.get_data(table+slot-0x400000,4))[0],target)
  self.assertEqual(exe.get_data(0xcae90,5),bytes.fromhex('66b82c01c3'))
  self.assertEqual(exe.get_data(0xb3ec0,5),bytes.fromhex('66b86500c3'))
