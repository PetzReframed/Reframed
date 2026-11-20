"""Original appearance reset/override and nested restoration evidence."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeBallzAppearanceEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Appearance requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    @classmethod
    def tearDownClass(cls):
        cls.pe.close()

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def instructions(self, start, end):
        return {i.address: (i.mnemonic, i.op_str)
                for i in self.decoder.disasm(self.read(start, end - start), start)}

    def test_full_bodies_and_unwind_metadata(self):
        for start, end, digest in (
            (0x457690, 0x4576A8, "a6523ab86a92ea5e84fcad701d3d39be702ea361eee91a2bfce9b2198324ad77"),
            (0x457710, 0x4577A0, "d22cb3c93a9df12040c78f27e72e0c27b007eefc59e7be2fe62f3979bf240eac"),
            (0x457870, 0x457AB0, "9d46df97ecec1d99af41a03381def1e85161191c682677d39951d89a8f1f2ad5"),
            (0x595FF0, 0x596015, "c33f20bcb6b084e8cdc457056e8513f708d80c4ff5be1e07758be8f26d538cd7"),
            (0x5D9B10, 0x5D9B48, "916a3e3da33935e4336bda6b85b9363a99d5a582ba2f4c30fef7fdf5974e5abf"),
        ):
            self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)
        self.assertEqual(struct.unpack("<6I", self.read(0x5D9B30, 24)),
                         (0xFFFFFFFF, 0x595FF0, 0, 0x595FF8, 0, 0x596000))

    def test_two_detaches_texture_reload_and_scope_restoration_order(self):
        at = self.instructions(0x457870, 0x457AB0)
        self.assertEqual([(a, operand) for a, (op, operand) in at.items() if op == "call"], [
            (0x4578AE, "0x428e40"), (0x4578D8, "0x428e40"), (0x4578F5, "0x519180"),
            (0x457902, "0x469940"), (0x457936, "0x4c6a20"), (0x45794E, "0x454120"),
            (0x45795B, "0x457690"), (0x457978, "0x457710"), (0x4579D9, "0x45b3a0"),
            (0x457A18, "dword ptr [eax]"), (0x457A26, "0x463ff0"),
            (0x457A41, "0x4920f0"), (0x457A97, "0x428b80")])
        self.assertEqual(at[0x4578B7], ("mov", "ecx, dword ptr [esi + 0xc]"))
        self.assertEqual(at[0x4578BE], ("mov", "eax, dword ptr [ecx + 0x184]"))
        self.assertEqual(at[0x457957], ("mov", "byte ptr [esp + 0x30], bl"))
        self.assertEqual(at[0x457A82], ("mov", "dword ptr [esp + 0x30], 0xffffffff"))
        self.assertEqual(at[0x457A8F], ("mov", "ecx, dword ptr [ebp + 0x3218]"))

    def test_reset_offsets_and_override_mode_gate(self):
        at = self.instructions(0x457870, 0x457AB0)
        for address, expected in {
            0x4578E2: ("lea", "edi, [esi + 0x78e9]"),
            0x457907: ("lea", "eax, [esi + 0x7b24]"),
            0x45790D: ("mov", "ecx, 0xf"),
            0x457912: ("mov", "dword ptr [eax], 0xffffffff"),
            0x457929: ("lea", "edx, [eax + 0xdfd4]"),
            0x45792F: ("lea", "ecx, [eax + 0xd7d4]"),
            0x457942: ("add", "eax, 0x35c0"),
            0x457964: ("cmp", "byte ptr [eax + 1], bl"),
            0x45796D: ("cmp", "byte ptr [eax], bl"),
        }.items():
            self.assertEqual(at[address], expected)
        self.assertEqual(0x7B24 - 14 * 4, 0x7AEC)

    def test_override_storage_and_live_root_color_lookup(self):
        at = self.instructions(0x457710, 0x4577A0)
        for address, expected in {
            0x45771D: ("mov", "edx, dword ptr [ecx + 4]"),
            0x45772D: ("jge", "0x457732"),
            0x45772F: ("mov", "edx, dword ptr [eax + 4]"),
            0x457734: ("lea", "edx, [ecx + 8]"),
            0x457743: ("mov", "esi, 0x200"),
            0x457751: ("lea", "eax, [ecx + 0x208]"),
            0x45775B: ("lea", "edi, [esi + 0x7aec]"),
            0x457761: ("mov", "esi, 0xf"),
            0x45777B: ("mov", "esi, dword ptr [ebp + 0xc]"),
            0x45777E: ("mov", "edi, dword ptr [ecx + eax - 0xd590]"),
            0x457785: ("mov", "esi, dword ptr [esi + 0x184]"),
        }.items():
            self.assertEqual(at[address], expected)
        self.assertEqual(0xD7D4 - 0xD590, 0x244)
        self.assertEqual(0x244 + 512 * 4, 0xA44)

    def test_protected_textures_and_live_loop_bound(self):
        at = self.instructions(0x457870, 0x457AB0)
        self.assertEqual(at[0x4579C4], ("cmp", "byte ptr [eax + 0x11c], bl"))
        self.assertEqual(at[0x4579CC], ("cmp", "dword ptr [eax + 0x120], ebx"))
        self.assertEqual(at[0x4579D2], ("jl", "0x457a5c"))
        self.assertEqual(at[0x4579DE], ("mov", "eax, dword ptr [esi + 0x184]"))
        self.assertEqual(at[0x457A21], ("push", "0x144"))
        self.assertEqual(at[0x457A5C], ("mov", "edx, dword ptr [esi + 0xc]"))
        self.assertEqual(at[0x457A6A], ("mov", "ecx, dword ptr [eax + 0xc]"))
        self.assertEqual(at[0x457A6D], ("mov", "edx, dword ptr [eax + 8]"))
        self.assertEqual(at[0x457A70], ("add", "ecx, edx"))
