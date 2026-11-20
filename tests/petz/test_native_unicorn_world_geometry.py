"""Original Unicorn removal empties main playback but selects only its Away strip.

This pins the defective original branch, not the corrective orientation policy.
The available main resting group does not establish an original init selection.
"""
import os
import struct
import unittest
from pathlib import Path


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "requires original modules")
class UnicornEmptyMainEvidence(unittest.TestCase):
    def test_unheld_removed_resets_main_but_queues_only_away_without_rng(self):
        import pefile
        root = Path(os.environ["PETZ_GAME_DIR"])
        toy = pefile.PE(str(root / "Resource" / "Toyz" / "Unicorn.toy"))
        exe = pefile.PE(str(root / "Petz 5.exe"))
        exports = {e.ordinal: e.address + 0x400000 for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        imports = {i.address: i.name.decode() if i.name else exports[i.ordinal]
                   for entry in toy.DIRECTORY_ENTRY_IMPORT for i in entry.imports}
        # Complete unheld tail1000169c..100016bb: main+3c24 Reset(0),
        # then Away+3c60 SelectNamed(AwayA). There is no other call/RNG here.
        branch = toy.get_data(0x169C, 0x1F)
        self.assertEqual(branch, bytes.fromhex(
            "8b8e243c0000 6a00 ff156c300010 "
            "8b8e603c0000 6884510010 ff1568300010"))
        self.assertEqual(imports[struct.unpack_from("<I", branch, 10)[0]], 0x435B00)
        self.assertEqual(imports[struct.unpack_from("<I", branch, 27)[0]], 0x4351A0)
        self.assertEqual(toy.get_data(0x16BB, 6), bytes.fromhex("5f5e5bc20c00"))
        self.assertEqual(toy.get_data(0x5184, 6), b"AwayA\0")
        self.assertEqual(toy.get_data(0x5160, 17), b"unicornReststill\0")
        # Original Reset empties both queue indices and sets118 to its argument.
        self.assertEqual(exe.get_data(0x35B00, 0x21), bytes.fromhex(
            "8b8114010000 33d2 899098000000 899090000000 "
            "8a442404 888118010000 c20400"))
        # Original empty Step branch does not publish a rectangle or seed a group.
        self.assertEqual(exe.get_data(0x3609E, 0x14), bytes.fromhex(
            "c6831801000001 5f 32c0 5b 81c458010000 c20400"))


if __name__ == "__main__":
    unittest.main()
