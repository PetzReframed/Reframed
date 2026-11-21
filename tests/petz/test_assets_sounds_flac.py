"""tools/petz/assets/sounds_flac.py: the tree's PCM sounds as FLAC files with a recipe in the records.

Asset-free: every sound is made here. The streams are made by the project's own encoder, asked for as only a test may
(PETZ_FLAC_ENCODER=own), and unpacked by the project's decoder through Node (tools/petz/sound_flac.mjs), as the build
does; without Node those tests are skipped. With PETZ_FLAC_TOOLS (the folder of the reference flac program, a
development tool that CI does not have) the reference encoder's path is checked too. The last class decodes the
committed tree's .flac files and is skipped in a checkout without the tree.
"""

import json
import math
import os
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from tools.petz.assets import sounds_flac
from tools.petz.assets.kinds import Entry, kinds, sounds as sounds_kind
from tools.petz.assets.tree import GAME_ROOT, TOP

NODE = shutil.which("node")
TOOLS = os.environ.get(sounds_flac.TOOLS)
EMPTY_INDEX = {"format": "petz-game-index-v1", "modules": [], "files": [], "assets": [], "packets": {},
               "sourceManifest": {}, "fonts": {"files": [], "packets": []}}
QUIET = {"log": lambda *_: None}


def wav(pcm: bytes, rate=22050, channels=1, bits=16) -> bytes:
    """A plain .wav file: the 44-byte header and the samples (a pad byte after an odd length)."""
    align = channels * bits // 8
    fmt = struct.pack("<HHIIHH", 1, channels, rate, rate * align, align, bits)
    pad = b"\0" * (len(pcm) & 1)
    return (b"RIFF" + struct.pack("<I", 36 + len(pcm) + len(pad)) + b"WAVEfmt " + struct.pack("<I", 16) + fmt
            + b"data" + struct.pack("<I", len(pcm)) + pcm + pad)


def tone(samples=6000, pitch=440, level=9000) -> bytes:
    """A 16-bit mono tone: FLAC makes it much smaller."""
    return wav(b"".join(struct.pack("<h", int(level * math.sin(2 * math.pi * pitch * i / 22050))) for i in range(samples)))


def noise(samples=64) -> bytes:
    """A few 8-bit samples of noise: its FLAC stream is larger than the file."""
    seed, out = 20261121, bytearray()
    for _ in range(samples):
        seed = (seed * 1103515245 + 12345) & 0xFFFFFFFF
        out.append(seed >> 16 & 255)
    return wav(bytes(out), bits=8)


def shipped_tone(samples=4001) -> bytes:
    """An 8-bit sound as the game's packer left some PCM resources: the RIFF size is the file's length and the odd data
    chunk has no pad byte (the kind corrects both in the .wav and keeps the shipped values in its note). A rising tone
    with a little noise: nothing repeats, so FLAC makes it smaller than brotli does."""
    seed, phase, out = 5, 0.0, bytearray()
    for i in range(samples):
        seed = (seed * 1103515245 + 12345) & 0xFFFFFFFF
        phase += 0.02 + i * 0.00002
        out.append(128 + int(90 * math.sin(phase)) + (seed >> 16) % 3 - 1)
    pcm = bytes(out)
    fmt = struct.pack("<HHIIHH", 1, 1, 22050, 22050, 1, 8)
    body = b"WAVEfmt " + struct.pack("<I", 16) + fmt + b"data" + struct.pack("<I", len(pcm)) + pcm
    return b"RIFF" + struct.pack("<I", len(body) + 8) + body


def adpcm() -> bytes:
    from tests.petz.test_assets_sounds import nibble_packed
    return nibble_packed()


def with_padding_block(flac: bytes) -> bytes:
    """The same FLAC stream with a PADDING block after its stream information: other bytes, the same samples."""
    last = flac[4] & 0x80
    return flac[:4] + bytes((flac[4] & 0x7F,)) + flac[5:42] + bytes((last | 1, 0, 0, 4)) + bytes(4) + flac[42:]


