"""The Oddballz import, build and verify commands on a small disk and a downloadable egg made here: every imported file
comes back byte for byte, everything else is listed as not imported, and damage is noticed. Needs neither the original
disk, nor the downloadable eggs, nor resources/oddballz/; the picture test also needs Node.js (it packs with the game's
own codec, as tests may)."""

from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import struct
import tempfile
import unittest
from unittest import mock

from server.oddballz import win16
from server.oddballz.disk import Disk, DiskError
from server.oddballz.ne import nametable_bytes
from tests.oddballz.oddballz_fixtures import archive, cabinet, ne_module
from tests.oddballz.test_oddballz_formats import ACTIONS, FRAMES, SCRIPTS, bdt, bhd, library
from tools.oddballz.assets.build import build, verify
from tools.oddballz.assets.extract import ExtractError, RERELEASE_PLAYPENS, extract
from tools.oddballz.assets.tree import TreeError, place, place_download


def wave(samples: bytes, riff_off: int = 0) -> bytes:
    body = b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, 22050, 22050, 1, 8) + b"data" + struct.pack("<I", len(samples)) + samples
    return b"RIFF" + struct.pack("<I", len(body) + riff_off) + body


def bitmap(width: int, height: int, pixels: bytes, size_off: int = 0, tail: bytes = b"") -> bytes:
    """An 8-bit .bmp with a four-colour table; size_off makes its header's file size wrong, as POLKA1.BMP's is."""
    table = bytes.fromhex("00000000" "0000ff00" "00ff0000" "ffffff00")
    stride = (width + 3) & ~3
    assert len(pixels) == stride * height
    dib = struct.pack("<IiiHHIIiiII", 40, width, height, 1, 8, 0, stride * height, 0, 0, 4, 0) + table + pixels
    return b"BM" + struct.pack("<IHHI", 14 + len(dib) + size_off, 0, 0, 14 + 40 + 16) + dib + tail


def named(resources: list) -> list:
    """Resources [(type name, name, bytes)] under numbered custom types with the NAMETABLE that names them."""
    kinds, records, out = [], [], []
    for kind, name, data in resources:
        if kind not in kinds:
            kinds.append(kind)
        type_id = 0x7F01 + kinds.index(kind)
        ident = name if isinstance(name, int) else 1 + sum(1 for _, other, _ in out if isinstance(other, int) and other < 500)
        records.append((0x8000 | type_id, ident if isinstance(name, int) else 0x8000 | ident, kind, "" if isinstance(name, int) else name))
        out.append((type_id, ident, data))
    return [(15, 1, nametable_bytes(records))] + out


DIALOG = win16.dialog_bytes({"caption": "About Oddballz", "x": 1, "y": 2, "width": 90, "height": 40, "style": "0x80C80040",
                             "menu": "", "class": "", "font": {"size": 8, "face": "MS Sans Serif"}, "controls": [
                                 {"id": 1, "class": "Button", "text": "OK", "x": 5, "y": 20, "width": 30, "height": 14, "style": "0x50010001"}]})
MENU = win16.menu_bytes({"items": [{"flags": "0x0090", "text": "&File", "items": [{"flags": "0x0080", "id": 109, "text": "E&xit"}]}]})
VERSION = win16.version_bytes({"key": "VS_VERSION_INFO", "value": "bd04effe" + "00" * 48, "children": [
    {"key": "StringFileInfo", "children": [{"key": "040904E4", "children": [{"key": "CompanyName", "text": "PF. Magic", "open": True}]}]}]})
