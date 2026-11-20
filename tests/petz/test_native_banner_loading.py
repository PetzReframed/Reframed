import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeBannerLoadingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raw = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        assert hashlib.sha256(raw).hexdigest() == "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        cls.pe = pefile.PE(data=raw)

    def read(self, address, length):
        return self.pe.get_data(address - 0x400000, length)

    def test_complete_loader_and_resource_library_virtual(self):
        body = self.read(0x4b3af0, 164)
        self.assertEqual(hashlib.sha256(body).hexdigest(),
                         "a7fa94cde114e7096709e2dd52cb4edf387ae532ad32eb909252c024c1bfc962")
        instructions = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(body, 0x4b3af0))
        self.assertEqual([i.op_str for i in instructions if i.mnemonic == "call"],
                         ["dword ptr [eax + 4]", "0x441980", "0x441ce0", "0x4098f0",
                          "0x4426b0", "0x4b40d0", "0x442700", "0x441a60"])
        self.assertEqual(self.read(0x420910, 7).hex(), "8b81b8c9ffffc3")
        self.assertEqual(self.read(0x63b9d0, 3), b"rt\0")
        # The parser receives XMemory.field4, not the lock call's return value.
        self.assertEqual(self.read(0x4b3b5a, 6).hex(), "8b4424045250")

    def test_static_banner_tables_use_same_library_and_loader_bodies(self):
        for address in [0x5b54cc, 0x5b7604, 0x5b7de4, 0x5b887c, 0x5b9294]:
            self.assertEqual(struct.unpack("<II", self.read(address + 4, 8)), (0x420910, 0x4b3af0))


if __name__ == "__main__":
    unittest.main()
