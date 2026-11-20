"""Read-only original-byte evidence for Plans 0, 7, 19, 43 and 54 (plan batch E)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile

# id, name, vtable, execute start, end (exclusive), body SHA-256
PLANS = [
    (0, b"actNeglected", 0x5BEC28, 0x5525B0, 0x552775, "55ed30cb8d4cb2ae0690555e3c13bf4b868c7e714d37b2a6cd3474e1d704a9e4"),
    (7, b"bringToyInShame", 0x5BEBB8, 0x5541E0, 0x55435D, "e20d03eed68000042e60beb2fedf66d86ddf7fc4facdec31f03f591183596df8"),
    (19, b"comfortPet", 0x5BEAF8, 0x557670, 0x557982, "360b8d22509c5c38e1e32e305bbc0e402583deff1c74a4ccedfde2af52e7eda3"),
    (43, b"jumpThroughHoop", 0x5BECF8, 0x55DF50, 0x55E3E9, "78d12f5bd8391116ae422c281e9d05d6ac6846876e6f4ce0fce3fe0bb0f5d6dd"),
    (54, b"mothering", 0x5BEDA8, 0x5606C0, 0x560A7A, "7eaaf732c1d7af36618b35e1b77e156e71d2773824050d1141a43c5d7ed91c9d"),
]


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original plan batch E evidence")
class NativePlanBatchEEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Plan batch E evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_names_vtables_and_bodies(self):
        for plan_id, name, vtable, start, end, digest in PLANS:
            with self.subTest(plan=plan_id):
                self.assertEqual(self.read(self.dword(0x651088 + (plan_id + 1) * 4), len(name) + 1), name + b"\0")
                self.assertEqual(self.dword(vtable + 4), start)
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_phase_maps(self):
        maps = {0x554374: (13, {0: 0, 4: 1, 8: 2, 12: 3}, 4),
                0x5579B4: (53, {0: 0, 2: 1, 4: 2, 8: 0, 10: 3, 12: 4, 40: 5, 44: 6, 45: 7, 46: 8, 48: 9, 50: 10, 52: 4}, 11),
                0x55E414: (17, {0: 0, 2: 1, 4: 2, 5: 3, 7: 4, 8: 5, 9: 6, 12: 7, 16: 8}, 9),
                0x560A9C: (17, {0: 0, 1: 1, 4: 2, 5: 1, 8: 3, 11: 4, 12: 5, 16: 6}, 7)}
        for address, (count, handlers, default) in maps.items():
            with self.subTest(map=hex(address)):
                self.assertEqual(list(self.read(address, count)), [handlers.get(i, default) for i in range(count)])

    def test_act_neglected_banner_and_staging_constants(self):
        body = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x5525B0, 0x1C5), 0x5525B0)]
        for item in (("push", "0x11"), ("push", "0x10"), ("call", "0x490a00"), ("call", "0x4b3c80"),
                     ("mov", "edi, 0x647d28"), ("mov", "ecx, 0x90"), ("push", "0x1f5"), ("cmp", "eax, 0x60"),
                     ("add", "eax, 0x42"), ("push", "7"), ("call", "dword ptr [edx + 0x72c]")):
            self.assertIn(item, body)
        self.assertEqual(self.read(0x4B3C80, 6), bytes.fromhex("a140a26600c3"))

    def test_mothering_prepushed_3e0_arguments(self):
        body = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x560787, 0x60), 0x560787)]
        calls = [op for name, op in body if name == "call"]
        self.assertEqual(calls[:4], ["dword ptr [edx + 0x3a0]", "dword ptr [eax + 0x8f4]", "dword ptr [ebx + 0x374]", "dword ptr [ebx + 0x3e0]"])
        self.assertIn(("cmp", "eax, -2"), body)
        self.assertIn(("mov", "eax, 0xa"), body)


if __name__ == "__main__":
    unittest.main()
