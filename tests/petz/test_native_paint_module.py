"""Original Paint Can module overrides, paired factories and exact private resources."""
from pathlib import Path
import hashlib,json,os,struct,unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from server.petz.assets import PeFile
from tools.petz.assets.source import game_file
ROOT=Path(__file__).resolve().parents[2]
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class PaintModuleSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=game_file('Resource/Toyz/Paint Can.toy');cls.raw=cls.path.read_bytes();cls.p=pefile.PE(data=cls.raw);cls.exe=pefile.PE(os.path.join(os.environ['PETZ_GAME_DIR'],'Petz 5.exe'));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def test_original_identity_and_complete_module_bodies(self):
  self.assertEqual(hashlib.sha256(self.raw).hexdigest(),'d84efeeca8d2b988fcef88dc8806308d59706f073a0ad241993ecfe0db470030');self.assertEqual(next(s for s in self.p.sections if s.Name.startswith(b'.text')).Misc_VirtualSize,5030)
  for a,b,digest in [(0x1110,0x122b,'c45e03cd086efbb70389760a158d043f1b94a5bbe5e17b9dd9eeedd02a9cd79e'),(0x1250,0x137e,'3f939cac6eb18e29be603c6c438df32c4c0cf018d037b46c864dc10e796efd52'),(0x1380,0x13dd,'70319b2f5f0ab65ec5b04ef9089277912dcc40c33827dd92391d4651a01ec733'),(0x13e0,0x1587,'9a2b53226a3be5e553809247ca9adb4681a739614e58c60c1fedd04294245265'),(0x1590,0x16be,'4cb4c9ac2a656844fdb740c55012914e499fbceb3f5e14bd23e9cda6dc70da1e'),(0x16c0,0x17e5,'8b0bb8e3f6fdb385936178f715873534ba6db0e659d5f2042d3e670416cadeb3'),(0x1840,0x19ca,'a4bd37e8e96b65af21a378c18d9a3df828a035614d1120ef5a6afc854af44dcd')]:
   with self.subTest(body=hex(a)):
    code=self.p.get_data(a,b-a);self.assertEqual(hashlib.sha256(code).hexdigest(),digest);last=list(self.md.disasm(code,0x10000000+a))[-1];self.assertEqual(last.mnemonic,'ret');self.assertEqual(last.address+last.size,0x10000000+b)
 def test_complete_contact_bodies_automatic_layout_and_exact_unwind_owners(self):
  for a,b,digest in [(0x49d7b0,0x49db3a,'1539b54481ff210338b0960eb91c798f408245fb6eaa2e1576c44c2cef2324da'),(0x49eb70,0x49eedc,'262a362976b9dad3c899befd38f5ab7574dc2f7d9d9c169c90d04f106a13f7e2'),(0x49dc10,0x49ddc6,'2dbf0a89d326846a35211d25318b35f6032013309650a42cd4f7f7ee0400a54d')]:
   code=self.exe.get_data(a-0x400000,b-a);self.assertEqual(hashlib.sha256(code).hexdigest(),digest);last=list(self.md.disasm(code,a))[-1];self.assertEqual((last.mnemonic,last.address+last.size),('ret',b))
  self.assertEqual(struct.unpack('<2i',self.exe.get_data(0x1b1190,8)),(-18,-10))
  for info,first in [(0x5dbf28,0x598180),(0x5dc160,0x598360)]:
   data=struct.unpack('<8I',self.exe.get_data(info-0x400000,32));self.assertEqual(data[:2],(0x19930520,4));self.assertEqual(list(struct.iter_unpack('<iI',self.exe.get_data(data[2]-0x400000,32))),[(-1,first),(0,first+8),(0,first+16),(2,first+24)])
   for offset,displacement,target in [(0,-0x38,0x482160),(8,-0x48,0x49db90),(16,-0x1c,0x4acbf0),(24,-0x48,0x4acbf0)]:
    body=list(self.md.disasm(self.exe.get_data(first+offset-0x400000,8),first+offset));self.assertEqual([(i.mnemonic,i.op_str)for i in body],[('lea',f'ecx, [ebp - {hex(-displacement)}]'),('jmp',hex(target))])
  for start,size,expected in [(0x49d7b0,906,0x49d9f5),(0x49eb70,876,0x49edad)]:
   asm={i.address:(i.mnemonic,i.op_str)for i in self.md.disasm(self.exe.get_data(start-0x400000,size),start)};self.assertEqual(asm[expected],('call','0x4580c0'))
 def test_paired_factories_exact_layout_and_distinct_native_bases(self):
  imports={i.address:i for d in self.p.DIRECTORY_ENTRY_IMPORT for i in d.imports};exports={e.ordinal:e.address+0x400000 for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(exports[imports[0x10003404].ordinal],0x49e1f0);self.assertEqual(exports[imports[0x10003400].ordinal],0x49d3b0)
  self.assertEqual(self.p.get_data(0x1867,5),bytes.fromhex('688c3c0000'));self.assertEqual(self.p.get_data(0x18ec,5),bytes.fromhex('687c3c0000'))
  for vb,head in [(0x3bd0,0x3c80),(0x386c,0x3c70)]:self.assertEqual(struct.unpack('<2i',self.p.get_data(vb,8)),(-0x130,head-0x130))
  for root,base,overrides in [(0x356c,0x5b1218,{0:0x1a60,0x2a8:0x1380,0x2e0:0x1110,0x2e4:0x1250}),(0x38cc,0x5b15e8,{0:0x1a30,0x2a8:0x16c0,0x2e0:0x13e0,0x2e4:0x1590})]:
   for slot in range(0,0x2f8,4):
    pointer=self.p.get_dword_at_rva(root+slot)
    if slot in overrides:self.assertEqual(pointer,0x10000000+overrides[slot]);continue
    body=self.p.get_data(pointer-0x10000000,6);self.assertEqual(body[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',body[2:])[0]].ordinal],self.exe.get_dword_at_rva(base-0x400000+slot))
  self.assertEqual(struct.unpack('<5I',self.p.get_data(0x19cc,20)),(0x10001867,0x100018ec,0x1000196e,0x1000196e,0x1000198f))
 def test_both_paint_toys_inherit_exact_pet_held_shift_draw_and_tugging_bodies(self):
  imports={i.address:i for d in self.p.DIRECTORY_ENTRY_IMPORT for i in d.imports};exports={e.ordinal:e.address+0x400000 for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for root in [0x356c,0x38cc]:
   for slot,target in [(0x10,0x4b2670),(0x28,0x420c10),(0x3c,0x4a8180),(0x40,0x4a82b0),(0x44,0x420840),(0x48,0x4207b0),(0x70,0x48d230),(0x74,0x4ac7e0),(0x10c,0x47f510),(0x224,0x4a88b0)]:
    pointer=self.p.get_dword_at_rva(root+slot);thunk=self.p.get_data(pointer-0x10000000,6);self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]].ordinal],target)
 def test_original_brush_caseability_conflicts_with_case_host_catalog_gate(self):
  # The hidden paired Brush is caseable, but Host admission rejects its flags.
  pe=PeFile(self.path);resource=next(r for r in pe.resources if str(r.kind)=='10' and str(r.name)=='1003')
  data=self.raw[resource.offset:resource.offset+resource.size];self.assertEqual(len(data),148);self.assertEqual(struct.unpack_from('<I',data)[0],2)
  rows=[]
  for index in range(2):
   row=data[4+72*index:4+72*(index+1)];rows.append((row[:32].split(b'\0')[0],row[32:64].split(b'\0')[0],*struct.unpack_from('<2I',row,64)))
  self.assertEqual(rows,[(b'Sprite_PCan_X1',b'Paint Can',10034,3),(b'Sprite_PBru_X1',b'Paint Brush',10035,1)])
  ctor={i.address:(i.mnemonic,i.op_str)for i in self.md.disasm(self.exe.get_data(0x9d3b0,0xef),0x49d3b0)}
  self.assertEqual(ctor[0x49d3de],('mov','ebx, 1'));self.assertEqual(ctor[0x49d45a],('mov','byte ptr [esi + 0x365d], bl'))
  self.assertEqual(self.exe.get_dword_at_rva(0x1b1218+0x144),0x4205b0)
  self.assertEqual(self.exe.get_data(0x205b0,7),bytes.fromhex('8a815d360000c3'))
  gate={i.address:(i.mnemonic,i.op_str)for i in self.md.disasm(self.exe.get_data(0xe2560,42),0x4e2560)}
  self.assertEqual(gate[0x4e2569],('mov','al, byte ptr [ebx + 0x39a8]'));self.assertEqual(gate[0x4e2573],('test','al, 2'));self.assertEqual(gate[0x4e2575],('je','0x4e26b1'))
 def test_new_brush_uses_original_same_module_selector_one_and_dynamic_cast(self):
  code=self.p.get_data(0x19e0,42);self.assertEqual(hashlib.sha256(code).hexdigest(),'444e175665afe5cc463bf18a25bdf55454583021e01ea770ffec4c84fc5d3587')
  asm={i.address:(i.mnemonic,i.op_str)for i in self.md.disasm(code,0x100019e0)}
  self.assertEqual(asm[0x100019ee],('push','1'));self.assertEqual(asm[0x100019f5],('push','2'));self.assertEqual(asm[0x100019f7],('call','dword ptr [0x10003410]'));self.assertEqual(asm[0x10001a01],('call','0x10001b9e'))
  self.assertEqual(self.p.get_string_at_rva(0x5360),b'\\Resource\\Toyz\\Paint Can.toy')
 def test_original_paths_and_property_base_continuations(self):
  for at,path in [(0x50d0,r'\Art\Sprites\Toyz\PCan_X1\BEvent_PBru_X1.txt'),(0x5100,r'\Art\Sprites\Toyz\PCan_X1\Sounds_PCan_X1.txt'),(0x5130,r'\Art\Sprites\Toyz\PCan_X1\PBru_X1_Away.spr'),(0x515c,r'\Art\Sprites\Toyz\PCan_X1\PBru_X1.spr'),(0x5184,r'\Art\Sprites\Toyz\PCan_X1\BEvent_PCan_X1.txt')]:self.assertEqual(self.p.get_string_at_rva(at).decode(),path)
  asm={i.address:(i.mnemonic,i.op_str)for i in self.md.disasm(self.p.get_data(0x1250,0x16be-0x1250),0x10001250)}
  for at in [0x10001290,0x100012ad,0x100012ca,0x100012e7,0x10001304,0x10001321,0x1000134c,0x100015d0,0x100015ed,0x1000160a,0x10001627,0x10001644,0x10001661,0x1000168c]:self.assertEqual(asm[at],('mov','ebp, dword ptr [esi]'))
  self.assertEqual(asm[0x10001373],('call','dword ptr [0x10003070]'));self.assertEqual(asm[0x100016b3],('call','dword ptr [0x1000307c]'))
 def test_private_inventory_preserves_all_twenty_original_resources(self):
  rows=json.loads((ROOT/'tests/petz/fixtures/paint-can-candidate/inventory.json').read_text());self.assertEqual(len(rows),1);row=rows[0];self.assertEqual(row['size'],len(self.raw));self.assertEqual(row['sha256'],hashlib.sha256(self.raw).hexdigest());pe=PeFile(self.path)
  self.assertEqual(len(row['resources']),20);self.assertEqual(sum(r['size']for r in row['resources']),153269)
  self.assertEqual([(r['type'],r['name'],r['language'],r['offset'],r['size'])for r in row['resources']],[(r.kind,r.name,r.language,r.offset,r.size)for r in pe.resources])
  for r in row['resources']:self.assertEqual(hashlib.sha256(self.raw[r['offset']:r['offset']+r['size']]).hexdigest(),r['sha256'])
 def test_complete_exe_lifecycle_and_exact_color_option_format(self):
  for address,words in [(0x5b1510,(-4,0x83c)),(0x5b1518,(-0x130,0x3b40)),(0x5b18e4,(-4,0x84c)),(0x5b18ec,(-0x130,0x3b50))]:self.assertEqual(struct.unpack('<2i',self.exe.get_data(address-0x400000,8)),words)
  for a,b,digest in [(0x49d3b0,0x49d49f,'73581dd85f25e0b381831455d526513f72b2bc3fca6769a5d967d17465781de0'),(0x49d4d0,0x49d656,'6388fadaa8dfcbaa22db8b0d1b569089f01f129064170a70f2a4fefdb074e777'),(0x49d660,0x49d6c0,'96317b0d6bff0e352334c83f95139989f4702ec6473f5ffd3890720b0396adf0'),(0x49e1f0,0x49e2f2,'ff4be5eae73d2fcc8feab088235c8a698587db86204f32b5fee87db518bfaefc'),(0x49e3f0,0x49e576,'609650d78b97bbfc51c889ef40d0620c0fb4268fb7bde3f8eaf95d458bced997'),(0x49e580,0x49e5e0,'137ef3ead3281256054b3951f9d43283f4ffb155f2c3479e42ff44cf32474822')]:
   self.assertEqual(hashlib.sha256(self.exe.get_data(a-0x400000,b-a)).hexdigest(),digest)
  for at in [0x5b1198,0x5b11ac]:self.assertEqual(self.exe.get_string_at_rva(at-0x400000),b"%s %d's Paint Color")
  for info,cleanup in [(0x3f88,[0x2360,0x236b]),(0x3fb8,[0x2380,0x238e])]:
   signature,count,unwind,*rest=struct.unpack('<8I',self.p.get_data(info,32));self.assertEqual((signature,count),(0x19930520,2));self.assertEqual(list(struct.iter_unpack('<iI',self.p.get_data(unwind-0x10000000,16))),[(-1,0x10000000+address)for address in cleanup])
 def test_complete_native_color_remap_and_owned_original_backup(self):
  for a,b,digest in [(0x435d40,0x435d91,'ba80afb49011b8bec9f4027a2dda924ef175b4492c55859f15c6a57cf5827989'),(0x43b680,0x43b7ad,'c5e51c888e5f73c67ffa383f7fe28cf635acaa8f2ab4fc3aa1d341092397d12e')]:
   code=self.exe.get_data(a-0x400000,b-a);self.assertEqual(hashlib.sha256(code).hexdigest(),digest);last=list(self.md.disasm(code,a))[-1];self.assertEqual((last.mnemonic,last.op_str,last.address+last.size),('ret','0xc',b))
  code=self.exe.get_data(0x3b680,0x12d);asm={i.address:(i.mnemonic,i.op_str)for i in self.md.disasm(code,0x43b680)}
  self.assertEqual(asm[0x43b680],('sub','esp, 0x18'));self.assertEqual(asm[0x43b6b9],('call','0x463ff0'));self.assertEqual(asm[0x43b6c7],('mov','dword ptr [ebp + 0x24], eax'));self.assertEqual(asm[0x43b6f4],('cmp','dword ptr [edi + 0x14], 1'));self.assertEqual(asm[0x43b72a],('test','al, 0x80'))
 def test_complete_can_container_menu_and_brush_cooldown_color_bodies(self):
  for a,b,digest in [
   (0x49e320,0x49e3ac,'d839e8af882dbd97873e064317a9dc6c64363e3fb11a9f23a3cdacbf37270eaf'),
   (0x49e5e0,0x49e5f2,'276aa1014736736338ee091d4d58a195ea47fdd993135b09a2705792361fd2e3'),
   (0x49e600,0x49e641,'ccdddcab08813b68c86e803b4bb362583638de70db389934c57bbeb17ec82f13'),
   (0x49e650,0x49e697,'41126ab31a60c51a0d4ebb0d8797ec5ac27a79423a99acf20ae0c564a136d7f0'),
   (0x49e6a0,0x49e7e5,'b49e03da061c02396cfaf2c1c08ef9265a17f93ae9918b46e18cc15d37bf1a5a'),
   (0x49e7f0,0x49e81a,'abb43507585ca5d6045fb40dcd6d3b4bb807ecb59f70a68871c29ce81071b916'),
   (0x49e820,0x49e868,'a8f2fb0ccf9d449a52b3406138b27d60a2166a5dbcdb3e48830e9da055b8530c'),
   (0x49e870,0x49e94c,'a3ed7e03fefd43fa75414ccb0a096e229a2ccf0b462dba45a17051b9887a1922'),
   (0x49e950,0x49e9cd,'fe358d4e5969b7c0e8ba3004f9a450c07b639381b8c80e9a053ed305ca798e38'),
   (0x49ea00,0x49eb63,'7668ea1602f3fadbbfa2ff0e5f966977b910484707b0099b8bd67592d7f21c3a'),
   (0x49eee0,0x49ef2b,'334b181b5e3b3dc0137c3284e9f23aa06f6aecc2e2252a844d5dfc5b29ce5ba4'),
   (0x49ef30,0x49ef65,'ab6268f646b3dfb0692e51a216db017747964f13875c54f117bffdb9cf8f1b51'),
   (0x49ef70,0x49efb7,'248b93da27c78981ca46acdf063a3e4afd0fc499d26838152fd10c94a7b11b04'),
   (0x49efc0,0x49f00d,'aaf0a878ba6ade791ecde585c5945b36562d42c7dd332ed28a1527a63dc9637b'),
   (0x49f010,0x49f213,'578b3051a744ee1d6c18e58d01a70098b9cdf8010322510c53a2baa42129fb59'),
   (0x49d6c0,0x49d727,'5a4e349b4a0cf601d14d84f781ff670d8bbd682bfd7c89322e7ee708dd39db70'),
   (0x49d730,0x49d755,'b4ed832e559d5cc57fedc97886896786fd9841a474d4eb0aef3a7c19bde5d352'),
   (0x49d760,0x49d7a8,'8233ab7f09de54338845108d5c0108f264825d578faff8083f9aea7c2a63663e')
  ]:
   code=self.exe.get_data(a-0x400000,b-a);self.assertEqual(hashlib.sha256(code).hexdigest(),digest);last=list(self.md.disasm(code,a))[-1];self.assertEqual(last.mnemonic,'ret');self.assertEqual(last.address+last.size,b)
  self.assertEqual(self.exe.get_dword_at_rva(0x5b15e8-0x400000+0x2f0),0x49ea00);self.assertEqual(self.exe.get_dword_at_rva(0x5b1218-0x400000+0x2ec),0x49d760)
  self.assertEqual(self.exe.get_data(0x9e709,8),bytes.fromhex('c744244800010000'));self.assertEqual(self.exe.get_data(0x9e734,3),bytes.fromhex('83fe0e'))
 def test_can_menu_release_keeps_original_right_button_until_next_press(self):
  # 405b70 sets Shell+554 before TrackPopupMenu. WM_RBUTTONUP 403e2c ignores
  # a release while +550 or +554 is set, so Application+2d stays 1. The next
  # WM_RBUTTONDOWN 403de5 reports the missing release and clears it before 402f30.
  self.assertEqual(self.exe.get_data(0x3e2c,47),bytes.fromhex('e8bf4507008b885005000085c97520e8b04507008a885405000084c975118a462cc6462d0084c07506ff1544755a00'))
  self.assertEqual(self.exe.get_data(0x3de5,25),bytes.fromhex('8a462d84c0741d68d4ad63006800010000e8f55a000083c408'))
  self.assertEqual(self.exe.get_data(0x23add4,35),b'... never got WM_RBUTTONUP message\0')
if __name__=='__main__':unittest.main()
