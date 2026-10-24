import os,unittest,struct,hashlib
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PrimarySoundEvidence(unittest.TestCase):
 def test_primary_conditional_block_dispatches_both_operands_to_virtual11c(self):
  import pefile
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x82bdf,125)).hexdigest(),'80b25ef8d182711cc41dc5cf7054994194f427f63a296b9cefa0a201dc37eb76')
  self.assertEqual(p.get_data(0x82c35,6),bytes.fromhex('ff921c010000'))
  self.assertEqual(p.get_data(0x82c4f,6),bytes.fromhex('ff921c010000'))
  self.assertEqual(hashlib.sha256(p.get_data(0x17e250,77)).hexdigest(),'ce4f47fdfdf520f8a99528a6e911e350c20d372405cc91d8f365763b1321cf49')
  self.assertEqual(p.get_data(0x17e269,9),bytes.fromhex('8b503033c985d20f94'))
 def test_all_seventeen_sound_opcodes_take_original_complete_sound_dispatch(self):
  import pefile
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for opcode in range(0x43,0x54):
   index=p.get_data(0x85450+opcode,1)[0];self.assertEqual(struct.unpack('<I',p.get_data(0x85360+4*index,4))[0],0x484905)
  self.assertEqual(hashlib.sha256(p.get_data(0x84905,42)).hexdigest(),'fb8570cd387a28067ac3850c9a64e691abe0ba7e07ae78cc3db52ab1ee432a9f')
  self.assertEqual(hashlib.sha256(p.get_data(0x85550,753)).hexdigest(),'faefb34b196b7c52bce6116c4523cfac679b34b3d35faa00ba659b2a2b726347')
