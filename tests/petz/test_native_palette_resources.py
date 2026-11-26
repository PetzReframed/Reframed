import base64
from hashlib import sha256
import os
from pathlib import Path
import struct
import tempfile
import unittest
from unittest.mock import patch

from server.petz import native_palette_resources as palette_resources
from server.petz.assets import AssetError, AssetStore, palette
from server.petz.native_palette_resources import (
    PALETTE_BUNDLE_FILE, decode_palette_resources, extract_palette_resources, native_palette_sources,
)
from tests.petz.fixtures.resource_pe import resource_pe
from tools.petz.assets.kinds import Entry
from tools.petz.assets.pe import read_pe, resource_section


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

    def test_named_palette_sources_keep_language_and_bytes_through_portable_export(self):
        colors = [(index, 255 - index, index ^ 0x5a) for index in range(256)]
        quads = b"".join(bytes((blue, green, red, 0)) for red, green, blue in colors)
        pixels = bytes((x * 11 + y * 7) & 255 for y in range(23) for x in range(24))
        dib = struct.pack("<IiiHH6I", 40, 24, 23, 1, 8, 0, len(pixels), 0, 0, 256, 0)
        pixel_offset = 14 + len(dib) + len(quads)
        bitmap = struct.pack("<2sIHHI", b"BM", pixel_offset + len(pixels), 0, 0, pixel_offset) + dib + quads + pixels
        fallback = ("Fixture palette\r\n0100\r\n256\r\n" + "".join(
            f"{index:02x} {red:02x} {green:02x} {blue:02x}\r\n"
            for index, (red, green, blue) in enumerate(colors)
        )).encode("ascii")

        template, _ = resource_pe({(10, 1): bytes(8192)})
        module = read_pe(template)
        section = module.sections[module.resource_section]
        entries = [
            Entry("BMP", "PALETTE", 0, data=b"Other language", rva=section.rva + 2304),
            Entry("BMP", "PALETTE", 1033, data=bitmap, rva=section.rva + 512),
            Entry("OUT", "PAL", 1033, data=fallback, rva=section.rva + 2560),
        ]
        image = template[:section.offset] + resource_section(
            entries, section, module.resource_rva, [], {entry: entry.data for entry in entries}
        )
        digest = sha256(image).hexdigest()
        header = b"P5PALETTE\x01" + bytes.fromhex(digest)
        paths = ("\\Art\\palette.bmp", "\\Art\\pal.out")
        sources = tuple((entry.type, entry.name, section.offset + entry.rva - section.rva,
                         len(entry.data), sha256(entry.data).hexdigest(), path)
                        for entry, path in zip(entries[1:], paths))

        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            executable = root / "Petz 5.exe"
            executable.write_bytes(image)
            store = fixture_store(root)
            with self.assertRaisesRegex(AssetError, "requires the verified original executable"):
                extract_palette_resources(store)

            with patch.multiple(palette_resources, ORIGINAL_SHA256=digest, _HEADER=header, _SOURCES=sources):
                bundle = extract_palette_resources(store)
                self.assertEqual(decode_palette_resources(bundle), (bitmap, fallback))
                packet = native_palette_sources(store)
                self.assertEqual((packet["format"], packet["source"], packet["sourceSha256"]),
                                 ("petz-native-palette-v1", "Petz 5.exe", digest))
                self.assertEqual([(row["kind"], row["name"], row["language"], row["path"]) for row in packet["resources"]],
                                 [("BMP", "PALETTE", "1033", paths[0]), ("OUT", "PAL", "1033", paths[1])])
                for row, expected, source in zip(packet["resources"], (bitmap, fallback), sources):
                    self.assertEqual(base64.b64decode(row["encoded"], validate=True), expected)
                    self.assertEqual((row["offset"], row["size"], row["sha256"]),
                                     (source[2], len(expected), sha256(expected).hexdigest()))
                self.assertEqual(palette(base64.b64decode(packet["resources"][0]["encoded"]))[37], "#25da7f")

                executable.unlink()
                portable = root / PALETTE_BUNDLE_FILE
                portable.write_bytes(bundle)
                with patch.object(AssetStore, "pe", side_effect=AssertionError("Unexpected executable access")):
                    self.assertEqual(native_palette_sources(store), packet)
                    for offset, resource in ((len(header) + 54, "BMP/PALETTE"), (len(bundle) - 3, "OUT/PAL")):
                        changed = bytearray(bundle)
                        changed[offset] ^= 1
                        portable.write_bytes(changed)
                        with self.subTest(resource=resource), self.assertRaisesRegex(AssetError, f"checksum mismatch: {resource}"):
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
