import os,unittest,hashlib,re
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeBannerParserTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab';cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_whole_body_format_and_children(self):
  body=self.read(0x4b40d0,570);self.assertEqual(hashlib.sha256(body).hexdigest(),'38806c04c64d8da9719d22840fe9ccc0f7baab9b8026e8c6c4909ad82c5cde40')
  ins=list(Cs(CS_ARCH_X86,CS_MODE_32).disasm(body,0x4b40d0));self.assertEqual([i.op_str for i in ins if i.mnemonic=='call'],['dword ptr [0x5a739c]','dword ptr [0x5a73c8]','0x4783f0','dword ptr [0x5a7524]','0x4098f0','0x463ff0','0x406510'])
  expected=b'%[^\t]\t%[^\t]\t'+b'\t'.join([b'%d']*14);self.assertEqual(self.read(0x648210,len(expected)+1).split(b'\0')[0],expected)
 def test_stack_scanset_and_atoi_offsets_and_record_copies(self):
  # Sixteen output pointers plus format+input =72 bytes pushed.
  # sscanf output1 lea[esp+5c] after56bytes =>original24; output2
  # lea[esp+15c] after52bytes =>original128. atoi[esp+6c]-72=24.
  registers={}; pushed=[]; depth=0
  for ins in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x4b412d,0x7d),0x4b412d):
   if ins.mnemonic=='lea':
    match=re.fullmatch(r'(eax|ecx|edx), \[esp \+ (0x[0-9a-f]+)\]',ins.op_str)
    if match:registers[match[1]]=int(match[2],16)-depth
   if ins.mnemonic=='push':pushed.append(registers[ins.op_str]);depth+=4
  self.assertEqual(list(reversed(pushed)),[0x24,0x128]+list(range(0x22c,0x264,4)))
  self.assertEqual(self.read(0x4b419c,8).hex(),'8d84245c01000052')
  self.assertEqual(self.read(0x4b41a4,6).hex(),'8d4c245c5051')
  self.assertEqual(self.read(0x4b41c5,11).hex(),'8d44246c50ff15c8735a00')
  self.assertEqual(self.read(0x4b41d9,5).hex(),'6800080000')
  self.assertEqual(self.read(0x4b42da,5).hex(),'b990000000')
  self.assertEqual(self.read(0x4b42e3,5).hex(),'b990000000')
if __name__=='__main__':unittest.main()
