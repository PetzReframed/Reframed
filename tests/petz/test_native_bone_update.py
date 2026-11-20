"""Original Bone inherits Edible update and the Alpo light-frame geometry."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class BoneUpdateEvidence(unittest.TestCase):
    def test_original_host_and_reached_edible_light_virtuals(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        path = root / 'Resource/Toyz/Bone.toy'
        self.assertEqual(sha256(path.read_bytes()).hexdigest(),
                         '559076922e909179faf98434b84f7654dc2540aff2dbbb007fe006ba614d4c53')
        exe_path = root / 'Petz 5.exe'
        self.assertEqual(sha256(exe_path.read_bytes()).hexdigest(),
                         '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        module, exe = pefile.PE(str(path)), pefile.PE(str(exe_path))
        imports = {item.address: item for row in module.DIRECTORY_ENTRY_IMPORT for item in row.imports}
        exports = {item.ordinal: item.address + 0x400000 for item in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for table, slots in (
            (0x2498, [(0, 0x4a7070), (4, 0x4a7500), (8, 0x4ec570)]),
            (0x24cc, [(0x3c, 0x4a8180), (0x40, 0x4a82b0),
                      (0x28, 0x420c10), (0x34, 0x48d490),
                      (0x18c, 0x4206c0), (0x204, 0x420920),
                      (0x4c, 0x4a7d00), (0x208, 0x4a83a0),
                      (0x27c, 0x420b50), (0x1d8, 0x420770),
                      (0x190, 0x4206d0), (0x330, 0x494680),
                      (0x32c, 0x494620), (0x328, 0x494620),
                      (0x110, 0x47f530), (0x1ac, 0x4ad580),
                      (0x21c, 0x420960), (0x124, 0x485960)]),
        ):
            for slot, target in slots:
                with self.subTest(table=hex(table), slot=hex(slot)):
                    address, = struct.unpack('<I', module.get_data(table + slot, 4))
                    thunk = module.get_data(address - 0x10000000, 6)
                    self.assertEqual(thunk[:2], b'\xff\x25')
                    self.assertEqual(exports[imports[struct.unpack('<I', thunk[2:])[0]].ordinal], target)
