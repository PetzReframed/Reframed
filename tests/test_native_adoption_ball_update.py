import hashlib
import os
import struct
import unittest
from pathlib import Path

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class AdoptionBallUpdateEvidence(unittest.TestCase):
    def test_complete_yarn_and_ball_bodies_and_canonical_imports(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        module = pefile.PE(str(root / 'Resource/Toyz/Yarn Ball.toy'))
        exe = pefile.PE(str(root / 'Petz 5.exe'))
        self.assertEqual(hashlib.sha256(module.get_data(0x1460, 742)).hexdigest(),
                         'e8356e355a773e357508d725f2e11fcf18ba05765762ec6d28ec54dc08944494')
        for address, size, digest in [
            (0x492e80, 569, '1fd06aa4f8bf1d07085fd18e2c63872f8c10448bd797f58462679a8a53f5e8d3'),
            (0x48d490, 56, '5657505f02eaeab2d8653466acc035281552b18f6ac965928ee66a7ddcd52db4'),
            (0x420710, 37, 'c0716b36115974e34367fa7d5c8b5e421c263485a969208d2e5436b2e1fce8c5'),
            (0x420740, 37, '8e95fd84f1df9f3ec2f1df91bccd4d577ba95186e9fd12b327080453e70ec477'),
            (0x420960, 7, 'ccc9b9e13959f102fbdb05334998bec6492b80c7b4d386a395350a6303c6ab3b'),
            (0x420770, 7, '7020b567e8f0550473eac185840ab3c64cf8871cf1aaaaa82dfd21f130ee1fdd'),
        ]:
            self.assertEqual(hashlib.sha256(exe.get_data(address - 0x400000, size)).hexdigest(), digest)
        imports = {item.address: item for entry in module.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
        exports = {item.ordinal: 0x400000 + item.address for item in exe.DIRECTORY_ENTRY_EXPORT.symbols}

        def resolve(table, slot):
            target, = struct.unpack('<I', module.get_data(table + slot, 4))
            thunk = module.get_data(target - 0x10000000, 6)
            self.assertEqual(thunk[:2], b'\xff\x25')
            return exports[imports[struct.unpack('<I', thunk[2:])[0]].ordinal]

        self.assertEqual(resolve(0x346c, 0), 0x4a7070)
        self.assertEqual(resolve(0x346c, 4), 0x4a7500)
        self.assertEqual(struct.unpack('<I', module.get_data(0x3474, 4))[0], 0x10001460)
        self.assertEqual(exports[imports[0x1000336c].ordinal], 0x492e80)
        for slot, target in [(0x28, 0x420c10), (0x34, 0x48d490), (0x48, 0x4207b0),
                             (0x4c, 0x4a7d00), (0x21c, 0x420960), (0x228, 0x420970),
                             (0x1d0, 0x420710), (0x1d4, 0x420740), (0x1d8, 0x420770)]:
            self.assertEqual(resolve(0x34a0, slot), target)

    def test_ball_direction_constants_and_original_sequence_names(self):
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        for address, value in [(0x5abc50, 3), (0x5a9578, 0), (0x5a9570, .5), (0x5abc48, 5), (0x5abc40, -.5)]:
            self.assertEqual(struct.unpack('<d', exe.get_data(address - 0x400000, 8))[0], value)
        for address, name in [(0x64510c, b'UsedA'), (0x645114, b'UsedB'), (0x6450fc, b'UsedC'),
                              (0x645104, b'UsedD'), (0x6450ec, b'UsedE'), (0x6450f4, b'UsedF'),
                              (0x6450dc, b'UsedG'), (0x6450e4, b'UsedH')]:
            self.assertEqual(exe.get_data(address - 0x400000, 6), name + b'\0')

    def test_star_host_inherits_ball_without_yarn_history(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        module = pefile.PE(str(root / 'Resource/Toyz/Rubber Star Ball.toy'))
        exe = pefile.PE(str(root / 'Petz 5.exe'))
        imports = {item.address: item for entry in module.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
        exports = {item.ordinal: 0x400000 + item.address for item in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for slot, target in [(0, 0x4a7070), (4, 0x4a7500), (8, 0x492e80)]:
            pointer, = struct.unpack('<I', module.get_data(0x2468 + slot, 4))
            thunk = module.get_data(pointer - 0x10000000, 6)
            self.assertEqual(thunk[:2], b'\xff\x25')
            self.assertEqual(exports[imports[struct.unpack('<I', thunk[2:])[0]].ordinal], target)

    def test_all_four_toys_inherit_the_same_update_virtuals(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        exe = pefile.PE(str(root / 'Petz 5.exe'))
        exports = {item.ordinal: 0x400000 + item.address for item in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for name, table in [('Milk Bottle', 0x24dc), ('Bone', 0x24cc), ('Yarn Ball', 0x34a0), ('Rubber Star Ball', 0x249c)]:
            module = pefile.PE(str(root / f'Resource/Toyz/{name}.toy'))
            imports = {item.address: item for entry in module.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
            for slot, target in [(0x28, 0x420c10), (0x34, 0x48d490), (0x48, 0x4207b0),
                                 (0x4c, 0x4a7d00), (0x21c, 0x420960), (0x228, 0x420970),
                                 (0x1d0, 0x420710), (0x1d4, 0x420740), (0x1d8, 0x420770), (0x1f8, 0x4a7f70)]:
                pointer, = struct.unpack('<I', module.get_data(table + slot, 4))
                thunk = module.get_data(pointer - 0x10000000, 6)
                self.assertEqual(thunk[:2], b'\xff\x25')
                self.assertEqual(exports[imports[struct.unpack('<I', thunk[2:])[0]].ordinal], target)

    def test_static_initializer_copies_pi_into_the_direction_scale(self):
        # 492b30 is a CRT initializer-table entry; it copies the binary64 at 5ab590 into 669760,
        # the scale Ball492e80 reads (four FLD/FMUL sites).
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        self.assertEqual(struct.unpack('<3I', exe.get_data(0x63962c - 0x400000, 12)), (0x491720, 0x492b30, 0x492b50))
        self.assertEqual(exe.get_data(0x492b30 - 0x400000, 23).hex(),
                         'a190b55a008b0d94b55a00a360976600890d64976600c3')
        self.assertEqual(struct.unpack('<d', exe.get_data(0x5ab590 - 0x400000, 8))[0], 3.141592653589793)
        body = exe.get_data(0x492e80 - 0x400000, 569)
        self.assertEqual(body.count(bytes.fromhex('60976600')), 4)
