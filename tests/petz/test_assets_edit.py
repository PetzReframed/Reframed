"""Editing an asset: tools/petz/assets/pe.py relayout (a resource of another size), python -m tools.petz.assets accept (checks,
records, transactional, back to the original) and verify's comparison of an edited module with the original."""

import json
import math
from pathlib import Path
import struct
import tempfile
import unittest

from tools.petz.assets.add import add
from tools.petz.assets.build import module_bytes
from tools.petz.assets.edit import AcceptError, accept, edits, overlay
from tools.petz.assets.kinds import kinds
from tools.petz.assets.pe import _debug_in_overlay, join, read_pe, relayout, split
from tools.petz.assets.validate import check_bitmap, check_wave
from tools.petz.assets.verify import compare_edited_module
from tools.petz.assets.source import game_file

TOY = "Resource/Toyz/Beach Ball.toy"
EMPTY_INDEX = {"format": "petz-game-index-v1", "modules": [], "files": [], "assets": [], "packets": {},
               "sourceManifest": {}, "fonts": {"files": [], "packets": []}}


def tone(rate=11025, samples=2205) -> bytes:
    pcm = bytes(int(128 + 90 * math.sin(2 * math.pi * 440 * i / rate)) for i in range(samples))
    fmt = struct.pack("<HHIIHH", 1, 1, rate, rate, 1, 8)
    return (b"RIFF" + struct.pack("<I", 4 + 8 + len(fmt) + 8 + len(pcm)) + b"WAVE" + b"fmt " + struct.pack("<I", len(fmt))
            + fmt + b"data" + struct.pack("<I", len(pcm)) + pcm)


def bmp(width, height, bits=8, header=40, compression=0) -> bytes:
    colors = 256 if bits == 8 else 0
    stride = (width * bits + 31) // 32 * 4
    info = struct.pack("<IiiHHIIiiII", header, width, height, 1, bits, compression, stride * height, 0, 0, colors, 0)
    info += bytes(header - 40)
    offset = 14 + header + 4 * colors
    return struct.pack("<2sIHHI", b"BM", offset + stride * height, 0, 0, offset) + info + bytes(4 * colors + stride * height)


