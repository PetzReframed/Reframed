"""Read-only original-PE evidence for EmotionJealous (emotion 8, Pet +788,
535f60) and for the emotion dispatch slots of Pet, Cat, Dog and all 32 breed
tables (breed slots resolved through their Petz 5.exe import ordinals)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile

import tests.petz.test_native_breed_startup_values as breed_values

PET_TABLES = (0x5B7E28, 0x5B88C0, 0x5B92D8)
# DispatchEmotions 535420: emotion id -> Pet slot; every table resolves to these bodies.
SLOTS = {0x2FC: 0x535420, 0x728: 0x4F5C60, 0x760: 0x5751E0,
         0x774: 0x5355F0, 0x778: 0x5355F0, 0x77C: 0x535640, 0x780: 0x535900,
         0x784: 0x535860, 0x788: 0x535F60, 0x78C: 0x536170}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for emotion evidence")
class NativePetEmotionJealousEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        breed_values.NativeBreedStartupValuesTests.setUpClass()
        cls.breeds = breed_values.NativeBreedStartupValuesTests()
        cls.exe = cls.breeds.exe
        cls.dis = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.exe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def body(self, start, end):
        return [(i.mnemonic, i.op_str) for i in self.dis.disasm(self.read(start, end - start), start)]

    def test_dispatch_router_cases(self):
        router = self.body(0x535420, 0x5354D5)
        for item in [("call", "dword ptr [eax + 0x728]"), ("cmp", "eax, 0x30"), ("cmp", "eax, 5"),
                     ("jl", "0x5354d1"), ("cmp", "ecx, 9")]:
            self.assertIn(item, router)
        # Jump table 5354d8 (ids 1..10, after difftime >= 5): 8 -> 5354b7 calls +788.
        self.assertEqual(self.dword(0x5354D8 + 7 * 4), 0x5354B7)
        self.assertIn(("call", "dword ptr [edx + 0x788]"), self.body(0x5354B7, 0x5354C6))

    def test_every_table_routes_the_emotion_slots_to_pet_bodies(self):
        for table in PET_TABLES:
            for slot, target in SLOTS.items():
                self.assertEqual(self.dword(table + slot), target, f"{table:#x}+{slot:#x}")
        rows = list(self.breeds.modules())
        self.assertEqual(len(rows), 32)
        for row, pe, _ in rows:
            imports = {s.address: s.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
            for slot, target in SLOTS.items():
                with self.subTest(module=row["name"], slot=hex(slot)):
                    pointer = struct.unpack("<I", pe.get_data(row["vtableRva"] + slot, 4))[0]
                    thunk = pe.get_data(pointer - 0x10000000, 6)
                    self.assertEqual(thunk[:2], b"\xff\x25", "imported, not a breed-local body")
                    ordinal = imports[struct.unpack("<I", thunk[2:])[0]]
                    self.assertEqual(self.breeds.exports[ordinal][1], target)

    def test_emotion_jealous_body(self):
        self.assertEqual(sha256(self.read(0x535F60, 0x204)).hexdigest(),
                         "941bff7c40244ad4231904f3a74776b504dc38c5ac67c2587e40f00b63329a12")
        body = self.body(0x535F60, 0x536164)
        self.assertEqual(body[-1], ("ret", "4"))
        # Once: started = 1; above 75 both targets (+14, +24) lose their goals (+30(target, 0)).
        for item in [("mov", "dword ptr [esi + 0x28], 1"), ("cmp", "eax, 0x4b"), ("jle", "0x535fbe"),
                     ("mov", "eax, dword ptr [esi + 0x14]"), ("mov", "eax, dword ptr [esi + 0x24]")]:
            self.assertIn(item, body)
        self.assertEqual(body.count(("call", "dword ptr [edx + 0x30]")), 2)
        # Fresh token only, and no goal 24 aimed at the first target (+8(0x18, first, 0, 0)).
        for item in [("cmp", "dword ptr [esi + 0x2c], 0x64"), ("push", "0x18"), ("call", "dword ptr [edx + 8]")]:
            self.assertIn(item, body)
        # GetSpriteRelationship +760(first, &out, 0); +30 = (out+0 == 0), +2c = 1, +28 = 0x1f1 + (out+8 != 0).
        index = body.index(("call", "dword ptr [edx + 0x760]"))
        self.assertEqual(body[index - 5:index], [("lea", "ecx, [esp + 0x10]"), ("push", "0"), ("push", "ecx"),
                                                 ("push", "eax"), ("mov", "ecx, edi")])
        self.assertEqual(body[index + 1:index + 13], [
            ("mov", "eax, dword ptr [esp + 0x10]"), ("xor", "edx, edx"), ("test", "eax, eax"), ("sete", "dl"),
            ("push", "edx"), ("mov", "edx, dword ptr [esp + 0x1c]"), ("xor", "eax, eax"), ("push", "1"),
            ("test", "edx, edx"), ("setne", "al"), ("add", "eax, 0x1f1"), ("lea", "edx, [esi + 0x18]")])
        # Second (+18) then first (+8) copies, GoalToken 51a460(24, 98) added through GoalManager +10.
        self.assertLess(body.index(("lea", "edx, [esi + 0x18]")), body.index(("lea", "eax, [esi + 8]")))
        goal = body.index(("call", "0x51a460"))
        self.assertEqual(body[goal - 4:goal - 2], [("push", "0x62"), ("push", "0x18")])
        self.assertIn(("call", "dword ptr [edx + 0x10]"), body)
        # Both skips land on the unconditional countdown at 536144.
        self.assertEqual(body.count(("jne", "0x536144")), 2)
        self.assertEqual(body[-9:-4], [("mov", "eax, dword ptr [esi + 0x2c]"), ("mov", "ecx, dword ptr [esp + 0x160]"),
                                       ("dec", "eax"), ("pop", "edi"), ("mov", "dword ptr [esi + 0x2c], eax")])

    def test_get_sprite_relationship_is_three_argument_thiscall(self):
        body = self.body(0x5751E0, 0x575400)
        self.assertIn(("ret", "0xc"), body)

    def test_event_43_is_the_only_emotion_8_source(self):
        # EventPet 502a20: EmotionToken 4ff140(8, 100, ...) at 503352.
        self.assertEqual(self.read(0x50333F, 4), bytes.fromhex("6a646a08"))
        # Every EmotionToken(id, lifetime, ...) call in the executable, with its id and lifetime.
        sites = {0x503352: (b"\x6a\x08", 0x503341), 0x57A999: (b"\x6a\x05", 0x57A988),
                 0x57AD52: (b"\x6a\x04", 0x57AD45), 0x57AE1D: (b"\x6a\x06", 0x57AE10),
                 0x57AEB8: (b"\x6a\x06", 0x57AEAB), 0x57AF4E: (b"\x6a\x06", 0x57AF41),
                 0x57B02A: (b"\x6a\x0a", 0x57B01D), 0x508C92: (b"\x57", 0x508C86)}
        for call, (push, at) in sites.items():
            self.assertEqual(self.read(call, 5)[0], 0xE8)
            self.assertEqual(call + 5 + struct.unpack("<i", self.read(call + 1, 4))[0], 0x4FF140)
            self.assertEqual(self.read(at, len(push)), push)
        # StateHeld's id register is 6 or 4.
        self.assertEqual(self.read(0x508BFF, 5), bytes.fromhex("bf06000000"))
        self.assertEqual(self.read(0x508C06, 5), bytes.fromhex("bf04000000"))


if __name__ == "__main__":
    unittest.main()
