import os,unittest,hashlib,struct
from pathlib import Path
import pefile
PINS=[(4640, 43, '8513bc1d1a73445e9fcd8efb217ee9f033cc71aba7133c067e82a1d96fa37a6e'), (4688, 206, '74f93a50b9ce9514afadb9c464f9fde4590c8b0b5e428820840093a7f069b492'), (7440, 43, '8513bc1d1a73445e9fcd8efb217ee9f033cc71aba7133c067e82a1d96fa37a6e'), (7488, 213, '9402bd2b71acc894f831549e96fa6c82b26fda289d84b983bcfc93d829d5ed4f'), (11040, 31, '32c88b5b93373327ac3a6528191d53a2e1edeb6e29b622d5b37394dc6ae059b7'), (13568, 61, '881e670a6b6488c9097d2312ad7756e8d12f3e514a438a50ea56ee5ba7879041'), (14224, 27, '077a8401f66af4bc83a8faef7b71e664ff237b2259b3a4a404d40fea3aeff36f'), (14624, 74, 'ac0ef48d46efea4615d99c5402b8a6584c0c91559b7d08fe930fb4a06dacfa93'), (17744, 33, '28d23363fa05276a67d23c10492a3110a45d4230c5f7058db21e1691796bf905'), (17920, 33, '31966f560c4c19f03659b3e42949a0f0609034a36981f6809d9e3162f86cefdf')]
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class AdoptionBackgroundDestructionEvidence(unittest.TestCase):
 def setUp(self):
  self.root=Path(os.environ['PETZ_GAME_DIR']);self.p=pefile.PE(str(self.root/'Resource/Area/Adoption Center.env'))
 def test_complete_wrappers_bodies_unwind_vectors_and_reference_destructor(self):
  for rva,size,digest in PINS:self.assertEqual(hashlib.sha256(self.p.get_data(rva,size)).hexdigest(),digest,hex(rva))
 def test_tables_imports_and_two_state_unwind_maps(self):
  p=self.p
  for table,slot,target in [(0x59a8,0,0x1d10),(0x5638,0,0x1220),(0x5cc0,0x90,0x2b20),(0x6120,8,0x3920)]:self.assertEqual(struct.unpack('<I',p.get_data(table+slot,4))[0],0x10000000+target)
  for info,table,thunks in [(0x67a0,0x67c0,(0x4550,0x4559)),(0x6850,0x6870,(0x4600,0x4609))]:
   self.assertEqual(struct.unpack('<2I',p.get_data(info+4,8)),(2,0x10000000+table))
   self.assertEqual(struct.unpack('<4I',p.get_data(table,16)),(0xffffffff,0x10000000+thunks[0],0,0x10000000+thunks[1]))
  exe=pefile.PE(str(self.root/'Petz 5.exe'));exports={s.ordinal:s.address+0x400000 for s in exe.DIRECTORY_ENTRY_EXPORT.symbols};imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
  for iat,target in [(0x1000533c,0x4a6bf0),(0x10005340,0x4058d0),(0x10005354,0x463fe0)]:self.assertEqual(exports[imports[iat]],target)
