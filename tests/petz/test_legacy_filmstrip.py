from base64 import b64decode
import json
from pathlib import Path
import struct
import unittest

from server.petz.assets import AssetError, PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip, legacy_filmstrip_packet, legacy_filmstrip_images
from server.petz.ui_assets import decode_ui_sprite
from tools.petz.assets.source import game_file


def fixture():
    record = struct.pack("<4h4H16sII", -2, 3, 1, 5, 0, 0, 256, 256, b"AwayA", 2, 0)
    return struct.pack("<I4H", 101, 2, 3, 2, 0) + record + record, bytes(range(8))


class LegacyFilmstripTests(unittest.TestCase):
    def test_preserves_origins_metadata_padding_and_shared_frames(self):
        header, pixels = fixture()
        result = decode_legacy_filmstrip(header, pixels)
        self.assertEqual(result["frames"][0]["left"], -2)
        self.assertEqual(result["frames"][0]["name"], "AwayA")
        self.assertEqual(result["frames"][0]["flags"], 2)
        self.assertEqual(result["frames"][0]["stride"], 4)
        self.assertEqual(result["frames"][0]["pixels"], pixels)
        self.assertEqual(result["frames"][0], result["frames"][1])
        packet = legacy_filmstrip_packet(header, pixels)
        self.assertEqual(b64decode(packet["header"]), header)
        self.assertEqual(b64decode(packet["pixels"]), pixels)
        self.assertEqual(packet["transparentIndex"], 253)
        json.dumps(packet)

    def test_top_down_pixels_omit_padding_and_mask_transparency(self):
        header, _ = fixture()
        pixels = bytes([1, 253, 2, 99, 3, 4, 5, 99])
        frame = legacy_filmstrip_images(header, pixels)[0]
        self.assertEqual(frame["indices"], [3, 4, 5, 1, None, 2])
        self.assertEqual((frame["left"], frame["top"]), (-2, 3))

    def test_legacy_pixels_match_independently_decoded_stock_spr(self):
        root = Path(__file__).resolve().parents[2]
        audit = root / "local/legacy-asset-compatibility.json"
        if not audit.exists():
            self.skipTest("Local downloaded-asset audit unavailable")
        matched = assets = 0
        for row in json.loads(audit.read_text())["assets"]:
            if not row["semanticDuplicates"]:
                continue
            source = Path(row["sourcePath"])
            if not source.exists():
                folder = "Clothes" if source.suffix.lower() == ".clo" else "Toyz"
                source = game_file("Resource") / folder / source.name
                if not source.exists():
                    continue
            old = PeFile(source)
            new = Path(row["semanticDuplicates"][-1]["sourcePath"])
            if not new.exists() and new.is_relative_to(root / "assets" / "source"):
                # The audit names the files where the game's files were then (assets/source); by that path now.
                new = game_file() / new.relative_to(root / "assets" / "source")
            new = PeFile(new)
            asset_matches = 0
            for resource in old.resources:
                if resource.kind != "FLH":
                    continue
                if not any(r.kind == "SPR" and r.name == resource.name for r in new.resources):
                    continue
                try:
                    target = decode_ui_sprite(new.get("SPR", resource.name))
                except AssetError:
                    continue  # This UI codec deliberately supports only a subset of SPR.
                frames = [frame for sequence in target.values() for frame in sequence]
                for legacy in legacy_filmstrip_images(old.get("FLH", resource.name),
                                                      old.get("FLM", resource.name)):
                    if any((legacy["width"], legacy["height"], legacy["indices"]) ==
                           (frame["width"], frame["height"], frame["indices"]) for frame in frames):
                        asset_matches += 1
            matched += asset_matches
            assets += bool(asset_matches)
        self.assertGreaterEqual(matched, 600)
        self.assertGreaterEqual(assets, 30)

    def test_rejects_truncation_dimensions_offsets_overlap_and_trailing_data(self):
        header, pixels = fixture()
        for end in range(len(header)):
            with self.assertRaises(AssetError):
                decode_legacy_filmstrip(header[:end], pixels)
        for offset, fmt, value in [(0, "I", 100), (4, "H", 4097), (6, "H", 2),
                                   (10, "H", 1), (48, "I", 1), (88, "I", 4)]:
            changed = bytearray(header)
            struct.pack_into("<" + fmt, changed, offset, value)
            with self.assertRaises(AssetError):
                decode_legacy_filmstrip(bytes(changed), pixels)
        with self.assertRaises(AssetError):
            decode_legacy_filmstrip(header, pixels + b"x")
        changed = bytearray(header)
        struct.pack_into("<I", changed, 88, 4)
        with self.assertRaisesRegex(AssetError, "partial overlaps"):
            decode_legacy_filmstrip(bytes(changed), bytes(range(12)))

    def test_all_audited_unique_download_frames(self):
        root = Path(__file__).resolve().parents[2]
        if not game_file("manifest.json").is_file():
            self.skipTest("The built asset directory (python -m tools.petz.assets build) is missing")
        from tests.petz.legacy_downloads import legacy_downloads
        count = pairs = 0
        for row in legacy_downloads(root):
            if not row['destination'].endswith(('.toy', '.clo')):
                continue
            source = game_file() / row['destination']
            self.assertTrue(source.exists(), str(source))
            pe = PeFile(source)
            for resource in pe.resources:
                if resource.kind != "FLH":
                    continue
                decoded = decode_legacy_filmstrip(pe.get("FLH", resource.name),
                                                 pe.get("FLM", resource.name))
                count += len(decoded["frames"])
                pairs += 1
        self.assertEqual(count, 1834)
        self.assertGreater(pairs, 20)


if __name__ == "__main__":
    unittest.main()
