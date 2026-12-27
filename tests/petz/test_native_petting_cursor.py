"""Read-only original-PE pins for native cursor actions, queues and scheduling."""

from hashlib import sha256
import os
from pathlib import Path
import re
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for cursor evidence")
class NativePettingCursorEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Cursor evidence requires the verified original executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def uint(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_complete_native_bodies(self):
        bodies = [
            (0x4B87A0, 52, "ebbce0cd0fa8c264014caed8e6f884cd5593be1109ebb5451e4f0f6104b45b2e"),
            (0x4B5F40, 94, "3c269aa2e01e631f0b291a94e9e717605a74a9c7f24ecf5b7f52e544065240a2"),
            (0x4BA970, 140, "abc66ffe2991e7e6e40ab77bd6afb13ba59826ee864cf6da00603225c590ba34"),
            (0x4A8C90, 67, "c8847f68921f3a48a2bdeea28b510b4c02b9647f26f6c1ae1c1b1097a4641e7a"),
            (0x45EB20, 1082, "ffa97d9d2092709c5bc8a24caa18b0cd7c1e483c2b24fb3999b5eb5b077b8439"),
            (0x45EF60, 195, "8ebe01b0458f64c909e158772badad052f90c095de72f9b088ac03b71229115c"),
            (0x45F190, 167, "d201d82a3fba6ef2360b5935f8147aeee4228afdd6e457c31c57d68096f9e3d3"),
            (0x45EA00, 227, "b92a4b82eb1dddc941a523cda11fb9d92c613b6f3fc39d925abd458c94abdd46"),
            (0x4BA5C0, 201, "0f185f002ee1b2900248ce64889a7286a212ad4d6f6524f5274e1848cd69c0c8"),
        ]
        for address, size, digest in bodies:
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_actual_cursor_constructor_and_vtable_not_pet_or_generic_sprite(self):
        self.assertEqual(self.read(0x4BA62E, 6), bytes.fromhex("c706c8645b00"))
        self.assertEqual(self.uint(0x5B64C8 + 0x2DC), 0x4BA970)
        self.assertEqual(self.uint(0x5B64C8 + 0x2A4), 0x4A8C90)
        self.assertEqual(self.read(0x4CCC6B, 5), bytes.fromhex("e850d9feff"))
        self.assertEqual(self.read(0x4CCC78, 5), bytes.fromhex("e833d9feff"))
        for table in (0x5B88C0, 0x5B92D8):
            self.assertEqual(self.uint(table + 0x404), 0x4B87A0)
            self.assertEqual(self.uint(table + 0x340), 0x4B5F40)
        self.assertEqual(self.read(0x4B5F51, 5), bytes.fromhex("a194a06600"))

    def test_all_original_transition_rows_including_terminators_and_padding(self):
        source = Path(__file__).parents[2] / "web" / "petz" / "native-cursor-commands.js"
        rows = re.findall(r"^  \[([\d,]+)\],$", source.read_text(encoding="utf-8"), re.MULTILINE)
        self.assertEqual(len(rows), 23)
        self.assertEqual(sha256(self.read(0x63FEA0, 2760)).hexdigest(),
                         "1373d42d56f2176e4a8a3ae8f764e640228ba8274db0d50fc992711b03051b20")
        for i, row in enumerate(rows):
            values = list(map(int, row.split(",")))
            self.assertEqual(struct.unpack("<30i", self.read(0x63FEA0 + 120 * i, 120)),
                             tuple(values + [-1] + [0] * (29 - len(values))))

    def test_action_random_sound_and_manager_call_order(self):
        self.assertEqual(self.read(0x4BA98D, 14), bytes.fromhex("6a006a006a646a00ff15a8735a00"))
        self.assertEqual(self.read(0x4BA9B7, 14), bytes.fromhex("6a006a006a646a00ff15a8735a00"))
        self.assertEqual(self.read(0x4BA9DF, 20), bytes.fromhex(
            "ff93a40200008b0d383266006a0157e86d45faff"))
        self.assertEqual(self.read(0x4A8CC0, 10), bytes.fromhex("6a00505256e87633feff"))

    def test_queue_repeat_boundary_and_timing_are_native_manager_fields(self):
        self.assertEqual(self.read(0x45EF86, 12), bytes.fromhex("8b9190000000899630010000"))
        self.assertEqual(self.read(0x45EFAB, 10), bytes.fromhex("81b89800000000100000"))
        self.assertEqual(self.read(0x45F1C6, 6), bytes.fromhex("898198000000"))
        self.assertEqual(self.read(0x45F209, 14), bytes.fromhex("508bce89861c010000e8f9000000"))


if __name__ == "__main__":
    unittest.main()
