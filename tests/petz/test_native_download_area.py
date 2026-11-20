import os
import struct
import unittest
from hashlib import sha256
from tests.petz import test_native_breed_startup_values as evidence


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original executable')
class NativeDownloadAreaEvidence(unittest.TestCase):
    def test_complete_constructor_initialization_and_native_unwind_bodies(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe = evidence.NativeBreedStartupValuesTests.exe
        for address, length, digest in [
            (0x4b0290, 250, 'abe34146991039bb91005a5a28187b87509a518c541661cbfebab9f9b8294afe'),
            (0x4635d0, 18, 'c2ec99039d76d653a9858fedce3cfe996eccd11a86a2f2d85e7c95a6cb07fe88'),
            (0x4635f0, 10, '6b6c2eea1eda4156b825c5bdccf4fd0158a86fc269a1557d96b08cb394a8ee5c'),
            (0x4afae0, 345, 'd9c3ce36652a686a43d83bcfb8a126332adfd309e0406c9074a9fa10b76c24d4'),
            (0x4b0060, 0x225, 'c42f84f42d754e0da19d14d971876000317b19baecab718057afc09164b6f89d'),
            (0x4ad5d0, 433, '5690b2bd68a410285b09ddf40ea55811cf2858cabb03c45b1f02b54db0e49a44'),
            (0x48b9b0, 54, '0bf850e6c6e05a91124d391998c56c944316619578f6b2cd63207b4602122c72'),
            (0x48ba10, 122, '6742cbbcbedf2fb7e8cb68999f95fb7c5b019d851022f704bef1390e24e0a384'),
            (0x599030, 57, '9fbd7e92fb9eaa1b77d8c7b3b6d30ae0928ee294d991e1805fb0fbd20c67f752'),
        ]:
            self.assertEqual(sha256(exe.get_data(address - 0x400000, length)).hexdigest(), digest)
        self.assertEqual(struct.unpack('<ii', exe.get_data(0x1b5bb4, 8)), (-4, 0xc68))
        for offset, target in [(0xc, 0x4c15d0), (0x34, 0x4aeb10), (0x4c, 0x4ae6e0), (0xf4, 0x4098f0)]:
            self.assertEqual(struct.unpack('<I', exe.get_data(0x1b5a7c + offset, 4))[0], target)

if __name__ == '__main__':
    unittest.main()
