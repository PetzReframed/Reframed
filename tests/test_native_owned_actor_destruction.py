"""Original executable evidence for Genome and Personality teardown."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeOwnedActorDestructionTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def test_exact_function_bodies_and_unwind_handlers(self):
  for start,end,digest in [
   (0x4ee490,0x4ee599,'85ab2bc44c9f1f8880dc3bac1fd400e1b843f82ff47428b456b5429cacbff015'),
   (0x4eef20,0x4eef96,'19fc9b09fb90e70ecc6ee1673f8f7492aba593977299658a4898a639774a8868'),
   (0x4dc7b0,0x4dc7ce,'bb2767fc5734477c35f0381e4b08843345d5f46173a4fd97c150cd3cbd9fa4fd'),
   (0x4dc7f0,0x4dc80e,'1a96bd96084b62d103bfcb0702ca96a4bfc305cf8a6763e4152edbd300d2570c'),
   (0x4d7d70,0x4d7e5c,'079231e935ee49c88d45aac922e379a03f7f8faf134df095f9b2408a99e627fe'),
   (0x59c400,0x59c429,'168cfc8f9ff3beb26876881484e6808e99236c1b1dea3d3452c57c0ce243fd9c'),
   (0x42de20,0x42de5c,'eb66de42c6fa23240b0defcf19acb2ae98614eccc736d4916467a21acb07365c'),
   (0x4bc110,0x4bc152,'e736a6b5d3fdd02fac56792d1eb8a24c789f9ae3e21a941610a86891498c7f53'),
   (0x530d40,0x530d5e,'e4c90333bde354ab95cbdc4ce3d09a44cce0640fa15e95456d0ea735c84da472'),
   (0x530fa0,0x5310e3,'cc3cc8ed6437f0245fd9f14e9244e820e163a4a97f8260c9dbe19b1dceb14581'),
   (0x530d60,0x530d9b,'0608f77e55d277cdc692e5a5337f0d42f514eef36ab73fc203060bc8ae260a87'),
   (0x530da0,0x530ddb,'7fa10c7ee510bc2a7c5d3a03f4857deac0b34d59b3e87c65fe142a3587502db7'),
   (0x5336b0,0x5336ce,'8adb05b4669683532e1ab5066cd64a90c704643a9feb3a23b178949346df9edf'),
   (0x533780,0x5337a2,'5607057ae69bec2e6651c0b49a2da0c952eb1ae91b17f1b9afdfeed122a9c7c0'),
   (0x535160,0x53517e,'222d384bed27ca1d6dbc44e9af4c9478f69a932e2a87f8cd226b6acfdf7324f6'),
   (0x5a1720,0x5a1767,'29b5dd25419f076220ffb5e91aa0c8fa3a5946e9b0eb46688a8ae03302f90271'),
   (0x532620,0x53263e,'a7d6c189c79889c3b56f07642ab3825d3e45dfde166a725cc27c0477c0746b6b'),
   (0x533020,0x533064,'d5f255df1f8a8c402c69b222f44dd42870561c0a13fef5435b44e870627cddf6'),
   (0x4be0d0,0x4be0f0,'bcd345db576278b6f252f5378fcc24dbc61587378752981b419249996997ed4d'),
   (0x4bcdc0,0x4bce81,'500c93cf21fdfe941b0b0532ce0c037fb97aabb9c26a23eb8172942ed35fdf21'),
   (0x4be7f0,0x4be834,'1b3c6a2cb6ce208e94f3623e4e5c70a207527c175ec77ff889fbd4e3fab7593f'),
   (0x4bebb0,0x4bebce,'6062a7d65f0eca0552e2684783458dadf2e7897d7c6e1216db888eef056dbda2'),
   (0x4dc7d0,0x4dc7ee,'23d39ad5796669a5b36ed43d0c835bba822939ed1079af0e51ecff6b4b7a4e40'),
   (0x4bdb40,0x4bdb60,'0284c9780b75930394670b345a619a544e7d690b60f91c00ed8ed1033bb2584f'),
   (0x52fa60,0x52fa86,'dbd4d86dc9f490d0d77201689cb5eecfac1573d97e1f088247002fd12abcfc99'),
   (0x599a70,0x599a8d,'ce6761d2f3c007ab778c67c41c62e565d42684c6cd6c5e7e4db7e845765c4324'),
  ]:
   self.assertEqual(hashlib.sha256(self.pe.get_data(start-0x400000,end-start)).hexdigest(),digest)
 def test_virtual_dispatch_and_unwind_state_table(self):
  for table in (0x5b6864,0x5b6870,0x5b687c,0x5b68b8):
   self.assertEqual(struct.unpack('<I',self.pe.get_data(table-0x400000,4))[0],0x4bebb0)
  self.assertEqual(struct.unpack('<I',self.pe.get_data(0x1b6888,4))[0],0x4bdb40)
  self.assertEqual(self.pe.get_data(0xbe1e0,7).hex(),'c70188685b00c3')
  self.assertEqual(self.pe.get_data(0x1ddb28,16).hex(),'ffffffff709a590000000000789a5900')
  for table in (0x5bf474,0x5bf44c):
   self.assertEqual(struct.unpack('<I',self.pe.get_data(table-0x400000,4))[0],0x532620)
  self.assertEqual(self.pe.get_data(0x1e6238,48).hex(),'ffffffff20175a000000000028175a000100000033175a00020000003e175a000300000049175a00ffffffff54175a00')
  for table in (0x5bf46c,0x5bf464,0x5bf47c):
   self.assertEqual(struct.unpack('<I',self.pe.get_data(table-0x400000,4))[0],0x5336b0)
  self.assertEqual(self.pe.get_data(0x98f0,1).hex(),'c3')
  self.assertEqual(self.pe.get_data(0x1e04a8,24).hex(),'ffffffff00c459000000000008c459000100000013c45900')
  self.assertEqual(self.pe.get_data(0x119180,3).hex(),'c20800')

if __name__=='__main__':unittest.main()
