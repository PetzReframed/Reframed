"""Read-only original cursor-resource and native apply-order evidence."""

from hashlib import sha256
import io
import os
from pathlib import Path
import re
import shutil
import struct
import tempfile
import unittest
from unittest.mock import patch
from uuid import uuid4
import zlib

from server.petz import cursor as cursor_resources
from server.petz.assets import AssetError, AssetStore
from server.petz.cursor import (CURSOR_BUNDLE_FILE, CURSOR_FRAME_IDS, ORIGINAL_SHA256, CursorAssets,
                         decode_cursor, decode_cursor_resources, extract_cursor_resources)
from server.petz.scp import command_table
from tests.petz.fixtures.resource_pe import resource_pe


def mono_cursor():
    data = bytearray(308)
    struct.pack_into("<HHIiiHHI", data, 0, 4, 3, 40, 32, 64, 1, 1, 0)
    data[48:52] = bytes.fromhex("ffffff00")
    data[180:] = b"\xff" * 128
    return data


class CursorDecoderTests(unittest.TestCase):
    def test_bottom_up_masks_keep_black_white_and_transparent_distinct(self):
        data = mono_cursor()
        data[180 + 31 * 4] &= 0x3f
        data[52 + 31 * 4] = 0x40
        frame = decode_cursor(bytes(data))
        self.assertEqual(frame["indices"][:3], [0, 1, None])
        self.assertEqual(frame["indices"][-32:], [None] * 32)
        self.assertEqual((frame["hotspotX"], frame["hotspotY"]), (4, 3))

    def test_destination_inversion_cannot_be_silently_made_transparent(self):
        data = mono_cursor()
        data[52] = 0x80
        with self.assertRaisesRegex(AssetError, "destination-inversion"):
            decode_cursor(bytes(data))

    def test_rejects_truncation_hotspot_and_unsupported_format(self):
        for offset, value in [(0, 32), (8, 16), (18, 8), (48, 0)]:
            data = mono_cursor()
            data[offset] = value
            with self.subTest(offset=offset), self.assertRaises(AssetError):
                decode_cursor(bytes(data))
        with self.assertRaises(AssetError):
            decode_cursor(bytes(mono_cursor()[:-1]))


