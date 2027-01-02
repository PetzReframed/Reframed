from base64 import b64decode
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import struct
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET
import zlib

from server.petz.assets import AssetError, PeFile
from server.petz.scp import Action, Instruction, Script
from tests.babyz.baby_fixture import baby_name
from tools.babyz.entry_animation import SPOON_GROUPS, chair_frames, held_motion_prefix, layered_actions
from tests.petz.fixtures.resource_pe import resource_pe
from tests.shared.scp_fixture import DONE, END, SEQUENCE, START, TO_END, TO_START, descriptors, fixture as script_fixture
from tools.babyz.base_pose import decode_animation_group, decode_baby_animation_group, decode_base_pose
from tools.babyz.milk_materials import resting_milk_points
from tools.babyz.nursery_inventory import bookshelf_inventory, nursery_inventory
from tools.babyz.nursery_picture import draw_framed_picture, frame_photo
from tools.babyz.nursery_browser import (global_prop_audio, held_audio, movable_toy_view, matching_saved_appearance, saved_baby_identity,
                                        saved_baby_portrait, saved_body_and_portraits, saved_body_parts, saved_development,
                                        saved_toy_placements, storage_panel, window_audio, write_browser_preview)
from tools.babyz.nursery_preview import centering_offset, draw_red_picture_frame, draw_resting_toys, write_preview
from tools.babyz.rename_save import rename_saved_baby
from tools.babyz.pose_preview import (SCRIPT_SOUND_LISTENER, added_ball, entry_center_overlay, entry_point, entry_pose_view,
                                      entry_trig, gaze_target_offset, moved_pose_balls)
from tools.babyz.ball_raster import run_pixels
from tools.babyz.pose_lines import PoseLine, base_polygons, outline_pixels, room_primitives, room_shapes
from tools.babyz.pose_tears import after_tilt, attached_position, rotation_coefficients


def raster(node) -> dict:
    """The pixel colors of a drawn primitive's runs."""
    return {point: path.get("fill") for path in node.iter("path") for point in run_pixels(path.get("d"))}


def ball_circle(node) -> tuple[int, int, int]:
    """Center and half-width of a whole zero-fuzz ball: its circle spans its rectangle less one pixel."""
    xs, ys = zip(*raster(node))
    half = (max(xs) - min(xs) + 2) // 2
    return min(xs) + half, min(ys) + half, half


def backdrop() -> bytes:
    # Each three-pixel row ends with one padding byte. The file stores the bottom row first.
    rows = bytes([1, 0, 1, 0xff, 0, 1, 0, 0xff])
    palette = bytes.fromhex("33221100 66554400")
    dib = struct.pack("<IiiHHIIiiII", 40, 3, 2, 1, 8, 0, len(rows), 0, 0, 2, 0)
    start = 14 + len(dib) + len(palette)
    return struct.pack("<2sIHHI", b"BM", start + len(rows), 0, 0, start) + dib + palette + rows


def pcm_clip(pair: bytes) -> bytes:
    fmt = struct.pack("<HHIIHH", 1, 1, 8000, 8000, 1, 8)
    body = b"WAVEfmt " + struct.pack("<I", len(fmt)) + fmt + b"data" + struct.pack("<I", len(pair)) + pair
    return b"RIFF" + struct.pack("<I", len(body)) + body


