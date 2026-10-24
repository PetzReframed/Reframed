import hashlib,os,struct,unittest
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original game required')
class EditorCustomSceneSource(unittest.TestCase):
 def test_complete_factory_initializer_vector_helpers_and_unwind(self):
  import pefile
  path=Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Editor.env'
  self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba')
  pe=pefile.PE(str(path));data=lambda a,n:pe.get_data(a-0x10000000,n)
  for start,end,digest in [(0x1000bdc0,0x1000be33,'74faab96dda2bbdb07bca8420ae7b391730d74fd15360a7ce35d39acb57df5a2'),(0x1000be40,0x1000c00a,'6efda925eac60d5621a6136401fbf7c3bc65be6a38322c1b0f4e3e7074ea8179'),(0x10019110,0x10019147,'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0'),(0x10019150,0x100191a8,'d62fa72d9994d956137cf0761c646bd28bd47902a977a8ae282022446051ae23'),(0x1001b8f0,0x1001b930,'86719824865236708fb6c5866e0f91ade8e15bb1e286ee7b29a831f310142378'),(0x10022220,0x10022278,'09d8f0e0f76644b2fb6989ae587f3be8721d985c4e8124b9fb717b4a03e0c1f2')]:self.assertEqual(hashlib.sha256(data(start,end-start)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',data(0x100202dc+0x98,4))[0],0x1000bdc0)
  self.assertEqual(struct.unpack('<I',data(0x100202dc+0x138,4))[0],0x1000be40)
 def test_complete_surface_constructor_and_copy_setter(self):
  import pefile
  path=Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'
  self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(str(path))
  for start,end,digest in [(0x4eaee0,0x4eafed,'19500c11b0b0ef81372929ecbbb99ff409bbf8d6f4cb52506079463594137a23'),(0x4eb230,0x4eb325,'b89bc4bfcdac100b245695f2855ec74df4b5cce74a961072ad0e852700603dfa')]:self.assertEqual(hashlib.sha256(pe.get_data(start-0x400000,end-start)).hexdigest(),digest)
  # Missing constructor inputs are allocated, then copied into fresh owned
  # buffers. The constructor returns immediately without freeing the inputs.
  for address,target in [(0x4eaf26,0x463ff0),(0x4eaf5a,0x463ff0),(0x4eaf90,0x463ff0),(0x4eafdc,0x4eb230),(0x4eb276,0x463ff0),(0x4eb2be,0x463ff0),(0x4eb2fe,0x463ff0)]:
   instruction=pe.get_data(address-0x400000,5);self.assertEqual(instruction[0],0xe8);self.assertEqual(address+5+struct.unpack('<i',instruction[1:])[0],target)
  self.assertEqual(pe.get_data(0x4eafe1-0x400000,12),bytes.fromhex('8bc65f5e5d5b83c408c21800'))
