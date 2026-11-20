"""Original module loader, path resolution and Win32 import evidence."""
from hashlib import sha256
import os
from pathlib import Path
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeModuleLoadingEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Module loading requires the verified executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    @classmethod
    def tearDownClass(cls):
        cls.pe.close()

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def test_complete_bodies_and_actual_path_literals(self):
        for address, size, digest in (
            (0x479330, 0x133, "503bb55421fd7a0121d6c09543a671a7fbee695f1164b7303a1b1cd65070432f"),
            (0x479470, 0xD1, "4f6812e918050a0a02ac970694ccf1173cd24df66194300cd5b2e9c0498d0709"),
            (0x490050, 0x40, "f5ccc0942cc95eac56c7c8357d6b5ea5bff29c009a31f1e093dab24b3252d261"),
        ):
            self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)
        for address, value in ((0x6414C8, b".\0"), (0x63B5A4, b"\\\0"),
                               (0x6414FC, b"GetDLLVersion\0")):
            self.assertEqual(self.read(address, len(value)), value)
        self.assertEqual(self.read(0x479462, 1), b"\xc3")
        self.assertEqual(self.read(0x47953E, 3), bytes.fromhex("c21000"))

    def test_platform_calls_progress_flag_and_invalid_module_error_order(self):
        imports = {entry.address: entry.name for library in self.pe.DIRECTORY_ENTRY_IMPORT for entry in library.imports}
        self.assertEqual({address: imports[address] for address in (0x5A7104, 0x5A7108, 0x5A7114, 0x5A7118)}, {
            0x5A7104: b"LoadLibraryExA", 0x5A7108: b"LoadLibraryA",
            0x5A7114: b"GetProcAddress", 0x5A7118: b"FreeLibrary",
        })
        body = list(self.decoder.disasm(self.read(0x479470, 0xD1), 0x479470))
        calls = [(instruction.address, instruction.op_str) for instruction in body if instruction.mnemonic == "call"]
        self.assertEqual(calls, [
            (0x479480, "0x47acf0"), (0x479495, "0x479330"),
            (0x4794B1, "dword ptr [0x5a7104]"), (0x4794BE, "dword ptr [0x5a7108]"),
            (0x4794D4, "dword ptr [0x5a7114]"), (0x4794DF, "dword ptr [0x5a7118]"),
            (0x4794F0, "0x490050"), (0x479513, "0x4098f0"), (0x47952E, "0x5942c0"),
        ])
        # No call through the returned version pointer; only TEST/JNE checks it.
        self.assertEqual(self.read(0x4794DA, 4), bytes.fromhex("85c07555"))
        self.assertEqual(self.read(0x47949A, 7), bytes.fromhex("8a9c2424010000"))
        self.assertEqual(self.read(0x4794F8, 10), bytes.fromhex("c705c09666000a000000"))
        self.assertEqual(self.read(0x479518, 5), bytes.fromhex("a1c0966600"))
        self.assertEqual(self.read(0x479470, 6), bytes.fromhex("8b0d808a6600"))
        self.assertEqual(self.read(0x47933D, 5), bytes.fromhex("a1808a6600"))