class NurseryInventoryTests(unittest.TestCase):
    def test_bookshelf_recovers_saved_names_and_filters_each_module_category(self):
        directory = self.root / "Resource/Toyz"
        directory.mkdir()
        def toy(name, flags):
            records = [struct.pack("<64sII", b"authored", 1000 + i, mask) for i, mask in enumerate(flags)]
            data = struct.pack("<I", len(records)) + b"".join(records)
            (directory / name).write_bytes(resource_pe({(10, 1003): data})[0])
        toy("Alphabet.toy", [0x80, 0x10080])
        toy("Ball.toy", [0x80])
        (directory / "Custom.toy").write_bytes(resource_pe({("TXT", "LABEL"): b"custom"})[0])
        key = self.root / "Resource/Keys/Toy Closet's NameInfo.lkv"
        key.parent.mkdir()
        def saved(name):
            return (b"\\Resource\\Toyz\\" + name + b"\0").ljust(260, b"\xa5")
        key.write_bytes(saved(b"Ball.toy") + saved(b"alphabet.toy") + saved(b"Alphabet.toy"))
        self.assertEqual(bookshelf_inventory(self.root), {
            "savedFilePresent": True,
            "savedModulePaths": [r"\Resource\Toyz\Ball.toy", r"\Resource\Toyz\alphabet.toy", r"\Resource\Toyz\Alphabet.toy"],
            "nurseryCategoryCandidates": [{"module": r"\Resource\Toyz\Alphabet.toy", "loadInfoIndex": 1,
                                          "flags": 0x10080, "matchingSavedRows": [2]}],
            "modulesWithoutDefaultLoadInfo": [r"\Resource\Toyz\Custom.toy"],
        })
        key.write_bytes(b"x" * 260)
        with self.assertRaisesRegex(AssetError, "Unterminated"):
            bookshelf_inventory(self.root)
        key.write_bytes(b"x" * 259)
        with self.assertRaisesRegex(AssetError, "Incomplete"):
            bookshelf_inventory(self.root)

    def test_bookshelf_rebuild_interleaves_new_entries_in_native_catalogue_order(self):
        (self.root / "Resource/Toyz").mkdir()
        key = self.root / "Resource/Keys/Toy Closet's NameInfo.lkv"
        key.parent.mkdir()
        saved = ["B", "unrelated", "A", "C", "new"]
        key.write_bytes(b"".join(path.encode().ljust(260, b"\0") for path in saved))
        catalogue = self.root / "catalogue.bin"
        def descriptor(module, load_id=0, flags=0x10000):
            record = bytearray(0x538)
            struct.pack_into("<h", record, 0, load_id)
            record[0x202:0x306] = module.encode().ljust(260, b"\0")
            struct.pack_into("<I", record, 0x314, flags)
            return record
        catalogue.write_bytes(b"".join([
            descriptor("C"), descriptor("New", 14999), descriptor("A"), descriptor("B"),
            descriptor("New", -1, 0x10001), descriptor("excluded ID", 15000),
            descriptor("excluded flag", flags=0x1010000), descriptor("other category", flags=1),
        ]))
        report = bookshelf_inventory(self.root, catalogue)["catalogueRebuild"]
        self.assertEqual([(row["catalogueIndex"], row["module"], row["newMarker"]) for row in report["slots"]],
                         [(0, "C", False), (2, "A", False), (1, "New", True), (4, "New", False), (3, "B", False)])
        self.assertEqual(report["updatedSavedModulePaths"], saved + ["New", "New"])
        self.assertEqual(bookshelf_inventory(self.root)["savedModulePaths"], saved)
        catalogue.write_bytes(b"\0")
        with self.assertRaisesRegex(AssetError, "Incomplete bookshelf catalogue"):
            bookshelf_inventory(self.root, catalogue)

    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        (self.root / "Babyz.exe").write_bytes(b"authored executable fingerprint input")
        self.module = self.root / "Resource/Area/Nursery.env"
        self.module.parent.mkdir(parents=True)

    def test_saved_baby_header_selects_name_and_child_without_reading_the_body(self):
        stem = baby_name("header")
        path = self.root / f"{stem}.baby"
        name = stem + "é<&"
        header = bytearray(0x435)
        struct.pack_into("<256s", header, 2, name.encode("cp1252"))
        struct.pack_into("<I", header, 0x318, 0x0acb0002)
        header[0x31e:0x320] = b"\xff\xfe"
        struct.pack_into("<i", header, 0x431, 3)
        struct.pack_into("<H", header, 0x31c, sum(header) & 0xffff)
        original = header + b"preserved unknown body"
        path.write_bytes(original)
        self.assertEqual(saved_baby_identity(path), (name, 3))
        self.assertEqual(path.read_bytes(), original)
        header[0x431] = 2
        path.write_bytes(header)
        with self.assertRaisesRegex(AssetError, "checksum"):
            saved_baby_identity(path)
        path.write_bytes(header[:-1])
        with self.assertRaisesRegex(AssetError, "header"):
            saved_baby_identity(path)

    def test_renamed_save_preserves_body_portraits_and_unknown_header_bytes(self):
        header = bytearray([0xa7] * 0x435)
        encoded = baby_name("source").encode("cp1252") + b"\0"
        header[2:2 + len(encoded)] = encoded
        body = b"pfmagic1\0" + encoded + b"unknown pfmagic2\0 inside a body field"
        struct.pack_into("<IHH", header, 0x318, 0x0acb0002, 0, sum(body) & 0xffff)
        struct.pack_into("<i", header, 0x431, 3)
        struct.pack_into("<H", header, 0x31c, sum(header) & 0xffff)
        dib = backdrop()[14:]
        portrait = struct.pack("<I", len(dib)) + dib
        original = bytes(header) + body + b"pfmagic2\0" + portrait * 2
        source = self.root / f"{saved_baby_identity(original)[0]}.baby"
        output = source.with_name("export-" + source.name)
        source.write_bytes(original)
        retry = baby_name("retry")
        for name in (baby_name("short")[-2:], baby_name("copy") + "é", baby_name("long").ljust(255, "a")):
            rename_saved_baby(source, output, name)
            changed = output.read_bytes()
            self.assertEqual(saved_baby_identity(output), (name, 3))
            self.assertEqual(saved_body_parts(changed), (body, dib))
            self.assertEqual(changed[:2], original[:2])
            self.assertEqual(changed[3 + len(name):0x31c], original[3 + len(name):0x31c])
            self.assertEqual(changed[0x31e:], original[0x31e:])
            with self.assertRaises(FileExistsError):
                rename_saved_baby(source, output, retry)
            self.assertEqual(output.read_bytes(), changed)
            output.unlink()
        for invalid in ("", "a\0b", "b" * 256, "猫"):
            with self.assertRaises(AssetError):
                rename_saved_baby(source, output, invalid)
            self.assertFalse(output.exists())
        self.assertEqual(source.read_bytes(), original)
        for offset in (0x431, 0x435 + 10, len(original) - len(dib) - 4):
            corrupt = bytearray(original)
            corrupt[offset] ^= 1
            source.write_bytes(corrupt)
            with self.assertRaises(AssetError):
                rename_saved_baby(source, output, retry)
            self.assertFalse(output.exists())

    def test_saved_baby_portrait_verifies_body_sum_and_sized_dib_trailer(self):
        header = bytearray(0x435)
        body = b"pfmagic1\0authored pfmagic2\0 inside a field" + b"\xff" * 300
        struct.pack_into("<H", header, 0x31e, sum(body) & 0xffff)
        dib = backdrop()[14:]
        picture = struct.pack("<I", len(dib)) + dib
        one = bytes(header) + body + b"pfmagic2\0" + picture
        parsed_body, first_dib = saved_body_parts(one)
        self.assertEqual(parsed_body, body)
        portrait = saved_baby_portrait(first_dib)
        self.assertEqual(portrait[:8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual(struct.unpack_from(">II", portrait, 16), (3, 2))
        self.assertEqual(saved_body_parts(one + picture), (body, first_dib))
        self.assertEqual(saved_body_parts(one.replace(b"authored", b"damaged!")), (b"", b""))
        self.assertEqual(saved_body_parts(one[:-1]), (b"", b""))
        self.assertEqual(saved_body_parts(one + picture[:-1]), (b"", b""))

    def test_second_saved_portrait_keeps_order_and_requires_complete_framing(self):
        body = b"pfmagic1\0authored"
        header = bytearray(0x435)
        struct.pack_into("<H", header, 0x31e, sum(body) & 0xffff)
        first = backdrop()[14:]
        second = first[:40] + bytes.fromhex("0000ff00") + first[44:]
        prefix = bytes(header) + body + b"pfmagic2\0"

        def record(dib):
            return struct.pack("<I", len(dib)) + dib

        self.assertEqual(saved_body_and_portraits(prefix + record(first)), (body, (first,)))
        both = prefix + record(first) + record(second)
        self.assertEqual(saved_body_and_portraits(both), (body, (first, second)))
        self.assertNotEqual(saved_baby_portrait(first), saved_baby_portrait(second))
        self.assertEqual(saved_body_and_portraits(both[:-1]), (b"", ()))

    def test_inventory_and_backdrop_decode(self):
        backup = self.root / "Babyz_petzabackup.exe"
        backup.write_bytes(b"another build")
        payload = backdrop()
        image, _ = resource_pe({("BMP", "NURSERY"): payload, (10, 1003): b"room metadata"})
        self.module.write_bytes(image)
        report = nursery_inventory(self.root)
        self.assertEqual(report["executables"][backup.name]["sha256"], sha256(backup.read_bytes()).hexdigest())
        room = report["room"]
        self.assertEqual(room["sha256"], sha256(image).hexdigest())
        record, metadata = room["resources"]
        self.assertEqual((record["type"], record["name"], record["language"]), ("BMP", "NURSERY", "1033"))
        self.assertEqual((metadata["type"], metadata["name"]), ("10", "1003"))
        self.assertEqual(image[record["offset"]:record["offset"] + record["bytes"]], payload)
        self.assertEqual(record["sha256"], sha256(payload).hexdigest())
        self.assertEqual(record["backdrop"], {
            "width": 3, "height": 2, "paletteEntries": 2,
            "paletteRgbSha256": sha256(bytes.fromhex("112233 445566")).hexdigest(),
            "topDownIndicesSha256": sha256(bytes([0, 1, 0, 1, 0, 1])).hexdigest(),
        })

    def test_prop_sound_slots_keep_duplicates_and_decode_room_ima(self):
        fmt = struct.pack("<HHIIHHHH", 17, 1, 22050, 36750, 5, 4, 2, 3)
        chunks = b"fmt " + struct.pack("<I", len(fmt)) + fmt + b"fact" + struct.pack("<II", 4, 3)
        # Predictor 10, step index 0, nibbles 1 and 1 produce samples 10, 11, 12.
        chunks += b"data" + struct.pack("<IhBBBB", 5, 10, 0, 0, 0x11, 0)
        wav = b"RIFF" + struct.pack("<I", 4 + len(chunks)) + b"WAVE" + chunks
        path = r"Sounds\Chime.wav"
        sound_list = "\r\n".join(("Sounds root path=.", path, "none.wav", path, "")).encode("ascii")
        windows = ("Sounds root path=.\n" + "open.wav\n" * 4 + "close.wav\n" * 3).encode("ascii")
        self.module.write_bytes(resource_pe({
            ("BMP", "NURSERY"): backdrop(), ("WAV", "CHIME"): wav, ("TXT", "SOUNDS_AREA_NURSERY_CRIB"): sound_list,
            ("TXT", "SOUNDS_AREA_NURSERY_WINDOW"): windows,
        })[0])
        records = nursery_inventory(self.root, prop_sounds=True)["room"]["resources"]
        assets = {(r["type"], r["name"]): r for r in records}
        listing = assets["TXT", "SOUNDS_AREA_NURSERY_CRIB"]
        self.assertEqual(listing["soundRoot"], ".")
        self.assertEqual(listing["soundSlots"], [{"index": 0, "path": path, "roomWave": "CHIME"},
                                                {"index": 1, "path": "none.wav", "roomWave": None},
                                                {"index": 2, "path": path, "roomWave": "CHIME"}])
        window = assets["TXT", "SOUNDS_AREA_NURSERY_WINDOW"]
        self.assertEqual(window["foleySlots"], {"open": [0, 1, 2, 3], "close": [4, 5, 6]})
        for action, slots in window["foleySlots"].items():
            self.assertEqual({window["soundSlots"][slot]["path"] for slot in slots}, {action + ".wav"})
        # Standard mono PCM RIFF with the three authored 16-bit samples.
        pcm_fmt = struct.pack("<HHIIHH", 1, 1, 22050, 44100, 2, 16)
        pcm = b"RIFF" + struct.pack("<I", 42) + b"WAVEfmt " + struct.pack("<I", 16) + pcm_fmt
        pcm += b"data" + struct.pack("<I3h", 6, 10, 11, 12)
        self.assertEqual(assets["WAV", "CHIME"]["audio"], {
            "codec": 17, "channels": 1, "sampleRate": 22050, "sampleCount": 3, "duration": 3 / 22050,
            "warnings": [], "decodedWaveSha256": sha256(pcm).hexdigest(),
        })

    def test_window_change_embeds_open_and_close_foley_with_silent_slots(self):
        opened, closed = pcm_clip(b"\x80\x90"), pcm_clip(b"\x90\x80")
        rows = ["Sounds root path=.", "a.wav", "b.wav", "missing.wav", "a.wav", "b.wav", "a.wav", "b.wav"]
        self.module.write_bytes(resource_pe({
            ("BMP", "NURSERY"): backdrop(), ("TXT", "SOUNDS_AREA_NURSERY_WINDOW"): "\r\n".join(rows).encode(),
            ("WAV", "A"): opened, ("WAV", "B"): closed,
        })[0])
        bank = window_audio(PeFile(self.module))
        self.assertIs(bank["areaSound"], True)
        self.assertEqual(bank["open"], [0, 1, None, 0])
        self.assertEqual(bank["close"], [1, 0, 1])
        self.assertEqual([b64decode(uri.removeprefix("data:audio/wav;base64,")) for uri in bank["clips"]],
                         [opened, closed])

    def test_mobile_foley_reads_global_slots_from_separate_sound_library(self):
        first, second = pcm_clip(bytes([10, 20])), pcm_clip(bytes([20, 10]))
        rows = ["Sounds root path=."] + ["unused.wav"] * 63 + ["a.wav", "sub/B.wav", "missing.wav", "a.wav"]
        rows[43:46] = ["sub/B.wav", "missing.wav", "a.wav"]  # First line is the root, followed by slots 42–44 here.
        rows[30:33] = ["a.wav", "sub/B.wav", "missing.wav"]
        rows[27:29] = ["sub/B.wav", "a.wav"]
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
            ("TXT", "SOUNDS_GLOBAL"): "\r\n".join(rows).encode(), ("WAV", "A"): second,
        })[0])
        self.assertEqual(global_prop_audio(self.root, "1033", mobile=True, movable_toys=True), {})
        (self.root / "Resource/BabyzSnd.dll").write_bytes(resource_pe({
            ("WAV", "A"): first, ("WAV", "B"): second,
        })[0])
        bank = global_prop_audio(self.root, "1033", mobile=True, movable_toys=True)
        self.assertEqual(bank["spin"], [0, 1, None, 0])
        self.assertEqual(bank["intercomPickup"], [1, None, 0])
        self.assertEqual(bank["intercomDrop"], [0, 1, None])
        self.assertEqual(bank["starBallPickup"], [1, 0])
        self.assertEqual([b64decode(uri.removeprefix("data:audio/wav;base64,")) for uri in bank["clips"]],
                         [first, second])
        intercom = global_prop_audio(self.root, "1033", mobile=False, movable_toys=True)
        self.assertNotIn("spin", intercom)
        self.assertEqual(intercom["intercomPickup"], [0, None, 1])
        self.assertEqual(intercom["intercomDrop"], [1, 0, None])

    def test_held_cue_24_resolves_fifteen_room_slots_in_second_sound_library(self):
        clip = pcm_clip(bytes([10, 20]))
        rows = ["Sounds root path=."] + ["unused.wav"] * 240 + ["sub/diaper.wav"] * 14 + ["absent.wav"]
        rows.extend(["squish.wav", "missing.wav", "squish.wav", "diaper.wav"])
        self.module.write_bytes(resource_pe({("TXT", "SOUNDS_AREA_NURSERY"): "\r\n".join(rows).encode()})[0])
        squish = pcm_clip(bytes([40, 80]))
        (self.root / "Resource/Babyz2Snd.dll").write_bytes(resource_pe({
            ("WAV", "DIAPER"): clip, ("WAV", "SQUISH"): squish})[0])
        room = PeFile(self.module)
        bank = held_audio(self.root, room, room.resources[0].language)
        self.assertNotIn("areaSound", bank)
        self.assertEqual(bank["diaper"], [0] * 14 + [None])
        self.assertEqual(bank["squish"], [1, None, 1, 0])
        self.assertEqual(b64decode(bank["clips"][1].split(",", 1)[1]), squish)
        self.assertEqual(b64decode(bank["clips"][0].split(",", 1)[1]), clip)

    def test_held_scuffle_block_runs_at_next_frame_and_resolves_child_sound_slots(self):
        ops = [("frame", (20,)), ("startBlockChance1", (50,)), ("soundPlay4", (2445, 2446, 2447, 2448)),
               ("endBlock0", ()), ("startBlockElse0", ()), ("soundPlay3", (2449, 2450, 2451)),
               ("endBlock0", ()), ("cueCode1", (24,)), ("sequence2", (21, 22))]
        script = Script(0, 0, tuple(Instruction(i, None, name, args) for i, (name, args) in enumerate(ops)))
        source = SimpleNamespace(actions={54: Action(54, 2, 6, (), (0,))}, scripts={0: script})
        self.assertEqual(held_motion_prefix(54, [("BABY", source)]),
                         ([(20, 0, False), (21, 1 << 24, True), (22, 0, False)], False))
        bank_rows = ["Sounds root path=."] + ["unused.wav"] * 2445 + ["a.wav"] * 4 + ["b.wav"] * 3
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
            ("TXT", "SHSND"): "\r\n".join(bank_rows).encode()})[0])
        (self.root / "Resource/Babyz2Snd.dll").write_bytes(resource_pe({
            ("WAV", "A"): pcm_clip(bytes([1, 2])), ("WAV", "B"): pcm_clip(bytes([3, 4]))})[0])
        self.module.write_bytes(resource_pe({("BMP", "NURSERY"): backdrop()})[0])
        room = PeFile(self.module)
        scuffle = held_audio(self.root, room, room.resources[0].language, 2)["scuffle"]
        self.assertEqual(scuffle["first"], [0] * 4)
        self.assertEqual(scuffle["otherwise"], [1] * 3)

    def test_held_audio_groups_each_script_sound_list_under_its_slots(self):
        rows = ["Sounds root path=."] + ["unused.wav"] * 2395 + ["shared/suckle1.wav", "missing.wav", "suckle1.wav"]
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
            ("TXT", "CUSND"): "\r\n".join(rows).encode()})[0])
        suckle = pcm_clip(bytes([5, 6]))
        (self.root / "Resource/Babyz2Snd.dll").write_bytes(resource_pe({("WAV", "SUCKLE1"): suckle})[0])
        self.module.write_bytes(resource_pe({("BMP", "NURSERY"): backdrop()})[0])
        room = PeFile(self.module)
        language = room.resources[0].language
        script = held_audio(self.root, room, language, script_sounds=[(2395, 2396, 2397)])["script"]
        self.assertEqual(script["2395,2396,2397"], [0, None, 0])
        self.assertEqual(b64decode(script["clips"][0].split(",", 1)[1]), suckle)
        self.assertNotIn("script", held_audio(self.root, room, language))

    def test_missing_backdrop_is_reported(self):
        image, _ = resource_pe({("BMP", "ICON_NURSERY"): backdrop()})
        self.module.write_bytes(image)
        with self.assertRaisesRegex(AssetError, "no BMP/NURSERY"):
            nursery_inventory(self.root)

    def test_local_backdrop_preview_has_top_down_rgb_rows(self):
        image, _ = resource_pe({("BMP", "NURSERY"): backdrop()})
        self.module.write_bytes(image)
        output = self.root / "preview.png"
        write_preview(self.root, output)
        png = output.read_bytes()
        self.assertEqual(png[:8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual(png[12:16], b"IHDR")
        self.assertEqual(struct.unpack_from(">IIBBBBB", png, 16), (3, 2, 8, 2, 0, 0, 0))
        idat_size, = struct.unpack_from(">I", png, 33)
        self.assertEqual(png[37:41], b"IDAT")
        self.assertEqual(zlib.decompress(png[41:41 + idat_size]), bytes.fromhex(
            "00 112233 445566 112233  00 445566 112233 445566"
        ))
        with self.assertRaises(FileExistsError):
            write_preview(self.root, self.module)
        self.assertEqual(self.module.read_bytes(), image)

    def test_crib_front_composes_at_its_frame_bounds_with_index_253_masked(self):
        # The top row of the selected frame retains the backdrop at x=1 and changes x=2.
        header = struct.pack("<I4H", 101, 2, 2, 2, 0)
        for name, offset in ((b"Other", 0), (b"Front", 8)):
            header += struct.pack("<4h8x16sII", 1, 0, 3, 2, name, 0, offset)
        image, _ = resource_pe({
            ("BMP", "NURSERY"): backdrop(), ("FLH", "NURSERY_CRIB"): header,
            ("FLM", "NURSERY_CRIB"): bytes(8) + bytes([1, 0, 99, 99, 253, 1, 99, 99]),
        })
        self.module.write_bytes(image)
        output = self.root / "crib.png"
        write_preview(self.root, output, crib_front=True)
        png = output.read_bytes()
        idat_size, = struct.unpack_from(">I", png, 33)
        self.assertEqual(zlib.decompress(png[41:41 + idat_size]), bytes.fromhex(
            "00 112233 445566 445566  00 445566 445566 112233"
        ))

    def test_fresh_windows_crib_and_space_mobile_overlap_in_native_order(self):
        resources = {("BMP", "NURSERY"): backdrop()}
        for name, comment, pixels in (
            ("NURSERY_SPACE_MOBILE", b"Normal", [253, 253, 0]),
            ("NURSERY_CRIB", b"Front", [253, 1, 1]),
            ("NURSERY_R_WIND", b"R_Wind_State0", [1, 0, 0]),
            ("NURSERY_L_WIND", b"L_Wind_State0", [0, 1, 1]),
        ):
            header = struct.pack("<I4H", 101, 2, 3, 1, 0)
            for label, offset in ((b"Other", 0), (comment, 4)):
                header += struct.pack("<4h8x16sII", 0, 0, 3, 1, label, 0, offset)
            resources["FLH", name] = header
            resources["FLM", name] = bytes([0, 0, 0, 99, *pixels, 99])
        self.module.write_bytes(resource_pe(resources)[0])
        output = self.root / "fresh.png"
        write_preview(self.root, output, startup_props=True)
        png = output.read_bytes()
        size, = struct.unpack_from(">I", png, 33)
        self.assertEqual(zlib.decompress(png[41:41 + size]), bytes.fromhex(
            "00 445566 445566 112233  00 445566 112233 445566"
        ))

    def test_browser_preview_embeds_both_window_states_and_masked_foreground(self):
        resources = {("BMP", "NURSERY"): backdrop()}
        for name, labels in [("NURSERY_L_WIND", ["L_Wind_State0", "L_Wind_State1"]),
                             ("NURSERY_R_WIND", ["R_Wind_State0", "R_Wind_State1"]),
                             ("NURSERY_CRIB", ["Front"]), ("NURSERY_SPACE_MOBILE", ["Normal", "Spin", "", "Unused"])]:
            header = struct.pack("<I4H", 101, len(labels), 2, 1, 0)
            for i, label in enumerate(labels):
                flags = 4 if name == "NURSERY_SPACE_MOBILE" and i in (0, 2, 3) else 0
                left = 1 if name == "NURSERY_SPACE_MOBILE" and i == 2 else 0
                if name.endswith("_WIND"):
                    left = i if name == "NURSERY_L_WIND" else 1 - i
                header += struct.pack("<4h8x16sII", left, 0, left + 2, 1, label.encode(), flags, i * 4)
            resources["FLH", name] = header
            resources["FLM", name] = (bytes([253, 1, 99, 99, 0, 253, 99, 99]) * 2)[:4 * len(labels)]
        self.module.write_bytes(resource_pe(resources)[0])
        page = self.root / "nursery.html"
        write_browser_preview(self.root, page)
        nodes = []

        class SceneParser(HTMLParser):
            def handle_starttag(self, tag, attrs):
                if tag in ("input", "img", "button"):
                    nodes.append((tag, dict(attrs)))

        SceneParser().feed(page.read_text(encoding="utf-8"))
        self.assertEqual([tag for tag, _ in nodes], ["img", "input", "img", "img", "input", "img", "img",
                                                    "img", "img", "img", "img", "button"])
        self.assertEqual([attrs["aria-label"] for tag, attrs in nodes if tag == "input"], ["Left window", "Right window"])
        self.assertEqual([attrs["data-stain-area"] for tag, attrs in nodes if tag == "input"], ["1,0,3,1", "0,0,2,1"])
        for control, closed, opened in (nodes[1:4], nodes[4:7]):
            self.assertNotEqual(closed[1]["style"], opened[1]["style"])
            self.assertEqual(control[1]["style"], opened[1]["style"])
        self.assertEqual([(attrs["data-mobile-frame"], "hidden" in attrs) for _, attrs in nodes
                          if "data-mobile-frame" in attrs], [("normal", False), ("spin", True), ("spin", True)])
        self.assertNotEqual(nodes[9][1]["style"], nodes[10][1]["style"])
        self.assertEqual(nodes[-1][1]["aria-label"], "Spin the mobile")

        def image_rows(index):
            prefix, data = nodes[index][1]["src"].split(",", 1)
            self.assertEqual(prefix, "data:image/png;base64")
            png = b64decode(data)
            length, = struct.unpack_from(">I", png, 33)
            return zlib.decompress(png[41:41 + length])

        self.assertEqual(image_rows(2), bytes.fromhex("00 00000000 445566ff"))
        self.assertEqual(image_rows(3), bytes.fromhex("00 112233ff 00000000"))
        self.assertEqual(image_rows(7), bytes.fromhex("00 00000000 445566ff"))
        self.assertEqual(image_rows(8), image_rows(7))
        settings = self.root / "windows.reg"
        settings.write_text(
            "Windows Registry Editor Version 5.00\n\n"
            "[HKEY_LOCAL_MACHINE\\SOFTWARE\\WOW6432Node\\PF.Magic\\Babyz\\1.00.00]\n"
            "\"Area Nursery's Bi State Alpo L_Wind's State\"=hex:01,00,00,00\n"
            "\"Area Nursery's Bi State Alpo R_Wind's State\"=hex:00,00,00,00\n"
            "[HKEY_LOCAL_MACHINE\\SOFTWARE\\Other Game]\n"
            "\"Area Nursery's Bi State Alpo L_Wind's State\"=hex:00,00,00,00\n", encoding="utf-16")
        imported_page = self.root / "imported.html"
        write_browser_preview(self.root, imported_page, window_settings=settings)
        nodes.clear()
        SceneParser().feed(imported_page.read_text(encoding="utf-8"))
        windows = [attrs for tag, attrs in nodes if tag == "input"]
        self.assertEqual([(w["data-imported-window"], "checked" in w) for w in windows], [("1", True), ("0", False)])
        exported = settings.read_text(encoding="utf-16")
        missing_right = "\n".join(line for line in exported.splitlines() if "R_Wind" not in line)
        settings.write_text(missing_right, encoding="utf-16")
        partial_page = self.root / "partial.html"
        write_browser_preview(self.root, partial_page, window_settings=settings)
        nodes.clear()
        SceneParser().feed(partial_page.read_text(encoding="utf-8"))
        windows = [attrs for tag, attrs in nodes if tag == "input"]
        self.assertEqual([(w["data-imported-window"], "checked" in w) for w in windows], [("1", True), ("missing", False)])
        settings.write_text(exported + "\n" + exported.replace("01,00,00,00", "00,00,00,00"), encoding="utf-16")
        with self.assertRaisesRegex(AssetError, "Conflicting Nursery L_Wind"):
            write_browser_preview(self.root, self.root / "conflict.html", window_settings=settings)
        settings.write_text(exported.replace("01,00,00,00", "02,00,00,00"), encoding="utf-16")
        with self.assertRaisesRegex(AssetError, "Invalid Nursery L_Wind"):
            write_browser_preview(self.root, self.root / "invalid.html", window_settings=settings)
        with self.assertRaises(FileExistsError):
            write_browser_preview(self.root, page)

    def test_legacy_registry_export_reads_virtualized_window_values(self):
        from tools.babyz.nursery_browser import saved_window_states
        root = r"HKEY_CURRENT_USER\Software\Classes\VirtualStore\MACHINE\SOFTWARE"
        key = r"PF.Magic\Babyz\1.00.00"
        left = "\"Area Nursery's Bi State Alpo L_Wind's State\"=hex:01,00,00,00"
        right = "\"Area Nursery's Bi State Alpo R_Wind's State\"=hex:00,00,00,00"
        export = "\r\n".join((
            "REGEDIT4", r"[HKEY_CURRENT_USER\Software\Unrelated]", '"Note"="caf\xe9"',
            right.replace("00,00,00,00", "ff,ff,ff,ff"),
            f"[{root}\\{key}]", left,
            f"[{root}\\WOW6432Node\\{key}]", left, right,
        )).encode("cp1252")
        self.assertEqual(saved_window_states(export), {"NURSERY_L_WIND": True, "NURSERY_R_WIND": False})

    def test_first_fill_draw_point_translates_signed_odd_height_rectangles(self):
        # Same size and Nursery destination. SetDrawPoint truncates the old midpoint toward zero.
        for rect, expected in [((0, 0, 38, 79), (230, 194, 268, 273)),
                               ((-70, -90, -32, -11), (230, 193, 268, 272))]:
            with self.subTest(rect=rect):
                left, top, right, bottom = rect
                frame = dict(left=left, top=top, right=right, bottom=bottom)
                dx, dy = centering_offset(frame, (249, 233))
                self.assertEqual((left + dx, top + dy, right + dx, bottom + dy), expected)

    def test_first_fill_picture_uses_hanging_frame_center_and_paired_inset(self):
        toy = self.root / "Resource/Toyz/Red Picture Frame.toy"
        toy.parent.mkdir()
        header = struct.pack("<I4H", 101, 10, 5, 4, 0)
        for frame_index in range(9):
            label = b"HangingA" if frame_index == 0 else b""
            header += struct.pack("<4h8x16sII", 7, 9, 12, 13, label, 0, 0)
        header += struct.pack("<4h8x16sII", 8, 10, 11, 12, b"HangingB", 0, 32)
        frame = bytes([1, 1, 1, 1, 253, 99, 99, 99]) * 4
        toy.write_bytes(resource_pe({("FLH", "PICT_R1"): header, ("FLM", "PICT_R1"): frame + bytes(8)})[0])
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({("BMP", "PICTURE2"): backdrop()})[0])
        indices = bytearray(7 * 4)
        frame, inset = draw_red_picture_frame(self.root, indices, 7, 4, ["#112233", "#445566"], (3, 2))
        self.assertEqual(frame, (1, 0, 5, 4))
        self.assertEqual(inset, (2, 1, 3, 2))
        self.assertEqual([list(indices[y:y + 7]) for y in range(0, len(indices), 7)], [
            [0, 1, 1, 1, 1, 0, 0],
            [0, 1, 0, 1, 0, 0, 0],
            [0, 1, 1, 0, 1, 0, 0],
            [0, 1, 1, 1, 1, 0, 0],
        ])
        record = bytearray(736)
        path = rb"\Resource\Toyz\Red Picture Frame.toy"
        record[:len(path)] = path
        for rect in [(6, 4, 6, 4), (4, 2, 9, 6)]:
            struct.pack_into("<4i", record, 0x210, *rect)
            saved_rect = saved_toy_placements(record)["Red Picture Frame"][0].rect
            pixels = bytearray(10 * 8)
            hit, inset = draw_red_picture_frame(self.root, pixels, 10, 8, ["#112233", "#445566"], (3, 2),
                                                saved_rect=saved_rect)
            self.assertEqual(hit, (4, 2, 5, 4))
            self.assertEqual(inset, (5, 3, 3, 2))
            self.assertEqual(list(pixels[34:39]), [1, 0, 1, 0, 0])
        for rect, expected in [((-3, -2, -3, -2), (0, 0)), ((8, 7, 13, 11), (5, 4)),
                               ((2, 0, 10, 8), (4, 2))]:
            with self.subTest(rect=rect):
                pixels = bytearray(10 * 8)
                hit, inset = draw_red_picture_frame(self.root, pixels, 10, 8, ["#112233", "#445566"], (3, 2),
                                                    saved_rect=rect)
                x, y = expected
                self.assertEqual(hit, (x, y, 5, 4))
                self.assertEqual(inset, (x + 1, y + 1, 3, 2))
                start = (y + 1) * 10 + x
                self.assertEqual(list(pixels[start:start + 5]), [1, 0, 1, 0, 0])

    def test_playable_intercom_uses_powered_groups_and_first_fill_center(self):
        labels = [(b"OffResting", 4), (b"OnDropped", 2), (b"", 4), (b"OnGrabbed", 6), (b"OnResting", 7)]
        header = struct.pack("<I4H", 101, len(labels), 3, 1, 0)
        for index, (label, flags) in enumerate(labels):
            header += struct.pack("<4h8x16sII", 10 + index, 4, 13 + index, 5, label, flags, index * 4)
        path = self.root / "Resource/Toyz/Intercom.toy"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(resource_pe({("FLH", "INTERCOM_X1"): header,
                                      ("FLM", "INTERCOM_X1"): bytes([1, 0, 253, 0]) * len(labels)})[0])
        group = ET.fromstring(movable_toy_view(self.root, 800, 600, ["#123456", "#abcdef"], "Intercom"))[0]
        self.assertEqual(group.get("transform"), "translate(450 267)")
        # A first-fill toy takes the size, adjective 8, that the reference saved Nursery holds for it
        # (babyz/toys.md#the-offer-test).
        self.assertEqual(group.get("data-toy-size"), "100")
        self.assertEqual([(image.get("data-toy-frame"), image.get("x"), image.get("display"))
                          for image in group], [("OnResting", "14", None), ("OnGrabbed", "13", "none"),
                                                ("OnDropped", "11", "none"), ("OnDropped", "12", "none")])
        record = bytearray(736)
        module_path = rb"\Resource\Toyz\Intercom.toy"
        record[:len(module_path)] = module_path
        struct.pack_into("<4i", record, 0x210, 101, 80, 169, 185)
        struct.pack_into("<i", record, 0x220 + 4 * 8, 77)
        placement = saved_toy_placements(record)["Intercom"][0]
        restored = ET.fromstring(movable_toy_view(self.root, 800, 600, ["#123456", "#abcdef"],
                                                  "Intercom", placement))[0]
        self.assertEqual(restored.get("transform"), "translate(120 128)")
        # A saved toy keeps the size its record holds.
        self.assertEqual(restored.get("data-toy-size"), "77")
        struct.pack_into("<4i", record, 0x210, 169, 80, 101, 185)
        with self.assertRaisesRegex(AssetError, "Unsupported saved draw rectangle"):
            movable_toy_view(self.root, 800, 600, ["#123456", "#abcdef"], "Intercom",
                             saved_toy_placements(record)["Intercom"][0])
        star_labels = [(b"UsedA", 6), (b"DroppedA", 6), (b"GrabbedA", 6), (b"RestingA", 6)]
        header = struct.pack("<I4H", 101, len(star_labels), 3, 1, 0)
        for index, (label, flags) in enumerate(star_labels):
            header += struct.pack("<4h8x16sII", 10 + index, 4, 13 + index, 5, label, flags, index * 4)
        (path.parent / "Rubber Star Ball.toy").write_bytes(resource_pe({
            ("FLH", "BALL_S1"): header, ("FLM", "BALL_S1"): bytes([1, 0, 253, 0]) * len(star_labels)})[0])
        ball = ET.fromstring(movable_toy_view(self.root, 800, 600, ["#123456", "#abcdef"], "Rubber Star Ball"))[0]
        self.assertEqual(ball.get("id"), "star-ball")
        self.assertEqual(ball.get("transform"), "translate(184 267)")
        self.assertEqual(ball.get("data-toy-size"), "41")
        # The hand's groups, then the one rolling group the filmstrip names (babyz/toys.md#the-roll-of-the-balls).
        self.assertEqual([image.get("data-toy-frame") for image in ball], ["RestingA", "GrabbedA", "DroppedA", "UsedA"])
        record = bytearray(736)
        path = rb"\Resource\Toyz\Rubber Star Ball.toy"
        record[:len(path)] = path
        struct.pack_into("<i", record, 0x220 + 4 * 10, 33)
        struct.pack_into("<i", record, 0x220 + 4 * 21, 50)
        struct.pack_into("<i", record, 0x220 + 4 * 26, 96)
        for rect, expected in [((101, 120, 101, 120), "translate(87 116)"),
                               ((101, 120, 104, 121), "translate(88 116)"),
                               ((101, 120, 108, 125), "translate(90 118)"),
                               ((0, -9, 0, -9), "translate(-13 -4)"),
                               ((799, 600, 802, 601), "translate(784 595)")]:
            struct.pack_into("<4i", record, 0x210, *rect)
            parsed = saved_toy_placements(bytes(736) + record)
            ball = ET.fromstring(movable_toy_view(self.root, 800, 600, ["#123456", "#abcdef"],
                                                  "Rubber Star Ball", parsed["Rubber Star Ball"][0]))[0]
            self.assertEqual(ball.get("transform"), expected)
            self.assertEqual(ball.get("data-placement"), ",".join(map(str, (*rect, 33, 96))))
            self.assertEqual(ball.get("data-gravity"), "50")
            self.assertEqual((ball.get("data-elasticity"), ball.get("data-friction")), ("96", "33"))
        struct.pack_into("<i", record, 0x220 + 4 * 21, 25)
        placement = saved_toy_placements(record)["Rubber Star Ball"][0]
        ball = ET.fromstring(movable_toy_view(self.root, 800, 600, ["#123456", "#abcdef"],
                                              "Rubber Star Ball", placement))[0]
        self.assertEqual(ball.get("data-gravity"), "25")
        self.assertEqual(ball.get("data-placement"), ",".join(map(str, (*rect, 33, 96, 25))))
        struct.pack_into("<i", record, 0x220 + 4 * 22, -7)
        placement = saved_toy_placements(record)["Rubber Star Ball"][0]
        ball = ET.fromstring(movable_toy_view(self.root, 800, 600, ["#123456", "#abcdef"],
                                              "Rubber Star Ball", placement))[0]
        self.assertEqual(ball.get("data-floor-offset"), "-7")
        self.assertEqual(ball.get("data-placement"), ",".join(map(str, (*rect, 33, 96, 25, -7))))
        struct.pack_into("<i", record, 0x220 + 4 * 10, 150)
        struct.pack_into("<i", record, 0x220 + 4 * 26, -20)
        placement = saved_toy_placements(record)["Rubber Star Ball"][0]
        ball = ET.fromstring(movable_toy_view(self.root, 800, 600, ["#123456", "#abcdef"],
                                              "Rubber Star Ball", placement))[0]
        self.assertEqual((ball.get("data-friction"), ball.get("data-elasticity")), ("150", "-20"))
        with self.assertRaisesRegex(AssetError, "Incomplete"):
            saved_toy_placements(record[:-1])
        self.assertEqual(len(saved_toy_placements(record * 2)["Rubber Star Ball"]), 2)

    def test_imported_room_only_exposes_toys_present_in_the_host_records(self):
        self.module.write_bytes(resource_pe({("BMP", "NURSERY"): backdrop()})[0])
        record = bytearray(736)
        path = rb"\Resource\Toyz\Intercom.toy"
        record[:len(path)] = path
        host = self.root / "room.lkv"
        struct.pack_into("<h", record, 0x20c, 42)
        other = bytearray(record)
        struct.pack_into("<h", other, 0x20c, 7)
        host.write_bytes(record + other + record)
        page = self.root / "saved-room.html"
        with (patch("tools.babyz.nursery_browser.STARTUP_PROPS", ()),
              patch("tools.babyz.nursery_browser.entry_center_overlay", return_value=""),
              patch("tools.babyz.nursery_browser.entry_pose_view", return_value=""),
              patch("tools.babyz.nursery_browser.movable_toy_view", return_value='<g id="intercom"/>') as render,
              patch("tools.babyz.nursery_browser.saved_toy_bottom", return_value=0)):
            write_browser_preview(self.root, page, toy_placements=host)
            host.write_bytes(record)
            write_browser_preview(self.root, self.root / "single.html", toy_placements=host)
            host.write_bytes(other)
            write_browser_preview(self.root, self.root / "replacement.html", toy_placements=host)
        self.assertEqual([(call.args[4], call.args[6]) for call in render.call_args_list],
                         [("Intercom", "-42"), ("Intercom", "-7"), ("Intercom", "-42-2"),
                          ("Intercom", "-42"), ("Intercom", "-7")])
        html = page.read_text(encoding="utf-8")
        self.assertIn('<g id="intercom"/>', html)
        self.assertNotIn('id="choose-picture"', html)
        self.assertNotIn("Select the red frame", html)
        self.assertNotIn('id="star-ball"', html)

    def test_saved_nursery_keeps_toys_carried_in_from_other_rooms(self):
        from tests.babyz.test_kitchen_scene import filmstrip
        from tests.babyz.test_room_inventory import saved
        from tests.babyz.test_nursery_props import bitmap

        self.module.write_bytes(resource_pe({("BMP", "NURSERY"): bitmap(80, 60, [bytes(80)] * 60)})[0])
        toys = self.root / "Resource/Toyz"
        toys.mkdir()
        for name, strip in (("Train", "TRAIN_X1"), ("Plane", "PLANE_X1")):
            frames = [(group, (0, 0, 10, 6), n) for n, group in enumerate(("RestingA", "GrabbedA", "DroppedA"), 1)]
            (toys / f"{name}.toy").write_bytes(resource_pe(filmstrip(strip, frames))[0])

        def record(name, x, y):
            return saved(f"\\Resource\\Toyz\\{name}.toy", name, 12, (x, y, x + 10, y + 6))

        host = self.root / "room.lkv"
        host.write_bytes(record("Train", 24, 20) + record("Plane", 34, 12) + record("Train", 44, 12)
                         + record("Firetruck", 18, 18))
        with (patch("tools.babyz.nursery_browser.STARTUP_PROPS", ()),
              patch("tools.babyz.nursery_browser.entry_center_overlay", return_value="")):
            rooms = []
            write_browser_preview(self.root, None, toy_placements=host, pose_view="", house=rooms)
        room, = rooms
        self.assertEqual(re.findall(r'<g id="([^"]+)" data-toy-kind=', room.parts.scene),
                         ["plane-12", "train-12-2", "train-12"])
        self.assertIn('data-placement="44,12,54,18,0,0,0"', room.parts.scene)
        self.assertIn('transform="translate(44 12)"', room.parts.scene)
        self.assertEqual(room.parts.data.count('id="nursery-toy-audio"'), 1)
        self.assertEqual(room.parts.lines.count('"babyz-train-pickup"'), 1)

    def test_saved_room_draws_its_first_fill_toys_by_the_bottoms_of_their_rectangles(self):
        # A saved Nursery's records place the resting Milk Bottle and dolls about their rectangles' midpoints and the
        # carried Rattle and Intercom, and the page draws them by their rectangles' bottoms, the records' order deciding
        # ties. Two records of one toy keep their own ids.
        self.module.write_bytes(resource_pe({("BMP", "NURSERY"): backdrop()})[0])
        (self.root / "Resource/Toyz").mkdir(parents=True, exist_ok=True)
        (self.root / "Resource/Toyz/Rattle.toy").write_bytes(resource_pe({("TXT", "NONE"): b""})[0])
        host = bytearray()
        for name, session_id, rect in (("Rattle", 9, (0, 0, 20, 60)), ("Panda Bear", 6, (0, 0, 40, 100)),
                                       ("Intercom", 2, (10, 10, 10, 40)), ("Panda Bear", 6, (0, 0, 40, 100)),
                                       ("Milk Bottle", 5, (0, 0, 20, 50)), ("Pink Rag Doll", 4, (0, 0, 30, 80))):
            record = bytearray(736)
            path = f"\\Resource\\Toyz\\{name}.toy".encode("ascii")
            record[:len(path)] = path
            struct.pack_into("<h2x4i", record, 0x20c, session_id, *rect)
            host += record
        (self.root / "room.lkv").write_bytes(host)

        def resting(game_dir, colors, name, center, width, height):
            x, y = center
            return {"name": name, "id": name.lower().replace(" ", "-"), "rect": (x - 1, y - 1, x + 1, y + 1),
                    "origin": center, "shapes": ""}

        page = self.root / "saved-toys.html"
        with (patch("tools.babyz.nursery_browser.STARTUP_PROPS", ()),
              patch("tools.babyz.nursery_browser.entry_center_overlay", return_value=""),
              patch("tools.babyz.nursery_browser.entry_pose_view", return_value=""),
              patch("tools.babyz.nursery_browser.movable_toy_view",
                    side_effect=lambda *args: f'<g id="{args[4]}{args[6]}"/>'),
              patch("tools.babyz.nursery_browser.saved_toy_bottom", side_effect=lambda *args: args[3][3]),
              patch("tools.babyz.nursery_browser.resting_3d_toy", side_effect=resting) as placed,
              patch("tools.babyz.nursery_browser.doll_model", return_value={})):
            write_browser_preview(self.root, page, toy_placements=self.root / "room.lkv")
        self.assertEqual([call.args[3] for call in placed.call_args_list], [(10, 25), (20, 50), (20, 50), (15, 40)])
        self.assertEqual(re.findall(r'<g id="([^"]+)"', page.read_text(encoding="utf-8")),
                         ["milk-bottle-5", "Intercom-2", "pink-rag-doll-4", "panda-bear-6", "panda-bear-6-2",
                          "Rattle-9"])

    def test_duplicate_picture_frames_have_distinct_controls_and_storage_keys(self):
        self.module.write_bytes(resource_pe({("BMP", "NURSERY"): backdrop()})[0])
        record = bytearray(736)
        path = rb"\Resource\Toyz\Red Picture Frame.toy"
        record[:len(path)] = path
        struct.pack_into("<h", record, 0x20c, 21)
        other = bytearray(record)
        struct.pack_into("<4i", other, 0x210, 1, 1, 1, 1)
        host = self.root / "frames.lkv"
        host.write_bytes(record + other)
        page = self.root / "frames.html"
        with (patch("tools.babyz.nursery_browser.STARTUP_PROPS", ()),
              patch("tools.babyz.nursery_browser.entry_center_overlay", return_value=""),
              patch("tools.babyz.nursery_browser.entry_pose_view", return_value=""),
              patch("tools.babyz.nursery_browser.indexed_bitmap", return_value=(3, 2, bytes(6), ["#112233"] * 256)),
              patch("tools.babyz.nursery_browser.draw_red_picture_frame",
                    side_effect=[((0, 0, 1, 1), (0, 0, 1, 1)), ((1, 1, 1, 1), (1, 1, 1, 1))]) as draw):
            write_browser_preview(self.root, page, toy_placements=host)
        self.assertEqual([call.kwargs["saved_rect"] for call in draw.call_args_list], [(0, 0, 0, 0), (1, 1, 1, 1)])
        html = page.read_text(encoding="utf-8")
        for suffix in ("-21", "-21-2"):
            for control in ("choose-picture", "picture-file", "chosen-picture", "picture-status"):
                self.assertEqual(html.count(f'id="{control}{suffix}"'), 1)
            self.assertIn(f'data-storage-key="babyz:Nursery:picture:red{suffix}"', html)

    def test_prepared_frame_photo_maps_the_source_palette_and_paints_the_native_inset(self):
        room = ["#000000"] * 256
        room[1], room[247] = "#445566", "#1e2e3e"
        photo = frame_photo(backdrop(), 13, 12, room)
        self.assertEqual(photo[0], 40)
        self.assertEqual(photo[4 * 13 + 4], 96)
        self.assertEqual(list(photo[5 * 13 + 5:5 * 13 + 8]), [247, 1, 247])
        self.assertEqual(list(photo[6 * 13 + 5:6 * 13 + 8]), [1, 247, 1])
        with self.assertRaisesRegex(AssetError, "Windows BMP"):
            frame_photo(b"bad", 13, 12, room)
        bmp = self.root / "photo.bmp"
        bmp.write_bytes(backdrop())
        with self.assertRaisesRegex(AssetError, "must match one Red Picture Frame"):
            write_browser_preview(self.root, self.root / "unknown-frame.html", frame_pictures={19: bmp})
        self.module.write_bytes(resource_pe({("BMP", "NURSERY"): backdrop()})[0])
        record = bytearray(736)
        name = rb"\Resource\Toyz\Red Picture Frame.toy"
        record[:len(name)] = name
        other = bytearray(record)
        struct.pack_into("<h", other, 0x20c, 19)
        host = self.root / "room.lkv"
        host.write_bytes(record + other)
        with (patch("tools.babyz.nursery_browser.STARTUP_PROPS", ()),
              patch("tools.babyz.nursery_browser.entry_center_overlay", return_value=""),
              patch("tools.babyz.nursery_browser.entry_pose_view", return_value=""),
              patch("tools.babyz.nursery_browser.indexed_bitmap", return_value=(16, 16, bytes(256), room)),
              patch("tools.babyz.nursery_browser.draw_red_picture_frame", return_value=((0, 0, 16, 16), (1, 2, 13, 12))),
              patch("tools.babyz.nursery_browser.sprite_png", return_value=b"png") as encode):
            write_browser_preview(self.root, self.root / "photos.html", toy_placements=host, frame_pictures={19: bmp})
        first, second = [call.args[0]["indices"] for call in encode.call_args_list]
        self.assertTrue(all(index is None for index in first))
        self.assertEqual(second[7 * 16 + 6:7 * 16 + 9], [247, 1, 247])
        html = (self.root / "photos.html").read_text(encoding="utf-8")
        self.assertIn('data-storage-key="babyz:Nursery:picture:red-0"', html)
        self.assertIn(f'data-storage-key="babyz:Nursery:picture:red-19:import:{sha256(backdrop()).hexdigest()}"', html)

    def test_movable_red_frame_keeps_the_imported_picture_and_each_poses_own_inset(self):
        from tests.babyz.test_kitchen_scene import filmstrip

        self.module.write_bytes(resource_pe({("BMP", "NURSERY"): backdrop()})[0])
        toy = self.root / "Resource/Toyz/Red Picture Frame.toy"
        toy.parent.mkdir()
        frames = []
        for side in ("A", "B"):
            for group, y, flags in (("Grabbed", 0, 4), ("Dropped", 0, 4), ("Resting", 0, 4),
                                    ("Mounted", 0, 0), ("", 1, 0), ("", 2, 0), ("", 3, 0), ("", 2, 4),
                                    ("Hanging", 2, 4)):
                rect = (0, y, 16, 16 + y) if side == "A" else (1, y + 2, 14, y + 14)
                frames.append((group + side if group else "", rect, 1, flags))
        toy.write_bytes(resource_pe(filmstrip("PICT_R1", frames))[0])
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({("BMP", "PICTURE2"): b"unused stock"})[0])
        room = ["#000000"] * 256
        room[1], room[247] = "#445566", "#1e2e3e"
        record = bytearray(736)
        name = rb"\Resource\Toyz\Red Picture Frame.toy"
        record[:len(name)] = name
        struct.pack_into("<h", record, 0x20c, 19)
        struct.pack_into("<4i", record, 0x210, 4, 3, 20, 19)
        host = self.root / "frames.lkv"
        host.write_bytes(record)
        bmp = self.root / "photo.bmp"
        bmp.write_bytes(backdrop())
        page = self.root / "nursery.html"
        with (patch("tools.babyz.nursery_browser.STARTUP_PROPS", ()),
              patch("tools.babyz.nursery_browser.entry_center_overlay", return_value=""),
              patch("tools.babyz.nursery_browser.entry_pose_view", return_value=""),
              patch("tools.babyz.nursery_browser.indexed_bitmap", return_value=(24, 24, bytes(576), room)),
              patch("tools.babyz.nursery_browser.sprite_png", return_value=b"png") as encode):
            write_browser_preview(self.root, page, toy_placements=host, frame_pictures={19: bmp})
        html = page.read_text(encoding="utf-8")
        self.assertIn('data-wall="548,0,992,138"', html)
        self.assertIn('id="red-picture-frame-19"', html)
        self.assertIn('data-wall-frame="" transform="translate(4 1)"', html)
        self.assertIn('id="choose-picture-19"', html)
        self.assertIn('data-storage-key="babyz:Nursery:picture:red-19:import:' + sha256(backdrop()).hexdigest(), html)
        self.assertEqual(re.findall(r'data-inset="([0-9,]+)"', html), [f"1,{y},13,12" for y in (4, 2, 2, 2, 2, 3, 4, 5, 4)])
        self.assertEqual(len(encode.call_args_list), 9)
        for call in encode.call_args_list:
            self.assertEqual(call.args[0]["indices"][7 * 16 + 6:7 * 16 + 9], [247, 1, 247])
        # The same filmstrip in the Attic starts on its floor pose. A future closet copy needs the inset
        # of every pose, but has no separate Nursery picture element or storage key.
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({("BMP", "PICTURE2"): backdrop()})[0])
        model = movable_toy_view(self.root, 24, 24, room, "Red Picture Frame", room="Attic", center=(12, 12), hidden=True)
        self.assertEqual(re.findall(r'data-inset="([0-9,]+)"', model), [f"1,{y},13,12" for y in (2, 2, 2, 2, 3, 4, 5, 4, 4)])
        self.assertNotIn("data-picture-inset", model)
        self.assertNotIn("data-storage-key", model)

    def test_a_picture_frames_picture_fills_the_inset_of_the_frame_nine_on_and_is_cut_to_the_frame(self):
        # The Attic's picture frames (babyz/toys.md#the-yellow-red-and-blue-picture-frame): the inset, 9 by 4 at (3, -1)
        # from the frame's corner, gets the picture fitted as a photo, cut to the frame's 8 by 6 image.
        room = ["#000000"] * 256
        room[1], room[247] = "#445566", "#1e2e3e"
        pixels = [None] * 48
        draw_framed_picture(pixels, {"left": 10, "top": 20, "width": 8, "height": 6},
                            {"left": 13, "top": 19, "width": 9, "height": 4}, backdrop(), room)
        expected = [None] * 48
        for row, values in enumerate(([96, 96, 96, 247, 1], [96, 96, 96, 1, 247], [96] * 5)):
            expected[row * 8 + 3:row * 8 + 8] = values
        self.assertEqual(pixels, expected)

    def test_first_fill_ball_and_powered_intercom_use_their_resting_groups(self):
        toy_dir = self.root / "Resource/Toyz"
        toy_dir.mkdir()
        for toy, name, labels in (("Rubber Star Ball", "BALL_S1", (b"UsedA", b"RestingA")),
                                  ("Intercom", "INTERCOM_X1", (b"OffResting", b"OnResting"))):
            header = struct.pack("<I4H", 101, 2, 3, 1, 0)
            for i, label in enumerate(labels):
                header += struct.pack("<4h8x16sII", 10, 4, 13, 5, label, 0, i * 4)
            pixels = bytes([8, 8, 8, 99, 1, 2, 253, 99])
            (toy_dir / f"{toy}.toy").write_bytes(resource_pe({("FLH", name): header, ("FLM", name): pixels})[0])
        width, height = 480, 275
        indices = bytearray(width * height)
        draw_resting_toys(self.root, indices, width, height, ["#000000"] * 256)
        for x in (198, 465):
            at = 271 * width + x
            self.assertEqual(indices[at - 1:at + 2], bytes([1, 2, 0]))
        self.assertEqual(sum(indices), 6)

    @staticmethod
    def two_ball_pose():
        header = bytearray(0xd74)
        struct.pack_into("<4H", header, 0, 0xd70, 14, 14, 2)
        struct.pack_into("<I", header, 12, 1)
        struct.pack_into("<2h", header, 0x1b6, 1, 1)
        struct.pack_into("<2H", header, 38, 12, 20)
        offset = 11
        struct.pack_into("<I", header, 0xd70, offset)
        pose = struct.pack("<6hH", -11, -12, -13, 21, 22, 23, 7)
        pose += struct.pack("<3h2H", -8, 4, -1, 9, 10)
        pose += struct.pack("<3h2H", 3, -6, 7, 121, 0xffff) + bytes(2)
        data = struct.pack("<IH", offset + len(pose), 14) + bytes(offset - 6) + pose
        return header, data

    def test_version_14_base_poses_follow_the_bhd_offset_for_each_model(self):
        header, data = self.two_ball_pose()
        entries = {}
        for name in ("BABY", "MILK", "DOLL", "RATTLE"):
            entries["BHD", name] = bytes(header)
            entries["BDT", name + "0"] = data
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe(entries)[0])
        self.module.write_bytes(resource_pe({("BMP", "NURSERY"): backdrop()})[0])
        models = nursery_inventory(self.root, base_poses=True)["basePoses"]["models"]
        self.assertEqual(set(models), {"BABY", "MILK", "DOLL", "RATTLE"})
        for model in models.values():
            self.assertEqual(model, {"groupCount": 1, "frameCount": 1, "offset": 11,
                                     "bounds": [-11, -12, -13, 21, 22, 23], "flags": 7,
                                     "balls": [{"position": [-8, 4, -1], "size": 12, "words": [9, 10]},
                                               {"position": [3, -6, 7], "size": 20, "words": [121, 0xffff]}]})
        with self.assertRaisesRegex(AssetError, "length or offset"):
            decode_base_pose(header, data[:-1])
        with self.assertRaisesRegex(AssetError, "size changes"):
            decode_base_pose(header, data[:-2] + b"\x01\x00")
        struct.pack_into("<h", header, 0x1b8, 2)
        with self.assertRaisesRegex(AssetError, "group frame ranges"):
            decode_base_pose(header, data)

    def write_entry_animation_fixture(self, *, linked=False, tears=False, moves=False, held=False, held_loops=False,
                                      eyes=False, landing=False, chair=False):
        header, base = self.two_ball_pose()
        pose = base[11:]
        if eyes:
            struct.pack_into("<H", header, 6, 4)
            struct.pack_into("<2H", header, 42, 8, 10)
            pose = pose[:-2] + struct.pack("<3h2H3h2H", 18, 3, 0, 0, 0, -14, 8, 1, 0, 0) + pose[-2:]
            base = struct.pack("<IH", 11 + len(pose), 14) + bytes(5) + pose
        header.extend(struct.pack("<2I", 6, 6 + len(pose)))
        struct.pack_into("<I", header, 12, 3)
        struct.pack_into("<3h", header, 0x1b6, 2, 1, 3)
        last = bytearray(pose)
        struct.pack_into("<h", last, 14, -42)
        last[-2:] = struct.pack("<3h", 1, 0, -2)
        group = struct.pack("<IH", 6 + len(pose) + len(last), 14) + pose + last
        scripts = [[START, SEQUENCE, 2, 1, END], [START, 0, END], [START, 1, END]]
        if held:
            scripts.append([START, SEQUENCE, 1, 2, DONE, 0, END])
            scripts.append([START, 2, TO_START, 24, TO_START, 24, 1, 0, TO_START, 24, 2, DONE, 1, END])
            scripts.append([START, 0, TO_START, 0, SEQUENCE, 1, 2, TO_START, 0, TO_START, 24, 1, END])
        if held_loops:
            # Keep the complete state-six pickup action in the looping fixture.
            scripts[4] = scripts[4][:-3] + [END]
            scripts.extend([[START, SEQUENCE, 1, 0, END], [START, SEQUENCE, 2, 1, END]])
            if landing:
                scripts.append([START, 0, TO_START, 24, SEQUENCE, 1, 2, END])
                if chair:
                    # Actions 435, 433, 466, 62, 651, 467 and 442 take rows 9 to 15. TO_END is the fixture's
                    # one-slot soundPlay1 here.
                    scripts.extend([[START, SEQUENCE, 0, 2, END], [START, 2, END], [START, TO_START, 24, 0, END],
                                    [START, 1, TO_END, 2395, 2, END], [START, 0, END], [START, 1, END],
                                    [START, SEQUENCE, 2, 1, END]])
        master = script_fixture(scripts)
        for row in range(3):
            struct.pack_into("<I", master, 82 + 32 * row, row + 1)
        if held:
            struct.pack_into("<I", master, 62, 25)
            struct.pack_into("<2I", master, 82 + 8, 2, 2)
            struct.pack_into("<2I", master, 82 + 32 + 8, 24, 24)
            struct.pack_into("<2I", master, 82 + 32 * 2 + 8, 4, 4)
            struct.pack_into("<4I", master, 82 + 32 * 3, 54, 1, 2, 6)
            struct.pack_into("<4I", master, 82 + 32 * 4, 17, 1, 3, 6)
            struct.pack_into("<4I", master, 82 + 32 * 5, 18, 1, 4, 6)
        if held_loops:
            struct.pack_into("<4I", master, 82 + 32 * 6, 19, 1, 6, 6)
            struct.pack_into("<4I", master, 82 + 32 * 7, 67, 1, 6, 6)
            if landing:
                struct.pack_into("<4I", master, 82 + 32 * 8, 20, 1, 6, 3)
                if chair:
                    rows = ((435, 6, 42, 1), (433, 42, 42, 0), (466, 42, 16, 1), (62, 16, 16, 0), (651, 16, 16, 0),
                            (467, 16, 42, 1), (442, 42, 6, 1))
                    for row, (action, start, end, flag) in enumerate(rows, start=9):
                        struct.pack_into("<4I", master, 82 + 32 * row, action, 1, start, end)
                        struct.pack_into("<H", master, 82 + 32 * row + 20, flag)
        child = script_fixture([])
        struct.pack_into("<I", child, 66, 1)
        entries = {("SCP", "BABY"): bytes(master), ("SCP", "CR"): bytes(child), ("SCP", "SH"): bytes(child),
                   ("BDT", "BABY0"): base, ("BDT", "BABY1"): group, ("BHD", "BABY"): bytes(header),
                   ("LNZ", "BABYMASTER"): b"[Omissions]\n1\n[Default Scales]\n100\n256\n",
                   ("LNZ", "CU"): b"[Ballz Info]\n1,0,-1,0,0,4,0,-1\n0,0,-1,0,0,0,0,-1\n"}
        if linked:
            entries["LNZ", "BABYMASTER"] = b"[Default Scales]\n100\n256\n[Draw Linez Before Ballz]\n0\n"
            entries["LNZ", "CU"] += b"[Linez]\n1,0,-1,-1,0,0,95,90,1,0\n1,120,-1,0,0,0,95,90,1\n"
        if eyes:
            entries["LNZ", "BABYMASTER"] = b"[Default Scales]\n256\n256\n[Key Balls]\n0\n1\n0\n"
            entries["LNZ", "CU"] += b"12 0 0 0 0 0 0 -1\n13 0 0 0 0 0 0 -1\n[Eyes]\n0 1\n2 3\n"
        if tears:
            entries["LNZ", "BABYMASTER"] += b"[Draw Linez Before Ballz]\n0\n"
            # The tears lie far enough apart that none covers another.
            rows = [f"0,{slot * 40},0,0,2,0,0,0,0,-1,99,8,{4 if slot < 15 else 5},-1" for slot in range(18)]
            entries["LNZ", "CU"] += ("[Add Ball]\n" + "\n".join(rows) + "\n[Linez]\n14,15,-1,-1,-1,-1,100,100,1,0\n").encode()
        if moves:
            entries["LNZ", "BABYMASTER"] += b"[Move]\n0,100,0,0\n"
            entries["LNZ", "CU"] += b"[Move]\n0,256,0,0\n"
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe(entries)[0])
        metadata = descriptors()
        if held:
            metadata = metadata.replace(b"sequenceToStart1".ljust(34, b"\0"), b"cueCode1".ljust(34, b"\0"))
        if chair:
            metadata = metadata.replace(b"sequenceToEnd1".ljust(34, b"\0"), b"soundPlay1".ljust(34, b"\0"))
        (self.root / "Babyz.exe").write_bytes(metadata)
        self.module.write_bytes(resource_pe({("BMP", "NURSERY"): backdrop()})[0])
        return len(pose)

    def test_baby_entry_uses_adopted_index_child_header_and_script_frame(self):
        pose_bytes = self.write_entry_animation_fixture()
        for index, load_type, action, resource, frames, group_id, local in (
            (1, 2, 1, "SH", [2, 1], 1, 1), (2, 3, 3, "CR", [1], 1, 0), (0, 7, 2, "CU", [0], 0, 0)
        ):
            with self.subTest(index=index):
                result = nursery_inventory(self.root, entry_index=index, load_type=load_type)["entryAnimation"]
                self.assertEqual((result["action"], result["childScript"], result["soundList"]),
                                 (action, resource, resource + "SND"))
                self.assertEqual((result["headerSource"], result["startState"]),
                                 ("BABY", 0) if resource == "CU" else (resource, 1))
                candidate, = result["candidates"]
                self.assertEqual((candidate["source"], candidate["frames"], candidate["firstGroup"],
                                  candidate["firstLocalFrame"]), ("BABY", frames, group_id, local))
                self.assertEqual(candidate["firstPose"]["offset"], (6 + local * pose_bytes) if group_id else 11)

    def test_room_held_pose_uses_compatible_action_only_until_first_side_effect(self):
        self.write_entry_animation_fixture(held=True)
        html = entry_pose_view(self.root, ["#112233", "#445566"], 1, 2, 0, room_pose=True, interactive=True)
        defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + len("</defs>")])
        self.assertEqual([g.get("id") for g in defs],
                         ["entry-reference-0", "entry-reference-1", "held-reference-0", "held-reference-1"])
        self.assertEqual([g.get("data-hit-balls") for g in defs[2:]],
                         [defs[1].get("data-hit-balls"), defs[0].get("data-hit-balls")])

    def test_third_room_pickup_continues_after_cue_zero_and_keeps_distinct_frame_bits(self):
        self.write_entry_animation_fixture(held=True)
        html = entry_pose_view(self.root, ["#112233", "#445566"], 2, 3, 0, room_pose=True, interactive=True)
        defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + len("</defs>")])
        self.assertEqual([g.get("id") for g in defs[1:]], [f"held-reference-{i}" for i in range(4)])
        self.assertEqual([g.get("data-cue-mask") for g in defs[1:]], [None, "1", None, str(1 | (1 << 24))])

    def test_room_held_loops_require_completed_pickup_and_state_six(self):
        self.write_entry_animation_fixture(held=True, held_loops=True)
        colors = ["#112233", "#445566"]
        html = entry_pose_view(self.root, colors, 2, 3, 0, room_pose=True, interactive=True)
        defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + len("</defs>")])
        loops = [g for g in defs if g.get("id").startswith(("held-still-", "held-moving-"))]
        self.assertEqual([g.get("id") for g in loops],
                         ["held-still-0", "held-still-1", "held-moving-0", "held-moving-1"])
        self.assertEqual([ball_circle(g[0])[2] for g in loops], [8, 8, 7, 8])
        self.assertTrue(all(g.get("data-pickup-sequence") == "held-repickup-" for g in loops))
        self.assertEqual([g.get("id") for g in defs[-4:]], [f"held-repickup-{i}" for i in range(4)])
        self.assertTrue(all(g.get("data-pickup-sequence") == "held-repickup-" for g in defs[-4:]))
        self.assertEqual([g.get("data-pickup-sequence") for g in defs if g.get("id").startswith("held-reference-")],
                         ["held-reference-"] + ["held-repickup-"] * 3)
        default = entry_pose_view(self.root, colors, 0, 0, 0, room_pose=True, interactive=True)
        self.assertIn('data-pickup-sequence="held-reference-"', default)
        self.assertNotIn('id="held-repickup-', default)
        partial = entry_pose_view(self.root, colors, 1, 2, 0, room_pose=True, interactive=True)
        self.assertNotIn('id="held-still-0"', partial)

    def test_room_landing_exposes_action_twenty_frames_and_cues(self):
        self.write_entry_animation_fixture(held=True, held_loops=True, landing=True)
        html = entry_pose_view(self.root, ["#112233", "#445566"], 2, 3, 0, room_pose=True, interactive=True)
        defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + len("</defs>")])
        frames = [g for g in defs if g.get("id").startswith("landing-")]
        self.assertEqual([g.get("id") for g in frames], ["landing-0", "landing-1", "landing-2"])
        self.assertEqual([g.get("data-cue-mask") for g in frames], [None, str(1 << 24), None])
        self.assertTrue(all(g.get("data-pickup-sequence") == "held-repickup-" for g in frames))

    def test_kitchen_high_chair_groups_carry_states_pickups_cues_and_sounds(self):
        self.write_entry_animation_fixture(held=True, held_loops=True, landing=True, chair=True)
        colors = ["#112233", "#445566"]
        html = entry_pose_view(self.root, colors, 0, 0, 0, room_pose=True, interactive=True, chair=True)
        defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + len("</defs>")])
        chair = [g for g in defs if g.get("id").startswith(("chair-", "suckle-"))]
        # A frame in script state 42 is lifted with action 442, one in state 16 or 6 with action 17.
        self.assertEqual([(g.get("id"), g.get("data-states"), g.get("data-pickup-sequence")) for g in chair], [
            ("chair-drop-0", "6,42", "held-reference-"), ("chair-drop-1", None, "chair-lift-"),
            ("chair-drop-2", None, "chair-lift-"), ("chair-sit-0", "42,42", "chair-lift-"),
            ("suckle-start-0", "42,16", "held-reference-"), ("suckle-a-0", "16,16", "held-reference-"),
            ("suckle-a-1", None, "held-reference-"), ("suckle-b-0", "16,16", "held-reference-"),
            ("suckle-end-0", "16,42", "chair-lift-"), ("chair-lift-0", "42,6", "held-reference-"),
            ("chair-lift-1", None, "held-reference-")])
        self.assertEqual([g.get("data-cue-mask") for g in chair], [None] * 4 + [str(1 << 24)] + [None] * 6)
        self.assertEqual([g.get("data-sound") for g in chair], [None] * 6 + ["2395"] + [None] * 4)
        # The two-ball appearance has no added ball 123 to mark.
        self.assertTrue(all(g.get("data-suckle-ball") is None for g in chair))
        self.assertNotIn('id="chair-', entry_pose_view(self.root, colors, 0, 0, 0, room_pose=True, interactive=True))

    def test_high_chair_groups_need_every_action_and_transition(self):
        frame = lambda n: Instruction(n, None, "frame", (n,))
        boundary = Instruction(9, None, "endPos", ())
        rows = (("chair-drop-", 435, 6, 42), ("chair-sit-", 433, 42, 42), ("suckle-start-", 466, 42, 16),
                ("suckle-a-", 62, 16, 16), ("suckle-b-", 651, 16, 16), ("suckle-end-", 467, 16, 42),
                ("chair-lift-", 442, 42, 6))
        scripts = {row: Script(row, 0, (frame(row), boundary)) for row in range(len(rows))}

        def groups(transitions=(466, 467)):
            actions = {action: Action(action, start, end, (0, 0, int(action in transitions)), (row,))
                       for row, (_, action, start, end) in enumerate(rows)}
            source = SimpleNamespace(actions=actions, scripts=scripts)
            return chair_frames([("BABY", source)], source)

        self.assertEqual(groups(), [(prefix, start, end, [(row, 0, False, ())])
                                    for row, (prefix, _, start, end) in enumerate(rows)])
        self.assertEqual(groups(transitions=(466,)), [])

    def test_spoon_bite_and_layered_actions_count_frames_and_sounds(self):
        def script(offset, *ops):
            items = (("startPos", ()), *ops, ("endPos", ()))
            return Script(offset, 0, tuple(Instruction(i, None, name, args) for i, (name, args) in enumerate(items)))

        scripts = {0: script(0, ("sequence2", (2563, 2581))),
                   1: script(1, ("soundPlay4", (2430, 2431, 2432, 2433)), ("soundPlay4", (2420, 2421, 2422, 2423))),
                   2: script(2, ("sequence2", (4636, 4637)), ("soundPlay5", (2400, 2401, 2402, 2403, 2404)),
                             ("sequence2", (4638, 4647))),
                   3: script(3, ("sequence2", (4672, 4673)), ("soundPlay1", (2440,)), ("sequence2", (4674, 4684))),
                   4: script(4, ("frame", (1,))), 5: script(5, ("lookAtUser0", ()))}
        actions = {443: Action(443, 42, 42, (), (0,)), 343: Action(343, 1, 1, (), (1, 4)),
                   341: Action(341, 1, 1, (), (2,)), 342: Action(342, 1, 1, (), (3,))}
        source = SimpleNamespace(actions=actions, scripts=scripts)
        sources = [("BABY", source)]
        # Action 443 plays from state 42 back to it.
        self.assertEqual(chair_frames(sources, source, SPOON_GROUPS),
                         [("spoon-bite-", 42, 42, [(frame, 0, False, ()) for frame in range(2563, 2582)])])
        # Each script's frame count and each soundPlay command after the frames before it.
        self.assertEqual(layered_actions(sources), {
            "bite": [(0, ((0, (2430, 2431, 2432, 2433)), (0, (2420, 2421, 2422, 2423)))), (1, ())],
            "chew": [(12, ((2, (2400, 2401, 2402, 2403, 2404)),))], "swallow": [(13, ((2, (2440,)),))]})
        # The bite from the hand, action 344, comes with them when the scripts hold it.
        actions[344] = Action(344, 1, 1, (), (1,))
        self.assertEqual(layered_actions(sources)["hand-bite"],
                         [(0, ((0, (2430, 2431, 2432, 2433)), (0, (2420, 2421, 2422, 2423))))])
        del actions[344]
        # Another command, or a missing action, leaves all of them out.
        actions[341] = Action(341, 1, 1, (), (2, 5))
        self.assertEqual(layered_actions(sources), {})
        del actions[341]
        self.assertEqual(layered_actions(sources), {})
        actions[443] = Action(443, 42, 6, (), (0,))
        self.assertEqual(chair_frames(sources, source, SPOON_GROUPS), [])

    def test_held_prefix_plays_a_sound_command_only_when_asked(self):
        ops = [("cueCode1", (24,)), ("sequence2", (6191, 6192)), ("soundPlay5", (2395, 2396, 2397, 2398, 2399)),
               ("frame", (6193,)), ("endPos", ())]
        script = Script(0, 0, tuple(Instruction(i, None, name, args) for i, (name, args) in enumerate(ops)))
        sources = [("BABY", SimpleNamespace(actions={62: Action(62, 16, 16, (), (0,))}, scripts={0: script}))]
        self.assertEqual(held_motion_prefix(62, sources, start_state=16, end_state=16),
                         ([(6191, 1 << 24, False), (6192, 0, False)], False))
        self.assertEqual(held_motion_prefix(62, sources, start_state=16, end_state=16, sounds=True),
                         ([(6191, 1 << 24, False, ()), (6192, 0, False, ()), (6193, 0, False, (2395, 2396, 2397, 2398, 2399))],
                          True))

    def test_suckle_ball_reads_the_parent_and_offset_of_its_added_ball_row(self):
        appearance = {"add ball": ["1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 1", "0, -4, 8, 10, 150, 244, 0, 0, 0, -1, 20, 8, 0, 1"]}
        self.assertEqual(added_ball(appearance, 2, 3), (0, (-4, 8, 10)))
        self.assertEqual(added_ball(appearance, 2, 2), (1, (2, 3, 4)))
        self.assertIsNone(added_ball(appearance, 2, 4))
        self.assertIsNone(added_ball({"add ball": ["2, 0, 0, 0"]}, 2, 2))

    def test_default_room_pickup_suppresses_transition_to_held_action_start_state(self):
        self.write_entry_animation_fixture(held=True)
        html = entry_pose_view(self.root, ["#112233", "#445566"], 0, 0, 0, room_pose=True, interactive=True)
        defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + len("</defs>")])
        self.assertEqual([g.get("id") for g in defs], ["entry-reference-0", "held-reference-0",
                                                       "held-reference-1", "held-reference-2", "held-reference-3"])
        self.assertTrue(all(g.get("data-pickup-sequence") == "held-reference-" for g in defs[1:]))
        self.assertEqual([ball_circle(g[0])[2] for g in defs[1:]], [7, 8, 8, 7])
        self.assertEqual([g.get("data-cue-mask") for g in defs[1:]], [None, str(1 << 24), None, str(1 << 24)])
        self.assertEqual(defs[-2].get("data-hit-balls"), defs[0].get("data-hit-balls"))
        # The pose view that plays the baby in the room plays its voice from the page's script sound bank.
        self.assertEqual(html.count('document.addEventListener("babyz-baby-voice", event => {\n  if (navigator.'
                                    'userActivation?.hasBeenActive !== false) playFoley(heldSounds.script ?? {}, '
                                    'event.detail, undefined, "pets");\n});'), 1)
        # Its other soundPlay commands, the poop's farts among them, play from the same bank through its one listener,
        # so a page that holds the pose view (the house page, the Kitchen, the Nursery, a room) plays each once.
        self.assertEqual(html.count('document.addEventListener("babyz-script-sound", event => playFoley('
                                    'heldSounds.script ?? {}, event.detail, undefined, "pets"));'), 1)
        self.assertEqual(html.count(SCRIPT_SOUND_LISTENER), 1)

    def test_baby_entry_pose_view_draws_source_frames_with_shared_bounds(self):
        self.write_entry_animation_fixture()
        html = entry_pose_view(self.root, ["#112233", "#445566"], 1, 2, 0)
        self.assertIn('id="pose-play"', html)
        self.assertIn("bindEntryPlayback(document)", html)
        self.assertNotIn("babyz-baby-voice", html)
        self.assertNotIn(SCRIPT_SOUND_LISTENER, html)
        svg = ET.fromstring(html[html.index("<svg"):html.index("</svg>") + 6])
        self.assertEqual(svg.get("viewBox"), "-49 -4 49 16")
        first, second = list(svg)
        self.assertEqual((first.get("data-frame"), first.get("display")), ("2", None))
        self.assertEqual((second.get("data-frame"), second.get("display")), ("1", "none"))
        for layer, x, radius in ((first, "-42", "7"), (second, "-8", "8")):
            ball, = list(layer)
            self.assertEqual(ball.attrib, {"data-ball": "0", "cx": x, "cy": "4", "r": radius, "fill": "#445566"})
        with self.assertRaisesRegex(AssetError, "no variant"):
            entry_pose_view(self.root, ["#112233", "#445566"], 1, 2, 1)

    def test_saved_development_follows_the_clothing_strings_and_word_memory(self):
        cache = b"[Texture List]\n[Ballz Info]\n" + bytes.fromhex("00 aa cc bb 03")
        prefix = b"pfmagic1\0POD data pfmagic1\0" + cache * 2 + bytes(4 + 21 * 196)
        names = struct.pack("<IHI3sHI", 2, 7, 3, b"hat", 9, 0)
        words = struct.pack("<9I", 2, 5, 3, 2, 12, 24, 4, 7, 0)
        stages = struct.pack("<4i", 1, 7, 0, 4)
        body = prefix + names + words + stages + struct.pack("<i", 850)
        self.assertEqual(saved_development(body).stages, (1, 7, 0, 4))
        self.assertEqual(saved_development(prefix + bytes(8) + stages).stages, (1, 7, 0, 4))
        header = bytearray(0x435)
        struct.pack_into("<H", header, 0x31e, sum(body) & 0xffff)
        save = bytes(header) + body + b"pfmagic2\0" + struct.pack("<I", 1) + b"x"
        self.assertIn('data-development="1,7,0,4"', storage_panel("Nursery", save))
        self.assertNotIn("data-initial-fatness", storage_panel("Nursery", save))
        self.assertNotIn("data-development", storage_panel("Nursery", save[:-1]))
        self.assertNotIn("data-development", storage_panel("Nursery", None))
        for data in (body[40:], prefix + names[:-1], prefix + names + words[:-1],
                     prefix + names + words + stages[:-1], prefix + names + words + struct.pack("<4i", 1, 7, 0, 10),
                     prefix + names + struct.pack("<4I", 1, 0, 0, 0xffffffff) + stages):
            self.assertIsNone(saved_development(data))

    def test_saved_illness_and_spots_follow_the_two_counted_vectors(self):
        cache = b"[Texture List]\n[Ballz Info]\n" + bytes.fromhex("00 aa cc bb 03")
        prefix = b"pfmagic1\0POD data pfmagic1\0" + cache * 2 + bytes(4 + 21 * 196 + 8)
        prefix += struct.pack("<4iiBi", 1, 7, 0, 4, 850, 1, 96)

        def body(sizes=(12,) + (-6,) * 15 + (7,), numbers=range(5, 22), sick=1):
            lists = b"".join(struct.pack(f"<I{len(values)}i", len(values), *values) for values in (sizes, numbers))
            return prefix + lists + struct.pack("<iBi", 12, sick, 17)

        data = body()
        header = bytearray(0x435)
        struct.pack_into("<H", header, 0x31e, sum(data) & 0xffff)
        save = bytes(header) + data + b"pfmagic2\0" + struct.pack("<I", 1) + b"x"
        panel = storage_panel("Kitchen", save)
        self.assertIn('data-initial-sick="1"', panel)
        self.assertIn('data-initial-spots="10000000000000001"', panel)
        hidden = saved_development(body((-7,) * 17, range(18), sick=0))
        self.assertEqual((hidden.sick, hidden.spots, hidden.initial_fatness), (False, "0" * 17, 17))
        for malformed in (body((), ()), body((-6,) * 16), body((0,) * 17), body(numbers=range(16)),
                          body(numbers=range(17, 0, -1))):
            info = saved_development(malformed)
            self.assertEqual((info.sick, info.spots, info.initial_fatness), (True, None, 17))
        for malformed in (body(sick=2), data[:-1], prefix + struct.pack("<I", 0xffffffff)):
            info = saved_development(malformed)
            self.assertIsNone(info.sick)
            self.assertEqual(info.stages, (1, 7, 0, 4))

    def test_saved_food_preferences_keep_current_favorite_separate_from_lists(self):
        cache = b"[Texture List]\n[Ballz Info]\n" + bytes.fromhex("00 aa cc bb 03")
        prefix = b"pfmagic1\0POD data pfmagic1\0" + cache * 2 + bytes(4 + 21 * 196 + 8)
        prefix += struct.pack("<4iiBi", 1, 7, 0, 4, 850, 1, 96) + struct.pack("<5I", 1, 3, 2, 4, 5)
        # Two favorite toys, three favorite foods and a disliked toy precede the food dislikes.
        lists = struct.pack("<9I", 2, 107, 97, 3, 111, 108, 111, 1, 88)
        dislikes = struct.pack("<3I", 2, 112, 109)

        def panel(favorite=-1, tail=lists + dislikes, initial=7, toy=90):
            fields = struct.pack("<iB7i", 12, 0, initial, toy, 100, favorite, 8, 3, 4)
            body = prefix + fields + tail
            header = bytearray(0x435)
            struct.pack_into("<H", header, 0x31e, sum(body) & 0xffff)
            save = bytes(header) + body + b"pfmagic2\0" + struct.pack("<I", 1) + b"x"
            return storage_panel("Kitchen", save)

        for initial in (0, 7, 100):
            self.assertIn(f'data-initial-fatness="{initial}"', panel(initial=initial))
        for initial in (-1, 101):
            self.assertNotIn("data-initial-fatness", panel(initial=initial))
            self.assertIn('data-disliked-foods="109,112"', panel(initial=initial))
        for current in (-1, 111, 112):
            self.assertIn(f'data-favorite-food="{current}"', panel(current))
            self.assertIn('data-favorite-foods="111,108,111"', panel(current))
            self.assertIn('data-disliked-foods="109,112"', panel(current))
        self.assertIn('data-favorite-toys="107,97"', panel())
        self.assertIn('data-favorite-toy="90" data-favorite-toy-time="100"', panel())
        self.assertIn('data-disliked-toys="88"', panel())
        self.assertIn('data-favorite-toy="-1"', panel(toy=-1))
        self.assertIn('data-favorite-toy="88"', panel(tail=bytes(16), toy=88))
        self.assertIn('data-favorite-toy="-1"', panel(toy=108))
        self.assertNotIn("data-favorite-toys", panel(tail=bytes(16), toy=108))
        self.assertNotIn("data-disliked-foods", panel(tail=lists + bytes(4)))
        self.assertNotIn("data-favorite-foods", panel(tail=bytes(16)))
        for data in (panel(0), panel(111, lists + dislikes[:-1]), panel(tail=lists[:20]),
                     panel(111, lists + struct.pack("<I", 0xffffffff)), panel(111, lists[:-1])):
            self.assertNotIn("data-favorite-food", data)
            self.assertNotIn("data-favorite-toy", data)
            self.assertNotIn("data-disliked-toys", data)
            self.assertNotIn("data-disliked-foods", data)
            self.assertIn('data-development="1,7,0,4"', data)

    def test_saved_linez_pair_supplies_base_ball_colors_and_size_to_entry_pose(self):
        self.write_entry_animation_fixture()
        cache = b"[Texture List]\n\n[Ballz Info]\n0 0 -1 0 0 2 0 -1\n1 0 -1 0 0 0 0 -1\n"
        delimiter = bytes.fromhex("00 aa cc bb 03")
        prefix = b"pfmagic1\0POD data pfmagic1\0" + cache + delimiter
        self.assertIsNone(matching_saved_appearance(prefix + cache + b"\0"))
        self.assertIsNone(matching_saved_appearance(prefix + cache.replace(b"-1", b"-2") + delimiter))
        saved = matching_saved_appearance(prefix + cache + delimiter)
        self.assertEqual(saved, cache)
        html = entry_pose_view(self.root, ["#112233", "#445566"], 1, 2, 0, saved_appearance=saved)
        svg = ET.fromstring(html[html.index("<svg"):html.index("</svg>") + 6])
        self.assertEqual((svg[0][0].get("fill"), svg[0][0].get("r")), ("#112233", "6"))

    def test_nursery_entry_centers_follow_adopted_count_and_srf_columns(self):
        floors = [200 + i for i in range(128)]
        floors[60] = -5
        srf = struct.pack("<3i", 8, 96, 128) + bytes(96 * 128) + struct.pack("<128i", *floors) + bytes(128 * 4)
        self.module.write_bytes(resource_pe({("SRF", "NURSERY"): srf})[0])
        room = PeFile(self.module)
        for index, count, center in ((0, 1, 512), (0, 2, 362), (1, 2, 662), (1, 3, 362), (2, 3, 662)):
            with self.subTest(index=index, count=count):
                svg = ET.fromstring(entry_center_overlay(room, 1024, 768, index, count))
                columns = []
                for strip in svg:
                    start = int(strip.get("x"))
                    for x in range(start, start + int(strip.get("width"))):
                        self.assertEqual(int(strip.get("y")), max(0, floors[x // 8]) + 40)
                        self.assertEqual(int(strip.get("height")), 41)
                        columns.append(x)
                self.assertEqual(columns, list(range(center - 25, center + 26)))

    def test_room_pose_uses_declared_scales_and_keeps_entry_anchor_across_frames(self):
        self.write_entry_animation_fixture()
        html = entry_pose_view(self.root, ["#112233", "#445566"], 1, 2, 0, room_pose=True, interactive=True)
        defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + len("</defs>")])
        for frame, expected in zip(defs, ((0, 0, 7), (13, 0, 8)), strict=True):
            ball, = list(frame)
            self.assertEqual(ball_circle(ball), expected)
            self.assertEqual(frame.get("data-hit-balls"), f"[[0,{','.join(map(str, expected))}]]")
            self.assertEqual(frame.get("data-hold-center"), ",".join(map(str, expected[:2])))
        floors = [300 + column for column in range(128)]
        srf = struct.pack("<3i", 8, 96, 128) + bytes(96 * 128) + struct.pack("<128i", *floors) + bytes(128 * 4)
        self.module.write_bytes(resource_pe({("SRF", "NURSERY"): srf})[0])
        svg = ET.fromstring(entry_center_overlay(PeFile(self.module), 1024, 768, 1, 2, room_pose=True))
        use = svg.find("use")
        self.assertEqual(use.get("href"), "#" + defs[0].get("id"))
        self.assertEqual(use.get("transform"), "translate(662 442)")
        startup = ET.fromstring(entry_center_overlay(PeFile(self.module), 1024, 768, 1, 2,
                                                     room_pose=True, play_nursery=True))
        self.assertIsNone(startup.find("rect"))
        use = startup.find("use")
        self.assertEqual(use.get("data-first-x"), "637")
        self.assertEqual(use.get("data-floor-cell"), "8")
        self.assertEqual(list(map(int, use.get("data-room-floors").split(","))), floors)
        self.assertEqual(use.get("data-room-materials").split(","), ["0" * 128] * 96)
        self.assertEqual(list(map(int, use.get("data-entry-floors").split(","))),
                         [floors[x // 8] for x in range(637, 688)])

    def test_room_entry_rotation_uses_signed_xz_coefficients_before_centering(self):
        self.assertEqual(entry_trig(-32), (181, -181))
        self.assertEqual(entry_trig(32), (181, 181))
        self.assertEqual(entry_point((7, -17, 34), 256, (entry_trig(32), rotation_coefficients(0))), (28, -17, 19))
        self.assertEqual(entry_point((7, -17, 34), 256, (entry_trig(-32), rotation_coefficients(0))), (-20, -17, 28))
        self.assertEqual(entry_point((7, -17, 34), 256, (entry_trig(0), rotation_coefficients(0))), (7, -17, 34))
        # The after-tilt then turns the point in Y and Z: -13 gives the coefficients (243, -80).
        self.assertEqual(rotation_coefficients(-13), (243, -80))
        self.assertEqual(entry_point((7, -17, 34), 256, (entry_trig(0), rotation_coefficients(-13))), (7, -27, 26))
        self.write_entry_animation_fixture()
        html = entry_pose_view(self.root, ["#112233", "#445566"], 1, 2, 0, room_pose=True, entry_rotation=32)
        defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + len("</defs>")])
        self.assertEqual([ball_circle(frame[0])[0] for frame in defs], [0, 9])
        with self.assertRaisesRegex(AssetError, "between -32 and 32"):
            entry_trig(33)

    def test_after_tilt_leans_an_unturned_model_most_and_a_quarter_turned_one_least(self):
        # XBallz::CalcAfterTilt (VA 0x486fa7): the base -7 less a tenth of the turn's distance from a quarter turn,
        # the turn first brought from -128 to 128 (200 is -56).
        self.assertEqual([after_tilt(yaw) for yaw in (0, 16, 32, -32, 64, -64, 96, 128, -128, 200)],
                         [-13, -11, -10, -10, -7, -7, -10, -13, -13, -7])
        # A facer turned a quarter about the upright axis heads (0, 0, 100) sideways, which adds a quarter turn. A
        # facer only rolled keeps it ahead, and one pitched a quarter points it along the upright axis, which adds
        # nothing.
        self.assertEqual(after_tilt(0, (0x4000, 0)), -7)
        self.assertEqual(after_tilt(64, (0x4000, 0)), -13)
        self.assertEqual([after_tilt(0, words) for words in ((0, 0x40), (0x0040, 0))], [-13, -13])

    def test_room_irises_draw_with_parent_eye_and_clamp_projected_offset(self):
        balls = {0: (1, 10, 20, 9, "white"), 1: (-5, 4, 28, 3, "blue"),
                 2: (2, 40, 50, 7, "white"), 3: (7, 42, 49, 3, "green")}
        shapes = ET.fromstring("<g>" + room_shapes(balls, [], False, [], 1, 2,
                                                  eyes={0: 1, 2: 3}, frame=7) + "</g>")
        self.assertEqual([node.tag for node in shapes], ["path", "clipPath", "g"] * 2)
        for start, half, expected in ((0, "0 9", ("1", "7", "21", "blue")), (3, "2 7", ("3", "41", "47", "green"))):
            eye, clip, group = shapes[start:start+3]
            # The iris lies in a group that names the eye's ball and its half-width, clipped to the eye's drawn pixels.
            self.assertEqual(set(run_pixels(clip[0].get("d"))), set(raster(eye)))
            self.assertEqual((group.get("data-eye"), group.get("clip-path")), (half, f"url(#{clip.get('id')})"))
            (iris,) = group
            self.assertEqual(tuple(iris.get(key) for key in ("data-iris", "cx", "cy", "fill")), expected)
        self.assertNotEqual(shapes[1].get("id"), shapes[4].get("id"))

    def test_saved_eye_pairs_and_gaze_reference_drive_each_room_frame(self):
        self.write_entry_animation_fixture(eyes=True, held=True)
        colors = [f"#{i:02x}0000" for i in range(256)]
        saved = b"[Eyes]\n1 0\n2 3\n[Key Balls]\n0\n1\n2\n"
        def irises(cache):
            html = entry_pose_view(self.root, colors, 1, 2, 0, room_pose=True, interactive=True,
                                   gaze_target=(0, 0), saved_appearance=cache)
            defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + 7])
            return {frame.get("id"): {int(eye[0].get("data-iris")):
                                      (eye.get("clip-path"), eye[0].get("cx"), eye[0].get("cy"))
                                      for eye in frame.findall("g[@data-eye]")} for frame in defs}
        poses = irises(saved)
        self.assertIn("held-reference-0", poses)
        self.assertTrue(all(pair[2][0].endswith("-1)") and pair[3][0].endswith("-0)") for pair in poses.values()))
        self.assertNotEqual(poses, irises(saved.replace(b"1\n2\n", b"1\n0\n")))
        self.assertEqual(irises(saved.replace(b"1 0\n2 3", b"1 1\n2 3")), irises(saved[saved.index(b"[Key Balls]"):]))

    def test_room_look_at_user_centers_both_irises(self):
        balls = {0: (1, 10, 20, 9, "white"), 1: (-5, 4, 28, 3, "blue"),
                 2: (2, 40, 50, 7, "white"), 3: (7, 42, 49, 2, "green")}
        svg = ET.fromstring("<g>" + room_shapes(balls, [], False, [], 1, 2, eyes={0: 1, 2: 3},
                                                look_at_user=True) + "</g>")
        irises = svg.findall("g/circle[@data-iris]")
        self.assertEqual([(c.get("cx"), c.get("cy"), c.get("r")) for c in irises],
                         [("9", "18", "3"), ("39", "48", "2")])
        with self.assertRaisesRegex(AssetError, "--room-pose"):
            write_browser_preview(self.root, self.root / "preview.html", look_at_user=True)

    def test_room_gaze_target_uses_neck_position_and_adds_aim_before_clamping(self):
        offset = gaze_target_offset((34, -42), (19, -11, 40), (8, 6))
        self.assertEqual(offset, (2, -2))
        self.assertEqual(gaze_target_offset((3, -9), (19, -11, 40), (8, 6)), (0, 0))
        balls = {0: (1, 4, 5, 6, "white"), 1: (0, 8, 6, 2, "blue")}
        svg = ET.fromstring("<g>" + room_shapes(balls, [], False, [], 0, 0, eyes={0: 1},
                                                gaze_offset=offset) + "</g>")
        iris = svg.find("g/circle[@data-iris]")
        self.assertEqual((iris.get("cx"), iris.get("cy")), ("6", "5"))
        with self.assertRaisesRegex(AssetError, "single gaze mode"):
            write_browser_preview(self.root, self.root / "preview.html", entry_index=0, room_pose=True,
                                  look_at_user=True, gaze_target=(0, 0))

    def test_room_mouth_polygons_draw_at_last_vertex_in_declared_point_order(self):
        colors = ["#112233", "#994455"]
        appearance = {"polygons": ["0,2,1,3,1,-1,-1,0,-1", "2,4,5,1,0,-1,-1,0,-1"]}
        polygons = base_polygons(appearance, 6, colors)
        balls = {0: (0, 4, 5, 2, colors[0]), 1: (3, 7, 9, 2, colors[0]), 2: (1, 7, 5, 2, colors[0]),
                 3: (2, 4, 9, 2, colors[0]), 4: (1, 10, 5, 2, colors[0]), 5: (2, 10, 9, 2, colors[0])}
        shapes = ET.fromstring("<g>" + room_shapes(balls, [], False, colors, 2, 3, polygons) + "</g>")
        # Both faces complete at ball 1, the last visited, and draw in reverse list order.
        self.assertEqual([shape.get("data-face") for shape in shapes if shape.get("data-face")], ["1", "0"])
        face_one, face_zero = (raster(shape) for shape in shapes if shape.get("data-face"))
        # XDrawLine fills each face between its vertices moved one pixel up and left, both edges included. Face 0,
        # drawn last, covers the column the faces share.
        self.assertEqual(face_zero, {(x, y): colors[1] for x in range(1, 5) for y in range(1, 6)})
        self.assertEqual(face_one, {(x, y): colors[0] for x in range(5, 8) for y in range(1, 6)})
        del balls[3]
        drawn = room_shapes(balls, [], False, colors, 2, 3, polygons)
        self.assertNotIn('data-face="0"', drawn)
        self.assertIn('data-face="1"', drawn)

    def test_saved_mouth_polygons_use_serialized_color_fields_in_room_poses(self):
        colors = ["#112233", "#994455"]
        faces = base_polygons({"polygons": ["3 2 0 1 1 1 1 0 -1 -1"]}, 4, colors)
        self.assertEqual((faces[0].vertices, faces[0].fill), ((3, 2, 0, 1), colors[1]))
        self.write_entry_animation_fixture(linked=True, held=True)
        prefix = b"[Polygons]\n0 1 0 1 1 1 1 0 -1 "
        for outline, expected in ((b"-1", [colors[1]]), (b"2", [])):
            html = entry_pose_view(self.root, colors, 1, 2, 0, room_pose=True, interactive=True,
                                   saved_appearance=prefix + outline)
            defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + 7])
            self.assertTrue(any(frame.get("id").startswith("held-") for frame in defs))
            # The repeated vertex completes the face at the first ball drawn, so in some frames the second ball
            # covers all of it.
            self.assertEqual({color for frame in defs for node in frame if node.get("data-face")
                              for color in raster(node).values()}, set(expected))

    def test_room_tears_follow_parent_rotation_and_runtime_sizes(self):
        parent = {"position": [1, 3, -5], "words": [0x4040, 0x00c0]}
        self.assertEqual(attached_position(parent, (2, 3, 7)), (-2, 1, -12))
        self.write_entry_animation_fixture(tears=True)
        colors = ["#112233", "#445566", "#6789ad"]
        for level, radii in ((0, []), (50, [2, 2, 2, 2, 3, 3]), (100, [4, 4, 5, 5, 6, 6])):
            with self.subTest(level=level):
                html = entry_pose_view(self.root, colors, 1, 2, 0, room_pose=True, tear_level=level)
                defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + len("</defs>")])
                for frame in defs:
                    balls = [ball_circle(node)[2] for node in frame.findall("*[@data-ball]")
                             if set(raster(node).values()) == {colors[2]}]
                    self.assertEqual(sorted(balls), radii)
                    self.assertEqual(len(frame.findall("*[@data-line]")), int(level > 0))
        with self.assertRaisesRegex(AssetError, "multiple of ten"):
            entry_pose_view(self.root, colors, 1, 2, 0, room_pose=True, tear_level=15)

    def test_saved_tear_attachments_use_saved_palette_with_native_welling_sizes(self):
        self.write_entry_animation_fixture(tears=True, held=True)
        colors = ["#112233", "#445566", "#6789ad", "#abcdef"]
        rows = ["0 0 0 0 3 0 0 0 0 -1 100 8 1 -1 -1"] * 12
        # The tears lie in front of their parent and apart from each other.
        rows += [f"0 {slot * 40} 2 -3 3 0 0 0 0 -1 100 8 {4 if slot < 3 else 5} -1 -1" for slot in range(6)]
        saved = ("[Add Ball]\n" + "\n".join(rows)).encode()
        for cache, color in ((saved, colors[3]), (saved[:-2] + b"0", colors[2])):
            html = entry_pose_view(self.root, colors, 1, 2, 0, room_pose=True, interactive=True,
                                   tear_level=50, saved_appearance=cache)
            defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + 7])
            self.assertTrue(any(frame.get("id").startswith("held-") for frame in defs))
            for frame in defs:
                tears = [node for node in frame.findall("*[@data-ball]") if int(node.get("data-ball")) >= 14]
                self.assertEqual(sorted(ball_circle(node)[2] for node in tears), [2, 2, 2, 2, 3, 3])
                self.assertEqual({color for node in tears for color in raster(node).values()}, {color})

    def test_default_attachment_group_draws_and_picks_only_active_unomitted_balls(self):
        self.write_entry_animation_fixture(held=True)
        # Ball 2 belongs to group 1 and ball 5 is omitted. Ball 4 names a missing
        # bitmap. CleanupTextureInfo clears its texture and keeps its fill (0x4b8811).
        rows = [f"0 {x} 4 0 {color} 0 0 0 0 -1 16 8 {group} {texture} -1"
                for x, color, group, texture in ((0, 2, 1, -1), (20, 2, 0, -1), (60, 10, 0, 0), (100, 2, 0, -1))]
        cache = ("[Texture List]\n\\art\\missing.bmp 0\n[Add Ball]\n"
                 + "\n".join(rows) + "\n[Omissions]\n1\n5\n").encode()
        colors = [f"#{i:02x}0000" for i in range(11)]
        html = entry_pose_view(self.root, colors, 1, 2, 0, room_pose=True, interactive=True, saved_appearance=cache)
        defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + 7])
        self.assertTrue(any(frame.get("id").startswith("held-") for frame in defs))
        for frame in defs:
            self.assertEqual(sorted(row[0] for row in json.loads(frame.get("data-hit-balls"))), [0, 3, 4])
            balls = {int(node.get("data-ball")): node for node in frame.findall("*[@data-ball]")}
            self.assertEqual(set(balls), {0, 3, 4})
            for index, color in ((3, 2), (4, 10)):
                self.assertEqual(ball_circle(balls[index])[2], 8)
                self.assertEqual(set(raster(balls[index]).values()), {colors[color]})

    def test_attachment_size_reference_uses_current_hidden_ball_before_clamping(self):
        self.write_entry_animation_fixture()
        # Omitted base ball 0 has a dynamic half-width of 7 then 8. At scale 256
        # the size-reference offset is in radius units, including negative offsets.
        cache = (b"[Omissions]\n0\n[Add Ball]\n"
                 b"1 0 0 0 2 0 0 0 0 -1 -3 8 0 -1 0\n"
                 b"1 0 0 0 2 0 0 0 0 -1 100 8 0 -1 0\n"
                 b"1 0 0 0 2 0 0 0 0 -1 0 8 0 -1 0\n")
        html = entry_pose_view(self.root, ["#112233", "#445566", "#abcdef"], 1, 2, 0,
                               room_pose=True, interactive=True, saved_appearance=cache)
        defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + 7])
        for frame, size in zip(defs, [7, 8], strict=True):
            radii = {row[0]: row[3] for row in json.loads(frame.get("data-hit-balls"))}
            self.assertNotIn(0, radii)
            self.assertEqual([radii[i] for i in (2, 3, 4)], [size - 3, 64, size])

    def test_saved_base_ball_projection_follows_moves_and_skips_added_endpoints(self):
        self.write_entry_animation_fixture(moves=True)
        cache = (b"[Add Ball]\n0 0 0 0 0 0 0 0 0 -1 8 0 0 -1 -1\n"
                 b"[Project Ball]\n0 2 250\n1 0 50\n1 0 -50\n")
        html = entry_pose_view(self.root, ["#112233", "#445566"], 1, 2, 0, room_pose=True,
                               saved_appearance=cache)
        svg = ET.fromstring(html[html.index("<svg"):html.index("</svg>") + 6])
        # Anchor x=3. Moved x=206/240 becomes 104/121, then -47/-56.
        self.assertEqual([int(frame[0].get("cx")) for frame in svg], [-47, -56])

    def test_baby_appearance_moves_replace_master_and_accumulate_in_rotated_frame(self):
        raw = [{"position": [32767, 20, 30], "words": [0, 0]}, {"position": [9, 8, 7], "words": [0x4000, 0]}]
        moves = [{"target": 0, "reference": 1, "offset": [0, 0, 2]},
                 {"target": 0, "reference": 0, "offset": [1, -2, 3]}]
        moved = moved_pose_balls(raw, moves)
        self.assertEqual(moved[0]["position"], (-32766, 18, 33))
        self.assertEqual(raw[0]["position"], [32767, 20, 30])
        self.assertEqual(moved[1], raw[1])
        self.write_entry_animation_fixture(moves=True)
        html = entry_pose_view(self.root, ["#112233", "#445566"], 1, 2, 0, room_pose=True)
        svg = ET.fromstring(html[html.index("<svg"):html.index("</svg>") + 6])
        # The appearance offsets the target by x=248 after its ten-unit XY turn.
        self.assertEqual([frame[0].get("cx") for frame in svg], ["206", "240"])

    def test_saved_omissions_replace_master_visibility_for_rendering_and_picking(self):
        self.write_entry_animation_fixture(held=True)
        for section, visible in ((b"[Omissions]\n0\n", 1), (b"[Omissions]\n0\n2\n", 0)):
            with self.subTest(section=section):
                html = entry_pose_view(self.root, ["#112233", "#445566"], 1, 2, 0, room_pose=True,
                                       interactive=True, saved_appearance=section)
                svg = ET.fromstring(html[html.index("<svg"):html.index("</svg>") + 6])
                self.assertTrue(all([node.get("data-ball") for node in frame] == [str(visible)] for frame in svg))
                defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + 7])
                self.assertTrue(any(frame.get("id").startswith("held-") for frame in defs))
                for frame in defs:
                    self.assertEqual([row[0] for row in json.loads(frame.get("data-hit-balls"))], [visible])

    def test_saved_scales_set_room_projection_hit_radii_and_small_ball_visibility(self):
        self.write_entry_animation_fixture()

        def hit_frames(section):
            html = entry_pose_view(self.root, ["#112233", "#445566"], 1, 2, 0, room_pose=True,
                                   interactive=True, saved_appearance=section)
            defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + 7])
            return [json.loads(frame.get("data-hit-balls")) for frame in defs]

        hits = hit_frames(b"[Default Scales]\n256\n128\n")
        self.assertEqual([frame[0][1] for frame in hits[:2]], [0, 34])
        self.assertEqual([frame[0][3] for frame in hits[:2]], [3, 4])
        scale = b"[Omissions]\n[Default Scales]\n256\n32\n[Draw Small Balls]\n"
        self.assertEqual(sorted(hit[0] for hit in hit_frames(scale + b"1")[0]), [0, 1])
        self.assertEqual([hit[0] for hit in hit_frames(scale + b"0")[0]], [1])
        self.assertEqual(hit_frames(b"[Default Scales]\n256\nbad\n"), hit_frames(b""))

    def test_saved_move_rows_override_sample_eye_and_head_offsets(self):
        self.write_entry_animation_fixture(moves=True)
        colors = ["#112233", "#445566"]

        def frame_centers(rows):
            html = entry_pose_view(self.root, colors, 1, 2, 0, room_pose=True, saved_appearance=rows)
            svg = ET.fromstring(html[html.index("<svg"):html.index("</svg>") + 6])
            return [int(frame[0].get("cx")) for frame in svg]

        # Offsets are applied before projection. The authored target rotates about Z,
        # leaving zero-offset frames unchanged and turning a 256-unit X move into 248.
        self.assertEqual(frame_centers(b"[Move]\n0 0 0 0 0\n"), [-42, -8])
        self.assertEqual(frame_centers(b"[Move]\n0 256 0 0 0\n0 256 0 0 0\n"), [454, 488])
        self.assertEqual(frame_centers(b"[Move]\n0 256 0 0 99\n"), [206, 240])

    def test_saved_linez_replace_connections_and_select_endpoint_draw_order(self):
        self.write_entry_animation_fixture(linked=True)

        def first_frame(rows):
            html = entry_pose_view(self.root, ["#112233", "#445566"], 1, 2, 0,
                                   room_pose=True, saved_appearance=rows)
            defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + 7])
            return list(defs[0])

        rows = b"[Draw Linez Before Ballz]\n1\n[Linez]\n0 1 -1 -2 0 0 75 95 1 0\n"
        shapes = first_frame(rows)
        # The deeper ball 1 draws first, and the mode-0 line before it.
        self.assertEqual([node.get("data-line") or node.get("data-ball") for node in shapes], ["0 1", "1", "0"])
        self.assertEqual(set(raster(shapes[0]).values()), {"#112233"})
        self.assertEqual(first_frame(rows.replace(b"75 95 1 0", b"75 95 1 4"))[0].get("data-line"), "1 0")
        self.assertEqual([node.get("data-ball") for node in first_frame(b"[Linez]\n")], ["1", "0"])

    def test_room_pose_base_lines_use_endpoint_color_width_and_draw_order(self):
        self.write_entry_animation_fixture(linked=True)
        html = entry_pose_view(self.root, ["#112233", "#445566"], 1, 2, 0, room_pose=True)
        defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + len("</defs>")])
        # In the second frame the two balls cover the whole line.
        self.assertEqual([[shape.get("data-line") or shape.get("data-ball") for shape in frame] for frame in defs],
                         [["1 0", "1", "0"], ["1", "0"]])
        self.assertEqual(set(raster(defs[0][0]).values()), {"#112233"})
        balls = {0: (4, 0, 0, 4, "#123456"), 1: (-2, 10, 0, 2, "#234567")}
        line = PoseLine(0, 1, -2, 100, 50)
        (first, pixels), *rest = room_primitives(balls, [line], True, [], 0, 0)
        self.assertEqual([first] + [attribute for attribute, _ in rest],
                         ['data-line="0 1"', 'data-ball="1"', 'data-ball="0"'])
        # The quadrilateral (-1,2) (-1,-4) (9,-1) (9,-1) takes ball 1's color.
        self.assertEqual(set(pixels.values()), {"#234567"})
        self.assertTrue({(-1, y) for y in range(-4, 3)} | {(9, -1)} <= set(pixels))
        self.assertEqual((min(pixels)[0], max(pixels)[0]), (-1, 9))

    def test_mixed_saved_line_modes_draw_once_in_endpoint_visit_order(self):
        fills = ["zero", "both", "start", "end", "default"]
        lines = [PoseLine(0, 1, i, 100, 100, mode) for i, mode in enumerate((0, 1, 2, 3, -1))]
        for start_z, before, expected in (
            (0, False, ["zero", "a", "start", "b", "default", "end", "both"]),
            (2, False, ["zero", "b", "end", "a", "default", "start", "both"]),
            (0, True, ["default", "zero", "a", "start", "b", "end", "both"]),
        ):
            balls = {0: (start_z, 0, 0, 5, "a"), 1: (1, 10, 0, 5, "b")}
            primitives = room_primitives(balls, lines, before, fills, 0, 0)
            self.assertEqual([next(iter(pixels.values())) for _, pixels in primitives], expected)

    def test_what_is_drawn_after_a_ball_lies_in_a_group_that_drawn_again_gives_the_original_order(self):
        # Balls 0 to 3 are the corners of a face, drawn in that order, and ball 4 is an eye in front of them with its
        # iris, ball 5. The face is complete at ball 3. One line of ball 3 is drawn before the ball and the other after
        # it. The high chair's tray is drawn after a ball and the faces it completes and before the lines that follow
        # that ball (babyz/kitchen.md#high-chairs).
        colors = ["#aa0000", "#00bb00", "#0000cc"]
        balls = {0: (0, 0, 0, 3, "#111111"), 1: (1, 20, 0, 3, "#222222"), 2: (2, 20, 20, 3, "#333333"),
                 3: (3, 0, 20, 3, "#444444"), 4: (4, 0, 40, 4, "white"), 5: (5, 1, 41, 1, "blue")}
        lines = [PoseLine(3, 4, 0, 100, 100, 0), PoseLine(0, 3, 1, 100, 100, 1)]
        polygons = base_polygons({"polygons": ["0,1,2,3,2,-1,-1,0,-1"]}, 6, colors)
        drawn = lambda **options: room_shapes(balls, lines, False, colors, 0, 0, polygons, eyes={4: 5}, **options)
        plain, split = drawn(), drawn(over=(3, "front"))
        # The group adds its two tags and nothing else.
        self.assertTrue(split.endswith("</g>"))
        self.assertEqual(split.replace('<g id="front">', "")[:-len("</g>")], plain)

        def name(node):
            return next((f"{key} {node.get('data-' + key)}" for key in ("ball", "line", "face", "eye")
                         if node.get("data-" + key) is not None), node.tag)

        *below, front = ET.fromstring("<g>" + split + "</g>")
        self.assertEqual(front.get("id"), "front")
        self.assertEqual([name(node) for node in below], ["ball 0", "ball 1", "ball 2", "line 3 4", "ball 3", "face 0"])
        self.assertEqual([name(node) for node in front], ["line 0 3", "ball 4", "clipPath", "eye 4 4"])

        def picture(nodes):
            return {point: color for node in nodes if node.tag != "clipPath" for point, color in raster(node).items()}

        # Something drawn at that point of the order covers what was drawn before it and lies under the rest. A page
        # that draws the whole picture, that thing and then the group again shows the same pixels.
        tray = {(x, y): "tray" for x in range(-6, 26) for y in range(10, 30)}
        items = room_primitives(balls, lines, False, colors, 0, 0, polygons, eyes={4: 5}, split=3)
        at = items.index(None)
        original = {}
        for item in items[:at]:
            original.update(item[1])
        original.update(tray)
        for item in items[at + 1:]:
            if isinstance(item, tuple):
                original.update(item[1])
        self.assertEqual({**picture([*below, *front]), **tray, **picture(front)}, original)
        # The line drawn after ball 3 crosses that thing and the line drawn before the ball does not.
        self.assertEqual({original[-1, y] for y in (15, 25)}, {colors[1], "tray"})
        # The last ball drawn is followed by nothing. An iris and a ball that is not drawn are followed by no group.
        self.assertEqual(drawn(over=(4, "front")), plain + '<g id="front"></g>')
        self.assertEqual([drawn(over=(5, "front")), drawn(over=(9, "front"))], [plain, plain])

    def test_the_outline_marks_the_first_and_the_last_pixel_of_every_run_of_rows_and_columns(self):
        # Each drawing shows the pixels the outline takes as # and its other pixels as o.
        # XDrawPort::XCopyBitsWithOutline walks the rows from the bottom one, each from the left, and then the columns
        # from the left one, each from the bottom, and does not start again where a row or a column ends (Babyz.exe VA
        # 0x478f62, babyz/live-drawing.md#the-outline-around-the-baby). So a run at the left edge starts only if the row
        # below does not end drawn, a run at the bottom edge only if the column to its left does not, and a run that
        # reaches the right or the top edge has no end.
        def cells(drawing, kinds, dx=0, dy=0):
            return {(x + dx, y + dy) for y, row in enumerate(drawing.split()) for x, cell in enumerate(row)
                    if cell in kinds}

        for name, drawing in {
            "a shape with a hole": ".......  .#####.  .#o#o#.  .##.##.  .#o#o#.  .#####.  .......",
            "runs of one pixel": ".........  ...#...#.  ..#o#....  .#ooo#...  ..#o#....  ...#.....  .........",
            "two separate shapes": ".........  .###.###.  .#o#.#o#.  .###.###.  .........",
            "a drawing that fills its rectangle": "ooo  ooo  #oo",
            "runs that touch every edge": "o##.#  #...#  #.##o  ....#  ##..#",
            "runs that reach the right and the top edge": "o#..  ####  ..##",
            "runs that start at the left edge": "##.  o#.  #o#  ##.",
        }.items():
            rows = drawing.split()
            # The frame rectangle lies anywhere about the model origin.
            for dx, dy in ((0, 0), (-7, 5)):
                with self.subTest(drawing=name, moved=(dx, dy)):
                    rectangle = (dx, dy, dx + len(rows[0]), dy + len(rows))
                    self.assertEqual(outline_pixels(cells(drawing, "#o", dx, dy), rectangle),
                                     cells(drawing, "#", dx, dy))
        # XDrawPort::XCopyBitsWithOutlineAndMask leaves a run's start unmarked on a pixel of the part copied before, and
        # a run's end unmarked when a pixel of that part follows it (VA 0x4794d4). Each pair is the first part and the
        # second, which shows the pixels its outline takes as #.
        for name, (first, second) in {
            "a second part that overlaps the first": (
                "..........  .ooooo....  .ooooo....  .ooooo....  .ooooo....  ..........  ..........",
                "..........  ..........  ..........  ...ooo###.  ...ooooo#.  ...######.  .........."),
            "a second part that touches the first": (
                "........  .ooo....  .ooo....  .ooo....  ........",
                "........  ....###.  ....#o#.  ....###.  ........"),
            "a second part inside the first": (
                ".......  .ooooo.  .ooooo.  .ooooo.  .ooooo.  .ooooo.  .......",
                ".......  .......  ..ooo..  ..ooo..  ..ooo..  .......  ......."),
            "a second part that ends where the first does": (
                ".....  .ooo.  .ooo.  .ooo.  .....",
                ".....  .....  ..o#.  .....  ....."),
        }.items():
            with self.subTest(drawing=name):
                rows = second.split()
                rectangle = (0, 0, len(rows[0]), len(rows))
                self.assertEqual(outline_pixels(cells(second, "#o"), rectangle, cells(first, "o")),
                                 cells(second, "#"))

    def test_room_shapes_end_with_the_outline_of_their_whole_shape_over_its_irises(self):
        colors = [f"#{index:02x}{index:02x}{index:02x}" for index in range(256)]
        # Two balls that overlap, a third apart from them and an eye below them. The eye's iris lies 8 pixels to its
        # right and is held at 3, half the eye's half-width, where its circle of radius 4 reaches over the eye's right
        # edge. A ball of half-width h spans the 2h - 1 columns and rows from h before its center.
        balls = {0: (0, 0, 0, 10, colors[40]), 1: (1, 12, 0, 10, colors[50]), 2: (2, 60, 0, 5, colors[60]),
                 3: (3, 0, 40, 6, colors[70]), 4: (4, 8, 40, 4, colors[200])}
        plain = room_shapes(balls, [], False, colors, 0, 0, eyes={3: 4})
        drawn = room_shapes(balls, [], False, colors, 0, 0, eyes={3: 4}, outline=True)
        # The outline is one more primitive in palette color 244. It follows the others, which stay as they are, so it
        # also covers the iris.
        self.assertTrue(drawn.startswith(plain))
        outline = ET.fromstring(drawn[len(plain):])
        self.assertEqual((outline.tag, outline.get("data-outline"), outline.get("fill")), ("path", "", colors[244]))
        shapes = ET.fromstring("<g>" + drawn + "</g>")
        self.assertEqual([node.tag for node in shapes][-3:], ["clipPath", "g", "path"])
        # It holds every pixel of the shape that has none of the shape to one of its sides: the ends of the joined
        # balls' middle row and of the third ball's, and not where one of the joined balls ends inside the other.
        whole, marked = set(raster(ET.fromstring("<g>" + plain + "</g>"))), set(raster(outline))
        self.assertEqual(marked, {(x, y) for x, y in whole
                                  if {(x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)} - whole})
        self.assertLessEqual({(-10, -1), (20, -1), (55, -1), (63, -1), (59, -5), (59, 3)}, marked)
        self.assertFalse({(8, -1), (2, -1), (-1, -1), (59, -1)} & marked)
        self.assertFalse({(21, -1), (54, -1)} & whole)
        # The iris's circle, of radius 4 about (3, 40), covers the right end of the eye's middle row, which the outline
        # takes.
        iris = shapes.find("g/circle[@data-iris]")
        self.assertEqual((iris.get("cx"), iris.get("cy"), iris.get("r")), ("3", "40", "4"))
        eye = set(run_pixels(shapes.find("clipPath/path").get("d")))
        self.assertIn((4, 39), eye & marked)
        # A palette without the outline's color, as an authored one of a few colors, gives no outline.
        self.assertEqual(room_shapes(balls, [], False, colors[:244], 0, 0, eyes={3: 4}, outline=True), plain)

    def test_a_parted_drawing_is_outlined_in_two_the_first_part_alone_and_the_second_where_the_first_is_not(self):
        colors = [f"#{index:02x}{index:02x}{index:02x}" for index in range(256)]
        # Ball 0 is drawn first and the drawing is parted after it, as the high chair's tray parts the seated baby's
        # (XBallz::HandleOutlineDraw, Babyz.exe VA 0x48c1db). Ball 1 touches ball 0 without covering any of it, and
        # ball 2 lies over ball 0's lower edge.
        balls = {0: (0, 0, 0, 10, colors[40]), 1: (1, 19, 0, 10, colors[50]), 2: (2, -4, 12, 10, colors[60])}
        drawn = lambda **options: ET.fromstring(
            "<g>" + room_shapes(balls, [], False, colors, 0, 0, outline=True, **options) + "</g>")
        name = lambda node: node.get("id") or next(f"{key[5:]} {value}".strip() for key, value in node.attrib.items()
                                                   if key.startswith("data-"))
        whole, parted = drawn(), drawn(over=(0, "front"))
        # Each part ends with its outline. The group stays the last shape, so a page can draw it again on top.
        self.assertEqual([name(node) for node in whole], ["ball 0", "ball 1", "ball 2", "outline"])
        self.assertEqual([name(node) for node in parted], ["ball 0", "outline", "front"])
        self.assertEqual([name(node) for node in parted[-1]], ["ball 1", "ball 2", "outline"])
        # The first part is all of ball 0, with what ball 2 covers of it, and the frame rectangle is the balls' squares
        # widened by five pixels.
        ball, _, *rest = room_primitives(balls, [], False, colors, 0, 0, split=0)
        first, second = set(ball[1]), {point for _, pixels in rest for point in pixels}
        marks = [set(raster(parted[1])), set(raster(parted[-1][-1]))]
        rectangle = (-19, -15, 34, 27)
        self.assertEqual(marks, [outline_pixels(first, rectangle), outline_pixels(second, rectangle, first)])
        # Where balls 0 and 1 touch, each part ends in the outline's color. Drawn in one piece they have none between
        # them.
        self.assertIn((8, -1), marks[0])
        self.assertIn((9, -1), marks[1])
        self.assertFalse({(8, -1), (9, -1)} & set(raster(whole[-1])))
        # The top of ball 2 lies on the first part and takes no outline. Its bottom, below the first part, takes one.
        self.assertIn((-5, 2), second - marks[1])
        self.assertIn((-5, 20), marks[1])
        # The second part lies over the first part's outline, as the original copies one part after the other.
        picture = {**raster(parted[0]), **raster(parted[1]), **raster(parted[-1])}
        self.assertEqual({point for point, color in picture.items() if color == colors[244]},
                         (marks[0] - second) | marks[1])

    def test_baby_alignment_uses_raw_xz_direction_and_native_distance_threshold(self):
        header, _ = self.two_ball_pose()
        struct.pack_into("<H", header, 6, 82)
        struct.pack_into("<I", header, 0xd70, 6)
        frame = bytearray(14 + 10 * 82 + 2)
        struct.pack_into("<3h", frame, 14 + 10 * 81, 5, 400, 7)
        for dx, dz, expected in ((0, 0, None), (10, 19, None), (10, 20, 45), (0, -24, -64), (-32, 0, 128)):
            struct.pack_into("<3h", frame, 14 + 10 * 4, dx + 5, -800, dz + 7)
            group = decode_baby_animation_group(header, struct.pack("<IH", 6 + len(frame), 14) + frame, 0)
            self.assertEqual(group["frames"][0]["alignment"], expected)

    def test_baby_animation_uses_group_relative_offsets_and_signed_size_changes(self):
        header, stock = self.two_ball_pose()
        first = bytearray(stock[11:])
        second = bytearray(first)
        struct.pack_into("<H", first, 12, 1)
        struct.pack_into("<H", second, 12, 0)
        struct.pack_into("<h", second, 14, -42)
        first[-2:] = struct.pack("<3h", 1, 1, -5)
        # The BHD indexes global frames. Offsets for group one start over in BABY1.
        header.extend(struct.pack("<2I", 9, 9 + len(first)))
        struct.pack_into("<I", header, 12, 3)
        struct.pack_into("<3h", header, 0x1b6, 2, 1, 3)
        data = struct.pack("<IH", 9 + len(first) + len(second), 14) + bytes(3) + first + second
        lib = self.root / "Resource/BabyzRez.dll"
        lib.write_bytes(resource_pe({("BHD", "BABY"): bytes(header), ("BDT", "BABY1"): data})[0])
        self.module.write_bytes(resource_pe({("BMP", "NURSERY"): backdrop()})[0])
        group = nursery_inventory(self.root, baby_animation=1)["babyAnimation"]
        self.assertEqual((group["resource"], group["group"], group["firstFrame"], group["frameCount"]),
                         ("BABY1", 1, 1, 3))
        one, two = group["frames"]
        self.assertEqual((one["offset"], one["flags"], one["sizeChanges"]), (9, 1, [{"ball": 1, "delta": -5}]))
        self.assertEqual((two["offset"], two["flags"], two["sizeChanges"]), (9 + len(first), 0, []))
        self.assertEqual(two["balls"][0]["position"], [-42, 4, -1])
        invalid = bytearray(data)
        struct.pack_into("<h", invalid, 9 + len(first) - 4, 2)
        with self.assertRaisesRegex(AssetError, "missing ball"):
            decode_animation_group(header, invalid, 1)
        struct.pack_into("<I", header, 0xd78, 8)
        with self.assertRaisesRegex(AssetError, "length or offset"):
            decode_animation_group(header, data, 1)

    def test_milk_materials_resolve_room_palette_and_line_endpoints(self):
        header, data = self.two_ball_pose()
        lnz = b"""[Num Ballz]
2
[Default Scales]
130
160
[Omissions]
0
[Draw Linez Before Ballz]
0
[Ballz Info]
0, 1, -1, 0, 2, -3, 8, -1
1, -1, 0, -1, 1, 4, 9, -1
[Linez]
1, 0, 2, -1, -1, 0, 90, 65, 1
1, 0, 0, -2, 0, -1, 100, 100, 0
"""
        lib = self.root / "Resource/BabyzRez.dll"
        resources = {("LNZ", "MILK"): lnz, ("BDT", "MILK0"): data, ("BHD", "MILK"): bytes(header)}
        lib.write_bytes(resource_pe(resources)[0])
        self.module.write_bytes(resource_pe({("BMP", "NURSERY"): backdrop()})[0])
        report = nursery_inventory(self.root, include_milk_materials=True)["milkMaterials"]
        dark = {"index": 0, "rgb": "#112233"}
        light = {"index": 1, "rgb": "#445566"}
        self.assertEqual(report["scales"], {"points": 130, "balls": 160})
        self.assertEqual(report["restingFrame"], {"ballHalfWidths": [2, 7], "boundsLTRB": [-16, -14, 8, 10],
                                                 "ballOffsetsFromDrawTopLeft": [[18, 19], [12, 12]]})
        # The roll turns (-5, 2) to (2, 5) and (1, -4) to (-4, -1). The after-tilt of a resting toy, -13 without a
        # facer, then turns Y and Z by (243, -80): (5, -1) to (5, 0) and (-1, 3) to (-2, 2).
        self.assertEqual(report["restingModelPose"], {"rotationXYZ": [0, 0, 64], "tilt": -13, "points": [
            {"baseXYZ": [-8, 4, -1], "scaledXYZ": [-5, 2, -1], "restingXYZ": [2, 5, 0]},
            {"baseXYZ": [3, -6, 7], "scaledXYZ": [1, -4, 3], "restingXYZ": [-4, -2, 2]},
        ]})
        self.assertEqual(report["actorTilt"], {"base": -7, "referenceBall": -1})
        self.assertFalse(report["drawLinesBeforeBalls"])
        self.assertEqual(report["balls"][0], {"baseSize": 12, "sizeDifference": -3, "omitted": True,
                         "fill": dark, "outlineColor": light, "speckleColor": None, "fuzz": 0,
                         "outline": 2, "group": 8, "texture": -1})
        self.assertEqual(report["balls"][1]["speckleColor"], dark)
        self.assertEqual(report["lines"][0], {"start": 1, "end": 0, "fuzz": 2, "fillIndex": -1, "fill": light,
                         "inheritsFromBall": 1, "leftColor": None, "rightColor": dark,
                         "startWidthPercent": 90, "endWidthPercent": 65, "fullOutline": 1})
        self.assertEqual(report["lines"][1]["fill"], dark)
        resources["LNZ", "MILK"] = lnz.replace(b"1, 0, 2, -1", b"2, 0, 2, -1")
        lib.write_bytes(resource_pe(resources)[0])
        with self.assertRaisesRegex(AssetError, "missing ball"):
            nursery_inventory(self.root, include_milk_materials=True)

    def test_milk_local_pose_uses_signed_products_and_short_frame_storage(self):
        pose = {"balls": [{"position": [-32768, 32767, -32768]}]}
        # 0x20000 makes the first product wrap to zero and the other axis wrap to -131072.
        self.assertEqual(resting_milk_points(pose, 0x20000)[0]["scaledXYZ"], [0, -512, 0])
        self.assertEqual(resting_milk_points(pose, 256)[0]["restingXYZ"], [32767, -32768, -32768])

    def test_filmstrip_records_keep_room_coordinates_and_source_offsets(self):
        header = struct.pack("<I4H", 101, 2, 3, 1, 0)
        for x, offset in ((10, 0), (12, 4)):
            header += struct.pack("<4h8x16sII", x, 7, x + 3, 8, b"Mobile", 6, offset)
        image, _ = resource_pe({
            ("BMP", "NURSERY"): backdrop(), ("FLH", "MOBILE"): header,
            ("FLM", "MOBILE"): bytes([3, 4, 5, 0, 6, 7, 8, 0]),
        })
        self.module.write_bytes(image)
        records = nursery_inventory(self.root)["room"]["resources"]
        film = next(record["filmstrip"] for record in records if record["type"] == "FLH")
        self.assertEqual((film["version"], film["maxWidth"], film["maxHeight"]), (101, 3, 1))
        self.assertEqual(film["frames"], [
            {"name": "Mobile", "left": x, "top": 7, "right": x + 3, "bottom": 8,
             "stride": 4, "offset": offset, "flags": 6} for x, offset in ((10, 0), (12, 4))
        ])
