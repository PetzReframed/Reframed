import os
import struct
import unittest
from hashlib import sha256
from pathlib import Path
from petz.assets import PeFile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original game')
class ErrorMessageEvidence(unittest.TestCase):
    def setUp(self):
        self.pe=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe')

    def read(self,address,size):
        offset=self.pe.rva_offset(address-0x400000,size)
        return self.pe.data[offset:offset+size]

    def test_complete_message_and_parameter_wrapper(self):
        for first,end,digest in [
            (0x401000,0x4011b1,'1b642d366eec0f991ef9b735e012c0bc0c478fc82dff97b3c8f53e94498990da'),
            (0x401380,0x401430,'2ba5384fb02465740b4c7e3d55bd4ebaa169db2425be40cf59d57670d045589d')]:
            self.assertEqual(sha256(self.read(first,end-first)).hexdigest(),digest)
        self.assertEqual(self.read(0x401000,6),bytes.fromhex('81ec000b0000'))
        self.assertEqual(self.read(0x401065,6),bytes.fromhex('8b3524755a00'))
        for address in [0x40106c,0x40108f,0x4010b7]:
            self.assertEqual(self.read(address,2),bytes.fromhex('ffd6'))
        self.assertEqual(self.read(0x401152,3),bytes.fromhex('80cc20'))
        self.assertEqual(self.read(0x401161,6),bytes.fromhex('ff1520755a00'))

    def test_original_save_error_strings(self):
        for identifier,expected in [(0x15a0,"Can't Save Petz"),(0x1589,'Sorry:  '),
                                    (0x1612,"Can't save %s to disk.  You may need more space on your hard disk.")]:
            data=self.pe.get('6',str(identifier//16+1));offset=0
            for index in range(identifier%16+1):
                length=struct.unpack_from('<H',data,offset)[0];offset+=2
                text=data[offset:offset+2*length].decode('utf-16le');offset+=2*length
            self.assertEqual(text,expected)

    def test_shutdown_fixed_wrapper(self):
        self.assertEqual(sha256(self.read(0x4011c0,26)).hexdigest(),'51020acf57fb5524f1851ac7c38517f299ae15bd3c4a2138cd331e8726736b30')
        self.assertEqual(self.read(0x4011c0,17),bytes.fromhex('6a016810000400687d150000687c150000'))
