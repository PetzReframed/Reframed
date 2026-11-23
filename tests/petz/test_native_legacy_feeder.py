"""Original P4 Feeder bodies and explicit compatible Bowl-layout evidence."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from tools.petz.assets.source import game_file
PETZ4_EXE=os.path.join(os.environ.get('PETZ4_GAME_DIR',''),'Petz 4.exe')
BODIES=[(4320, 299, 'bc743af8507c59682b91a1556d84f13fb7c394debf8b32e9f5e1a575ecf3dce1'), (4624, 19, 'dc64435ccbf5edf471f925f674dc6dfe3cd63274e511b540a64b7c0b3a65a435'), (4656, 7, 'aa98d1bd30ecb7af2cf1f85ee2365568d37422b36140c18e29b8c5cf6a77ee42'), (4672, 62, '0d57334e923aa4bc1754664b609248bb56f1dec297cebd6f22741412265ce1aa'), (4736, 6, '7014eb9e06dadd63d0b87144bce8629f02ed2856e23551faca425005c46accbe'), (4752, 7, 'db8a49d78008f3e450b4f94fe9d74f45740773a7ac97eafff8e91c05a0e4b01f'), (4768, 13, 'c7a35e9e66802792c3c0f37e0fef4f9570ba9331e1c73807f878e0503265c2c1'), (4784, 43, '6118009bcf42d878a1f7502c98a7530c4c13f12c57941a4e6d4523e6ead33a31'), (4832, 148, 'a274a570818a5c193422033cd6ffa3662a2770a7d797bcf89ed145996cfc6062'), (4992, 351, 'f1a10d32d8477943041e3fe4093e4fa694f421108b3980a5ecf459390fff9941'), (5344, 29, '038eb45ed575319a5ccfc0c3dd7869d37fba4eeadd016a88fc2c52c6a625dc65'), (5376, 23, '6de9d8aabaec5908e6ff2c3ef1c3d13d5f17a321bf5e197c5764f01ec0ef9a52'), (5408, 32, '8f2d96018ea5e709c1bf614c72c677981993c6cc28e5b673fbfc4bb8e92fd772'), (5440, 173, 'c379ea6c9751a0d490e5ecc905da18a6da96f86cd8efca1b81120f83ac17b4b3'), (5616, 68, '61d6f41916216ecce08b3c7ceb96e384d1bc60b05d57764430b46a971401f849'), (5696, 194, 'a26f21fbc582705fcd0542100794b1b550d8bbb4a0d7475083e802ed41eb7e12'), (5904, 219, '64794adcfba98ea4c477bc56f5278943e8258b2d3c66d42323cc23268ab1a9bd'), (6128, 90, '35ccc4629669025e2360e336b538d1b050b11e350073b8a0d53066ce28c43ade'), (6224, 148, '60816caa44ca8bb6aa29c9563f1e710d7d4f1ae10828ca50ddeaeb29024f1d4d'), (6384, 37, 'e01a8cf21cb51485e4712c2c214b2579330c58461bed7239d0d1304fb05eadac'), (6432, 219, '6dcffe9696d2ed748c7e07d8d061596d6f493e9e9e11c3ee21984c0401079171'), (6656, 294, 'c5322230144ace11412e554a7a2f14977012c7324eb6ff7ca3ee395bb5ddf55f'), (6960, 124, 'c9b02ec16d8bfc3943cececdb8e38419d6aa7a5e0619b732119af5de2afcfd15'), (7088, 44, '33b034d8d643ccb85d8a166ad3e851940df1c577ecbaabbeaffedf49ec6da3d0'), (7136, 158, '6bf2125c3f1a19f4451dca032c1564f65fd73c8484ca6fb37576376540b8fd33')]
class LegacyFeederSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=game_file('Resource/Toyz/Feeder.toy');cls.pe=pefile.PE(data=cls.path.read_bytes());cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def test_exact_original_and_complete_source_bodies(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'8125389f06340a0533c4b4072f9c525ba3d98492e45f0ee0069b963df521e40f')
  for r,n,h in BODIES:
   with self.subTest(rva=hex(r)):
    code=self.pe.get_data(r,n);self.assertEqual(hashlib.sha256(code).hexdigest(),h);last=list(self.md.disasm(code,0x10000000+r))[-1];self.assertEqual(last.mnemonic,'ret');self.assertEqual(last.address+last.size,0x10000000+r+n)
 def test_canonical_tables_and_original_layout(self):
  p=self.pe
  for off,target in [(0,0x12b0),(0x74,0x1920),(0x19c,0x1500),(0x1a0,0x1520),(0x200,0x1850),(0x204,0x18f0),(0x208,0x1210),(0x254,0x1230),(0x258,0x1710),(0x25c,0x17f0),(0x260,0x1280),(0x278,0x15f0),(0x2ac,0x1b30),(0x2e8,0x1a00),(0x2f0,0x1240),(0x2f4,0x1640),(0x2f8,0x1290),(0x2fc,0x12a0)]:self.assertEqual(p.get_dword_at_rva(0x3430+off),0x10000000+target)
  self.assertEqual(p.get_dword_at_rva(0x33fc+4),0x10001380);self.assertEqual(p.get_dword_at_rva(0x33fc+8),0x100014e0)
  asm={i.address:i.op_str for i in self.md.disasm(p.get_data(0x10e0,0x12b),0x100010e0)}
  self.assertEqual(asm[0x10001128],'eax, [esi + 0x3c90]');self.assertEqual(asm[0x100011d8],'dword ptr [esi + 0x3c88], 0x14')
  self.assertEqual(p.get_data(0x1bfe,5),b'\x68\x9c\x3c\x00\x00')
 def test_named_p4_bowl_base_preserves_its_extra_constructor_draw(self):
  path=Path(PETZ4_EXE)
  if not path.exists():self.skipTest('Original Petz4 executable is not installed')
  p=pefile.PE(str(path));symbols={x.ordinal:x for x in p.DIRECTORY_ENTRY_EXPORT.symbols};imports={i.address:i for d in self.pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  e=symbols[imports[0x10003318].ordinal];self.assertEqual(e.name,b'??0Sprite_Bowl@@QAE@XZ');self.assertEqual(e.address,0x90590)
  code=p.get_data(e.address,0x120);asm={i.address:(i.mnemonic,i.op_str)for i in self.md.disasm(code,0x490590)}
  self.assertEqual(asm[0x49066e],('call','dword ptr [0x58b400]'));self.assertEqual(asm[0x490678],('mov','ecx, 0x70'));self.assertEqual(asm[0x490695],('add','edx, 0x380'));self.assertEqual(asm[0x49067d],('mov','dword ptr [esi + 0x3c88], 3'))
  self.assertEqual(self.pe.get_data(0x11c9,6),b'\xff\x15\x08\x30\x00\x10')
 def test_original_constructor_and_destructor_unwind_owners(self):
  p=self.pe
  for info,unwind,cleanup in [(0x39a0,0x39c0,0x2340),(0x39c8,0x39e8,0x2370)]:
   self.assertEqual(struct.unpack('<8I',p.get_data(info,32)),(0x19930520,1,0x10000000+unwind,0,0,0,0,0))
   self.assertEqual(struct.unpack('<iI',p.get_data(unwind,8)),(-1,0x10000000+cleanup))
  self.assertEqual(p.get_data(0x2340,30).hex(),'8b45ec83e00185c00f840f0000008b4df081c1903c0000ff2514330010c3')
  self.assertEqual(p.get_data(0x2370,9).hex(),'8b4df0ff2528330010')
 def test_actual_full_empty_art_and_intentional_missing_overlay(self):
  from server.petz.import_assets import load_project_assets
  from server.petz.legacy_filmstrip import legacy_filmstrip_sprite
  from server.petz.ui_assets import decode_ui_sprite
  a=load_project_assets();p=a.pe(a.resource_root/'Toyz/Feeder.toy');g=decode_ui_sprite(legacy_filmstrip_sprite(p.get('FLH','FEEDER_X1'),p.get('FLM','FEEDER_X1')))
  self.assertEqual({k:len(v)for k,v in g.items()},{'DroppedEmpty':17,'DroppedFull':17,'GrabbedEmpty':1,'GrabbedFull':1,'RestingEmpty':1,'RestingFull':1,'NudgeEF':26,'NudgeEE':19})
  self.assertEqual(self.pe.get_string_at_rva(0x463c),b'FrontA');self.assertEqual(self.pe.get_string_at_rva(0x4630),b'RestingA');self.assertNotIn('FrontA',g);self.assertNotIn('RestingA',g)
  asm={i.address:(i.mnemonic,i.op_str)for i in self.md.disasm(self.pe.get_data(0x1920,0xdb),0x10001920)};self.assertEqual(asm[0x10001973],('cmp','di, -1'));self.assertEqual(asm[0x10001977],('je','0x100019f2'))
