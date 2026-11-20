import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class OffspringReadEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def code(self,a,n):return{i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(a,n),a)}
 def test_offspring_loop_4dbd3a_4dbe80_bytes_and_call_order(self):
  # 4dbd3a..4dbe86 exclusive: the loop through its 4dbe80 back-edge, ending at the 4dbe86 tail.
  raw=self.read(0x4dbd3a,0x4dbe86-0x4dbd3a);self.assertEqual(hashlib.sha256(raw).hexdigest(),'e7324230bb759544f350ddd2f8d3ed5fa2be7428d0beb8c27214f49de22383eb')
  self.assertEqual(hashlib.sha256(raw[:0x4dbe80-0x4dbd3a]).hexdigest(),'b7b43f91711aab7013a74dc77383ee195d37cc632f9e2949c6b351e17af6545b');code=self.code(0x4dbd3a,len(raw))
  calls=[(a,v[1])for a,v in sorted(code.items())if v[0]=='call'];self.assertEqual(calls,[(0x4dbd43,'edi'),(0x4dbd72,'0x463ff0'),(0x4dbd8c,'0x4d7b10'),(0x4dbda4,'dword ptr [eax + 8]'),(0x4dbde0,'dword ptr [0x5a79f0]'),(0x4dbe2b,'dword ptr [edx + 4]')])
  for address,value in [(0x4dbd3a,('lea','edx, [esp + 0x13]')),(0x4dbd4b,('je','0x4dbe86')),(0x4dbd57,('mov','dword ptr [esp + 0x18], 0')),(0x4dbd61,('jle','0x4dbe86')),(0x4dbd67,('lea','edi, [ebp + 0x5bc08]')),(0x4dbd6d,('push','0x5bc88')),(0x4dbd7a,('mov','dword ptr [esp + 0x28], eax')),(0x4dbd80,('mov','dword ptr [esp + 0x5c], 0xc')),
   (0x4dbd97,('mov','eax, dword ptr [esi]')),(0x4dbd9c,('mov','dword ptr [esp + 0x60], 0xffffffff')),(0x4dbdb9,('mov','dword ptr [esp + 0x5c], 0xd')),(0x4dbdc7,('mov','dword ptr [esp + 0x30], 0x5a79ec')),(0x4dbdd5,('add','esi, 0x1408')),(0x4dbded,('mov','dword ptr [esp + 0x5c], 0xe')),(0x4dbdf5,('cmp','eax, ecx')),(0x4dbe1a,('mov','dword ptr [edi + 8], eax')),(0x4dbe25,('add','eax, 0x1408')),
   (0x4dbe38,('mov','dword ptr [esp + 0x5c], 0xffffffff')),(0x4dbe40,('mov','dword ptr [esp + 0x30], 0x5a76ac')),(0x4dbe70,('mov','ecx, dword ptr [ebp + 0x5bb8c]')),(0x4dbe77,('add','edi, 0x10')),(0x4dbe7c,('mov','dword ptr [esp + 0x18], eax')),(0x4dbe80,('jl','0x4dbd6d'))]:self.assertEqual(code[address],value)
 def test_dispatch_targets_constructor_root_read_and_direct_link(self):
  self.assertEqual(struct.unpack('<I',self.read(0x5b9d90+8,4))[0],0x4db7d0);self.assertEqual(struct.unpack('<2I',self.read(0x5a79ec,8)),(0x406470,0x403300));self.assertEqual(self.code(0x4d7ca9,6)[0x4d7ca9],('mov','dword ptr [esi], 0x5b9d90'))
 def test_unwind_states_c_frees_pending_d_e_destroy_local_reference(self):
  self.assertEqual([(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x59b7b0,10),0x59b7b0)],[('mov','eax, 0x5df738'),('jmp','0x5942ba')]);self.assertEqual(struct.unpack('<3I',self.read(0x5df738,12)),(0x19930520,16,0x5df758))
  self.assertEqual(struct.unpack('<iI',self.read(0x5df758+12*8,8)),(-1,0x59b784));self.assertEqual([(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x59b784,11),0x59b784)],[('mov','eax, dword ptr [ebp - 0x38]'),('push','eax'),('call','0x463fe0'),('pop','ecx'),('ret','')])
  for state,address in [(13,0x59b78f),(14,0x59b797)]:self.assertEqual(struct.unpack('<iI',self.read(0x5df758+state*8,8)),(-1,address));self.assertEqual([(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(address,8),address)],[('lea','ecx, [ebp - 0x30]'),('jmp','0x4acbf0')])
