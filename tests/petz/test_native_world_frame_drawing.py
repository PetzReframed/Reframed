import os
import unittest
from hashlib import sha256
from tests.petz import test_native_breed_startup_values as evidence


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original executable')
class WorldFrameDrawingEvidence(unittest.TestCase):
    def test_complete_background_and_buffer_copy_bodies(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe = evidence.NativeBreedStartupValuesTests.exe
        for start, end, digest in [
            (0x48e040, 0x48e224, '851ee83cb75b862d59be90a7eb1f59473ea38b52cd50a21b523e9f99ac87da35'),
            (0x48e230, 0x48e273, 'd466cbed35c8207f8ff72e9cfb6951ee5f802ecd28d6540a3022a23c08212c29'),
            (0x48f780, 0x48f99d, '67c4bd7c535781c58baceded0b796e8a41ce8bbcf8f8c1d962c31afd02921d5f'),
            (0x43e970, 0x43ebcf, '1e4a667c3d7221051e1fb6a570ab6e8b635bd2c85bf3ced68ccd21b450092daf'),
            (0x469800, 0x469824, '356c13a4ee62888bb12d9eb76dc870c56910f8128ed2bdc0c12515c6d9245691'),
            (0x469840, 0x469851, '65096e449b2e0b4262ecf6990517ddfe7086013620be6d89040616c1d6224b18'),
            (0x43f230, 0x43f500, '25ab9e48d0e4ab9b27ffe126afdfd44c1fafea6ecce45bfd0fba210ae55edd7f'),
        ]:
            self.assertEqual(sha256(exe.get_data(start - 0x400000, end - start)).hexdigest(), digest)
