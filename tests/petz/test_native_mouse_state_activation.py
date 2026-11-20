import hashlib,os,struct,unittest
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original game required')
class MouseActivationSource(unittest.TestCase):
 def test_adoption_area_mouse_and_cockroach_gates_import_actual_false_body(self):
  import pefile
  root=Path(os.environ['PETZ_GAME_DIR']);path=root/'Resource/Area/Adoption Center.env';self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6')
  area=pefile.PE(str(path));exe=pefile.PE(str(root/'Petz 5.exe'));imports={i.address:i for d in area.DIRECTORY_ENTRY_IMPORT for i in d.imports};exports={i.ordinal:i.address+0x400000 for i in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for slot,thunk,iat in [(0xe4,0x1000434c,0x10005414),(0xe8,0x10004346,0x10005410)]:
   self.assertEqual(struct.unpack('<I',area.get_data(0x5cc0+slot,4))[0],thunk);self.assertEqual(area.get_data(thunk-0x10000000,6),b'\xff\x25'+struct.pack('<I',iat));self.assertEqual(exports[imports[iat].ordinal],0x4b2670)
  self.assertEqual(exe.get_data(0xb2670,3),bytes.fromhex('32c0c3'))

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
  for slot,target in [(0x68,0x420c90),(0x18c,0x4206c0)]:self.assertEqual(struct.unpack('<I',data(0x5b7124+slot,4))[0],target)
  self.assertEqual(data(0x420c90,7),bytes.fromhex('8a81c8010000c3'))
  self.assertEqual(data(0x4206c0,14),bytes.fromhex('8b4424048b8481c43a0000c20400'))
  for slot,target in [(0x318,0x4b5130),(0x348,0x4b57e0),(0x34c,0x4b58b0),(0x350,0x4b5910),(0x364,0x4b5e80),(0x368,0x4b5ed0)]:self.assertEqual(struct.unpack('<I',data(0x5b7124+slot,4))[0],target)
  self.assertEqual(struct.unpack('<I',data(0x5b70bc+8,4))[0],0x45b580)
  self.assertEqual(data(0x45b580,4),bytes.fromhex('8b4104c3'))
  for slot,target in [(0x4b0,0x4cc2f0),(0x2b8,0x420b90)]:self.assertEqual(struct.unpack('<I',data(0x5b7124+slot,4))[0],target)
  self.assertEqual(hashlib.sha256(data(0x4cc2f0,109)).hexdigest(),'f8b1ab6c0b9f41d0bf5dde0a8549e74224fff50812ffc7e293a4a35a0368ae1a')
  self.assertEqual(hashlib.sha256(data(0x420b90,31)).hexdigest(),'11283bf46193a66e2586befb6d8e2cb6619007f64abe88160e4837a97864b0fb')
  self.assertEqual(data(0x5a89e8,8),struct.pack('<d',0.01))
  self.assertEqual(data(0x5a9540,8),struct.pack('<d',1.0))

  for start,end,digest in [(0x52d350,0x52dda9,"cf0e4ac568b52d96db2ad682bee618f10706de5dfe0ac837e0ec8523f26d1f17"),(0x52ddb0,0x52de48,"585ac03d2f28fdc81163ced35e742875d05bd09540eef97e8dc257c4d9bfed1f"),(0x52e480,0x52e4a0,"ef2b9d9833ec135c2d15e56e150104ce11a985119cdfaa5af6604095ff2071e2"),(0x4caeb0,0x4caed6,"2168ba8b03d47d1578f4d04305a0dff05a750f2a6ae1a75cf4444c4e262c0ec1")]:self.assertEqual(hashlib.sha256(data(start,end-start)).hexdigest(),digest)
  for slot,target in [(0x49c,0x52d350),(0x4b4,0x4caeb0)]:self.assertEqual(struct.unpack("<I",data(0x5b7124+slot,4))[0],target)

  self.assertEqual(struct.unpack("<I",data(0x5b7124+0x84,4))[0],0x47e820)

  for slot,target in [(0xc4,0x480cb0),(0xc8,0x480ba0)]:self.assertEqual(struct.unpack("<I",data(0x5b7124+slot,4))[0],target)

  self.assertEqual(struct.unpack("<I",data(0x5b7124+0x21c,4))[0],0x420960)
  self.assertEqual(data(0x420960,7),bytes.fromhex("8b81383c0000c3"))

  # Canonical inherited Character pickup and its actual Mouse child defaults.
  for slot,target in [(0x394,0x4b6c90),(0x354,0x4b59e0),(0x358,0x4b5b60),(0x328,0x4b5490),(0x100,0x420d10),(0x3a0,0x4b6ee0),(0xfc,0x47f200),(0x104,0x47f3a0),(0x220,0x4a86e0),(0x280,0x420b60),(0x288,0x420b80),(0x2b0,0x4cfdc0),(0x48,0x4207b0),(0x4c,0x4a7d00)]:self.assertEqual(struct.unpack("<I",data(0x5b7124+slot,4))[0],target)
  for slot in [0x28,0x2c]:self.assertEqual(struct.unpack("<I",data(0x5b70f0+slot,4))[0],0x4a7e00)
