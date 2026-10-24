import hashlib,os,struct,unittest
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original game required')
class MouseActivationSource(unittest.TestCase):
 def test_complete_outer_states_and_embedded_transition(self):
  import pefile
  path=Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'
  self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(str(path)); data=lambda a,n:pe.get_data(a-0x400000,n)
  for start,end,digest in [(0x52ad30,0x52ad6c,'5446e3c35de0ec192e31e2a1553a050806256437595800566ffb4d565375fc7d'),(0x52bd30,0x52be32,'b1170baa74b3df39bcbeb6def024f47e4b1a7241734187eed3040ed74f2a58e6'),(0x52bbc0,0x52bd26,'d76a4fe271a97bf5a99654667c424dda4644363f40b6a4f9cac9f937ea136c78'),(0x4cbbd0,0x4cbc87,'17d40f954f2916a9a53e5f575a92ee0193ceb5bb406a2df54512e19fbb4b6ec3'),(0x4cbc90,0x4cbd9c,'7a9e1d463bd88d508084480ce9581a03d7d428e60a558736683899f3868f6622')]:
   self.assertEqual(hashlib.sha256(data(start,end-start)).hexdigest(),digest)
  for slot,target in [(0x448,0x52ad30),(0x44c,0x52bd30),(0x450,0x52bbc0),(0x46c,0x52ad70),(0x470,0x52b770),(0x474,0x52be40),(0x478,0x52c570),(0x47c,0x52ca10),(0x454,0x4cbde0),(0x458,0x4cc0b0),(0x480,0x52cb10)]:self.assertEqual(struct.unpack('<I',data(0x5b7124+slot,4))[0],target)
  self.assertEqual(struct.unpack('<I',data(0x5b70bc+0x14,4))[0],0x48fc20)
  self.assertEqual(hashlib.sha256(data(0x52ad70,0xa00)).hexdigest(),'d109534120c4b7e1c764b98833199ed211532d9daa3970864e9f826e3261ffae')
  self.assertEqual(data(0x5a11b8,5),bytes.fromhex('b8185c5e00'))
  self.assertEqual(struct.unpack('<III',data(0x5e5c18,12)),(0x19930520,13,0x5e5c38))
  for start,end,digest in [(0x5a1150,0x5a11c2,'bc1c1a0deb183df4c8d78c55e69b3d2be9af7e7dabff440ac74cc19809e58a84'),(0x5e5c38,0x5e5ca0,'f6b297c4f577a7d5eede33e8d02f8b8dd61e53ef0661ce9ce032a1a4cde57b01')]:self.assertEqual(hashlib.sha256(data(start,end-start)).hexdigest(),digest)
  for table in [0x5b590c,0x5b7c54]:
   for slot,target in [(0xe4,0x4b2670),(0xe8,0x4b2670),(0xd0,0x4ad550)]:self.assertEqual(struct.unpack('<I',data(table+slot,4))[0],target)
  self.assertEqual(data(0x4b2670,3),bytes.fromhex('32c0c3'))
  self.assertEqual(data(0x4ad550,7),bytes.fromhex('8d8180060000c3'))
