import os,unittest,hashlib,struct
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeWorldRendererSurfaceTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab';cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_surface_setup_constructor_and_geometry(self):
  for a,n,h in [(4775232, 412, '47a9c3256abb94e6a3ff0f14d16bb6aa9dfe4c5b62934ea39f9ab83e08f37abc'), (4604352, 144, 'e2045480409a07059b301bb719121a4915d7eb97f3fd17d7519c2c1b83c77392'), (4604528, 26, 'dc9ce4a6ae2f304a7a0e9a8eb6ccce164e4d4bbaf3a417a5d1c6d1b18eb944a3'), (4446272, 36, '565ba5f86bf49991c6a45b3b30c62c8a5da814353ca18ef3b6c3e6c99c946da4'), (4604720, 105, 'bb3d62b26fae2ca0fc42a5f5cf2da4671bc11b249668c4b7593f011cfd036db1')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),h)
 def test_explicit_platform_calls_follow_geometry(self):
  ins={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x464330,105),0x464330)}
  self.assertEqual(ins[0x464383],('call','0x43d970'));self.assertEqual(ins[0x46438e],('call','0x464790'))
if __name__=='__main__':unittest.main()
