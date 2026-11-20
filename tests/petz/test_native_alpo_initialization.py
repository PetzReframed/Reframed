"""Whole-body original-byte evidence; never execute or modify the native game."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeAlpoInitializationEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Initialization requires the verified original executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_bodies_including_final_ret_without_padding(self):
        for address, size, digest, tail in (
            (0x4A6E00, 34, "dff80bf0e22b8f0d8d9604a94e1add5030f6634facb11a2e2864f09218648326", "c20800"),
            (0x4A6E70, 367, "53d55ea9baa0a8f3b134c2a5dc14c81204b18550ff5c410797c928194e385b06", "c20400"),
            (0x4A6FF0, 124, "30c85d377c3a62c2bc148dfb9a475a0d055348aafa930712d5eb4be0028493e3", "c3"),
            (0x47C9F0, 368, "095d457fdee5ace31da1ccf38a7f97cfacd775d415b089a088525d2a1bcec5ab", "c21400"),
            (0x47CB60, 1888, "db71fd00b51651ef03e5706d76299f9fb8e2fcfaacef2cda87731ab7632698df", "c21000"),
            (0x48D4D0, 80, "c489d716d4fb74602c865f6f366706acc09e65686b56d39fa889e934205a9305", "c3"),
            (0x48D650, 41, "bd4ea76874abb669074335082486686ac0204c7fcc94e476409017ec9afe1b59", "c20400"),
            (0x469B10, 9, "a18a30b9a6a2a720e17f1ea79c665af03b0df41aa37464f9b485f6ee0620a11a", "c20800"),
            (0x47ED40, 310, "db6426f037d2c0ef57e0ba3bbb07a727cd1fbd98236a465e0d39f7d565b4bd12", "c3"),
            (0x4A6FE0, 8, "aef0fa5f77db15ce2b269b4b6666d0709812693c82d2e23c69bb67195846088e", "c3"),
            (0x4CFDB0, 3, "e18aacce29affcdddaa5f641ac1ec12552e0fe9d066e6408941b1792818b8619", "c3"),
            (0x4B2670, 3, "01cb47d078b4841b8408ec4fe278efa83115c6f6e101972987507d2b2b57dcf0", "c3"),
        ):
            with self.subTest(address=hex(address)):
                body = self.read(address, size)
                self.assertEqual(sha256(body).hexdigest(), digest)
                self.assertTrue(body.endswith(bytes.fromhex(tail)))
                following = {0x47C9F0: b"\x6a", 0x47CB60: b"\x81", 0x48D4D0: b"\x53"}
                self.assertEqual(self.read(address + size, 1), following.get(address, b"\x90"))

    def test_pet_vtable_disambiguates_identity_from_script_initialization(self):
        for slot, target in (
            (0x10, 0x4CFDB0), (0x88, 0x47ED40),
            (0x188, 0x492CF0), (0x190, 0x4206D0), (0x1F4, 0x4A6E00),
        ):
            with self.subTest(slot=hex(slot)):
                self.assertEqual(struct.unpack("<I", self.read(0x5B7E28 + slot, 4))[0], target)
        self.assertEqual(self.read(0x492CF0, 5), bytes.fromhex("e9eb420100"))
        self.assertEqual(self.read(0x4D1A99, 6), bytes.fromhex("ff92f4010000"))
        self.assertEqual(self.read(0x4A6E18, 6), bytes.fromhex("ff9290010000"))
        self.assertEqual(self.read(0x47D2A6, 6), bytes.fromhex("ff9288000000"))

    def test_allocation_resource_reset_and_stack_call_targets(self):
        for address, target in (
            (0x4D0CF6, 0x47C9F0),
            (0x4A6E08, 0x4A6E70), (0x4A6F8D, 0x4783F0), (0x4A6F96, 0x4783F0),
            (0x4A6FB2, 0x4AC930), (0x4A6FD0, 0x4A6FF0),
            (0x47CA11, 0x463FF0), (0x47CA2F, 0x453920), (0x47CAC0, 0x453E50),
            (0x47CB46, 0x47CB60), (0x47CB95, 0x451110), (0x47CBA0, 0x451110),
            (0x47CBAE, 0x463FF0), (0x47CBC8, 0x441980), (0x47CBF6, 0x4426B0),
            (0x47CC3A, 0x463FF0), (0x47CC54, 0x48D4D0), (0x47CC70, 0x48D650),
            (0x47CCAC, 0x463FF0), (0x47CCC6, 0x48D4D0), (0x47CCE2, 0x48D650),
            (0x48D660, 0x463FF0), (0x47D26D, 0x46A4A0), (0x47D294, 0x469B80),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.read(address, 1), b"\xe8")
                displacement, = struct.unpack("<i", self.read(address + 1, 4))
                self.assertEqual(address + 5 + displacement, target)

    def test_alpo_character_and_pet_predicate_and_identity_slots(self):
        # Primary XSound receiver tables, not Character's small secondary table.
        for table, predicate, identity in (
            (0x5B5510, 0x4B2670, 0x594306),
            (0x5B7648, 0x4B2670, 0x594306),
            (0x5B7E28, 0x4CFDB0, 0x492CF0),
        ):
            with self.subTest(table=hex(table)):
                self.assertEqual(struct.unpack("<I", self.read(table + 0x10, 4))[0], predicate)
                self.assertEqual(struct.unpack("<I", self.read(table + 0x188, 4))[0], identity)
                self.assertEqual(struct.unpack("<I", self.read(table + 0x1F4, 4))[0], 0x4A6E00)
        self.assertEqual(self.read(0x4B2670, 3), bytes.fromhex("32c0c3"))
        self.assertEqual(self.read(0x4CFDB0, 3), bytes.fromhex("b001c3"))

    def test_selector_rng_count_and_publication_precede_stack_allocations(self):
        pins = {
            0x47CBFB: "8b3da8735a00",
            0x47CC01: "8986f433000033ed",
            0x47CC09: "ffd78b8ef433000083c504c1f802894429fc81fd580200007ce6",
            0x47CC35: "68a4000000",
            0x47CCA7: "68a4000000",
            0x47CC83: "899e642d00008b8600340000898618340000",
            0x48D668: "89be9400000089869c000000",
        }
        for address, encoded in pins.items():
            expected = bytes.fromhex(encoded)
            with self.subTest(address=hex(address)):
                self.assertEqual(self.read(address, len(expected)), expected)

    def test_stack_constructor_does_not_zero_uninitialized_cursor_cells(self):
        # +84 is zero, not the frequently assumed -1. +58/+5c..+80/+a0
        # are not initialized. The only loop clears ten header/data pointers.
        self.assertEqual(self.read(0x48D4FC, 12), bytes.fromhex("89908400000089909c000000"))
        self.assertEqual(self.read(0x48D50B, 19),
                         bytes.fromhex("8d4830be0a0000008951d8891183c1044e75f5"))
        # Init only allocates count*4 and publishes capacity/pointer.
        self.assertEqual(self.read(0x48D658, 7), bytes.fromhex("8d04bd00000000"))


if __name__ == "__main__":
    unittest.main()
