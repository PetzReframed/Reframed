"""Read-only original body-category orchestration and species-table evidence."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile

from server.petz.assets import _BASE_BODY_AREAS


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzBallGroupEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Body groups require the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def instructions(self, address, size):
        return list(self.decoder.disasm(self.read(address, size), address))

    def test_complete_routines_and_species_tables(self):
        for address, size, digest in (
            (0x46E720, 0xFD, "813cb3a98bdf8176788aac9bb1a2013b1dc315c5a7de6277c43466e06a23a324"),
            (0x48AFB0, 0x3D, "142bf36fb3346dab7fcd1c164fbf95b0c38c126489327d465f43811adf2c0f91"),
            (0x46E820, 0x4F, "fdb1f257fe67b06d8d39465917dab8a91d838f7a3a6f8238be8a158de3388627"),
            (0x48B180, 0x6C, "fb214b9bc01050ae1032e8b0b719173a79371e79b486baaf37342ce73f4d349a"),
            (0x5AAB44, 0x218, "1752484bd3225ba81e875204b4e6f8b40ffd9ba034cf669b70ddae9f0e39378d"),
            (0x5AAD5C, 0x218, "1e50a3c669610c73a94f9352323eddd1ee80e35cef318f6b6ac5f57ce71f71df"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)
        for species, address, digest in (
            ("cat", 0x5AAB44, "31a9d6bb7f8c0734ae00a764b19a1750aba30fee3a7959bd60ea22c544fb414d"),
            ("dog", 0x5AAD5C, "893a3ce23bf7d5b5eb22df083302280eebe0cd259764443695d883d9db17b962"),
        ):
            data = self.read(address, 0x218)
            values = tuple(struct.unpack_from("<i", data, offset)[0] for offset in range(0, len(data), 8))
            self.assertEqual(values, _BASE_BODY_AREAS[species])
            self.assertEqual(sha256(struct.pack("<67i", *values)).hexdigest(), digest)

    def test_inheritance_omissions_reverse_byte_adjacency_and_writeback(self):
        body = self.instructions(0x46E720, 0xFD)
        self.assertEqual([i.op_str for i in body if i.mnemonic == "call"], ["0x48afb0", "0x46e820"])
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x46E736: ("lea", "ecx, [esi + 0x15138]"),
            0x46E742: ("mov", "eax, dword ptr [ecx - 0x28]"),
            0x46E74E: ("mov", "bl, byte ptr [edi + esi + 0x35cc]"),
            0x46E75B: ("mov", "dword ptr [esi + edi*4 + 0x74], eax"),
            0x46E75F: ("mov", "dword ptr [ecx], eax"),
            0x46E791: ("cmp", "ebx, 8"),
            0x46E79C: ("mov", "eax, dword ptr [ecx + esi + 0x87d4]"),
            0x46E7A3: ("dec", "eax"),
            0x46E7B4: ("mov", "al, byte ptr [edi]"),
            0x46E7B9: ("mov", "ecx, dword ptr [esi + eax*8 + 0x37d4]"),
            0x46E7C7: ("mov", "eax, dword ptr [eax + 0x37d8]"),
            0x46E7D5: ("cmp", "eax, 8"),
            0x46E7DA: ("cmp", "eax, 1"),
            0x46E7E1: ("dec", "edi"),
            0x46E7ED: ("mov", "dword ptr [esi + edx*4 + 0x74], ebx"),
            0x46E7F1: ("mov", "dword ptr [ecx], ebx"),
        }.items():
            self.assertEqual(at[address], expected)

    def test_whisker_overrides_and_the_exact21_count_and_head_sum_fields(self):
        whiskers = self.instructions(0x46E820, 0x4F)
        at = {i.address: (i.mnemonic, i.op_str) for i in whiskers}
        self.assertEqual(at[0x46E830], ("cmp", "edx, eax"))
        self.assertEqual(at[0x46E834], ("mov", "dword ptr [ecx + eax*4 + 0x74], 0xe"))
        self.assertEqual(at[0x46E856], ("mov", "dword ptr [ecx + esi*8 + 0x15138], eax"))
        self.assertEqual(at[0x46E861], ("cmp", "ebx, 0x10"))
        self.assertEqual(at[0x46E866], ("call", "0x48b180"))
        counts = self.instructions(0x48B180, 0x6C)
        self.assertIn(("push", "0x15"), [(i.mnemonic, i.op_str) for i in counts])
        self.assertEqual([i.op_str for i in counts if 0x48B1BB <= i.address < 0x48B1E7 and i.mnemonic == "mov"], [
            "ecx, dword ptr [esi + 0x6c]", "edx, dword ptr [esi + 0x64]",
            "eax, dword ptr [esi + 0x60]", "edi, dword ptr [esi + 0x5c]",
            "edx, dword ptr [esi + 0x58]", "eax, dword ptr [esi + 0x54]",
            "edi, dword ptr [esi + 0x4c]", "edx, dword ptr [esi + 0x48]",
            "eax, dword ptr [esi + 0x3c]",
        ])


    def test_named_body_type_version_gate_order_and_unconditional_recount(self):
        self.assertEqual(sha256(self.read(0x48B100, 0x78)).hexdigest(),
                         "d17a336065390029094245f9a5c50820fb188d1001ec7c12302df4cd584ae647")
        self.assertEqual(sha256(self.read(0x5AAAA0, 0xA0)).hexdigest(),
                         "30415d7bd2beaac6ff0be492e565ef3df02e525efa5e5e05624f5aacb48dfa48")
        body = self.instructions(0x48B100, 0x78)
        self.assertEqual([i.op_str for i in body if i.mnemonic == "call"],
                         ["0x432fa0", "0x433d80", "0x433d80", "0x48b180"])
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x48B104: ("mov", "esi, 1"),
            0x48B109: ("mov", "eax, dword ptr [ebp + 0x18]"),
            0x48B10E: ("je", "0x48b115"),
            0x48B110: ("cmp", "dword ptr [ebp + 0x14], esi"),
            0x48B113: ("jle", "0x48b16c"),
            0x48B11B: ("mov", "edi, 0x5aaaa0"),
            0x48B124: ("je", "0x48b15e"),
            0x48B14F: ("mov", "dword ptr [ebp + ecx*4 + 0x74], esi"),
            0x48B15E: ("add", "edi, 8"),
            0x48B161: ("inc", "esi"),
            0x48B162: ("cmp", "edi, 0x5aab40"),
            0x48B16E: ("call", "0x48b180"),
            0x48B175: ("ret", "4"),
        }.items():
            self.assertEqual(at[address], expected)
        labels = []
        for offset in range(0, 0xA0, 8):
            pointer = struct.unpack("<I", self.read(0x5AAAA0 + offset, 4))[0]
            labels.append(None if pointer == 0 else self.pe.get_string_at_rva(pointer - 0x400000).decode("ascii"))
        self.assertEqual(labels, [
            "[Body Balls]", "[Right Leg Balls]", "[Left Leg Balls]", "[Right Hand Balls]",
            "[Left Hand Balls]", "[Right Foot Balls]", "[Left Foot Balls]", "[Head Balls]",
            "[Right Arm Balls]", "[Left Arm Balls]", "[Right Ear Balls]", "[Left Ear Balls]",
            "[Tail Balls]", "[Whisker Balls]", "[Jowlz Balls]", None, "[Right Brow Balls]",
            "[Left Brow Balls]", "[Extra Balls]", "[Extra Head Balls]",
        ])


if __name__ == "__main__":
    unittest.main()
