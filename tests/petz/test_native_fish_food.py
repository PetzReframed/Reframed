"""Complete original Fish Food behavior, ownership and paired interface evidence."""
import hashlib,os,struct,unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from tools.petz.assets.source import game_file
BODIES={4368: (241, '10fc886bf2ff6dfa9055585594b4ce2b7d2deccc61c664201aed52574be2f47f'), 4624: (43, '27ff495115e5c52f14d4aeaea1bbb506e2255dea28a5f165edfd1227a4fc0686'), 4672: (148, 'b6fe83496fe2179df8bf62b4fca008be1dca361cba3249ddd235f8891e085b5f'), 4832: (228, '61250ef6145753b786f8af5de395719948c343f90ec45547489ac69a8eea0b92'), 5072: (93, '27b6ef09bd0d1e8d54fb646057b10fc9b877b4578d42a2aace336c293c812103'), 5168: (416, '91c732e7958aa358c39a1ca8971a9865fc9fbe46a679f62291298d261627340d'), 5584: (97, '1eb62dd147f4c712a4814a87d5cfb88641f620bec4c0d8bf07f5cfce40ceab43'), 5696: (334, '339591db43dcba74ddfc39afd9903ef4ad0a33da16ec70458ccec3b31213ed03'), 6080: (158, '27f2a80bbc049af47fc3bc63403e79f65e0f352869b78277b645323e550e9c75'), 6432: (361, 'a42e53002d2d87590c80b1be069a30d766532b004bb9394f7ee7f790f511a714'), 6800: (31, '67c2cdeff3893349de3fbf6a103a6a5f686cca9739e503330daa861e16f069e7'), 6832: (88, '59c560522787d8a3f55905401277b8f54a67e5680dd5dc0250810ac4368bb293'), 6928: (17, '4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c'), 6960: (40, 'e05fe99679e52adbed26a486997a389c82cff1ee10e45e5147f66cd78bd8cf72'), 7008: (55, 'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0')}
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class FishFoodSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=game_file('Resource/Toyz/Fish Food.toy');cls.p=pefile.PE(data=cls.path.read_bytes());cls.bowl=pefile.PE(data=game_file('Resource/Toyz/Goldfish Bowl.toy').read_bytes());cls.exe=pefile.PE(os.path.join(os.environ['PETZ_GAME_DIR'],'Petz 5.exe'));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def test_complete_source_identity_bodies_and_boundaries(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'bd2d5166de2f48f9a14548c839ae5fcd142378f2aff70700a5de52a1c0b0c29d')
  for r,(n,sha) in BODIES.items():
   with self.subTest(rva=hex(r)):
    code=self.p.get_data(r,n);self.assertEqual(hashlib.sha256(code).hexdigest(),sha);instructions=list(self.md.disasm(code,r));self.assertEqual(instructions[-1].mnemonic,'ret');self.assertEqual(instructions[-1].address+instructions[-1].size,r+n)
 def test_exact_layout_custom_slots_and_direct_toy_base(self):
  imports={x.address:x for d in self.p.DIRECTORY_ENTRY_IMPORT for x in d.imports};exports={x.ordinal:x for x in self.exe.DIRECTORY_ENTRY_EXPORT.symbols};entry=exports[imports[0x10003348].ordinal];self.assertEqual(entry.name,b'??0ToySprite@@QAE@XZ');self.assertEqual(entry.address+0x400000,0x4eb7d0)
  self.assertEqual(struct.unpack('<2i',self.p.get_data(0x37a4,8)),(-0x130,0x3c70-0x130))
  for slot,target in {0:0x1210,0x19c:0x15d0,0x2a8:0x13d0,0x2e4:0x12e0}.items():self.assertEqual(self.p.get_dword_at_rva(0x34b0+slot),0x10000000+target)
  self.assertEqual(self.p.get_dword_at_rva(0x347c+8),0x10001640)
  self.assertIn(bytes.fromhex('687c3c0000'),self.p.get_data(0x17c0,0xc0))
 def test_complete_exception_state_maps_and_typed_only_vector_clear(self):
  maps={0x39e8:(0x3a08,[(-1,0x2310)]),0x3a10:(0x3a30,[(-1,0x2340)]),0x3a38:(0x3a58,[(-1,0x2360),(0,0x2368),(0,0x2371)]),0x3a70:(0x3a90,[(-1,0x2390)])}
  for info,(table,rows)in maps.items():
   self.assertEqual(struct.unpack('<3I',self.p.get_data(info,12)),(0x19930520,len(rows),0x10000000+table))
   self.assertEqual([struct.unpack('<iI',self.p.get_data(table+8*i,8))for i in range(len(rows))],[(state,0x10000000+target)for state,target in rows])
  helpers={0x1900:'568bf18b0685c0741050ff155433001083c404c706000000005ec3',0x2310:'8b45ec83e00185c00f840f0000008b4df081c1703c0000ff2544330010c3',0x2340:'8b4df0ff2558330010',0x2360:'8d4dd8e998f5ffff',0x2368:'8d4dc8ff2570330010',0x2371:'8d4dc8ff2574330010',0x2390:'8d4de8e968f5ffff'}
  for address,hexbytes in helpers.items():
   expected=bytes.fromhex(hexbytes);self.assertEqual(self.p.get_data(address,len(expected)),expected)
  # Both outer query and inner snapshot unwind use1900: free before NULL.
  # Normal inline retirement in the complete bodies above retains the token.
 def test_actual_feeding_literals_and_original_sprite_groups(self):
  from server.petz.assets import PeFile
  for rva,value in {0x5198:b'RestingA\0',0x51a4:b'DroppedA\0',0x51b0:b'FeedStop\0',0x51bc:b'GrabbedA\0',0x51c8:b'FeedStart\0',0x51d4:b'Feed\0'}.items():self.assertEqual(self.p.get_data(rva,len(value)),value)
  for rva,target in {0x15fa:0x51b0,0x1618:0x51a4,0x1625:0x5198,0x16d1:0x51d4,0x1710:0x51c8,0x1734:0x51b0,0x1741:0x51bc}.items():self.assertEqual(self.p.get_data(rva,5),b'\x68'+struct.pack('<I',0x10000000+target))
  sprite=PeFile(self.path).get('SPR','FOOD_F1');count=struct.unpack_from('<I',sprite)[0];base=4+count*4;groups=[]
  for i in range(count):
   at=base+struct.unpack_from('<I',sprite,4+i*4)[0];n=sprite[at];groups.append((sprite[at+1:at+1+n].decode(),struct.unpack_from('<I',sprite,at+n+6)[0]))
  self.assertEqual(groups,[('GrabbedA',1),('DroppedA',10),('RestingA',1),('FeedStart',16),('Feed',15),('FeedStop',10)])
 def test_pair_inherited_geometry_membership_sound_and_host_notifications(self):
  exports={x.ordinal:x for x in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for p,root,host in [(self.p,0x34b0,0x347c),(self.bowl,0x49a0,0x496c),(self.bowl,0x4610,0x45dc)]:
   imports={x.address:x for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports}
   def resolved(table,slot):
    target=p.get_dword_at_rva(table+slot);code=p.get_data(target-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');entry=imports[struct.unpack('<I',code[2:])[0]];return 0x400000+exports[entry.ordinal].address
   for slot,address in {0x3c:0x4a8180,0x40:0x4a82b0,0x44:0x420840,0x48:0x4207b0,0x190:0x4206d0,0x1fc:0x4ebdb0,0x200:0x4ebe10,0x2a4:0x4a8c90}.items():
    with self.subTest(root=hex(root),slot=hex(slot)):self.assertEqual(resolved(root,slot),address)
   for slot in [0x28,0x2c]:self.assertEqual(resolved(host,slot),0x4a7e00)
 def test_interface_calls_borrowed_target_and_source_byte_write(self):
  # SetFoodNearby has a non-owning interface pointer and reads the current fish.
  self.assertEqual(self.bowl.get_dword_at_rva(0x4954),0x10002b80)
  self.assertEqual(self.bowl.get_data(0x2b80,20),bytes.fromhex('8b411485c0740a8a4c240488889c3d0000c20400'))
  asm={i.address:f'{i.mnemonic} {i.op_str}'.strip() for i in self.md.disasm(self.p.get_data(0x1640,334),0x1640)}
  self.assertEqual(asm[0x1649],'mov ebp, dword ptr [esi + 0x83c]');self.assertEqual(asm[0x164f],'call dword ptr [0x10003390]')
  self.assertEqual(asm[0x174f],'cmp ebp, dword ptr [esi + 0x83c]');self.assertEqual(asm[0x1762],'call dword ptr [eax]');self.assertEqual(asm[0x1772],'call dword ptr [edx]')
  self.assertEqual(asm[0x16dc],'mov ebx, dword ptr [edi]');self.assertEqual(asm[0x16e6],'call dword ptr [0x10003014]')
if __name__=='__main__':unittest.main()
