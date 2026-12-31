"""The committed Oddballz asset tree (resources/oddballz/): every listed file is there with its size and SHA-256, every
format parses, the counts are the game's, and the tree rebuilds every imported original file. Skipped without the
tree; the rebuild needs Node.js (it decodes the pictures); the comparison with the disk needs ODDBALLZ_DISK_DIR, with
the downloadable eggs' cabinets ODDBALLZ_ESP_DIR."""

from collections import Counter
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import struct
import unittest

from server.oddballz import ballz, downloads, scp, tables, win16
from server.oddballz.disk import ENVIRONMENT
from server.oddballz.ne import nametable_bytes
from server.petz.assets import lnz_sections
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from tools.petz.assets.kinds.filmstrips import blocks
from tools.petz.assets.kinds import scripts as script_kind
from tools.oddballz.assets.kinds import filmstrips as filmstrip_kind
from tools.oddballz.assets.build import resources, verify
from tools.oddballz.assets.tree import TREE_ROOT

EGGS = {"DYNAROO": ("Dynaroo", 8, 133), "HONKER": ("Honker", 1, 123), "LIPS": ("Lips", 10, 134), "MODVARK": ("Modvark", 9, 117),
        "QUADRPUS": ("Quadrapus", 2, 116), "WALRET": ("Walret", 7, 131), "ZOTT": ("Zott", 4, 123)}  # name, slot, sounds
# The downloadable eggs: code, name, tray, slot, sounds, LNZ forms; and their cabinets' sizes and SHA-256.
DOWNLOADS = {"102": ("DA", "102", 1, 12, 88, 7), "GRINNZ": ("GZ", "Grinnz", 2, 1, 127, 5), "JESTER": ("JE", "Jester", 1, 5, 104, 7),
             "NORVIL": ("NV", "Norvil", 1, 3, 164, 5), "SKORCH": ("PF", "Skorch", 1, 11, 150, 4), "SNOWBO": ("SM", "Snowbo", 1, 6, 55, 5)}
CABINETS = {"102.esp": (589029, "fccef19d3fbe0fce71aed5255634d3839429edd6fd34995f6e4ed2114f3703dd"),
            "Grinnz.esp": (926214, "5893d16572ed7e09b36d0ba93764d2666c7b1bd61216362fce95f3960a87cdcf"),
            "Jester.esp": (1245955, "06f977f627622e965f952fef09c76206601a7d6209d4a66263f86e180986caa5"),
            "Norvil.esp": (943317, "ea91012e35d908cf1cf42cd073c1f5f3c4a87133c848b03de2f8c4fabc43d057"),
            "Skorch.esp": (1139131, "0fd91b0bfa150cb01e67abe656c4021edee943f7014e745fab020da21d6db7cb"),
            "Snowbo.esp": (911734, "5ca8533f416a6ddb3c6c3b691bfb23c55018aba8ddb9e63152aaf59edfec433f")}


def setUpModule():
    if not (TREE_ROOT / "index.json").is_file():
        raise unittest.SkipTest("resources/oddballz/ is not in this checkout (python -m tools.oddballz.assets extract makes it)")


def digest(data: bytes) -> str:
    return sha256(data).hexdigest()


class TreeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.index = json.loads((TREE_ROOT / "index.json").read_text(encoding="utf-8"))
        cls.docs = {row["tree"]: json.loads((TREE_ROOT / row["tree"] / "module.json").read_text(encoding="utf-8"))
                    for row in cls.index["modules"]}
        cls.entries = [(tree, row) for tree, doc in cls.docs.items() for row in doc["entries"]]

    def data(self, tree: str, row: dict) -> bytes:
        return (TREE_ROOT / tree / row["file"]).read_bytes()

    def of_type(self, kind) -> list:
        return [(tree, row) for tree, row in self.entries if row["type"] == kind]

    def version_texts(self, tree: str) -> dict:
        """The text values of a module's version block, by key."""
        found = {}

        def walk(node):
            if "text" in node:
                found[node["key"]] = node["text"]
            for child in node.get("children", []):
                walk(child)
        version, = [row for row in self.docs[tree]["entries"] if row["type"] == 16]
        walk(json.loads(self.data(tree, version)))
        return found

    def test_every_listed_file_is_there_and_nothing_else(self):
        listed = {"README.md": None, "index.json": None, "index.md": None}
        listed |= {row["path"]: row for row in self.index["assets"]}
        listed |= {row["tree"] + "/module.json": None for row in self.index["modules"]}
        listed |= {row["tree"]: None for row in self.index["files"]}
        # The help file's pictures (help/pictures/, extract.py help_pictures): each record is of the bitmap it rebuilds.
        listed |= {item["file"]: None for row in self.index["files"] for item in row.get("pictures", ())}
        found = {path.relative_to(TREE_ROOT).as_posix() for path in TREE_ROOT.rglob("*") if path.is_file()}
        self.assertEqual(found, set(listed))
        self.assertEqual(len({name.lower() for name in found}), len(found))
        for path, row in listed.items():
            if row is not None:
                data = (TREE_ROOT / path).read_bytes()
                self.assertEqual((len(data), digest(data)), (row["size"], row["sha256"]), path)
        self.assertEqual(len(found), 2839)
        # Old picture formats and binary FLH/SCP/ACT tables exist only at import and export: the tree keeps none.
        self.assertEqual(sorted(name for name in found if name.lower().endswith((".bmp", ".dib", ".png", ".gif", ".flh", ".scp", ".act"))), [])
        self.assertEqual(sum(1 for name in found if name.endswith(".jxl")), 143)
        self.assertLess(max((TREE_ROOT / name).stat().st_size for name in found), 1 << 20)  # far below any Git host's limit

    def test_the_disk_is_accounted_for(self):
        index = self.index
        self.assertEqual([row["name"] for row in index["disk"]],
                         ["AUTORUN.INF", "MANIFEST.Z", "ODDBALLZ.Z", "ODDLINGZ.1", "ODDLINGZ.2", "ODDZHELP.HLP", "ODDZITRO.DLL",
                          "ODDZITRX.DLL", "README.TXT", "SETUP.EXE", "SETUP.INS", "SETUP.PKG", "SYSTEM.Z", "~INS0762.LIB"])
        self.assertEqual({row["name"]: (row["volumes"], row["files"], row["unpacked"]) for row in index["archives"]},
                         {"MANIFEST.Z": (["MANIFEST.Z"], 3, 6196), "ODDBALLZ.Z": (["ODDBALLZ.Z"], 68, 26166456),
                          "ODDLINGZ.1": (["ODDLINGZ.1", "ODDLINGZ.2"], 10, 5412353), "SYSTEM.Z": (["SYSTEM.Z"], 7, 335326),
                          "~INS0762.LIB": (["~INS0762.LIB"], 1, 44032)})
        packed = sum(row["files"] for row in index["archives"])
        loose = len(index["disk"]) - sum(len(row["volumes"]) for row in index["archives"])
        self.assertEqual((packed, loose), (89, 8))
        cabinets = sum(row["files"] for row in index["downloads"])
        extras = {row["source"]["rerelease"] for row in index["files"] if "rerelease" in row["source"]}
        self.assertEqual(extras, {"BIOLAB.BMP", "BULLSEYE.BMP", "DARKRAIN.BMP", "DOTS.BMP", "FLOWER.BMP",
                                  "LAVALAMP.BMP", "LIGHTS.BMP", "NIGHTSKY.BMP", "SQUARES.BMP"})
        self.assertEqual(len(index["modules"]) + len(index["files"]) + len(index["notImported"]),
                         packed + loose + cabinets + len(extras))
        self.assertEqual((len(index["modules"]), len(index["files"]), len(index["notImported"])), (34, 69, 21))
        self.assertEqual(Counter(row["rebuild"] for row in index["modules"]), {"module": 32, "resources": 2})
        self.assertEqual([row["install"] for row in index["modules"] if row["rebuild"] == "resources"], ["ODDBALLZ.WAD", "ODDBALLZ.EXE"])
        self.assertEqual(Counter(row["reason"].split(":")[0].split(" (")[0] for row in index["notImported"]),
                         {"installer": 8, "Microsoft redistributable": 7, "Starter Kit maker": 3,
                          "HMI Sound Operating System library": 2, "screen saver": 1})
        for row in index["modules"] + index["files"] + index["notImported"]:
            self.assertRegex(row["sha256"], r"^[0-9a-f]{64}$")
        # The program's code is not in the tree: only resource libraries and eggs keep their ne/ parts.
        self.assertEqual(sorted(tree for tree, doc in self.docs.items() if doc["ne"] is None), ["loader", "program"])
        self.assertFalse((TREE_ROOT / "program/ne").exists() or (TREE_ROOT / "loader/ne").exists())
        self.assertLess(sum(row["size"] for row in index["assets"] if row["kind"] == "ne"), 400_000)

    def test_the_downloadable_eggs_are_accounted_for(self):
        index = self.index
        self.assertEqual({row["name"]: (row["size"], row["sha256"]) for row in index["downloads"]}, CABINETS)
        for row in index["downloads"]:
            folder = row["name"][:-len(".esp")].upper()
            with self.subTest(cabinet=row["name"]):
                # The cabinet is not rebuilt (its compressed stream depends on the compressor); its three files are.
                self.assertEqual((row["rebuild"], row["files"]), ("contents", 3))
                self.assertEqual(row["info"], {"format": "ESPFILE", "version": "1.01",
                                               "title": f"{DOWNLOADS[folder][1]}, One of the original 13 by PF Magic",
                                               "credit": "Downloaded from AmberOddballz;  http://go.to/Oddballz"})
                rows = [other for other in index["modules"] + index["files"] if other["source"].get("cabinet") == row["name"]]
                self.assertEqual(sorted(other["tree"] for other in rows), [f"eggs/{folder}/{name}" for name in ("espinfo.inf", "odd", "odx")])
                self.assertEqual(sorted(other["source"]["path"].upper() for other in rows), sorted(["ESPINFO.INF", f"{folder}.ODD", f"{folder}.ODX"]))
                self.assertTrue(all(other["install"] == f"EGGZ/{folder}/{other['source']['path']}" for other in rows))
                self.assertEqual(sum(other["size"] for other in rows), row["unpacked"])
                # espinfo.inf is kept byte for byte (its size and SHA-256 are checked with every listed file).
                self.assertEqual(downloads.info((TREE_ROOT / f"eggs/{folder}/espinfo.inf").read_bytes()), row["info"])

    def test_the_catalogue_of_creatures(self):
        creatures = self.index["creatures"]
        self.assertEqual([(row["code"], row["name"], row["tray"], row["slot"], row["origin"]) for row in creatures], [
            ("HK", "Honker", 1, 1, "retail"), ("QP", "Quadrapus", 1, 2, "retail"), ("NV", "Norvil", 1, 3, "download"),
            ("AN", "Zott", 1, 4, "retail"), ("JE", "Jester", 1, 5, "download"), ("SM", "Snowbo", 1, 6, "download"),
            ("WA", "Walret", 1, 7, "retail"), ("DI", "Dynaroo", 1, 8, "retail"), ("AE", "Modvark", 1, 9, "retail"),
            ("LP", "Lips", 1, 10, "retail"), ("PF", "Skorch", 1, 11, "download"), ("DA", "102", 1, 12, "download"),
            ("GZ", "Grinnz", 2, 1, "download")])  # the "original 13": tray 1 full, Grinnz alone in tray 2
        self.assertEqual(Counter(row["origin"] for row in creatures), {"retail": 7, "download": 6})
        sources = {row["tree"]: row["source"] for row in self.index["modules"]}
        for row in creatures:
            self.assertEqual(row.get("cabinet"), sources[row["egg"] + "/odd"].get("cabinet"))
            self.assertEqual(row["egg"].split("/")[1] in DOWNLOADS, row["origin"] == "download")
        # The base library holds the TAGs of the seven and of Jester; each is byte for byte the egg's own.
        base = {row["name"]: self.data("common/base", row) for row in self.docs["common/base"]["entries"] if row["type"] == "TAG"}
        self.assertEqual(sorted(base), sorted([row["code"] for row in creatures if row["origin"] == "retail"] + ["JE"]))
        for row in creatures:
            tag, = [entry for entry in self.docs[row["egg"] + "/odd"]["entries"] if entry["type"] == "TAG"]
            if row["code"] in base:
                self.assertEqual(self.data(row["egg"] + "/odd", tag), base[row["code"]], row["code"])

    def test_counts(self):
        types = Counter(row["type"] for _, row in self.entries)
        self.assertEqual({kind: types[kind] for kind in ("LNZ", "BHD", "BDT", "SCP", "FLH", "FLM", "WAV", "BMP", "TAG", "INF", "DEF",
                                                         "STB", "TXT", "SDB", "RDB", "OUT", "PALT", "STBL")},
                         {"LNZ": 106, "BHD": 5, "BDT": 353, "SCP": 17, "FLH": 28, "FLM": 28, "WAV": 1719, "BMP": 44, "TAG": 21,
                          "INF": 23, "DEF": 15, "STB": 13, "TXT": 20, "SDB": 13, "RDB": 13, "OUT": 1, "PALT": 2, "STBL": 4})
        self.assertEqual({kind: types[kind] for kind in (1, 2, 3, 4, 5, 6, 12, 14, 15, 16)},
                         {1: 70, 2: 9, 3: 3, 4: 1, 5: 34, 6: 95, 12: 70, 14: 3, 15: 31, 16: 26})
        self.assertEqual(len(self.entries), 2767)
        program = Counter(row["type"] for row in self.docs["program"]["entries"])
        self.assertEqual((program[5], program[4], program[1], program[2], program[14], program[6]), (24, 1, 70, 9, 2, 52))
        self.assertEqual(len(json.loads((TREE_ROOT / "program/strings.json").read_text(encoding="utf-8"))), 497)
        self.assertEqual(sorted(tree.split("/")[1] for tree in self.docs if tree.endswith("/odd")), sorted(EGGS | DOWNLOADS))
        self.assertEqual(sorted(tree.split("/")[1] for tree in self.docs if tree.endswith("/odx")), sorted(EGGS | DOWNLOADS))
        self.assertEqual(Counter(row["tree"].split("/")[0] for row in self.index["files"]),
                         {"playpens": 33, "textures": 24, "songs": 4, "help": 1, "text": 1, "eggs": 6})
        self.assertEqual(len({row["name"] for _, row in self.of_type("BMP")}), 27)  # 44 resources under 27 names
        loose = {Path(row["tree"]).stem: row["sha256"] for row in self.index["files"] if row["tree"].startswith("textures/")}
        resources = {(row["name"], row["sha256"]) for _, row in self.of_type("BMP")}
        self.assertEqual(sum((name, checksum) in resources for name, checksum in loose.items()), 21)
        # No resource needed its raw bytes or the fallback folder, and only the startup libraries pad with stray bytes.
        self.assertEqual([row for _, row in self.entries if "raw" in row.get("note", {}) or row["kind"] == "data"], [])
        self.assertEqual({tree for tree, row in self.entries if "tail" in row}, {"startup/retail", "startup/starter"})
        self.assertTrue(all(row["padded"] % 512 == 0 and 0 <= row["padded"] - row["size"] < 512 for _, row in self.entries))

    def test_eggs(self):
        for folder, (name, slot, sounds) in EGGS.items():
            with self.subTest(egg=folder):
                rows = self.docs[f"eggs/{folder}/odd"]["entries"] + self.docs[f"eggs/{folder}/odx"]["entries"]
                tag, = [row for row in rows if row["type"] == "TAG"]
                self.assertEqual(tables.tag(self.data(f"eggs/{folder}/odd", tag)), {"name": name, "tray": 1, "slot": slot})
                self.assertEqual(sum(row["type"] == "WAV" for row in rows), sounds)
                self.assertEqual(Counter(row["type"] for row in rows if row["type"] in ("SCP", "SDB", "RDB", "STB", "FLH")),
                                 {"SCP": 1, "SDB": 1, "RDB": 1, "STB": 1, "FLH": 1})
                self.assertIn(sum(row["type"] == "LNZ" for row in rows), (7, 8, 9))
                self.assertEqual([self.version_texts(f"eggs/{folder}/{part}")["FileDescription"] for part in ("odd", "odx")],
                                 ["Feature reduced trial egg", "Extra resources for full egg"])
        for folder, (code, name, tray, slot, sounds, forms) in DOWNLOADS.items():
            with self.subTest(egg=folder):
                rows = self.docs[f"eggs/{folder}/odd"]["entries"] + self.docs[f"eggs/{folder}/odx"]["entries"]
                tag, = [row for row in rows if row["type"] == "TAG"]
                self.assertEqual((tag["name"], tables.tag(self.data(f"eggs/{folder}/odd", tag))), (code, {"name": name, "tray": tray, "slot": slot}))
                self.assertEqual(sum(row["type"] == "WAV" for row in rows), sounds)
                self.assertEqual(Counter(row["type"] for row in rows if row["type"] in ("SCP", "SDB", "RDB", "STB", "FLH")),
                                 {"SCP": 1, "SDB": 1, "RDB": 1, "STB": 1, "FLH": 1})
                self.assertEqual(sum(row["type"] == "LNZ" for row in rows), forms)
                # Their version blocks name the creature instead of the retail eggs' "trial egg" and "full egg".
                described = [self.version_texts(f"eggs/{folder}/{part}")["FileDescription"] for part in ("odd", "odx")]
                self.assertEqual(described, ["Jester Oddballz egg", "Jester Oddballz egg extras"] if folder == "JESTER"
                                 else [f"{name} Breed of Oddballz"] * 2)
        tags = {row["name"]: tables.tag(self.data(tree, row))["name"] for tree, row in self.of_type("TAG") if tree == "common/base"}
        self.assertEqual(tags, {"AE": "Modvark", "AN": "Zott", "DI": "Dynaroo", "HK": "Honker", "JE": "Jester", "LP": "Lips",
                                "QP": "Quadrapus", "WA": "Walret"})  # Jester has a tag and no egg on the disk: its egg is a download

    def test_ballz_animations(self):
        frames = {(tree, row["name"]): (tree, row) for tree, row in self.of_type("BDT")}
        self.assertEqual((len(frames), len({name for _, name in frames})), (353, 351))
        found = {}
        for tree, row in self.of_type("BHD"):
            header = ballz.header(self.data(tree, row))
            self.assertEqual(ballz.header_size(self.data(tree, row)), row["size"])
            self.assertEqual(set(header["second"]), {4})
            words = Counter()
            for number, offsets in enumerate(header["animations"]):
                # An animation's frames are in the BHD's own module, else in a shared library.
                where = next(frames[(folder, f"{row['name']}{number}")] for folder in (tree, "common/base", "common/retail")
                             if (folder, f"{row['name']}{number}") in frames)
                read = ballz.frames(self.data(*where), offsets, header["balls"])
                self.assertEqual(len(read["frames"]), len(offsets))
                words.update(frame["word"] for frame in read["frames"])
            found[(tree, row["name"])] = (header["balls"], len(header["animations"]), header["frames"])
            self.assertLessEqual(set(words), {0, 1, 2})
        self.assertEqual(found, {("common/base", "ODD"): (67, 340, 11158), ("common/base", "GRUB"): (16, 6, 289),
                                 ("common/retail", "LOLP"): (9, 2, 31), ("common/retail", "SNOW"): (14, 2, 19),
                                 ("eggs/JESTER/odd", "ODD"): (67, 341, 11242)})
        # Jester's egg carries its own ODD header: animations 10 and 339 of its own, a new 340, the rest the shared set's.
        self.assertEqual(sorted(name for tree, name in frames if tree == "eggs/JESTER/odd"), ["ODD10", "ODD339", "ODD340"])
        headers = {tree: ballz.header(self.data(tree, row)) for tree, row in self.of_type("BHD") if row["name"] == "ODD"}
        jester, shared = headers["eggs/JESTER/odd"], headers["common/base"]
        self.assertEqual([number for number, offsets in enumerate(shared["animations"]) if offsets != jester["animations"][number]], [10, 339])
        self.assertEqual(jester["sizes"], shared["sizes"])

    def test_scripts(self):
        found = {}
        for tree, row in self.of_type("SCP"):
            rebuilt = script_kind.encode_scp(json.loads(self.data(tree, row)))
            self.assertEqual((len(rebuilt), digest(rebuilt)), (row["size"], row["sha256"]), (tree, row["name"]))
            library = scp.read(rebuilt)
            self.assertEqual((library["size"], library["endPos"], library["word"]), (row["size"], 30064, 0))
            found[(tree, row["name"])] = (library["states"], library["startState"], len(library["actions"]))
        creatures = {tree.split("/")[1]: value for (tree, _), value in found.items() if tree.startswith("eggs/")}
        self.assertEqual(creatures, {folder: (176, 82, 1043) for folder in EGGS | DOWNLOADS} | {"JESTER": (177, 82, 1046)})
        self.assertEqual({key: value for key, value in found.items() if not key[0].startswith("eggs/")},
                         {("common/base", "GRUB"): (11, 5, 42), ("common/retail", "LOLP"): (3, 1, 2),
                          ("common/retail", "ODD"): (176, 82, 1043), ("common/retail", "SNOW"): (5, 4, 4)})

    def test_text_resources(self):
        for tree, row in self.of_type("LNZ"):
            self.assertTrue(lnz_sections(self.data(tree, row)), (tree, row["name"]))
        for tree, row in self.of_type("STB"):
            self.assertEqual(len(tables.tips(self.data(tree, row))), 6)
        lists = [tables.sound_list(self.data(tree, row)) for tree, row in self.of_type("TXT")]
        self.assertEqual((len(lists), sum(len(found["sounds"]) for found in lists)), (20, 6240))
        for kind in ("SDB", "RDB"):
            for tree, row in self.of_type(kind):
                self.assertEqual(len(tables.brain_table(self.data(tree, row))), 3)
        (tree, row), = self.of_type("OUT")
        listing = tables.palette_text(self.data(tree, row))
        self.assertEqual((listing["id"], len(listing["bytes"])), (23329, 4 + 256 * 4))
        for kind in ("TAG", "INF", "DEF", "STB", "TXT", "SDB", "RDB", "OUT", "LNZ"):
            for tree, row in self.of_type(kind):
                data = self.data(tree, row)
                self.assertTrue(data and b"\0" not in data, (tree, row["name"]))
                data.decode("cp1252")

    def test_program_tables(self):
        program = TREE_ROOT / "program"
        colours = {name: json.loads((program / f"palettes/{name}.json").read_text(encoding="utf-8"))["colours"] for name in (10016, 10256)}
        self.assertEqual((len(colours[10016]), len(colours[10256]), colours[10256][0], colours[10256][255]), (16, 256, "#000000", "#ffffff"))
        names = {name: json.loads((program / f"state names/{name}.json").read_text(encoding="utf-8"))["names"] for name in (1000, 2000, 3000, 4000)}
        self.assertEqual({name: len(found) for name, found in names.items()}, {1000: 102, 2000: 13, 3000: 44, 4000: 7})
        self.assertEqual(names[1000][0], "eCatState_NOTASTATE")
        menu = json.loads((program / "menus/1000.json").read_text(encoding="utf-8"))
        self.assertEqual([item["text"] for item in menu["items"]], ["&File", "&Options", "&Help"])
        for path in sorted(program.glob("dialogs/*.json")):
            value = json.loads(path.read_text(encoding="utf-8"))
            self.assertEqual(win16.dialog(win16.dialog_bytes(value))[0], value, path.name)
        strings = json.loads((program / "strings.json").read_text(encoding="utf-8"))
        # The shelf items' names. 31 of the program's 497 strings count a closing NUL in their length; the tree keeps it.
        self.assertEqual([strings[str(ident)] for ident in range(9300, 9304)],
                         [name + chr(0) for name in ("Transformer", "Seismo-Ball", "Gravitron", "Atomic Ball")])
        self.assertEqual(sum(value.endswith(chr(0)) for value in strings.values()), 31)
        for tree, doc in self.docs.items():
            for row in doc["entries"]:
                if row["type"] == 15:
                    records = json.loads(self.data(tree, row))["names"]
                    self.assertEqual(digest(nametable_bytes(records)), row["sha256"])
                    named = {(record[2], record[3] or record[1]) for record in records}
                    custom = {(other["type"], other["name"]) for other in doc["entries"] if isinstance(other["type"], str)}
                    self.assertEqual(named, custom, tree)

    def test_sounds_and_filmstrips(self):
        formats, seconds, layouts, where = Counter(), 0.0, Counter(), {}
        for tree, row in self.of_type("WAV"):
            data = self.data(tree, row)
            self.assertEqual((data[:4], data[8:16], struct.unpack_from("<I", data, 16)[0]), (b"RIFF", b"WAVEfmt ", 16))
            self.assertEqual(8 + struct.unpack_from("<I", data, 4)[0], len(data))
            chunks, at = [], 12
            while at < len(data):
                chunks.append((data[at:at + 4], at + 8, struct.unpack_from("<I", data, at + 4)[0]))
                at = chunks[-1][1] + chunks[-1][2] + (chunks[-1][2] & 1)
            layout = tuple(name.decode("ascii") for name, _, _ in chunks)
            layouts[layout] += 1
            where.setdefault(layout, set()).add(tree)
            # The samples end the file, some odd-sized ones followed by the pad byte RIFF asks for and most not.
            self.assertEqual((chunks[-1][0], len(data) - chunks[-1][1] - chunks[-1][2] in (0, chunks[-1][2] & 1)), (b"data", True))
            codec, channels, rate, _, _, bits = struct.unpack_from("<HHIIHH", data, 20)
            formats[(codec, channels, rate, bits)] += 1
            seconds += chunks[-1][2] / rate
        # Plain 8-bit mono PCM; 109 of Grinnz's sounds (a downloadable egg) are at 22,255 Hz, no other sound is; 27 of
        # them carry a "fact" chunk before their samples.
        self.assertEqual(formats, {(1, 1, 22050, 8): 1600, (1, 1, 11025, 8): 10, (1, 1, 22255, 8): 109})
        self.assertEqual({tree for tree, row in self.of_type("WAV") if struct.unpack_from("<I", self.data(tree, row), 24)[0] == 22255},
                         {"eggs/GRINNZ/odd"})
        self.assertEqual(layouts, {("fmt ", "data"): 1692, ("fmt ", "fact", "data"): 27})
        self.assertEqual(where[("fmt ", "fact", "data")], {"eggs/GRINNZ/odd"})
        self.assertEqual(round(seconds), 1392)
        tables_by_name = {(tree, row["name"]): (row, filmstrip_kind.encode_flh(json.loads(self.data(tree, row))))
                          for tree, row in self.of_type("FLH")}
        count = 0
        for (tree, name), (flh_row, table) in tables_by_name.items():
            self.assertEqual((len(table), digest(table)), (flh_row["size"], flh_row["sha256"]), (tree, name))
            count += struct.unpack_from("<H", table, 4)[0]
            flm, = [row for other, row in self.of_type("FLM") if (other, row["name"]) == (tree, name)]
            self.assertEqual(sum(stride * rows for stride, rows in blocks(table)), flm["size"])
            self.assertEqual((flm["kind"], flm["file"]), ("filmstrips", f"filmstrips/{name}.jxl"))
            self.assertIn("picture", flm)
        self.assertEqual((len(tables_by_name), count), (28, 815))  # the frames are read in test_rebuild

    def test_original_quirks_are_recorded(self):
        rows = {row["tree"]: row for row in self.index["files"]}
        self.assertEqual({tree: row["quirk"] for tree, row in rows.items() if "quirk" in row},
                         {"textures/POLKA1.jxl": "the bitmap header gives the file's size as 9270 bytes",
                          "songs/JB_TUNE4.WAV": "the RIFF header gives the file's size as 44951 bytes"})
        self.assertEqual((rows["textures/POLKA1.jxl"]["size"], rows["songs/JB_TUNE4.WAV"]["size"]), (18432, 44952))
        song = (TREE_ROOT / "songs/JB_TUNE4.WAV").read_bytes()
        self.assertEqual((len(song), 8 + struct.unpack_from("<I", song, 4)[0]), (44952, 44951))
        recipe = rows["textures/POLKA1.jxl"]["picture"]
        self.assertEqual((recipe["size"], struct.unpack_from("<I", bytes.fromhex(recipe["head"]), 2)[0]), (18432, 9270))

    @unittest.skipUnless(shutil.which("node"), "Node.js decodes the tree's pictures")
    def test_rebuild(self):
        """Every imported file from the tree alone, against its record; with the disk and the downloadable eggs' cabinets,
        against them."""
        disk, cabinets = os.environ.get(ENVIRONMENT), os.environ.get(downloads.ENVIRONMENT)
        report = verify(TREE_ROOT, Path(disk) if disk else None, Path(cabinets) if cabinets else None)
        self.assertEqual(report["problems"], [])
        compared = report["compared"]
        self.assertEqual((compared["modules"], compared["files"], compared["programs"], compared["resources"], compared["pictures"],
                          compared["bytes"]), (34, 69, 2, 2767, 143, 45595625))
        if disk:
            self.assertEqual((compared["disk"], compared["notImported"]), (76, 21))
        if cabinets:
            self.assertEqual((compared["cabinets"], compared["downloaded"]), (6, 18))
        # Petz 5's own filmstrip reader takes every rebuilt FLH and FLM pair as it is (the format is version 101 in both).
        frames = 0
        for tree, doc in self.docs.items():
            if any(row["type"] == "FLH" for row in doc["entries"]):
                rebuilt = {(row["type"], row["name"]): blob[:row["size"]]
                           for row, (_, blob) in zip(doc["entries"], resources(TREE_ROOT, tree, doc))}
                for (kind, name), table in rebuilt.items():
                    if kind == "FLH":
                        frames += len(decode_legacy_filmstrip(table, rebuilt[("FLM", name)])["frames"])
        self.assertEqual(frames, 815)


if __name__ == "__main__":
    unittest.main()
