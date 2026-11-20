"""Read-only native XMemory loading evidence; no original code execution."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeMemoryLoadingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Memory loading requires the verified executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_native_complete_bodies_include_both_backend_catches(self):
        for start, end, digest in (
            (0x441CE0, 0x441DCE, "7fa3b8faf99c16074514743242228efe925b77931f23ee80b3852b6cf4586d6d"),
            (0x441DD0, 0x44202B, "2fb02459bf6ccfd43e53c7e31ac696f7a6fbceaf6f595c2c9ca037f5f73b862c"),
            (0x442030, 0x4422FA, "e9f7cdc0bab08f95ccc018b62427dd3beeaccaa12ad30f3387b673e5e5e1a1e6"),
            (0x442300, 0x442452, "8e67a8af8b5ef7ac4f438d168f8f3c1f1692522599cf7bee73a021da589366f8"),
            (0x490090, 0x4901EC, "2b1843ef96341b38995cff0062f36c70667e24b012064e47714f63e511e19dab"),
            (0x4902D0, 0x490315, "308fa839fb88cd8be6ff54825e8eca4b559ad1559afe54ae72f48f49c69ed1dc"),
            (0x490320, 0x490399, "7e246966b227b2adf796e446d54da59929070cc48036b7549bc007176cac1775"),
            (0x441AD0, 0x441B19, "e35c84ffabc63873f835d1805304a05e6e7d725933cc303ce32892a41a1b18b2"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_native_call_targets_flags_and_exception_scopes(self):
        for site, target in (
            (0x441D0F, 0x441DD0), (0x441D24, 0x442030),
            (0x441D34, 0x442030), (0x441D49, 0x441DD0),
            (0x441E4E, 0x490090), (0x442097, 0x442300),
            (0x442317, 0x4902D0), (0x442322, 0x490320),
        ):
            with self.subTest(site=hex(site)):
                self.assertEqual(self.read(site, 1), b"\xe8")
                displacement, = struct.unpack("<i", self.read(site + 1, 4))
                self.assertEqual(site + 5 + displacement, target)
        for site, encoded in (
            (0x441CFB, "8a4818"), (0x441DF3, "83e018"),
            (0x441DF9, "3c10"), (0x442050, "83e018"), (0x442054, "3c08"),
            (0x441EA2, "a804"), (0x441EAC, "24fe"),
            (0x44212B, "80790162"), (0x4421B2, "803c300d"),
            (0x441FD5, "a3c4966600"), (0x441FDA, "8935c0966600"),
            (0x4422B4, "c705c096660000000000"), (0x4422C1, "a3c4966600"),
        ):
            expected = bytes.fromhex(encoded)
            with self.subTest(site=hex(site)):
                self.assertEqual(self.read(site, len(expected)), expected)
        # Both handlers catch ErrorType, but only the disk catch frees memory.
        for address, handler in ((0x5D9530, 0x441FC7), (0x5D9588, 0x4422AF)):
            self.assertEqual(struct.unpack("<4I", self.read(address, 16)),
                             (0, 0x63ABC0, 0, handler))

    def test_native_resource_priority_preserves_wav_override_and_live_lists(self):
        for site, encoded in (
            (0x442381, "e86a600300"), (0x442386, "8b8018050000"),
            (0x4423C1, "8b882c050000"), (0x4423D0, "8b8028050000"),
            (0x44240A, "8b8820050000"), (0x442419, "8b801c050000"),
        ):
            expected = bytes.fromhex(encoded)
            with self.subTest(site=hex(site)):
                self.assertEqual(self.read(site, len(expected)), expected)
        self.assertEqual(self.read(0x63E6EC, 4), b"WAV\0")
        self.assertEqual(self.read(0x442222, 10), bytes.fromhex("8b4de051ff157c715a00"))


if __name__ == "__main__":
    unittest.main()
