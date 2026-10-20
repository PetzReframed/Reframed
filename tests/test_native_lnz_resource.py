"""Original PE evidence: resource acquisition, relocation and ownership boundaries."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzResourceEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Resource evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)

    def read(self, address, count):
        return self.pe.get_data(address - 0x400000, count)

    def instructions(self, address, count):
        return {
            item.address: (item.mnemonic, item.op_str)
            for item in Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(address, count), address)
        }

    def test_complete_implemented_bodies(self):
        for start, end, digest in (
            (0x433120, 0x4332C1, "a1a6043d4cfed9f9e06fcad1ce5831aad3d29d3edeba52c6dff4c0b6bf1fa1b3"),
            (0x434380, 0x43442E, "95d6f919e2d1d2d9d4b0613630b151f66b548103e00753c671f35ad7be9af742"),
            (0x434430, 0x4344AF, "9e59aae32497016bc6c2de35285ac1cd5f4ff82fe4704150f7b118f2437b2b77"),
            (0x4427E0, 0x442819, "37b875146339f8e24c72946d5f3de53aa14dbf12e32ad90adc71fe1ca7424492"),
            (0x433080, 0x433119, "ec557c8db60afb4a56930d5e1932eb348029ee566bac913a2e1318e6bdb3672d"),
            (0x442700, 0x442721, "2f27c274fb40be1d827c84c325d49f3f73790878ba7966174f488479dbf06c01"),
        ):
            with self.subTest(address=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_resource_vector_is_170_and_18c_is_selected_header(self):
        code = self.instructions(0x433080, 0x240)
        for address, expected in {
            0x43313B: ("mov", "eax, dword ptr [ecx + 0x174]"),
            0x433143: ("lea", "esi, [ecx + 0x170]"),
            0x433192: ("shl", "ebx, 5"),
            0x4331BD: ("call", "0x441980"),
            0x4331DC: ("call", "0x4427e0"),
            0x43309F: ("call", "0x442700"),
            0x4330C7: ("call", "dword ptr [edx]"),
            0x4330EC: ("mov", "dword ptr [esi + 0x18c], ebx"),
            0x4330F2: ("mov", "dword ptr [esi + 0x190], 0xffffffff"),
        }.items():
            self.assertEqual(code[address], expected)

    def test_copy_and_load_branches_include_nul_and_last_lock(self):
        code = self.instructions(0x433120, 417)
        self.assertEqual(code[0x4331FC], ("inc", "edi"))
        self.assertEqual(code[0x4331FE], ("call", "dword ptr [eax + 4]"))
        self.assertEqual(code[0x433207], ("call", "0x4426b0"))
        self.assertEqual(code[0x433220], ("call", "0x442700"))
        self.assertEqual(self.read(0x433227, 20).hex(), "8b45086a016a0468d0b96300508bcbe8a5ea0000")
        self.assertEqual(self.read(0x63B9D0, 3), b"rt\0")
        self.assertEqual(code[0x433241], ("call", "0x4426b0"))
        self.assertEqual(code[0x433256], ("ret", "0xc"))

    def test_growth_is_shallow_copy_then_old_virtual_destruction_not_transfer(self):
        code = self.instructions(0x434380, 174)
        self.assertEqual(code[0x43438D], ("mov", "dword ptr [esi + 8], eax"))
        self.assertEqual(code[0x434390], ("shl", "eax, 5"))
        self.assertEqual(code[0x434398], ("call", "0x463ff0"))
        self.assertEqual(code[0x4343A9], ("call", "0x434430"))
        self.assertEqual(code[0x4343DC], ("mov", "bl, byte ptr [eax + 0x10]"))
        self.assertEqual(code[0x4343EE], ("mov", "eax, dword ptr [eax + 0x1c]"))
        self.assertEqual(code[0x4343F1], ("mov", "dword ptr [ecx + 0x1c], eax"))
        self.assertEqual(code[0x43440F], ("call", "dword ptr [edx]"))
        self.assertEqual(code[0x43441C], ("call", "0x463fe0"))
        initialize = self.instructions(0x434430, 127)
        self.assertEqual(initialize[0x434488], ("call", "0x441980"))

    def test_bind_free_delete_clone_order_and_native_catch_extent(self):
        code = self.instructions(0x4427E0, 57)
        calls = [(address, operands) for address, (op, operands) in code.items() if op == "call"]
        self.assertEqual(calls, [
            (0x4427E5, "dword ptr [eax + 8]"),
            (0x4427F3, "dword ptr [edx]"),
            (0x442806, "dword ptr [eax + 8]"),
        ])
        # VC6 FuncInfo: one try range [1,1], handler state2. Constructor is state0.
        self.assertEqual(struct.unpack("<5I", self.read(0x5D8E80, 20)),
                         (1, 1, 2, 1, 0x5D8E98))
        self.assertEqual(struct.unpack("<4I", self.read(0x5D8E98, 16)),
                         (0, 0x63ABC0, 0, 0x433259))
        catch = self.instructions(0x433259, 104)
        self.assertEqual(catch[0x43326B], ("mov", "dword ptr [ecx + 0x174], edi"))
        self.assertEqual(catch[0x433280], ("call", "dword ptr [edx]"))
        self.assertEqual(catch[0x433293], ("push", "0x9e"))
        self.assertEqual(catch[0x4332A7], ("mov", "edx, dword ptr [0x6696c0]"))


if __name__ == "__main__":
    unittest.main()
