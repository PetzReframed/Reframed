"""The converted font packets -> one file per font under fonts/ -> the same packet bytes."""
import json
import os
from pathlib import Path
import unittest

from tools.petz.assets import fonts

ROOT = Path(__file__).resolve().parents[2]
PACKETS = ("native-application-fonts.json", "native-fonts.json", "native-splash-fonts.json")


def packet(*fonts_list: dict) -> bytes:
    return json.dumps({"format": "petz-gdi-font-v1", "codePage": 1252, "fonts": list(fonts_list), "blend": "AAEC"},
                      separators=(",", ":")).encode("utf-8")


def font(face: str, size: int, style: int, **extra) -> dict:
    return {**extra, "size": size, "style": style, "requestedFace": face, "selectedFace": face, "height": 13,
            "glyphs": [{"advance": 4, "x": 0, "y": 0, "width": 0, "height": 0, "mask": ""}] * 2}


class FontPacketTests(unittest.TestCase):
    def test_each_font_once_and_every_packet_back_exactly(self):
        sans, bold = font("MS Sans Serif", 1, 0), font("MS Sans Serif", 1, 1)
        splash = font("SmallFonts", 0, 0, requestedHeight=-9, requestedPitch=32, splash=True)
        packets = {"big.json": packet(sans, bold, splash, font("System", 0, 0, stock=13)), "small.json": packet(bold)}
        files = fonts.split(packets)
        self.assertEqual(sorted(files), ["MS Sans Serif size 1 bold.json", "MS Sans Serif size 1.json",
                                         "SmallFonts splash -9.json", "System (stock 13).json", "packets.json",
                                         "shared tables.json"])
        self.assertEqual(json.loads(files["packets.json"])["small.json"], ["MS Sans Serif size 1 bold.json"])
        self.assertEqual(fonts.join(files), packets)

    def test_packets_with_other_tables_are_refused(self):
        other = packet(font("Arial", 0, 0)).replace(b'"codePage":1252', b'"codePage":1255')
        with self.assertRaises(ValueError):
            fonts.split({"a.json": packet(font("Arial", 0, 0)), "b.json": other})


class TakePacketsTests(unittest.TestCase):
    def test_newly_converted_packets_replace_the_tree_fonts_and_their_index_records(self):
        from hashlib import sha256
        import tempfile
        from tools.petz.assets.index import write_index
        from tools.petz.assets.kinds import kinds
        from tools.petz.assets.tree import FONTS
        sans, bold, serif = font("MS Sans Serif", 1, 0), font("MS Sans Serif", 1, 1), font("Times New Roman", 3, 0)
        first = dict(zip(FONTS, (packet(sans, serif), packet(sans), packet(sans, bold, serif))))
        with tempfile.TemporaryDirectory() as folder:
            game, source = Path(folder) / "assets", Path(folder) / "converted"
            (game / "fonts").mkdir(parents=True); source.mkdir()
            files = fonts.split(first)
            for name, data in files.items():
                (game / "fonts" / name).write_bytes(data)
            index = {"format": "petz-game-index-v1", "modules": [], "files": [], "assets": [], "packets": {}, "sourceManifest": {},
                     "fonts": {"files": sorted(files), "packets": [{"target": name, "size": len(data), "sha256": sha256(data).hexdigest(),
                                                                   "edited": {"originalSize": 1, "originalSha256": "0" * 64}}
                                                                  for name, data in first.items()]}}
            for name, data in write_index(index, kinds()).items():
                (game / name).write_bytes(data)
            # Converted again: another glyph in one font, and the bold font is no longer asked for.
            changed = {**sans, "glyphs": [{"advance": 5, "x": 0, "y": 0, "width": 0, "height": 0, "mask": ""}] * 2}
            second = dict(zip(FONTS, (packet(changed, serif), packet(changed), packet(changed, serif))))
            for name, data in second.items():
                (source / name).write_bytes(data)
            self.assertEqual(fonts.take(source, game), ["fonts/MS Sans Serif size 1 bold.json", "fonts/MS Sans Serif size 1.json",
                                                        "fonts/packets.json", "index.json", "index.md"])
            self.assertFalse((game / "fonts" / "MS Sans Serif size 1 bold.json").exists())
            recorded = json.loads((game / "index.json").read_text(encoding="utf-8"))["fonts"]
            self.assertEqual(recorded["files"], ["MS Sans Serif size 1.json", "Times New Roman size 3.json", "packets.json", "shared tables.json"])
            self.assertEqual(recorded["packets"], [{"target": name, "size": len(data), "sha256": sha256(data).hexdigest()} for name, data in second.items()])
            self.assertEqual(fonts.join({path: (game / "fonts" / path).read_bytes() for path in recorded["files"]}), second)
            self.assertEqual(fonts.take(source, game), [])


class ProjectFontPacketTests(unittest.TestCase):
    def test_todays_packets_round_trip_byte_for_byte(self):
        paths = {name: ROOT / "build" / "resources" / "petz" / name for name in PACKETS}
        packets = {name: path.read_bytes() for name, path in paths.items() if path.is_file()}
        if not packets:
            self.skipTest("no converted font packets in build/resources/petz/")
        files = fonts.split(packets)
        self.assertEqual(fonts.join(files), packets)
        if len(packets) == 3:
            self.assertEqual(len(files), 43)
            self.assertLess(sum(map(len, files.values())), sum(map(len, packets.values())) // 2)

    def test_the_tree_fonts_are_windows_1252(self):
        tree = ROOT / "resources/petz" / "fonts"
        shared = json.loads((tree / "shared tables.json").read_text(encoding="utf-8"))
        self.assertEqual((shared["codePage"], shared["complexBytes"]), (1252, [0xAD]))
        for name in ("MS Sans Serif size 1", "MS Sans Serif size 2 bold", "System (stock 13)", "SmallFonts size 0", "Times New Roman size 3"):
            glyphs = json.loads((tree / f"{name}.json").read_text(encoding="utf-8"))["glyphs"]
            # e acute and u diaeresis: the letter's advance, taller by the accent (a Hebrew letter in a code page 1255 packet).
            for accented, plain in ((0xE9, 0x65), (0xFC, 0x75)):
                self.assertEqual(glyphs[accented]["advance"], glyphs[plain]["advance"], name)
                self.assertGreater(glyphs[accented]["height"], glyphs[plain]["height"], name)
        dialog = json.loads((tree / "MS Sans Serif (dialog 215).json").read_text(encoding="utf-8"))
        self.assertEqual(bytes.fromhex(dialog["dialogFontSource"]["logfont60Hex"])[23], 0)  # lfCharSet ANSI_CHARSET

    @unittest.skipUnless(os.name == "nt", "Windows GDI required")
    def test_the_tree_raster_fonts_are_what_the_converter_makes(self):
        from server.petz.native_font_resources import native_font_resource_packet
        made = native_font_resource_packet((1,), (0, 1, 2, 3), system=True)["fonts"]
        self.assertEqual([fonts._label(font) for font in made], ["MS Sans Serif size 1", "MS Sans Serif size 1 bold", "MS Sans Serif size 1 italic",
                                                                 "MS Sans Serif size 1 bold italic", "System (stock 13)"])
        for font in made:
            self.assertEqual(fonts._dump_font(font), (ROOT / "resources/petz" / "fonts" / (fonts._label(font) + ".json")).read_bytes(), fonts._label(font))
