"""Read-only original-byte evidence for carrying, calling and hand-feeding a pet.

Carrying: the pet input phase's grab (Case +1c0, Pet +220), the held pet's Alpo
grabbed and swing slots, StateDropped (State 10) with its basket and ledge
queries, and the newState wrapper tail. Calling: the cursor update's
double-click branch and the pet event dispatch's +908/+17 gate. The trick
gesture side passes both the cursor and the pet to +31c.
"""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile

PET_TABLES = (0x5B7E28, 0x5B88C0, 0x5B92D8)


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original pet hand-interaction evidence")
class NativePetHandInteractionEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Hand-interaction evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def body(self, start, end):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(start, end - start), start)]

    def digest(self, start, end):
        return sha256(self.read(start, end - start)).hexdigest()

    def rtti_name(self, table):
        locator = self.dword(table - 4)
        descriptor = self.dword(locator + 12)
        return self.read(descriptor + 8, 40).split(b"\0")[0]

    def test_state_dropped_descriptor_body_and_outcomes(self):
        self.assertEqual([self.dword(0x5BE178 + n) for n in (0, 4, 8)], [0x575850, 0x508F30, 0x508EB0])
        self.assertEqual(self.rtti_name(0x5BE178), b".?AVStateDropped@@")
        self.assertIn(("mov", "dword ptr [esi], 0x5be178"), self.body(0x508EB0, 0x508F05))
        self.assertEqual(self.digest(0x508F30, 0x50A638), "8f08ce5bc9ce0626a2b63dce3d576c9c5fa350274624b2fc44ec910258eb1474")
        body = self.body(0x508F30, 0x50A638)
        self.assertEqual(body[-1], ("ret", "0xc"))
        # newState (4d32f0): Door 13, basket 17, ledge 0x31 and State 11 after landing.
        states = [body[i - 2][1] for i, item in enumerate(body) if item == ("call", "0x4d32f0")]
        self.assertEqual(states, ["0xd", "0x11", "0x31", "0xb"])
        # Goals (51a460 id, priority): put-away 34, dependant 68/25/10/34/10, runaway 68, full 86.
        goals = [tuple(reversed([op for name, op in body[i - 6:i] if name == "push"][-2:])) for i, item in enumerate(body) if item == ("call", "0x51a460")]
        self.assertEqual(goals, [("0x22", "0x63"), ("0x44", "0x63"), ("0x19", "0x63"), ("0xa", "0x64"),
                                 ("0x22", "0x63"), ("0x44", "0x63"), ("0xa", "0x63"), ("0x56", "0x62")])
        self.assertIn(("mov", "edi, 0x84"), body)  # the falling action, pushed from edi
        for action in ("0x85", "0x257", "0x7e", "0x83", "0x1ad", "0x76", "0x7d", "0x20c", "0x130", "0x20b", "0x181"):
            self.assertIn(("push", action), body, action)
        self.assertEqual(self.read(0x63B2B0, 8), b"Nursery\0")
        self.assertEqual(struct.unpack("<d", self.read(0x5AA3A8, 8))[0], 10.0)
        self.assertIn(("add", "esi, 0x2ac0"), body)  # banner row 19
        self.assertIn(("add", "esi, 0x2880"), body)  # banner row 18
        # Pet slots reached by the port's State 10 defaults.
        for table in PET_TABLES:
            for slot, target in ((0x3F8, 0x4B8310), (0x95C, 0x580C70), (0x354, 0x4B59E0), (0x930, 0x4CFE90),
                                 (0x138, 0x4CFE10), (0x27C, 0x420B50), (0x8A4, 0x57A710)):
                self.assertEqual(self.dword(table + slot), target, hex(slot))
        self.assertEqual(self.body(0x4CFE90, 0x4CFE97), [("mov", "al, byte ptr [ecx + 0x3e14]"), ("ret", "")])
        self.assertEqual(self.body(0x4DB360, 0x4DB367), [("mov", "al, byte ptr [ecx + 0x5bbb2]"), ("ret", "")])

    def test_basket_and_ledge_under_the_dropped_pet(self):
        self.assertEqual(self.digest(0x4B8310, 0x4B848D), "d2874dba47f1d519f0050a0666e52cb5d327c6ba7b510fab5de899951b2a2ec5")
        basket = self.body(0x4B8310, 0x4B848D)
        self.assertIn(("mov", "dword ptr [esp + 0x10], 0x5b63e4"), basket)
        self.assertIn(("mov", "eax, 0x32"), basket)
        # Predicate 5b63e4 shares +c 4c9350 with the pet predicate; its +14 asks the candidate +240.
        self.assertEqual(self.dword(0x5B63E4 + 0xC), 0x4C9350)
        self.assertEqual(self.dword(0x5B63E4 + 0x14), 0x4B8550)
        self.assertIn(("call", "dword ptr [eax + 0x240]"), self.body(0x4B8550, 0x4B855F))
        # Only Sprite_Bask and Sprite_Pres override Alpo's +240 (4b2670, false).
        rdata = next(s for s in self.pe.sections if s.Name.rstrip(b"\0") == b".rdata")
        raw, base = rdata.get_data(), 0x400000 + rdata.VirtualAddress
        overrides = {}
        for offset in range(0, len(raw) - 0x250, 4):
            word = lambda at: struct.unpack_from("<I", raw, offset + at)[0]
            if word(0x18C) == 0x4206C0 and word(0x220) == 0x4A86E0 and word(0x240) != 0x4B2670:
                overrides[base + offset] = word(0x240)
        self.assertEqual(overrides, {0x5ABCD0: 0x4CFDB0, 0x5B2768: 0x4A0BE0})
        self.assertEqual(self.rtti_name(0x5ABCD0), b".?AVSprite_Bask@@")
        self.assertEqual(self.read(0x4CFDB0, 3), bytes.fromhex("b001c3"))
        self.assertEqual(self.read(0x4B2670, 3), bytes.fromhex("32c0c3"))
        self.assertEqual(self.digest(0x580C70, 0x580EAC), "25b2c84b7e104b5103a1fed3837415e98af986afe785f11675682fb8234570e2")
        ledge = self.body(0x580C70, 0x580EAC)
        for instruction in (("call", "dword ptr [eax + 0xac]"), ("sub", "ecx, 0x14"), ("add", "edx, 0x14"),
                            ("sub", "esi, 0x96"), ("mov", "dword ptr [esi], 0x5b5a3c")):
            self.assertIn(instruction, ledge)

    def test_scruff_grab_and_held_pet_slots(self):
        # Pet input phase: Case reference (4e0950), Case +1c0, then the pet's +220 with the cursor.
        phase = self.body(0x4D2B4A, 0x4D2B80)
        self.assertIn(("call", "0x4e0950"), phase)
        self.assertIn(("call", "dword ptr [edx + 0x1c0]"), phase)
        self.assertEqual(self.dword(0x5BA5C8 + 0x1C0), 0x4A7C60)
        self.assertEqual(self.digest(0x4A7C60, 0x4A7CC9), "8388eb45cceba54bf74395b57fa4c4e07cb6bbe44c80852985ec80d25643672f")
        self.assertIn(("mov", "ecx, dword ptr [0x66a820]"), self.body(0x4A7C60, 0x4A7CC9))
        for table in PET_TABLES:
            for slot, target in ((0x220, 0x4A86E0), (0x1A0, 0x4A7780), (0x34, 0x48D490), (0x38, 0x4A80A0),
                                 (0x40, 0x4A82B0), (0x128, 0x4824F0), (0x10, 0x4CFDB0)):
                self.assertEqual(self.dword(table + slot), target, hex(slot))
        # newState wrapper: the swing realignment tail skips States 9, 10, 17 and 34.
        self.assertEqual(self.digest(0x4D32F0, 0x4D33B9), "429f67716ea90cdc5ec4853c1c34cd0b59b0462df709dbe9283b981e511fb3b6")
        tail = self.body(0x4D32F0, 0x4D33B9)
        for constant in ("9", "0xa", "0x11", "0x22"):
            self.assertIn(("cmp", f"edi, {constant}"), tail)
        self.assertEqual([op for name, op in tail if name == "call" and op.startswith("0x")], ["0x4098f0", "0x4032e0", "0x469cf0", "0x469d00", "0x469cf0", "0x469d00"])

    def test_cursor_double_click_call(self):
        self.assertEqual(self.digest(0x4BA770, 0x4BA8B7), "81f4bc9afd05e4fdd1d37defa8c73868fb1f503d101ece8bed5fc7dba47907c9")
        body = self.body(0x4BA770, 0x4BA8B7)
        for instruction in (("mov", "cl, byte ptr [eax + 0x2ee]"), ("mov", "cl, byte ptr [eax + 0x2d0]"),
                            ("mov", "ecx, dword ptr [eax + 0x514]"), ("call", "0x490a00"), ("call", "0x490a30"),
                            ("call", "dword ptr [ebx + 0x2a4]"), ("push", "0xf"), ("call", "0x45ef60"),
                            ("push", "0x2f"), ("call", "0x4cefd0"), ("dec", "eax")):
            self.assertIn(instruction, body)
        self.assertEqual(self.dword(0x5B64C8 + 0x2A4), 0x4A8C90)
        self.assertIn(("call", "0x48c040"), self.body(0x4A8C90, 0x4A8CD3))
        # 490a00 and 490a60: one shifted rand picks among two or four arguments.
        self.assertEqual(self.digest(0x490A00, 0x490A26), "ddcb005b8e33534416629e51f528fb6a37b3e9fe99ec04c32727a2511698d80a")
        self.assertEqual(self.digest(0x490A60, 0x490A98), "27d83211c0deeda90debe1ad2fc54bce17588ce03fecb0971800140526d17522")
        # The pet event dispatch skips reactions while its goal descriptor (+908) has +17 set.
        gate = self.body(0x50040C, 0x500430)
        self.assertEqual(gate[2], ("call", "dword ptr [edx + 0x908]"))
        self.assertIn(("mov", "cl, byte ptr [eax + 0x17]"), gate)

    def test_trick_gesture_side_passes_cursor_and_pet(self):
        side = self.body(0x57A710, 0x57A725)
        self.assertEqual(side[3], ("push", "esi"))
        self.assertEqual(side[5], ("call", "0x4ba5a0"))
        self.assertEqual(side[6], ("push", "eax"))
        self.assertEqual(side[8], ("call", "dword ptr [edi + 0x31c]"))

    def test_breed_modules_inherit_the_false_basket_answer(self):
        from tests.petz import test_native_breed_startup_values as evidence
        evidence.NativeBreedStartupValuesTests.setUpClass()
        audit = evidence.NativeBreedStartupValuesTests()
        count = 0
        for row, module, _ in audit.modules():
            imports = {x.address: x.ordinal for lib in module.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
            for slot, target in ((0x240, 0x4B2670), (0x220, 0x4A86E0)):
                address = struct.unpack("<I", module.get_data(row["vtableRva"] + slot, 4))[0]
                thunk = module.get_data(address - 0x10000000, 6)
                self.assertEqual(thunk[:2], b"\xff\x25")
                self.assertEqual(audit.exports[imports[struct.unpack("<I", thunk[2:])[0]]][1], target, row["name"])
            count += 1
        self.assertEqual(count, 32)


if __name__ == "__main__":
    unittest.main()
