"""LnZ destructor and native unwind evidence from the original executable."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeLnzDestructionTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def test_exact_destruction_bodies(self):
  for start,end,digest in [
   (0x4c7200,0x4c7304,'e9f015a53da7af8ae99417f23953398921803d6c6ec653d8637e82fffb51a855'),
   (0x4c8830,0x4c884c,'5107a3d9ee0e879c8b54ea0b6baa77ba0e4fc279c1a64570f66f9e2dd6a46e1e'),
   (0x4c89a0,0x4c89da,'582015f5b45c1a9e4f79bc082a4c7f87db4cd7b55636cdd769fb65ce31ed8de2'),
   (0x599fa0,0x599feb,'43659aca6eccd3c79f5923dba832ae8dce8c73a90dd72607812f7e1bcbb520a8'),
   (0x46dc30,0x46ddf1,'186bacf471e521134765b47be8abccff66e75de5f265f899008d596758ecfd32'),
   (0x46dc10,0x46dc2c,'03fe52482d69d24dc2722331ef211f245bd45c8e4d49b079ad24d7274ac661b9'),
   (0x46dbf0,0x46dc03,'b9a3ec2652af34ccb7430ebaae07efe09d45d05df2b4550362683147c63e0dfb'),
   (0x474c60,0x474d08,'7eb2479ed8da290f1ee30b768e3b41ff0799057a84ab4e93a83d5f4653b37042'),
   (0x474b70,0x474b77,'234183462a6b795befb2e80528e9950116e277849eacbad295280bedac113282'),
   (0x42b060,0x42b0a5,'8d121af1d487dcdcfc4969c1f999ce0b3347a0995cf4635b06df2e21e098dffe'),
   (0x474e20,0x474e42,'96024cf7b8dbe0bd62ac84319024e845d6d6999394252de041732e4fd638f539'),
   (0x596600,0x596653,'7cba25ba0194d76a020c6cd9ff30ec468a706d1930e0ff7264664cf1122601d7'),
   (0x594394,0x594414,'ad4389b51c3251df4af8bfbc99c1ab81afb2cef4f8167c1ce0a10c00232869c8'),
  ]:
   self.assertEqual(hashlib.sha256(self.pe.get_data(start-0x400000,end-start)).hexdigest(),digest)
 def test_member_unwind_and_crt_stream_abi(self):
  self.assertEqual(self.pe.get_data(0x1da158,48).hex(),'ffffffff0066590000000000086659000100000016665900020000002466590003000000326659000000000040665900')
  imports={x.address:(lib.dll,x.name) for lib in self.pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
  self.assertEqual(imports[0x5a7258],(b'MSVCIRT.dll',b'?freeze@strstreambuf@@QAEXH@Z'))
  self.assertEqual(self.pe.get_data(0x6dd5b,5).hex(),'6810dc4600')
  self.assertEqual(self.pe.get_data(0x1943d0,9).hex(),'2975088b4d08ff5514')
  self.assertEqual(self.pe.get_data(0x1de130,40).hex(),'ffffffffa09f590000000000a89f590001000000b69f590002000000c49f590003000000d29f5900')

if __name__=='__main__':unittest.main()
