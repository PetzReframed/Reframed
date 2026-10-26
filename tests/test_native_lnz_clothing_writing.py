import hashlib
import os
import struct
import unittest
from pathlib import Path
import pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class ClothingWritingEvidence(unittest.TestCase):
 def setUp(self):
  self.pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
 def read(self,address,size):
  return self.pe.get_data(address-0x400000,size)
 def test_complete_writer_bodies_and_scalar_id_getter(self):
  for address,size,digest in [(0x42acd0,170,'14d040cae3fe8534f2bc0b2b019c2653d59a080259602c522c1c34c20ddd763f'),(0x429ec0,317,'b4e7003ab03079fbf4668926f97241c58ce45ffea619aa41f0f3d805ae7fd417'),(0x46d940,3,'19d200194d49b34530548575f37a1bb4203ee60f18d42f0084e86b7a8c899faa')]:
   self.assertEqual(hashlib.sha256(self.read(address,size)).hexdigest(),digest,hex(address))
  self.assertEqual(self.read(0x46d940,3),bytes.fromhex('8b01c3'))
 def test_original_categories_headers_and_quote_delimiters(self):
  names=['Shirt','Pant','Sock_FrontL','Sock_FrontR','Sock_BackL','Sock_BackR','Tail','Hat','Hat2','NoseThing','NoseThing2','Glasses','EarringL','EarringR','EarringL2','EarringR2','Pant_Long']
  self.assertEqual(self.read(0x63bff0,4),bytes(4))
  for index,name in enumerate(names,1):
   address=struct.unpack('<I',self.read(0x63bff0+index*4,4))[0]
   self.assertEqual(self.read(address,len(name)+1),name.encode()+bytes(1))
  for address,value in [(0x63c31c,'[Adjust Clothing]'),(0x63c248,'[Flat Clothing]'),(0x63c238,'[Add Clothing]'),(0x63b064,' '),(0x63c314,' "'),(0x63c318,'" "')]:
   self.assertEqual(self.read(address,len(value)+1),value.encode()+bytes(1))