class AuthoredCursorResourcesTests(unittest.TestCase):
    def test_group_images_and_pixels_survive_portable_export(self):
        frame_ids = (0, 20)
        hotspots = [(4, 3), (9, 11)]
        masks = [0x40, 0x80]
        resources = {}
        for index, (frame, hotspot, mask) in enumerate(zip(frame_ids, hotspots, masks), 1):
            cursor = mono_cursor()
            struct.pack_into("<HH", cursor, 0, *hotspot)
            cursor[180 + 31 * 4] = 0x3f  # Only the first two top-row pixels are opaque.
            cursor[52 + 31 * 4] = mask
            resources[1, index] = bytes(cursor)
            resources[12, 1000 + frame] = struct.pack("<HHHHHHHIH", 0, 2, 1, 32, 64, 1, 1, len(cursor), index)
        image, _ = resource_pe(resources)
        digest = sha256(image).hexdigest()
        fixture_digest = sha256(resources[1, 1] + resources[1, 2]).hexdigest()

        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            executable = root / "Petz 5.exe"
            executable.write_bytes(image)
            for name in ("Catz/Fixture.cat", "Area/Fixture.env"):
                path = root / "Resource" / name
                path.parent.mkdir(parents=True)
                path.write_bytes(b"Inventory fixture")
            store = AssetStore(root)
            with self.assertRaisesRegex(AssetError, "verified original Petz 5 executable"):
                extract_cursor_resources(store)

            with patch.multiple(cursor_resources, ORIGINAL_SHA256=digest, CURSOR_FRAME_IDS=frame_ids,
                                CURSOR_IMAGE_SET_SHA256=fixture_digest):
                bundle = extract_cursor_resources(store)
                self.assertEqual(decode_cursor_resources(bundle), {
                    (str(kind), str(name)): data for (kind, name), data in resources.items()
                })
                source = CursorAssets(store)
                manifest = source.manifest()
                self.assertEqual(manifest["sourceSha256"], digest)
                self.assertEqual([(row["frame"], row["groupId"], row["resourceId"], row["hotspotX"], row["hotspotY"])
                                  for row in manifest["frames"]], [(0, 1000, 1, 4, 3), (20, 1020, 2, 9, 11)])
                images = [source.image(frame) for frame in frame_ids]
                black, white, transparent = b"\0\0\0\xff", b"\xff" * 4, bytes(4)
                for png, top in zip(images, (black + white + transparent, white + black + transparent)):
                    size = struct.unpack_from(">I", png, 33)[0]
                    scanlines = zlib.decompress(png[41:41 + size])
                    self.assertEqual(scanlines[:13], b"\0" + top)
                    self.assertEqual(scanlines[-129:], bytes(129))

                executable.unlink()
                (root / CURSOR_BUNDLE_FILE).write_bytes(bundle)
                with patch.object(AssetStore, "pe", side_effect=AssertionError("Unexpected executable access")):
                    portable = CursorAssets(AssetStore(root, command_file=root / "scp-commands.bin"))
                    self.assertEqual(portable.manifest(), manifest)
                    self.assertEqual([portable.image(frame) for frame in frame_ids], images)

                first_group = len(cursor_resources.CURSOR_BUNDLE_MAGIC) + 32
                for offset, reason in ((first_group, "group or resource ID"), (first_group + 22, "resource checksum")):
                    changed = bytearray(bundle)
                    changed[offset] ^= 1
                    with self.subTest(offset=offset), self.assertRaisesRegex(AssetError, reason):
                        decode_cursor_resources(bytes(changed))


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original cursor evidence")
class NativeCursorFrameEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = CursorAssets(AssetStore(Path(os.environ["PETZ_GAME_DIR"])))
        cls.pe = cls.assets._pe()
        assert sha256(cls.pe.data).hexdigest() == ORIGINAL_SHA256

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_native_apply_and_singleton_accessor(self):
        self.assertEqual(sha256(self.read(0x45f310, 382)).hexdigest(),
                         "5905ffcb0bfbdd9aba88ccab35ee7d38e99601d8aa1c9c5808eec288be79b754")
        self.assertEqual(self.read(0x4783f0, 6), bytes.fromhex("a1808a6600c3"))
        self.assertEqual(struct.unpack("<6I", self.read(0x45f490, 24)),
                         (0x45f399, 0x45f3a2, 0x45f3b4, 0x45f3ab, 0x45f3bd, 0x45f3c6))
        # Resource ID transform, class registration, active handle, SetCursor,
        # last-applied frame, then the mode-5 position refresh.
        for address, expected in [
            (0x45f3cf, "8d83e803000025ffff0000"),
            (0x45f3f7, "566af4"),
            (0x45f449, "89b03c050000ff15b8745a00"),
            (0x45f455, "899d20010000"),
            (0x45f46e, "ff1550755a00"),
            (0x45f47e, "ff15d0745a00"),
        ]:
            self.assertEqual(self.read(address, len(bytes.fromhex(expected))), bytes.fromhex(expected))

    def test_imports_identify_real_platform_calls(self):
        import pefile
        pe = pefile.PE(data=self.pe.data)
        imports = {entry.address: entry.name for dll in pe.DIRECTORY_ENTRY_IMPORT for entry in dll.imports}
        self.assertEqual({address: imports[address] for address in (
            0x5a7500, 0x5a74d8, 0x5a74b8, 0x5a7550, 0x5a74d0,
        )}, {
            0x5a7500: b"LoadCursorA", 0x5a74d8: b"SetClassLongA", 0x5a74b8: b"SetCursor",
            0x5a7550: b"GetCursorPos", 0x5a74d0: b"SetCursorPos",
        })

    def test_every_installed_group_matches_command_frames_and_exact_hotspots(self):
        source = (Path(__file__).parents[2] / "web" / "petz" / "native-cursor-commands.js").read_text("utf-8")
        rows = re.findall(r"^  \[([\d,]+)\],$", source, re.MULTILINE)
        commands = {int(word) for row in rows for word in row.split(",")}
        self.assertEqual(set(CURSOR_FRAME_IDS), commands)
        self.assertEqual({int(r.name) for r in self.pe.resources if r.kind == "12"},
                         {frame + 1000 for frame in commands})
        frames = self.assets.manifest()["frames"]
        self.assertEqual(len(frames), 98)
        metadata = b"".join(struct.pack("<5I", f["frame"], f["groupId"], f["resourceId"],
                                       f["hotspotX"], f["hotspotY"]) for f in frames)
        self.assertEqual(sha256(metadata).hexdigest(),
                         "f8da86191424c64e04c7eef46215c659f7d209d7f8af799d5d80d4a7ba83910f")
        raw = b"".join(self.assets._resource("1", str(f["resourceId"])) for f in frames)
        self.assertEqual(sha256(raw).hexdigest(),
                         "d91f47f332a4f6e9d995d21840b7d452048a78d384e7e393600c69191932e590")
        self.assertTrue(all(f["inversionPixels"] == 0 for f in frames))

    def test_all_png_pixels_match_original_and_xor_semantics(self):
        counts = {"black": 0, "white": 0, "transparent": 0}
        for frame in CURSOR_FRAME_IDS:
            decoded = self.assets._frame(frame)
            raw = self.assets._resource("1", str(decoded["resourceId"]))
            png = self.assets.image(frame)
            self.assertEqual(png[:8], b"\x89PNG\r\n\x1a\n")
            size = struct.unpack_from(">I", png, 33)[0]
            scanlines = zlib.decompress(png[41:41 + size])
            for y in range(32):
                self.assertEqual(scanlines[y * 129], 0)
                for x in range(32):
                    address = (31 - y) * 4 + x // 8
                    mask = 0x80 >> (x % 8)
                    xor, and_ = bool(raw[52 + address] & mask), bool(raw[180 + address] & mask)
                    self.assertFalse(xor and and_)
                    color = (b"\0\0\0\0" if and_ else b"\xff" * 4 if xor else b"\0\0\0\xff")
                    offset = y * 129 + 1 + x * 4
                    self.assertEqual(scanlines[offset:offset + 4], color)
                    counts["transparent" if and_ else "white" if xor else "black"] += 1
        self.assertEqual(counts, {"black": 10285, "white": 22618, "transparent": 67449})

    def test_missing_frames_are_explicit_failures(self):
        for frame in (8, 1000, -100, True, 0.0):
            with self.subTest(frame=frame), self.assertRaises(AssetError):
                self.assets.image(frame)

    def test_resource_only_bundle_matches_all_original_frames_without_external_access(self):
        root = Path(__file__).resolve().parents[2] / f".test-cursor-bundle-{uuid4().hex}"
        root.mkdir()
        self.addCleanup(shutil.rmtree, root)
        source = root / "source"
        payload = extract_cursor_resources(self.assets.assets)
        self.assertEqual(len(payload), 32381)
        self.assertFalse(payload.startswith(b"MZ"))
        specs = command_table(self.pe.data)
        start, end = specs[0].file_offset - 14, specs[-1].file_offset + 34
        files = {
            CURSOR_BUNDLE_FILE: payload,
            "scp-commands.bin": bytes(start) + self.pe.data[start:end],
            "texture-remap.bin": bytes(200),
            "Resource/Catz/Fixture.cat": b"inventory only",
            "Resource/Area/Fixture.env": b"inventory only",
        }
        for key, data in files.items():
            path = source / key
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        expected = {frame: self.assets.image(frame) for frame in CURSOR_FRAME_IDS}
        original_open = io.open

        def project_only(path, *args, **kwargs):
            if not Path(path).resolve().is_relative_to(root):
                raise AssertionError(f"Original installation is unavailable: {path}")
            return original_open(path, *args, **kwargs)

        with patch("io.open", project_only), \
                patch("server.petz.assets.PeFile", side_effect=AssertionError("No executable loading in bundled mode")):
            local = CursorAssets(AssetStore(source, command_file=source / "scp-commands.bin"))  # the packets, no executable
            self.assertEqual(len(local.manifest()["frames"]), 98)
            for frame, image in expected.items():
                self.assertEqual(local.image(frame), image)
            self.assertFalse((source / "Petz 5.exe").exists())
            (source / CURSOR_BUNDLE_FILE).unlink()
            with self.assertRaisesRegex(AssetError, "cursor resources .* are missing"):
                CursorAssets(local.assets).image(0)

    def test_bundle_tampering_is_rejected_even_if_manifest_checksum_is_rewritten(self):
        original = extract_cursor_resources(self.assets.assets)
        decode_cursor_resources(original)
        for offset in (0, 9, 41, 43, 63, 63 + 52):
            changed = bytearray(original)
            changed[offset] ^= 1
            with self.subTest(offset=offset), self.assertRaises(AssetError):
                decode_cursor_resources(bytes(changed))
        with self.assertRaises(AssetError):
            decode_cursor_resources(original[:-1])


if __name__ == "__main__":
    unittest.main()
