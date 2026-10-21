"""Read-only full-body evidence for fur finish and its two marking passes."""
from hashlib import sha256
import os
from pathlib import Path
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzFurFinishEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Fur finish requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    @classmethod
    def tearDownClass(cls):
        cls.pe.close()

    def body(self, start, end):
        return list(self.decoder.disasm(self.pe.get_data(start - 0x400000, end - start), start))

    def assert_instructions(self, start, end, expected):
        at = {i.address: (i.mnemonic, i.op_str) for i in self.body(start, end)}
        for address, instruction in expected.items():
            self.assertEqual(at[address], instruction, hex(address))

    def test_complete_bodies_and_all_reached_local_helpers(self):
        for start, end, digest in (
            (0x46BAB0, 0x46BC41, "05768b6f8f74f2ff5cc71f942b9fb09a23824c0ca352405e1303d4b4048522ee"),
            (0x46BA80, 0x46BAA4, "3be319f0c3f2dd36a4ff0dead3258868b97cba96d6f3256480dc526e434611ad"),
            (0x46BC50, 0x46BE07, "d94c5e2cb1d091d91d7e0302e148237e40787587d490be206049b02da7ac9281"),
            (0x46BE10, 0x46C010, "86f95013e784cbd24e78aa421e98fb228ad2a30c7df13ea5de0e667d8094dd45"),
            (0x434070, 0x4340FC, "ff2b3e12d337517c00a7f10e8a3c13d899cc3b0f4b9c444ce251738be8f51a61"),
            (0x42E0B0, 0x42E0E7, "c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0"),
            (0x4EFA00, 0x4EFA56, "9ff2b825a8bbdc93eccca15c4832166a680fe9e3730a312a362feacb1429a75c"),
            (0x46CBB0, 0x46CC64, "25b5c179d885d09fb12175162435807983894724e6e91cf3547145d84933c808"),
            (0x46CC70, 0x46CCBA, "226b3c74e1f8362337a6428439433122a5e519bb1d80f10b31994bcd9cc9c2a2"),
            (0x481F90, 0x481FA1, "4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c"),
            (0x46C670, 0x46C695, "89e45a9d48c83aadaa7a4345d7c4f42221caa2512b930aa27471b40d6bacb138"),
            (0x406510, 0x40652C, "4ab70c4a36d09cb336842ba1e0dc224e48f6f30fbaf665abb7294f580f883569"),
            (0x45ADC0, 0x45ADEA, "dede708b41f5aaf272aabb15ea38f4abbabc3a45ed134d266d9a04836fe57437"),
            (0x519180, 0x519183, "1d10894625976bca9d8906f3ecf1e766b94e9219ec3bf1c30e02feea5e18e45a"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.pe.get_data(start - 0x400000, end - start)).hexdigest(), digest)

    def test_finish_rereads_owner_total_then_publishes_flag_before_both_marking_passes(self):
        self.assert_instructions(0x46BAB0, 0x46BC41, {
            0x46BAB7: ("mov", "eax, dword ptr [esi]"),
            0x46BAB9: ("mov", "edi, dword ptr [eax + 0xc]"),
            0x46BABC: ("mov", "ebx, dword ptr [eax + 8]"),
            0x46BB04: ("mov", "eax, dword ptr [esi]"),
            0x46BB14: ("mov", "edi, dword ptr [eax + 0xc]"),
            0x46BB17: ("mov", "ecx, dword ptr [eax + 8]"),
            0x46BB78: ("mov", "eax, dword ptr [edx + edi*4 + 0xf7d4]"),
            0x46BB83: ("call", "0x46ba80"),
            0x46BB9B: ("mov", "ecx, dword ptr [esi + ecx*4 + 0x2c]"),
            0x46BBAF: ("add", "eax, 0xe"),
            0x46BBB5: ("mov", "eax, dword ptr [esi + 0x98]"),
            0x46BC0D: ("mov", "byte ptr [esi + 0xac], 1"),
            0x46BC23: ("call", "0x46bc50"),
            0x46BC2B: ("call", "0x46be10"),
        })

    def test_ball_filter_palette_bounds_area_address_and_last_color_store(self):
        self.assert_instructions(0x46BC50, 0x46BE07, {
            0x46BC79: ("mov", "dword ptr [ebx + 0x34], 0xffffffff"),
            0x46BCA0: ("mov", "ecx, dword ptr [edi + eax*8 - 0x6c]"),
            0x46BCAB: ("cmp", "eax, 0xa"),
            0x46BCB0: ("cmp", "eax, 0x96"),
            0x46BD19: ("mov", "eax, dword ptr [ecx + ebp*4 + 0xdfd4]"),
            0x46BD46: ("mov", "dword ptr [ebx + 0x34], eax"),
            0x46BD67: ("mov", "ecx, dword ptr [esi]"),
            0x46BD6E: ("mov", "dword ptr [esi + 4], edx"),
            0x46BD8B: ("mov", "dword ptr [edx + ebp*4], 0xffffffff"),
            0x46BDBF: ("mov", "dword ptr [esi + 8], eax"),
            0x46BDC2: ("call", "0x463ff0"),
        })

    def test_paint_filter_uses_signed_count_low_byte_write_and_type_one_clear(self):
        self.assert_instructions(0x46BE10, 0x46C010, {
            0x46BE74: ("cmp", "dword ptr [ebx + edi*4], eax"),
            0x46BE77: ("jle", "0x46bf5d"),
            0x46BE90: ("mov", "edi, dword ptr [ecx + 0x38]"),
            0x46BEC1: ("cmp", "dword ptr [ecx + 0x48], 0"),
            0x46BF18: ("mov", "byte ptr [esp + 0x24], 1"),
            0x46BF33: ("mov", "dword ptr [esi + 4], edx"),
            0x46BF39: ("mov", "eax, dword ptr [esi]"),
            0x46BF56: ("mov", "dword ptr [edi + 8], edx"),
            0x46BF7E: ("cmp", "dword ptr [ecx], 1"),
            0x46BF83: ("cmp", "dword ptr [ecx + 0x14], eax"),
            0x46BF88: ("mov", "dword ptr [esi + 4], eax"),
            0x46BFA2: ("mov", "dword ptr [esi + 8], eax"),
            0x46BFA5: ("call", "0x463ff0"),
        })

    def test_no_rng_or_exception_handler_and_native_empty_destructor(self):
        self.assertEqual([(i.mnemonic, i.op_str) for i in self.body(0x519180, 0x519183)], [("ret", "8")])
        for start, end in ((0x46BAB0, 0x46BC41), (0x46BC50, 0x46BE07), (0x46BE10, 0x46C010)):
            instructions = self.body(start, end)
            self.assertFalse(any("fs:" in i.op_str for i in instructions))
            calls = {i.op_str for i in instructions if i.mnemonic == "call"}
            self.assertTrue(calls <= {"0x434070", "0x481f90", "0x519180", "0x46c670", "0x46ba80",
                                      "0x46bc50", "0x46be10", "0x45adc0", "0x42e0b0", "0x4efa00",
                                      "0x463ff0", "0x406510", "0x46cbb0", "0x46cc70"})


if __name__ == "__main__":
    unittest.main()
