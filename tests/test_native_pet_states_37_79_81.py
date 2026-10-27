"""Read-only original-byte evidence for eat State37, toss States79/80/81 and Pet+4d8."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original eat/toss state evidence")
class NativePetStates377981EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Eat/toss state evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def calls(self, start, end):
        return [i.op_str for i in self.disassembler.disasm(self.read(start, end - start), start) if i.mnemonic == "call"]

    def test_descriptors_and_bodies(self):
        rows = {0x5BE02C: (0x4FE020, 0x4FE536, "75a3ac904e260c77ee9a1312b62767d4868b53f8a7aa6b871ef7975918e5860d"), 0x5BDEEC: (0x4FB250, 0x4FB387, "1b727c5d505331baeb8f4f5a283460bf44b377a26dd72bd559c375d07d7a4cbf"),
                0x5BDEFC: (0x4FB430, 0x4FB52E, "7420d88654b8b0ab85367ca126e630c4212fe7c57ec80733be854ac42d57b869"), 0x5BDF0C: (0x4FB5D0, 0x4FB6FA, "ef3ced37fb1fc94d5fa3b2c0fb14257b4bb2126f2fdc15e7f72a642275729526")}
        for table, (start, end, digest) in rows.items():
            self.assertEqual(self.dword(table + 4), start)
            self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_toss_call_orders_and_state_targets(self):
        self.assertEqual(self.calls(0x4FB430, 0x4FB52E), [
            "0x59430c", "dword ptr [edx + 0xdc]", "dword ptr [edx + 0x8b8]", "dword ptr [eax + 0x4a0]",
            "dword ptr [edx + 8]", "dword ptr [edx + 0x3ac]", "0x481b90", "0x4d32f0",
            "dword ptr [eax + 0x8b8]", "dword ptr [edx + 0x4a0]"])
        self.assertEqual(self.read(0x4FB309, 2), bytes([0x6A, 0x50]))  # 79 -> 80
        self.assertEqual(self.read(0x4FB4F6, 2), bytes([0x6A, 0x51]))  # 80 -> 81
        self.assertEqual(self.read(0x4FB6EF, 2), bytes([0x6A, 0x4F]))  # 81 -> 79
        self.assertIn("dword ptr [edx + 0x274]", self.calls(0x4FB5D0, 0x4FB6FA))

    def test_eat_casts_and_food_effects(self):
        self.assertEqual(self.read(0x6462E8 + 8, 21), b".?AVSpriteDrinkable@@")
        self.assertEqual(self.read(0x6456F0 + 8, 17), b".?AVSprite_Bowl@@")
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.dword(table + 0x4D8), 0x4FE890)
        self.assertEqual(sha256(self.read(0x4FE890, 0x181)).hexdigest(), "3a4c01a5487344f34738110c805a052003058291f04a3bbb68dd7e0a2069d5fc")
        food = self.calls(0x4FE890, 0x4FEA11)
        self.assertEqual(food[:5], ["dword ptr [eax + 0x18c]", "dword ptr [edx + 0x48c]", "dword ptr [eax + 0x72c]",
                                    "dword ptr [edx + 0x14]", "dword ptr [eax + 0x820]"])
        self.assertIn("dword ptr [0x5a740c]", food)  # time(0) into PetzInfo+38


if __name__ == "__main__":
    unittest.main()
