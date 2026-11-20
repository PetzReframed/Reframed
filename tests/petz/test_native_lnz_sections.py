"""Read-only executable evidence for section collection/selection, not a text-parser guess."""

from hashlib import sha256
import os
from pathlib import Path
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzSectionsEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Section selection requires the verified original executable")
        cls.pe = pefile.PE(data=data)

    def read(self, address, count):
        return self.pe.get_data(address - 0x400000, count)

    def test_complete_implemented_bodies_and_explicit_resource_parser_boundaries(self):
        for address, size, digest in (
            (0x432E50, 63, "a4e4fba5392f55e80c5965f712ec8e93bf992e0fcd7af75fb564be4f16388cbb"),
            (0x432E90, 61, "c594d206a581ea5dda07af9213bbbc71e931e7810973775feac0347d611aa62c"),
            (0x432ED0, 37, "795701422e34976a46c28a3233d7255701ffac3f763e4aa84d76ce42b8920e7f"),
            (0x432F00, 157, "3185bbaedd93f8b10ebda9f7a6a31bb2dc213d11b4be478ae7654c96dc3f352d"),
            (0x432FA0, 161, "d91b06eb90116729a4942cb74f5ffa3879e337ab3e7aaac49da16c48b9e3200d"),
            (0x433B80, 399, "d860e0adbedc41363b0afd76b990ca5225b848a2727d5b8bfabca61e007fb190"),
            (0x433FF0, 58, "42ee07e9effa23abd6ce3ed739616fb74f005edb0d6cf08174e257f034d1435a"),
            (0x434030, 59, "3be9ac2987aee3b0fd424c2b5af4f44b7d361b39b2e79caf032565e05faf6782"),
            (0x4C8830, 28, "5107a3d9ee0e879c8b54ea0b6baa77ba0e4fc279c1a64570f66f9e2dd6a46e1e"),
            (0x490570, 27, "4745fab223107b454eb172c8da41f4acf1104f1970f3650d723d823cbde4b526"),
            (0x470656, 96, "42632e49c6f173f00b76db2c1035cdc2045035715f555e70f094aebbfff374f5"),
            (0x433120, 417, "a1a6043d4cfed9f9e06fcad1ce5831aad3d29d3edeba52c6dff4c0b6bf1fa1b3"),
            (0x433450, 1137, "d35642dc5a322a86274c5587b4cad8d8563e1dac6cfb9bbe60706d49a9781402"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_actual_caller_collects_selects_and_only_then_populates(self):
        instructions = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(0x470656, 96), 0x470656))
        self.assertEqual(
            [(i.address, i.op_str) for i in instructions if i.mnemonic == "call"],
            [(0x470670, "0x433b80"), (0x47068A, "0x432fa0"), (0x4706A2, "0x46dfc0")],
        )
        self.assertEqual(self.read(0x640F38, 15), b"[Texture List]\0")
        self.assertEqual(self.read(0x47068F, 4).hex(), "84c07423")
        self.assertEqual(self.read(0x4706B0, 6).hex(), "8985d8080000")

    def test_resource_flags_text_branch_and_chained_resource_behavior(self):
        self.assertEqual(self.read(0x63B9D0, 3), b"rt\0")
        self.assertEqual(self.read(0x433227, 20).hex(), "8b45086a016a0468d0b96300508bcbe8a5ea0000")
        self.assertEqual(
            self.read(0x433C49, 65).hex(),
            "8b451485c0741a8b4d08508b451050518bcbe8c0f4ffff508bcbe8e8f7ffffeb20"
            "8b75108b55086a0056528bcbe8a5f4ffff508bcbe8cdf7ffff85c089450875e3",
        )
        # A previously found header skips insertion and its duplicate rows.
        self.assertEqual(self.read(0x43364B, 17).hex(), "0f8545feffff8b4c24305555e874020000")
        # Header token is cut immediately after the literal closing bracket.
        self.assertEqual(self.read(0x433548, 13).hex(), "6a5d55ff1564735a00c6400100")

    def test_imported_sort_search_rng_and_clock_are_honest_host_boundaries(self):
        imports = {
            item.address: item.name
            for library in self.pe.DIRECTORY_ENTRY_IMPORT
            for item in library.imports
        }
        for address, name in {
            0x5A7380: b"qsort", 0x5A73C4: b"bsearch",
            0x5A73D4: b"srand", 0x5A73A8: b"rand", 0x5A7624: b"timeGetTime",
        }.items():
            self.assertEqual(imports[address], name)


if __name__ == "__main__":
    unittest.main()
