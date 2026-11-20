"""Original P3 Menorah evidence; compatible runtime layout is intentionally distinct."""
import hashlib,json,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import legacy_filmstrip_sprite,decode_legacy_filmstrip
from tools.petz.assets.source import game_file
ROOT=Path(__file__).resolve().parents[2]
SOURCE=game_file('Resource/Toyz/Menorah.toy')
SHA='5b4b8c2318f876a63eba741494bc984a1994e039d44943cc1077dfe7bddf1271'
BODIES=[[4320, 43, 'f050beba310a8b5e0b1d29d7e6d3cedff2b63569b26127df84048bcd8c3d4d4f'], [4368, 148, 'ab80d8778fa88f49529018d1cbc15e1661111f389a5ddb2b5e42a51cd81d138c'], [4528, 314, '5eff4f35d55f24953d799ab2128c254ceeb9fbec64f81aae5d6221e2989c6ace'], [4848, 135, '5168acb1d27bdbe64202c585624ac9651253387c0e0f4adf1d6d6df62548995c'], [4992, 19, '6b169ebbb9e8613e09439b11d3cff6104a309d4b8ad418baa66503f6796bcbdd'], [5024, 44, 'c94b0a0b5107198e2881284f3a757ebcf10501d820eb901ed3d4611ecbd06340'], [5072, 487, '393910bedfb2101b0ad826679bd8f39ff12cd208241cbde7227a817d9f88bd52'], [5616, 33, '92f061340eb44daf8639c101e8308308ed37b28e3d405a3db1a4ce9247b92546'], [5680, 6, '00b7f6f1f81652791eef0c913b91b136f8d86961f1ff6a1c14a4264d738112d5']]
class MenorahSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.pe=pefile.PE(data=SOURCE.read_bytes());cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
  cls.imports={i.address:i.name.decode()if i.name else i.ordinal for d in cls.pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
 def word(self,rva):return struct.unpack('<I',self.pe.get_data(rva,4))[0]
 def imported_slot(self,table,slot):
  value=self.word(table+slot);code=self.pe.get_data(value-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');return self.imports[struct.unpack('<I',code[2:])[0]]
 def test_identity_complete_owned_bodies_and_original_factory(self):
  self.assertEqual(hashlib.sha256(SOURCE.read_bytes()).hexdigest(),SHA)
  self.assertEqual({x.name.decode():x.address for x in self.pe.DIRECTORY_ENTRY_EXPORT.symbols},{'GetDLLVersion':0x1630,'GetFilmstrip':0x15f0,'GetLoadInfo':0x13a0,'GetSprite':0x13d0})
  self.assertEqual(self.word(0x6044),0x43000102)
  for start,size,sha in BODIES:
   with self.subTest(start=hex(start)):self.assertEqual(hashlib.sha256(self.pe.get_data(start,size)).hexdigest(),sha)
  self.assertEqual(struct.unpack('<5I',self.pe.get_data(0x15b8,20)),(0x1000140d,0x100014cd,0x10001501,0x1000152e,0x1000155b))
  self.assertEqual(self.pe.get_data(0x140d,5),bytes.fromhex('68643b0000'))
  self.assertEqual(struct.unpack('<2i',self.pe.get_data(0x2718,8)),(-0x130,0x3b58-0x130))
  self.assertEqual(struct.unpack('<2i',self.pe.get_data(0x2710,8)),(-4,0x3b58-0x3424))
 def test_named_imports_establish_explicit_slot_translation(self):
  for slot,name in [(0x18c,'?SetAdjValue@AlpoSprite@@UAEHW4EAdj@@H@Z'),(0x1f4,'?UpdateFilmstripAndRect@AlpoSprite@@UAEXXZ'),(0x218,'?GetGrabbing@AlpoSprite@@UBEPAV1@XZ'),(0x2d8,'?InitToyResources@ToySprite@@UAEXXZ'),(0x2e0,'?InitToyHostStuff@ToySprite@@UAEXXZ')]:
   self.assertEqual(self.imported_slot(0x242c,slot),name)
  self.assertEqual(self.word(0x242c),0x100010e0);self.assertEqual(self.word(0x242c+0x2dc),0x100011b0);self.assertEqual(self.word(0x242c+0x2a0),0x10001380);self.assertEqual(self.word(0x23f4+8),0x100012f0)
  self.assertEqual(self.imports[0x10002360],'?RunUpdate@AlpoSprite@@UAEXXZ')
  self.assertEqual(self.imports[0x1000235c],'?GetCommentIndex@Filmstrip@@QBEFPBD@Z')
  self.assertEqual(self.imports[0x10002358],'?PushGroup@Filmstrip@@QAEXF@Z')
  props=[f'{i.mnemonic} {i.op_str}'for i in self.md.disasm(self.pe.get_data(0x11b0,314),0x100011b0)]
  self.assertEqual(props.count('call edi'),8);self.assertEqual(sum(x.endswith('+ 0x18c]')and x.startswith('call ')for x in props),12)
  host=[f'{i.mnemonic} {i.op_str}'for i in self.md.disasm(self.pe.get_data(0x12f0,135),0x100012f0)]
  self.assertEqual(host.count('call ebp'),2);self.assertIn('mov eax, dword ptr [edi + 0x6f4]',host)
 def test_destructor_eh_and_factory_pending_owners(self):
  self.assertEqual(struct.unpack('<3I',self.pe.get_data(0x2960,12)),(0x19930520,1,0x10002980))
  self.assertEqual(struct.unpack('<2I',self.pe.get_data(0x2980,8)),(0xffffffff,0x10001d00))
  self.assertEqual(self.pe.get_data(0x1d00,9),bytes.fromhex('8b4df0ff2554230010'))
  self.assertEqual(struct.unpack('<3I',self.pe.get_data(0x2988,12)),(0x19930520,6,0x100029a8))
  self.assertEqual(struct.unpack('<12I',self.pe.get_data(0x29a8,48)),(0xffffffff,0x10001d20,0,0x10001d2b,0xffffffff,0x10001d49,0xffffffff,0x10001d54,0xffffffff,0x10001d5f,0xffffffff,0x10001d6a))
 def test_candidate_preserves_all_original_rows_and_derives_two_exact_sprites(self):
  row=json.loads((ROOT/'tests/petz/fixtures/legacy-menorah-candidate/inventory.json').read_text())[0];pe=PeFile(SOURCE)
  self.assertEqual(row['sha256'],SHA);self.assertEqual(row['size'],SOURCE.stat().st_size);self.assertEqual(len(row['resources']),11)
  self.assertEqual(sum(x['size']for x in row['resources']),302920)
  originals=[x for x in row['resources']if 'conversion'not in x];self.assertEqual(len(originals),len(pe.resources))
  for item in row['resources']:
   with self.subTest(type=item['type'],name=item['name']):
    if 'conversion'in item:
     self.assertEqual(item['conversion'],'flh101-flm-to-spr-v1');self.assertEqual(item['type'],'SPR')
     data=legacy_filmstrip_sprite(pe.get('FLH',item['name']),pe.get('FLM',item['name']))
     source=next(x for x in pe.resources if x.kind=='FLH'and str(x.name)==str(item['name']))
    else:
     data=pe.get(item['type'],item['name']);source=next(x for x in pe.resources if str(x.kind)==str(item['type'])and str(x.name)==str(item['name']))
    self.assertEqual(item['offset'],source.offset);self.assertEqual(len(data),item['size']);self.assertEqual(hashlib.sha256(data).hexdigest(),item['sha256'])
  for name,count in [('HNKA_M1',26),('HNKA_M1_AWAY',5)]:self.assertEqual(len(decode_legacy_filmstrip(pe.get('FLH',name),pe.get('FLM',name))['frames']),count)
if __name__=='__main__':unittest.main()
