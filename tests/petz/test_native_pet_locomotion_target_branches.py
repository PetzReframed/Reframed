"""Read-only original-byte evidence for locomotion target branches 5252b6 and 525354."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original locomotion evidence")
class NativeLocomotionTargetBranchEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Locomotion evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def body(self, address, end):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(address, end - address), address)]

    def test_branch_bytes_and_call_order(self):
        self.assertEqual(sha256(self.read(0x5252B6, 0x5253B3 - 0x5252B6)).hexdigest(), "c79914fbdfb499166910531e10c0424e9140bea2460a6007d6168143ab72b26f")
        self.assertEqual([op for name, op in self.body(0x5252B6, 0x52532B) if name == "call"], [
            "dword ptr [ebp + 0x374]", "dword ptr [edx + 0x318]", "dword ptr [ebp + 0x3e0]", "dword ptr [edx + 0x38]"])
        self.assertEqual([op for name, op in self.body(0x525354, 0x5253B3) if name == "call"], [
            "dword ptr [eax + 0xf8]", "dword ptr [eax + 0x38]", "dword ptr [edx + 0xdc]"])

    def test_moving_target_lead_5253c0(self):
        self.assertEqual(sha256(self.read(0x5253B3, 0x52569F - 0x5253B3)).hexdigest(), "cbd24f5a46703dd5f7bb25b2d459156faad94e440f0e1265bbb60b15362b52c7")
        self.assertEqual([op for name, op in self.body(0x5253B3, 0x52569F) if name == "call"], [
            "dword ptr [eax + 0x8b4]", "dword ptr [edx + 0x330]", "dword ptr [edx + 0x27c]", "0x481e80", "0x481e80",
            "dword ptr [edx + 0x18c]", "dword ptr [edi + 0x97c]", "dword ptr [eax + 0x97c]", "dword ptr [edi + 0x3dc]",
            "0x4032e0", "0x4032e0", "dword ptr [eax + 0x37c]", "dword ptr [eax + 0x374]", "0x490760", "0x4783f0",
            "0x594300", "0x594300"])
        self.assertEqual(struct.unpack("<d", self.read(0x5ABC48, 8))[0], 5.0)
        returns = {}
        for slot in (0x97C, 0x3DC):
            address = struct.unpack("<I", self.read(0x5B88C0 + slot, 4))[0]
            returns[slot] = next(i.op_str for i in self.disassembler.disasm(self.read(address, 0x300), address) if i.mnemonic == "ret")
        self.assertEqual(returns, {0x97C: "0xc", 0x3DC: "0x18"})

    def test_callee_cleanup_explains_prepushed_3e0_arguments(self):
        returns = {}
        for slot in (0x374, 0x318, 0x3E0):
            address = struct.unpack("<I", self.read(0x5B88C0 + slot, 4))[0]
            returns[slot] = next(i.op_str for i in self.disassembler.disasm(self.read(address, 0x300), address) if i.mnemonic == "ret")
        self.assertEqual(returns, {0x374: "4", 0x318: "8", 0x3E0: "0x1c"})


if __name__ == "__main__":
    unittest.main()