def entries_of(*resources) -> list:
    made = [Entry("WAV", name, 1033, 0, data, install="Resource/Toyz/Test.toy", size=len(data), sha256=sounds_flac.digest(data))
            for name, data in resources]
    for entry in made:
        entry.module_entries = made
    return made


class HeaderTests(unittest.TestCase):
    def test_which_files_the_packer_takes(self):
        self.assertTrue(sounds_flac.packs(tone(10)))
        self.assertTrue(sounds_flac.packs(noise()))
        self.assertTrue(sounds_flac.packs(wav(bytes(8), channels=2)))
        self.assertTrue(sounds_flac.packs(shipped_tone()))
        self.assertFalse(sounds_flac.packs(adpcm()))
        self.assertFalse(sounds_flac.packs(b"RIFF not a wave"))
        self.assertFalse(sounds_flac.packs(wav(b"")))  # no sample
        self.assertFalse(sounds_flac.packs(wav(bytes(6), channels=3, bits=8)))
        self.assertFalse(sounds_flac.packs(wav(bytes(6), bits=24)))

    def test_records_leave_the_format_out(self):
        recipe = {"format": sounds_flac.FORMAT, "tail": "00", "head": "52", "size": 3, "sha256": "ab"}
        record = sounds_flac.compact(recipe)
        self.assertEqual(list(record), ["sha256", "size", "head", "tail"])
        self.assertEqual(sounds_flac.expand(record), recipe)
        self.assertEqual(sounds_flac.stored_name("sounds/door/BUMP.wav"), "sounds/door/BUMP.flac")

    def test_without_the_flac_program_nothing_is_stored(self):
        with patch.dict(os.environ):
            os.environ.pop(sounds_flac.TOOLS, None)
            os.environ.pop(sounds_flac.OWN, None)
            sounds_flac._PACKED.clear()
            with self.assertRaisesRegex(sounds_flac.SoundError, "--flac-tools"):
                sounds_flac.pack([tone(100)])
            self.assertEqual(sounds_flac.pack([]), [])  # nothing to store asks for nothing
            with tempfile.TemporaryDirectory() as temp:
                os.environ[sounds_flac.TOOLS] = temp
                with self.assertRaisesRegex(sounds_flac.SoundError, "does not hold the flac program"):
                    sounds_flac.encoder()


