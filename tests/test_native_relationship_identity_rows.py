import hashlib,os,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class RelationshipIdentityRowsEvidence(unittest.TestCase):
 def test_complete_bodies_and_children(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  for address,length,digest in [
   (0x533100,47,'f262a645b106f1fcde1722f3cb87e249e83915b505d1eb7b6ed8d2887bdde3a7'),
   (0x533130,52,'a38c7acbaaec00f2cc76813deb827e414e525c92cbcc7dd4e62c6e35faa2e34a'),
   (0x533310,36,'6dffd5e62bc872e5128bab75b1c0d73676da629272dd367c827bd8ad4adf0641'),
   (0x5335e0,160,'6f0cd9190fa348757f1f9bd82404b635a95f8021c209970e9bf1901a42407085'),
   (0x533780,34,'5607057ae69bec2e6651c0b49a2da0c952eb1ae91b17f1b9afdfeed122a9c7c0'),
   (0x5348a0,321,'8c36a683e363cdd0b8896f28fd69c1344a0e318a6af8ce2e3f59f17153d4268d'),
   (0x5349f0,168,'c825ba87c6d426f4102e7eedd2970344eed40204adf05423d8697944b7b4e62b'),
   (0x4efa00,86,'9ff2b825a8bbdc93eccca15c4832166a680fe9e3730a312a362feacb1429a75c'),
   (0x434070,140,'ff2b3e12d337517c00a7f10e8a3c13d899cc3b0f4b9c444ce251738be8f51a61')]:
   raw=read(address,length);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest)
   ins=list(capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,address));self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(ins[-1].address+ins[-1].size,address+length)
  self.assertEqual(read(0x519180,3),bytes.fromhex('c20800'))
  imports={s.address:(d.dll,s.name)for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports};self.assertEqual(imports[0x5a743c],(b'RPCRT4.dll',b'UuidEqual'))
  self.assertEqual(struct.unpack('<I',read(0x5bf46c,4))[0],0x5336b0)
