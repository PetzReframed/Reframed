"""Read-only original drawing bodies and concrete toy import tables."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class ToyDrawingEvidence(unittest.TestCase):
    def test_complete_bases_and_all_four_toy_slots(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        exe = pefile.PE(str(root / 'Petz 5.exe'))
        for address, size, digest in (
            (0x4ac7e0, 44, '9f027cf4855e94f65f91c1a2d18c75b398cc756b69444ce576de9f94fac7c828'),
            (0x4cbdc0, 28, 'ff80a83253e8bd7f27b60e434ff7c025de86eb3ebe443063606c9aca42749fd4'),
        ):
            self.assertEqual(sha256(exe.get_data(address - 0x400000, size)).hexdigest(), digest)
        exports = {item.ordinal: item.address + 0x400000 for item in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for name, table, draw in [('Milk Bottle', 0x24dc, 0x4cbdc0), ('Bone', 0x24cc, 0x4cbdc0),
                                  ('Rubber Star Ball', 0x249c, 0x4ac7e0), ('Yarn Ball', 0x34a0, None)]:
            module = pefile.PE(str(root / f'Resource/Toyz/{name}.toy'))
            imports = {item.address: item for row in module.DIRECTORY_ENTRY_IMPORT for item in row.imports}
            for slot, target in [(0x50, 0x47e770), (0x120, 0x47e700), (0x74, draw)]:
                pointer, = struct.unpack('<I', module.get_data(table + slot, 4))
                if target is None:
                    self.assertEqual(pointer, 0x10001790)
                    continue
                thunk = module.get_data(pointer - 0x10000000, 6)
                self.assertEqual(thunk[:2], b'\xff\x25')
                self.assertEqual(exports[imports[struct.unpack('<I', thunk[2:])[0]].ordinal], target)
