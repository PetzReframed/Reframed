import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class MaterializedWritingEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_main_metadata_and_restore_bodies(self):
  for address,size,digest in [(0x46f580,3588,'f62f3b56ef75b3bdc0388ea66df57c071333f9d9f7634bff27d8032a2f343b76'),(0x46ed60,288,'57d0317b2e2d3e60c064bee84f817851499bf6920f26d40dcae0d606dd90edca'),(0x46eec0,181,'1d3cb16f9c0724fa74b0da370437199c3fffb57f9be83c7cf981b3a40082141c'),(0x474d10,8,'e8746bb3a8ad3d91891947f56478117d65a24acdfcfd2aeb1360db7a395314c4')]:
   raw=self.read(address,size);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);rows=list(self.audit.dis.disasm(raw,address));self.assertEqual(rows[-1].address+rows[-1].size,address+size);self.assertEqual(rows[-1].mnemonic,'ret')
  rows=list(self.audit.dis.disasm(self.read(0x46f580,3588),0x46f580));self.assertEqual(set(i.op_str for i in rows if i.mnemonic=='call'),{'0x428e40','0x46ed60','0x46eec0','0x48b1f0','0x474150','0x42acd0','0x46b680','0x429ec0','0x428b80','esi','edi','dword ptr [edx + 0xc]','dword ptr [0x5a7278]','dword ptr [0x5a723c]'})
 def test_single_guard_unwind_and_exact_version_static(self):
  self.assertEqual(self.read(0x5aaa90,4),struct.pack('<i',2));self.assertEqual(struct.unpack('<III',self.read(0x5da1f0,12)),(0x19930520,1,0x5da210));self.assertEqual(struct.unpack('<iI',self.read(0x5da210,8)),(-1,0x5966d0))
  self.assertEqual(hashlib.sha256(self.read(0x5966d0,8)).hexdigest(),'479e85957d134838a51423f01892083bc6a233e6087f954c78fab1a2a6cf0bda');self.assertEqual(hashlib.sha256(self.read(0x5966d8,10)).hexdigest(),'d8f3ff5066f215c652938427ccb0cb6711f60dd9c92c9940c2fa800b7f017a82')
  guard=list(self.audit.dis.disasm(self.read(0x474d10,8),0x474d10));self.assertEqual([(i.mnemonic,i.op_str)for i in guard],[('mov','eax, dword ptr [ecx]'),('mov','ecx, dword ptr [ecx + 4]'),('mov','dword ptr [eax], ecx'),('ret','')])
 def test_original_section_strings_and_raw_frame_layout(self):
  for address,value in [(0x640f38,'[Texture List]'),(0x640f24,'[No Texture Rotate]'),(0x640f14,'[Head Shot]'),(0x640f00,'[256 Eyelid Color]'),(0x640ef4,'[Add Ball]'),(0x640ef0,'0 '),(0x640ee4,'[Thin/Fat]'),(0x640edc,'[Move]'),(0x640ecc,'[Project Ball]'),(0x640ec0,'[Omissions]'),(0x640eb8,'[Linez]'),(0x640ea8,'[Ballz Info]'),(0x640e9c,'[Whiskers]'),(0x640e8c,'[Paint Ballz]')]:self.assertEqual(self.read(address,len(value)+1),value.encode()+b'\0')
  rows={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x46f580,3588),0x46f580)};self.assertEqual(rows[0x46f595],('sub','esp, 0x74'));self.assertEqual(rows[0x46f5c5],('mov','ebx, dword ptr [esp + 0x94]'));self.assertEqual(rows[0x46f6da],('mov','dword ptr [esp + 0x24], edx'));self.assertEqual(rows[0x46f6de],('mov','dword ptr [esp + 0x20], eax'))
if __name__=='__main__':unittest.main()
