"""Read-only original evidence for the reached LnZ texture-list producer."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzTexturesEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("LnZ textures require the verified original executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_producer_cursor_reserve_probe_and_unwind_bodies(self):
        for address, size, digest in (
            (0x46DFC0, 743, "a01bf0db8799168033c6eb91e9a32f337e850fc367e0237406c70319ece7f03f"),
            (0x433050, 45, "d7b9582aac287b049447cc1a225c4370ae5b0cef36b3c63bf14b03816cd11117"),
            (0x42C550, 204, "8d46fc1b097a700a48b463da331fcbb638a3a36410d5e4f0581f435ff4b3d2cd"),
            (0x42C620, 49, "b0712c793d058f1791bd9c457c92efb52bcf25e11e8bf532e56e381aaa6e3834"),
            (0x4922E0, 123, "26b43633dc161cfc1224b109f2803f3264d6f5482c559b763e15e96040dd1229"),
            (0x596660, 76, "8dee86506bb3b2b96a0dad57d56dd56bfc27c6f36d8f6db5a064710f42e0a0ff"),
            (0x472DB0, 23, "dd036e29d151f3187b9235f52b633e1943d811216a77fac0a731a22d41ebf73b"),
            (0x427EC0, 21, "ebfc37786b9ef56189eba1dc3011e8bdfa8ed5d3b5fa405a26e15e111ecacaf8"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_real_canonical_caller_selects_section_and_publishes_field8d8(self):
        self.assertEqual(self.read(0x640F38, 15), b"[Texture List]\0")
        self.assertEqual(
            self.read(0x47067D, 57).hex(),
            "8dbe7c01000068380f64008bcfe81129fcff84c07423"
            "8b95b80800008d85cc080000525056e819d9ffff"
            "8b85d008000083c40c8985d8080000",
        )
        self.assertEqual(
            0x4706A7 + struct.unpack("<i", self.read(0x4706A3, 4))[0],
            0x46DFC0,
        )

    def test_producer_reaches_source_constructor_validation_copy_and_cleanup(self):
        instructions = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(0x46DFC0, 743), 0x46DFC0))
        calls = [
            (instruction.address, instruction.address + 5 + struct.unpack("<i", instruction.bytes[1:])[0])
            for instruction in instructions
            if instruction.mnemonic == "call" and instruction.bytes[0] == 0xE8
        ]
        self.assertEqual(calls, [
            (0x46DFFE, 0x42DEF0), (0x46E01D, 0x433050),
            (0x46E16E, 0x463FF0), (0x46E1A8, 0x491F80),
            (0x46E1BC, 0x4922E0), (0x46E1D0, 0x4098F0),
            (0x46E1F8, 0x42C550), (0x46E20E, 0x42C620),
            (0x46E21A, 0x42B4F0), (0x46E25E, 0x433050),
        ])
        self.assertEqual(instructions[-1].mnemonic, "ret")
        self.assertEqual(instructions[-1].address, 0x46E2A6)

    def test_exact_dimensions_mode_range_end_prefix_and_optional_comma_stream_operations(self):
        pins = {
            0x46E035: "b8000100008d4c243c8944241c89442418",
            0x46E0A2: "6a038d8c24900000006858c2630051ff1598735a00",
            0x46E0C2: (
                "8b4424203bc50f9fc23bc38854242c7e2633d283f80a7c1b3d960000007d14"
                "8d48f6b867666666f7e9c1fa028bc2c1e81f03d08beaeb0383cdff"
            ),
            0x46E10E: (
                "8b4204845c043875528d4c241c518d4c2434ffd68b1598725a008bf0528bceff15f0725a00"
                "8b088b5104845c0208751e8d4424288bce50ff15a0725a008b4424283c2c7409508bce"
                "ff1588725a008d4c2418518bceff158c725a00"
            ),
        }
        for address, expected in pins.items():
            with self.subTest(address=hex(address)):
                data = bytes.fromhex(expected)
                self.assertEqual(self.read(address, len(data)), data)
        self.assertEqual(self.read(0x63C258, 4), b"end\0")

    def test_crt_imports_are_explicit_boundary_not_a_guessed_text_parser(self):
        imports = {
            item.address: item.name
            for library in pefile.PE(data=self.pe.data).DIRECTORY_ENTRY_IMPORT
            for item in library.imports
        }
        for address, name in {
            0x5A7288: b"?putback@istream@@QAEAAV1@D@Z",
            0x5A728C: b"??5istream@@QAEAAV0@AAH@Z",
            0x5A7290: b"??0ios@@IAE@XZ",
            0x5A7294: b"??0istrstream@@QAE@PAD@Z",
            0x5A7298: b"?ws@@YAAAVistream@@AAV1@@Z",
            0x5A729C: b"??5istream@@QAEAAV0@PAD@Z",
            0x5A72A0: b"??5istream@@QAEAAV0@AAD@Z",
            0x5A72B0: b"??1istrstream@@UAE@XZ",
            0x5A72CC: b"??1ios@@UAE@XZ",
            0x5A7398: b"_strnicmp",
        }.items():
            self.assertEqual(imports[address], name)

    def test_probe_ignores_lock_return_and_catches_native_error_state_before_warning(self):
        self.assertEqual(self.read(0x492305, 21).hex(), "8b06c745fc00000000ff50048b168bceff52088ac3")
        self.assertEqual(self.read(0x49232B, 20).hex(), "a1c0966600a3c496660033c0a3c09666008845ef")
        warning = b"#### WARNING: texture '%s' did not load!!!\0"
        self.assertEqual(self.read(0x640C6C, len(warning)), warning)
        self.assertEqual(self.read(0x46E1C5, 16).hex(), "8d461850686c0c64006a40e81bb7f9ff")

    def test_append_increments_before_copy_then_destroys_local_owner(self):
        self.assertEqual(
            self.read(0x46E1E5, 86).hex(),
            "897424108b47048bcf40c68424980100000350e853e3fbff8b47048b0f40538947048d7481fc"
            "8bcf56e80de4fbff8d5424108bce52e8d1d2fbff8b4c2410889c249801000085c9740d"
            "8b0153ff10c744241000000000",
        )


if __name__ == "__main__":
    unittest.main()
