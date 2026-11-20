import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PhenotypeMixHelpersEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_eight_bodies_and_virtual_bindings(self):
  for a,n,h in [(0x486b20,65,'03e11f5da52571d380197253e02299d0fbab02fd943bbc4f985d5061357baac8'),(0x486b70,37,'69e8c2ad268e8f9dade6484c581c89893bbf9bdf69c3b599656e8dc3a9727e26'),(0x488430,41,'198bae29709dba5bd1225eefe68924ffd71222a1d0d3c4303cbf19002c9a3f2e'),(0x488460,15,'80bb801b1a58e8443b7847901abab64f698bce566704ac3f525aa84025032491'),(0x488d20,33,'247eff71f98114739a110f0a2d113d435e86969276bede4e2a91b025c4a55e6b'),(0x488d50,29,'369004389ff7f0e3d9fd35a7a950eec0c7565401bd34e0fd0acb0f19d9162204'),(0x476590,52,'a9409c8bbd1f00a6a78a0e65ebca7c4b5784f594f5a7d3388ae35c0db82157a1'),(0x46e870,74,'2a3f06b358f85785e0ad070cf7e53512eacaf27c0866721ad5f2948652602f40')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),h);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(ins[-1].address+ins[-1].size,a+n)
  for slot,a in [(0x10,0x486b20),(0x1c,0x486b70),(0x4c,0x488430),(0x50,0x488460),(0x84,0x488d20),(0x88,0x488d50)]:self.assertEqual(struct.unpack('<I',self.read(0x5aa99c+slot,4))[0],a)
 def test_tables_and_setvalid_dependencies(self):
  self.assertEqual(struct.unpack('<7I',self.read(0x4765c4,28)),(0x4765a6,0x4765b0,0x4765ba,0x4765ba,0x4765ba,0x4765ba,0x4765ba));self.assertEqual(struct.unpack('<8i',self.read(0x5aa978,32)),(20,23,13,16,20,23,20,23))
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x46e870,74),0x46e870)}
  for a,v in {0x46e87a:('call','0x472880'),0x46e881:('call','0x472970'),0x46e8a4:('mov','ecx, dword ptr [esi + 0x3214]'),0x46e8aa:('mov','byte ptr [esi + 4], 1'),0x46e8b4:('jmp','0x46bab0')}.items():self.assertEqual(c[a],v)
