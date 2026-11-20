import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePetzInfoDestructionTests(unittest.TestCase):
 def test_complete_destructor_wrappers_children_and_unwind(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  for a,n,digest in [
   (0x4d7d40,701,'3b8524986e9d95268a1849bfda0c7b2e528c46410e0954082cd8fd06b17796af'),(0x4d7d20,30,'3b3ede2891410f3a47f5a1e80aec24636f82b0fdc4d9ba86bf7f61dc5d782270'),(0x4d77b0,80,'6455bb8c55c81323f26ec42f822f2c602b0d5fee80610c3c4e5ac5b93fbb3dfa'),
   (0x4dc780,37,'9fdb21074e2089bd38775082c137d701a0f4c826d3166a873d6080561e7033ca'),(0x45f5c0,45,'9d038d2f314f9f7f46caeb8bb21daf97df4333a29dd751bce68b04e3f34cbab9'),(0x4b9e30,62,'cbf995a184735b34bba3fb35d42879e1a1ff0bcd0380cb958f3e9c1db41e6678'),
   (0x4ba0c0,30,'6bed80957dd9eab97c1303a3fa184b656fea2ad4b50f48d2556f96815b8601e7'),(0x4ba290,41,'63229acbf5d44c41924af0840cfebedaa0d1a7e4eafcbc41951671523770b42a'),(0x42c660,49,'d8383026480eb17ede73b726ac9c6e72c85ceec2c60a06bfed07a242e7388a1d'),
   (0x48ad00,30,'091ed9c8065fd0edceed3f65b440a4b468dfbc90429259642f4c276ffe9f07f2'),(0x59b240,169,'e3a1e5cf7f9c6c953f1ac7e8f2533e45ffc2abfd8f50d70aa1028ad82dffbaf0'),(0x5df380,80,'6ad719b4c43a932da5c3500c43ef19359e9b7529f391d202af83a831b2668ae7'),
   (0x4dc810,30,'e7e4e00aa476cf5812c4813e84ad35efb52449ff7c75046bbfaa0a7f4b8f3c8e'),(0x45b530,30,'4adb4782caa3aba3941233ab1c05b678afb66ea26792ab8e07be8c02bdf5f5e2')]:self.assertEqual(hashlib.sha256(read(a,n)).hexdigest(),digest,hex(a))
  self.assertEqual(struct.unpack('<I',read(0x5b9d90,4))[0],0x4d7d20)
  self.assertEqual(struct.unpack('<4I',read(0x5a79ec,16)),(0x406470,0x403300,0x4929b0,0x4098f0))
  self.assertEqual(struct.unpack('<III',read(0x5df360,12)),(0x19930520,10,0x5df380))
  imports={x.address:x.name for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports};self.assertEqual(imports[0x5a70bc],b'DeleteObject');self.assertEqual(imports[0x5a71d0],b'GlobalFree')
