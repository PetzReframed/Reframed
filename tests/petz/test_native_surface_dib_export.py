import os,struct,unittest
from pathlib import Path
from hashlib import sha256
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class SurfaceDibExportEvidence(unittest.TestCase):
 def test_complete_export_catch_unwind_and_platform_imports(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  for a,n,h in [(0x440a60,0x212,'735cb27a50809eb759bae76fd036281d4c9035658fa6f8aac007db16df750b02'),(0x5d9488,32,'770b8d42d5b7ce28e34311bcce7b8a2a0b713b85eb3b7dbde2498be56c4263f7'),(0x5d94a8,24,'59380b4fdfe88768be44503e4b50afe3fa739cd3c305b8274ef74a378b0102b0'),(0x5d94c0,20,'c25618ce4a1648028e4b5d0502f56ca50e3151998521dfd9d382e03fde6419a0'),(0x5d94d8,16,'07b399f83f5d4648ad3b8a8cc27d434f4e304bd04c43cf47cc0768656234cc9a'),(0x595b30,21,'50f529c92bc9d933f548bebcfdd6e324e99a6944db076628e23a3822c55e3d41')]:self.assertEqual(sha256(read(a,n)).hexdigest(),h)
  self.assertEqual(struct.unpack('<6i',read(0x5d94a8,24)),(-1,0,0,0x595b30,-1,0))
  self.assertEqual(struct.unpack('<5I',read(0x5d94c0,20)),(0,1,2,1,0x5d94d8));self.assertEqual(struct.unpack('<4I',read(0x5d94d8,16)),(0,0,0,0x440c4b))
  imports={i.address:i.name for e in p.DIRECTORY_ENTRY_IMPORT for i in e.imports}
  for a,name in [(0x5a71b0,b'GlobalAlloc'),(0x5a71b4,b'GlobalLock'),(0x5a71ac,b'GlobalUnlock')]:self.assertEqual(imports[a],name)
  code={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(read(0x440a60,0x212),0x440a60)}
  for a,target in [(0x440abc,'0x4641c0'),(0x440afb,'0x464330'),(0x440b19,'0x43e970')]:self.assertEqual(code[a],('call',target))
  self.assertEqual(code[0x440b36],('push','0x42'));self.assertEqual(code[0x440c01],('mov','esi, dword ptr [eax + 0x94]'));self.assertEqual(code[0x440c2a],('call','dword ptr [edx]'));self.assertEqual(code[0x440c30],('call','dword ptr [0x5a71ac]'));self.assertEqual(code[0x440c6c],('mov','eax, 0x440c18'))