@unittest.skipUnless(NODE, "Node.js runs the project's FLAC decoder (tools/petz/sound_flac.mjs)")
class TreeFormTests(unittest.TestCase):
    def setUp(self):
        environment = patch.dict(os.environ)
        environment.start()
        self.addCleanup(environment.stop)
        os.environ.pop(sounds_flac.TOOLS, None)
        os.environ[sounds_flac.OWN] = "own"  # the project's own encoder, asked for (a test only)
        for reset in (sounds_flac._PACKED.clear, sounds_flac.forget):
            reset()
            self.addCleanup(reset)
        self.addCleanup(setattr, sounds_kind, "_table", None)

    def tree(self) -> Path:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name).resolve() / "assets"
        (root / "program").mkdir(parents=True)
        (root / "program" / "module.json").write_text('{"tables": []}', encoding="utf-8")
        (root / "index.json").write_text(json.dumps(EMPTY_INDEX), encoding="utf-8")
        return root

    def index(self, root: Path) -> dict:
        return json.loads((root / "index.json").read_text(encoding="utf-8"))

    def test_a_stream_and_its_recipe_rebuild_the_file_and_nothing_else_does(self):
        files = [tone(), shipped_tone(), wav(bytes(range(200)) * 3, channels=2, bits=8), tone()]
        packed = sounds_flac.pack(files)
        self.assertIs(packed[0], packed[3])  # equal files are one stream
        for (recipe, flac), data in zip(packed, files):
            self.assertEqual((recipe["format"], recipe["size"], recipe["sha256"]), (sounds_flac.FORMAT, len(data), sounds_flac.digest(data)))
            self.assertEqual(flac[:4], b"fLaC")
        self.assertEqual(sounds_flac.unpack([(flac, recipe) for recipe, flac in packed]), files)
        self.assertIsInstance(sounds_flac.pack([adpcm()])[0], sounds_flac.SoundError)
        (recipe, flac), (other_recipe, other) = packed[0], packed[1]
        for damaged in ((flac[:-20], recipe), (other, recipe), (flac, {**recipe, "sha256": "0" * 64}),
                        (flac, {**recipe, "head": recipe["head"][:-8]}), (flac, {**recipe, "extra": 1}),
                        (flac[:60] + bytes((flac[60] ^ 1,)) + flac[61:], recipe)):
            with self.assertRaises(sounds_flac.SoundError):
                sounds_flac.unpack([damaged])
        lenient = sounds_flac.unpack([(flac, recipe), (flac[:-20], recipe)], strict=False)
        self.assertEqual(lenient[0], files[0])
        self.assertIsInstance(lenient[1], sounds_flac.SoundError)

    def test_the_sounds_kind_is_stored_as_flac_and_read_back_with_the_shipped_header_values(self):
        data = {"TONE": tone(), "SHIPPED": shipped_tone(), "ADPCM": adpcm(), "NOISE": noise()}
        entries = entries_of(*data.items())
        files = sounds_kind.to_files(entries)
        kept = {name: files[f"sounds/{name}.wav"] for name in ("ADPCM", "NOISE")}
        corrected = files["sounds/SHIPPED.wav"]
        held = sounds_flac.rename(files, entries)
        self.assertEqual(sorted(held), ["sounds/SHIPPED.flac", "sounds/TONE.flac"])
        self.assertEqual(sorted(files), ["sounds.json", "sounds/ADPCM.wav", "sounds/NOISE.wav", "sounds/SHIPPED.flac", "sounds/TONE.flac"])
        self.assertEqual([entry.file for entry in entries], ["sounds/TONE.flac", "sounds/SHIPPED.flac", "sounds/ADPCM.wav", "sounds/NOISE.wav"])
        self.assertEqual({name: row["file"] for name, row in json.loads(files["sounds.json"]).items()},
                         {entry.name: entry.file for entry in entries})
        self.assertEqual(entries[1].note["shipped"], {"riffSize": len(data["SHIPPED"]), "padAdded": True})
        records = sounds_flac.store(files, held)
        self.assertEqual(sorted(records), sorted(held))
        self.assertEqual(records["sounds/SHIPPED.flac"]["sha256"], entries[1].note["wavSha256"])  # the corrected .wav's
        self.assertEqual(records["sounds/SHIPPED.flac"]["size"], len(data["SHIPPED"]) + 1)
        self.assertTrue(all(files[path][:4] == b"fLaC" and len(files[path]) < len(data[Path(path).stem]) for path in held))
        self.assertEqual({name: files[f"sounds/{name}.wav"] for name in kept}, kept)  # ADPCM and the unimproved sound: untouched
        rows = [{"file": entry.file, "note": entry.note} | ({"sound": records[entry.file]} if entry.file in records else {})
                for entry in entries]
        blank = [Entry(e.type, e.name, e.language, 0, None, e.file, json.loads(json.dumps(e.note))) for e in entries]
        back = sounds_kind.from_files(sounds_flac.waves(Path("."), "toys/Test", rows, dict(files)), blank)
        self.assertEqual([back[entry] for entry in blank], [entry.data for entry in entries])  # the shipped bytes, exactly
        damaged = dict(files) | {"sounds/TONE.flac": files["sounds/TONE.flac"][:-9]}
        with self.assertRaisesRegex(sounds_flac.SoundError, "toys/Test: a sound does not rebuild"):
            sounds_flac.waves(Path("."), "toys/Test", rows, damaged)
        lenient = sounds_flac.waves(Path("."), "toys/Test", rows, damaged, strict=False)
        self.assertIsInstance(lenient["sounds/TONE.flac"], sounds_flac.SoundError)
        self.assertEqual(lenient["sounds/SHIPPED.flac"], corrected)
        wrong = [dict(row) for row in rows]
        wrong[0]["sound"] = {**rows[0]["sound"], "size": rows[0]["sound"]["size"] + 2}
        with self.assertRaises(sounds_flac.SoundError):
            sounds_flac.waves(Path("."), "toys/Test", wrong, dict(files))
        # In accept a place keeps its form: a .flac stays a .flac whatever the size, a .wav a .wav.
        again = entries_of(("TONE", noise()), ("NOISE", tone()))
        files = sounds_kind.to_files(again)
        self.assertEqual(sounds_flac.rename(files, again, {"sounds/TONE.flac"}), {"sounds/TONE.flac"})
        self.assertEqual([entry.file for entry in again], ["sounds/TONE.flac", "sounds/NOISE.wav"])

    def module_tree(self, data: dict) -> tuple[Path, dict]:
        """A tree with one module folder, toys/Test, holding only its sounds as the kind writes them (.wav files)."""
        from tools.petz.assets.extract import asset_row, entry_row, module_json
        from tools.petz.assets.index import write_index
        root, entries = self.tree(), entries_of(*data.items())
        files = sounds_kind.to_files(entries)
        for path, payload in files.items():
            (root / "toys/Test" / path).parent.mkdir(parents=True, exist_ok=True)
            (root / "toys/Test" / path).write_bytes(payload)
        doc = {"format": "petz-module-v1", "install": "Resource/Toyz/Test.toy", "origin": "port addition", "size": 1,
               "sha256": "00", "pe": None, "entries": [entry_row(entry, sounds_kind) for entry in entries]}
        (root / "toys/Test/module.json").write_bytes(module_json(doc))
        held = {}
        for entry in entries:
            held.setdefault(entry.file, []).append(entry)
        index = EMPTY_INDEX | {"modules": [{"tree": "toys/Test", "install": doc["install"], "target": "source/Resource/Toyz/Test.toy",
                                            "origin": "port addition", "size": 1, "sha256": "00"}],
                               "assets": [asset_row("toys/Test", path, "sounds", files[path], held.get(path, []))
                                          for path in sorted(files, key=str.lower)]}
        for name, payload in write_index(index, kinds()).items():
            (root / name).write_bytes(payload)
        return root, data

    def payloads(self, root: Path) -> dict:
        from tools.petz.assets.build import module_payloads
        doc = json.loads((root / "toys/Test/module.json").read_text(encoding="utf-8"))
        entries, made = module_payloads(root, "toys/Test", doc, kinds())
        return {entry.name: made[entry] for entry in entries}

    def test_convert_stores_a_modules_pcm_sounds_and_the_build_still_makes_the_shipped_bytes(self):
        root, data = self.module_tree({"TONE": tone(), "SHIPPED": shipped_tone(), "ADPCM": adpcm(), "NOISE": noise(), "TWIN": tone()})
        self.assertEqual(self.payloads(root), data)
        before = {path.relative_to(root).as_posix(): path.read_bytes() for path in root.rglob("*") if path.is_file()}
        totals = sounds_flac.convert(root, dry_run=True, **QUIET)
        self.assertEqual((totals["wavFiles"], totals["pcm"], totals["different"], totals["converted"], len(totals["notSmaller"]), totals["failed"]),
                         (5, 4, 3, 3, 1, []))
        self.assertRegex(totals["notSmaller"][0], "toys/Test/sounds/NOISE.wav")
        self.assertEqual({path.relative_to(root).as_posix(): path.read_bytes() for path in root.rglob("*") if path.is_file()}, before,
                         "a dry run writes nothing")
        self.assertEqual(sounds_flac.convert(root, **QUIET)["converted"], 3)
        self.assertEqual(sorted(path.name for path in (root / "toys/Test/sounds").iterdir()),
                         ["ADPCM.wav", "NOISE.wav", "SHIPPED.flac", "TONE.flac", "TWIN.flac"])
        self.assertEqual((root / "toys/Test/sounds/ADPCM.wav").read_bytes(), before["toys/Test/sounds/ADPCM.wav"])
        doc = json.loads((root / "toys/Test/module.json").read_text(encoding="utf-8"))
        rows = {row["name"]: row for row in doc["entries"]}
        self.assertEqual({name: (row["file"], "sound" in row) for name, row in rows.items()},
                         {"TONE": ("sounds/TONE.flac", True), "SHIPPED": ("sounds/SHIPPED.flac", True), "TWIN": ("sounds/TWIN.flac", True),
                          "ADPCM": ("sounds/ADPCM.wav", False), "NOISE": ("sounds/NOISE.wav", False)})
        self.assertEqual((rows["SHIPPED"]["size"], rows["SHIPPED"]["sha256"]), (len(data["SHIPPED"]), sounds_flac.digest(data["SHIPPED"])))
        self.assertEqual(rows["SHIPPED"]["sound"]["sha256"], rows["SHIPPED"]["note"]["wavSha256"])
        index = self.index(root)
        self.assertEqual(index["sounds"], {"format": sounds_flac.FORMAT})
        assets = {row["path"]: row for row in index["assets"]}
        stored = (root / "toys/Test/sounds/TONE.flac").read_bytes()
        self.assertEqual((assets["toys/Test/sounds/TONE.flac"]["size"], assets["toys/Test/sounds/TONE.flac"]["sha256"]),
                         (len(stored), sounds_flac.digest(stored)))
        self.assertEqual(assets["toys/Test/sounds/TWIN.flac"]["sameAs"], "toys/Test/sounds/TONE.flac")
        self.assertNotIn("toys/Test/sounds/TONE.wav", assets)
        listing = (root / "toys/Test/sounds.json").read_bytes()
        self.assertEqual({name: row["file"] for name, row in json.loads(listing).items()}, {name: row["file"] for name, row in rows.items()})
        self.assertEqual(assets["toys/Test/sounds.json"]["sha256"], sounds_flac.digest(listing))
        sounds_flac.forget()
        self.assertEqual(self.payloads(root), data, "the recipe rebuilds the corrected .wav and the kind writes the shipped values back")
        problems = []
        self.assertEqual((sounds_flac.check(root, problems), problems), (3, []))
        self.assertEqual(sounds_flac.streams(root), {sounds_flac.digest(data["TONE"]): root / "toys/Test/sounds/TONE.flac",
                                                    sounds_flac.digest(data["SHIPPED"]): root / "toys/Test/sounds/SHIPPED.flac"})
        # A second run changes nothing; a .wav an interrupted run left beside its .flac is removed, another one stays.
        after = {path.relative_to(root).as_posix(): path.read_bytes() for path in root.rglob("*") if path.is_file()}
        self.assertEqual(sounds_flac.convert(root, **QUIET)["converted"], 0)
        self.assertEqual({path.relative_to(root).as_posix(): path.read_bytes() for path in root.rglob("*") if path.is_file()}, after)
        (root / "toys/Test/sounds/TONE.wav").write_bytes(data["TONE"])
        (root / "toys/Test/sounds/TWIN.wav").write_bytes(tone(pitch=300))
        sounds_flac.convert(root, **QUIET)
        self.assertFalse((root / "toys/Test/sounds/TONE.wav").exists())
        self.assertTrue((root / "toys/Test/sounds/TWIN.wav").exists())
        # A damaged stream stops the build's read and is named by verify.
        (root / "toys/Test/sounds/TWIN.wav").unlink()
        (root / "toys/Test/sounds/SHIPPED.flac").write_bytes(stored)
        sounds_flac.forget()
        with self.assertRaisesRegex(sounds_flac.SoundError, "toys/Test: a sound does not rebuild"):
            self.payloads(root)
        self.assertEqual(sounds_flac.check(root, problems), 3)
        self.assertRegex(problems[0], "toys/Test/sounds/SHIPPED.flac does not rebuild")

    def plain_tree(self) -> tuple[Path, dict]:
        from tools.petz.assets.add import add
        root = self.tree()
        data = {"Tune": tone(), "Noise": noise(), "Adpcm": adpcm()}
        add([(f"Resource/Songz/{name}.wav", payload, "port addition", None) for name, payload in data.items()], root, **QUIET)
        return root, data

    def test_plain_sounds_are_added_read_verified_and_converted_to_the_same_records(self):
        from tools.petz.assets.add import add
        from tools.petz.assets.source import Source
        root, data = self.plain_tree()
        index = self.index(root)
        rows = {row["tree"]: row for row in index["files"]}
        self.assertEqual(sorted(rows), ["songs/Adpcm.wav", "songs/Noise.wav", "songs/Tune.flac"])
        row = rows["songs/Tune.flac"]
        self.assertEqual((row["size"], row["sha256"], row["target"]),
                         (len(data["Tune"]), sounds_flac.digest(data["Tune"]), "source/Resource/Songz/Tune.wav"))
        self.assertEqual(index["sounds"], {"format": sounds_flac.FORMAT})
        self.assertFalse((root / "songs/Tune.wav").exists())
        self.assertEqual((root / "songs/Adpcm.wav").read_bytes(), data["Adpcm"])
        sounds_flac.forget()
        self.assertEqual(sounds_flac.plain(root, row), data["Tune"])
        self.assertEqual(sounds_flac.plain(root, rows["songs/Noise.wav"]), data["Noise"])
        source = Source(root)
        source.warm([f"Resource/Songz/{name}.wav" for name in data])
        self.assertEqual({name: source.read(f"Resource/Songz/{name}.wav") for name in data}, data)  # the game's names do not change
        problems = []
        self.assertEqual((sounds_flac.check(root, problems), problems), (1, []))
        # The same files stored as .wav (a tree from before the conversion) convert to exactly these records.
        old = self.tree()
        with patch.object(sounds_flac, "packs", return_value=False):
            add([(f"Resource/Songz/{name}.wav", payload, "port addition", None) for name, payload in data.items()], old, **QUIET)
        self.assertTrue((old / "songs/Tune.wav").is_file())
        self.assertNotIn("sounds", self.index(old))
        self.assertEqual(sounds_flac.convert(old, **QUIET)["converted"], 1)
        for name in ("index.json", "index.md", "songs/Tune.flac"):
            self.assertEqual((old / name).read_bytes(), (root / name).read_bytes(), name)
        self.assertFalse((old / "songs/Tune.wav").exists())
        # A damaged stream and a damaged recipe are refused.
        (root / "songs/Tune.flac").write_bytes((root / "songs/Tune.flac").read_bytes()[:-30])
        sounds_flac.forget()
        with self.assertRaisesRegex(sounds_flac.SoundError, "songs/Tune.flac does not rebuild"):
            sounds_flac.plain(root, row)
        with self.assertRaisesRegex(sounds_flac.SoundError, "songs/Tune.flac does not rebuild"):
            sounds_flac.plain(old, {**row, "sound": {**row["sound"], "sha256": "1" * 64}})

    def test_accept_takes_a_wav_saved_beside_a_flac_and_an_edited_flac(self):
        from tools.petz.assets.edit import AcceptError, accept, edits
        root, data = self.plain_tree()
        first_index, first_stream = (root / "index.json").read_bytes(), (root / "songs/Tune.flac").read_bytes()
        row = lambda: next(r for r in self.index(root)["files"] if r["tree"] == "songs/Tune.flac")
        # An audio editor saved the sound as a WAV beside its .flac.
        second = tone(pitch=660)
        (root / "songs/Tune.wav").write_bytes(second)
        accepted = accept([root / "songs/Tune.wav"], root, force=True, **QUIET)
        self.assertEqual([item["file"] for item in accepted], ["songs/Tune.flac"])
        self.assertFalse((root / "songs/Tune.wav").exists(), "only the .flac and its recipe are kept")
        self.assertEqual((row()["size"], row()["sha256"]), (len(second), sounds_flac.digest(second)))
        self.assertEqual(row()["edited"]["originalSha256"], sounds_flac.digest(data["Tune"]))
        sounds_flac.forget()
        self.assertEqual(sounds_flac.plain(root, row()), second, "the stored stream rebuilds the dropped WAV exactly")
        self.assertEqual([edit["path"] for edit in edits(root)], ["songs/Tune.flac"])
        # An audio editor saved the .flac itself: its samples are the sound, as a plain .wav.
        third = tone(pitch=880, samples=5000)
        (root / "songs/Tune.flac").write_bytes(with_padding_block(sounds_flac.pack([third])[0][1]))
        accept([root / "songs/Tune.flac"], root, force=True, **QUIET)
        self.assertEqual((row()["size"], row()["sha256"]), (len(third), sounds_flac.digest(third)))
        self.assertEqual((root / "songs/Tune.flac").read_bytes(), sounds_flac.pack([third])[0][1], "stored again as the tree's own stream")
        # The original stream put back gives the original records.
        (root / "songs/Tune.flac").write_bytes(first_stream)
        accept([root / "songs/Tune.flac"], root, force=True, **QUIET)
        self.assertEqual((root / "index.json").read_bytes(), first_index)
        self.assertEqual(edits(root), [])
        # Refused: a stream the decoder does not read, a WAV with no sound of its name, a WAV the tree's FLAC form
        # does not take, and anything at all without the encoder.
        (root / "songs/Tune.flac").write_bytes(first_stream[:-40])
        with self.assertRaisesRegex(AcceptError, "songs/Tune.flac: the project's FLAC decoder does not read it"):
            accept([root / "songs/Tune.flac"], root, force=True, **QUIET)
        (root / "songs/Tune.flac").write_bytes(first_stream)
        (root / "songs/Other.wav").write_bytes(second)
        with self.assertRaisesRegex(AcceptError, "no sound Other.flac"):
            accept([root / "songs/Other.wav"], root, **QUIET)
        (root / "songs/Other.wav").unlink()
        (root / "songs/Tune.wav").write_bytes(adpcm())
        with self.assertRaisesRegex(AcceptError, "songs/Tune.flac: .*holds this sound as FLAC"):
            accept([root / "songs/Tune.wav"], root, force=True, **QUIET)
        os.environ.pop(sounds_flac.OWN)
        sounds_flac._PACKED.clear()  # no stream of this run to reuse
        (root / "songs/Tune.wav").write_bytes(second)
        with self.assertRaisesRegex(AcceptError, "PETZ_FLAC_TOOLS"):
            accept([root / "songs/Tune.wav"], root, force=True, **QUIET)
        self.assertTrue((root / "songs/Tune.wav").exists())
        self.assertEqual((root / "index.json").read_bytes(), first_index)

    def test_the_bundle_ships_the_trees_stream_with_the_recipe_of_the_shipped_bytes(self):
        from tools.petz.bundle_jxl import FORMATS_BRIDGE
        shipped = shipped_tone()
        files, note = sounds_kind.to_file(shipped)
        own = sounds_flac.pack([files[".wav"]])[0][1]  # the corrected .wav's stream, as the tree holds it
        stream = with_padding_block(own)  # other bytes than the bundle's own encoder would write
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            (folder / "tree.flac").write_bytes(stream)
            (folder / "other.flac").write_bytes(sounds_flac.pack([tone()])[0][1])
            (folder / "file.bin").write_bytes(b"head" + shipped + b"tail")
            answers = []
            for name in ("tree.flac", "other.flac", None):
                job = {"balls": [], "sounds": {sounds_flac.digest(shipped): str(folder / name)} if name else {},
                       "tasks": [{"file": str(folder / "file.bin"), "out": str(folder / "out.bin"), "ranges": [[4, len(shipped)]]}]}
                (folder / "job.json").write_text(json.dumps(job), encoding="utf-8")
                done = subprocess.run([NODE, str(FORMATS_BRIDGE), str(folder / "job.json")], capture_output=True, check=True)
                (row,) = json.loads(done.stdout)["results"][0]
                answers.append((row[:2], (folder / "out.bin").read_bytes()[row[2]:row[2] + row[3]]))
        for kind, package in answers:
            self.assertEqual((kind, package[:4]), ([0, 2], b"PZSF"))
            recipe = json.loads(package[12:12 + struct.unpack_from("<I", package, 8)[0]])
            self.assertEqual((recipe["size"], recipe["sha256"]), (len(shipped), sounds_flac.digest(shipped)))
        self.assertTrue(answers[0][1].endswith(stream), "the tree's stream travels, not one encoded for the bundle")
        self.assertTrue(answers[1][1].endswith(own), "a tree stream of other samples is not used")
        self.assertEqual(answers[1][1], answers[2][1])


