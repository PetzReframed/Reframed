"""Original evidence for the Adoption Center slot messages and dialog 176.

Sprite_Adpt input (4dd770) calls WarningMessageWithShutoff 401b40 for an
occupied slot and 401220 for Adopt Now with empty slots. Inside DoWM_TIMER
(byte 6587d0) both store their texts and queue a shell request (7 or 6)
through 406280 instead of opening a modal; the command pass later runs
EngineWarningWithShutoff 401a80 (dialog 176, procedure 4014f0) or
EngineErrorMessage 4011e0 (401000)."""
from hashlib import sha256
import os
from pathlib import Path
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeWarningMessageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.path = Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe"
        cls.pe = PeFile(cls.path)
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Warning message evidence requires the verified original")

    def read(self, start, end):
        offset = self.pe.rva_offset(start - 0x400000, end - start)
        return self.pe.data[offset:offset + end - start]

    def check(self, start, end, expected):
        body = {row.address: (row.mnemonic, row.op_str)
                for row in Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(start, end), start)}
        for address, instruction in expected:
            with self.subTest(address=hex(address)):
                self.assertEqual(body[address], instruction)

    def test_bodies_names_and_labels(self):
        for start, end, digest in (
            (0x401B40, 0x401DEE, "c70f0164b4c5e7059e0357dbd9c45aaf15764b8e8115016bfb45dd0f2bb4e54b"),
            (0x4014F0, 0x401A72, "6fcbccd2edc006d36fa0b521682bfaf59370a4a83e244ca3583efe3213cee560"),
            (0x401A80, 0x401B40, "38799c3b59f15aba17d5c5393ecd98dfc5e9af57d813ddd824181278f23fc25e"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end)).hexdigest(), digest)
        exports = {s.name: s.address + 0x400000 for s in pefile.PE(self.path).DIRECTORY_ENTRY_EXPORT.symbols if s.name}
        for name, address in ((b"?WarningMessageWithShutoff@WarnErr@@SAHW4ErrorType@@IIPA_NIPBD2H@Z", 0x401B40),
                              (b"?EngineWarningWithShutoff@WarnErr@@SAHI@Z", 0x401A80),
                              (b"?EngineErrorMessage@WarnErr@@SAHXZ", 0x4011E0)):
            self.assertEqual(exports[name], address)
        for address, text in ((0x63A7B4, b"OK\0"), (0x63A7AC, b"Retry\0"), (0x63A7A4, b"Cancel\0")):
            self.assertEqual(self.read(address, address + len(text)), text)

    def test_sprite_adpt_slot_message_calls(self):
        self.check(0x4DD9F9, 0x4DDA1C, (
            (0x4DD9FD, ("call", "0x478410")), (0x4DDA02, ("add", "eax, 0x167")),
            (0x4DDA08, ("push", "0x1589")), (0x4DDA0D, ("push", "0x1586")), (0x4DDA12, ("push", "0x13")),
            (0x4DDA14, ("call", "0x401b40")), (0x4DDA19, ("add", "esp, 0x20")),
        ))
        self.check(0x4DDA86, 0x4DDA9E, (
            (0x4DDA86, ("push", "1")), (0x4DDA88, ("push", "0x84a50000")), (0x4DDA8D, ("push", "0x1589")),
            (0x4DDA92, ("push", "0x1587")), (0x4DDA97, ("push", "0x14")), (0x4DDA99, ("call", "0x401220")),
        ))

    def test_both_messages_defer_inside_the_timer(self):
        self.check(0x401B7E, 0x401BE8, (
            (0x401B7E, ("mov", "dword ptr [0x658648], eax")), (0x401B83, ("mov", "dword ptr [0x6696c0], ecx")),
            (0x401B89, ("cmp", "byte ptr [eax], bl")), (0x401BE2, ("add", "ecx, 0x15df")),
        ))
        self.check(0x401CE0, 0x401D2A, (
            (0x401CE0, ("mov", "al, byte ptr [0x6587d0]")), (0x401CE9, ("mov", "edi, 0x6448a8")),
            (0x401CFE, ("je", "0x401d31")), (0x401D04, ("mov", "ecx, 0x6587e0")),
            (0x401D0A, ("mov", "dword ptr [esp + 0xc], 7")), (0x401D12, ("call", "0x406280")),
            (0x401D1E, ("mov", "dword ptr [0x658688], ecx")), (0x401D24, ("mov", "eax, 0xfffffffe")),
        ))
        self.check(0x401D92, 0x401DBC, ((0x401D92, ("push", "0x4014f0")), (0x401DA5, ("push", "0xb0")),
                                        (0x401DB6, ("call", "dword ptr [0x5a75b4]"))))
        self.check(0x401220, 0x401294, (
            (0x40122B, ("mov", "al, byte ptr [0x6587d0]")), (0x401241, ("je", "0x401294")),
            (0x401272, ("mov", "dword ptr [esp + 4], 6")), (0x40127A, ("call", "0x406280")),
            (0x401285, ("mov", "eax, 0xfffffffe")),
        ))

    def test_command_pass_runs_the_deferred_messages(self):
        self.check(0x403111, 0x403124, ((0x403111, ("call", "0x4011e0")), (0x40311B, ("push", "ebx")),
                                        (0x40311C, ("call", "0x401a80"))))
        self.check(0x4011E0, 0x401217, (
            (0x4011E0, ("mov", "eax, dword ptr [0x658688]")), (0x4011F3, ("mov", "dword ptr [0x6696c0], eax")),
            (0x4011F8, ("mov", "eax, dword ptr [0x65864c]")), (0x4011FD, ("mov", "ecx, dword ptr [0x658638]")),
            (0x401203, ("mov", "edx, dword ptr [0x65863c]")), (0x40120E, ("call", "0x401000")),
        ))

    def test_dialog_176_procedure(self):
        self.check(0x4014F0, 0x401A72, (
            (0x401517, ("mov", "dword ptr [esp + 0x34], 0x451")), (0x401545, ("call", "dword ptr [0x5a75b8]")),
            (0x401553, ("sete", "al")), (0x40155D, ("test", "al, 1")), (0x4015F6, ("push", "7")), (0x40169C, ("push", "2")),
            (0x4016B6, ("call", "0x409f70")), (0x4016D0, ("mov", "dword ptr [0x658668], eax")),
            (0x401719, ("test", "cl, 4")), (0x40171E, ("mov", "edi, 4")), (0x401728, ("mov", "edi, ebp")),
            (0x40172C, ("cmp", "edi, 7")), (0x401731, ("test", "cl, 6")), (0x401736, ("mov", "edi, 2")),
            (0x401810, ("cmp", "cl, 4")), (0x401830, ("cmp", "cl, 5")), (0x401846, ("cmp", "eax, 0x40000")),
            (0x40185F, ("call", "dword ptr [0x5a75d0]")), (0x40186A, ("push", "0x452")),
            (0x4018A6, ("test", "al, 7")), (0x4018E4, ("push", "0x63a7b4")), (0x4018EF, ("push", "0x63a7ac")),
            (0x4018FC, ("push", "0x63a7a4")), (0x401951, ("push", "0x410")), (0x401975, ("call", "dword ptr [0x5a75f0]")),
            (0x4019AB, ("add", "ecx, 4")), (0x4019B4, ("sub", "eax, 4")), (0x401A32, ("push", "0x15")),
            (0x401A66, ("mov", "eax, 1")),
        ))


if __name__ == "__main__":
    unittest.main()
