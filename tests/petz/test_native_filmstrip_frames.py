import os
import unittest
from hashlib import sha256
from tests.petz import test_native_breed_startup_values as evidence


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original executable')
class NativeFilmstripFrameEvidence(unittest.TestCase):
    def test_complete_metadata_bodies_and_crt_comparison(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe = evidence.NativeBreedStartupValuesTests.exe
        for start, end, digest in [
            (0x435010, 0x435074, '1104d6be3bd56b8565519213969a794caa506bae2303b2163f85f6f652ab153b'),
            (0x435080, 0x435193, '165b8d9a454a0a8e672a9961f0b10188798e79d2ebc8d21047152e39508f0ba1'),
            (0x4391e0, 0x439307, 'd2c479d800e8e114314afc91401d5d2170c05bf188345cac0eac1e824f8dc777'),
            (0x43a8f0, 0x43a931, '9bc75f06a172f16984d3d45d1af276c9f3f3071d69de11aaeb7a355b33e02ffe'),
            (0x434fe0, 0x435003, 'e8a51345564f427e976fe61c1415c86cbfc2a9b2b1bf81829c3f38c279bff5ed'),
            (0x4354d0, 0x43553a, '8731174cc63a05c432069f4a9836cfbf61f86191dc5464055f02bd128ac406e0'),
            (0x434600, 0x434676, '3b5679ba58e833eb172fc664001662d8356dc49e7e2564599c132a822259099a'),
        ]:
            self.assertEqual(sha256(exe.get_data(start - 0x400000, end - start)).hexdigest(), digest)
        imports = {i.address: i.name for lib in exe.DIRECTORY_ENTRY_IMPORT for i in lib.imports}
        self.assertEqual(imports[0x5a7350], b'_stricmp')
