"""Original Marble Vase identity, class tables, scopes and resources."""
from pathlib import Path
import hashlib,json,os,struct,unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from server.petz.assets import PeFile
from tools.petz.assets.source import game_file
ROOT=Path(__file__).resolve().parents[2]

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class MarbleVaseSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=game_file('Resource/Toyz/Marble Vase.toy');cls.p=pefile.PE(data=cls.path.read_bytes());cls.exe=pefile.PE(os.path.join(os.environ['PETZ_GAME_DIR'],'Petz 5.exe'));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def test_identity_and_original_text(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'89cd5c9a53a6bfe2462c25698f14d140135340a1a3e4707eb58a1c0694024876')
  section=next(s for s in self.p.sections if s.Name.startswith(b'.text'))
  self.assertEqual(section.Misc_VirtualSize,6081)
 def test_direct_toy_base_and_all_root_overrides(self):
  imports={i.address:i for d in self.p.DIRECTORY_ENTRY_IMPORT for i in d.imports};exports={e.ordinal:e.address+0x400000 for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(imports[0x1000332c].ordinal,942);self.assertEqual(exports[942],0x4eb7d0)
  self.assertEqual(struct.unpack('<2i',self.p.get_data(0x37ac,8)),(-0x130,0x3c78-0x130))
  overrides={0:0x1220,0x74:0x1b40,0x1a4:0x1390,0x1a8:0x1200,0x1ac:0x1810,0x1cc:0x1630,0x2e4:0x12f0,0x2e8:0x1370}
  for slot in range(0,0x2ec,4):
   address=self.p.get_dword_at_rva(0x34b0+slot)
   if slot in overrides:self.assertEqual(address,0x10000000+overrides[slot]);continue
   body=self.p.get_data(address-0x10000000,6);self.assertEqual(body[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',body[2:])[0]].ordinal],self.exe.get_dword_at_rva(0x1ab954+slot))
  self.assertEqual(self.p.get_dword_at_rva(0x34b0+0x2ec),0x10001210);self.assertEqual(self.p.get_dword_at_rva(0x34b0+0x2f0),0x10001a60)
  for slot,target in {0x14:0x1550,0x28:0x17b0,0x2c:0x17e0}.items():self.assertEqual(self.p.get_dword_at_rva(0x347c+slot),0x10000000+target)
 def test_exact_native_scopes_and_admission_geometry(self):
  asm={i.address:f'{i.mnemonic} {i.op_str}'.strip()for i in self.md.disasm(self.p.get_data(0x1110,0x1d24-0x1110),0x10001110)}
  for a,text in {0x10001125:'sub esp, 8',0x10001390:'sub esp, 0x10',0x10001645:'sub esp, 0x1c',0x10001825:'sub esp, 0x2c',0x10001a60:'sub esp, 0x18',0x10001b55:'sub esp, 0x130',0x100014a9:'cmp eax, 0x1f',0x1000152a:'add eax, 0xa',0x1000152f:'jg 0x10001443'}.items():self.assertEqual(asm[a],text)
  name=b'.?AVVaseBehavior@@\0';self.assertEqual(self.p.get_data(0x55b0,len(name)),name)
 def test_preserves_every_original_resource_and_descriptor(self):
  rows=json.loads((ROOT/'tests/petz/fixtures/marble-vase-candidate/inventory.json').read_text());self.assertEqual(len(rows),1);row=rows[0];pe=PeFile(self.path);self.assertEqual(row['sha256'],hashlib.sha256(pe.data).hexdigest());self.assertEqual(row['size'],len(pe.data))
  self.assertEqual(len(row['resources']),7);self.assertEqual(sum(r['size']for r in row['resources']),41815)
  self.assertEqual([(r['type'],r['name'],r['language'],r['offset'],r['size'])for r in row['resources']],[(r.kind,r.name,r.language,r.offset,r.size)for r in pe.resources])
  for r in row['resources']:self.assertEqual(hashlib.sha256(pe.data[r['offset']:r['offset']+r['size']]).hexdigest(),r['sha256'])
  r=next(r for r in row['resources']if r['type']=='10');self.assertEqual(struct.unpack('<2I',pe.data[r['offset']+68:r['offset']+76]),(10134,3))
 def test_complete_container_bodies_and_typed_unwind_maps(self):
  bodies=[
   (0x1110,0x11fd,'1edfb5e654a81eed4f3ab8a00fbf458f1c3d531f4dba66241f6ea3bb21b3ec47'),
   (0x1250,0x12e4,'070982908be7c21b2b519daa3f5be068564d25dfe7bb185af714b03e39425938'),
   (0x1390,0x154e,'797dffce1c3408296cb976250ab0b2229ee8725a9840d5b0dfa4de379ed5015d'),
   (0x1550,0x162a,'6a378ab8c74f396f07ca7dfce3bfaf8aa212125fcef8cc9b5e4e278071fccd6e'),
   (0x1630,0x17ad,'30ada379288dcf1b69d956dea820368b3fd859b639c6e7ab00da98b3dd083864'),
   (0x1810,0x1a5e,'0f72643fcabf14e14491f73cbfdb165f6216a9e5bcbbaa7caef1cb8d8072a15d'),
   (0x1a60,0x1b40,'73e5885c6a4959bc3a8e90fb08fb7b7951261d0bfc3982e0975b5826667d05df'),
   (0x1b40,0x1d24,'a913639a74fa1a621a547f570defd0d850471bdf0280fb755d2471c7cb2b58d4')]
  for start,end,digest in bodies:
   with self.subTest(body=hex(start)):
    code=self.p.get_data(start,end-start);self.assertEqual(hashlib.sha256(code).hexdigest(),digest)
    last=list(self.md.disasm(code,0x10000000+start))[-1];self.assertEqual(last.mnemonic,'ret');self.assertEqual(last.address+last.size,0x10000000+end)
  for info,unwind,owners in [(0x3a70,0x3a90,[(-1,0x2700)]),(0x3a98,0x3ab8,[(-1,0x2730)]),(0x3ac0,0x3ae0,[(-1,0x2750),(0,0x2758),(0,0x2761)]),(0x3af8,0x3b18,[(-1,0x2780),(0,0x2788)]),(0x3b28,0x3b48,[(-1,0x27a0),(0,0x27ab)])]:
   self.assertEqual(struct.unpack('<8I',self.p.get_data(info,32)),(0x19930520,len(owners),0x10000000+unwind,0,0,0,0,0))
   self.assertEqual(list(struct.iter_unpack('<iI',self.p.get_data(unwind,len(owners)*8))),[(state,0x10000000+cleanup)for state,cleanup in owners])
 def test_contained_flower_uses_original_seed_geometry_and_attachment_slots(self):
  p=pefile.PE(data=game_file('Resource/Toyz/Daisy Seeds.toy').read_bytes())
  imports={i.address:i.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports};exports={e.ordinal:e.address+0x400000 for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for slot,target in [(0x2c,0x4a8040),(0x22c,0x4209a0),(0x218,0x420950),(0x17c,0x420690)]:
   self.assertEqual(self.exe.get_dword_at_rva(0x1b2ae8+slot),target)
   body=p.get_data(p.get_dword_at_rva(0x355c+slot)-0x10000000,6);self.assertEqual(body[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',body[2:])[0]]],target)
 def test_vase_flower_deviation_reuses_the_flower_placement_bodies(self):
  # Port rule: the Flowers toy's Sprite_Bowl_F1 also goes in. Its +2c/+22c/+218/+17c and the hold point +3c
  # are the same exe bodies a Daisy plant uses, so the Vase places it by the original flower rules. The original
  # drop test (1390) refuses it: it is no Sprite_Seed (the module has no such RTTI name) and its adjective 2 is 5, not 31.
  exports={e.ordinal:e.address+0x400000 for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  def bodies(name,root):
   p=pefile.PE(data=game_file(f'Resource/Toyz/{name}.toy').read_bytes());imports={i.address:i.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports};out={}
   for slot in (0x28,0x2c,0x34,0x3c,0x144,0x17c,0x18c,0x218,0x22c):
    body=p.get_data(p.get_dword_at_rva(root+slot)-0x10000000,6);self.assertEqual(body[:2],b'\xff\x25');out[slot]=exports[imports[struct.unpack('<I',body[2:])[0]]]
   return out,p.__data__
  flowers,flower_bytes=bodies('Flowers',0x5980);daisy,_=bodies('Daisy Seeds',0x355c)
  self.assertEqual(flowers,daisy);self.assertEqual(flowers[0x2c],0x4a8040);self.assertEqual(flowers[0x22c],0x4209a0)
  self.assertIn(b'.?AVSprite_Bowl_F1@@',bytes(flower_bytes));self.assertNotIn(b'.?AVSprite_Seed@@',bytes(flower_bytes))
  self.assertNotIn(b'.?AVSprite_Seed@@',game_file('Resource/Toyz/Catnip Plant.toy').read_bytes())
  # No module in the game implements VaseBehavior; only the Vase names it.
  for path in game_file('Resource/Toyz').glob('*.toy'):
   if path.name!='Marble Vase.toy':self.assertNotIn(b'VaseBehavior',path.read_bytes(),path.name)
if __name__=='__main__':unittest.main()
