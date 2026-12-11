"""Read-only original-byte evidence for plans 63/85/95/18/74 and their Pet entry helpers."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile

BODIES = {
    "painted": (0x562780, 0x5628EF, "bf79047e4add2d4a85a524600655f47fbb63b490e58fff6b9c0a0d21908274bf"),
    "sniff": (0x569240, 0x5694AA, "0747745ea3bce36dafe9a39a9acd90f86dbe4ce552e1d3105a81854e4fda025c"),
    "sun": (0x56BBE0, 0x56BDF1, "1651d9af2f70d449884286b947dc52b3adbeb2a78c4b07bcc9e226b4b1768729"),
    "climb": (0x5572F0, 0x557600, "b09771b0b6d4d1599126656cba7bd01f11a2fe357d93fe7b5053fa1e74ea7730"),
    "run": (0x565CF0, 0x5660BB, "48f7d624daaca182072f7ee1e88de7dfaad32301d62a777da9becdf1b5a57a4e"),
    "p644": (0x4F3AD0, 0x4F3B3D, "a9b596f1a4187c50e3b6d930ef4dab14d5f4581d9d6eebcec9f5901097793989"),
    "p6a0": (0x4F43E0, 0x4F4413, "93fc790d2d3bfb3bc2c50f5a7c450bcb367df344d04238aac07ad6ee4caccb32"),
    "p6a4": (0x4F4420, 0x4F44F0, "6bc9bc9ec8bbf69e38c067ea2795ddb3f556fc826297d002162aae5b8e7ce4e0"),
    "p6d4": (0x4F4CE0, 0x4F4DB6, "68f05ca8628d51b56ccbad77f4bffc7cee357c1a8122ae53d1bbbd416fea88e7"),
    "p6d8": (0x4F4DC0, 0x4F4E96, "a4974105832280f7a225ed1e8498628ebaa524f2440dfea125852fffac1a1712"),
    "p530": (0x524570, 0x524683, "9201501734476cdf97cdae2e384daa26d859f271089de000b274111331d28fe5"),
}
PLANS = {63: (0x5BEE38, 0x562780, b"painted"), 85: (0x5BEF98, 0x569240, b"sniffSprite"), 95: (0x5BF038, 0x56BBE0, b"sunYourself"),
         18: (0x5BEB08, 0x5572F0, b"climbWall"), 74: (0x5BEEE8, 0x565CF0, b"runAround")}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original plan batch A evidence")
class NativePlanBatchAEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Plan batch A evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_descriptors_and_name_slots(self):
        for plan, (table, execute, name) in PLANS.items():
            self.assertEqual(self.dword(table + 4), execute)
            self.assertEqual(self.read(self.dword(0x651088 + (plan + 1) * 4), len(name) + 1), name + bytes(1))

    def test_body_hashes(self):
        for name, (start, end, digest) in BODIES.items():
            self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest, name)

    def test_phase_tables(self):
        self.assertEqual([self.dword(0x5628F0 + i * 4) for i in (0, 3, 4, 8)], [0x5627C5, 0x562867, 0x562890, 0x5628A0])
        self.assertEqual(list(self.read(0x5694C8, 13)), [0, 6, 6, 6, 1, 6, 2, 6, 3, 6, 4, 6, 5])
        self.assertEqual(list(self.read(0x56BE08, 13)), [0, 4, 4, 4, 1, 4, 4, 4, 2, 4, 4, 4, 3])
        self.assertEqual([self.dword(0x557600 + i * 4) for i in (0, 4, 8)], [0x5573C1, 0x557564, 0x557591])
        self.assertEqual(list(self.read(0x5660DC, 15)), [0, 7, 7, 7, 1, 2, 3, 7, 4, 7, 7, 7, 5, 7, 6])

    def test_pet_entry_helpers_enter_their_states(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual([self.dword(table + slot) for slot in (0x644, 0x6A0, 0x6A4, 0x6D4, 0x6D8, 0x530, 0x52C, 0x74C)],
                             [0x4F3AD0, 0x4F43E0, 0x4F4420, 0x4F4CE0, 0x4F4DC0, 0x524570, 0x524690, 0x4F5E80])
        for start, state in ((0x4F3B2F, 0x42), (0x4F4406, 0x2B), (0x4F44D4, 0x2B), (0x4F4E88, 1)):
            self.assertEqual(self.read(start, 2), bytes([0x6A, state]))
        self.assertEqual(list(self.disassembler.disasm(self.read(0x490A30, 0x2B), 0x490A30))[3].op_str, "ecx, 3")


if __name__ == "__main__":
    unittest.main()
