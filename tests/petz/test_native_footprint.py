import os
import struct
import unittest
from hashlib import sha256
from pathlib import Path
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original game')
class FootprintEvidence(unittest.TestCase):
    def setUp(self):
        self.pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_bodies_and_scalar_deleting_destructor(self):
        for start, end, digest in [
            (0x4e8140, 0x4e8209, 'c3afde74b8cdd80a806143ad4e185c3f63ccdb56132f367e525f1dcbdbc9861f'),
            (0x4e8220, 0x4e835e, 'd10bb10aa58e3dc76f55eb839bccabf4a6187fdee11d98b1522309641a72276e'),
            (0x4e8360, 0x4e83a9, '689b78f630021eee807ed70dbef0050d2f8f326e5b44c69f024ac8bfdcceb29f'),
            (0x4eadc0, 0x4eadf0, 'e479addbb93ccee46ca84536abfc918f7a334c93a611eb5ac53e59d18fd4bd4b'),
            (0x4e85f0, 0x4e85f5, 'fb70783fb30cc2d1ee629831bf9ef1b10fa8b70e21035ef8a833d6dd7808f730'),
        ]:
            self.assertEqual(sha256(self.read(start, end-start)).hexdigest(), digest)

    def test_inherited_virtuals_and_shared_head_offsets(self):
        for slot, address in [(0,0x4eadc0),(0x10,0x4b2670),(0x14,0x4b2670),(0x18,0x4b2670),
                              (0x28,0x420c10),(0x2c,0x4a8040),(0x34,0x48d490),(0x38,0x4a80a0),
                              (0x4c,0x4a7d00),(0x50,0x47e770),(0x68,0x420c90),(0x6c,0x4a85e0),
                              (0x70,0x48d230),(0x74,0x4ac7e0),(0x120,0x47e700),(0x188,0x4e8210),
                              (0x18c,0x4206c0),(0x1ac,0x4ad580),(0x1b4,0x4a7940),
                              (0x1f4,0x4a6e00),(0x1f8,0x4a7f70),(0x1fc,0x4a7e70),(0x200,0x4a7ef0)]:
            self.assertEqual(struct.unpack('<I',self.read(0x5bb078+slot,4))[0],address)
        self.assertEqual(struct.unpack('<III',self.read(0x5bb044,12)),(0x4a7070,0x4a7500,0x4e8360))
        self.assertEqual(struct.unpack('<iiii',self.read(0x5bb350,16)),(-4,0x82c,-0x130,0x3b30))
        self.assertEqual(self.read(0x4e8210,5),bytes.fromhex('66b8cd00c3'))
        for address, text in [(0x64ad14,b'Foot\0'),(0x64acf4,b'\\Art\\Sprites\\Foot\\Foot_%s.spr\0'),(0x64acec,b'FootA\0')]:
            self.assertEqual(self.read(address,len(text)),text)
        self.assertEqual(self.read(0x658824,1),b'\0')
