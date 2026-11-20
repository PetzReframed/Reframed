"""Original Petz5.hlp (WinHelp 4) and Petz5.cnt converted to browser help viewer data."""
from base64 import b64decode
from hashlib import sha256
import json
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import AssetError
from server.petz.native_help_resources import (HELP_CONTENTS_FILE, HELP_FILE, HELP_FORMAT, context_hash, convert_help,
                                        scan_dword, scan_int, scan_long, scan_word)

HLP_SHA256 = "fae8af2fe7b6dd8a9ce0d6b5569e663b052df55176c47a0dec2e3bf57cd8c548"
CNT_SHA256 = "a247d0b349e8cec004d66aee637022d8bfbb5406e03707ea142a47a23d0abfc6"


class NativeHelpDecoderTests(unittest.TestCase):
    def test_compressed_integers(self):
        self.assertEqual(scan_word(b"\x10", 0), (8, 1))
        self.assertEqual(scan_word(b"\x03\x01", 0), (0x81, 2))
        self.assertEqual(scan_int(b"\x98", 0), (12, 1))
        self.assertEqual(scan_int(b"\x3c", 0), (-34, 1))
        self.assertEqual(scan_int(b"\x01\x80", 0), (0, 2))
        self.assertEqual(scan_dword(b"\x1e\x00", 0), (15, 2))
        self.assertEqual(scan_dword(b"\x01\x00\x01\x00", 0), (0x8000, 4))
        self.assertEqual(scan_long(b"\x08\x80", 0), (4, 2))
        self.assertEqual(scan_long(b"\x01\x00\x00\x80", 0), (0, 4))
        with self.assertRaises(AssetError):
            scan_long(b"\x01\x00", 0)

    def test_context_hash(self):
        self.assertEqual(context_hash(""), 0)
        self.assertEqual(context_hash("a"), 0x11)
        self.assertEqual(context_hash("Z9"), 0x2A * 43 + 9)
        self.assertEqual(context_hash("_0"), 13 * 43 + 10)
        self.assertEqual(context_hash("installing_petz_5"), context_hash("Installing_Petz_5"))
        self.assertEqual(context_hash("Installing_Petz_5"), 0xC52A4535)
        with self.assertRaises(AssetError):
            context_hash("Not a context")


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeHelpResourceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(os.environ["PETZ_GAME_DIR"])
        cls.hlp = (root / HELP_FILE).read_bytes()
        cls.cnt = (root / HELP_CONTENTS_FILE).read_bytes()
        if (sha256(cls.hlp).hexdigest(), sha256(cls.cnt).hexdigest()) != (HLP_SHA256, CNT_SHA256):
            raise AssertionError("Help evidence requires the verified original Petz5.hlp and Petz5.cnt")
        cls.help = convert_help(cls.hlp, cls.cnt)

    def runs(self, runs=None):
        if runs is None:
            for topic in self.help["topics"]:
                for paragraph in topic["nonScroll"] + topic["body"]:
                    yield from self.runs(paragraph["runs"])
            return
        for run in runs:
            yield run
            if run["t"] == "link":
                yield from self.runs(run["runs"])

    def test_header(self):
        self.assertEqual(self.help["format"], HELP_FORMAT)
        self.assertEqual(self.help["title"], "Petz 5 Help System")
        self.assertEqual(self.help["source"], {
            "hlp": {"name": "Petz5.hlp", "size": 206830, "sha256": HLP_SHA256},
            "cnt": {"name": "Petz5.cnt", "size": 2933, "sha256": CNT_SHA256}})
        self.assertEqual(self.help["defaultTopic"], 0)
        self.assertEqual(self.help["unsupported"], ["0x87 embedded window 'RoboEx32.dll, WinHelp2000, '"])
        self.assertEqual(json.loads(json.dumps(self.help)), self.help)

    def test_fonts(self):
        fonts = self.help["fonts"]
        self.assertEqual(len(fonts), 35)
        self.assertEqual(fonts[0], {"face": "Comic Sans MS", "size": 14.0, "bold": True, "italic": False,
                                    "underline": False, "strike": False, "color": "#010100"})
        self.assertEqual((fonts[4]["underline"], fonts[4]["color"]), (True, "#0000ff"))
        self.assertEqual((fonts[8]["face"], fonts[8]["size"]), ("Arial", 8.0))

    def test_topics(self):
        topics = self.help["topics"]
        self.assertEqual(len(topics), 76)
        welcome = topics[0]
        self.assertEqual((welcome["title"], welcome["offset"], welcome["prev"], welcome["next"]),
                         ("Welcome to Petz 5 Online Help!", 0, None, 1))
        self.assertEqual(welcome["nonScroll"][0]["runs"], [{"t": "text", "text": "Welcome to Petz 5 Online Help!", "font": 0}])
        self.assertTrue(welcome["body"][1]["runs"][0]["text"].startswith("Congratulations on adopting your new Petz!"))
        install = topics[1]
        self.assertEqual((install["title"], install["offset"], install["prev"], install["next"]), ("Installing Petz 5", 0x379, 0, 2))
        self.assertEqual(install["body"][3], {
            "align": "left", "spaceAbove": 8, "spaceBelow": 0, "leftIndent": 72, "rightIndent": 13, "firstIndent": -34,
            "tabs": [72], "runs": [{"t": "image", "bitmap": 0, "align": "inline"}, {"t": "tab"},
                                   {"t": "text", "text": "Windows 98, ME, 2000, or XP (Not guaranteed to work on Win 95 or NT)", "font": 1}]})
        self.assertEqual(topics[72]["title"], "Uninstalling Petz 5")
        self.assertEqual([topic["title"] for topic in topics[73:]], ["", "", ""])
        for topic in topics:
            for key in ("prev", "next"):
                self.assertIn(topic[key], [None, *range(len(topics))])

    def test_links(self):
        links = [run for run in self.runs() if run["t"] == "link"]
        self.assertEqual(len(links), 167)
        self.assertEqual(sum(link["kind"] == "jump" for link in links), 161)
        for link in links:
            if link["kind"] == "jump":
                self.assertIn(link["topic"], range(len(self.help["topics"])))
                self.assertIsNone(link["macro"])
            else:
                self.assertEqual(link["kind"], "macro")
                self.assertTrue(link["macro"].startswith("JumpHtml(`http://"))
            self.assertTrue(link["runs"])
        troubleshooting = self.help["topics"].index(next(t for t in self.help["topics"] if t["title"] == "Troubleshooting"))
        self.assertIn({"t": "link", "kind": "jump", "topic": troubleshooting, "macro": None,
                       "runs": [{"t": "text", "text": "Troubleshooting", "font": 2}], "anchor": None}, links)
        # A jump to a context inside a topic keeps the scrolling-region paragraph it begins at.
        web = next(link for link in links if link["runs"][0]["text"] == "Web Menu")
        self.assertEqual((self.help["topics"][web["topic"]]["title"], web["anchor"]), ("Options Menu", 64))
        self.assertEqual(self.help["topics"][web["topic"]]["body"][64]["runs"][0]["text"], "Web Menu")
        self.assertEqual(sum(run["t"] == "image" for run in self.runs()), 266)
        self.assertEqual(sum(run["t"] == "unsupported" for run in self.runs()), 2)

    def test_contents(self):
        rows, topics = self.help["contents"], self.help["topics"]
        self.assertEqual(len(rows), 80)
        self.assertEqual(rows[:3], [
            {"level": 1, "text": "Getting Started", "topic": None, "anchor": None, "context": None},
            {"level": 2, "text": "Welcome to Petz 5 Online Help!", "topic": 0, "anchor": None, "context": "Welcome_to_Petz_5_Online_Help_"},
            {"level": 2, "text": "Installing Petz 5", "topic": 1, "anchor": None, "context": "Installing_Petz_5"}])
        with_context = [row for row in rows if row["context"]]
        self.assertEqual(len(with_context), 73)
        renamed = {}
        for row in with_context:
            self.assertIn(row["topic"], range(len(topics)))
            if topics[row["topic"]]["title"] != row["text"]:
                renamed[row["text"]] = topics[row["topic"]]["title"]
        # Web_Menu addresses a point inside the Options Menu topic.
        self.assertEqual(renamed, {"Toy List": "Complete Toy List", "Web Menu": "Options Menu"})
        self.assertEqual([(row["text"], row["anchor"]) for row in rows if row["anchor"] is not None], [("Web Menu", 64)])
        for row in rows:
            self.assertEqual(row["level"], 2 if row["context"] else 1)

    def test_keywords(self):
        keywords = self.help["keywords"]
        self.assertEqual(len(keywords), 257)
        self.assertEqual(keywords[0], {"text": "About", "topics": [21]})
        self.assertEqual(keywords[-1], {"text": "www.petz.com", "topics": [20]})
        self.assertEqual(self.help["topics"][21]["title"], "Help Menu")
        for keyword in keywords:
            self.assertTrue(keyword["topics"])
            for topic in keyword["topics"]:
                self.assertIn(topic, range(len(self.help["topics"])))

    def test_bitmaps(self):
        bitmaps = self.help["bitmaps"]
        self.assertEqual([(b["name"], b["width"], b["height"], b["mime"]) for b in bitmaps], [
            ("bm0", 15, 16, "image/bmp"), ("bm1", 14, 15, "image/bmp"),
            ("bm2", 11, 10, "image/bmp"), ("bm3", 14, 17, "image/bmp")])
        for bitmap in bitmaps:
            data = b64decode(bitmap["data"])
            magic, size, _, _, start = struct.unpack_from("<2sIHHI", data, 0)
            header, width, height, planes, bits, compression, image, _, _, colors, _ = struct.unpack_from("<IiiHHIIiiII", data, 14)
            stride = (width * bits + 31) // 32 * 4
            self.assertEqual((magic, size, header, start), (b"BM", len(data), 40, 14 + 40 + colors * 4))
            self.assertEqual((width, height, planes, bits, compression, colors), (bitmap["width"], bitmap["height"], 1, 8, 0, 256))
            self.assertEqual(image, stride * height)
            self.assertEqual(len(data), start + image)


if __name__ == "__main__":
    unittest.main()