class AuthoredResourceEditTests(unittest.TestCase):
    def test_growth_in_the_last_section_keeps_resources_and_overlay_readable(self):
        from tests.petz.fixtures.resource_pe import resource_pe

        image, _ = resource_pe({(10, 1): b"first", (10, 2): b"second"})
        overlay = b"fixture trailer"
        module = read_pe(image + overlay)
        description, parts = split(module)
        first, second = module.entries
        payloads = {entry: entry.data for entry in module.entries}
        self.assertEqual(relayout(description, parts, module.entries, payloads), module.data)
        payloads[first] = b"changed!" * 700
        rebuilt = relayout(description, parts, module.entries, payloads)
        edited = read_pe(rebuilt)
        self.assertEqual([e.data for e in edited.entries], [payloads[first], second.data])
        self.assertGreater(edited.entries[0].rva, second.rva)
        self.assertEqual(edited.entries[1].rva, second.rva)
        self.assertEqual(rebuilt[edited.overlay:], overlay)
        section = edited.sections[-1]
        optional = struct.unpack_from("<I", rebuilt, 60)[0] + 24
        alignment = struct.unpack_from("<I", rebuilt, optional + 32)[0]
        image_size = struct.unpack_from("<I", rebuilt, optional + 56)[0]
        end = section.rva + section.virtual_size
        self.assertEqual(image_size, (end + alignment - 1) // alignment * alignment)


    def test_growth_relocates_the_following_debug_directory_and_overlay(self):
        from tests.petz.fixtures.resource_pe import resource_pe

        image, _ = resource_pe({(10, 1): b"first", (10, 2): b"second"})
        pe = struct.unpack_from("<I", image, 60)[0]
        optional = pe + 24
        trailer = b"authored debug data"
        file_offset, address = len(image), 0x2000
        data = bytearray(image + bytes(512) + trailer)
        struct.pack_into("<H", data, pe + 6, 2)
        struct.pack_into("<I", data, optional + 56, 0x3000)
        struct.pack_into("<I", data, optional + 8, file_offset)
        struct.pack_into("<II", data, optional + 96 + 6 * 8, address, 28)
        section = optional + struct.unpack_from("<H", image, pe + 20)[0] + 40
        struct.pack_into("<8sIIII", data, section, b".rdata", 28, address, 512, file_offset)
        struct.pack_into("<II", data, file_offset + 16, len(trailer), 0)
        struct.pack_into("<I", data, file_offset + 24, file_offset + 512)

        before = read_pe(bytes(data))
        self.assertTrue(_debug_in_overlay(before))
        description, parts = split(before)
        first, second = before.entries
        rebuilt = relayout(description, parts, before.entries, {first: b"changed!" * 700, second: second.data})
        after = read_pe(rebuilt)
        debug = after.sections[-1]
        self.assertGreater(debug.rva, address)
        self.assertGreater(debug.offset, file_offset)
        self.assertEqual(struct.unpack_from("<II", rebuilt, optional + 96 + 6 * 8), (debug.rva, 28))
        self.assertEqual(struct.unpack_from("<I", rebuilt, debug.offset + 24)[0], after.overlay)
        self.assertEqual(rebuilt[after.overlay:], trailer)
        self.assertTrue(_debug_in_overlay(after))


class RelayoutTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.room = game_file("Resource/Area/Kitchen.env")
        cls.legacy = game_file("Resource/Toyz/Menorah.toy")
        if not cls.room.is_file() or not cls.legacy.is_file():
            raise unittest.SkipTest("Kitchen and legacy Menorah resources required")

    def changed(self, path, change):
        data = path.read_bytes()
        module = read_pe(data)
        description, parts = split(module)
        payloads = {entry: entry.data for entry in module.entries}
        change(module.entries, payloads)
        made = relayout(description, parts, module.entries, payloads)
        again = read_pe(made)
        self.assertEqual({e.key: e.data for e in again.entries}, {e.key: payloads[e] for e in module.entries})
        description2, parts2 = split(again)
        self.assertEqual(join(description2, parts2, again.entries, {e: e.data for e in again.entries}), made)
        return data, module, made, again

    def test_unchanged_resources_give_the_original_bytes(self):
        for path in (self.room, self.legacy):
            data, _, made, _ = self.changed(path, lambda entries, payloads: None)
            self.assertEqual(made, data, path.name)

    def test_a_resource_that_fits_stays_and_one_that_grew_moves_with_the_reloc_and_debug_data(self):
        def picture(entries):
            return next(e for e in entries if e.key == ("BMP", "KITCHEN", 1033))

        def same(entries, payloads):
            payloads[picture(entries)] = bytes(len(payloads[picture(entries)]))

        _, module, made, again = self.changed(self.room, same)
        self.assertEqual(len(made), len(module.data))
        self.assertEqual([e.rva for e in again.entries], [e.rva for e in module.entries])

        def grow(entries, payloads):
            payloads[picture(entries)] += bytes(300000)

        _, module, made, again = self.changed(self.room, grow)
        moved = {e.key: e.rva for e in again.entries}
        self.assertTrue(all(moved[e.key] == e.rva for e in module.entries if e.key != ("BMP", "KITCHEN", 1033)))
        self.assertGreater(moved[("BMP", "KITCHEN", 1033)], max(e.rva for e in module.entries))
        self.assertGreater(again.sections[-1].rva, module.sections[-1].rva)  # .reloc moved
        self.assertGreater(again.overlay, module.overlay)
        self.assertTrue(_debug_in_overlay(again))
        self.assertEqual(again.patch, [])
        from server.petz.assets import PeFile
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "Kitchen.env"
            path.write_bytes(made)
            self.assertEqual(len(PeFile(path).get("BMP", "KITCHEN")), 2359352 + 300000)


class ValidateTests(unittest.TestCase):
    def test_bitmaps_keep_the_layout_the_game_reads(self):
        original = bmp(64, 32)
        self.assertEqual(check_bitmap(bmp(64, 32), original, packed=False), ([], []))
        problems, notes = check_bitmap(bmp(80, 32), original, packed=False)
        self.assertEqual(problems, [])
        self.assertEqual(notes, ["size 64x32 -> 80x32"])
        self.assertTrue(check_bitmap(bmp(64, 32, bits=24), original, packed=False)[0])
        self.assertTrue(check_bitmap(bmp(64, 32, header=124), original, packed=False)[0])
        self.assertTrue(check_bitmap(bmp(64, 32, compression=1), original, packed=False)[0])
        self.assertTrue(check_bitmap(b"not a picture", original, packed=False)[0])

    def test_sounds_are_what_the_game_decoder_plays(self):
        self.assertEqual(check_wave(tone(), None)[0], [])
        self.assertTrue(check_wave(b"RIFF\x04\x00\x00\x00WAVE", None)[0])
        self.assertIn("sampleRate 11025 -> 22050", check_wave(tone(22050), tone())[1][0])


class AcceptTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.toy = game_file(TOY)
        if not cls.toy.is_file():
            raise unittest.SkipTest("Beach Ball resource required")

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.tree = Path(self.temp.name).resolve() / "assets"
        self.tree.mkdir()
        (self.tree / "index.json").write_text(json.dumps(EMPTY_INDEX), encoding="utf-8")
        self.original = self.toy.read_bytes()
        add([(TOY, self.original, "installation", None)], self.tree, log=lambda *_: None)
        (self.tree / "program").mkdir()
        (self.tree / "program" / "module.json").write_text('{"tables": []}', encoding="utf-8")
        self.sound = self.tree / "toys/Beach Ball/sounds/BBDROP1.wav"
        self.index = (self.tree / "index.json").read_bytes()
        self.doc = (self.tree / "toys/Beach Ball/module.json").read_bytes()

    def accept(self, *paths, force=False):
        return accept(list(paths), self.tree, force=force, log=lambda *_: None)

    def test_an_edited_sound_is_checked_recorded_rebuilt_and_taken_back(self):
        old = self.sound.read_bytes()
        longer = tone(samples=6000)  # longer than the original: the resource moves and the module grows
        self.sound.write_bytes(longer)
        with self.assertRaisesRegex(AcceptError, "game's code checks the original bytes"):
            self.accept(self.sound)  # the game's toy inventory pins Beach Ball.toy
        self.assertEqual((self.tree / "index.json").read_bytes(), self.index)
        accepted = self.accept(self.sound, force=True)
        self.assertEqual([a["file"] for a in accepted], ["toys/Beach Ball/sounds/BBDROP1.wav"])
        doc = json.loads((self.tree / "toys/Beach Ball/module.json").read_text(encoding="utf-8"))
        made = module_bytes(self.tree, "toys/Beach Ball", doc, kinds())
        self.assertEqual(read_pe(made).entries[[e["name"] for e in doc["entries"]].index("BBDROP1")].data, longer)
        self.assertGreater(len(made), len(self.original))
        self.assertEqual(doc["edited"]["original"]["sha256"], json.loads(self.doc)["sha256"])
        self.assertTrue(any(p.startswith("pe/edited/") for p in doc["pe"]["sha256"]))
        paths = {edit["path"] for edit in edits(self.tree)}
        self.assertIn("toys/Beach Ball", paths)
        self.assertIn("toys/Beach Ball/sounds/BBDROP1.wav", paths)
        problems = []
        compare_edited_module(self.tree, json.loads((self.tree / "index.json").read_text(encoding="utf-8"))["modules"][0],
                              made, self.original, problems)
        self.assertEqual(problems, [])
        changed = overlay(self.tree)["containers"]["Toyz/Beach Ball.toy"]
        self.assertEqual(changed["original"]["size"], len(self.original))
        self.assertEqual([r["name"] for r in changed["resources"]], ["BBDROP1"])
        self.sound.write_bytes(old)
        self.accept(self.sound, force=True)
        self.assertEqual((self.tree / "index.json").read_bytes(), self.index)
        self.assertEqual((self.tree / "toys/Beach Ball/module.json").read_bytes(), self.doc)
        self.assertFalse((self.tree / "toys/Beach Ball/pe/edited").exists())

    def test_a_file_the_game_cannot_read_is_refused_and_nothing_is_written(self):
        self.sound.write_bytes(b"RIFF....WAVEjunk")
        with self.assertRaisesRegex(AcceptError, "sound decoder refuses it"):
            self.accept(self.sound, force=True)
        self.assertEqual((self.tree / "index.json").read_bytes(), self.index)
        self.assertEqual((self.tree / "toys/Beach Ball/module.json").read_bytes(), self.doc)

    def test_code_and_unnamed_changes_are_refused(self):
        with self.assertRaisesRegex(AcceptError, "code or headers"):
            self.accept(self.tree / "toys/Beach Ball/pe/headers.bin", force=True)
        other = self.tree / "toys/Beach Ball/sounds/BBDROP2.wav"
        other.write_bytes(tone())
        self.sound.write_bytes(tone(22050))
        with self.assertRaisesRegex(AcceptError, "BBDROP2.wav changed too"):
            self.accept(self.sound, force=True)


if __name__ == "__main__":
    unittest.main()
