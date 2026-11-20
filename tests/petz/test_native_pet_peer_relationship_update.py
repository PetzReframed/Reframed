import hashlib,os,struct,unittest
from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests as Audit
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PeerRelationshipUpdateEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):Audit.setUpClass();cls.audit=Audit();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_full_body_setter_and_four_empty_eh_arms(self):
  for a,n,digest in [(0x52a630,1340,'143806b0b74f99eae7e67ea53cd2b2d692eb20edd4ce99ea6dd176ea637974ef'),(0x4f5cb0,56,'60882a4c547cf7906cbae53f834b7f281d2e84b490e6fa95ba8cbc81ecc9852c'),(0x5a1120,42,'60c3ee862488e22df66c78e316bbf14c9d0ae0288821d35b0a53b0ae033ef11f'),(0x5e5bd8,32,'a409b2d04790b960089a605d51af61b1474892288cde1668b3e70dbda3334ee5')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),digest)
  self.assertEqual(self.read(0x4098f0,1),b'\xc3');self.assertEqual(struct.unpack('<d',self.read(0x5ad8b8,8))[0],1/60)
  code={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x52a630,1340),0x52a630)}
  for a,w in {0x52a63e:('mov','al, byte ptr [esp + 0x14]'),0x52a686:('cmp','eax, 0x14'),0x52a757:('mov','byte ptr [esp + 0x80], 1'),0x52a7ac:('call','0x5308d0'),0x52a7eb:('call','0x530940'),0x52a8ed:('mov','byte ptr [esp + 0x8c], 1'),0x52a91b:('mov','byte ptr [esp + 0x88], 0'),0x52a97e:('mov','eax, dword ptr [esi]'),0x52a983:('setg','byte ptr [esp + 0x19]'),0x52a9a6:('call','dword ptr [eax + 0x590]'),0x52aa5f:('cmp','ebx, eax'),0x52aad7:('setne','dl'),0x52ab69:('ret','8')}.items():self.assertEqual(code[a],w)
 def test_all32_periodic_update_and_trait_setter_bindings(self):
  slots={0x59c:0x52a630,0x730:0x4f5cb0}
  for table in[0x5b7e28,0x5b88c0,0x5b92d8]:
   for slot,address in slots.items():self.assertEqual(struct.unpack('<I',self.read(table+slot,4))[0],address)
  count=0
  for row,p,_ in self.audit.modules():
   imports={s.address:s.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for s in lib.imports}
   for slot,address in slots.items():
    target=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];thunk=p.get_data(target-p.OPTIONAL_HEADER.ImageBase,6);self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(self.audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],address)
   count+=1
  self.assertEqual(count,32)
