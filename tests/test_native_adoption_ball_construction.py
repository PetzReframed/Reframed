import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original modules')
class AdoptionBallConstructionEvidence(unittest.TestCase):
 def test_complete_ball_base_and_derived_constructor_bodies(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));yarn=pefile.PE(str(root/'Resource/Toyz/Yarn Ball.toy'));star=pefile.PE(str(root/'Resource/Toyz/Rubber Star Ball.toy'))
  for module,address,length,digest in [(exe,0x92c10,212,'cb3d2f6f16f01beb93035844ae9061187896bf401adf0838895fb7eeed9c6eca'),(exe,0xeb7d0,186,'40478fa19d6b1b6384de978d65a10d61a3fc97c3f9d306ff97facd57302bc993'),(yarn,0x1110,240,'82a123840439dd1602aedc5212ca630d96594e2dec5c5ad97a6a9d0343024bff'),(yarn,0x1d80,158,'21b8899c1b514e54d6fe40ac8e51157740d1c957ee0f0266ae55168c1b6327b8'),(star,0x1380,257,'ebdf978acdc9c70ee65f8f81f0895f5a47d770228540f2b3b978f3282b0f8cd0')]:
   self.assertEqual(sha256(module.get_data(address,length)).hexdigest(),digest)
  for module,first,second,head in [(yarn,0x3794,0x378c,0x3cd0),(star,0x2790,0x2788,0x3c70)]:
   self.assertEqual(struct.unpack('<ii',module.get_data(first,8)),(-0x130,head-0x130))
   self.assertEqual(struct.unpack('<ii',module.get_data(second,8)),(-4,head-0x3434))

 def test_all_starter_factory_bodies_and_exact_descriptor_thunks(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:0x400000+x.address for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,rva,length,digest,table,aux in [('Milk Bottle',0x1360,257,'d6c5e36ca01fa3c351f40451dbe27d0ab34248345da6b15ea0d63eb6aa3ff05b',0x24dc,0x247c),('Bone',0x12e0,257,'724f6213473456c4c8b9ab0c97df7678c366e371ddb6faf04fd5c15dc35ba886',0x24cc,0x246c),('Yarn Ball',0x1d80,158,'21b8899c1b514e54d6fe40ac8e51157740d1c957ee0f0266ae55168c1b6327b8',0x34a0,0x37a0),('Rubber Star Ball',0x1380,257,'ebdf978acdc9c70ee65f8f81f0895f5a47d770228540f2b3b978f3282b0f8cd0',0x249c,0x243c)]:
   module=pefile.PE(str(root/'Resource/Toyz'/f'{name}.toy'));self.assertEqual(sha256(module.get_data(rva,length)).hexdigest(),digest)
   for vtable,target in [(table,0x4a6e30),(aux,0x4635f0)]:
    thunk=struct.unpack('<I',module.get_data(vtable+4,4))[0];code=module.get_data(thunk-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');iat=struct.unpack('<I',code[2:])[0]
    imported=next(x for d in module.DIRECTORY_ENTRY_IMPORT for x in d.imports if x.address==iat);self.assertEqual(exports[imported.ordinal],target)

 def test_ball_assets_properties_and_native_empty_callbacks(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:0x400000+x.address for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(sha256(exe.get_data(0xeb900,0x1ce)).hexdigest(),'6a781b37175416625160b1678f988414b8e868c33559474faf7753b0936e8b1a')
  self.assertEqual(sha256(exe.get_data(0xebdb0,0x5c)).hexdigest(),'ac9db84e7e267e601a9b2b7aadfeb7d8e3a5dc722d0a9046b2c7ee4ad4581f99')
  self.assertEqual(exe.get_data(0xad580,3),b'\xc2\x04\x00');self.assertEqual(exe.get_data(0x98f0,1),b'\xc3')
  for name,table,address,length,digest in [('Yarn Ball',0x34a0,0x12d0,0x18d,'2e82ca0811f14efc8f8b703b82a17bbbb86bf8b0b1c749119aca784a8bd6b928'),('Rubber Star Ball',0x249c,0x1110,0x1bd,'9efe64c27bd261165c83507c46081a33827a9c86da8e3dbf832f7cf809a256c0')]:
   module=pefile.PE(str(root/'Resource/Toyz'/f'{name}.toy'));self.assertEqual(sha256(module.get_data(address,length)).hexdigest(),digest)
   self.assertEqual(struct.unpack('<I',module.get_data(table+0x2e4,4))[0],0x10000000+address)
   for slot,target in [(0x2e0,0x4eb900),(0x2e8,0x4098f0),(0x1ac,0x4ad580)]:
    thunk=struct.unpack('<I',module.get_data(table+slot,4))[0];code=module.get_data(thunk-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');iat=struct.unpack('<I',code[2:])[0]
    imported=next(x for d in module.DIRECTORY_ENTRY_IMPORT for x in d.imports if x.address==iat);self.assertEqual(exports[imported.ordinal],target)
   if name=='Rubber Star Ball':self.assertEqual(struct.unpack('<5I',module.get_data(0x12d0,20)),(0x1000126c,0x1000126c,0x10001280,0x10001280,0x10001294))

 def test_all_four_toy_drawpoint_and_admission_virtual_targets(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:0x400000+x.address for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,table in [('Milk Bottle',0x24dc),('Bone',0x24cc),('Yarn Ball',0x34a0),('Rubber Star Ball',0x249c)]:
   module=pefile.PE(str(root/'Resource/Toyz'/f'{name}.toy'))
   for slot,target in [(0x68,0x420c90),(0x18c,0x4206c0),(0x1fc,0x4ebdb0),(0x38,0x4a80a0),(0x4c,0x4a7d00),(0x208,0x4a83a0),(0x22c,0x4209a0),(0x2d8,0x4eb890),(0x21c,0x420960),(0x1f8,0x4a7f70),(0x28,0x420c10),(0x2c,0x4a8040)]:
    thunk=struct.unpack('<I',module.get_data(table+slot,4))[0];code=module.get_data(thunk-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');iat=struct.unpack('<I',code[2:])[0]
    imported=next(x for d in module.DIRECTORY_ENTRY_IMPORT for x in d.imports if x.address==iat);self.assertEqual(exports[imported.ordinal],target)

 def test_ball_banner_secondary_tables_resolve_shared_loader_and_library_getter(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:0x400000+x.address for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,table in [('Yarn Ball',0x345c),('Rubber Star Ball',0x2458)]:
   module=pefile.PE(str(root/'Resource/Toyz'/f'{name}.toy'))
   for slot,target in [(4,0x420910),(8,0x4b3af0)]:
    thunk=struct.unpack('<I',module.get_data(table+slot,4))[0];code=module.get_data(thunk-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');iat=struct.unpack('<I',code[2:])[0]
    imported=next(x for d in module.DIRECTORY_ENTRY_IMPORT for x in d.imports if x.address==iat);self.assertEqual(exports[imported.ordinal],target)

 def test_complete_toy_removed_and_yarn_post_base_reset(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));yarn=pefile.PE(str(root/'Resource/Toyz/Yarn Ball.toy'));star=pefile.PE(str(root/'Resource/Toyz/Rubber Star Ball.toy'))
  self.assertEqual(sha256(exe.get_data(0xa7f70,0xc6)).hexdigest(),'9bd27403d8e1ab2ff9338d29ccfcd1ee8a53c0c294d09cd4f7952379179c681f')
  self.assertEqual(sha256(exe.get_data(0xebe10,0x101)).hexdigest(),'8cd622dad415844752953a9833f56cee70971827a1881ba74593c441b1e7ad6d')
  self.assertEqual(sha256(yarn.get_data(0x1750,0x36)).hexdigest(),'ff130258cfa8aa5d2afad1c425de30464b37f8cc3eeb50255a57b31a17e44f85')
  self.assertEqual(struct.unpack('<I',yarn.get_data(0x34a0+0x200,4))[0],0x10001750)
  exports={x.ordinal:0x400000+x.address for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  imported=next(x for d in yarn.DIRECTORY_ENTRY_IMPORT for x in d.imports if x.address==0x10003370);self.assertEqual(exports[imported.ordinal],0x4ebe10)
  thunk=struct.unpack('<I',star.get_data(0x249c+0x200,4))[0];code=star.get_data(thunk-0x10000000,6);self.assertEqual(code[:2],bytes([255,37]));iat=struct.unpack('<I',code[2:])[0];imported=next(x for d in star.DIRECTORY_ENTRY_IMPORT for x in d.imports if x.address==iat);self.assertEqual(exports[imported.ordinal],0x4ebe10)

 def test_adoption_area_scene_notification_thunks(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));module=pefile.PE(str(root/'Resource/Area/Adoption Center.env'));exports={x.ordinal:0x400000+x.address for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for slot,target in [(0x28,0x4ad580),(0x2c,0x4af990)]:
   thunk=struct.unpack('<I',module.get_data(0x5cc0+slot,4))[0];code=module.get_data(thunk-0x10000000,6);self.assertEqual(code[:2],bytes([255,37]));iat=struct.unpack('<I',code[2:])[0];imported=next(x for d in module.DIRECTORY_ENTRY_IMPORT for x in d.imports if x.address==iat);self.assertEqual(exports[imported.ordinal],target)