@unittest.skipUnless(NODE and TOOLS, "Set PETZ_FLAC_TOOLS to the folder of the reference flac program")
class ReferenceEncoderTests(unittest.TestCase):
    def test_the_reference_stream_rebuilds_the_file_and_is_the_same_every_time(self):
        sounds_flac._PACKED.clear()
        self.addCleanup(sounds_flac._PACKED.clear)
        self.addCleanup(sounds_flac.forget)
        files = [tone(), shipped_tone(), wav(bytes(range(200)) * 3, channels=2, bits=8)]
        with patch.dict(os.environ):
            os.environ.pop(sounds_flac.OWN, None)
            packed = sounds_flac.pack(files)
            sounds_flac._PACKED.clear()
            self.assertEqual(sounds_flac.pack(files), packed)
            os.environ.pop(sounds_flac.TOOLS)
            os.environ[sounds_flac.OWN] = "own"
            sounds_flac._PACKED.clear()
            own = sounds_flac.pack(files)
        self.assertEqual(sounds_flac.unpack([(flac, recipe) for recipe, flac in packed]), files)
        self.assertEqual([recipe for recipe, _ in packed], [recipe for recipe, _ in own])  # the recipe is the file's, whatever the encoder


@unittest.skipUnless(NODE and (GAME_ROOT / "index.json").is_file(), "Node.js and the asset tree (resources/petz/) are needed")
class CommittedTreeTests(unittest.TestCase):
    def test_every_flac_of_the_tree_rebuilds_its_recorded_wav(self):
        self.addCleanup(sounds_flac.forget)
        index = json.loads((GAME_ROOT / "index.json").read_text(encoding="utf-8"))
        if "sounds" not in index:
            self.skipTest("the tree holds no FLAC sound yet (python -m tools.petz.assets sounds converts it)")
        problems = []
        count = sounds_flac.check(GAME_ROOT, problems)
        self.assertEqual(problems, [])
        self.assertGreater(count, 0)
        # No PCM sound that is recorded as FLAC is also left as a .wav file, and every .flac is a recorded one.
        recorded = {path for path, _, _ in sounds_flac.recorded(GAME_ROOT, index)}
        on_disk = {path.relative_to(GAME_ROOT).as_posix() for top in TOP if (GAME_ROOT / top).is_dir()
                   for path in (GAME_ROOT / top).rglob("*.flac")}
        self.assertEqual(on_disk, recorded)
        self.assertEqual([path for path in recorded if (GAME_ROOT / path).with_suffix(".wav").exists()], [])


if __name__ == "__main__":
    unittest.main()
