from hashlib import sha256
import os
from pathlib import Path
import unittest
from server.petz.assets import PeFile


class NativeApplicationActivationTests(unittest.TestCase):
    @unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for native evidence')
    def test_complete_activation_device_and_focus_volume_bodies(self):
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        self.assertEqual(sha256(pe.data).hexdigest(),
                         '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        for address, size, digest in [
            (0x404450, 358, 'da75803b9c282cbeea62109f8bc01b6fe112532164e943b5f02d5cbc13a9c7f8'),
            (0x52e6a0, 28, '8ac3d5f371b91ec0bc78498a239dd7a12cbf7e360f9078199cae0f3764a4bf87'),
            (0x48c840, 12, 'e236ccdad2f1de9dcad729a135198f16346bd048491c5fb251cef5ab011c3086'),
            (0x4312a0, 208, '583d7052765c40bde807510d928a089c3639d7ec3b00123fbc97798072a39501'),
        ]:
            offset = pe.rva_offset(address - 0x400000, size)
            self.assertEqual(sha256(pe.data[offset:offset + size]).hexdigest(), digest, hex(address))
