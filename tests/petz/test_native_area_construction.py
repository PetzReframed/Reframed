"""Read-only original evidence for actual Area/Crib construction and registration."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeAreaConstructionEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Area evidence requires the verified executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def words(self, address, count):
        return struct.unpack("<" + "I" * count, self.read(address, count * 4))

    def test_complete_constructor_registration_and_nested_ownership_bodies(self):
        for start, end, digest in (
            (0x4ad0e0, 0x4ad465, "b7121d413d2a9f9c2efbda3d3ad092c55b35f10325c58cd8160bcc4acd087af5"),
            (0x4ccb19, 0x4ccb8c, "6a6c9b2f683b46263807858272716209e5ae5e4b46b984bfda71e81855844851"),
            (0x4cd1a0, 0x4cd1d8, "c99d0d0b3eccef8a4131790f990d3fab7888a1eb782e8eb866d6e3d7bd38d195"),
            (0x4ad790, 0x4ad7be, "d79a5049f833cfc40e16cfd91033133a8f9088f8e47f632aaebe6af9511eedbc"),
            (0x4cd430, 0x4cd559, "be4d9704606e2f7110df32a7acc4b97a7bd016e88d67e25d8957de967231787d"),
            (0x4cf1a0, 0x4cf1ed, "ed84d361459d6e1537fb2b2fd0b79fb6c140789dff78107819d63756f1c49185"),
            (0x4cf390, 0x4cf45c, "ed0473e9be724f955c1e9afd0ea96a94d54f901247703268bdaca87d3479b829"),
            (0x4b1800, 0x4b18ef, "f445202ac21c9acad79d1e94697adad8b0c290a9b19972559b70a82df14e4f85"),
            (0x4b18f0, 0x4b19b9, "c653da9f424da4876500081e28245ac2164452b1d62937fd4378a077f88bdc43"),
            (0x4b1be0, 0x4b1d05, "edbdb9b94f266b2e14b68d344a5f637341bd786fb56a286dfc2f923747f25d82"),
            (0x4af990, 0x4af9a9, "efe7aff34c69943cfd5d6bd0ba08c964e99cbc986e3e1a4b93b5f5d312a71006"),
            (0x4c8f70, 0x4c9084, "95c3d336c566d8b6e35e199715c44aca3f496c4bb5f0cf28d37ae3d9020aa194"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_real_crib_layout_name_and_actual_empty_virtual_targets(self):
        self.assertEqual(self.read(0x4ccb19, 5), bytes.fromhex("68f40a0000"))
        self.assertEqual(self.read(0x4ccb3d, 7), bytes.fromhex("c74604787d5b00"))
        self.assertEqual(self.read(0x4ccb67, 6), bytes.fromhex("c706547c5b00"))
        self.assertEqual(self.read(0x4ccb70, 8), bytes.fromhex("c7443104447c5b00"))
        self.assertEqual(struct.unpack("<ii", self.read(0x5b7d78, 8)), (-4, 0xae4))
        self.assertEqual(self.read(0x646f44, 5), b"Crib\0")
        for offset, target in ((0xc, 0x4098f0), (0x18, 0x4c08e0), (0x1c, 0x519180),
                               (0x28, 0x4ad580), (0x2c, 0x4af990), (0x30, 0x4cd1a0),
                               (0x94, 0x4ad4e0), (0xf4, 0x4098f0)):
            self.assertEqual(self.words(0x5b7c54 + offset, 1), (target,))
        self.assertEqual(self.read(0x4098f0, 1), b"\xc3")

    def test_native_stack_record_copies_unknown_scalar_bytes_and_overwrites_index_last(self):
        # Only+18,+2c,+30 are initialized after the two local vector ctors.
        self.assertEqual(self.read(0x4ad3a1, 16), bytes.fromhex("895c243c895c2450c7442454ffffffff"))
        self.assertEqual(self.read(0x4ad3e8, 10), bytes.fromhex("8d54242452e80e440000"))
        self.assertEqual(self.read(0x4ad436, 7), bytes.fromhex("89443a3083c734"))
        # +1c,+24,+20,+28 are copied as raw DWORDs by4b1800, without defaults.
        self.assertEqual(self.read(0x4b18c3, 5), bytes.fromhex("8b451c8943"))

    def test_constructor_and_registration_unwind_state_maps(self):
        self.assertEqual(self.words(0x5dcc80, 3), (0x19930520, 10, 0x5dcca0))
        self.assertEqual(self.words(0x5dcca0, 20), (
            0xffffffff, 0x598de0, 0, 0x598dfd, 1, 0x598e0b, 2, 0x598e19,
            3, 0x598e27, 4, 0x598e35, 5, 0x598e43, 5, 0x598e54,
            5, 0x598e5c, 5, 0x598e64,
        ))
        self.assertEqual(self.words(0x5de740, 3), (0x19930520, 2, 0x5de760))
        self.assertEqual(self.words(0x5de760, 4), (0xffffffff, 0x59a5f0, 0xffffffff, 0x59a5f8))
        self.assertEqual(self.words(0x5dd130, 3), (0x19930520, 2, 0x5dd150))
        self.assertEqual(self.words(0x5dd150, 4), (0xffffffff, 0x599210, 0, 0x599221))

    def test_scene_append_captures_pointer_before_count_store_but_reserve_reads_count_after_malloc(self):
        self.assertEqual(self.read(0x4cd4de, 15), bytes.fromhex("8b0e406a01894604c1e0048d7c08f0"))
        self.assertEqual(self.read(0x4cf3ad, 10), bytes.fromhex("8b4e0483c40489065150"))


if __name__ == "__main__":
    unittest.main()
