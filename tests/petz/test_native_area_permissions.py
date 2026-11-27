import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeAreaPermissionsTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_getter_and_inherited_tables(self):
  self.assertEqual(hashlib.sha256(self.read(0x4ad510,22)).hexdigest(),'2821a944f9b9431385f6e85dd3f6036ab8384ba425ed2ffca8a0ef07a6a648c5')
  for table in [0x5b590c,0x5b7b10,0x5b7c54,0x5b5a7c]:
   self.assertEqual(struct.unpack('<I',self.read(table+0xb0,4))[0],0x4ad510)
 def test_climbing_gate_and_inherited_tables(self):
  self.assertEqual(self.read(0x4b2670,3),bytes.fromhex('32c0c3'))
  for table in [0x5b590c,0x5b7b10,0x5b7c54,0x5b5a7c]:
   self.assertEqual(struct.unpack('<I',self.read(table+0xec,4))[0],0x4b2670)
 def test_canonical_env_inherits_exact_getter(self):
  for name,table in [('Adoption Center.env',0x5cc0),('Family Room.env',0x73e0)]:
   env=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area'/name))
   if name=='Family Room.env':self.assertEqual(hashlib.sha256(env.__data__).hexdigest(),'aa780ca840e5b7834451639e9aad0c655eb1e113fc49b4de0933074569bd58cb')
   for slot,target in [(0xb0,0x4ad510),(0xec,0x4b2670)]:
    thunk=struct.unpack('<I',env.get_data(table+slot,4))[0]-0x10000000
    code=env.get_data(thunk,6);self.assertEqual(code[:2],bytes.fromhex('ff25'))
    iat=struct.unpack('<I',code[2:])[0]
    imported=next(i for d in env.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.address==iat)
    exports={e.ordinal:e.address+0x400000 for e in self.pe.DIRECTORY_ENTRY_EXPORT.symbols}
    self.assertEqual(exports[imported.ordinal],target)
