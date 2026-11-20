"""Read-only original-byte evidence that the 32-bit CRT clock fails after 2038."""

from hashlib import sha256
import os
from pathlib import Path
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original time_t evidence")
class NativeTime2038EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe"
        data = path.read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("time_t evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        cls.imports = {imported.address: (entry.dll.decode(), imported.name.decode())
                       for entry in cls.pe.DIRECTORY_ENTRY_IMPORT for imported in entry.imports if imported.name}

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def instructions(self, address, size):
        return [(i.address, i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(address, size), address)]

    def test_clock_conversion_and_difference_are_msvcrt_32_bit_imports(self):
        self.assertEqual(self.imports[0x5A740C], ("MSVCRT.dll", "time"))
        self.assertEqual(self.imports[0x5A73A4], ("MSVCRT.dll", "localtime"))
        self.assertEqual(self.imports[0x5A742C], ("MSVCRT.dll", "difftime"))
        # 57eb30 birth due: time(NULL), then difftime(now, PetzInfo+0x5bb98).
        self.assertEqual(self.read(0x57EB35, 26), bytes.fromhex(
            "ff150c745a008bb6644b00008b8e98bb05005150ff152c745a00"))

    def test_launch_day_dereferences_both_localtime_results_unchecked(self):
        # 479aa5: localtime(shell+0x35c)->tm_yday, then localtime(shell+0x360).
        self.assertEqual(self.instructions(0x479AA5, 0x28), [
            (0x479AA5, "mov", "ebx, dword ptr [0x5a73a4]"), (0x479AAB, "lea", "ebp, [esi + 0x35c]"),
            (0x479AB1, "push", "ebp"), (0x479AB2, "call", "ebx"),
            (0x479AB4, "mov", "ecx, dword ptr [eax + 0x1c]"), (0x479AB7, "push", "edi"),
            (0x479AB8, "mov", "dword ptr [esp + 0x18], ecx"), (0x479ABC, "call", "ebx"),
            (0x479ABE, "mov", "edx, dword ptr [esp + 0x18]"), (0x479AC2, "mov", "ebx, dword ptr [eax + 0x1c]"),
            (0x479AC5, "add", "esp, 8"), (0x479AC8, "cmp", "edx, ebx"), (0x479ACA, "setne", "al"),
        ])
        self.assertEqual(self.read(0x479A8B, 6), bytes.fromhex("8dbe60030000"))

    def test_history_snapshot_dereferences_previous_and_current_tm_unchecked(self):
        # 4ee789: localtime(last sample) then localtime(&time(NULL)), both tm_yday.
        self.assertEqual(self.instructions(0x4EE77E, 0x2D), [
            (0x4EE77E, "mov", "esi, dword ptr [0x5a73a4]"), (0x4EE784, "mov", "eax, dword ptr [ecx + eax*4 - 4]"),
            (0x4EE788, "push", "eax"), (0x4EE789, "call", "esi"),
            (0x4EE78B, "mov", "edi, dword ptr [eax + 0x1c]"), (0x4EE78E, "push", "0"), (0x4EE790, "call", "ebp"),
            (0x4EE792, "lea", "edx, [esp + 0x18]"), (0x4EE796, "mov", "dword ptr [esp + 0x18], eax"),
            (0x4EE79A, "push", "edx"), (0x4EE79B, "call", "esi"),
            (0x4EE79D, "mov", "ecx, dword ptr [eax + 0x1c]"), (0x4EE7A0, "add", "esp, 0xc"),
            (0x4EE7A3, "cmp", "edi, ecx"), (0x4EE7A5, "je", "0x4ee8c8"),
        ])
        self.assertEqual(self.read(0x4EE76C, 6), bytes.fromhex("8b2d0c745a00"))

    def test_clock_hands_use_localtime_result_without_null_branch(self):
        body = self.instructions(0x496328, 0x75)
        self.assertEqual(body[:4], [
            (0x496328, "push", "0"), (0x49632A, "call", "dword ptr [0x5a740c]"),
            (0x496330, "mov", "dword ptr [esp + 0x14], eax"), (0x496334, "lea", "eax, [esp + 0x14]"),
        ])
        self.assertIn((0x496339, "call", "dword ptr [0x5a73a4]"), body)
        self.assertIn((0x496345, "mov", "ebx, eax"), body)
        self.assertIn((0x49639A, "fild", "dword ptr [ebx + 4]"), body)
        between = [i for i in body if 0x496339 < i[0] < 0x49639A]
        self.assertFalse([i for i in between if i[1].startswith("j") or i[1] == "test"])
        self.assertEqual([i[0] for i in between if i[2].split(",")[0] == "ebx"], [0x496345])


if __name__ == "__main__":
    unittest.main()
