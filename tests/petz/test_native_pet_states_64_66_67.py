"""Read-only original-byte evidence for pet states 64 (sprayed), 66 (painted) and 67 (suckle)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original pet state evidence")
class NativePetStates646667EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Pet state evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def calls(self, start, end):
        return [i.op_str for i in self.disassembler.disasm(self.read(start, end - start), start) if i.mnemonic == "call"]

    def test_descriptor_execute_slots(self):
        for table, execute in ((0x5BF5FC, 0x575CC0), (0x5BF614, 0x575F00), (0x5BF6B4, 0x578240)):
            self.assertEqual(struct.unpack("<I", self.read(table + 4, 4))[0], execute)

    def test_state64_body_fuzz_helpers_and_constants(self):
        self.assertEqual(sha256(self.read(0x575CC0, 0x575E5A - 0x575CC0)).hexdigest(), "20939b973e7b3ffc3243f4ee23b3ac1d6112fa9e00571412d51e5dc70b665234")
        self.assertEqual(self.calls(0x575CC0, 0x575E5A), [
            "0x59430c", "dword ptr [edx + 0x2c]", "dword ptr [eax + 0x84]", "dword ptr [edx + 0xbc]",
            "dword ptr [eax + 0xdc]", "dword ptr [edx + 0x8b8]", "dword ptr [edx + 0x2c]", "dword ptr [eax + 0x5c4]",
            "0x594300", "0x594300", "0x46df60", "dword ptr [edx + 0x5c4]", "dword ptr [eax + 0x3a0]",
            "dword ptr [edx + 0x4a0]", "dword ptr [edx + 0x2c]"])
        self.assertEqual(struct.unpack("<ff", self.read(0x5BF608, 8)), (1.6666666269302368, 3.3333332538604736))
        for start, end, digest in ((0x46DF60, 0x46DF96, "bac09ce2c9c75f43d73866cf48f2ef5ec58561779b43f397b2c7298c49c1f7d1"),
                                   (0x46DFA0, 0x46DFB9, "f435d7369f2ab93b64cf9e1be6101b601cae7c850f8acec111ab519374099458"),
                                   (0x4D6020, 0x4D6034, "0dbb36c574e932bcb877ef426de15cc010af4c5af48a24599b03843a29430d5a")):
            self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)
        self.assertEqual(struct.unpack("<I", self.read(0x5B88C0 + 0x5C4, 4))[0], 0x4D6020)

    def test_state66_body(self):
        self.assertEqual(sha256(self.read(0x575F00, 0x575FCB - 0x575F00)).hexdigest(), "850c6bf052c7c751c178b040b35a70c623c69ea3776ff86ee48ce2cdffb2b2e8")
        self.assertEqual(self.calls(0x575F00, 0x575FCB), [
            "0x59430c", "dword ptr [edx + 0x8b8]", "dword ptr [edx + 0x84]", "dword ptr [eax + 0x8b8]",
            "dword ptr [edx + 0x4a0]", "dword ptr [edx + 0x5c]", "dword ptr [eax + 0x8b8]"])
        body = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x575F00, 0xCB), 0x575F00)]
        for operand in ("eax, 0x17a", "0x179", "0x17a"):
            self.assertTrue(any(op == operand for _, op in body), operand)
        self.assertIn(("cmp", "eax, 2"), body)


if __name__ == "__main__":
    unittest.main()
