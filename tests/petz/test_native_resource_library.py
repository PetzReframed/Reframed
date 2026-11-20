"""Read-only canonical XLibraryList RTTI, virtual slots and complete method bytes."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativeResourceLibraryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Library evidence requires the verified executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_canonical_rtti_and_virtual_order(self):
        for vtable, name, methods in (
            (0x5A896C, b".?AVXLibraryListSmall@@", (0x42B030, 0x42B050, 0x42AEE0)),
            (0x5AA474, b".?AVXLibraryListLarge@@", (0x46D440, 0x46D900, 0x46D8A0)),
        ):
            with self.subTest(vtable=hex(vtable)):
                self.assertEqual(struct.unpack("<3I", self.read(vtable, 12)), methods)
                locator, = struct.unpack("<I", self.read(vtable - 4, 4))
                descriptor, = struct.unpack("<I", self.read(locator + 12, 4))
                self.assertEqual(self.read(descriptor + 8, len(name) + 1), name + b"\0")

    def test_complete_clone_handles_and_destructor_bytes(self):
        for start, end, digest in (
            (0x42AEE0, 0x42AFB1, "a45b48e6ebc9f7eedf4d01c8b44f11a567d389626d01c78446a42d84605c9f8d"),
            (0x42AFF0, 0x42B025, "3c8f560ae87366c7851b571961688ecb2a731b76fe3554133b9daf3f42490640"),
            (0x42B030, 0x42B04E, "ba9ed906c5cb10e4adbf2b907726edd4088ba72287732eaf4a2b2c276647150c"),
            (0x42B050, 0x42B054, "108eb05660dfe1a041240deb6da273082575a75017fa45a5f13e0086c713bc3d"),
            (0x46D1C0, 0x46D2BD, "69473deb2e16ba1664d0419d466e455b34b95bb387842b30b16260326812aa81"),
            (0x46D440, 0x46D45E, "f2c908a090febe5ca0f9de8f182925c57b159faf07dcd29dbcb9ac2ff31de313"),
            (0x46D460, 0x46D603, "d1a9d4a3d73f4e006aca3d255b314cb6623b7a4c5c1f087a412b719a8e22c6a0"),
            (0x46D610, 0x46D6B5, "5afc873c4c154a5413185f64eb7d9e2a40dedb4d78035ae9184b77d944d45e87"),
            (0x46D8A0, 0x46D8FD, "50319c1476dd5602ef837fc58e3417c83539b3b3a11e3987796ff0f2a3664b35"),
            (0x46D900, 0x46D904, "74032ad0e931f3c4730df99da43479f9f5315cc898c7c8614278631cb2c16a62"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_virtual_call_sites_and_no_module_release_in_large_destructor(self):
        for address, encoding in (
            (0x4419BD, "ff5008"), (0x4349DF, "ff5008"), (0x49202C, "ff5208"),
            (0x441ABC, "6a01ff12"), (0x46D527, "ff5208"),
            (0x46D655, "6a01ff12"), (0x46D4D7, "f3ab"),
            (0x42AF81, "897008"), (0x46D270, "8b0e"),
        ):
            expected = bytes.fromhex(encoding)
            self.assertEqual(self.read(address, len(expected)), expected)
        for address, target in ((0x46D443, 0x46D610), (0x46D8D6, 0x46D460),
                                (0x46D673, 0x463FE0), (0x46D68F, 0x463FE0),
                                (0x42B033, 0x46D1C0)):
            self.assertEqual(self.read(address, 1), b"\xe8")
            delta, = struct.unpack("<i", self.read(address + 1, 4))
            self.assertEqual(address + 5 + delta, target)

    def test_constructor_and_destructor_unwind_tables(self):
        for info, expected in (
            (0x5D8898, (0xFFFFFFFF, 0x595460, 0, 0x59546B, 1, 0x595473)),
            (0x5D9FC8, (0xFFFFFFFF, 0x596480, 0, 0x596488)),
            (0x5DA030, (0xFFFFFFFF, 0x5964F0, 0, 0x5964F8, 1, 0x596503)),
            (0x5DA068, (0xFFFFFFFF, 0x596520, 0, 0x596528, 1, 0x596533)),
            (0x5DA0A0, (0xFFFFFFFF, 0x596550)),
        ):
            table, = struct.unpack("<I", self.read(info + 8, 4))
            self.assertEqual(struct.unpack("<" + "I" * len(expected), self.read(table, len(expected) * 4)),
                             expected)
        for address in (0x5964FE, 0x596509, 0x59652E, 0x596539):
            self.assertEqual(self.read(address, 1), b"\xe9")
            delta, = struct.unpack("<i", self.read(address + 1, 4))
            self.assertEqual(address + 5 + delta, 0x482160)
        self.assertEqual(self.read(0x482160, 26),
                         bytes.fromhex("568bf18b0685c0740f50e8711efeff83c404c706000000005ec3"))


if __name__ == "__main__":
    unittest.main()
