import os,unittest,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original resources required')
class State13Evidence(unittest.TestCase):
 def test_complete_body_eh_and_child_slots(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();a=NativeBreedStartupValuesTests();e=a.exe
  read=lambda x,n:e.get_data(x-0x400000,n)
  for address,size,digest in [(0x5075a0,0x94d,'6f47b662f5d2b59de4f7e3147676202fb5f2888e7246a91cd64b90dc694f3564'),(0x59d830,0x32,'39a2d28b6b6c70b2dcd62bc04b1aa5b53d03b03c4695785a32ea71d0b0786c2a'),(0x48ad00,0x1e,'091ed9c8065fd0edceed3f65b440a4b468dfbc90429259642f4c276ffe9f07f2')]:self.assertEqual(hashlib.sha256(read(address,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',read(0x5be158+4,4))[0],0x5075a0)
  self.assertEqual(struct.unpack('<18I',read(0x5e1ba0,72)),(0x19930520,5,0x5e1bc0,0,0,0,0,0,0xffffffff,0x59d830,0,0x59d838,0xffffffff,0x59d840,0xffffffff,0x59d848,0xffffffff,0x59d850))
  self.assertEqual(read(0x4cfe80,7),bytes.fromhex('8b81f43e0000c3'))
  self.assertEqual(read(0x480a60,8),bytes.fromhex('c6811530000001c3'))
  self.assertEqual(struct.unpack('<I',read(0x5bace4+0x14,4))[0],0x4e79e0)
  self.assertEqual(read(0x4e79e0,15),bytes.fromhex('8a816408000084c0750532c0c20800'))
  self.assertEqual(read(0x4c1c60,23),bytes.fromhex('8b4424046aff5150b910a86600e88ec20000b001c20800'))
  for row,p,_ in a.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in [(0x73c,0x4cfe80),(0xbc,0x480a60)]:
    address=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];code=p.get_data(address-0x10000000,6)
    self.assertEqual(code[:2],b'\xff\x25',row['name']);self.assertEqual(a.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target,row['name'])
