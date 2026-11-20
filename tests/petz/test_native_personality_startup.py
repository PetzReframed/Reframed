"""Personality constructor/copy/lookup pins from the original executable."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativePersonalityStartupTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def test_exact_function_bodies(self):
  for start,end,digest in [
   (0x52f950,0x52fa2b,'6bb7ba01a7905b00509f362d69171de8befb041904b0ea119d98dcce62595386'),
   (0x4be180,0x4be1d1,'12de4982e369a93204fdef85467bc196cb2fd54f5c7e67e1db2257fd1667465f'),
   (0x5300d0,0x53016b,'48d8fbb546a7dbb3e198134428e9d3824b32eb09c12a22e0044c403892eeb2dc')]:
   self.assertEqual(hashlib.sha256(self.pe.get_data(start-0x400000,end-start)).hexdigest(),digest)
 def test_learning_and_vector_bodies(self):
  for start,end,digest in [
   (0x530170,0x530323,'04bc32d7a95f64ad6edc4dfb12caea3d06095876f9de3ef6d6d4062ae1688de0'),
   (0x5310f0,0x53140b,'4e6026d1d307c2acfd56af549a515109a2f819accc4886af56ad32f75e9fa9a4'),
   (0x5348a0,0x5349e1,'8c36a683e363cdd0b8896f28fd69c1344a0e318a6af8ce2e3f59f17153d4268d'),
   (0x534ce0,0x534e01,'e8cdb58a463fb72e1976293ea8eadb3af372edccff66bd4cfa71a899b564b134'),
   (0x48fae0,0x48fb7f,'c44acf12fc1d299945d3a7cd7bfe13d1d2001a3fa4ae1524e30590575474a130'),
   (0x434070,0x4340fc,'ff2b3e12d337517c00a7f10e8a3c13d899cc3b0f4b9c444ce251738be8f51a61'),
   (0x4ef9a0,0x4ef9f9,'2fc9276c06c77e20fd5e7b863e159250c7e45914ae92cadce13c8620f6bed641'),
   (0x533310,0x533334,'6dffd5e62bc872e5128bab75b1c0d73676da629272dd367c827bd8ad4adf0641'),
   (0x533780,0x5337a2,'5607057ae69bec2e6651c0b49a2da0c952eb1ae91b17f1b9afdfeed122a9c7c0'),
   (0x51a460,0x51a5c5,'563ffb0f700e7f5cb0fc5dbdbad415c6c18806540d70b492f8c70c1049432a52')]:
   self.assertEqual(hashlib.sha256(self.pe.get_data(start-0x400000,end-start)).hexdigest(),digest)
  # GoalToken's two incoming references unwind first argument before second.
  self.assertEqual(self.pe.get_data(0x1e4e28,16).hex(),'ffffffff20035a000000000028035a00')
  self.assertEqual(self.pe.get_data(0x1a0320,16).hex(),'8d4d1ce9c8c8f0ff8d4d0ce9c0c8f0ff')

 def test_imports_and_known_target_virtuals(self):
  imports={x.address:(lib.dll,x.name) for lib in self.pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
  self.assertEqual(imports[0x5a740c],(b'MSVCRT.dll',b'time'))
  self.assertEqual(imports[0x5a743c],(b'RPCRT4.dll',b'UuidEqual'))
  for table in (0x5b7e28,0x5b88c0,0x5b92d8):
   for slot,target in [(0x26c,0x420b10),(0x10,0x4cfdb0),(0x188,0x492cf0)]:
    self.assertEqual(struct.unpack('<I',self.pe.get_data(table-0x400000+slot,4))[0],target)
  self.assertEqual(self.pe.get_data(0x20b10,0x15).hex(),'8b4c240485c974088b01ff5010c2040032c0c20400')

if __name__=='__main__':unittest.main()
