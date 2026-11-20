"""Read-only complete original bodies for aggregate and member LNZ cleanup."""

from hashlib import sha256
import os
from pathlib import Path
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativePetLnzCleanupEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Pet LNZ cleanup requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def instructions(self, address, size):
        return list(self.decoder.disasm(self.read(address, size), address))

    def test_complete_bodies_and_shared_reset_dependencies(self):
        for address, size, digest in (
            (0x4C7680, 0x80, "28bd268cf2b2ab01ca8bf59b22967feb6cac561a428f1fdefcc05fba09ba9567"),
            (0x46ECC0, 0x99, "9a0f5ea48cba42945718e6cd6862af9ed88277889cb250ff5f2ed2b9029f3d7b"),
            (0x433080, 0x99, "ec557c8db60afb4a56930d5e1932eb348029ee566bac913a2e1318e6bdb3672d"),
            (0x4C8830, 0x1C, "5107a3d9ee0e879c8b54ea0b6baa77ba0e4fc279c1a64570f66f9e2dd6a46e1e"),
            (0x46E930, 0x2AD, "2f9728463053e10500c6307232caeec5c132a4dca6d5fdf57cca5373289c07f9"),
            (0x442700, 0x21, "2f27c274fb40be1d827c84c325d49f3f73790878ba7966174f488479dbf06c01"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)
                self.assertEqual(self.instructions(address, size)[-1].mnemonic, "ret")

    def test_aggregate_deletes_descriptor_library_before_three_members_and_auxiliaries(self):
        body = self.instructions(0x4C7680, 0x80)
        self.assertEqual([(i.address, i.op_str) for i in body if i.mnemonic == "call"], [
            (0x4C769A, "dword ptr [eax]"), (0x4C76A4, "0x46ecc0"),
            (0x4C76AF, "0x46ecc0"), (0x4C76BA, "0x46ecc0"), (0x4C76EB, "0x4c7680"),
        ])
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x4C7684: ("mov", "esi, dword ptr [edi + 0x5a760]"),
            0x4C768A: ("add", "esi, 0xdc8"),
            0x4C7698: ("push", "1"),
            0x4C769C: ("mov", "dword ptr [esi], 0"),
            0x4C76A9: ("lea", "ecx, [edi + 0x1e274]"),
            0x4C76B4: ("lea", "ecx, [edi + 0x3c4e8]"),
            0x4C76BF: ("mov", "edi, dword ptr [esp + 0xc]"),
            0x4C76C5: ("je", "0x4c76fb"),
            0x4C76C7: ("mov", "ecx, dword ptr [edi + 0x4b64]"),
            0x4C76CD: ("mov", "eax, dword ptr [ecx + 0x5bb90]"),
            0x4C76D5: ("je", "0x4c76fb"),
            0x4C76D7: ("mov", "esi, 0x5bba0"),
            0x4C76DC: ("mov", "edx, dword ptr [edi + 0x4b64]"),
            0x4C76E2: ("mov", "ecx, dword ptr [edx + esi]"),
            0x4C76E9: ("push", "0"),
            0x4C76F0: ("add", "esi, 4"),
            0x4C76F3: ("cmp", "esi, 0x5bbb0"),
            0x4C76F9: ("jl", "0x4c76dc"),
            0x4C76FD: ("ret", "4"),
        }.items():
            self.assertEqual(at[address], expected)
        # The dc8 pointer slot is captured before deletion; descriptor storage
        # and its dcc vector are not deleted/reset by this function.
        self.assertFalse(any("0xdcc" in i.op_str for i in body))

    def test_member_reset_precedes_reference_release_and_retained_section_clear(self):
        body = self.instructions(0x46ECC0, 0x99)
        self.assertEqual([(i.address, i.op_str) for i in body if i.mnemonic == "call"], [
            (0x46ECD1, "dword ptr [eax]"), (0x46ECE9, "0x46e930"),
            (0x46ED47, "dword ptr [eax + 8]"), (0x46ED50, "0x433080"),
        ])
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x46ECC3: ("mov", "ecx, dword ptr [esi + 0x8b8]"),
            0x46ECD3: ("mov", "dword ptr [esi + 0x8b8], 0"),
            0x46ECDF: ("mov", "dword ptr [esi + 0x8b8], 0"),
            0x46ECEE: ("mov", "ecx, dword ptr [esi + 0x8c8]"),
            0x46ECF4: ("lea", "eax, [esi + 0x8bc]"),
            0x46ECFE: ("cmp", "dword ptr [eax + 4], eax"),
            0x46ED01: ("je", "0x46ed2e"),
            0x46ED03: ("mov", "edx, dword ptr [ecx + 0x174]"),
            0x46ED09: ("dec", "edx"),
            0x46ED0A: ("mov", "dword ptr [ecx + 0x174], edx"),
            0x46ED1B: ("mov", "dword ptr [edx + 8], ebx"),
            0x46ED24: ("mov", "dword ptr [edx + 4], ebx"),
            0x46ED27: ("mov", "dword ptr [eax + 8], eax"),
            0x46ED2A: ("mov", "dword ptr [eax + 4], eax"),
            0x46ED30: ("mov", "dword ptr [eax + 0xc], 0"),
            0x46ED41: ("jg", "0x46ed4a"),
            0x46ED45: ("push", "1"),
            0x46ED4A: ("mov", "ecx, dword ptr [esi + 0x8b0]"),
            0x46ED55: ("mov", "eax, esi"),
        }.items():
            self.assertEqual(at[address], expected)

    def test_section_resource_orders_backing_capture_and_header_free_prefix(self):
        body = self.instructions(0x433080, 0x99)
        self.assertEqual([(i.address, i.op_str) for i in body if i.mnemonic == "call"], [
            (0x43309F, "0x442700"), (0x4330C7, "dword ptr [edx]"), (0x433103, "0x4c8830"),
        ])
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x433086: ("mov", "eax, dword ptr [esi + 0x174]"),
            0x43308D: ("js", "0x4330aa"),
            0x433097: ("mov", "ecx, dword ptr [esi + 0x170]"),
            0x4330A4: ("sub", "edi, 0x20"),
            0x4330A8: ("jne", "0x433097"),
            0x4330AA: ("mov", "eax, dword ptr [esi + 0x174]"),
            0x4330B0: ("mov", "edi, dword ptr [esi + 0x170]"),
            0x4330C4: ("push", "ebx"),
            0x4330C9: ("add", "edi, 0x20"),
            0x4330CF: ("mov", "dword ptr [esi + 0x174], ebx"),
            0x4330D5: ("mov", "eax, dword ptr [esi + 0x180]"),
            0x4330DB: ("mov", "edi, dword ptr [esi + 0x17c]"),
            0x4330E4: ("mov", "byte ptr [esi + 0x188], bl"),
            0x4330EC: ("mov", "dword ptr [esi + 0x18c], ebx"),
            0x4330F2: ("mov", "dword ptr [esi + 0x190], 0xffffffff"),
            0x433108: ("add", "edi, 0x14"),
            0x43310E: ("mov", "dword ptr [esi + 0x180], ebx"),
        }.items():
            self.assertEqual(at[address], expected)
        header = self.instructions(0x4C8830, 0x1C)
        at = {i.address: (i.mnemonic, i.op_str) for i in header}
        self.assertEqual(at[0x4C8833], ("mov", "eax, dword ptr [esi + 4]"))
        self.assertEqual(at[0x4C883B], ("call", "0x463fe0"))
        self.assertEqual(at[0x4C8843], ("mov", "dword ptr [esi + 4], 0"))


if __name__ == "__main__":
    unittest.main()
