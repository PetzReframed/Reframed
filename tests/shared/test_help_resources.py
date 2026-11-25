"""The WinHelp reader both games share (server/shared/help_resources.py): Oddballz's ODDZHELP.HLP (WinHelp 3.1, no
contents file; the tracked tree's copy) with its table rows, popups, picture hotspots and Contents made from its own
table of contents, and Petz5.hlp, whose converted help gains none of the keys those add."""
from base64 import b64decode
from hashlib import sha256
from pathlib import Path
import struct
import unittest

from server.oddballz.help import CONTENTS_TOPIC, HELP_FILE, HELP_SHA256, HELP_SIZE, convert_oddballz_help
from server.petz.assets import AssetError
from server.shared.help_resources import HELP_FORMAT, convert_help

ROOT = Path(__file__).resolve().parents[2]
ODDZHELP = ROOT / "resources" / "oddballz" / "help" / HELP_FILE
PETZ5 = ROOT / "resources" / "petz" / "help"


def rgba(bmp: bytes) -> bytes:
    """An 8-bit BMP's picture as RGBA rows from the top: what the page drew from the help file before it was
    converted (the digests below are that drawing's)."""
    start, = struct.unpack_from("<I", bmp, 10)
    _, width, height, _, bits = struct.unpack_from("<IiiHH", bmp, 14)
    colors, = struct.unpack_from("<I", bmp, 46)
    palette, stride, out = bmp[54:54 + (colors or 256) * 4], (width * bits + 31) // 32 * 4, bytearray()
    for y in range(height - 1, -1, -1):
        for index in bmp[start + y * stride:start + y * stride + width]:
            b, g, r = palette[index * 4:index * 4 + 3]
            out += bytes((r, g, b, 255))
    return bytes(out)


