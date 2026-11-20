import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original executable required')
class WeatherDestructionEvidence(unittest.TestCase):
    def test_complete_bodies_and_scalar_wrappers(self):
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        read = lambda address, size: exe.get_data(address - 0x400000, size)
        for address, size, digest in [
            (0x4f0d30, 0x29, '4cf392d1b7257af8c619f799ebaf383702b64e97c276b9d74eca617f805a312d'),
            (0x4f0d60, 0x105, '25ce24b76661102800c948e83b31fb8b42d4c79fac5e846486e806cbd87ab641'),
            (0x4f12b0, 0x29, 'bcac3e78e8a6c5c60ca90f2a37007d56ee1b03a8cc9f36430abb9588754aad71'),
            (0x4f12e0, 0x105, '6a356c071a5aefd681b0fa51b338994815edfe2675e9ed316be63e2e77d20401'),
            (0x4f0aa0, 0x8f, '8e42d1df72c9098752066eddf8479948eb92739107d75677594439494a4db33f'),
            (0x4f04c0, 0x29, 'd03008489d44bc2b66b673b3041977e7569c451b995bff5050bd18e52b6a5d44'),
            (0x4f04f0, 0x61, '3e6a3a10de90ef0c0ebd3fc9bb4aff8a5754515f4adf54929b4b2c499b933b29'),
            (0x4f0790, 0x29, '3a5e4b26be92ee783f53a8de8e8f785c934946006a0997c7394896d5df7f106b'),
            (0x4f07c0, 0x61, '847645e4ae30fcc132d21b2525e925af13b616a40a651302c7fef6280bdc7a59'),
        ]:
            self.assertEqual(hashlib.sha256(read(address, size)).hexdigest(), digest)
        for table, target in [(0x5bd990, 0x4f12b0), (0x5bd63c, 0x4f0d30),
                              (0x5bcc40, 0x4f04c0), (0x5bcf94, 0x4f0790)]:
            self.assertEqual(struct.unpack('<I', read(table, 4))[0], target)
        # Maker failure during child deletion unwinds WeatherMaker; failure
        # during vector release unwinds Alpo. Both states terminate at -1.
        self.assertEqual(read(0x5e0738, 16), bytes.fromhex('ffffffff60c65900ffffffff68c65900'))
        self.assertEqual(read(0x5e07b8, 16), bytes.fromhex('ffffffffd0c65900ffffffffd8c65900'))
        self.assertEqual(read(0x5e06e8, 8), bytes.fromhex('ffffffff10c65900'))
