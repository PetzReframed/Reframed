"""Missing original-byte evidence only; no executable/gameplay run."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class GiftSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  root=Path(os.environ['PETZ_GAME_DIR']);cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
  cls.images={}
  for name,digest in [('Petz 5.exe','908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'),('Resource/Area/Arabia.env','2fb85d035cd03e9f726e352b93f74701a840df33407f3d59a82095ea8aa31809')]:
   raw=(root/name).read_bytes();assert hashlib.sha256(raw).hexdigest()==digest;cls.images[name]=pefile.PE(data=raw)
 def rows(self,name,address,size):
  p=self.images[name];return [(i.address,i.mnemonic+' '+i.op_str) for i in self.md.disasm(p.get_data(address-p.OPTIONAL_HEADER.ImageBase,size),address)]
 def test_original_inherited_save_flag_chain(self):
  exe='Petz 5.exe';shell=self.rows(exe,0x4a2dc0,0xd0);toy=self.rows(exe,0x4eb7d0,0xba)
  self.assertIn((0x4a2e24,'call 0x4eb7d0'),shell);self.assertIn((0x4eb839,'call 0x4a6700'),toy)
  self.assertEqual(self.rows(exe,0x4a68f1,7),[(0x4a68f1,'mov byte ptr [esi + 0x366a], 1')])
  self.assertFalse(any('0x366a' in text for _,text in shell+toy))
  self.assertTrue(any(text.startswith('ret') for _,text in shell));self.assertTrue(any(text.startswith('ret') for _,text in toy))
  p=self.images[exe];self.assertEqual(struct.unpack('<I',p.get_data(0x5b31c8-0x400000+0x178,4))[0],0x420680)
  self.assertEqual(p.get_data(0x420680-0x400000,7),bytes.fromhex('8a816a360000c3'))
 def test_original_complete_attachment_argument_order(self):
  rows=self.rows('Resource/Area/Arabia.env',0x10001e35,0x44)
  self.assertEqual([text for _,text in rows],['mov edx, dword ptr [esi]','push ebx','push 1','mov ecx, esi','call dword ptr [edx + 0x2d8]','mov ecx, dword ptr [0x10004490]','push -1','push esi','call dword ptr [0x1000448c]','mov ebp, dword ptr [edi]','push ebx','push 1','push ebx','push -1','push ebx','push 3','mov ecx, edi','call dword ptr [ebp + 0xe8]','push eax','push esi','mov ecx, edi','call dword ptr [ebp + 0x394]','mov eax, dword ptr [esi]','push edi','mov ecx, esi','call dword ptr [eax + 0x274]'])
  self.assertEqual(self.rows('Resource/Area/Arabia.env',0x10001e04,2),[(0x10001e04,'xor ebx, ebx')])
  # GetBall consumes only its top argument (RET4), not the preceding zero.
  exe=self.images['Petz 5.exe']
  for table in [0x5b88c0,0x5b7e28,0x5b92d8]:
   self.assertEqual(struct.unpack('<I',exe.get_data(table-0x400000+0xe8,4))[0],0x57d6d0)
   self.assertEqual(struct.unpack('<I',exe.get_data(table-0x400000+0x394,4))[0],0x4b6c90)
  self.assertEqual([(a,t) for a,t in self.rows('Petz 5.exe',0x57d6d0,42) if t.startswith('ret')],[(0x57d6e9,'ret 4'),(0x57d6f7,'ret 4')])
  self.assertEqual([(a,t) for a,t in self.rows('Petz 5.exe',0x4b6c90,578) if t.startswith('ret')],[(0x4b6eba,'ret 0x1c'),(0x4b6ecf,'ret 0x1c')])
  stack=[];registers={'ebx':0,'eax':'ball','esi':'gift'}
  for address,text in rows:
   if address<0x10001e51:continue
   if text.startswith('push '):
    op=text[5:];stack.append(registers[op] if op in registers else int(op,0))
   elif text=='call dword ptr [ebp + 0xe8]':self.assertEqual(stack.pop(),3)
   elif text=='call dword ptr [ebp + 0x394]':
    self.assertEqual(list(reversed(stack)),['gift','ball',0,-1,0,1,0]);break

 def test_original_detach_precedes_remove_and_link_reset(self):
  rows=dict(self.rows('Resource/Area/Arabia.env',0x10002180,0x8c))
  for address,text in [(0x1000218f,'push 0x29a'),(0x10002194,'push 5'),(0x10002196,'call dword ptr [eax + 0x3a0]'),(0x100021a2,'push 1'),(0x100021a6,'call dword ptr [edx + 0x6c]'),(0x100021d5,'mov dword ptr [eax + 0xc], 0'),(0x100021dc,'mov byte ptr [esi + 0xc84], 0'),(0x100021f9,'push 0x85d')]:self.assertEqual(rows[address],text)

if __name__=='__main__':unittest.main()
