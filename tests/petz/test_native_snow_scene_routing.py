"""Snow props inherit shared Alpo drop and Area-exit classification bodies."""
import os
from pathlib import Path
import struct
import unittest
import pefile

class SnowPropRoutingSource(unittest.TestCase):
    def test_original_ground_lights_and_smoke_targets(self):
        root = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
        if not (root / 'Petz 5.exe').is_file():
            self.skipTest('Original Petz 5 required')
        exe = pefile.PE(str(root / 'Petz 5.exe'))
        module = pefile.PE(str(root / 'Resource/Area/Snow Scene.env'))
        exports = {row.ordinal: 0x400000 + row.address for row in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        imports = {item.address: item for row in module.DIRECTORY_ENTRY_IMPORT for item in row.imports}
        targets = {0x10: 0x4b2670, 0x1c: 0x4b2670, 0x20: 0x4b2670,
                   0x1a4: 0x4a7890, 0x1b0: 0x4098f0, 0x1bc: 0x4a7bb0}
        for name, pe, base, table in [('ground', exe, 0x400000, 0x5bc5a8),
                                      ('lights', module, 0x10000000, 0x100076f0),
                                      ('smoke', module, 0x10000000, 0x10007da8)]:
            for slot, expected in targets.items():
                with self.subTest(prop=name, slot=hex(slot)):
                    address = struct.unpack('<I', pe.get_data(table-base+slot, 4))[0]
                    body = pe.get_data(address-base, 6)
                    if pe is module:
                        self.assertEqual(body[:2], b'\xff\x25')
                        imported = imports[struct.unpack('<I', body[2:6])[0]]
                        address = exports[imported.ordinal]
                    self.assertEqual(address, expected)
        self.assertEqual(exe.get_data(0x4b2670-0x400000, 3), bytes.fromhex('32c0c3'))
        self.assertEqual(exe.get_data(0x4098f0-0x400000, 1), b'\xc3')

if __name__ == '__main__':
    unittest.main()
