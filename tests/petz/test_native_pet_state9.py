"""Read-only original-byte evidence for State9 (held by the player or carried by a pet)."""

from hashlib import sha256
import os
from pathlib import Path
import re
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original State9 evidence")
class NativePetState9EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("State9 evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def body(self, address, end):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(address, end - address), address)]

    def test_descriptor_and_execute_body(self):
        self.assertEqual(self.dword(0x5BE168 + 4), 0x507F90)
        self.assertIn(("mov", "dword ptr [esi], 0x5be168"), self.body(0x507F70, 0x507F88))
        self.assertEqual(sha256(self.read(0x507F90, 0x508E83 - 0x507F90)).hexdigest(), "92c861f7293e13b8faee04697e1dd1c1c5b8283d764d5a92b0d3831d52ca5f12")
        body = self.body(0x507F90, 0x508E83)
        self.assertEqual(body[-1], ("ret", "0xc"))
        self.assertIn(("mov", "ebp, dword ptr [0x5a73a8]"), body)  # rand
        self.assertIn(("call", "dword ptr [0x5b6404]"), body)  # temporary 5b6400 owner link
        self.assertEqual(self.dword(0x5B6404), 0x403300)
        self.assertEqual(struct.unpack("<f", self.read(0x5BE0F0, 4))[0], struct.unpack("<f", struct.pack("<f", 0.8))[0])
        slots = sorted({int(m.group(1), 16) for name, op in body if name == "call" for m in [re.match(r"dword ptr \[e[a-z]x \+ 0x([0-9a-f]+)\]$", op)] if m})
        # Register-indirect slots: Pet virtuals plus manager +2c/+14 and machine +c.
        self.assertEqual(slots, [0xC, 0x14, 0x2C, 0x84, 0x90, 0xB4, 0xBC, 0xD8, 0xE8, 0x18C, 0x220, 0x2E8, 0x310, 0x318, 0x328, 0x358, 0x374, 0x3A0, 0x3AC, 0x3BC, 0x3C4, 0x3C8, 0x3D0, 0x3E4, 0x410, 0x414, 0x47C, 0x4A0, 0x600, 0x75C, 0x820, 0x8B8])
        for constant in ("0x40000010", "0x40000063", "0x256", "0x29a"):
            self.assertTrue(any(constant in op for _, op in body), constant)

    def test_original_grabbed_positioning_precedes_pet_state_update(self):
        # RunUpdate receives actor+3430; its embedded machine is +8d0 (=3d00).
        instructions = {i.address: (i.mnemonic, i.op_str) for i in
                        self.disassembler.disasm(self.read(0x4D2D90, 0x504), 0x4D2D90)}
        self.assertEqual(instructions[0x4D2DB1], ("call", "0x4a7670"))
        self.assertEqual(instructions[0x4D31C2], ("mov", "edx, dword ptr [edi + 0x8d0]"))
        self.assertEqual(instructions[0x4D31C8], ("lea", "ecx, [edi + 0x8d0]"))
        self.assertEqual(instructions[0x4D31CE], ("call", "dword ptr [edx + 0x10]"))
        # The base update tests the holder against Cursor and calls grabbed +1a0.
        # There is no mouse-button/state9 exception in this complete branch.
        self.assertEqual(self.body(0x4A7673, 0x4A7697), [
            ("call", "0x4c0c20"), ("call", "0x4ba5a0"),
            ("cmp", "dword ptr [esi + 0x808], eax"), ("jne", "0x4a7697"),
            ("mov", "eax, dword ptr [esi - 0x3430]"),
            ("lea", "ecx, [esi - 0x3430]"), ("call", "dword ptr [eax + 0x1a0]"),
        ])
        grabbed = self.body(0x4A7786, 0x4A77D4)
        self.assertEqual(grabbed[:3], [("mov", "al, byte ptr [esi + 0x3bac]"),
                                      ("test", "al, al"), ("je", "0x4a77d4")])
        self.assertIn(("mov", "ecx, dword ptr [eax + 0x2f8]"), grabbed)
        self.assertIn(("mov", "edx, dword ptr [eax + 0x2fc]"), grabbed)
        self.assertIn(("call", "0x45e940"), grabbed)  # cursor graphic offset
        self.assertIn(("call", "dword ptr [edx + 0x40]"), grabbed)  # SetHoldPoint

    def test_original_cursor_release_jumps_past_scruff_follow(self):
        self.assertEqual(self.body(0x508417, 0x50843C), [
            ("mov", "al, byte ptr [esi + 0x490c]"), ("test", "al, al"),
            ("jne", "0x508e4d"),  # forced release keeps its separate short circuit
            ("test", "bl, bl"), ("jne", "0x50843c"),  # carried by another pet
            ("call", "0x4783f0"), ("mov", "cl, byte ptr [eax + 0x2d0]"),
            ("test", "cl, cl"), ("je", "0x508e4d"),  # cursor button released
        ])
        follow = self.body(0x508D65, 0x508E4D)
        self.assertEqual(follow[:4], [("mov", "edi, dword ptr [esi]"), ("push", "2"),
                                     ("mov", "ecx, esi"), ("call", "dword ptr [edi + 0xe8]")])
        self.assertIn(("call", "dword ptr [edi + 0xf8]"), follow)
        self.assertIn(("call", "dword ptr [edx + 0x328]"), follow)
        self.assertEqual(follow[-2:], [("call", "dword ptr [eax + 0x2c]"),
                                      ("jmp", "0x508e6e")])
        release = self.body(0x508E4D, 0x508E6E)
        self.assertEqual([operand for opcode, operand in release if opcode == "call"],
                         ["dword ptr [edx + 0x84]", "dword ptr [eax + 0xbc]", "0x4d32f0"])
        self.assertEqual(release[-3:], [("push", "0xa"), ("mov", "ecx, esi"),
                                       ("call", "0x4d32f0")])

    def test_pet_helpers(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.dword(table + 0x3E4), 0x4B78C0)
            self.assertEqual(self.dword(table + 0x75C), 0x5756D0)
        self.assertEqual(sha256(self.read(0x4B78C0, 0x4B7988 - 0x4B78C0)).hexdigest(), "0e4802669016707dc6b646817ff4022e8268fe64c012c5977ec43a6bc9b80958")
        self.assertEqual(sha256(self.read(0x5756D0, 0x16)).hexdigest(), "8f41a72cc49fe68fa3300e280a8f6aa064aeb7861724662a1f2302e42e66c651")
        self.assertIn(("call", "0x4b79f0"), self.body(0x4B78C0, 0x4B78D0))
        self.assertIn(("cmp", "eax, 0x4b"), self.body(0x4B78C0, 0x4B7988))


if __name__ == "__main__":
    unittest.main()
