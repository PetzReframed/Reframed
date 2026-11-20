"""Read-only complete original numeric resource-loader evidence."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeMemoryResourceLoadingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Numeric resource loader requires the verified executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_body_and_native_error_scope(self):
        self.assertEqual(sha256(self.read(0x442460, 0x248)).hexdigest(),
                         "03b21b6695421e538043d4537b3b91aca0da7d7d295d19eaaeb158f714f378e2")
        self.assertEqual(self.read(0x442629, 3), bytes.fromhex("c21000"))
        self.assertEqual(self.read(0x4426A5, 3), bytes.fromhex("c21000"))
        self.assertEqual(struct.unpack("<8I", self.read(0x5D9598, 32)),
                         (0x19930520, 2, 0x5D95B8, 1, 0x5D95C8, 0, 0, 0))
        self.assertEqual(struct.unpack("<6I", self.read(0x5D95C8, 24)),
                         (0, 0, 1, 1, 0x5D95E0, 0))
        self.assertEqual(struct.unpack("<4I", self.read(0x5D95E0, 16)),
                         (0, 0x63ABC0, 0, 0x44262C))
        self.assertEqual(self.read(0x63ABC8, 17), b".?AW4ErrorType@@\0")

    def test_module_numeric_id_binary_copy_and_failure_order(self):
        for address, encoded in (
            (0x442494, "8b38"),  # first module, no module walk
            (0x44249D, "8bb818050000"),  # shell base module
            (0x4424A9, "81e2ffff0000"),  # low WORD resource id
            (0x4424B5, "ff1580715a00"),  # FindResourceA
            (0x442514, "ff1574715a00"),  # SizeofResource
            (0x44251F, "ff1570715a00"),  # LoadResource
            (0x442587, "83e1fe"),  # discard zero-init flag only
            (0x44258E, "ff5004"),
            (0x4425E1, "c1e902f3a58bca83e103f3a4"),  # forward DWORD then byte copies
            (0x442611, "ff157c715a00"),
            (0x44263A, "8a451484c0"),  # throw flag low byte
            (0x442675, "a1c0966600c705c096660000000000"),
        ):
            expected = bytes.fromhex(encoded)
            with self.subTest(address=hex(address)):
                self.assertEqual(self.read(address, len(expected)), expected)
        self.assertEqual(self.read(0x63B240, 4), b"%ld\0")
        # Resource release precedes optional rethrow, which leaves shared code live.
        self.assertEqual(self.read(0x442634, 6), bytes.fromhex("ff157c715a00"))
        self.assertEqual(self.read(0x442670, 1), b"\xe8")


if __name__ == "__main__":
    unittest.main()
