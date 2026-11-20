import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class GiveGiftSoloEvidence(unittest.TestCase):
 def test_complete_executor_descriptor_name_table_and_capture_order(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  p=pefile.PE(data=raw);r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<4I',r(0x5be204,16)),(0x50f110,0x53e1e0,0x50f0b0,0x53daa0))
  self.assertEqual(r(0x650dcc,13),b'giveGiftSolo\0')
  body=r(0x53e1e0,566);self.assertEqual(hashlib.sha256(body).hexdigest(),'78531415492f54924f2d842bf4cd68efcdb3c4adaf1325af34c2bfa3ef9e00b8')
  self.assertEqual(struct.unpack('<4I',r(0x53e418,16)),(0x53e2f5,0x53e302,0x53e347,0x53e35a))
  c={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(body,0x53e1e0)}
  for a,w in {0x53e205:('mov','eax, dword ptr [esi + 0x34]'),0x53e208:('mov','byte ptr [esi + 0x139], 1'),0x53e266:('cmp','edx, 0x32'),0x53e26b:('mov','dword ptr [esi + 0x3c], 3'),0x53e2cd:('mov','eax, dword ptr [edi + 0x330c]'),0x53e2d3:('mov','ecx, dword ptr [esi + 0x14]'),0x53e322:('call','0x4783f0'),0x53e379:('lea','ecx, [esi + 0x48]'),0x53e3c4:('mov','eax, dword ptr [esi + 0x24]'),0x53e40a:('mov','dword ptr [esi + 0x98], ebx'),0x53e413:('ret','8')}.items():self.assertEqual(c[a],w)
