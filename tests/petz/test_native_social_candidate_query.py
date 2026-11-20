import os
import struct
import unittest
from hashlib import sha256
from tests.petz import test_native_breed_startup_values as evidence


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original executable')
class NativeSocialCandidateQueryEvidence(unittest.TestCase):
    def test_complete_query_vector_helpers_and_native_unwind_map(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe = evidence.NativeBreedStartupValuesTests.exe
        for start, end, digest in [
            (0x4b9970, 0x4b9b55, '1e29ab64f76e9b7d33cdb621e0051e5f8a5820c3192b47bcb3ddc3ce3fd2b074'),
            (0x4b9b60, 0x4b9b9d, '1917003e193b719e4bd748546fd5cb0f533e53abe9ca9e28bec9e7879f0d8ae9'),
            (0x4b9ba0, 0x4b9caa, '639472f12a38cfc74761893c6d54f6864e91b6d8fedac1eb0ed4eab23d9fe22c'),
            (0x4b9460, 0x4b94ad, '737a423303cf51a20c55a5a06c92761663e49810ea8dc47f3994a59c6116a7ba'),
            (0x4eaa20, 0x4eaa48, '7ebbbfd57d0e3864bc67d99d5e9d2377f47c82765f68322860ca6b73eb0646f8'),
            (0x599850, 0x599868, '454230a481f0fdc846dd380b4b5f3f301ef6cdfb2fa952244ae386d048317afa'),
            (0x5dd888, 0x5dd8a8, 'acd35c8861dc2c61bc9817600f2e5d0302c5e8916a4d3b9c840c406a5b18ef26'),
            (0x5dd8a8, 0x5dd8c0, 'c007c2bbec088d018e25787bc716adb42409fe66d0c4af5d5bb97faac242a527'),
        ]:
            self.assertEqual(sha256(exe.get_data(start - 0x400000, end - start)).hexdigest(), digest)
        self.assertEqual(struct.unpack('<iIiIiI', exe.get_data(0x5dd8a8 - 0x400000, 24)),
                         (-1, 0x599850, 0, 0x599858, 0, 0x599860))
        # Native query is cdecl with no fifth-argument read; caller retires that
        # separate reference after the call. Pin its five pushes and cleanup.
        self.assertEqual(exe.get_data(0x577239 - 0x400000, 0x57725c - 0x577239).hex(),
                         '8b0d20a86600508d442464558d542424505251c68424ac00000007e81727f4ff83c414')


if __name__ == '__main__':
    unittest.main()
