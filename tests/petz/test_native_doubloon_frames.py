import os,struct,hashlib,unittest
from pathlib import Path
import pefile
from server.petz.assets import PeFile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original installation required')
class DoubloonFrameEvidence(unittest.TestCase):
 def setUp(self):self.root=Path(os.environ['PETZ_GAME_DIR']);self.exe=pefile.PE(str(self.root/'Petz 5.exe'))
 def test_original_groups_and_all_frame_dimensions(self):
  for name,suffix,counts,digest in [('DoubloonA','C1',[1,26,19,5],'d25004ad0a870c5fd5a7cce11f47b023bd32336f54764362d8062e72ae649b02'),('DoubloonB','C2',[1,25,19,6],'0d51397315af972ab86f41dcd601c4052c69456d93bdbca911de4ae23518129f'),('DoubloonC','C3',[1,26,19,5],'a6d3d3565a055f69101610e0529c8a7aead04a9ae13491c9fcd482c9f20e34da')]:
   b=PeFile(self.root/'Resource'/'Toyz'/(name+'.toy')).get('SPR','SHEL_'+suffix);self.assertEqual(hashlib.sha256(b).hexdigest(),digest);n=struct.unpack_from('<I',b)[0];self.assertEqual(n,4);base=4+n*4;names=[];actual=[]
   for i in range(n):
    at=base+struct.unpack_from('<I',b,4+i*4)[0];length=b[at];names.append(b[at+1:at+1+length].decode());start=at+length+2;count=struct.unpack_from('<I',b,start+4)[0];actual.append(count)
    for j in range(count):
     width,height=struct.unpack_from('<HH',b,start+8+j*24+8);self.assertGreater(width,0);self.assertGreater(height,0)
   self.assertEqual(names,['GrabbedA','DroppedA','DroppedB','DroppedC']);self.assertEqual(actual,counts)
 def test_complete_native_missing_group_and_unheld_removal_paths(self):
  for a,n,digest in [(0x4351a0,300,'155e6475d3e06d1395189adefab225c8f1964ff0b814ef7917cb2222e084ff57'),(0x435da0,786,'df7b88197c518452ec2f0af6f36954707b75fba1ca444c06f145cc2e30823d71'),(0x4ebe10,257,'8cd622dad415844752953a9833f56cee70971827a1881ba74593c441b1e7ad6d'),(0x58bd00,28,'1c3be6035ea542b94032eacc6a1a009dd041d1869a0d2b0e59e3214d8a2bb74b')]:self.assertEqual(hashlib.sha256(self.exe.get_data(a-0x400000,n)).hexdigest(),digest)
  self.assertEqual(self.exe.get_data(0x6453f4-0x400000,9),b'RestingA\0');self.assertEqual(self.exe.get_data(0x4351f3-0x400000,8),bytes.fromhex('5f5e5d5b59c20400'))
 def test_doubloon_tables_use_inherited_removal_resource_initialization_and_refresh(self):
  exports={e.ordinal:0x400000+e.address for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for name in ['DoubloonA','DoubloonB','DoubloonC']:
   p=pefile.PE(str(self.root/'Resource'/'Toyz'/(name+'.toy')));imports={i.address:exports[i.ordinal] for lib in p.DIRECTORY_ENTRY_IMPORT for i in lib.imports if i.ordinal is not None}
   for table,slot,expected in [(0x249c,0x200,0x4ebe10),(0x249c,0x2e0,0x4eb900),(0x249c,0x1f8,0x4a7f70),(0x2468,8,0x58bd00)]:
    target=struct.unpack('<I',p.get_data(table+slot,4))[0];code=p.get_data(target-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(imports[struct.unpack('<I',code[2:])[0]],expected)
 def test_an_entry_made_doubloon_keeps_the_empty_rectangle_it_was_constructed_with(self):
  # The South Seas' InitTempAlpo makes its themed toy with InitToy(1, 0), SetDrawPoint and MoveAlpoToHere. Nothing on
  # that path gives a doubloon a size: the rectangle starts empty, SetDrawPoint moves it, the move asks for "RestingA"
  # (absent from the three doubloon strips alone), an empty queue leaves the rectangle alone, and Draw clips to it.
  from capstone import Cs,CS_ARCH_X86,CS_MODE_32
  md=Cs(CS_ARCH_X86,CS_MODE_32);body=lambda a,n:self.exe.get_data(a-0x400000,n);code=lambda a,n:[(i.address,i.mnemonic,i.op_str) for i in md.disasm(body(a,n),a)]
  # XSprite::XSprite 48cc20 stores the same register into the four rectangle fields; that register is zero.
  ctor=code(0x48cc20,455);stores=[i for i in ctor if i[1]=='mov' and i[2] in [f'dword ptr [esi + {hex(o)}], ebx' for o in (0x140,0x144,0x148,0x14c)]];self.assertEqual([i[0] for i in stores],[0x48cd4c,0x48cd52,0x48cd58,0x48cd5e])
  zero=[i for i in ctor if i[0]<0x48cd4c and i[2].startswith('ebx')];self.assertEqual(zero[-1][1:],('xor','ebx, ebx'))
  # AlpoSprite::SetDrawPoint 4a80a0 adds one offset to both sides (the size stays), then +4c and +208 (ClipToPlaypen).
  for a,n,digest in [(0x4a80a0,213,'9c4f8da668dfd40ef510822d217c3ae15e073081c697525c5edbd61dee8f2fbc'),(0x4ebdb0,92,'ac9db84e7e267e601a9b2b7aadfeb7d8e3a5dc722d0a9046b2c7ee4ad4581f99'),(0x4a7f70,198,'9bd27403d8e1ab2ff9338d29ccfcd1ee8a53c0c294d09cd4f7952379179c681f'),
    (0x4ac7e0,46,'804367b6dcbcb57c9df0bfaea4aea5a5eb6dadeb0ca1ce2f6e04eb1e513f83ad'),(0x4cdec0,52,'a201d6e5d273306c982ac5262ec4e591b907e1e72324c80a87e44e30450adcfd'),(0x4c21c0,258,'615fe9c5062eb53d6122ebe846ebd6a0f770cb3c40b4566d76d1ec3c69e29df6'),
    (0x435540,1133,'6d1d76792c3c70741e16cf49127407bf3973dc1bb726abb793e52eead7132e91')]:self.assertEqual(hashlib.sha256(body(a,n)).hexdigest(),digest,hex(a))
  self.assertEqual([i[2] for i in code(0x4a80a0,213) if i[1]=='call'],['dword ptr [eax + 0x4c]','dword ptr [edx + 0x208]'])
  self.assertEqual(body(0x4ad580,3),bytes.fromhex('c20400'));self.assertEqual(body(0x4098f0,1),b'\xc3') # FixRects(bool) and InitToyHostStuff: empty
  # Petz5Filmstrip::Update 435da0 with nothing queued: +118 set, false, the rectangle not written.
  self.assertEqual([i[1:] for i in code(0x435da0,786) if i[1] in('cmp','jl','jge','jle','jg')][:2],[('cmp','edx, eax'),('jle','0x43609e')])
  self.assertEqual([i[1:] for i in code(0x43609e,20)],[('mov','byte ptr [ebx + 0x118], 1'),('pop','edi'),('xor','al, al'),('pop','ebx'),('add','esp, 0x158'),('ret','4')])
  # DrawFilmstripImage 435540: the destination is the sprite's rectangle, narrowed to the frame when the frame is
  # smaller; an empty rectangle stays empty.
  self.assertEqual([i[1:] for i in code(0x4355f1,0x2d)][:6],[('mov','esi, ebp'),('sub','esi, edi'),('cmp','ebx, esi'),('jge','0x435600'),('lea','ebp, [edi + ebx]'),('mov','dword ptr [esp + 0x18], ebp')])
  exports={e.ordinal:(0x400000+e.address,(e.name or b'').decode()) for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  def groups(name):
   p=pefile.PE(str(self.root/'Resource'/'Toyz'/(name+'.toy')));found=[]
   for kind in p.DIRECTORY_ENTRY_RESOURCE.entries:
    if str(kind.name)!='SPR':continue
    for entry in kind.directory.entries:
     if str(entry.name).endswith('_AWAY'):continue
     d=entry.directory.entries[0].data.struct;b=p.get_data(d.OffsetToData,d.Size);n=struct.unpack_from('<I',b)[0]
     for i in range(n):at=4+n*4+struct.unpack_from('<I',b,4+i*4)[0];found.append(b[at+1:at+1+b[at]].decode())
   return p,found
  for name in ['DoubloonA','DoubloonB','DoubloonC']:
   p,names=groups(name);self.assertNotIn('RestingA',names)
   imports={i.address:exports[i.ordinal] for lib in p.DIRECTORY_ENTRY_IMPORT for i in lib.imports if i.ordinal is not None}
   for slot,expected in [(0x38,0x4a80a0),(0x1ac,0x4ad580),(0x1fc,0x4ebdb0),(0x2e8,0x4098f0)]:
    target=struct.unpack('<I',p.get_data(0x249c+slot,4))[0];stub=p.get_data(target-0x10000000,6);self.assertEqual(stub[:2],b'\xff\x25');self.assertEqual(imports[struct.unpack('<I',stub[2:])[0]][0],expected)
   self.assertFalse([n for a,n in imports.values() if 'PushGroup' in n],'the module queues no group of its own')
  # Every other toy of the South Seas' tables that was looked at, and the other Sprite_Shel toys, rest on "RestingA".
  for name in ['Coconut','Pirate Skull','Purple Feather','Parrot Plush','Green Shell','Ruby','Diamond','Emerald','Sapphire','ScarabA','ScarabB']:self.assertIn('RestingA',groups(name)[1],name)
 def test_a_held_doubloon_plays_a_dropped_group_after_its_holders_set_used(self):
  # Why the port keeps a held doubloon on "GrabbedA" (petz/world/bugs/original/held-doubloon-drawn-lying-flat.md): a holder calls the toy's SetUsed after taking it
  # (State 32's catch, 4f729e..4f72ad; the South Seas gift likewise). SetUsed 4a88f0 finds no "UsedA" comment in the
  # doubloon strips and calls SetGrabbing(0, user) (+220): no holder, the user pending. RunClicks then takes it for a
  # drop (+1d4 420740: no holder, one remembered) and calls +19c(0, 0) while the toy's Host is type 3 (a pet's).
  from capstone import Cs,CS_ARCH_X86,CS_MODE_32
  md=Cs(CS_ARCH_X86,CS_MODE_32);code=lambda a,n:[(i.mnemonic,i.op_str) for i in md.disasm(self.exe.get_data(a-0x400000,n),a)]
  self.assertEqual(self.exe.get_data(0x64510c-0x400000,6),b'UsedA\0')
  self.assertEqual(code(0x4a88fd,0xf),[('push','0x64510c'),('call','0x435010'),('test','ax, ax'),('jl','0x4a8956')])
  self.assertEqual(code(0x4a8956,0x11),[('mov','eax, dword ptr [esp + 8]'),('mov','edx, dword ptr [esi]'),('push','eax'),('push','0'),('mov','ecx, esi'),('call','dword ptr [edx + 0x220]')])
  self.assertEqual(code(0x420740,0x20),[('push','esi'),('mov','esi, ecx'),('mov','eax, dword ptr [esi]'),('call','dword ptr [eax + 0x21c]'),('test','eax, eax'),('jne','0x420760'),
   ('mov','eax, dword ptr [esi + 0x3c48]'),('test','eax, eax'),('je','0x420760'),('mov','eax, 1'),('pop','esi'),('ret','')])
  self.assertEqual(code(0x4a74a6,0x2d),[('mov','edx, dword ptr [esi]'),('mov','ecx, esi'),('call','dword ptr [edx + 0x1d4]'),('test','al, al'),('je','0x4a74d3'),
   ('mov','eax, dword ptr [esi + 0x3b64]'),('cmp','eax, ebp'),('je','0x4a74d3'),('cmp','dword ptr [eax + 0x10c], 3'),('jne','0x4a74d3'),('mov','eax, dword ptr [esi]'),
   ('push','ebp'),('push','ebp'),('mov','ecx, esi'),('call','dword ptr [eax + 0x19c]')])
  self.assertEqual(code(0x4f729e,0x15),[('call','dword ptr [edi + 0x394]'),('mov','ecx, dword ptr [esi + 0x4b1c]'),('push','esi'),('mov','edx, dword ptr [ecx]'),('call','dword ptr [edx + 0x274]')])
  for name in ['DoubloonA','DoubloonB','DoubloonC']:  # no "UsedA" either
   p=pefile.PE(str(self.root/'Resource'/'Toyz'/(name+'.toy')))
   for kind in p.DIRECTORY_ENTRY_RESOURCE.entries:
    if str(kind.name)!='SPR':continue
    for entry in kind.directory.entries:
     d=entry.directory.entries[0].data.struct;self.assertNotIn(b'UsedA',p.get_data(d.OffsetToData,d.Size),name)
 def test_a_pet_walking_into_an_entry_doubloon_uses_it(self):
  # petz/world/bugs/original/entry-doubloons-and-gifted-jewels-are-invisible.md: a walking pet bumps the room's toys under it (StatePerformLocomote
  # 52707a, +54c = PetSprite::BumpAnyToys 528c30). A toy lighter than 100 (adjective 8) whose Host casts to an Area is
  # pushed and, behind percentChance(80), gets SetUsed(pet): for a doubloon a pending drop (above), so a dropped group.
  from capstone import Cs,CS_ARCH_X86,CS_MODE_32
  md=Cs(CS_ARCH_X86,CS_MODE_32);code=lambda a,n:[(i.mnemonic,i.op_str) for i in md.disasm(self.exe.get_data(a-0x400000,n),a)]
  self.assertEqual(struct.unpack('<I',self.exe.get_data(0x5b7e28+0x54c-0x400000,4))[0],0x528c30)
  self.assertEqual(code(0x52707a,10),[('mov','eax, dword ptr [esi]'),('mov','ecx, esi'),('call','dword ptr [eax + 0x54c]')])
  self.assertEqual(code(0x528dc7,0x17),[('push','8'),('mov','ecx, dword ptr [edi + eax + 0xc]'),('mov','edx, dword ptr [ecx]'),('call','dword ptr [edx + 0x18c]'),('cmp','eax, 0x64'),('jge','0x528efb')])
  self.assertEqual(code(0x528df4,0x1d),[('push','ebp'),('push','0x643c98'),('push','0x63bf30'),('push','ebp'),('push','eax'),('call','0x59430c'),('add','esp, 0x14'),('cmp','eax, ebp'),('je','0x528efb')])
  self.assertEqual(code(0x528eda,0x21),[('mov','eax, dword ptr [esi]'),('push','0x50'),('mov','ecx, esi'),('call','dword ptr [eax + 0x2b8]'),('test','al, al'),('je','0x528efb'),
   ('mov','ecx, dword ptr [esp + 0x1c]'),('push','esi'),('mov','ecx, dword ptr [edi + ecx + 0xc]'),('mov','edx, dword ptr [ecx]'),('call','dword ptr [edx + 0x274]')])
  self.assertEqual(struct.unpack('<I',self.exe.get_data(0x5b7e28+0x2b8-0x400000,4))[0],0x420b90)  # the pet's percentChance
