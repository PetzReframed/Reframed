import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class GivingGiftsEvidence(unittest.TestCase):
 def setUp(self):
  self.pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));self.read=lambda a,n:self.pe.get_data(a-0x400000,n)
 def test_complete_body_and_descriptor(self):
  raw=self.read(0x55b040,1920);self.assertEqual(hashlib.sha256(raw).hexdigest(),'0aa042040ce9cc9c548851e34ab985a30152c9cb43c121bb455a5ceeea7c653a');self.assertEqual(struct.unpack('<I',self.read(0x5bea3c,4))[0],0x55b040)
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);code={i.address:(i.mnemonic,i.op_str)for i in d.disasm(raw,0x55b040)}
  pins={0x55b040:('sub','esp, 0x18'),0x55b071:('mov','dword ptr [esp + 0x2c], ecx'),0x55b082:('mov','eax, dword ptr [esi + 0x48f0]'),0x55b088:('mov','ebx, dword ptr [esi + 0x48ec]'),0x55b09e:('call','dword ptr [eax + 8]'),0x55b0a9:('mov','dword ptr [esi + 0x48f0], ebp'),0x55b1d5:('mov','dword ptr [esp + 0x2c], ebp'),0x55b214:('mov','ecx, dword ptr [esi + 0x48e4]'),0x55b27d:('mov','edx, dword ptr [eax]'),0x55b282:('mov','eax, dword ptr [eax + 4]'),0x55b382:('mov','eax, dword ptr [edi + 0x24]'),0x55b385:('mov','cl, byte ptr [eax + 0x3e0c]'),0x55b399:('mov','ecx, dword ptr [eax + 0x3d50]'),0x55b4b4:('mov','dword ptr [ebp + 4], ebx'),0x55b4c1:('call','0x4b9460'),0x55b4c6:('mov','eax, dword ptr [edi + 0x14]'),0x55b658:('call','dword ptr [0x5a73a8]'),0x55b65e:('sar','eax, 2'),0x55b67b:('mov','eax, dword ptr [edi + 0x58]'),0x55b684:('mov','ebp, dword ptr [esi]'),0x55b689:('mov','ebx, dword ptr [eax + ecx + 0xc]'),0x55b68d:('call','0x4eace0')}
  for at,want in pins.items():self.assertEqual(code[at],want)
 def test_all_original_phase_table_entries(self):
  raw=self.read(0x55b7c0,173);self.assertEqual(hashlib.sha256(raw).hexdigest(),'6ab35aa8abfafecdc8745430ef234a107244f1ceb6fc546daf69c7ce0b0c0c68');targets=struct.unpack('<25I',raw[:100]);actual={i:targets[b] for i,b in enumerate(raw[100:]) if b!=24}
  expected={0:0x55b17f,4:0x55b195,8:0x55b2a0,10:0x55b2d2,12:0x55b2f8,15:0x55b288,16:0x55b312,20:0x55b404,24:0x55b435,27:0x55b721,28:0x55b482,32:0x55b494,34:0x55b595,40:0x55b535,41:0x55b54b,42:0x55b595,44:0x55b5ad,48:0x55b5cc,49:0x55b5e2,50:0x55b621,52:0x55b639,54:0x55b658,56:0x55b6d7,59:0x55b288,60:0x55b703,62:0x55b721,72:0x55b739};self.assertEqual(actual,expected);self.assertEqual(targets[24],0x55b32e)
 def test_source_pinned_default_child_bindings(self):
  expected={0x720:0x4f58e0,0x384:0x4b6530,0x740:0x4f5a70,0x6b8:0x4f4990,0x398:0x4fa790,0x744:0x4f5ba0,0x6e8:0x4f50f0,0x748:0x4f5c40,0x6d0:0x4f4c10,0x654:0x4f3cb0,0x678:0x4f4120,0x6e0:0x4f4f80}
  for slot,address in expected.items():self.assertEqual(struct.unpack('<I',self.read(0x5b88c0+slot,4))[0],address)
