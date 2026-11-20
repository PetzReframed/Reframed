import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class WeatherSpriteEvidence(unittest.TestCase):
 def test_complete_base_and_maker_constructors(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();a=evidence.NativeBreedStartupValuesTests()
  for address,size,digest in [(5181040, 494, '270b386278eb2666df996f38fa43978ca221e0ae806d2355e00230b604ab7568'),(5182448, 494, 'da642a3cb71ef254c49ef97267bc66c83cbcdebf1053237a91dccd00340c5a07'),(5179744, 230, 'b900b6cf39401b56359b371dacb3d1475b43ef379ea9329c0c4cb10d851b9742'), (5181872, 243, '540b9f5a9f107cf13df6b0c85aae68778b8e0761a8f3170919baea364f2cd445'), (5180464, 255, 'dd6b57dd0a36236c9ab73412aa53ad936e52e4918ad4b29e81ab428406454e6a')]:self.assertEqual(hashlib.sha256(a.exe.get_data(address-0x400000,size)).hexdigest(),digest)
  for table,offset in [(0x5bdc84,0x3c88),(0x5bd930,0x3c90)]:self.assertEqual(struct.unpack('<ii',a.exe.get_data(table-0x400000,8)),(-0x130,offset-0x130))

 def test_maker_and_particle_scene_slots(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();a=evidence.NativeBreedStartupValuesTests()
  for table in [0x5bd990,0x5bd63c,0x5bcc40,0x5bcf94,0x5b64c8]:
   for slot,target in [(0x68,0x420c90),(0x1fc,0x4a7e70),(0x200,0x4a7ef0),(0x28,0x420c10),(0x44,0x420840),(0x48,0x4207b0),(0x4c,0x4a7d00),(0x160,0x420620),(0x208,0x4a83a0),(0x228,0x420970),(0x22c,0x4209a0)]:self.assertEqual(struct.unpack('<I',a.exe.get_data(table+slot-0x400000,4))[0],target)
