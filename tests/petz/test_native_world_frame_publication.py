import os
import unittest
from hashlib import sha256
from tests.petz import test_native_breed_startup_values as evidence


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original executable')
class WorldFramePublicationEvidence(unittest.TestCase):
    def test_complete_coordinator_and_region_access_bodies(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe = evidence.NativeBreedStartupValuesTests.exe
        for start, end, digest in [
            (0x48e350, 0x48eb38, '7c305e00c102ab75532ce78392eba82cacc0cfd7adbffd478a9282e16a41fab5'),
            (0x48d440, 0x48d457, 'b57cb4622f0becf44ff45e7b0bcd7b1abe60ba12cb2c62674aa8d2f76703da61'),
            (0x48d460, 0x48d483, '122fa7fbe5ccb0b338a467a7fd09558d4a866c873c21ed15dcdef2ef49f0ad2c'),
        ]:
            self.assertEqual(sha256(exe.get_data(start - 0x400000, end - start)).hexdigest(), digest)
        self.assertEqual(exe.get_data(0x1a9594, 4), bytes.fromhex('0000803f'))
        self.assertEqual(exe.get_data(0x2443bc, 4), bytes.fromhex('0000803f'))

    def test_complete_brightness_body_levels_and_jump_table(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe = evidence.NativeBreedStartupValuesTests.exe
        for start, size, digest in [
            (0x43e770, 0x1d4, '1afaf1c9864fa539ba6cde154fedbf94addbacebc15410888a2c44fd5af8fe81'),
            (0x63e448, 0x24, '1898718e29d8aae1b68ad977926b73caed66b974b5d8ed7479db42d7903d35ec'),
            (0x43e944, 0x24, 'f595b8aa3a6f28ca3520a1acc970dc412a9160ccd47e4452922a2df0a0be2126'),
        ]:
            self.assertEqual(sha256(exe.get_data(start - 0x400000, size)).hexdigest(), digest)