STRINGS = win16.strings_bytes(["", "Load Error", "caf\xe9"] + [""] * 13)
PALETTE = bytes(value for index in range(256) for value in (index, 255 - index, index // 2))
PALETTE = PALETTE[:765] + b"\xff\xff\xff"
BDT, OFFSETS = bdt(FRAMES, 3)
PROGRAM = ne_module([(6, 1, STRINGS), (5, 606, DIALOG), (4, 1000, MENU), *named([("PALT", 10256, PALETTE), ("STBL", 1000, b"eCatState_NOTASTATE\0eCatState_sleep\0\0")])],
                    segments=(b"\x55\x8b\xec" * 400, b"program data" * 50))
EGG = ne_module([(16, 1, VERSION), (6, 4, win16.strings_bytes(["", "", "WA"] + [""] * 13)), *named([
    ("TAG", "WA", b"Walret\r\n1 7\r\n"), ("LNZ", "WA", b";walret\r\n[Ballz Info]\r\n1 2 3\r\n"), ("SCP", "WA", library(ACTIONS, SCRIPTS)),
    ("INF", "WA", b"     Walrets are calm."), ("SDB", "WA", b"DTB Section 1:\r\n\r\n\t   4   75\r\nEnd of DTB\r\n"),
    ("WAV", "WA_HAPPY", wave(b"\x80\x90" * 300)), ("WAV", "WA_SAD", wave(b"\x70" * 472)),  # the second fills its 512 bytes
    ("BHD", "ODD", bhd([31, 91, 10], [OFFSETS])), ("BDT", "ODD0", BDT), ("MYST", "X", b"an unknown type")])])
STARTUP = ne_module([(6, 63, win16.strings_bytes(["(c) 1996 PF. Magic Inc.", "Exit"] + [""] * 14)), (5, 2001, DIALOG)], padding=b"\x8b")
FILES = {
    "ODDLINGZ": [("", "ODDBALLZ.WAD", PROGRAM), ("", "ODDBALLZ.EXE", ne_module([(6, 1, STRINGS)])),
                 ("EGGZ\\WALRET", "WALRET.ODD", EGG), ("", "SOSLIBOD.DLL", b"MZ third party"), ("StartKit", "EGG.INS", b"script")],
    "ODDBALLZ.Z": [("songs", "JB_TUNE4.WAV", wave(b"\x80" * 99, riff_off=-1)), ("", "ODDBALLZ.SCR", b"MZ saver"),
                   ("EGGZ\\WALRET", "WALRET.ODX", ne_module(named([("RDB", "WA", b"DTB Section 1:\r\nEnd of DTB\r\n")])))],
    "SYSTEM.Z": [("winsys", "WING.DLL", b"MZ WinG")],
    "MANIFEST.Z": [("", "ODDBALLZ.LST", b"listing\r\n")],
}
LOOSE = {"README.TXT": b"Oddballz\r\n", "ODDZHELP.HLP": b"?_\x03\x00help", "SETUP.EXE": b"MZ setup", "AUTORUN.INF": b"[AUTORUN]\r\n",
         "ODDZITRX.DLL": STARTUP}


# A downloadable egg: a cabinet of the egg, its extension (".ODx", as the downloads spell it) and espinfo.inf.
DOWNLOAD_EGG = ne_module([(16, 1, VERSION), *named([("TAG", "TE", b"Testegg\r\n2 3\r\n"), ("LNZ", "TE", b";testegg\r\n[Breed Name]\r\nTestegg\r\n"),
                                                    ("WAV", "TE_HI", wave(b"\x80\x70" * 200))])])
DOWNLOAD_EXTRA = ne_module(named([("RDB", "TE", b"DTB Section 1:\r\nEnd of DTB\r\n")]))
DOWNLOAD_INFO = b'"ESPFILE|@|1.01","Testegg, made for a test","Made here"\r\n'
ESP = {"Testegg.esp": [[("TESTEGG.ODx", DOWNLOAD_EXTRA), ("TESTEGG.ODD", DOWNLOAD_EGG)], [("espinfo.inf", DOWNLOAD_INFO)]]}


def write_downloads(folder: Path, cabinets: dict = ESP) -> None:
    folder.mkdir()
    for name, folders in cabinets.items():
        (folder / name).write_bytes(cabinet(folders))


def write_disk(folder: Path, files: dict = FILES, loose: dict = LOOSE) -> None:
    folder.mkdir()
    for name, data in loose.items():
        (folder / name).write_bytes(data)
    for name, members in files.items():
        if name == "ODDLINGZ":  # a split archive: the cut falls inside the first file
            for number, volume in enumerate(archive(members, split=300), 1):
                (folder / f"ODDLINGZ.{number}").write_bytes(volume)
        else:
            (folder / name).write_bytes(archive(members)[0])


def originals(files: dict = FILES, loose: dict = LOOSE) -> dict:
    return {**loose, **{f"{folder}/{name}".replace("\\", "/").lstrip("/"): data
                        for members in files.values() for folder, name, data in members}}


class PipelineTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        environment = {key: value for key, value in os.environ.items() if key != "PETZ_JXL_TOOLS"} | {"PETZ_JXL_ENCODER": "vendored"}
        patch = mock.patch.dict(os.environ, environment, clear=True)
        patch.start()
        self.addCleanup(patch.stop)

    def make(self, files: dict = FILES, loose: dict = LOOSE) -> tuple[Path, Path, dict]:
        disk, tree = self.root / "disk", self.root / "tree"
        write_disk(disk, files, loose)
        before = {path.name: path.read_bytes() for path in disk.iterdir()}
        index = extract(disk, tree, log=lambda *_: None)
        self.assertEqual({path.name: path.read_bytes() for path in disk.iterdir()}, before)  # the disk is only read
        return disk, tree, index

    def test_disk_reader_joins_the_split_archive(self):
        write_disk(self.root / "disk")
        disk = Disk(self.root / "disk")
        self.assertEqual([(packed.name, packed.volumes) for packed in disk.archives],
                         [("MANIFEST.Z", ("MANIFEST.Z",)), ("ODDBALLZ.Z", ("ODDBALLZ.Z",)),
                          ("ODDLINGZ.1", ("ODDLINGZ.1", "ODDLINGZ.2")), ("SYSTEM.Z", ("SYSTEM.Z",))])
        self.assertEqual(sorted(disk.loose()), sorted(LOOSE))
        found = {item.path: item.data for item in disk.installed()}
        self.assertEqual(found, originals())
        with self.assertRaises(DiskError):
            Disk(self.root / "missing")
        (self.root / "disk" / "ODDLINGZ.2").unlink()
        with self.assertRaises(DiskError):
            Disk(self.root / "disk")

    def test_import_build_and_verify(self):
        disk, tree, index = self.make()
        self.assertEqual([(row["tree"], row["rebuild"]) for row in index["modules"]],
                         [("program", "resources"), ("loader", "resources"), ("startup/retail", "module"),
                          ("eggs/WALRET/odd", "module"), ("eggs/WALRET/odx", "module")])
        self.assertEqual([row["tree"] for row in index["files"]], ["songs/JB_TUNE4.WAV", "help/ODDZHELP.HLP", "text/README.TXT"])
        self.assertEqual(sorted((row["source"].get("path") or row["source"]["disk"], row["reason"].split(":")[0].split(" (")[0])
                                for row in index["notImported"]),
                         [("AUTORUN.INF", "installer"), ("ODDBALLZ.LST", "installer"), ("ODDBALLZ.SCR", "screen saver"),
                          ("SETUP.EXE", "installer"), ("SOSLIBOD.DLL", "HMI Sound Operating System library"),
                          ("StartKit/EGG.INS", "Starter Kit maker"), ("winsys/WING.DLL", "Microsoft redistributable")])
        self.assertEqual(len(index["disk"]), 10)
        self.assertIn("RIFF header", index["files"][0]["quirk"])
        # Named, readable files: true lengths, names from the NAMETABLE, templates as JSON, no program code.
        egg = tree / "eggs/WALRET/odd"
        self.assertEqual((egg / "sounds/WA_HAPPY.wav").read_bytes(), wave(b"\x80\x90" * 300))
        self.assertEqual((egg / "text/WA.tag").read_bytes(), b"Walret\r\n1 7\r\n")
        self.assertEqual((egg / "lnz/WA.lnz").read_bytes(), b";walret\r\n[Ballz Info]\r\n1 2 3\r\n")
        self.assertEqual((egg / "animations/ODD0.bdt").read_bytes(), BDT)
        self.assertEqual((egg / "data/MYST/X.bin").read_bytes(), b"an unknown type" + bytes(497))  # no reader: as padded
        self.assertEqual(json.loads((egg / "strings.json").read_text(encoding="utf-8")), {"50": "WA"})
        self.assertEqual(json.loads((egg / "version/1.json").read_text(encoding="utf-8"))["children"][0]["children"][0]["children"][0]["text"], "PF. Magic")
        self.assertEqual(sorted(path.name for path in (egg / "ne").iterdir()), ["headers.bin", "segment-1.bin"])
        self.assertEqual(json.loads((tree / "program/strings.json").read_text(encoding="utf-8")), {"1": "Load Error", "2": "caf\xe9"})
        self.assertEqual(json.loads((tree / "program/dialogs/606 About Oddballz.json").read_text(encoding="utf-8"))["controls"][0]["text"], "OK")
        self.assertEqual(json.loads((tree / "program/state names/1000.json").read_text(encoding="utf-8"))["names"], ["eCatState_NOTASTATE", "eCatState_sleep"])
        self.assertEqual(len(json.loads((tree / "program/palettes/10256.json").read_text(encoding="utf-8"))["colours"]), 256)
        self.assertFalse((tree / "program/ne").exists())
        self.assertFalse((tree / "loader/ne").exists())
        program = json.loads((tree / "program/module.json").read_text(encoding="utf-8"))
        self.assertIsNone(program["ne"])
        rows = {(row["type"], row["name"]): row for row in json.loads((egg / "module.json").read_text(encoding="utf-8"))["entries"]}
        self.assertEqual((rows[("WAV", "WA_HAPPY")]["size"], rows[("WAV", "WA_HAPPY")]["padded"]), (644, 1024))
        self.assertEqual((rows[("WAV", "WA_SAD")]["size"], rows[("WAV", "WA_SAD")]["padded"]), (516, 1024))
        self.assertNotIn("tail", rows[("WAV", "WA_HAPPY")])
        startup = json.loads((tree / "startup/retail/module.json").read_text(encoding="utf-8"))["entries"]
        self.assertTrue(all(set(row["tail"]) == {"8", "b"} for row in startup))  # padding that is not zeros is kept
        # No file of the tree is something the tree does not list.
        listed = {"README.md", "index.json", "index.md"} | {row["path"] for row in index["assets"]} \
            | {row["tree"] for row in index["files"]} | {row["tree"] + "/module.json" for row in index["modules"]}
        self.assertEqual({path.relative_to(tree).as_posix() for path in tree.rglob("*") if path.is_file()}, listed)

        stamp = build(tree, self.root / "built", log=lambda *_: None)
        expected = originals()
        whole = {name: data for name, data in expected.items() if name in stamp["files"]}
        self.assertEqual(sorted(whole), ["EGGZ/WALRET/WALRET.ODD", "EGGZ/WALRET/WALRET.ODX", "ODDZHELP.HLP", "ODDZITRX.DLL",
                                         "README.TXT", "songs/JB_TUNE4.WAV"])
        for name, data in whole.items():
            self.assertEqual((self.root / "built/installed" / name).read_bytes(), data, name)
        self.assertEqual(stamp["resourcesOnly"], {"ODDBALLZ.WAD": 6, "ODDBALLZ.EXE": 1})
        self.assertEqual({path.relative_to(self.root / "built/installed").as_posix()
                          for path in (self.root / "built/installed").rglob("*") if path.is_file()}, set(whole))

        report = verify(tree)
        self.assertEqual(report["problems"], [])
        self.assertEqual({key: report["compared"][key] for key in ("modules", "files", "programs")}, {"modules": 5, "files": 3, "programs": 2})
        report = verify(tree, disk)
        self.assertEqual(report["problems"], [])
        self.assertEqual((report["compared"]["disk"], report["compared"]["notImported"]), (8, 7))

    def test_extracting_again_changes_nothing_and_removes_what_is_gone(self):
        disk, tree, _ = self.make()
        before = {path.relative_to(tree).as_posix(): (path.read_bytes(), path.stat().st_mtime_ns) for path in tree.rglob("*") if path.is_file()}
        (tree / "notes of another tool.txt").write_bytes(b"kept")
        extract(disk, tree, log=lambda *_: None)
        after = {path.relative_to(tree).as_posix(): (path.read_bytes(), path.stat().st_mtime_ns) for path in tree.rglob("*") if path.is_file()}
        self.assertEqual(after.pop("notes of another tool.txt")[0], b"kept")
        self.assertEqual(after, before)
        shutil.rmtree(disk)
        smaller = {name: members for name, members in FILES.items() if name != "ODDBALLZ.Z"}
        write_disk(disk, smaller)
        extract(disk, tree, log=lambda *_: None)
        self.assertFalse((tree / "songs").exists())
        self.assertFalse((tree / "eggs/WALRET/odx").exists())
        self.assertTrue((tree / "eggs/WALRET/odd/module.json").is_file())
        self.assertEqual(verify(tree, disk)["problems"], [])

    def test_verify_notices_damage_in_the_tree_and_another_disk(self):
        disk, tree, _ = self.make()
        sound = tree / "eggs/WALRET/odd/sounds/WA_HAPPY.wav"
        kept = sound.read_bytes()
        sound.write_bytes(kept[:-1] + b"\x00")
        self.assertTrue(any("eggs/WALRET/odd" in problem for problem in verify(tree)["problems"]))
        with self.assertRaises(ValueError):
            build(tree, self.root / "built", log=lambda *_: None)
        sound.write_bytes(kept)
        part = tree / "eggs/WALRET/odd/ne/segment-1.bin"
        kept = part.read_bytes()
        part.write_bytes(kept[::-1])
        self.assertTrue(verify(tree)["problems"])
        part.write_bytes(kept)
        text = tree / "program/strings.json"
        kept = text.read_bytes()
        text.write_bytes(kept.replace(b"Load Error", b"Load error"))
        self.assertTrue(verify(tree)["problems"])
        text.write_bytes(kept)
        self.assertEqual(verify(tree)["problems"], [])
        # Another disk: a changed program (its code is not in the tree, its hash is) and a changed skipped file.
        shutil.rmtree(disk)
        changed = {name: [(folder, member, data[:-1] + b"\x01" if member in ("ODDBALLZ.WAD", "SOSLIBOD.DLL") else data)
                          for folder, member, data in members] for name, members in FILES.items()}
        write_disk(disk, changed)
        problems = verify(tree, disk)["problems"]
        self.assertTrue(any("ODDBALLZ.WAD" in problem for problem in problems))
        self.assertTrue(any("SOSLIBOD.DLL" in problem for problem in problems))
        shutil.rmtree(disk)
        write_disk(disk, FILES, {name: data for name, data in LOOSE.items() if name != "README.TXT"})
        self.assertTrue(any("README.TXT" in problem for problem in verify(tree, disk)["problems"]))

    @unittest.skipUnless(shutil.which("node"), "Node.js encodes and decodes the pictures")
    def test_re_release_backgrounds_are_separate_from_the_disk_and_survive_an_incomplete_import(self):
        disk, tree, _ = self.make()
        folder = self.root / "extras"
        folder.mkdir()
        for i, stem in enumerate(RERELEASE_PLAYPENS):
            (folder / f"{stem}.BMP").write_bytes(bitmap(4, 1, bytes([i // 4, i % 4, 0, 1])))
        index = extract(disk, tree, log=lambda *_: None, playpens_dir=folder)
        rows = [row for row in index["files"] if "rerelease" in row["source"]]
        self.assertEqual([row["tree"] for row in rows], [f"playpens/{stem}.jxl" for stem in RERELEASE_PLAYPENS])
        self.assertEqual(verify(tree, disk)["problems"], [])
        before = (tree / "index.json").read_bytes()
        with self.assertRaisesRegex(ExtractError, "--playpens-dir"):
            extract(disk, tree, log=lambda *_: None)
        (folder / "DOTS.BMP").unlink()
        with self.assertRaisesRegex(ExtractError, "DOTS.BMP"):
            extract(disk, tree, log=lambda *_: None, playpens_dir=folder)
        self.assertEqual((tree / "index.json").read_bytes(), before)

    def test_a_file_without_a_place_stops_the_import(self):
        write_disk(self.root / "disk", FILES, LOOSE | {"SURPRISE.BIN": b"?"})
        with self.assertRaises(TreeError):
            extract(self.root / "disk", self.root / "tree", log=lambda *_: None)
        self.assertFalse((self.root / "tree").exists())
        for archive_name, path in (("ODDBALLZ.Z", "EGGZ/A/B/C.ODD"), ("ODDBALLZ.Z", "art/playpenz/X.WAV"), (None, "ODDBALLZ.WAD"),
                                   ("ODDBALLZ.Z", "ODDZITRO.DLL"), ("ODDBALLZ.Z", "NEW.DLL")):
            with self.assertRaises(TreeError):
                place(archive_name, path)
        self.assertEqual(place("ODDBALLZ.Z", "EGGZ/ZOTT/ZOTT.ODX"), ("module", "eggs/ZOTT/odx", "module"))
        self.assertEqual(place("ODDBALLZ.Z", "art/playpenz/AGAR.BMP"), ("file", "playpens/AGAR.BMP"))
        self.assertEqual(place(None, "ODDZITRO.DLL"), ("module", "startup/starter", "module"))

    def test_downloadable_eggs_are_imported_rebuilt_and_verified(self):
        disk, tree, esp = self.root / "disk", self.root / "tree", self.root / "esp"
        write_disk(disk)
        write_downloads(esp)
        before = {path.name: path.read_bytes() for path in esp.iterdir()}
        index = extract(disk, tree, log=lambda *_: None, esp_dir=esp)
        self.assertEqual({path.name: path.read_bytes() for path in esp.iterdir()}, before)  # the folder is only read
        self.assertEqual([(row["name"], row["rebuild"], row["files"], row["info"]["title"]) for row in index["downloads"]],
                         [("Testegg.esp", "contents", 3, "Testegg, made for a test")])
        self.assertEqual(index["downloads"][0]["sha256"], sha256(before["Testegg.esp"]).hexdigest())
        # The catalogue: the disk's egg and the download, in shelf order, each with where it came from.
        self.assertEqual([(row["code"], row["name"], row["tray"], row["slot"], row["origin"], row.get("cabinet"), row["egg"]) for row in index["creatures"]],
                         [("WA", "Walret", 1, 7, "retail", None, "eggs/WALRET"), ("TE", "Testegg", 2, 3, "download", "Testegg.esp", "eggs/TESTEGG")])
        rows = {row["tree"]: (row["install"], row["source"]) for row in index["modules"] + index["files"] if row["tree"].startswith("eggs/TESTEGG")}
        self.assertEqual(rows, {"eggs/TESTEGG/odd": ("EGGZ/TESTEGG/TESTEGG.ODD", {"cabinet": "Testegg.esp", "path": "TESTEGG.ODD"}),
                                "eggs/TESTEGG/odx": ("EGGZ/TESTEGG/TESTEGG.ODx", {"cabinet": "Testegg.esp", "path": "TESTEGG.ODx"}),
                                "eggs/TESTEGG/espinfo.inf": ("EGGZ/TESTEGG/espinfo.inf", {"cabinet": "Testegg.esp", "path": "espinfo.inf"})})
        self.assertEqual((tree / "eggs/TESTEGG/espinfo.inf").read_bytes(), DOWNLOAD_INFO)
        self.assertEqual((tree / "eggs/TESTEGG/odd/sounds/TE_HI.wav").read_bytes(), wave(b"\x80\x70" * 200))
        self.assertIn("| TE | Testegg | 2 | 3 | as a download, `Testegg.esp` | `eggs/TESTEGG/` |", (tree / "index.md").read_text(encoding="utf-8"))
        # The cabinet's files come back byte for byte (the cabinet itself is not rebuilt), and verify checks them against it.
        build(tree, self.root / "built", log=lambda *_: None)
        for name, data in (("TESTEGG.ODD", DOWNLOAD_EGG), ("TESTEGG.ODx", DOWNLOAD_EXTRA), ("espinfo.inf", DOWNLOAD_INFO)):
            self.assertEqual((self.root / "built/installed/EGGZ/TESTEGG" / name).read_bytes(), data)
        report = verify(tree, disk, esp)
        self.assertEqual(report["problems"], [])
        self.assertEqual({key: report["compared"][key] for key in ("disk", "notImported", "cabinets", "downloaded")},
                         {"disk": 8, "notImported": 7, "cabinets": 1, "downloaded": 3})
        self.assertEqual(verify(tree, disk)["problems"], [])  # the disk alone: the downloads are not its files
        # A second import rewrites nothing.
        files = {path.relative_to(tree).as_posix(): (path.read_bytes(), path.stat().st_mtime_ns) for path in tree.rglob("*") if path.is_file()}
        extract(disk, tree, log=lambda *_: None, esp_dir=esp)
        self.assertEqual({path.relative_to(tree).as_posix(): (path.read_bytes(), path.stat().st_mtime_ns) for path in tree.rglob("*") if path.is_file()}, files)
        # Without the cabinets the import would drop their eggs: it is refused and the tree stays as it is.
        with self.assertRaisesRegex(ExtractError, r"Testegg\.esp: name their folder with --esp-dir"):
            extract(disk, tree, log=lambda *_: None)
        self.assertEqual({path.relative_to(tree).as_posix(): (path.read_bytes(), path.stat().st_mtime_ns) for path in tree.rglob("*") if path.is_file()}, files)
        # Another cabinet is noticed: its own hash and the file that differs.
        shutil.rmtree(esp)
        write_downloads(esp, {"Testegg.esp": [[("TESTEGG.ODx", DOWNLOAD_EXTRA), ("TESTEGG.ODD", DOWNLOAD_EGG[:-1] + b"\x01")], [("espinfo.inf", DOWNLOAD_INFO)]]})
        problems = verify(tree, None, esp)["problems"]
        self.assertIn("downloads: the folder's cabinets are not the ones the index records", problems)
        self.assertIn("downloads: TESTEGG.ODD of Testegg.esp is not the file the index records", problems)
        shutil.rmtree(esp)
        write_downloads(esp, {"Other.esp": ESP["Testegg.esp"]})
        self.assertIn("downloads: TESTEGG.ODD of Testegg.esp is in the tree and not in the folder", verify(tree, None, esp)["problems"])

    def test_a_cabinet_that_is_not_one_egg_stops_the_import(self):
        write_disk(self.root / "disk")
        for name, folders in (("Four.esp", ESP["Testegg.esp"] + [[("README.TXT", b"more")]]),
                              ("Mixed.esp", [[("ONE.ODD", DOWNLOAD_EGG), ("TWO.ODX", DOWNLOAD_EXTRA)], [("espinfo.inf", DOWNLOAD_INFO)]])):
            with self.subTest(cabinet=name):
                esp = self.root / name
                write_downloads(esp, {name: folders})
                with self.assertRaises(TreeError):
                    extract(self.root / "disk", self.root / "tree", log=lambda *_: None, esp_dir=esp)
                self.assertFalse((self.root / "tree").exists())
        (self.root / "notes").mkdir()
        (self.root / "notes/readme.txt").write_bytes(b"not an egg")
        with self.assertRaisesRegex(ValueError, "readme.txt is not a downloadable egg"):
            extract(self.root / "disk", self.root / "tree", log=lambda *_: None, esp_dir=self.root / "notes")
        self.assertFalse((self.root / "tree").exists())
        self.assertEqual(place_download(["X.odx", "espinfo.INF", "x.ODD"]),
                         {"x.ODD": ("module", "eggs/X/odd", "module", "EGGZ/X/x.ODD"), "X.odx": ("module", "eggs/X/odx", "module", "EGGZ/X/X.odx"),
                          "espinfo.INF": ("file", "eggs/X/espinfo.inf", "EGGZ/X/espinfo.INF")})
        for paths in (["A.ODD", "A.ODX"], ["A.ODD", "A.ODX", "info.inf"], ["A.ODD", "A.ODD", "espinfo.inf"], ["D/A.ODD", "D/A.ODX", "espinfo.inf"]):
            with self.subTest(paths=paths), self.assertRaises(TreeError):
                place_download(paths)

    @unittest.skipUnless(shutil.which("node"), "Node.js decodes and (for this test) encodes the pictures")
    def test_bitmaps_are_stored_as_pictures_and_come_back_exactly(self):
        polka = bitmap(5, 3, bytes([0, 1, 2, 3, 1, 9, 9, 9] * 3), size_off=-40, tail=bytes(30) + b"\x07")
        plain = bitmap(4, 2, bytes([3, 3, 0, 1, 2, 2, 1, 0]))
        dib = bitmap(3, 2, bytes([1, 2, 3, 0] * 2))[14:]
        flh = struct.pack("<IHHHH", 101, 2, 6, 3, 0) + b"".join(
            struct.pack("<4h28xI", 0, 0, width, rows, offset) for width, rows, offset in ((6, 3, 0), (2, 2, 24)))
        flm = bytes(range(1, 25)) + bytes([253, 253, 5, 5, 6, 6, 253, 253])
        base = ne_module(named([("BMP", "PLUSH", plain), ("FLH", "SHLF", flh), ("FLM", "SHLF", flm)]))
        program = ne_module([(2, 21, dib), *named([("PALT", 10256, PALETTE)])])
        files = {"ODDLINGZ": [("", "ODDBALLZ.WAD", program), ("", "ODDZREZ.DLL", base)],
                 "ODDBALLZ.Z": [("art\\textures", "POLKA1.BMP", polka), ("art\\playpenz", "PLAIN.BMP", plain)]}
        disk, tree, index = self.make(files, {"README.TXT": b"Oddballz\r\n"})
        self.assertEqual(sorted(path.relative_to(tree).as_posix() for path in tree.rglob("*.jxl")),
                         ["common/base/bitmaps/PLUSH.jxl", "common/base/filmstrips/SHLF.jxl", "playpens/PLAIN.jxl",
                          "program/bitmaps/21.jxl", "textures/POLKA1.jxl"])
        self.assertEqual([path for path in tree.rglob("*") if path.suffix.lower() == ".bmp"], [])  # no bitmap is kept
        rows = {row["tree"]: row for row in index["files"]}
        self.assertIn("bitmap header", rows["textures/POLKA1.jxl"]["quirk"])
        self.assertEqual((rows["textures/POLKA1.jxl"]["size"], rows["textures/POLKA1.jxl"]["picture"]["size"]), (len(polka), len(polka)))
        from tools.oddballz.assets.kinds import filmstrips as filmstrip_kind
        self.assertEqual(filmstrip_kind.encode_flh(json.loads((tree / "common/base/filmstrips/SHLF.json").read_text(encoding="utf-8"))), flh)
        report = verify(tree, disk)
        self.assertEqual(report["problems"], [])
        self.assertEqual(report["compared"]["pictures"], 5)
        build(tree, self.root / "built", log=lambda *_: None)
        self.assertEqual((self.root / "built/installed/art/textures/POLKA1.BMP").read_bytes(), polka)
        self.assertEqual((self.root / "built/installed/ODDZREZ.DLL").read_bytes(), base)
        picture = tree / "playpens/PLAIN.jxl"
        picture.write_bytes(picture.read_bytes()[:-3])
        self.assertTrue(verify(tree)["problems"])


if __name__ == "__main__":
    unittest.main()
