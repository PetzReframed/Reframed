"""Read-only original-byte evidence for States 36/50/57/61 and Pet +4d4/+4d8/+628/+8d0."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile

BODIES = {
    0x4FDE60: (0x11D, "8618ed3134b20a32ac3d99291216e65d0e7aaa9fece22aa5d0682328c89792c3"),
    0x57C6F0: (0x1B7, "231a695b2b736c29adb55b56d215b6e773a760a35c9a72da373f955569494dd3"),
    0x575890: (0x380, "9c5d9b0d0452d480b006f2774a71359c3fc36c13df9569f0dfa9625c24165869"),
    0x4FE750: (0x13E, "33f6b2a48b07d90b7f429ca0ae2f37a041ef548b2973d16ed775132be113b9ab"),
    0x4FE890: (0x181, "3a4c01a5487344f34738110c805a052003058291f04a3bbb68dd7e0a2069d5fc"),
    0x57C950: (0x619, "fd793adac3cb66aa0bd0b86f85fee2eb6a2de9170cc8abdc18f93b84c02c3cef"),
    0x57D240: (0xD6, "ae7d5b63bb53d65aa68c11a89aab488dd7ca28a3be46578c4faf98109f8d2506"),
    0x57D660: (0x33, "d590d3261be02aabeffc6be0e3aa3577edf833033fdf7a9c3bfbce3e403c5cb4"),
}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original state evidence")
class NativePetStates365057EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("State evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def calls(self, address):
        size = BODIES[address][0]
        return [op for name, op in ((i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(address, size), address)) if name == "call"]

    def test_descriptors_bind_execute_slots_and_pet_tables_bind_eat_bodies(self):
        for table, execute in ((0x5BE01C, 0x4FDE60), (0x5BF7B4, 0x57C6F0), (0x5BF5EC, 0x575890), (0x5BF7C4, 0x57C950)):
            self.assertEqual(struct.unpack("<I", self.read(table + 4, 4))[0], execute)
        for pet in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(struct.unpack("<I", self.read(pet + 0x4D4, 4))[0], 0x4FE750)
            self.assertEqual(struct.unpack("<I", self.read(pet + 0x4D8, 4))[0], 0x4FE890)
            self.assertEqual(struct.unpack("<I", self.read(pet + 0x628, 4))[0], 0x57D240)
            self.assertEqual(struct.unpack("<I", self.read(pet + 0x8D0, 4))[0], 0x57D660)

    def test_body_hashes(self):
        for address, (size, digest) in BODIES.items():
            self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest, hex(address))

    def test_call_orders(self):
        self.assertEqual(self.calls(0x4FDE60), [
            "0x59430c", "dword ptr [edx + 0x8b8]", "dword ptr [eax + 0x600]", "dword ptr [edx + 0x4a0]", "0x47e620",
            "dword ptr [edx + 0xe8]", "dword ptr [edi + 0xe8]", "dword ptr [edi + 0x394]", "0x47e620",
            "dword ptr [edx + 0x4d4]", "dword ptr [edx + 0x5c]", "dword ptr [eax + 0x5c]"])
        self.assertEqual(self.calls(0x57C6F0)[-8:], [
            "dword ptr [edi + 0x390]", "dword ptr [eax + 0x3a0]", "dword ptr [edi + 0xe8]", "dword ptr [edi + 0x394]",
            "dword ptr [edx + 0x274]", "dword ptr [eax + 0x790]", "0x4d32f0", "dword ptr [eax + 0x5c]"])
        self.assertEqual(self.calls(0x4FE750)[:6], [
            "dword ptr [eax + 0x4d8]", "dword ptr [edx + 0x18c]", "dword ptr [eax + 0x18c]", "0x4eace0",
            "dword ptr [ebx + 0x790]", "0x4eace0"])
        self.assertIn("dword ptr [0x5a740c]", self.calls(0x4FE890))
        state61 = self.calls(0x57C950)
        self.assertEqual(state61[:4], ["0x59430c", "0x481e80", "dword ptr [edi + 0xe8]", "dword ptr [edi + 0xfc]"])
        self.assertEqual(state61.count("0x52e620"), 1)
        self.assertEqual(state61.count("0x456ff0"), 1)
        self.assertEqual(struct.unpack("<f", self.read(0x5BF76C, 4))[0], struct.unpack("<f", struct.pack("<f", 0.3))[0])


if __name__ == "__main__":
    unittest.main()
