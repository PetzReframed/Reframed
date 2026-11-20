from hashlib import sha256
import os
from pathlib import Path
import unittest
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for native evidence')
class NativePetInternalsDestructionTests(unittest.TestCase):
    def test_complete_bodies_and_exception_map(self):
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        self.assertEqual(sha256(pe.data).hexdigest(),
                         '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        for address, size, digest in [
            (0x4cff20, 402, '8827c37dd1774e0f1f7490d4a9095384b6ae865d9fc68259b0fb43f4ae712945'),
            (0x4cfd10, 129, '540a20e1c98f18a6149a36765943f0f1345c811d4863fc39aa9a4bdc9e5f912b'),
            (0x4e99e0, 60, 'cbf86965313101018cf82500475f87ca4bca2329fde0c4889ab06b6bad59ff6a'),
            (0x5deb38, 104, 'ad0ac5e4f2ce4015da7aee12ad451bcefd14a20ea0394f5cd508453e083451a7'),
            (0x59aa50, 126, 'b7a13575e12b3d12071c5893a38ff002c00f828e520383e2226f42aafe691070'),
        ]:
            offset = pe.rva_offset(address - 0x400000, size)
            self.assertEqual(sha256(pe.data[offset:offset + size]).hexdigest(), digest, hex(address))
