"""Enchanted Box Host-save slots import the same executable bodies as starter toys."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import pefile

SOURCE = (Path(__file__).resolve().parents[2] / "web" / "petz" / "native-host-object-saving.js").read_text(encoding="utf-8")


class HostSavingEnchantedBoxRouteTests(unittest.TestCase):
    def test_host_saving_routes_enchanted_box_tables(self):
        self.assertIn("isNativeEnchantedBoxTable(table)", SOURCE)


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original Enchanted Box evidence")
class HostSavingEnchantedBoxEvidenceTests(unittest.TestCase):
    def test_slots_are_exe_ordinals_for_the_routed_bodies(self):
        game = Path(os.environ["PETZ_GAME_DIR"])
        exe_bytes = (game / "Petz 5.exe").read_bytes()
        self.assertEqual(sha256(exe_bytes).hexdigest(), "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        exe = pefile.PE(data=exe_bytes)
        ordinals = {e.ordinal: e.address + 0x400000 for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        box = pefile.PE(str(game / "Resource" / "Toyz" / "Enchanted Box.toy"))
        imports = {i.address: i.ordinal for entry in box.DIRECTORY_ENTRY_IMPORT for i in entry.imports}
        base = box.OPTIONAL_HEADER.ImageBase
        expected = {0x28: 0x420C10, 0x178: 0x420680, 0x18C: 0x4206C0}
        for slot, body in expected.items():
            thunk = struct.unpack("<I", box.get_data(0x65A8 + slot, 4))[0] - base
            code = box.get_data(thunk, 6)
            self.assertEqual(code[:2], b"\xff\x25", hex(slot))
            ordinal = imports[struct.unpack("<I", code[2:6])[0]]
            self.assertEqual(ordinals[ordinal], body, hex(slot))


if __name__ == "__main__":
    unittest.main()
