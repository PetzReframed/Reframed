"""Read-only original-byte evidence for the shaken-cursor trick session (Cursor +2e0 4baa96..4bad9e)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original cursor gesture evidence")
class NativeCursorTrickGestureEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("cursor gesture evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def word(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def body(self, start, end):
        return [(i.address, i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(start, end - start), start)]

    def test_cursor_and_pet_slots(self):
        self.assertEqual([self.word(0x5B64C8 + slot) for slot in (0x2E0, 0x2E4, 0x270)], [0x4BAA00, 0x4BAF60, 0x420B30])
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual([self.word(table + slot) for slot in (0x5F8, 0x798, 0x838, 0x8A4)], [0x4D6540, 0x500980, 0x571710, 0x57A710])
        self.assertEqual(sha256(self.read(0x4BAA00, 0x4BAF46 - 0x4BAA00)).hexdigest(), "814a6fe0f932b70b3a56b78af2bc6879e8b6cd820a2dfc09af196efd33021924")
        self.assertEqual(sha256(self.read(0x4BAA96, 0x4BAD9E - 0x4BAA96)).hexdigest(), "fc6239ad0f69bb66449fab3a8ad7d3da79c170b9010a3165e77f7abd0605e880")
        # AmIPetting: Pet +3d04 in 0x34..0x37.
        self.assertEqual([op for _, name, op in self.body(0x4D6540, 0x4D6563) if name == "cmp"], [f"eax, 0x{state:x}" for state in (0x34, 0x35, 0x36, 0x37)])
        # Cursor +270: argument ? argument->+1c() : 0.
        self.assertIn(("call", "dword ptr [eax + 0x1c]"), [(n, o) for _, n, o in self.body(0x420B30, 0x420B45)])

    def test_gesture_branch(self):
        body = self.body(0x4BAA96, 0x4BAD9E)
        calls = [op for _, name, op in body if name == "call"]
        for helper in ("0x463ff0", "0x41b990", "0x4acbf0", "0x45f0b0", "0x45ef60", "0x48c040", "0x4b3c80", "0x4cefd0", "0x463fe0"):
            self.assertIn(helper, calls)
        slots = [op.split("+ ")[1][:-1] for op in calls if "+ 0x" in op]
        self.assertEqual(slots, ["0x5f8", "0x798", "0x838", "0x8a4", "0x270", "0x10", "0x2e4"])
        self.assertIn(("mov", "dword ptr [esp + 0x24], 0x5a76e0"), [(n, o) for _, n, o in body])
        self.assertIn(("mov", "edi, dword ptr [0x66a094]"), [(n, o) for _, n, o in body])
        self.assertIn(("cmp", "eax, -1"), [(n, o) for _, n, o in body])
        self.assertEqual([self.word(0x4BAF48 + i * 4) for i in range(4)], [0x4BAC1B, 0x4BAC60, 0x4BACA5, 0x4BACEA])
        # Sessions: (cursor command, XSoundPlay id, banner row) for 0 and sides 1..4.
        sessions = []
        for start in (0x4BABB5, 0x4BAC1B, 0x4BAC60, 0x4BACA5, 0x4BACEA):
            block = [(n, o) for _, n, o in self.body(start, start + 0x40)]
            pushes = [int(o, 16) for n, o in block if n == "push" and o.startswith("0x") or (n == "push" and o.isdigit())]
            offset = next(int(o.split(", ")[1], 16) for n, o in block if n == "add" and o.startswith("esi, "))
            sessions.append((pushes[1], pushes[3], offset // 0x240))
        self.assertEqual(sessions, [(0x13, 5, 10), (0x13, 8, 6), (0x11, 9, 7), (0x12, 6, 8), (0x14, 7, 9)])
        # Mouse holder: trait vector +3d4c, second 44-byte trait, virtual +10 with 100, then event 4.
        self.assertEqual(self.read(0x4BAD4C, 17), bytes.fromhex("8b874c3d00006a648b502c8d482cff5210"))
        self.assertEqual(self.read(0x4BAD62, 6), bytes.fromhex("6a0050576a04"))

    def test_manager_reset_45f0b0(self):
        body = [(n, o) for _, n, o in self.body(0x45F0B0, 0x45F0ED)]
        self.assertEqual(body[-2:], [("mov", "dword ptr [ecx + 0x12c], edx"), ("ret", "4")])


if __name__ == "__main__":
    unittest.main()
