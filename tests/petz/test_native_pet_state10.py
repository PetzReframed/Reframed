"""Read-only original evidence for the screen-based State10 landing guard."""

from hashlib import sha256
import os
from pathlib import Path
import unittest

import capstone
import pefile

from server.petz.assets import PeFile
from server.petz.scp import ScpFile, command_table


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original State10 evidence")
class NativePetState10EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(os.environ["PETZ_GAME_DIR"])
        cls.data = (cls.root / "Petz 5.exe").read_bytes()
        if sha256(cls.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("State10 evidence requires the verified original executable")
        cls.pe = pefile.PE(data=cls.data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def body(self, address, end):
        data = self.pe.get_data(address - 0x400000, end - address)
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(data, address)]

    def test_original_feet_guard_uses_screen_bottom_not_room_floor(self):
        # Relative center comes from +318. Shell +2b8 is the client bottom;
        # neither the room horizon nor its already computed above-floor distance
        # participates in this original near-bottom comparison.
        self.assertEqual(self.body(0x509D8A, 0x509DB6), [
            ("call", "dword ptr [eax + 0x318]"), ("mov", "ebx, eax"),
            ("call", "0x4783f0"), ("mov", "edx, dword ptr [eax + 0x2b8]"),
            ("mov", "eax, dword ptr [ebx + 4]"), ("sub", "edx, eax"),
            ("mov", "eax, dword ptr [ebp + 0x3e08]"), ("shl", "eax, 2"),
            ("cmp", "edx, eax"), ("mov", "eax, dword ptr [ebp + 0x4b30]"),
            ("setl", "bl"),
        ])
        self.assertEqual(self.body(0x509FCE, 0x509FD6), [
            ("test", "bl, bl"), ("jne", "0x50a0d8"),
        ])
        self.assertEqual(self.body(0x50A0C6, 0x50A0D8), [
            ("mov", "eax, dword ptr [ebp]"), ("push", "0x7e"),
            ("mov", "ecx, ebp"), ("call", "dword ptr [eax + 0x8b8]"),
            ("jmp", "0x509f6e"),
        ])

    def test_failed_trait_two_chance_falls_through_to_cat_check(self):
        # Only a successful first roll branches to feet-first action 0x7e.
        # Failure immediately dispatches the species test and final cat roll.
        self.assertEqual(self.body(0x50A061, 0x50A07D), [
            ("cmp", "edx, esi"), ("jl", "0x50a0c6"),
            ("mov", "edx, dword ptr [ebp]"), ("push", "1"),
            ("mov", "ecx, ebp"), ("call", "dword ptr [edx + 0x18c]"),
            ("test", "eax, eax"), ("sete", "al"), ("test", "al, al"),
            ("je", "0x50a0d8"), ("call", "ebx"),
        ])

    def test_original_dog_feet_sequence_contains_unanchored_frame_run(self):
        scp = ScpFile(PeFile(self.root / "Resource/Dogz 5 Rez.dll").get("SCP", "DOG"),
                      command_table(self.data))
        parent = scp.scripts[scp.actions[1220].scripts[0]].instructions
        self.assertEqual((parent[1].command, parent[1].arguments), ("playAction2", (1076, 1)))
        self.assertEqual((parent[2].command, parent[2].arguments[0]), ("playAction2", 496))
        action = scp.actions[1076]
        self.assertEqual((action.start_state, action.end_state), (43, 15))
        commands = [(i.command, i.arguments) for i in scp.scripts[action.scripts[0]].instructions]
        # The complete leaf has frames and cues only: no explicit glue-ball,
        # point-alignment, or floor-clamping command interrupts its descent.
        self.assertEqual(commands, [
            ("startPos", ()), ("sequence2", (10874, 10879)), ("cueCode1", (0,)),
            ("sequence2", (10880, 10881)), ("cueCode1", (27,)),
            ("sequence2", (10882, 10883)), ("cueCode1", (6,)),
            ("sequence2", (10884, 10890)), ("endPos", ()),
        ])


if __name__ == "__main__":
    unittest.main()
