import os,unittest,hashlib,struct
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeApplicationCommandTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab';cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_whole_processor_and_snapshot_constructor(self):
  for address,size,digest in [(0x402fb0,733,'c227d9076459e0720cc1e509c6cad44b3b130078918ff43c15c985a7d81edc05'),(0x4063f0,110,'ffa36746607a7615f3b1173f88668310abc75db6556056fc958453ba0679daf8'),(0x4064c0,67,'470241704ce524cad0ac646f73e03f5e3f8477b7c949de11511a918d74820071')]:self.assertEqual(hashlib.sha256(self.read(address,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<19I',self.read(0x403290,76)),(0x40301c,0x40302a,0x40303b,0x40304c,0x40305d,0x40306d,0x403111,0x40311b,0x403129,0x403129,0x40316c,0x40317d,0x403136,0x40318e,0x4031d4,0x403147,0x403162,0x403151,0x403233))
 def test_exception_states_reference_transfer_and_win32_handshake(self):
  self.assertEqual(struct.unpack('<6I',self.read(0x5d7b00,24)),(0xffffffff,0x594760,0,0x594768,0,0x594770))
  self.assertEqual(struct.unpack('<4I',self.read(0x5a76bc,16)),(0x406470,0x403300,0x4929b0,0x4098f0))
  ins=list(Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x594760,24),0x594760));self.assertEqual([i.op_str for i in ins if i.mnemonic=='jmp'],['0x482160','0x4acbf0','0x4acbf0'])
  imports={i.address:i.name for e in self.pe.DIRECTORY_ENTRY_IMPORT for i in e.imports}
  for address,name in [(0x5a7560,b'GetForegroundWindow'),(0x5a7564,b'SetForegroundWindow'),(0x5a7568,b'SendMessageA'),(0x5a755c,b'PostMessageA')]:self.assertEqual(imports[address],name)
 def test_exit_blocks_snapshot_iteration_before_fast_timer_tail(self):
  instructions={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x402fb0,733),0x402fb0)}
  for address,expected in [(0x403233,('mov','eax, dword ptr [eax + 8]')),(0x403236,('mov','ecx, 0x6587c0')),(0x40323b,('push','eax')),(0x40323c,('call','0x405240')),(0x40324d,('inc','ecx')),(0x40325b,('jl','0x403004')),(0x403272,('call','0x463fe0'))]:self.assertEqual(instructions[address],expected)
  timer={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x404310,307),0x404310)}
  self.assertEqual(timer[0x4043f0],('call','0x402fb0'))
  self.assertEqual(timer[0x404403],('mov','cl, byte ptr [eax + 0xb]'))
  self.assertEqual(timer[0x404417],('call','dword ptr [0x5a7614]'))
  self.assertEqual(timer[0x404438],('call','dword ptr [0x5a755c]'))
 def test_remaining_timer_child_is_original_photo_capture_workflow(self):
  self.assertEqual(hashlib.sha256(self.read(0x418900,0x919)).hexdigest(),'3ffa9c0a9eb47fc1f28610cb417bb5b631835dde8380ef4c49afc86376d85c82')
  self.assertEqual(self.read(0x63ba84,64).split(b'\0')[0],b'%s\\PetzPix\\petz%d.bmp')
  calls=[i.op_str for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x418900,0x919),0x418900) if i.mnemonic=='call']
  for target in ['0x41b6b0','0x48eb40','0x417920','0x43e220','0x43e3a0']:self.assertIn(target,calls)
if __name__=='__main__':unittest.main()
