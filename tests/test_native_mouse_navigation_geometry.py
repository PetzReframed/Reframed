import hashlib, math, os, struct, unittest
from pathlib import Path

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original game required')
class MouseNavigationSource(unittest.TestCase):
 def test_full_methods_normalization_tables_and_slots(self):
  import pefile
  path=Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'
  self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(str(path),fast_load=True); data=lambda a,n:pe.get_data(a-0x400000,n)
  for start,end,digest in [(0x52cfe0,0x52d07a,'6358037472bbe9f12bc0aebb2266f8cc9ee47672b24c8cacb1965e3e01bfc31d'),(0x52d1a0,0x52d347,'cbd1a9cffe5aada3f3000970fd75d5a003cbdef172ba413968a0fe7caf65ee09'),(0x490910,0x4909f2,'b1973a15ddcf627fc64f5688293aa431093088a10d643af7a0838cfd9f74e33e'),(0x490590,0x490700,'af5cc69bd92e741143c373979e095e273921feb571f5c9d559f2474f41c61aae'),(0x490e50,0x490e67,'676126f1fcf8d0c2995465fc3ffcb1fbaa352c28d5721a796cf56ac50ed805f4')]:
   self.assertEqual(hashlib.sha256(data(start,end-start)).hexdigest(),digest)
  for slot,target in [(0x490,0x52cfe0),(0x498,0x52d1a0),(0xcc,0x47f630)]:self.assertEqual(struct.unpack('<I',data(0x5b7124+slot,4))[0],target)
  for address,value in [(0x5ab4d8,math.pi),(0x5ab4e8,2*math.pi),(0x5ab4f0,1/128)]:self.assertEqual(data(address,8),struct.pack('<d',value))
