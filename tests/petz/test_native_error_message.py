import os
import struct
import unittest
from hashlib import sha256
from pathlib import Path
from server.petz.assets import PeFile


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

    def test_single_parameter_notice_frame_and_flag_capture_before_second_buffer_clear(self):
        for address,expected in [
            (0x401388,'83ec14'),                 # reserve the actual20-byte notice
            (0x4013a0,'a0d0876500'),             # capture deferred byte
            (0x4013aa,'c605a848640000'),         # then clear parameter2
            (0x4013d3,'8d4c2400'),               # source is the automatic frame
            (0x4013e2,'c744240406000000'),       # initialize only its first DWORD
            (0x4013ea,'e8914e0000'),             # queue406280 copies all20 bytes
            (0x4013ef,'8b15c0966600'),           # reload error after queue returns
            (0x401400,'83c414'),                # deferred return retires notice
            (0x401424,'e8d7fbffff'),             # modal401000 while notice lives
            (0x40142c,'83c414'),                # modal return retires notice
        ]:
            self.assertEqual(self.read(address,len(bytes.fromhex(expected))),bytes.fromhex(expected),hex(address))

    def test_shutdown_fixed_wrapper(self):
        self.assertEqual(sha256(self.read(0x4011c0,26)).hexdigest(),'51020acf57fb5524f1851ac7c38517f299ae15bd3c4a2138cd331e8726736b30')
        self.assertEqual(self.read(0x4011c0,17),bytes.fromhex('6a016810000400687d150000687c150000'))