@unittest.skipUnless(ODDZHELP.is_file(), "The tree's resources/oddballz/help/ODDZHELP.HLP is not in this checkout.")
class OddballzHelpTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = ODDZHELP.read_bytes()
        if (len(cls.data), sha256(cls.data).hexdigest()) != (HELP_SIZE, HELP_SHA256):
            raise AssertionError("ODDZHELP.HLP is not the retail disk's file")
        cls.help = convert_oddballz_help(cls.data)
        cls.titles = [topic["title"] for topic in cls.help["topics"]]

    def topic(self, title):
        return self.titles.index(title)

    @staticmethod
    def runs(items):
        """Every run of a region's paragraphs, a table row's cells included, and of their links."""
        for item in items:
            for paragraph in [p for cell in item["row"]["cells"] for p in cell] if "row" in item else [item]:
                for run in paragraph["runs"]:
                    yield run
                    if run["t"] == "link":
                        yield from run["runs"]

    def test_header(self):
        self.assertEqual(self.help["format"], HELP_FORMAT)
        self.assertEqual(self.help["title"], "Oddballz Help")
        self.assertEqual(self.help["source"], {"hlp": {"name": "ODDZHELP.HLP", "size": 225146, "sha256": HELP_SHA256}})
        self.assertEqual(self.help["unsupported"], [])
        self.assertEqual((len(self.titles), self.titles[0], self.titles[-2], self.titles[-1]), (56, "Oddballz Online Help", "Help on Oddballz Help", ""))
        self.assertEqual(self.help["defaultTopic"], 0)
        self.assertEqual([font["face"] for font in self.help["fonts"]], ["Helv"] * 12 + ["Helvetica"])
        first = self.help["topics"][0]
        self.assertEqual((first["prev"], self.titles[first["next"]]), (None, "Contents"))
        # No title band: a topic's title is its first paragraph, in Helv 14 bold.
        feeding = self.help["topics"][self.topic("Feeding")]
        self.assertEqual((feeding["nonScroll"], feeding["body"][0]["runs"]), ([], [{"t": "text", "text": "Feeding", "font": 3}]))
        self.assertEqual(self.help["fonts"][3], {"face": "Helv", "size": 14.0, "bold": True, "italic": False, "underline": False,
                                                 "strike": False, "color": "#010100"})

    def test_contents_are_made_from_the_help_s_own_table_of_contents(self):
        rows = self.help["contents"]
        self.assertEqual(CONTENTS_TOPIC, "Contents")
        self.assertEqual([row["text"] for row in rows if row["topic"] is None],
                         ["I. Introduction to Oddballz", "II. Oddballz & their Environment", "III. Your Oddballz Petz",
                          "IV. Other Important Facts & Figures"])
        self.assertEqual(rows[:3], [
            {"level": 1, "text": "I. Introduction to Oddballz", "topic": None, "anchor": None, "context": None},
            {"level": 2, "text": "What Are Oddballz?", "topic": self.topic("What Are Oddballz?"), "anchor": None, "context": None},
            {"level": 2, "text": "Installing", "topic": self.topic("Installing Oddballz"), "anchor": None, "context": None}])
        # After the books' empty paragraphs, the last jump is a row of its own.
        self.assertEqual(rows[-1], {"level": 1, "text": "Help on Oddballz Help", "topic": self.topic("Help on Oddballz Help"),
                                    "anchor": None, "context": None})
        self.assertEqual(len([row for row in rows if row["topic"] is not None]), 6 + 12 + 10 + 3 + 1)
        self.assertEqual(convert_help(self.data, None, hlp_name=HELP_FILE)["contents"], [])
        with self.assertRaises(AssetError):
            convert_help(self.data, None, hlp_name=HELP_FILE, contents_topic="No Such Topic")

    def test_table_rows(self):
        overview = self.help["topics"][self.topic("What Are Oddballz?")]
        rows = [item["row"] for item in overview["body"] if "row" in item]
        self.assertEqual(len(rows), 7)
        for row in rows:
            self.assertEqual(row["columns"], [{"width": 65, "gap": 47}, {"width": 592, "gap": 11}])
        first = rows[0]
        self.assertEqual([run["t"] for paragraph in first["cells"][0] for run in paragraph["runs"]], ["image"])
        words = "".join(run["text"] for run in self.runs(first["cells"][1]) if run["t"] == "text")
        self.assertTrue(words.startswith("PETZ.  Oddballz eat, sleep, play"), words[:60])
        jumps = [self.titles[run["topic"]] for run in self.runs(first["cells"][1]) if run["t"] == "link"]
        self.assertEqual(jumps[:2], ["Oddballz Behaviors", "Mutations"])
        training = next(run for row in rows for run in self.runs(row["cells"][1]) if run["t"] == "link" and self.titles[run["topic"]] == "Training")
        self.assertEqual("".join(run["text"] for run in training["runs"] if run["t"] == "text"), "train your Oddballz")

    def test_popups_and_jumps(self):
        links = [run for topic in self.help["topics"] if topic["title"] for run in self.runs(topic["nonScroll"] + topic["body"]) if run["t"] == "link"]
        self.assertEqual(len([link for link in links if link["kind"] == "popup"]), 14)
        self.assertEqual({link["kind"] for link in links}, {"jump", "popup"})
        feeding = self.help["topics"][self.topic("Feeding")]
        named = [("".join(run["text"] for run in link["runs"] if run["t"] == "text"), self.titles[link["topic"]])
                 for link in self.runs(feeding["body"]) if link["t"] == "link" and link["kind"] == "popup"]
        self.assertEqual(named, [("Liqui-Food", "Liqui-Food"), ("Locopop", "Locopop"), ("Grubz", "Grubz")])

    def test_pictures_and_their_hotspots(self):
        pictures = self.help["bitmaps"]
        self.assertEqual([(item["width"], item["height"]) for item in pictures], [(233, 150), (28, 39), (156, 82), (30, 32), (447, 391)])
        self.assertEqual([sha256(rgba(b64decode(item["data"]))).hexdigest() for item in pictures], [
            "bebbb02f77336955815ab2bba557669b10c2ddae749570e5da0e349688f7c3da",
            "cd96c0b37f4c2e31795a51dd5d32e2b33252b99ef9e5dae90d136a9937595a30",
            "dcfba22c38cc19abc4d68e45bc937e82f99fa7e549f0f6c62bb9a0eb6caa87e9",
            "c0fa267710a2a3e54cefe4a55d018889532b07c5260012bb2c0424da65a82861",
            "4c7707b0e0b33e3aa997bf95779f53684d6ffc9c1dfa86dde1378e5ee31a259c"])
        self.assertEqual(["hotspots" in item for item in pictures], [False, True, True, False, True])
        self.assertEqual([(spot["kind"], self.titles[spot["topic"]]) for spot in pictures[1]["hotspots"]], [("jump", "Oddballz Incubator & Toy Module")])
        self.assertEqual([(spot["kind"], self.titles[spot["topic"]]) for spot in pictures[2]["hotspots"]], [("jump", "Contents")])
        diagram = pictures[4]["hotspots"]
        self.assertEqual((len(diagram), {spot["kind"] for spot in diagram}), (24, {"popup"}))
        # The Incubator's narrow tab: its context is the first record after a |TOPIC block boundary (0xc0000), inside the
        # topic whose title entry is at 0xb89bd.
        tab = next(spot for spot in diagram if (spot["x"], spot["y"], spot["width"], spot["height"]) == (102, 183, 9, 44))
        self.assertEqual(self.titles[tab["topic"]], "Minimize/Maximize Incubator Only")

    def test_keywords_of_the_windows_with_a_topic_of_their_own(self):
        keywords = {keyword["text"]: [self.titles[topic] for topic in keyword["topics"]] for keyword in self.help["keywords"]}
        self.assertEqual(len(keywords), 123)
        for word in ("Toy Options", "General Options", "Get Oddballz Info", "Contents"):
            self.assertEqual(keywords[word], [word], word)


@unittest.skipUnless((PETZ5 / "Petz5.hlp").is_file() and (PETZ5 / "Petz5.cnt").is_file(),
                     "The tree's resources/petz/help/Petz5.hlp and Petz5.cnt are not in this checkout.")
class PetzHelpShapeTests(unittest.TestCase):
    def test_petz5_gains_none_of_the_added_keys(self):
        from server.petz.native_help_resources import convert_help as convert_petz
        value = convert_petz((PETZ5 / "Petz5.hlp").read_bytes(), (PETZ5 / "Petz5.cnt").read_bytes())
        self.assertEqual(set(value), {"format", "title", "source", "defaultTopic", "fonts", "topics", "contents", "keywords", "bitmaps", "unsupported"})
        self.assertFalse(any("row" in item for topic in value["topics"] for item in topic["nonScroll"] + topic["body"]))
        self.assertFalse(any("hotspots" in item for item in value["bitmaps"]))
        self.assertEqual(set(value["source"]), {"hlp", "cnt"})
        self.assertEqual((len(value["topics"]), len(value["contents"]), len(value["keywords"])), (76, 80, 257))


if __name__ == "__main__":
    unittest.main()
