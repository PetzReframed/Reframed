import os
import unittest
from hashlib import sha256
from tests import test_native_breed_startup_values as evidence


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original executable')
class NativePetRegistryEvidence(unittest.TestCase):
    def test_complete_constructors_and_zero_capacity_crt_callers(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe = evidence.NativeBreedStartupValuesTests.exe
        for start, end, digest in [
            (0x4dc510, 0x4dc545, 'cbeb604b6290f2a068748e0b63ecaa9f6396245fbe85d2dda01e08f8cf61fc34'),
            (0x48d270, 0x48d29b, '5bccead4b5616385932eed417dbc23018146ff1b01d547088fd0cca79c2c13c0'),
            (0x4d74e0, 0x4d74f8, '508a74eaa518b49ccd12eee1e30160053e913514c1dfa7c01c3f4e9d84cc54da'),
            (0x4d7520, 0x4d7538, 'dd509872e8b80bedfa00f6af25df16c035d1068e8d30febe3f9c2c414296a828'),
            (0x482160, 0x48217a, 'de71b7856041bdaab81596c11532506815fc3000ea762bcafe04344dcfc18b36'),
            (0x4e99e0, 0x4e9a1c, 'cbf86965313101018cf82500475f87ca4bca2329fde0c4889ab06b6bad59ff6a'),
            (0x4d7500, 0x4d751f, '074af42fc9b6a2614c67855159ed2f24a31024d855d99b7f2c43b6927b47bc3c'),
            (0x4d7540, 0x4d755f, '24d54bf19cc15e3460f81d45a87e61427d114f19d7b083db7ac7d34c7610a83a'),
            (0x5a79ec, 0x5a79fc, '41c8557d792c01a4d555bc66ca2170b32b503834fd7b782f40a3e5ec88c19542'),
        ]:
            self.assertEqual(sha256(exe.get_data(start - 0x400000, end - start)).hexdigest(), digest)
        # The population routine scans adopted saves; this registry is not the
        # installed cat/dog catalog whose descriptor vector starts at66a598.
        self.assertEqual(exe.get_data(0x63beac - 0x400000, 6), b'*.pet\0')
        self.assertEqual(exe.get_data(0x64906c - 0x400000, 15), b'\\Adopted Petz\\\0')


if __name__ == '__main__':
    unittest.main()
