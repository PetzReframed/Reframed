"""Read-only executable evidence for stack snapshot and deleting ownership."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeStackLifecycleEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Expected verified original executable")

    def read(self, address, length):
        offset = self.pe.rva_offset(address - 0x400000, length)
        return self.pe.data[offset:offset + length]

    def test_complete_bodies_include_returns_and_exclude_alignment(self):
        for address, length, digest, tail in (
            (0x48D520, 157, "c9ca5a860136d805ce358c59b6f502e65786edc3e477f0f9246ddaeb5ca562ac", b"\xc2\x04\x00"),
            (0x48D5C0, 137, "d22022458106266f181b1e3f8f57f78f42fb7ce9e4fc65fb0502d8751c9616e3", b"\xc3"),
            (0x48D780, 108, "e5cc689a57e7cf3c875c6fe47a1b76086a76a53111e775130c3da45405ec1f9d", b"\xc3"),
            (0x48D7F0, 128, "ef5947f4a7b9b4cd78614af333bf503b5f9e9b1f69b0f9748b554060d171ccad", b"\xc3"),
        ):
            with self.subTest(address=hex(address)):
                body = self.read(address, length)
                self.assertEqual(sha256(body).hexdigest(), digest)
                self.assertTrue(body.endswith(tail))
                self.assertEqual(self.read(address + length, 1), b"\x56" if address == 0x48D7F0 else b"\x90")

    def test_malloc_free_and_noop_diagnostic_call_targets(self):
        for address, target in (
            (0x48D787, 0x463FF0), (0x48D7AE, 0x463FF0),
            (0x48D81C, 0x463FE0), (0x48D85E, 0x463FE0),
            (0x48D53F, 0x463FE0), (0x48D555, 0x463FE0),
            (0x48D594, 0x463FE0), (0x48D5AE, 0x463FE0),
            (0x48D5DF, 0x463FE0), (0x48D5F5, 0x463FE0),
            (0x48D634, 0x463FE0), (0x48D581, 0x4098F0), (0x48D621, 0x4098F0),
        ):
            with self.subTest(address=hex(address)):
                body = self.read(address, 5)
                self.assertEqual(body[0], 0xE8)
                self.assertEqual(address + 5 + struct.unpack_from("<i", body, 1)[0], target)
        self.assertEqual(self.read(0x4098F0, 1), b"\xc3")
        self.assertEqual(struct.unpack("<I", self.read(0x5AB464, 4))[0], 0x48D520)

    def test_live_depth_and_release_before_null_publication(self):
        for address, code in (
            (0x48D78C, "8b4b04"), (0x48D799, "b912000000"),
            (0x48D7B3, "8b4b04"), (0x48D803, "895304"),
            (0x48D824, "c70600000000"), (0x48D866, "c70600000000"),
            (0x48D563, "8b4704"), (0x48D56C, "7cc9"),
            (0x48D5A6, "f644240c01"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.read(address, len(bytes.fromhex(code))), bytes.fromhex(code))
