"""Read-only original-byte evidence for pet State 12 (descriptor 5bf120, execute 527cd0)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original State 12 evidence")
class NativePetState12EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("State 12 evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        cls.code = [(i.address, i.mnemonic, i.op_str) for i in cls.disassembler.disasm(cls.read(cls, 0x527CD0, 0x8D1), 0x527CD0)]

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def word(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_descriptor_and_body_are_pinned(self):
        self.assertEqual([self.word(0x5BF120 + 4 * i) for i in range(4)], [0x575850, 0x527CD0, 0x519120, 0x5D49B8])
        self.assertEqual(sha256(self.read(0x527CD0, 0x8D1)).hexdigest(),
                         "e0a90153464ec7e1fad691b21bf5522b4b118b4a9ddf4297979933faf04059a1")
        self.assertEqual(self.code[-1][1:], ("ret", "0xc"))
        self.assertIn((0x527CE5, "sub", "esp, 0x74"), self.code)
        self.assertIn((0x527DA6, "lea", "eax, [esp + 0x1c]"), self.code)  # +4a0 out at frame 0x10

    def test_dig_calls_match_state1(self):
        calls = {address: op for address, name, op in self.code if name == "call"}
        self.assertEqual([calls[a] for a in (0x527F87, 0x52809E, 0x5280F1, 0x52810A, 0x52815D)],
                         ["dword ptr [ebp + 0x104]", "0x49c130", "0x49a0c0", "0x49c130", "0x49a110"])
        pushes = [(a, op) for a, name, op in self.code if name == "push"]
        self.assertIn((0x5280AE, "0xf"), pushes)
        self.assertIn((0x52811A, "5"), pushes)

    def test_event18_resets_a_peer_pet_in_state1(self):
        body = [(name, op) for address, name, op in self.code if 0x527EC7 <= address < 0x527F2C]
        self.assertEqual([op for name, op in body if name == "call"], [
            "0x47e620", "dword ptr [eax + 0x10]", "dword ptr [edx + 0x28]",
            "dword ptr [eax + 0x84]", "dword ptr [edx + 0xbc]", "dword ptr [eax + 0x8b8]"])
        self.assertIn(("push", "0x1fe"), body)
        self.assertIn(("mov", "ecx, dword ptr [eax + 0x3d48]"), body)
        # Global pet state machine +28 (45b580) returns the current state at +4.
        self.assertEqual(self.word(0x5B87D4 + 0x28), 0x45B580)
        self.assertEqual(self.read(0x45B580, 4), bytes.fromhex("8b4104c3"))

    def test_event6_and_event13_have_no_gates(self):
        event6 = [(name, op) for address, name, op in self.code if 0x527E49 <= address < 0x527E65]
        self.assertEqual([op for name, op in event6 if name == "call"], ["0x47e620", "dword ptr [edx + 0x274]"])
        event13 = [(name, op) for address, name, op in self.code if 0x528162 <= address < 0x528176]
        self.assertEqual(event13[-1], ("mov", "byte ptr [esi + 0x4b89], 1"))
        self.assertEqual([op for name, op in event13 if name == "call"], ["0x47e620"])

    def test_action411_event3_spawns_only_hair_ball(self):
        self.assertIn((0x528176, "cmp", "dword ptr [esi + 0x4b30], 0x19b"), self.code)
        self.assertIn((0x528283, "push", "0x64c910"), self.code)
        self.assertEqual(self.read(0x64C910, 29), b"\\Resource\\Toyz\\Hair Ball.toy\0")


if __name__ == "__main__":
    unittest.main()
