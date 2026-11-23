"""Original Snow Globe snowflake owners, borrowed parent and movement bodies."""
import unittest,hashlib,os,struct
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from tools.petz.assets.source import game_file
PETZ4_EXE=os.path.join(os.environ.get('PETZ4_GAME_DIR',''),'Petz 4.exe');PETZ5_EXE=os.path.join(os.environ.get('PETZ_GAME_DIR',''),'Petz 5.exe')
BODIES=[(5712, 654, '8c604577dda04dae05829c631988c176b8baed819876087aa634dc6118293f83'),(4320, 287, '41d6b7a65f8e73cba7aae52664515cdaeb69bc8cdf6b38a5415fd9dc24e74b85'), (4624, 43, '5a587d75cb734bb6e4840768b96ef106594779335f39757e97b725a034171885'), (4672, 157, '775999676180ba349a966e585168a66f9782179215b9f9ba72dffad19c3c4fb3'), (4832, 466, '095f7b4fae14be988e6644cd2311680e015507ca1dfde4a2ce60b2b6966092f5'), (5312, 8, 'a9e4b1382597e77e0cd2af7f25d506b11b6365f659f3234b48b6aa6b15e8cff5'), (5328, 379, '51b5d5915ea9deaec7f5e8cb9f49580f86a3565a9eb0019cdcc4f1c614820e9c'), (11152, 47, '558a62d3bd2326bacaa1217da4350c0d49b7428bc53103eff579d988bce3245e')]
class LegacySnowflakeSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.pe=pefile.PE(data=game_file('Resource/Toyz/Snow Globe.toy').read_bytes(),fast_load=True);cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def test_complete_original_particle_bodies(self):
  for r,n,h in BODIES:
   with self.subTest(rva=hex(r)):
    code=self.pe.get_data(r,n);self.assertEqual(hashlib.sha256(code).hexdigest(),h);last=list(self.md.disasm(code,0x10000000+r))[-1];self.assertEqual(last.mnemonic,'ret');self.assertEqual(last.address+last.size,0x10000000+r+n)
 def test_actual_virtual_base_and_borrowed_reference_tables(self):
  p=self.pe
  self.assertEqual(struct.unpack('<2i',p.get_data(0x47e8,8)),(-0x130,0x3b60))
  self.assertEqual(struct.unpack('<2i',p.get_data(0x47e0,8)),(-4,0x85c))
  self.assertEqual(struct.unpack('<4I',p.get_data(0x47d0,16)),(0x10002b90,0x1000317c,0x10002bf0,0x10001f00))
  self.assertEqual(p.get_data(0x317c,6),bytes.fromhex('ff2540420010'))
  self.assertEqual(p.get_data(0x1f00,1),b'\xc3')
  self.assertEqual(p.get_data(0x1129,6),bytes.fromhex('8d86903c0000'))
  self.assertEqual(p.get_data(0x1154,6),bytes.fromhex('8d86703c0000'))
 def test_live_parent_count_and_prebase_parent_capture(self):
  p=self.pe;asm={i.address:(i.mnemonic,i.op_str)for i in self.md.disasm(p.get_data(0x1240,0x30b),0x10001240)}
  self.assertEqual(asm[0x10001271],('mov','eax, dword ptr [esi + 0x3c7c]'))
  self.assertEqual(asm[0x1000128f],('mov','ecx, dword ptr [eax + 0x3ce8]'))
  self.assertEqual(asm[0x1000129d],('dec','ecx'))
  self.assertEqual(asm[0x100014eb],('call','0x10003002'))
  self.assertEqual(asm[0x100014f5],('mov','dword ptr [esp + 4], eax'))
  self.assertEqual(asm[0x100014f9],('call','dword ptr [0x1000436c]'))

 def test_initializer_original_frame_parent_count_and_physics_abi(self):
  p=self.pe;asm={i.address:(i.mnemonic,i.op_str)for i in self.md.disasm(p.get_data(0x1650,0x28e),0x10001650)}
  self.assertEqual(asm[0x10001665],('sub','esp, 0x4d4'))
  self.assertEqual(asm[0x100016b6],('mov','ecx, dword ptr [edi + 0x3ce8]'))
  self.assertEqual(asm[0x100016c3],('inc','ecx'))
  self.assertEqual(asm[0x10001797],('push','0x12c'))
  self.assertEqual(p.get_string_at_rva(0x6620),b'\\Art\\NewDownloads\\Toyz\\Snow_Globe_X1\\Snowflake_X%d.flm')
  for path,ctor,first,fields in [(Path(PETZ4_EXE),0xa2100,0xa247c,[0x3bb4,0x3bb8,0x3bbc,0x3bc0]),(Path(PETZ5_EXE),0xa6700,0xa6a7c,[0x3bb0,0x3bb4,0x3bb8,0x3bbc])]:
   if not path.exists():self.skipTest('Original P4/P5 executable unavailable')
   exe=pefile.PE(str(path),fast_load=True);exe.parse_data_directories(directories=[0]);exports={x.name:x.address for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
   self.assertEqual(exports[b'??0AlpoSprite@@QAE@XZ'],ctor)
   for i,offset in enumerate(fields):self.assertEqual(exe.get_data(first+i*6,6),bytes.fromhex('899e')+offset.to_bytes(4,'little'))

 def test_original_falling_orphan_unconditionally_reads_parent_wind(self):
  p=self.pe;asm={i.address:(i.mnemonic,i.op_str)for i in self.md.disasm(p.get_data(0x14d0,379),0x100014d0)}
  self.assertEqual(asm[0x10001507],('jne','0x10001646')) # only the settled flag skips drift
  self.assertEqual(asm[0x10001621],('mov','eax, dword ptr [esp + 0x10]'))
  self.assertEqual(asm[0x10001625],('mov','ecx, dword ptr [eax + 0x3cf0]'))
  self.assertEqual(asm[0x1000162b],('mov','edx, dword ptr [eax + 0x3cec]'))
  # Parent-reference invalidation calls the no-op release, then clears target.
  invalidation={i.address:(i.mnemonic,i.op_str)for i in self.md.disasm(p.get_data(0x2b90,47),0x10002b90)}
  self.assertEqual(invalidation[0x10002bb3],('call','dword ptr [edx + 0xc]'))
  self.assertEqual(invalidation[0x10002bb6],('mov','dword ptr [esi + 0xc], 0'))
  self.assertEqual(p.get_dword_at_rva(0x47d0+12),0x10001f00)
  self.assertEqual(p.get_data(0x1f00,1),b'\xc3')

 def test_inherited_drop_target_slots_preserve_named_engine_bodies(self):
  p4path=Path(PETZ4_EXE);p5path=Path(PETZ5_EXE)
  if not p4path.exists() or not p5path.exists():self.skipTest('Original P4/P5 executables unavailable')
  p4=pefile.PE(str(p4path));p5=pefile.PE(str(p5path));names={x.ordinal:x.name for x in p4.DIRECTORY_ENTRY_EXPORT.symbols};self.pe.parse_data_directories(directories=[1])
  imports={x.address:x.name or names[x.ordinal] for d in self.pe.DIRECTORY_ENTRY_IMPORT for x in d.imports};exports={x.name:x.address+0x400000 for x in p5.DIRECTORY_ENTRY_EXPORT.symbols}
  for oldslot,newslot,thunk,iat,name,target in [(0x1a8,0x1a4,0x3392,0x10004194,b'?GetDropTest@AlpoSprite@@UBE?AW4EDrop@@ABV1@@Z',0x4a7890),(0x1c0,0x1bc,0x3374,0x10004180,b'?GetIsInside@AlpoSprite@@UBE_NABV1@@Z',0x4a7bb0)]:
   self.assertEqual(self.pe.get_dword_at_rva(0x44f0+oldslot),0x10000000+thunk)
   self.assertEqual(self.pe.get_data(thunk,6),b'\xff\x25'+iat.to_bytes(4,'little'))
   self.assertEqual(imports[iat],name);self.assertEqual(exports[name],target)
   self.assertEqual(p5.get_dword_at_rva(0x1b5510+newslot),target)
