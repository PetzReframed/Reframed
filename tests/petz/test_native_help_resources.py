"""Original Petz5.hlp (WinHelp 4) and Petz5.cnt converted to browser help viewer data."""
from base64 import b64decode
from hashlib import sha256
import json
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import AssetError
from server.petz.native_help_resources import HELP_CONTENTS_FILE, HELP_FILE, convert_help
from server.shared.help_resources import HELP_FORMAT, context_hash, scan_dword, scan_int, scan_long, scan_word

HLP_SHA256 = "fae8af2fe7b6dd8a9ce0d6b5569e663b052df55176c47a0dec2e3bf57cd8c548"
CNT_SHA256 = "a247d0b349e8cec004d66aee637022d8bfbb5406e03707ea142a47a23d0abfc6"


def authored_help_file(picture=None):
    def tree(layout, rows):
        page_size = 256
        entries = b"".join(rows)
        leaf = struct.pack("<HHhH", page_size - 8 - len(entries), len(rows), -1, 0xffff) + entries
        header = struct.pack("<HHH16sHHHhHHI", 0x293b, 0, page_size, layout, 0, 0, 0, -1, 1, 1, len(rows))
        return header + leaf.ljust(page_size, b"\0")

    def record(kind, previous, following, fields, strings):
        text_at = 21 + len(fields)
        return struct.pack("<IIiiIB", text_at + len(strings), len(strings), previous, following, text_at, kind) + fields + strings

    topic_title = b"Caf\xe9\0"
    body_text = b"Read\0here.\0"
    # A formatting command separates the two text runs. The picture command
    # carries a four-byte reference to external picture zero.
    commands = b"\x83\xff" if picture is None else b"\x86\x03\x08\x80\x00\x00\x00\x00\xff"
    body_at = 12 + 21 + 28 + len(topic_title)
    topic = (struct.pack("<iii", -1, 12, -1)
             + record(2, -1, body_at, struct.pack("<7i", 0, -1, -1, 0, -1, body_at, -1), topic_title)
             + record(0x20, 12, -1, struct.pack("<HB4xH", 0x8000, len(body_text) * 2, 0x0800) + commands, body_text))
    title = b"Field guide\0"
    face = b"Fixture Serif\0"
    files = {
        "|SYSTEM": struct.pack("<HHHIHHH", 0x036c, 33, 1, 0, 0, 1, len(title)) + title,
        "|TOPIC": topic,
        "|FONT": struct.pack("<4H", 1, 1, 8, 8 + len(face)) + face
                 + struct.pack("<BBBH3B3x", 5, 21, 1, 0, 9, 41, 75),
        "|CONTEXT": tree(b"L4", [struct.pack("<II", 0x11, 0)]),
        "|TTLBTREE": tree(b"Lz", [struct.pack("<I", 0) + topic_title]),
        "|KWBTREE": tree(b"i24", [b"Reading\0" + struct.pack("<HI", 1, 0)]),
        "|KWDATA": struct.pack("<I", 0),
    }
    if picture is not None:
        files["|bm0"] = picture
    payload = bytearray()
    directory = []
    for name, data in sorted(files.items()):
        directory.append(name.encode("ascii") + b"\0" + struct.pack("<I", 16 + len(payload)))
        payload.extend(struct.pack("<IIB", 9 + len(data), len(data), 0) + data)
    directory_at = 16 + len(payload)
    index = tree(b"z4", directory)
    payload.extend(struct.pack("<IIB", 9 + len(index), len(index), 0) + index)
    return struct.pack("<4I", 0x35f3f, directory_at, 0xffffffff, 16 + len(payload)) + payload


def authored_help_picture():
    # Two three-pixel, byte-indexed scanlines with a padding byte on each.
    # Literal four, repeat two, literal two.
    packed = bytes.fromhex("84 00 01 00 ac 02 01 82 00 bd")
    palette = bytes.fromhex("02 03 05 00 07 0b 0d 00")
    # The low bit selects the size of each variable-length WinHelp integer.
    fields = struct.pack("<BBHHBB6H", 6, 1, 96*2, 96*2, 1*2, 8*2, 3*2, 2*2, 2*2, 1*2, len(packed)*2, 0)
    pixel_offset = len(fields) + 8 + len(palette)
    return struct.pack("<HHI", 0x506c, 1, 8) + fields + struct.pack("<II", pixel_offset, 0) + palette + packed


class NativeHelpDecoderTests(unittest.TestCase):
    def test_authored_help_picture_reference_and_rle_bitmap(self):
        packet = convert_help(authored_help_file(authored_help_picture()), b"1 Picture=A\r\n")
        runs = packet["topics"][0]["body"][0]["runs"]
        self.assertEqual(runs, [{"t": "text", "text": "Read", "font": 0},
                                {"t": "image", "bitmap": 0, "align": "inline"},
                                {"t": "text", "text": "here.", "font": 0}])
        image, = packet["bitmaps"]
        self.assertEqual((image["name"], image["mime"], image["width"], image["height"]), ("bm0", "image/bmp", 3, 2))
        expected_header = struct.pack("<2sIHHI", b"BM", 70, 0, 0, 62)
        expected_dib = struct.pack("<IiiHHIIiiII", 40, 3, 2, 1, 8, 0, 8, 0, 0, 2, 1)
        expected_colors_and_pixels = bytes.fromhex("02 03 05 00 07 0b 0d 00 00 01 00 ac 01 01 00 bd")
        self.assertEqual(b64decode(image["data"], validate=True), expected_header + expected_dib + expected_colors_and_pixels)

    def test_authored_help_picture_rejects_short_final_row(self):
        with self.assertRaisesRegex(AssetError, r"Malformed WinHelp bitmap: \|bm0"):
            convert_help(authored_help_file(authored_help_picture()[:-1]), b"")

    def test_authored_help_topic_and_contents(self):
        hlp = authored_help_file()
        cnt = b":Base Petz5.hlp\r\n1 Reader\r\n2 Open caf\xe9=A\r\n"
        packet = convert_help(hlp, cnt)
        self.assertEqual((packet["title"], packet["defaultTopic"]), ("Field guide", 0))
        self.assertEqual(packet["source"], {
            "hlp": {"name": "Petz5.hlp", "size": len(hlp), "sha256": sha256(hlp).hexdigest()},
            "cnt": {"name": "Petz5.cnt", "size": len(cnt), "sha256": sha256(cnt).hexdigest()}})
        self.assertEqual(packet["fonts"], [{"face": "Fixture Serif", "size": 10.5, "bold": True, "italic": False,
                                           "underline": True, "strike": False, "color": "#09294b"}])
        topic, = packet["topics"]
        self.assertEqual((topic["title"], topic["offset"], topic["nonScroll"]), ("Café", 0, []))
        paragraph, = topic["body"]
        self.assertEqual(paragraph["align"], "center")
        self.assertEqual(paragraph["runs"], [{"t": "text", "text": "Read", "font": 0}, {"t": "tab"},
                                             {"t": "text", "text": "here.", "font": 0}])
        self.assertEqual(packet["keywords"], [{"text": "Reading", "topics": [0]}])
        self.assertEqual(packet["contents"], [
            {"level": 1, "text": "Reader", "context": None, "topic": None, "anchor": None},
            {"level": 2, "text": "Open café", "context": "A", "topic": 0, "anchor": None}])

    def test_authored_help_rejects_unmapped_contents_context(self):
        with self.assertRaisesRegex(AssetError, r"missing from \|CONTEXT: Z"):
            convert_help(authored_help_file(), b"1 Missing=Z\r\n")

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
