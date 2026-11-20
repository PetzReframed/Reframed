"""Read-only original executable evidence for pet LNZ startup orchestration."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativePetLnzLoadingEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Pet LNZ startup requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def instructions(self, address, size):
        return list(self.decoder.disasm(self.read(address, size), address))

    def test_whole_startup_aggregate_and_reached_wrapper_bodies(self):
        for address, size, digest, last_address, operand in (
            (0x57D920, 0xE0, "ee161467a0c241633843a813fdaf1d1808fd2b771a1b4af404ab69bdfe001fbd", 0x57D9FD, "4"),
            (0x4C7700, 0x169, "f9dcbee38654ea1893380399e48eeab9c0980e86c7eebca2eec0f100caf8e7ed", 0x4C7866, "0xc"),
            (0x57E3B0, 0x55, "1306552a86f14f91fb203d34135eecd674cad720d5f449cd35ad8a006cde5196", 0x57E402, "4"),
            (0x46DEA0, 0xD, "78111bcb042526e8f7fcdf9f75de9d473ae60bb16a1499829884253a26e2628f", 0x46DEAC, ""),
            (0x46DEB0, 0xAE, "cb1e156ee7424b0bc2dd1978ed36dd35f5c62919e777789f6ff9ad235483fef1", 0x46DF5B, "4"),
            (0x4CFE90, 0x7, "6118cbbb36e4355acfbf5a31186e9ab4c9caf410b98fa289be1c83d2ec9859d9", 0x4CFE96, ""),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)
                last = self.instructions(address, size)[-1]
                self.assertEqual((last.address, last.mnemonic, last.op_str),
                                 (last_address, "ret", operand))

    def test_pet_virtual_slots_and_flag_accessor(self):
        for slot, target in {
            0x8EC: 0x57D920, 0x930: 0x4CFE90, 0x8FC: 0x57E3B0,
            0x8F0: 0x57DA00, 0x474: 0x4D3620,
        }.items():
            self.assertEqual(struct.unpack("<I", self.read(0x5B7E28 + slot, 4))[0], target)
        self.assertEqual(
            [(i.mnemonic, i.op_str) for i in self.instructions(0x4CFE90, 7)],
            [("mov", "al, byte ptr [ecx + 0x3e14]"), ("ret", "")],
        )

    def test_startup_seed_selection_clothing_geometry_and_sound_order(self):
        body = self.instructions(0x57D920, 0xE0)
        self.assertEqual([(i.address, i.op_str) for i in body if i.mnemonic == "call"], [
            (0x57D924, "0x4783f0"), (0x57D937, "dword ptr [eax + 0x930]"),
            (0x57D947, "dword ptr [edx + 0x8fc]"), (0x57D98E, "0x4c7700"),
            (0x57D9C2, "0x4c7870"), (0x57D9CD, "dword ptr [edx + 0x8f0]"),
            (0x57D9E1, "dword ptr [eax + 0x474]"), (0x57D9F6, "0x48ba90"),
        ])
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x57D929: ("mov", "ecx, dword ptr [eax + 0x274]"),
            0x57D931: ("je", "0x57d95b"),
            0x57D93F: ("jne", "0x57d95b"),
            0x57D943: ("push", "1"),
            0x57D951: ("jge", "0x57d966"),
            0x57D953: ("mov", "eax, dword ptr [esi + 0x3e10]"),
            0x57D95B: ("mov", "eax, dword ptr [esi + 0x3e10]"),
            0x57D961: ("or", "edi, 0xffffffff"),
            0x57D966: ("mov", "ecx, dword ptr [0x66aa10]"),
            0x57D96E: ("shl", "eax, 4"),
            0x57D971: ("mov", "edx, dword ptr [eax + ecx + 0xc]"),
            0x57D975: ("mov", "eax, dword ptr [edx + 0x4c]"),
            0x57D978: ("mov", "ecx, dword ptr [esi + 0x4b64]"),
            0x57D97F: ("push", "eax"),
            0x57D980: ("mov", "eax, dword ptr [esp + 0x14]"),
            0x57D984: ("push", "eax"),
            0x57D985: ("push", "esi"),
            0x57D986: ("add", "ecx, 0x1414"),
            0x57D98C: ("mov", "bl, 1"),
            0x57D995: ("jl", "0x57d9c9"),
            0x57D999: ("mov", "eax, dword ptr [0x66aa00]"),
            0x57D99E: ("shl", "ecx, 5"),
            0x57D9A1: ("add", "ecx, edi"),
            0x57D9A3: ("lea", "edx, [edi + ecx*2]"),
            0x57D9A6: ("shl", "edx, 4"),
            0x57D9A9: ("cmp", "dword ptr [edx + eax + 0x318], 0x4d3"),
            0x57D9B4: ("jbe", "0x57d9c9"),
            0x57D9B6: ("mov", "eax, dword ptr [esi + 0x4b64]"),
            0x57D9C7: ("mov", "bl, al"),
            0x57D9D3: ("test", "bl, bl"),
            0x57D9D6: ("jne", "0x57d9e7"),
            0x57D9DA: ("push", "0xf3"),
            0x57D9E7: ("mov", "ecx, dword ptr [esi + 0x4b64]"),
            0x57D9ED: ("add", "ecx, 0x4654"),
        }.items():
            with self.subTest(address=hex(address)):
                self.assertEqual(at[address], expected)
        # Registry stride is (1 + 2 * (32 + 1)) * 16 = 0x430.
        # The fresh registry load follows the aggregate callback; the clothing
        # threshold uses unsigned JBE, while the breed index uses signed JL.

    def test_breed_index_selects_live_shell_word_and_scans_first_matching_record(self):
        body = self.instructions(0x57E3B0, 0x55)
        self.assertEqual([(i.address, i.op_str) for i in body if i.mnemonic == "call"],
                         [(0x57E3B3, "0x4783f0"), (0x57E3BC, "0x4783f0")])
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x57E3BA: ("je", "0x57e3d1"),
            0x57E3C1: ("mov", "cl, byte ptr [eax + 0x2b]"),
            0x57E3C6: ("je", "0x57e3d1"),
            0x57E3C8: ("mov", "si, word ptr [esi + 0x3e16]"),
            0x57E3D1: ("mov", "si, word ptr [esi + 0x3694]"),
            0x57E3D8: ("mov", "ecx, dword ptr [0x66aa04]"),
            0x57E3E2: ("jle", "0x57e3fa"),
            0x57E3E4: ("mov", "edx, dword ptr [0x66aa00]"),
            0x57E3EA: ("cmp", "si, word ptr [edx]"),
            0x57E3ED: ("je", "0x57e3fa"),
            0x57E3EF: ("inc", "eax"),
            0x57E3F0: ("add", "edx, 0x430"),
            0x57E3F8: ("jl", "0x57e3ea"),
            0x57E3FD: ("jl", "0x57e402"),
            0x57E3FF: ("or", "eax, 0xffffffff"),
        }.items():
            self.assertEqual(at[address], expected)
        # RET 4 consumes a parameter that this implementation never reads.
        self.assertFalse(any("[esp" in i.op_str for i in body))

    def test_aggregate_prepares_auxiliaries_and_replaces_three_library_clones(self):
        body = self.instructions(0x4C7700, 0x169)
        self.assertEqual([(i.address, i.op_str) for i in body if i.mnemonic == "call"], [
            (0x4C771D, "0x4c6e60"), (0x4C7757, "0x4c6e60"),
            (0x4C7779, "dword ptr [edx]"), (0x4C778D, "dword ptr [eax + 8]"),
            (0x4C77B2, "dword ptr [edx]"), (0x4C77C6, "dword ptr [eax + 8]"),
            (0x4C77E7, "dword ptr [edx]"), (0x4C77FD, "dword ptr [eax + 8]"),
            (0x4C7823, "0x470390"), (0x4C782F, "0x46deb0"),
            (0x4C783C, "0x46dea0"), (0x4C784A, "0x470390"),
            (0x4C7851, "0x46dea0"),
        ])
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x4C7711: ("mov", "eax, dword ptr [ebx + 4]"),
            0x4C7715: ("mov", "ecx, dword ptr [ebp + 0x5a760]"),
            0x4C772C: ("mov", "dword ptr [esp + 0x10], edx"),
            0x4C7730: ("cmp", "dword ptr [eax + 0x5bb90], edi"),
            0x4C7736: ("je", "0x4c776b"),
            0x4C7738: ("mov", "esi, 0x5bba0"),
            0x4C773D: ("mov", "ecx, dword ptr [ebx + 0x4b64]"),
            0x4C7748: ("je", "0x4c7760"),
            0x4C774A: ("mov", "eax, dword ptr [eax + 0x5a760]"),
            0x4C7752: ("je", "0x4c7760"),
            0x4C7754: ("push", "edi"),
            0x4C775C: ("mov", "edx, dword ptr [esp + 0x10]"),
            0x4C7760: ("add", "esi, 4"),
            0x4C7763: ("cmp", "esi, 0x5bbb0"),
            0x4C7769: ("jl", "0x4c773d"),
            0x4C7777: ("push", "1"),
            0x4C777F: ("mov", "dword ptr [ebp + 0x8b8], edi"),
            0x4C7798: ("lea", "esi, [ebp + 0x1e274]"),
            0x4C779E: ("mov", "dword ptr [ebp + 0x8b8], eax"),
            0x4C77B0: ("push", "1"),
            0x4C77B8: ("mov", "dword ptr [esi + 0x8b8], edi"),
            0x4C77CD: ("lea", "edi, [ebp + 0x3c4e8]"),
            0x4C77D3: ("mov", "dword ptr [esi + 0x8b8], eax"),
            0x4C77E5: ("push", "1"),
            0x4C77E9: ("mov", "dword ptr [edi + 0x8b8], 0"),
            0x4C780B: ("mov", "dword ptr [edi + 0x8b8], eax"),
            0x4C7811: ("mov", "edx, dword ptr [ebx + 0x3080]"),
            0x4C7834: ("mov", "ebx, dword ptr [ebx + 0x3080]"),
            0x4C7841: ("push", "eax"),
            0x4C784F: ("mov", "ecx, esi"),
            0x4C7857: ("mov", "dword ptr [ebp + 0x5a75c], eax"),
        }.items():
            with self.subTest(address=hex(address)):
                self.assertEqual(at[address], expected)
        # Juvenile loading gets the adult section seed, then publication reads
        # the adult seed again after that call, rather than reusing the value.
        self.assertEqual([(i.mnemonic, i.op_str) for i in self.instructions(0x46DEA0, 0xD)], [
            ("mov", "eax, dword ptr [ecx + 0x8b0]"),
            ("mov", "eax, dword ptr [eax + 0x104]"), ("ret", ""),
        ])

    def test_little_one_path_uses_last_backslash_and_preserves_directory_prefix(self):
        imports = {
            item.address: (library.dll, item.name)
            for library in self.pe.DIRECTORY_ENTRY_IMPORT for item in library.imports
        }
        self.assertEqual(imports[0x5A7358], (b"MSVCRT.dll", b"strrchr"))
        body = self.instructions(0x46DEB0, 0xAE)
        self.assertEqual([(i.address, i.op_str) for i in body if i.mnemonic == "call"], [
            (0x46DEBE, "dword ptr [0x5a7358]"),
            (0x46DEF0, "dword ptr [0x5a7358]"),
        ])
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x46DEB5: ("mov", "edi, dword ptr [ebp + 0x8b0]"),
            0x46DEBB: ("push", "0x5c"),
            0x46DEC9: ("je", "0x46df31"),
            0x46DEDF: ("mov", "edi, ebx"),
            0x46DEE8: ("push", "0x5c"),
            0x46DEF6: ("mov", "byte ptr [eax + 1], 0"),
            0x46DEFA: ("lea", "edi, [ebp + 0x33a8]"),
            0x46DF1B: ("dec", "edi"),
            0x46DF23: ("mov", "eax, ebx"),
            0x46DF31: ("lea", "edi, [ebp + 0x33a8]"),
            0x46DF3E: ("mov", "eax, dword ptr [esp + 0x10]"),
            0x46DF4A: ("mov", "edi, eax"),
        }.items():
            self.assertEqual(at[address], expected)
        # No separator means copying field33a8 directly; forward slash is
        # never searched and there is no extension replacement or normalization.


if __name__ == "__main__":
    unittest.main()
