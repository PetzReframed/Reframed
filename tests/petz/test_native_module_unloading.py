"""Original deferred module queue, static exit and actual flush call sites."""
from hashlib import sha256
import os
from pathlib import Path
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeModuleUnloadingEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Module unloading requires the verified executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    @classmethod
    def tearDownClass(cls):
        cls.pe.close()

    def read(self, first, last):
        return self.pe.get_data(first - 0x400000, last - first)

    def body(self, first, last):
        return {i.address: (i.mnemonic, i.op_str) for i in self.decoder.disasm(self.read(first, last), first)}

    def test_complete_initializer_exit_flush_and_small_destructor_bodies(self):
        for first, last, digest in (
            (0x46D100, 0x46D12A, "ce92f8059ea15978f5f506d35836deace0eca75b9959652527729f2ce8ef0ad1"),
            (0x46D130, 0x46D163, "e1ea28c1b8dbf23b33d23b19149f334b44f7d892f16aeebc3d0094fda5085f60"),
            (0x46D170, 0x46D1B1, "c5a5fd705d3b7153f13df17e8945331ef0ac19f2fd5d433b20449d92f036f542"),
            (0x46D1C0, 0x46D2BD, "69473deb2e16ba1664d0419d466e455b34b95bb387842b30b16260326812aa81"),
            (0x4EFA00, 0x4EFA56, "9ff2b825a8bbdc93eccca15c4832166a680fe9e3730a312a362feacb1429a75c"),
        ):
            self.assertEqual(sha256(self.read(first, last)).hexdigest(), digest)

    def test_reallocate_publishes_capacity_then_pointer_before_initializing_and_copying_live_count(self):
        at = self.body(0x4EFA00, 0x4EFA56)
        for address, instruction in (
            (0x4EFA0B, ("mov", "dword ptr [esi + 8], eax")),
            (0x4EFA12, ("call", "0x463ff0")),
            (0x4EFA17, ("mov", "ecx, dword ptr [esi + 4]")),
            (0x4EFA1E, ("mov", "dword ptr [esi], edi")),
            (0x4EFA20, ("rep stosd", "dword ptr es:[edi], eax")),
            (0x4EFA22, ("mov", "eax, dword ptr [esi + 4]")),
            (0x4EFA46, ("call", "0x463fe0")),
        ):
            self.assertEqual(at[address], instruction)

    def test_append_captures_pointer_then_publishes_count_zeroes_slot_and_reloads_source(self):
        at = self.body(0x46D1C0, 0x46D2BD)
        for address, instruction in (
            (0x46D208, ("cmp", "dword ptr [esi], 0")),
            (0x46D250, ("call", "0x4efa00")),
            (0x46D255, ("mov", "eax, dword ptr [0x6656e4]")),
            (0x46D25A, ("mov", "edx, dword ptr [0x6656e0]")),
            (0x46D261, ("mov", "dword ptr [0x6656e4], eax")),
            (0x46D26A, ("mov", "dword ptr [eax], 0")),
            (0x46D270, ("mov", "ecx, dword ptr [esi]")),
            (0x46D272, ("mov", "dword ptr [eax], ecx")),
        ):
            self.assertEqual(at[address], instruction)

    def test_flush_uses_one_import_and_live_pointer_count_without_storage_free(self):
        at = self.body(0x46D170, 0x46D1B1)
        self.assertEqual(at[0x46D17D], ("mov", "edi, dword ptr [0x5a7118]"))
        self.assertEqual(at[0x46D183], ("mov", "eax, dword ptr [0x6656e0]"))
        self.assertEqual(at[0x46D18C], ("call", "edi"))
        self.assertEqual(at[0x46D18E], ("mov", "eax, dword ptr [0x6656e4]"))
        self.assertEqual(at[0x46D196], ("jl", "0x46d183"))
        self.assertEqual(at[0x46D199], ("mov", "dword ptr [0x6656e4], 0"))
        self.assertEqual([op for mnemonic, op in at.values() if mnemonic == "call"], ["edi"])
        for first, last, call_address in ((0x402D20, 0x402D2E, 0x402D29),
                                        (0x4CE233, 0x4CE240, 0x4CE23B),
                                        (0x4F3767, 0x4F3775, 0x4F3770)):
            self.assertEqual(self.body(first, last)[call_address], ("call", "0x46d170"))

    def test_initialization_registers_storage_only_exit_guard_before_free(self):
        at = self.body(0x46D100, 0x46D12A)
        self.assertEqual(at[0x46D112], ("call", "0x463ff0"))
        self.assertEqual(at[0x46D117], ("push", "0x46d130"))
        self.assertEqual(at[0x46D121], ("call", "0x59428c"))
        at = self.body(0x46D130, 0x46D163)
        self.assertEqual(at[0x46D130], ("mov", "cl, byte ptr [0x665720]"))
        self.assertEqual(at[0x46D147], ("mov", "byte ptr [0x665720], dl"))
        self.assertEqual(at[0x46D150], ("call", "0x463fe0"))
        self.assertEqual(at[0x46D158], ("mov", "dword ptr [0x6656e0], 0"))
        self.assertEqual([op for mnemonic, op in at.values() if mnemonic == "call"], ["0x463fe0"])
