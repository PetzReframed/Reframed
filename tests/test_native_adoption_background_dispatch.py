import os, struct, unittest
from pathlib import Path
import pefile

@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "requires original modules")
class BackgroundDispatchEvidence(unittest.TestCase):
    def test_background_and_post_shared_alpo_and_host_targets(self):
        root = Path(os.environ["PETZ_GAME_DIR"])
        env = pefile.PE(str(root / "Resource/Area/Adoption Center.env"))
        exe = pefile.PE(str(root / "Petz 5.exe"))
        exports = {s.ordinal: 0x400000 + s.address for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        imports = {s.address: exports.get(s.ordinal) for d in env.DIRECTORY_ENTRY_IMPORT for s in d.imports}
        for table, identity in [(0x5638, 0x1210), (0x59a8, 0x1d00)]:
            self.assertEqual(struct.unpack("<I", env.get_data(table + 0x188, 4))[0], 0x10000000 + identity)
            self.assertEqual(env.get_data(identity, 5), bytes.fromhex("66b8d100c3"))
            for base, slot, target in [(table, 0x10, 0x4b2670), (table, 0x190, 0x4206d0), (table, 0x1f4, 0x4a6e00), (table - 0x34, 0x1c, 0x519180)]:
                thunk = struct.unpack("<I", env.get_data(base + slot, 4))[0]
                code = env.get_data(thunk - 0x10000000, 6)
                self.assertEqual(code[:2], b"\xff\x25")
                self.assertEqual(imports[struct.unpack("<I", code[2:])[0]], target)
        self.assertEqual(exe.get_data(0x119180, 3), bytes.fromhex("c20800"))
