import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PhenotypeConstructionEvidence(unittest.TestCase):
 def test_complete_constructor_and_export(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x48a2c0,245)).hexdigest(),'33f7388dd9fda19243e9105d79119a0331ff0d7be17fef830a31608301668fcc')
  exports={e.name:e.address+0x400000 for e in p.DIRECTORY_ENTRY_EXPORT.symbols};self.assertEqual(exports[b'??0XPhenotype@@QAE@XZ'],0x48a2c0)
  code={i.address:(i.mnemonic,i.op_str)for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(read(0x48a2c0,245),0x48a2c0)}
  for a,w in {0x48a2db:('lea','esi, [ecx + 0x64]'),0x48a2fa:('mov','dword ptr [ecx + 0x74], 1'),0x48a301:('call','0x463ff0'),0x48a31c:('mov','dword ptr [edi], 0x5a9530'),0x48a331:('call','0x463ff0'),0x48a33c:('mov','dword ptr [edi], 0x5aaa58'),0x48a346:('mov','ebp, dword ptr [esi + 0xc]'),0x48a385:('call','dword ptr [edx + 4]'),0x48a388:('inc','dword ptr [edi + 0xc]')}.items():self.assertEqual(code[a],w)
 def test_complete_three_stage_unwind_and_handler_map(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x5970f0,40)).hexdigest(),'258309c3dd4f2280b31da12b6390ab143db569597a8a1e0f3befcda8775086a0')
  self.assertEqual(hashlib.sha256(read(0x5dab18,56)).hexdigest(),'dcb627017e7a43a6d0d6ffe98b3c3d7bdea02d2d27ea8391d0281d67971d248e')
  self.assertEqual([struct.unpack('<iI',read(0x5dab38+8*i,8))for i in range(3)],[(-1,0x5970f0),(0,0x5970fb),(1,0x597106)])
