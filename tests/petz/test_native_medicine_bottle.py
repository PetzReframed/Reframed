"""Complete original Medicine Bottle actor/factory, dosing and ownership evidence."""
from pathlib import Path
import hashlib,json,os,struct,unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from server.petz.assets import PeFile
from tools.petz.assets.source import game_file
ROOT=Path(__file__).resolve().parents[2]
BODIES={4368: (237, '75937f8c9ec52945833c7210f9db8ae8141c26177aa59c77fed93f3ef2cd04ca'), 4608: (43, '0b076b9896f15ce2648c4a2cca9908d25551a1b918e1ba6408eba23d33f05ae6'), 4656: (148, 'effc975dee75b4638dc072728268893d7cd2a4232c0b218a2578d945487f01da'), 4816: (214, '19e006977a09ca894c73516ff2b62eeb183924c96c773f2fb00fb2e874d50ce0'), 5040: (456, '34bd78eff982d37bca0e1f52c6ad6c89c695b86411d6581e70b56fa27c4fe27f'), 5504: (78, '1306958ae3f482d07169f9c3f9ec08754219a1d8b84db9e29681f73529ec0d39'), 5584: (425, '1c6c24675bad1dc5da5baba1043681b677239e0381f70516304efecc012e2277'), 6064: (158, '76e2efdcc376c68fa83d2f41c69b98f76268dc1ca972addac24e5b0196e7aaa3'), 6288: (33, '255f3f3420c20cb0c6f16a1688efb00924f77fa818b1daab83caf582332bb4a4'), 6384: (27, '8a27b4f9d5a2e923acdd934a77aa179311ab4fb979eb4b58c3de0750e901dfa2'), 6416: (361, 'ddb23b1fde7ba91a9008abc6fae687980c000ea754690b5bad09d8a2f4db5203'), 6784: (31, '196b2f8d36db4dac5e1b27c6ccb12a3961cfc51c3fec01aaf460dd164f26bde7'), 6816: (91, '5bf01e87c342bf95d648ea2dcc4cb92a70aaae0326a77f281f0519b8ca3fb26f'), 6912: (17, '4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c'), 6944: (40, 'e05fe99679e52adbed26a486997a389c82cff1ee10e45e5147f66cd78bd8cf72'), 6992: (55, 'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0')}
EH={14824: ([429065504, 1, 268450312], [[-1, 268444416]]), 14864: ([429065504, 1, 268450352], [[-1, 268444464]]), 14904: ([429065504, 3, 268450392], [[-1, 268444496], [0, 268444504], [0, 268444513]]), 14960: ([429065504, 1, 268450448], [[-1, 268444544]])}

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class MedicineBottleSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=game_file('Resource/Toyz/Medicine Bottle.toy');cls.p=pefile.PE(data=cls.path.read_bytes());cls.exe=pefile.PE(os.path.join(os.environ['PETZ_GAME_DIR'],'Petz 5.exe'));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def test_exact_identity_complete_bodies_and_eh(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'1e2c450aa14095b2990e1664b478712d04c6a1c77cf858d7dc7706fa1b6a81c7')
  for a,(n,sha)in BODIES.items():
   with self.subTest(body=hex(a)):self.assertEqual(hashlib.sha256(self.p.get_data(a,n)).hexdigest(),sha)
  for a,(info,rows)in EH.items():
   self.assertEqual(list(struct.unpack('<3I',self.p.get_data(a,12))),info)
   self.assertEqual([list(struct.unpack('<iI',self.p.get_data(info[2]-0x10000000+i*8,8)))for i in range(info[1])],rows)
 def test_direct_toy_constructor_table_factory_and_original_class(self):
  imports={x.address:x for d in self.p.DIRECTORY_ENTRY_IMPORT for x in d.imports};ctor=imports[0x1000334c];self.assertEqual(ctor.ordinal,942)
  symbol=next(x for x in self.exe.DIRECTORY_ENTRY_EXPORT.symbols if x.ordinal==ctor.ordinal);self.assertEqual(symbol.name,b'??0ToySprite@@QAE@XZ');self.assertEqual(symbol.address+0x400000,0x4eb7d0)
  self.assertEqual(self.p.get_data(0x17ce,5),bytes.fromhex('687c3c0000'));self.assertEqual(self.p.get_data(0x5054,len(b'Sprite_Botl_M1\0')),b'Sprite_Botl_M1\0')
  self.assertEqual(struct.unpack('<2i',self.p.get_data(0x37a4,8)),(-0x130,0x3c70-0x130))
  for slot,target in {0:0x1200,0x19c:0x1580,0x2e4:0x12d0}.items():self.assertEqual(self.p.get_dword_at_rva(0x34b0+slot),0x10000000+target)
  self.assertEqual(self.p.get_dword_at_rva(0x347c+8),0x100015d0)
 def test_all_inherited_root_slots_resolve_exact_toy_sprite_functions(self):
  imports={x.address:x for d in self.p.DIRECTORY_ENTRY_IMPORT for x in d.imports};exports={x.ordinal:x.address+0x400000 for x in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for slot in range(4,0x2ec,4):
   if slot in [0x19c,0x2e4]:continue
   with self.subTest(slot=hex(slot)):
    target=self.p.get_dword_at_rva(0x34b0+slot);thunk=self.p.get_data(target-0x10000000,6);self.assertEqual(thunk[:2],b'\xff\x25');entry=imports[struct.unpack('<I',thunk[2:])[0]];self.assertEqual(exports[entry.ordinal],self.exe.get_dword_at_rva(0x1ab954+slot))
  # Sprite_Bowl4947f0 initializes its per-instance medication byte to zero;
  # its setter changes only that byte and is not a persistent option.
  self.assertIn(bytes.fromhex('889e843c0000'),self.exe.get_data(0x947f0,300))
 def test_dosing_repeated_casts_original_property_writes_and_animation_names(self):
  asm={i.address:f'{i.mnemonic} {i.op_str}'.strip()for i in self.md.disasm(self.p.get_data(0x12d0,0x1779-0x12d0),0x100012d0)}
  for a in [0x1000166f,0x1000168a,0x100016ad]:self.assertEqual(asm[a],'call 0x10001be8')
  self.assertEqual(asm[0x10001698],'call dword ptr [edx + 0x2f8]');self.assertEqual(asm[0x100016bb],'call dword ptr [edx + 0x274]')
  self.assertEqual(asm[0x100012f1],'push 6');self.assertEqual(asm[0x100012ff],'push 6');self.assertEqual(asm[0x100012fd],'push 0x19')
  for a,text in {0x51b0:b'TurnBackA',0x51a4:b'DroppedA',0x5198:b'RestingA',0x51fc:b'SquirtA',0x51d4:b'OverA',0x51c8:b'TurnOverA',0x51bc:b'GrabbedA'}.items():self.assertEqual(self.p.get_data(a,len(text)+1),text+b'\0')
 def test_candidate_preserves_every_original_data_resource(self):
  rows=json.loads((ROOT/'tests/petz/fixtures/medicine-bottle-candidate/inventory.json').read_text());self.assertEqual(len(rows),1);row=rows[0];pe=PeFile(self.path);self.assertEqual(row['sha256'],hashlib.sha256(pe.data).hexdigest());self.assertEqual(row['size'],len(pe.data));self.assertEqual(len(row['resources']),9);self.assertEqual(sum(r['size']for r in row['resources']),87241)
  self.assertEqual([(r['type'],r['name'],r['language'],r['offset'],r['size'])for r in row['resources']],[(r.kind,r.name,r.language,r.offset,r.size)for r in pe.resources])
  for r in row['resources']:self.assertEqual(hashlib.sha256(pe.data[r['offset']:r['offset']+r['size']]).hexdigest(),r['sha256'])
if __name__=='__main__':unittest.main()
