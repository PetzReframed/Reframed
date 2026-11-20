import unittest,os,hashlib
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original EXE')
class PetSaveBitmapEvidence(unittest.TestCase):
 def test_complete_construction_destruction_read_and_conversion_bodies(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));c=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
  for a,n,digest in[(0x45f5b0,16,'9d20fb9737545d0eeb198c79dc5d325beabd6d570a4058d3f1e7f4a887df0403'),(0x45f5c0,45,'9d038d2f314f9f7f46caeb8bb21daf97df4333a29dd751bce68b04e3f34cbab9'),(0x45f720,258,'4625a9e225aa49bea42845e0dbe69450641fa3c87c0b68ab84489facccc23f11'),(0x43d290,190,'818a307fcd1b43ee2b0529ee98d207c007e87e0d355f1ac463274f1dfba7ec9c'),(0x43d430,182,'66d2469204e0c46fe0f7f32b6d917f463ea1159c873899733ccef5d4c2a74aed'),(0x460070,89,'6cf5b3c8eabe93f5a31e0d774af19ad40459036d374f0f73b0862f71183fe75e')]:
   body=p.get_data(a-0x400000,n);self.assertEqual(hashlib.sha256(body).hexdigest(),digest);self.assertEqual(list(c.disasm(body,a))[-1].mnemonic,'ret')
  imports={i.address:i.name for e in p.DIRECTORY_ENTRY_IMPORT for i in e.imports}
  for address,name in[(0x5a7184,b'GlobalSize'),(0x5a7500,b'LoadCursorA'),(0x5a74b8,b'SetCursor'),(0x5a7060,b'CreateDIBitmap')]:self.assertEqual(imports[address],name)
  text=[(i.mnemonic,i.op_str) for i in c.disasm(p.get_data(0x5f720,258),0x45f720)]
  self.assertIn(('test','byte ptr [eax + edi + 8], 6'),text);self.assertIn(('push','0xf3'),text);self.assertIn(('push','0xfd'),text)
