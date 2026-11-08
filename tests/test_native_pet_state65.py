"""Read-only original-byte evidence for State65 (descriptor 5bf624) and Pet +8cc."""

from hashlib import sha256
import os
from pathlib import Path
import re
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original State65 evidence")
class NativePetState65EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("State65 evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def body(self, address, end):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(address, end - address), address)]

    def test_descriptor_and_body(self):
        self.assertEqual(struct.unpack("<I", self.read(0x5BF624 + 4, 4))[0], 0x576070)
        self.assertEqual(sha256(self.read(0x576070, 0x576B29 - 0x576070)).hexdigest(),
                         "e362bea23e6c6c267ed9d4e6460d017b1f124074c58b5eaad0cc7f8199a712ef")
        body = self.body(0x576070, 0x576B29)
        self.assertEqual([op for name, op in body if name == "ret"], ["0xc", "0xc", "0xc"])
        slots = sorted({int(m.group(1), 16) for name, op in body if name == "call"
                        for m in [re.search(r"\+ 0x([0-9a-f]+)\]$", op)] if m})
        self.assertEqual(slots, [0x28, 0x2C, 0x38, 0x5C, 0x84, 0x94, 0xBC, 0xE8, 0xF8, 0x21C, 0x220, 0x318, 0x340,
                                 0x374, 0x37C, 0x3BC, 0x41C, 0x424, 0x4A0, 0x54C, 0x790, 0x8B8, 0x8CC, 0x924])
        for constant in ("0x1e4", "0x1e3", "0x583", "0x414", "0x5b9", "0x5b0", "0x5b1", "0x412", "0x26"):
            self.assertIn(("push", constant), body)
        for compare in ("eax, 0x7fff", "eax, 0x32", "eax, 0x40", "eax, -0x40", "eax, 0x23", "eax, 0x4b", "eax, 0x14", "edx, 0x28", "edx, 3"):
            self.assertIn(("cmp", compare), body)
        self.assertIn(("call", "0x490880"), body)
        self.assertIn(("call", "0x4b8c10"), body)
        self.assertIn(("call", "0x490760"), body)

    def test_ground_and_flight_left_edges_read_numeric_shell_dwords(self):
        rows={i.address:(i.mnemonic,i.op_str) for i in self.disassembler.disasm(
            self.read(0x576070,0x576b29-0x576070),0x576070)}
        expected={0x576541:('cmp','edi, dword ptr [eax + 0x2ac]'),
                  0x576547:('jge','0x576595'),
                  0x57654e:('mov','ecx, dword ptr [eax + 0x2ac]'),
                  0x576558:('sub','ecx, edi'),
                  0x57655a:('lea','eax, [edx + ecx*2]'),
                  0x576983:('mov','edx, dword ptr [eax + 0x2ac]'),
                  0x576989:('cmp','ecx, edx'),
                  0x57698b:('jge','0x5769b4'),
                  0x576992:('mov','eax, dword ptr [eax + 0x2ac]'),
                  0x57699c:('sub','eax, ecx')}
        self.assertEqual({address:rows[address] for address in expected},expected)

    def test_pi_statics_and_plus8cc(self):
        self.assertEqual(struct.unpack("<dd", self.read(0x5BF5D0, 16)), (3.141592653589793, 1.5707963267948966))
        self.assertEqual(struct.unpack("<d", self.read(0x5AB4F0, 8))[0], 0.0078125)
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(struct.unpack("<I", self.read(table + 0x8CC, 4))[0], 0x57D620)
            self.assertEqual(struct.unpack("<I", self.read(table + 0x21C, 4))[0], 0x420960)
        body = self.body(0x57D620, 0x57D652)
        self.assertEqual([op for name, op in body if name == "call"], ["dword ptr [eax + 0x18c]", "dword ptr [edx + 0xb8]"])
        self.assertEqual(body[-1], ("ret", "0xc"))


if __name__ == "__main__":
    unittest.main()
