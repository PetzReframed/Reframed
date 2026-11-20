"""Original-byte evidence for saved clothing descriptor reconstruction."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativeLnzClothingDescriptorTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(os.environ["PETZ_GAME_DIR"])
        cls.pe = PeFile(cls.root / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Descriptor evidence requires the verified executable")

    def read(self, address, size):
        at = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[at:at + size]

    def test_complete_descriptor_and_reached_loader_bodies(self):
        for first, last, digest in (
            (0x426B30, 0x426BC0, "e37fdbcd0ff6b73c8b86be3537c3dfee422d3e58a74109fd9664fb791af2fb39"),
            (0x4259C0, 0x425A2B, "fccd2fd000f6cfd40ed24ee08c86936712db1f19b2647c4534dfe361ec70a40f"),
            (0x429D80, 0x429DFC, "8f1540bdbf53326293959ae1ee3d7227cbce1ac7031914ae5182a5197807a0a1"),
            (0x429E00, 0x429EB2, "cceedce2bab4e196c82c5d65562eb5aafecde1eefafddf76b4a25d41d5c4bc09"),
            (0x426070, 0x426559, "9b7348a03df30ef981db4792de44b3f557e5f18f7ece9583c6db88fdd9818e68"),
            (0x48FAE0, 0x48FB7F, "c44acf12fc1d299945d3a7cd7bfe13d1d2001a3fa4ae1524e30590575474a130"),
            (0x42BDC0, 0x42BDF7, "da4c652d66e2e97f4a99353ea2b03721e9a25759f7b95bad1b23685d5d04a217"),
            (0x406460, 0x40646A, "599cf05ea479e2a4ab3495dfe1f0f128b7e0dd5cc97f51df2dcbad44d7fb88a2"),
        ):
            with self.subTest(first=hex(first)):
                self.assertEqual(sha256(self.read(first, last - first)).hexdigest(), digest)

    def test_full_exception_metadata_and_pointer_vector_unwind(self):
        self.assertEqual(sha256(self.read(0x5D8458, 0x128)).hexdigest(), "afe675590dd810c3143b406c33a9efdbb67d7dde4415fd19217bcabccf71051b")
        self.assertEqual(sha256(self.read(0x5D8640, 0x28)).hexdigest(), "02cef7bb80198435fc37956decc5db3983d78280f04b25090be0e9e6382ca21e")
        self.assertEqual(struct.unpack("<4I", self.read(0x5D8458, 16)), (0x19930520, 27, 0x5D8478, 1))
        self.assertEqual(self.read(0x5951A0, 3), bytes.fromhex("8d4de8"))
        self.assertEqual(self.read(0x426B9A, 8), bytes.fromhex("c744241cffffffff"))

    def test_exact_native_callees(self):
        for address, target in (
            (0x429D9A, 0x4259C0), (0x429DB6, 0x426B30), (0x429DCB, 0x429330),
            (0x429E81, 0x429D80), (0x426B86, 0x426070),
            (0x4259CA, 0x575010), (0x4259D9, 0x4783F0), (0x4259E0, 0x479470),
            (0x42609E, 0x481ED0), (0x4260A9, 0x425E60), (0x4260B7, 0x4CF360),
            (0x4260FD, 0x433B80), (0x426115, 0x432FA0), (0x4261B7, 0x432FA0),
            (0x426384, 0x4269D0), (0x426444, 0x4269D0),
            (0x4263FA, 0x48FAE0), (0x4264E4, 0x48FAE0),
            (0x4264FD, 0x45B3A0), (0x42651B, 0x425F70),
            (0x426544, 0x42BDC0), (0x42654B, 0x406460),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.read(address, 1), b"\xe8")
                displacement = struct.unpack("<i", self.read(address + 1, 4))[0]
                self.assertEqual(address + 5 + displacement, target)

    def test_slot_stride_both_string_gates_and_seed_table(self):
        for address, encoding in (
            (0x429E63, "bd11000000"), (0x429E68, "8db0c8000000"),
            (0x429E6E, "803e00"), (0x429E73, "8a4640"),
            (0x429E7A, "8d4efc"), (0x429E9D, "81c6c4000000"),
            (0x426B90, "8b442408"), (0x426B96, "8b30"),
        ):
            self.assertEqual(self.read(address, len(bytes.fromhex(encoding))), bytes.fromhex(encoding))
        self.assertEqual(struct.unpack("<3I", self.read(0x5A8948, 12)), (3, 2, 5))
        self.assertEqual(self.read(0x575010, 3), bytes.fromhex("33c0c3"))
        self.assertEqual(self.read(0x4098F0, 1), b"\xc3")
        self.assertEqual(self.read(0x46D940, 3), bytes.fromhex("8b01c3"))

    def test_original_descriptor_clz_payloads(self):
        for filename, name, expected in (
            ("Argyle Sweater.clo", "CLOT_SWEATERARGILE", "cac2e75b25b0a1bfa47a4d9cb5e62d28e360496b0abbc399c001e9ce292d8d28"),
            ("Bowler Hat.clo", "CLOT_HATBOWLER", "3d71f4764a1b2c1b55274864bfbd39e7386f20347dfa1d2b19fda2e2c0e47213"),
        ):
            payload = PeFile(self.root / "Resource" / "Clothes" / filename).get("CLZ", name)
            self.assertEqual(sha256(payload).hexdigest(), expected)


if __name__ == "__main__":
    unittest.main()
