"""Original Cat/Paw Night Light assumes its direct parent is an Area.

These original-byte checks retain the defective cast/dereference, independently
of the safe behavior chosen by the port for container-owned lights.
"""
import os
import struct
import unittest
from pathlib import Path


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "requires original modules")
class NightLightParentEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import pefile
        root = Path(os.environ["PETZ_GAME_DIR"])
        cls.exe = pefile.PE(str(root / "Petz 5.exe"))
        cls.modules = [(name, pefile.PE(str(root / "Resource" / "Toyz" / (name + ".toy"))))
                       for name in ("Cat Night Light", "Paw Night Light")]

    def test_update_and_drop_cast_direct_parent_then_dereference_without_guard(self):
        for name, pe in self.modules:
            with self.subTest(module=name):
                late = 0 if name.startswith("Cat") else 0x10
                # Host receiver+734 is actor+3b64, not the current/ancestor Area.
                update = bytes.fromhex(
                    "8b8734070000 8d9fd0cbffff 85c0 741b 6a00 "
                    "6898520010 6888500010 6a00 50 e8")
                update += struct.pack("<i", 0x21CE + late - 0x162D)
                update += bytes.fromhex(
                    "83c414 8bf0 eb02 33f6 8b03 8d4c2414 51 8bcb ff5034 "
                    "8b16 8bd8 6a0d 8bce 895c2414 ff92b0000000")
                self.assertEqual(pe.get_data(0x1609, len(update)), update)
                # Drop does the same unchecked lookup after collision/speed gates.
                drop = bytes.fromhex("8b86643b0000 3bc3 7417 53 6898520010 6888500010 53 50 e8")
                drop += struct.pack("<i", 0x21CE + late - 0x18B8)
                drop += bytes.fromhex("83c414 8bd8 8b06 8bce ff5028 8b13 6a0d 8bcb 8bf8 ff92b0000000")
                self.assertEqual(pe.get_data(0x189C, len(drop)), drop)
                self.assertEqual(pe.get_data(0x21CE + late, 6), bytes.fromhex("ff250c300010"))
                imported = next(i for entry in pe.DIRECTORY_ENTRY_IMPORT for i in entry.imports
                                if i.address == 0x1000300C)
                self.assertEqual(imported.name, b"__RTDynamicCast")
                self.assertEqual(pe.get_data(0x5090, 10), b".?AVHost@@")
                self.assertEqual(pe.get_data(0x52A0, 10), b".?AVArea@@")

    def test_inherited_clock_constructor_explicitly_enables_basket_admission(self):
        exports = {e.ordinal: e.address + 0x400000 for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for name, pe in self.modules:
            with self.subTest(module=name):
                imported = next(i for entry in pe.DIRECTORY_ENTRY_IMPORT for i in entry.imports
                                if i.address == 0x10003338)
                self.assertEqual(exports[imported.ordinal], 0x495BE0)
        # Sprite_Cloc::Sprite_Cloc writes the inherited GetBaskable byte to1.
        self.assertEqual(self.exe.get_data(0x95C7C, 7), bytes.fromhex("c6865c36000001"))


if __name__ == "__main__":
    unittest.main()
