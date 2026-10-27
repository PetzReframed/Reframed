"""Read-only original-byte evidence for Case Host +14 (4e2560), 4e2250 and the dig-step callers."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original Case host evidence")
class NativeCaseHostAddEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Case host evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def calls(self, start, end):
        return [i.op_str for i in self.disassembler.disasm(self.read(start, end - start), start) if i.mnemonic == "call"]

    def test_case_host_add_binding_bytes_and_order(self):
        self.assertEqual(struct.unpack("<I", self.read(0x5BA594 + 0x14, 4))[0], 0x4E2560)
        self.assertEqual(sha256(self.read(0x4E2560, 0x159)).hexdigest(), "1dbd6294ca368d4d57cf93da7660b9262d7320d03ac072b4b656256780cd389e")
        self.assertEqual(self.calls(0x4E2560, 0x4E26B9), [
            "dword ptr [eax + 0x20]", "0x4e5300", "0x45ada0", "0x4c9130", "0x4e2250",
            "dword ptr [eax + 0x6c]", "dword ptr [edx + 0x2a8]"])
        self.assertEqual(self.read(0x4C9130, 11), bytes.fromhex("33c0 66813998 3a 0f9dc0 c3".replace(" ", "")))

    def test_case_list_persistence_bytes_and_option_names(self):
        self.assertEqual(sha256(self.read(0x4E2250, 0x30F)).hexdigest(), "8b83b57668c25a7d883ea106286cfe4a8cd48cafb104ae586249e8ce99576bc1")
        for address, name in ((0x5BA540, b"Case ListSize"), (0x5BA550, b"Case NameInfo"), (0x63E230, b"ToyzA")):
            self.assertTrue(self.read(address, len(name) + 1) == name + b"\x00")

    def test_action_dig_block_and_dirt_throws(self):
        self.assertEqual(sha256(self.read(0x504698, 0x21C)).hexdigest(), "79b91afdad3bba0e911b8917961dd0a4ae3623ca15538aed96adde60e661146c")
        self.assertEqual(self.calls(0x5047DB, 0x5048B4), [
            "0x47e620", "0x49c130", "dword ptr [edx + 0x374]", "0x490bc0", "0x490760", "dword ptr [edi + 0xe8]",
            "dword ptr [edi + 0xf8]", "0x49a0c0", "0x47e620", "0x49c130", "dword ptr [edx + 0x374]", "0x490bc0",
            "0x490760", "dword ptr [edi + 0xe8]", "dword ptr [edi + 0xf8]", "0x49a110"])
        self.assertEqual(sha256(self.read(0x49A0C0, 0x49)).hexdigest(), "5abd746cb91ba44e2ce8541d7602ba50739df62f3257cad3b12e4d36faef1261")
        self.assertEqual(sha256(self.read(0x49A110, 0x49)).hexdigest(), "bdd34603265452cca2d53847dd22ea6690970f66f02bb5858658bd393225168c")
        # The State 12 copy (527cd0) calls the same dig step; that state is not dispatched yet.
        for site in (0x52809E, 0x52810A):
            self.assertEqual(self.calls(site, site + 5), ["0x49c130"])


if __name__ == "__main__":
    unittest.main()
