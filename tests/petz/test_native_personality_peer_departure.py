import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PeerDepartureEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def instructions(self,a,n):return {i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(self.read(a,n),a)}
 def test_wrapper_complete_identity_capture_before_virtual_and_live_owner(self):
  self.assertEqual(hashlib.sha256(self.read(0x52fac0,139)).hexdigest(),'e902dbddd83b311ee9751bc261a90fc1c72f5b3a4b6823fbc760c500eaaaef47')
  c=self.instructions(0x52fac0,139)
  for a,w in {0x52faec:('mov','eax, dword ptr [ecx + 0x39b4]'),0x52fb0d:('call','dword ptr [eax + 0x188]'),0x52fb13:('mov','word ptr [esp + 0x14], ax'),0x52fb18:('mov','edx, dword ptr [esi + 0x14]'),0x52fb34:('call','0x531d40')}.items():self.assertEqual(c[a],w)
 def test_complete_worker_and_original_merge_index_defect(self):
  self.assertEqual(hashlib.sha256(self.read(0x531d40,815)).hexdigest(),'a46187c8293a44f4a5e0443969b8c2cb38d21c76ab9429ae85548ccbfde8738a')
  c=self.instructions(0x531d40,815)
  for a,w in {0x531d55:('sub','esp, 0x64'),0x531d78:('mov','ebx, dword ptr [0x5a743c]'),0x531d89:('lea','edx, [esp + 0x84]'),0x531e31:('call','0x533310'),0x531e5c:('call','0x5348a0'),0x531e68:('call','0x5335e0'),0x531e7a:('call','0x533780'),0x531fa1:('mov','edx, dword ptr [eax + ecx*4]'),0x531fa4:('mov','ecx, dword ptr [esp + 0x20]'),0x531fa8:('add','edx, ecx'),0x531faa:('mov','ecx, dword ptr [esp + 0x1c]'),0x531fae:('mov','dword ptr [eax + ecx*4], edx'),0x532018:('call','dword ptr [edx]'),0x532028:('mov','dword ptr [ebx + 4], edx'),0x532051:('call','dword ptr [0x5a7388]')}.items():self.assertEqual(c[a],w)
 def test_unwind_retires_temporary_only_after_constructor(self):
  self.assertEqual(struct.unpack('<6I',self.read(0x5e62f8,24)),(0xffffffff,0x5a17d0,0,0x5a17d8,0,0x5a17e0))
  c=self.instructions(0x5a17d0,24)
  self.assertEqual(c[0x5a17d3],('jmp','0x4098f0'));self.assertEqual(c[0x5a17db],('jmp','0x533780'));self.assertEqual(c[0x5a17e3],('jmp','0x533780'))
 def test_correction_reuses_original_value_pool_signed_add_and_clamp_policy(self):
  c=self.instructions(0x53130f,76)
  for a,w in {0x531316:('mov','eax, dword ptr [edi + 0x24]'),0x531319:('mov','esi, dword ptr [ecx + edx*4]'),0x531326:('add','ebx, ecx'),0x531328:('mov','dword ptr [eax], ebx'),0x531333:('cmp','ecx, -0x64'),0x531338:('mov','dword ptr [eax], 0xffffff9c'),0x531340:('cmp','ecx, 0x64'),0x531345:('mov','dword ptr [eax], 0x64')}.items():self.assertEqual(c[a],w)
