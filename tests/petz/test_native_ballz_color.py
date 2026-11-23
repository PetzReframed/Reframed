"""Original Ballz color mutation, texture ownership and PaintBall selection."""
import hashlib,os,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class BallzColorSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  path=Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'
  raw=path.read_bytes();assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.exe=pefile.PE(data=raw);cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,start,end):return {i.address:f'{i.mnemonic} {i.op_str}'.strip()for i in self.md.disasm(self.exe.get_data(start-0x400000,end-start),start)}
 def test_complete_original_bodies(self):
  for start,end,digest in [
   (0x457190,0x4572eb,'266849b22ab2b5fd4c6a8aad30f3b354074f501f9cf59e8a4261a4c9a6dd1e0a'),
   (0x4573e0,0x4574d6,'cebe462b8a38a61e11716848e8b935ede4d265090500097263c2e3dd5231871c'),
   (0x457580,0x4575a3,'ee1aaf087903cd522c51d9ea1d4515b7cf9b29718631741e8dac93709ba50b02'),
   (0x4580c0,0x4582e1,'86c15d70c9b034ed741e2b5a98ad18b07776d1c66cde9ea2974bb6bb8a71dde6'),
   (0x4783f0,0x4783f6,'103c8e8f2c67d40ae19a57278377ec4ca48b525da4beff59a8efbdfb1285b967')]:
   with self.subTest(address=hex(start)):
    raw=self.exe.get_data(start-0x400000,end-start);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest)
    last=list(self.md.disasm(raw,start))[-1];self.assertEqual(last.mnemonic,'ret');self.assertEqual(last.address+last.size,end)
 def test_protection_and_texture_ownership_order(self):
  a=self.asm(0x457190,0x4572eb)
  for address,text in {0x4571a5:'cmp ecx, 0x13',0x4571ae:'cmp ecx, 0x14',0x4571cd:'call 0x4783f0',0x4571d6:'call 0x4783f0',0x4571db:'mov cl, byte ptr [eax + 0x2b]',0x457216:'mov eax, dword ptr [ecx]',0x45721a:'call dword ptr [eax]',0x457250:'call 0x42b4f0',0x45728c:'call 0x45b3a0',0x4572c7:'call 0x42b4f0',0x4572df:'mov dword ptr [eax + ebx*4 + 0xd7d4], ecx'}.items():self.assertEqual(a[address],text)
  self.assertEqual(self.asm(0x4783f0,0x4783f6)[0x4783f0],'mov eax, dword ptr [0x668a80]')
 def test_original_miss_loop_never_decrements_its_paint_offset(self):
  a=self.asm(0x4580c0,0x4582e1)
  for address,text in {0x4580c0:'sub esp, 0x38',0x45813a:'shl ecx, 4',0x458143:'mov dword ptr [esp + 0x1c], ecx',0x458294:'mov eax, dword ptr [esp + 0x4c]',0x458298:'dec eax',0x458299:'mov dword ptr [esp + 0x4c], eax',0x45829f:'mov ecx, dword ptr [esp + 0x1c]',0x4582ab:'jmp 0x45814b'}.items():self.assertEqual(a[address],text)
  # Once saved, the row offset is only read on the entire miss back-edge.
  self.assertEqual([(address,text)for address,text in a.items()if 0x45814b<=address<=0x4582ab and '[esp + 0x1c]'in text],[(0x45829f,'mov ecx, dword ptr [esp + 0x1c]')])
 def test_picker_pose_and_paint_geometry_use_original_calls(self):
  a=self.asm(0x4580c0,0x4582e1)
  for address,text in {0x4580de:'call 0x457d00',0x458107:'call 0x4564b0',0x4581c0:'call 0x474640',0x4581eb:'call 0x456070',0x458236:'call 0x456170',0x458254:'call 0x456070',0x458268:'call 0x4748d0',0x4582b0:'mov eax, dword ptr [edi + 0x48]'}.items():self.assertEqual(a[address],text)

if __name__=='__main__':unittest.main()
