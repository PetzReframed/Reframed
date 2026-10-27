"""Read-only original-byte evidence for Pet+758 and Pet+68c look helpers."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original look-helper evidence")
class NativePetLookForwardEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Look-helper evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def body(self, address, size):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(address, size), address)]

    def test_all_pet_tables_share_both_helpers(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(struct.unpack("<I", self.read(table + 0x758, 4))[0], 0x4F6480)
            self.assertEqual(struct.unpack("<I", self.read(table + 0x68C, 4))[0], 0x4F4270)
            self.assertEqual(struct.unpack("<I", self.read(table + 0x3D0, 4))[0], 0x4B7610)

    def test_plus758_sequence(self):
        body = self.body(0x4F6480, 0x47)
        self.assertEqual(body[-1], ("ret", ""))
        self.assertEqual([op for name, op in body if name == "call"], [
            "dword ptr [eax + 0x68c]", "0x469be0", "0x469be0", "0x469be0", "dword ptr [edx + 0x3d0]"])
        self.assertEqual([op for name, op in body if name == "push" and op != "esi" and op != "ecx"], ["0", "0x2a", "0"])
        self.assertEqual([op for name, op in body if name == "lea"], [
            "ecx, [esi + 0x408]", "ecx, [esi + 0x4c0]", "ecx, [esi + 0x578]"])
        self.assertIn(("mov", "ecx, dword ptr [esi + 0x3de4]"), body)

    def test_plus68c_forwards_to_plus_dc(self):
        body = self.body(0x4F4270, 0x1B)
        self.assertEqual(body[-1], ("ret", "4"))
        self.assertEqual([op for name, op in body if name == "push"], ["1", "0x9c4", "0", "edx", "1"])
        self.assertIn(("call", "dword ptr [eax + 0xdc]"), body)


    def test_plus544_onscreen_clamp(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(struct.unpack("<I", self.read(table + 0x544, 4))[0], 0x528820)
        body = self.body(0x528820, 0x13E)
        self.assertEqual(sha256(self.read(0x528820, 0x13E)).hexdigest(), "d25da0a26f179db03943b0b53d317948d8eb53bb156ddaf83e3a6e8fb45ce8fd")
        self.assertEqual([op for name, op in body if name == "call"], [
            "dword ptr [eax + 0x328]", "0x4783f0", "0x4783f0", "0x4783f0", "0x4783f0",
            "dword ptr [edx + 0x47c]", "0x4098f0", "dword ptr [eax + 0x318]"])
        for operand in ("edi, 0x32", "ebx, 0x32", "ebp, 0x32", "eax, 0x32"):
            self.assertTrue(any(op == operand for _, op in body), operand)
        self.assertEqual([i for i in body if i[0] == "ret"], [("ret", "4"), ("ret", "4")])
        self.assertEqual(self.read(0x4098F0, 1), bytes([0xC3]))
        self.assertTrue(self.read(0x650100, 40).startswith(b"### NOT ONSCREEN ENOUGH"))


if __name__ == "__main__":
    unittest.main()
