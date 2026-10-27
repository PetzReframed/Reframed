"""Read-only original-byte evidence for Plans 24/41/98 and Pet +680/+714/+258."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original plan evidence")
class NativePlanBatchHEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Plan evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def body(self, start, end):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(start, end - start), start)]

    def ret(self, address):
        return next(i.op_str for i in self.disassembler.disasm(self.read(address, 0x600), address) if i.mnemonic == "ret")

    def test_descriptors_names_and_bodies(self):
        plans = (
            (24, 0x5BEAA8, 0x558DA0, 0x559340, 0x55937C, 73, b"eatDrinkFromBowl", "edc20aed8559d5905a9bb599dff1b9154b1d7438153967e825dfa335d37feaeb"),
            (41, 0x5BECD8, 0x55D0E0, 0x55D668, 0x55D68C, 33, b"insanity", "1237a311554a49b6d0df07943256908bfb00caaf1acdc0dda6f9c0df773fe383"),
            (98, 0x5BF070, 0x56CA30, 0x56CFA0, 0x56CFE0, 57, b"tossSpriteWithPet", "021a25a6e62adc30a4acc5024fc0c3b4e1becbb41cccde6dc0314f4c06150652"),
        )
        for plan_id, table, execute, jump, byte_map, phases, name, digest in plans:
            with self.subTest(plan=plan_id):
                self.assertEqual(self.dword(table + 4), execute)
                self.assertEqual(self.read(self.dword(0x651088 + (plan_id + 1) * 4), len(name) + 1), name + b"\0")
                self.assertEqual(sha256(self.read(execute, jump - execute)).hexdigest(), digest)
                self.assertIn(("jmp", f"dword ptr [{'edx' if plan_id == 24 else 'ecx'}*4 + {hex(jump)}]"), self.body(execute, jump))
                self.assertIn(("cmp", f"eax, {hex(phases - 1)}"), self.body(execute, jump))
                self.assertTrue(all(b < 16 for b in self.read(byte_map, phases)))

    def test_eat_drink_from_bowl_constants(self):
        body = self.body(0x558DA0, 0x559340)
        for operand in ("dword ptr [esi + 0x3c6c], 0x49", "dword ptr [edi + 0x4c], 0x48", "dword ptr [edi + 0x4c], 0x24",
                        "dword ptr [esi + 0x3c80], 0x32", "dword ptr [esi + 0x3c80], 0xffffffce", "dword ptr [esi + 0x3d68], 0x40"):
            self.assertIn(("mov", operand), body)
        for push in ("0x29a", "0x42464544", "0x3c", "0x210", "0x5a", "0x19"):
            self.assertIn(("push", push), body)
        self.assertIn(("cmp", "eax, 0xfffffc19"), body)
        self.assertIn(("add", "ecx, 0x19e"), body)
        self.assertIn(("and", "ecx, 0x62"), body)

    def test_insanity_and_toss_constants(self):
        insanity = self.body(0x55D0E0, 0x55D668)
        for push in ("0x1e6", "0x1f7", "0x1e5", "0x20", "0x10", "4"):
            self.assertIn(("push", push), insanity)
        self.assertEqual(sum(1 for i in insanity if i == ("call", "0x490bc0")), 6)
        toss = self.body(0x56CA30, 0x56CFA0)
        for push in ("0x208", "0x1d", "0x28", "0x2c", "0x14", "-0x40"):
            self.assertIn(("push", push), toss)
        self.assertIn(("call", "0x490760"), toss)
        self.assertIn(("cmp", "dword ptr [eax + 0x78], 0x34"), toss)

    def test_callee_cleanup_explains_prepushed_arguments(self):
        pet = 0x5B88C0
        self.assertEqual({slot: self.ret(self.dword(pet + slot)) for slot in (0x374, 0x8BC, 0x8F8, 0x72C, 0x33C, 0x6E0)},
                         {0x374: "4", 0x8BC: "4", 0x8F8: "0x20", 0x72C: "8", 0x33C: "4", 0x6E0: "0x14"})
        self.assertEqual(self.ret(0x4EE5A0), "0xc")

    def test_new_pet_bodies(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual([self.dword(table + slot) for slot in (0x680, 0x714, 0x258)], [0x4F41C0, 0x4F5680, 0x420B00])
        for start, size, digest in ((0x4F41C0, 0x6D, "e5d3b5f923cb7438ae35ddb2d4fbaf91602a11e323744ae834548e2f27af697e"),
                                    (0x4F5680, 0x12C, "263180b0e8a32b12d26de41eaf47f275871c03472867ee97d4064fed040b3b55"),
                                    (0x420B00, 0x10, "fe089c2435753b7a15941d046ce5a42a3bd19d064c9d73e1dc10cb5c5aceb06d")):
            self.assertEqual(sha256(self.read(start, size)).hexdigest(), digest)
        self.assertIn(("push", "0x25"), self.body(0x4F41C0, 0x4F422D))
        toss = self.body(0x4F5680, 0x4F57AC)
        self.assertIn(("push", "0x4f"), toss)
        self.assertIn(("push", "0x50"), toss)
        self.assertEqual([op for name, op in toss if name == "call"],
                         ["dword ptr [eax + 4]", "dword ptr [eax + 0x84]", "dword ptr [edx + 0x36c]", "dword ptr [eax + 4]",
                          "0x4d32f0", "dword ptr [eax + 0x340]", "dword ptr [edx + 4]", "0x4d32f0"])
        for table in (0x5AB954, 0x5B1D20, 0x5B9E98):
            self.assertEqual(self.dword(table + 0x258), 0x420B00)


if __name__ == "__main__":
    unittest.main()
