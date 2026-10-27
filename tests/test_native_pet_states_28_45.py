"""Read-only original-byte evidence for State28 ride, State45 wall and Pet+538 room."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original State28/45 evidence")
class NativePetStates2845EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("State28/45 evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def word(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def calls(self, start, end):
        return [i.op_str for i in self.disassembler.disasm(self.read(start, end - start), start) if i.mnemonic == "call"]

    def test_descriptors_execute_slots_and_bodies(self):
        self.assertEqual(self.word(0x5BDFDC + 4), 0x4FD5D0)
        self.assertEqual(self.word(0x5BF2E4 + 4), 0x521AF0)
        self.assertEqual(sha256(self.read(0x4FD5D0, 0x4FDA00 - 0x4FD5D0)).hexdigest(), "f3b8962624b058fbcdcc7ce776ea8d5fad52368e45c880d51524746e89d8a221")
        self.assertEqual(sha256(self.read(0x521AF0, 0x522013 - 0x521AF0)).hexdigest(), "fad7bd94413b5e96510ffd0aa7aae3efed7cd4e82ed5c44d0bd03b651fbb1603")

    def test_state28_entry_order_and_constants(self):
        calls = self.calls(0x4FD5D0, 0x4FD68C)
        self.assertEqual(calls, ["0x59430c", "0x469cd0", "0x481e80", "dword ptr [edi + 0xe8]", "dword ptr [edi + 0x90]", "dword ptr [edx + 0x8b8]"])
        body = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x4FD5D0, 0x4FDA00 - 0x4FD5D0), 0x4FD5D0)]
        for item in [("push", "0x53"), ("push", "0x55"), ("push", "0x54"), ("cmp", "eax, 0x19"), ("cmp", "edx, 0x4b"), ("cmp", "eax, 5"), ("cmp", "eax, -5")]:
            self.assertIn(item, body)
        self.assertEqual(struct.unpack("<d", self.read(0x5ABC48, 8))[0], 5.0)
        self.assertEqual(self.read(0x469CD0, 17).hex(), "8b442404c74108030000008941 74c20400".replace(" ", ""))

    def test_state45_actions_and_room_body(self):
        body = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x521AF0, 0x522013 - 0x521AF0), 0x521AF0)]
        for item in [("push", "0x2e"), ("push", "0x1ea"), ("push", "0x18a"), ("push", "0x34f"), ("push", "0x34e"), ("push", "0x34d"), ("mov", "edi, 0x1d0"), ("add", "eax, 0x12f"), ("and", "eax, 0xa1")]:
            self.assertIn(item, body)
        self.assertIn("0x4d32f0", self.calls(0x521C55, 0x521C66))
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.word(table + 0x538), 0x5247B0)
        self.assertEqual(sha256(self.read(0x5247B0, 0x5248AC - 0x5247B0)).hexdigest(), "3078dd2d7f66dc8322e30d068da194c490332ad6d634780485ed160a44dee65b")


if __name__ == "__main__":
    unittest.main()
