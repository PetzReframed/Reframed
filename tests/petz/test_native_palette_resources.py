import base64
from hashlib import sha256
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError, AssetStore
from server.petz.native_palette_resources import (
    PALETTE_BUNDLE_FILE, decode_palette_resources, extract_palette_resources, native_palette_sources,
)


def fixture_store(root: Path) -> AssetStore:
    for relative in ("Catz/Fixture.cat", "Area/Fixture.env"):
        path = root / "Resource" / relative
        path.parent.mkdir(parents=True)
        path.write_bytes(b"Unused inventory fixture")
    return AssetStore(root)


class PaletteBundleValidationTests(unittest.TestCase):
    def test_invalid_header_length_and_provenance(self):
        for data in (b"", b"P5PALETTE\x01", bytes(6098), b"MZ" + bytes(6096)):
            with self.subTest(length=len(data)), self.assertRaises(AssetError):
                decode_palette_resources(data)

    def test_missing_sources_fail_explicitly(self):
        with tempfile.TemporaryDirectory() as directory:
            store = fixture_store(Path(directory))
            with self.assertRaisesRegex(AssetError, "--palette-only"):
                native_palette_sources(store)


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original palette evidence")
class OriginalPaletteBundleTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.store = AssetStore(Path(os.environ["PETZ_GAME_DIR"]))
        cls.bundle = extract_palette_resources(cls.store)

    def test_original_payloads_and_no_executable_code(self):
        bitmap, fallback = decode_palette_resources(self.bundle)
        self.assertEqual((len(bitmap), len(fallback), len(self.bundle)), (1630, 4426, 6098))
        self.assertEqual(bitmap[:2], b"BM")
        self.assertEqual(sha256(bitmap[54:1078]).hexdigest(),
                         "38d7e3f37a1d86791117f7f8db2e41f8afeb2b85370ce3ea9a6ae0e7f0fcf8ce")

    def test_corruption_of_either_payload_or_provenance_is_rejected(self):
        for offset in (0, 10, 42, 42 + 1630, len(self.bundle) - 1):
            modified = bytearray(self.bundle)
            modified[offset] ^= 1
            with self.subTest(offset=offset), self.assertRaises(AssetError):
                decode_palette_resources(bytes(modified))
        for data in (self.bundle[:-1], self.bundle + b"\0"):
            with self.assertRaises(AssetError):
                decode_palette_resources(data)

    def test_imported_packet_requires_no_original_installation(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / PALETTE_BUNDLE_FILE).write_bytes(self.bundle)
            with patch.object(AssetStore, "pe", side_effect=AssertionError("No executable access")):
                payload = native_palette_sources(fixture_store(root))
            self.assertEqual(payload["format"], "petz-native-palette-v1")
            self.assertEqual([r["path"] for r in payload["resources"]],
                             ["\\Art\\palette.bmp", "\\Art\\pal.out"])
            for resource, original in zip(payload["resources"], decode_palette_resources(self.bundle)):
                decoded = base64.b64decode(resource["encoded"], validate=True)
                self.assertEqual(decoded, original)
                self.assertEqual(len(decoded), resource["size"])
                self.assertEqual(sha256(decoded).hexdigest(), resource["sha256"])

    def test_original_store_packet_matches_imported_bundle(self):
        payload = native_palette_sources(self.store)
        self.assertEqual(tuple(base64.b64decode(r["encoded"]) for r in payload["resources"]),
                         decode_palette_resources(self.bundle))


if __name__ == "__main__":
    unittest.main()
