from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for native evidence')
class NativeStateMachineDestructionTests(unittest.TestCase):
    def test_complete_bodies_wrappers_and_owner_call(self):
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        self.assertEqual(sha256(pe.data).hexdigest(),
                         '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        def read(address, size):
            offset = pe.rva_offset(address - 0x400000, size)
            return pe.data[offset:offset + size]
        for address, size, digest in [
            (0x48fbf0, 37, '870c6a3eda9945e3d3772e34b8acb0793320ffc3a92d65581bbfb4078fd637a7'),
            (0x48fbb0, 57, '1073d3837ff48e376cf47063f24c3271eafcce7194b8c083998cf65069d9b99a'),
            (0x4d0d30, 44, 'a3724d05f9a9568c19d4e0718e9e63e515e8002f3f4d776b834fd66a9953b3e1'),
            (0x4d0d10, 30, '1fb2009503fdae84b1d4bf4d95f0a94a7a63b4aedba47468793d61194acb8d22'),
        ]:
            self.assertEqual(sha256(read(address, size)).hexdigest(), digest, hex(address))
        self.assertEqual(struct.unpack('<I', read(0x5ab4b4, 4))[0], 0x48fbb0)
        self.assertEqual(struct.unpack('<I', read(0x5b87d4, 4))[0], 0x4d0d10)
        self.assertEqual(read(0x4d07d1, 1), b'\xe8')
        self.assertEqual(0x4d07d6 + struct.unpack('<i', read(0x4d07d2, 4))[0], 0x48fbf0)


if __name__ == '__main__':
    unittest.main()
