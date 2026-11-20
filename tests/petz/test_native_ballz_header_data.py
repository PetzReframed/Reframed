"""Original BHD signed sizes and cached-data purge evidence."""
from hashlib import sha256
import os
from pathlib import Path
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeBallzHeaderDataEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Verified original executable required")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    @classmethod
    def tearDownClass(cls):
        cls.pe.close()

    def body(self, start, end):
        return self.pe.get_data(start - 0x400000, end - start)

    def test_complete_bodies(self):
        for start, end, digest in (
            (0x452640, 0x45268C, "4c17fb9c19514ff4ab2a5761cb2d6bd16ca46b675312fa8179ef89a1e16e5e94"),
            (0x452690, 0x4526E5, "35ad92b18bf7cfd0101bf3daf2e8ce381bfe88c8a0de3d5135ffd4b96b8c5170"),
        ):
            self.assertEqual(sha256(self.body(start, end)).hexdigest(), digest)

    def test_signed_sizes_live_counts_and_contents_only_free(self):
        code = {i.address: (i.mnemonic, i.op_str) for i in self.decoder.disasm(self.body(0x452640, 0x4526E5), 0x452640)}
        for address, instruction in (
            (0x452663, ("add", "eax, 0x26")),
            (0x452666, ("movsx", "edi, word ptr [eax]")),
            (0x45266B, ("mov", "edi, dword ptr [esi + 0x150]")),
            (0x45267D, ("mov", "ecx, dword ptr [esi + 0x164]")),
            (0x4526B0, ("lea", "ebx, [eax + 0x496]")),
            (0x4526BC, ("mov", "eax, dword ptr [ecx + 0x18]")),
            (0x4526C5, ("call", "dword ptr [eax + 8]")),
            (0x4526C8, ("mov", "eax, dword ptr [esi + 0x15c]")),
            (0x4526D7, ("mov", "ecx, dword ptr [esi + 0x164]")),
        ):
            self.assertEqual(code[address], instruction)
        purge = list(self.decoder.disasm(self.body(0x452690, 0x4526E5), 0x452690))
        self.assertEqual([i.op_str for i in purge if i.mnemonic == "call"], ["0x4426b0", "dword ptr [eax + 8]", "0x442700"])
        self.assertFalse(any(i.mnemonic == "mov" and i.op_str.startswith("dword ptr [ebx],") for i in purge))
