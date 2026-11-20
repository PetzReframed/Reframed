import os
import unittest
from hashlib import sha256
from tests.petz import test_native_breed_startup_values as evidence


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original executable')
class BreedFrameLoadingEvidence(unittest.TestCase):
    def test_complete_loader_constructor_and_path_helpers(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe = evidence.NativeBreedStartupValuesTests.exe
        for start, end, digest in [
            (0x4534e0, 0x45352a, '5a6bb8fb47a657827371d6a22e672cfad862fc8bea4f72e3af766a3e9980f48f'),
            (0x453070, 0x453264, 'e3b91a221d3eae7ece51e44438a1881a6731fe0b5639cab194b42f1dd118a661'),
            (0x452af0, 0x452bd0, 'a1d41583e49a44d13efb0d1d4f63d6341aca808372bf5319e3a46d3bd87bd1a9'),
            (0x4904f0, 0x490531, 'dd5fdd9ebfedf06d358661619bdce4eb17d36d39355f6065fa02dd4620edee2d'),
            (0x490320, 0x490399, '7e246966b227b2adf796e446d54da59929070cc48036b7549bc007176cac1775'),
        ]:
            self.assertEqual(sha256(exe.get_data(start - 0x400000, end - start)).hexdigest(), digest)
