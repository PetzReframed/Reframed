import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class ChaseFlirtEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def instructions(self,a,n):return{i.address:(i.mnemonic,i.op_str)for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(self.read(a,n),a)}
 def test_complete_bodies_and_registry_bindings(self):
  for a,n,t,h in [(0x539e30,133,0x5be344,'5c4b4646012302d100e05878bcbe3863f014f4b1f1f9154ac1c1b1f0effaab6a'),(0x5561d0,754,0x5beb48,'3f4816c65038b90b6f6156776dfd6ff3c2c16a487a64aa5ece2832fda61275d6')]:
   self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),h);self.assertEqual(struct.unpack('<I',self.read(t+4,4))[0],a)
  goal=self.instructions(0x539e30,133)
  for a,w in {0x539e53:('mov','byte ptr [esi + 0x139], 1'),0x539e72:('mov','byte ptr [esi + 0x138], 0'),0x539e79:('mov','dword ptr [esi + 0x44], 0xe'),0x539e8e:('cmp','dword ptr [eax + 4], 0xd'),0x539e94:('mov','eax, dword ptr [eax + 0x28]'),0x539e97:('mov','ecx, dword ptr [esi + 0x28]'),0x539eae:('mov','dword ptr [esi + 0x68], ecx')}.items():self.assertEqual(goal[a],w)
 def test_all_phase_slots_and_complete_dispatch_data(self):
  self.assertEqual(hashlib.sha256(self.read(0x5564c4,65)).hexdigest(),'68eeb95b86dc84c161b16ccf8d4eb7e13da5d3cb25c6f3da2f3ca35eda46fec2')
  table=struct.unpack('<11I',self.read(0x5564c4,44));actual=[table[i]for i in self.read(0x5564f0,21)]
  handlers={0:0x556220,4:0x55622c,8:0x5562bb,9:0x5562d3,10:0x556319,12:0x55632d,16:0x5563c0,17:0x5563f7,18:0x55643d,20:0x556475}
  self.assertEqual(actual,[handlers.get(i,0x556255)for i in range(21)])
 def test_peer_thresholds_saved_argument_and_live_capture_order(self):
  c=self.instructions(0x5561d0,754)
  for a,w in {0x5561fc:('mov','dword ptr [esp + 0x10], ebx'),0x5562eb:('cmp','dword ptr [eax + 0x78], 0x10'),0x55640f:('cmp','dword ptr [eax + 0x78], 0x20'),0x556377:('push','0x1f'),0x556379:('push','8'),0x55637b:('push','0x1b'),0x55638e:('call','0x490a30'),0x556393:('mov','edx, dword ptr [esi]'),0x556398:('mov','dword ptr [esi + 0x3d80], eax'),0x5563b6:('mov','ebx, dword ptr [esp + 0x14]'),0x5563e9:('cmp','ebx, dword ptr [edi + 4]'),0x556280:('cmp','dword ptr [eax + 0x44], 0x4b'),0x556480:('mov','edi, dword ptr [eax + 0x14]'),0x556483:('mov','ebx, dword ptr [esi]'),0x55648c:('call','0x4eace0')}.items():self.assertEqual(c[a],w)
