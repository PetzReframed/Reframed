import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class WeatherParticleEvidence(unittest.TestCase):
 def test_complete_constructors_initializers_and_reset(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,n,h in [(0x4f0140,217,'917a3481eae2e337134b06f8d98957d3a623922ecde6d03c85298b996f4e8f3f'),(0x4f03c0,256,'0c3081e2d9f11587fc3f6cd0dd93be9ef9edf48c4bf04ff509c7778589a22e80'),(0x4f0690,256,'7e23f5ab8e9912f15c6fb1f922518be818cfe90e6e793d3a85ca928ef942747c'),(0x4f0560,301,'43ca13646bfa3867d98890307dd3601cbb280ca96c1585b6eb9f25ac5f219f95'),(0x4f0830,301,'839dd40b59697a3d4e47fa045eea9547383846231d984a50349919a6515d65a5'),(0x4f0390,37,'97a1ffcb0085497c16a660b8f15fc2c031515ff4f38bc8b61bf30d790108d482')]:self.assertEqual(sha256(e.get_data(a-0x400000,n)).hexdigest(),h)
  for root,init in [(0x5bcc40,0x4f0560),(0x5bcf94,0x4f0830)]:
   for offset,address in [(0x10,0x4b2670),(0x188,0x584210),(0x190,0x4206d0),(0x1f4,0x4a6e00),(0x2dc,init),(0x2e8,0x4f0390)]:self.assertEqual(struct.unpack('<I',e.get_data(root-0x400000+offset,4))[0],address)
  self.assertEqual(e.get_data(0x184210,5),bytes.fromhex('66b8d100c3'))
  imports={i.address:i.name for d in e.DIRECTORY_ENTRY_IMPORT for i in d.imports};self.assertEqual(imports[0x5a73a8],b'rand')
  ins={i.address:(i.mnemonic,i.op_str)for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(e.get_data(0xf0560,301),0x4f0560)}
  for a,expected in [(0x4f058b,('mov','edi, dword ptr [esi]')),(0x4f0591,('call','0x4c8f70')),(0x4f0599,('call','dword ptr [edi + 0x1f4]')),(0x4f0655,('mov','edx, dword ptr [esi]')),(0x4f0659,('call','dword ptr [edx + 0x2e8]'))]:self.assertEqual(ins[a],expected)

 def test_particle_host_rtti_and_inherited_save_are_exact(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  def u(a):return struct.unpack('<I',e.get_data(a-0x400000,4))[0]
  def name(a):return e.get_data(a-0x400000+8,80).split(b'\0')[0]
  for root,host,derived in [(0x5bcc40,0x5bcc0c,b'.?AVSprite_RainDrop@@'),(0x5bcf94,0x5bcf60,b'.?AVSprite_SnowFlake@@')]:
   col=u(host-4);self.assertEqual(u(col+4),0x3430);self.assertEqual(name(u(col+12)),derived)
   self.assertEqual(u(host+0x10),0x4c18d0)
   hierarchy=u(col+16);self.assertEqual(u(hierarchy+8),13)
   rows=[u(u(hierarchy+12)+i*4) for i in range(13)]
   names=[name(u(row)) for row in rows]
   self.assertNotIn(b'.?AVArea@@',names)
   for target,offset in [(b'.?AVAlpoSprite@@',0),(b'.?AVHost@@',0x3430)]:
    row=rows[names.index(target)];self.assertEqual(struct.unpack('<iii',e.get_data(row-0x400000+8,12)),(offset,-1,0))
