import os
import unittest
from hashlib import sha256
from tests.petz import test_native_breed_startup_values as evidence


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original executable')
class NativeWorldBackdropEvidence(unittest.TestCase):
    def test_complete_backdrop_surface_cleanup_and_exception_tables(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe = evidence.NativeBreedStartupValuesTests.exe
        for start, end, digest in [
            (0x48df40, 0x48e011, 'e5a2279860b2c595f29289ac19148f066f7cfd53f2ba337edb7736edc2bcf700'),
            (0x48e020, 0x48e039, 'ae92f532f47c3b2591a12436dc5df2f492ac96979cfab6655e452b8af23566c6'),
            (0x436ec0, 0x436eed, 'b8b22b9d58add1e18a3b48a0c17f6c2c1577590e172403869a88ed53fcaf9949'),
            (0x464250, 0x46426e, '2a7f1d10855618203f184eaa66bd36ea71bc1624ea9e8c2ffe39a782c366fd5c'),
            (0x464290, 0x46432b, '6302a5b983c79abc6579e626450fb17bcb794358b660e2eba94b0f213b55acce'),
            (0x43d890, 0x43d961, '3f95d96c30474a17cabb7ffdc0cb1ff739919c7814107e8d20f2ac96acba43d4'),
            (0x596180, 0x596193, '532648f0714d3b6bef257a4f7f2b1630d261a6e90ad73f41b87db4265650ac5e'),
            (0x5d9d38, 0x5d9d68, '547153048b80455ac00c8bbf3a42c5d49ccac51aa2ac1db22cbb4f5226c33834'),
            (0x5974b0, 0x5974bb, '1f7ecafac23964512aadec9b7ee6276b328df35d344b3924b8b2be9fde3b2a96'),
            (0x5daff8, 0x5db020, 'fb2924ccc87d3f360a0c79dff2621028c4e1aef62c49d2ef93aa9521727d1fea'),
            (0x469830, 0x469837, 'c027f00a1ecf4095dd6aa73cfc2c5267941151fa23dceed2978bb428612ceda8'),
        ]:
            self.assertEqual(sha256(exe.get_data(start - 0x400000, end - start)).hexdigest(), digest)


if __name__ == '__main__':
    unittest.main()
