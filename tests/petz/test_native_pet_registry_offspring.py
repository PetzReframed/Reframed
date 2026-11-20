import os,unittest,hashlib
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePetRegistryOffspringTests(unittest.TestCase):
 def test_complete_offspring_path_builder_and_timestamp_growth(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  for a,n,digest in [(0x4d96ac,363,'5e4827b518ad04f6aec44374133b461fc25e948b1b5d315df693862255ffa388'),(0x4c9140,73,'dc954fa66a56874267e1b5d7c8bf8730afec6f8133bd466e11ef68396e6c08f5'),(0x48fae0,159,'c44acf12fc1d299945d3a7cd7bfe13d1d2001a3fa4ae1524e30590575474a130')]:self.assertEqual(hashlib.sha256(read(a,n)).hexdigest(),digest)
  for a,text in [(0x6492a4,b'.dog'),(0x64929c,b'.cat'),(0x6490b4,b'\\Resource\\Dogz\\'),(0x6490a4,b'\\Resource\\Catz\\'),(0x63fac4,b'%s%s%s')]:self.assertEqual(read(a,len(text)+1),text+b'\0')
  imports={x.address:x.name for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports};self.assertEqual(imports[0x5a7324],b'sprintf')
 def test_native_child_ancestry_copy_and_startup_duplicate_guid_repair(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x4d9190,567)).hexdigest(),'c4ca0863cffaa1e72e133532692ee105a62abad5fbec8807c21c2663ac735886')
  dis=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
  rows={i.address:(i.mnemonic,i.op_str) for i in dis.disasm(read(0x4d9190,567),0x4d9190)}
  for address,expected in {0x4d91aa:('mov','ebp, dword ptr [0x5a743c]'),0x4d91cc:('call','ebp'),0x4d91ef:('call','dword ptr [0x5a7150]'),0x4d9204:('jge','0x4d9311'),0x4d9223:('call','0x46cfa0'),0x4d9313:('call','0x46cfa0'),0x4d931e:('mov','edx, dword ptr [ecx + 0x5bbb4]'),0x4d9326:('add','edx, 0x1c'),0x4d937e:('mov','dl, byte ptr [ecx + 0x5bbb2]'),0x4d9399:('mov','ecx, dword ptr [ecx + edx - 4]'),0x4d93a2:('mov','eax, dword ptr [edx + 0x5bbb4]')}.items():self.assertEqual(rows[address],expected)
  self.assertIn('0x4d9190',[i.op_str for i in dis.disasm(read(0x4d96ac,363),0x4d96ac) if i.mnemonic=='call'])
  clone={i.address:(i.mnemonic,i.op_str) for i in dis.disasm(read(0x4eee00,281),0x4eee00)}
  self.assertEqual(clone[0x4eee22],('lea','ecx, [ebp + 0x1c]'));self.assertEqual(clone[0x4eee28],('lea','edx, [ebx + 0x1c]'))
  self.assertEqual([clone[a] for a in [0x4eee2e,0x4eee33,0x4eee39,0x4eee3f]],[('mov','dword ptr [edx], esi'),('mov','dword ptr [edx + 4], esi'),('mov','dword ptr [edx + 8], esi'),('mov','dword ptr [edx + 0xc], ecx')])
