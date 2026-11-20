from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for native evidence')
class NativePetManagerDestructionTests(unittest.TestCase):
    def test_complete_manager_and_token_destructors(self):
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        self.assertEqual(sha256(pe.data).hexdigest(),
                         '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        def read(address, size):
            offset = pe.rva_offset(address - 0x400000, size)
            return pe.data[offset:offset + size]
        for address, size, digest in [
            (0x51b3d0, 314, '2637a69e701ec3ecb522a82543959bca95c512a412cb15ceed263cf754050719'),
            (0x51b3b0, 30, 'cb2b9a740e54ae270f0fcf6a6645d7183d7434e3d05323d17b1b44b2d5941007'),
            (0x5e5060, 56, '634e72b84d302cd34b3967463722739273595901685841a99c3e74468772f6bc'),
            (0x5a0550, 33, '40ba644ada868d53d7a904e1f8fe3e0204332c21c640b47367c86fd76b44dd27'),
            (0x4ff420, 68, '1d46645395092868085d1658146352137accab0090e1274af1e7463ef60f8928'),
            (0x4ff400, 30, '5bbd2edc3af32429bae203d94409a12c30d9185683c6014d93fa608f315de115'),
            (0x577a80, 34, 'ede4a45a65a814618fa028bcc7a3559ceba9aa17174bf58bde106a23deadd470'),
            (0x577a60, 30, '402ed78502f75123297f59fa228492bebc6cd4104436177b569999fc4656e096'),
            (0x4d1250, 32, '10c10a97aca4fa14be7eee14f3991ba2fa2dc163af683583a2cc531652cd26c4'),
            (0x4cfc70, 30, 'a47ef5840c85e7428eb4c1bce2aad2a63a1a2012420477ee6a6d8a87a6ba0300'),
            (0x51aaf0, 83, 'bded42f3161ba6deb2d3e0258ad6e9059403424e89a2934fc268ade69cfaca6e'),
        ]:
            self.assertEqual(sha256(read(address, size)).hexdigest(), digest, hex(address))
        for table, target in [(0x5bf1ec, 0x51b3b0), (0x5be078, 0x4ff400), (0x5bf66c, 0x577a60),
                              (0x5b8804, 0x4d1250), (0x5be06c, 0x4cfc70)]:
            self.assertEqual(struct.unpack('<I', read(table, 4))[0], target)


if __name__ == '__main__':
    unittest.main()
