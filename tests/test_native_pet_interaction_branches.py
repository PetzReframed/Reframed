"""Read-only original-byte evidence for the player-interaction branches observed in
tests/native-pet-interaction-branches-original.test.mjs.

StateDroppedOntoLedge (State 49) and StateDroppedInBasket (State 17), which
StateDropped hands a released pet to; the Wicker Basket and Nest Bed module
roots' +240 basket answer; EmotionFear (Pet +780) and EmotionShame (Pet +78c),
which the sprayed reaction's fearful and goal-61 emotions reach; and the three
HandleDisciplined (+8ac) call sites, which all pass a false third argument.
"""

from hashlib import sha256
import os
from pathlib import Path
import re
import struct
import unittest

import capstone
import pefile

PET_TABLES = (0x5B7E28, 0x5B88C0, 0x5B92D8)


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original interaction-branch evidence")
class NativePetInteractionBranchEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(os.environ["PETZ_GAME_DIR"])
        data = (cls.game / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Interaction-branch evidence requires the verified original executable")
        cls.data = data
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

    def goals(self, body):
        """(id, priority) operands pushed just before each GoalToken 51a460 call."""
        return [tuple(reversed([op for name, op in body[i - 6:i] if name == "push"][-2:]))
                for i, item in enumerate(body) if item == ("call", "0x51a460")]

    def test_state_dropped_onto_ledge(self):
        self.assertEqual([self.dword(0x5BF324 + n) for n in (0, 4, 8)], [0x575850, 0x5240F0, 0x524070])
        self.assertEqual(self.rtti_name(0x5BF324), b".?AVStateDroppedOntoLedge@@")
        self.assertEqual(self.digest(0x5240F0, 0x524460), "2351675da7944b2ea1c67dcaf067bbb4e9d45cac498c4d69d2036831391dd487")
        body = self.body(0x5240F0, 0x524460)
        self.assertEqual(body[-1], ("ret", "0xc"))
        # Entry: ball 8's x and the ledge top (+4968 +10), ball 4 queued there, action 0x7d.
        for item in [("push", "8"), ("mov", "ecx, dword ptr [eax + 0x10]"), ("push", "0x40000004"),
                     ("push", "0x40000063"), ("push", "0x7d")]:
            self.assertIn(item, body)
        # Updates: IsCued(1), +dc(0,0,0,2500,0), a look 1000 below, goal 5 at 100.
        self.assertIn(("call", "0x47e620"), body)
        self.assertIn(("push", "0x9c4"), body)
        self.assertIn(("add", "eax, 0x3e8"), body)
        self.assertEqual(self.goals(body), [("5", "0x64")])

    def test_state_dropped_in_basket(self):
        self.assertEqual([self.dword(0x5BDDEC + n) for n in (0, 4, 8)], [0x575850, 0x4F81A0, 0x4F8120])
        self.assertEqual(self.rtti_name(0x5BDDEC), b".?AVStateDroppedInBasket@@")
        self.assertEqual(self.digest(0x4F81A0, 0x4F873C), "d5815956addf1bbc204a34a262d167986420f95518165fd0d53f14a198602688")
        body = self.body(0x4F81A0, 0x4F873C)
        self.assertEqual(body[-1], ("ret", "0xc"))
        # Entry: +3a0(10, 666), basket type +4ac into +3e84, Host +14 with the cursor (4ba5a0),
        # actions 0x123 (type 1, ball 27) or 0x122 then 0x120 (ball 15).
        for item in [("push", "0x29a"), ("push", "0xa"), ("call", "dword ptr [edx + 0x4ac]"),
                     ("call", "0x4ba5a0"), ("call", "dword ptr [ebp + 0x14]"), ("mov", "edi, 0x123"),
                     ("mov", "edi, 0x122"), ("push", "0x120"), ("push", "0x1b"), ("push", "0xf")]:
            self.assertIn(item, body)
        # Updates: IsCued(7) hands the pet to the basket (+220), goal 45 toward the basket at 100.
        self.assertIn(("push", "7"), body)
        self.assertIn(("call", "dword ptr [edx + 0x220]"), body)
        self.assertEqual(self.goals(body), [("0x2d", "0x64")])

    def test_basket_module_roots_answer_the_basket_query(self):
        ordinals = {}
        for symbol in self.pe.DIRECTORY_ENTRY_EXPORT.symbols:
            ordinals[symbol.ordinal] = symbol.address + 0x400000
        for name, root in (("Wicker Basket", 0x24AC), ("Nest Bed", 0x24FC)):
            module = pefile.PE(str(self.game / "Resource" / "Toyz" / f"{name}.toy"))
            image, base = module.get_memory_mapped_image(), module.OPTIONAL_HEADER.ImageBase
            imports = {imp.address: imp.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for imp in d.imports}
            for slot, expected in ((0x240, 0x4CFDB0), (0x1E4, 0x4B2670)):
                thunk = struct.unpack("<I", image[root + slot:root + slot + 4])[0] - base
                self.assertEqual(image[thunk:thunk + 2], b"\xff\x25")
                ordinal = imports[struct.unpack("<I", image[thunk + 2:thunk + 6])[0]]
                self.assertEqual(ordinals[ordinal], expected, f"{name} +{slot:x}")
        # 4cfdb0 returns true; 4b2670 returns false.
        self.assertEqual(self.read(0x4CFDB0, 3), b"\xb0\x01\xc3")
        self.assertEqual(self.read(0x4B2670, 3), b"\x32\xc0\xc3")

    def test_emotion_fear_and_shame(self):
        for table in PET_TABLES:
            self.assertEqual(self.dword(table + 0x780), 0x535900)
            self.assertEqual(self.dword(table + 0x78C), 0x536170)
        self.assertEqual(self.digest(0x535900, 0x535F59), "ae19f8ed8e7ce04c6191b8e3d61d283cff909106db506875228f65220994b531")
        fear = self.body(0x535900, 0x535F59)
        self.assertEqual(fear[-1], ("ret", "4"))
        # Leaving (34 through the utility sprite, or 25), hiding 46, fleeing 81 at 0x62 + fresh.
        self.assertEqual(self.goals(fear), [("0x22", "0x63"), ("0x19", "0x63"), ("0x2e", "0x63"), ("0x51", "eax")])
        self.assertIn(("add", "eax, 0x62"), fear)
        for item in [("cmp", "eax, 0x4b"), ("cmp", "dword ptr [edi + 0x2c], 0x55"), ("push", "0xd"),
                     ("call", "dword ptr [edx + 0x930]"), ("call", "dword ptr [eax + 0x984]"),
                     ("mov", "ecx, dword ptr [ecx + 0x44]"), ("cmp", "eax, dword ptr [ebp + 0x1c]")]:
            self.assertTrue(item in fear, item)
        # Both leaving paths skip the countdown (535f3c) and jump to 535f3f.
        self.assertEqual(fear.count(("jmp", "0x535f3f")), 2)
        self.assertEqual(self.digest(0x536170, 0x536363), "c45f206107aaed5ab46ea79fba5dbbe2296261a5e6899330bc863187237e1929")
        shame = self.body(0x536170, 0x536363)
        self.assertEqual(shame[-1], ("ret", "4"))
        self.assertEqual(self.goals(shame), [("0x18", "0x62")])
        for item in [("cmp", "dword ptr [esi + 0x2c], 0x64"), ("push", "0x1f4"), ("call", "dword ptr [eax + 0x18c]")]:
            self.assertIn(item, shame)

    def test_handle_disciplined_callers_pass_false(self):
        # Every call [reg+0x8ac] in the executable (no breed or toy module calls it):
        # EventAphrodisiac, EventDisciplineToy and EventWateringCan, each pushing
        # a false third argument first.
        addresses = [self.pe.get_rva_from_offset(m.start()) + 0x400000
                     for m in re.finditer(rb"\xff[\x90-\x97]\xac\x08\x00\x00", self.data)]
        self.assertEqual(addresses, [0x500C74, 0x501E2D, 0x503E58])
        for start, end, call in ((0x500A50, 0x500E8B, 0x500C74), (0x501DE0, 0x501F4B, 0x501E2D), (0x503B40, 0x503F8D, 0x503E58)):
            listing = [(i.address, i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(start, end - start), start)]
            index = next(n for n, item in enumerate(listing) if item[0] == call)
            pushes = [op for _, name, op in listing[index - 6:index] if name == "push"]
            self.assertEqual(len(pushes), 3, hex(call))
            self.assertEqual(pushes[0], "0", hex(call))

if __name__ == "__main__":
    unittest.main()
