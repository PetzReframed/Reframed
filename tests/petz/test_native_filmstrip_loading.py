import os
import unittest
from hashlib import sha256
from tests.petz import test_native_breed_startup_values as evidence


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original executable')
class FilmstripLoadingEvidence(unittest.TestCase):
    def test_complete_loader_parser_static_initializer_and_growth(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe = evidence.NativeBreedStartupValuesTests.exe
        for start, end, digest in [
            (0x434c40, 0x434fbc, 'f7b9e390f41919b8fa08d77582368e22ff34b7400a7aa5c7f374d4dd08677c55'),
            (0x4346d0, 0x4347f5, 'bb83a63c6e7bcffdacfab1df63ad5ded1e5369ff42801c8ec13aa595eb870156'),
            (0x4345d0, 0x4345e6, '8dbe2467517bc7d62f813ce9930f1d34a3a443a0a2ad1d5cd32d75a3215cf1ad'),
            (0x4d6840, 0x4d685c, '6edc82fbe16e1099bfaf00d2ae161bcaa808f7a19c8986c858c1ae2882ea9887'),
            (0x434070, 0x4340fa, '8ac7d632a585d226f62abd08b0784c27ff8a51a44f306427a5ec98739c1f16a2'),
        ]:
            self.assertEqual(sha256(exe.get_data(start - 0x400000, end - start)).hexdigest(), digest)
