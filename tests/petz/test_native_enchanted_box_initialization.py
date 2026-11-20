import os,hashlib,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original installation required')
class EnchantedBoxInitializationEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  root=Path(os.environ['PETZ_GAME_DIR']);cls.pe=pefile.PE(str(root/'Resource/Toyz/Enchanted Box.toy'));cls.exe=pefile.PE(str(root/'Petz 5.exe'));cls.dis=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
 def test_complete_bodies(self):
  for a,n,digest in [(0x14d0,880,'a65a884ba1b61235e92b613fca6048d8ab97deacba623e18c422a7d625fb5bfd'),(0x1390,313,'97908a0122ada1b3e22dfea8d65460af5f93724d352a85dfe47751bb170706ec'),(0x1360,43,'3cedc30b8210ba8bf496c71dc84d63b29f714967c83f2f99206623a666c741f2'),(0x4390,29,'e2f32b9dcbecbf44e89627b810d6dcc4fa463bf12c906857cd788c934bf44ff2'),(0x4310,27,'6f1f48b968a669e9fe49706f07ba14946bffc6772890460c84f7be274e27cd50'),(0x1840,32,'406b9a6a2dace4a7d5765325615239440e8ddfbd20517bed4e3db04fc6dd02d0')]:
   raw=self.pe.get_data(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);rows=list(self.dis.disasm(raw,0x10000000+a));self.assertEqual(rows[-1].address+rows[-1].size,0x10000000+a+n);self.assertEqual(rows[-1].mnemonic,'ret')
 def test_eh_and_virtual_bindings(self):
  for a,n,digest in [(0x4f40,32,'d3cc2bf165623f9bd6af89a4454dd111fc9225a2a44bfffdba9a5b118e39685b'),(0x4f70,40,'946b59a63f9c8bcafdae68a674d42b5e9f32f047c9443f0d4571ad45ed0d0059'),(0x6e40,56,'e489a122c72f3840fe247233dea2111c6b6caab870c00924331062e1137e6c5a'),(0x6e78,56,'a29b8d53f5df5a2b8edd660e991448cdc1b67e57f033f0aa47f6891baceb7ae9')]:self.assertEqual(hashlib.sha256(self.pe.get_data(a,n)).hexdigest(),digest)
  for slot,target in [(0,0x10001360),(0x2e0,0x100014d0)]:self.assertEqual(struct.unpack('<I',self.pe.get_data(0x65a8+slot,4))[0],target)
  self.assertEqual(struct.unpack('<I',self.pe.get_data(0x68d0,4))[0],0x10001840)
 def test_owner_stop_full_bodies(self):
  for a,n,digest in [(0x48c930,13,'84d5a2f76af8e6c29a61d4062272a276ebd0459bf0c8194744c3cae6a778006a'),(0x4315a0,238,'cb3d99e031fe0d70971a7e600c587a47f92503ef83d3a70371c8ea21284e808f')]:self.assertEqual(hashlib.sha256(self.exe.get_data(a-0x400000,n)).hexdigest(),digest)
