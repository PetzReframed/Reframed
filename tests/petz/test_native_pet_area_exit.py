import os,struct,unittest
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class PetAreaExitEvidence(unittest.TestCase):
 def test_complete_exit_and_reused_defaults_all32(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();e=audit.exe
  for a,n,h in [(0x57e600,260,'3025a797f50ae1911c42db9ec06697f368a4874a3f070a5e3941c5e2875a7be1'),(0x577720,127,'3eb7ad17b7a51c0f07310442082bab9107374c02814213af2f6ce96468f41ad2'),(0x4b7480,65,'1af2d94fca3c1d09c99868af7af3007c88381011869d578b7318ef7c3872640e'),(0x4b6ee0,676,'8359eef2bae41b2ac1e3f6309988e4ccc34bdeb5b6df32801f9b25c7097d3f7e')]:self.assertEqual(sha256(e.get_data(a-0x400000,n)).hexdigest(),h)
  slots=[(0x918,0x57e600),(0x1b0,0x4098f0),(0x10,0x4cfdb0),(0x1c,0x4b2670),(0x20,0x4b2670),(0x18c,0x4206c0),(0xbc,0x480a60),(0xb4,0x480650),(0x600,0x577720),(0x3ac,0x4b7480),(0x3a0,0x4b6ee0),(0x100,0x420d10),(0x21c,0x420960),(0x260,0x4b2670),(0x358,0x4b5b60)]
  for row,p,_ in audit.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in slots:
    address=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target)
 def test_nonpet_exit_short_slots_and_toy_classification(self):
  root=Path(os.environ['PETZ_GAME_DIR']);e=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:0x400000+x.address for x in e.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,tables,toy in [('Area/Adoption Center.env',[0x5638,0x59a8,0x5e34],False),('Toyz/Milk Bottle.toy',[0x24dc],True),('Toyz/Bone.toy',[0x24cc],True),('Toyz/Yarn Ball.toy',[0x34a0],True),('Toyz/Rubber Star Ball.toy',[0x249c],True)]:
   p=pefile.PE(str(root/'Resource'/name));imports={s.address:exports.get(s.ordinal)for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for table in tables:
    for slot,target in [(0x1b0,0x4098f0),(0x10,0x4b2670),(0x1c,0x4b2670),(0x20,0x4cfdb0 if toy else 0x4b2670),(0x18c,0x4206c0)]:
     address=struct.unpack('<I',p.get_data(table+slot,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(imports[struct.unpack('<I',code[2:])[0]],target)

 def test_goal_clear_holder_and_exact_query_body_equivalence(self):
  from capstone import Cs,CS_ARCH_X86,CS_MODE_32
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));dis=Cs(CS_ARCH_X86,CS_MODE_32)
  for a,n,h in [(0x4aca60,364,'5b7757e8e8267164f5c2689971ad66b77c46095b3b42f8eb4d8a4a987e2a2e4f'),(0x4b5b60,157,'c4c3bd28ed087291be66a14a4a3c8419f09711f61a34ec2561f4886ad33cc2c2'),(0x51bfe0,93,'902cf67de1bb69be0bba60b974bd201e935a6969309c04eebd5b1099d6ecb589'),(0x41b990,359,'be2f8d586f1991ca70b0a9f57665dd3b42fc4fd27d8e3d06e3f847a4ffe58b58')]:self.assertEqual(sha256(e.get_data(a-0x400000,n)).hexdigest(),h)
  def normalized(base):
   rows=[]
   for i in dis.disasm(e.get_data(base-0x400000,359),base):
    operand=i.op_str
    if i.address==base+2:operand='EH handler'
    elif i.mnemonic.startswith('j'):operand=str(int(operand,16)-base)
    rows.append((i.address-base,i.mnemonic,operand))
   return rows
  self.assertEqual(normalized(0x41b990),normalized(0x41b6b0))
  self.assertEqual(e.get_string_at_rva(0x23bfb8),b'.?AVAlpoSprite@@')
  self.assertEqual(e.get_string_at_rva(0x23bf38),b'.?AVHost@@')
  ins={i.address:(i.mnemonic,i.op_str)for i in dis.disasm(e.get_data(0x7e820,1302),0x47e820)}
  self.assertEqual(ins[0x47ea2c],('call','0x4783f0'))
 def test_restricted_cast_finds_a_sprite_in_the_alpo_destructor(self):
  # Pet +358 (4b5b60) casts the target's +3b64 Host to AlpoSprite (Host 63bf30 -> AlpoSprite 63bfb0) and
  # asks the container's +10. ~AlpoSprite (4a6bf0) stores AlpoSprite's own tables before event 11 (4cefd0),
  # whose pet notices reach this test; the COL under Host 5b54dc names AlpoSprite at +3430.
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'),fast_load=True);read=lambda a,n:e.get_data(a-0x400000,n)
  for table in (0x5b7e28,0x5b88c0,0x5b92d8):self.assertEqual(struct.unpack('<I',read(table+0x358,4))[0],0x4b5b60)
  self.assertEqual(read(0x4b5b8d,0x1e).hex(),'8b86643b000085c0744b6a0068b0bf63006830bf63006a0050e861e70d00')
  self.assertEqual(read(0x4b5bd7,9).hex(),'8b108bc8ff521084c0')
  self.assertEqual(read(0x4a6c24,19).hex(),'c70610555b00c74500dc545b00c707cc545b00') # root 5b5510, Host 5b54dc, member 5b54cc
  self.assertEqual(read(0x4a6c95,10).hex(),'5656566a0be831830200')
  col=struct.unpack('<I',read(0x5b54dc-4,4))[0];self.assertEqual(col,0x5ccc20)
  sig,offset,_,td,_=struct.unpack('<5I',read(col,20));self.assertEqual((offset,td),(0x3430,0x63bfb0))
  self.assertEqual(read(td+8,17),b'.?AVAlpoSprite@@\0')
  # ~Host (4c0620), reached from ~AlpoSprite while it removes the Host's children, stores Host's own 5b6930,
  # whose COL names a bare Host at offset 0: the cast then fails for a child pet asking about itself.
  self.assertEqual(read(0x4c0649,6).hex(),'c70730695b00')
  col=struct.unpack('<I',read(0x5b6930-4,4))[0];self.assertEqual(col,0x5cd7d8)
  sig,offset,_,td,_=struct.unpack('<5I',read(col,20));self.assertEqual((offset,td),(0,0x63bf30));self.assertEqual(read(td+8,11),b'.?AVHost@@'+bytes(1))
 def test_held_sprite_drop_continues_into_detach_sprites(self):
  # Pet +918 (57e600) calls +3a0(-1,0x29a); +3a0 is CharacterSprite::DetachSprites (4b6ee0) in Pet/Cat/Dog.
  # When +100 (the held sprite) is nonnull, 4b6f0d reloads it, ends the control link (47f3a0) and, with
  # speed -1, skips the throw and hands the sprite to Oberon::MoveAlpoToHere (4cdec0) on g_Oberon 66a810:
  # the sprite stays in the scene being left. No call made between 4b6f0d and 4b7186 leaves the body.
  from capstone import Cs,CS_ARCH_X86,CS_MODE_32
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'),fast_load=True);read=lambda a,n:e.get_data(a-0x400000,n)
  for table in (0x5b7e28,0x5b88c0,0x5b92d8):self.assertEqual(struct.unpack('<I',read(table+0x3a0,4))[0],0x4b6ee0)
  ins={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(read(0x57e68a,15),0x57e68a)}
  self.assertEqual(ins,{0x57e68a:('push','0x29a'),0x57e68f:('push','-1'),0x57e691:('mov','ecx, esi'),0x57e693:('call','dword ptr [edx + 0x3a0]')})
  ins={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(read(0x4b6ee0,0x2a6),0x4b6ee0)}
  self.assertEqual([ins[a] for a in (0x4b6eff,0x4b6f07,0x4b6f11,0x4b6f1b,0x4b6f7e,0x4b6f83)],[('call','dword ptr [eax + 0x100]'),('je','0x4b7172'),('call','dword ptr [edx + 0x100]'),('call','0x47f3a0'),('cmp','dword ptr [esp + 0x2c], -1'),('je','0x4b6ffa')])
  self.assertEqual([ins[a] for a in (0x4b6ffa,0x4b6ffc,0x4b6ffd,0x4b7002)],[('push','-1'),('push','edi'),('mov','ecx, 0x66a810'),('call','0x4cdec0')])
  direct={op for m,op in ins.values() if m=='call' and op.startswith('0x')}
  self.assertEqual(direct,{'0x47f3a0','0x4032e0','0x4cdec0','0x481e80'})
