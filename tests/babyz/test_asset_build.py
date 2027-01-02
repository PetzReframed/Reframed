"""Rebuild a small authored asset tree without consulting an installed game."""

from hashlib import sha256
import json
import os
from pathlib import Path
from struct import pack
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from tests.babyz.baby_fixture import authored_save
from tests.babyz.test_nursery_props import bitmap
from tests.petz.fixtures.resource_pe import resource_pe
from tests.petz.test_native_cursor_frame import mono_cursor
from tests.shared.scp_fixture import descriptors
from tools.babyz.assets.build import reconstruct, source_directory
from tools.babyz.assets.tree import extract
from tools.babyz.house_browser import adoption_certificate, support_hand
from tools.babyz.nursery_browser import saved_baby_identity
from tools.babyz.program import script_source
from tools.petz.assets.kinds import _graphics, sounds


class AssetBuildTests(unittest.TestCase):
    def test_modules_program_and_plain_data_without_an_installation(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            game, tree, output = root / "game", root / "tree", root / "built"
            image = bitmap(3, 2, [b"abc", b"def"])
            room = resource_pe({("BMP", "NURSERY"): image})[0]
            pledge = "A pledge for %s"
            strings = bytes(11 * 2) + pack("<H", len(pledge)) + pledge.encode("utf-16-le") + bytes(4 * 2)
            resources = {(2, 227): image[14:], (2, 511): image[14:], (6, 492): strings}
            petting_ids = (1000, 1002, 1006, *range(1120, 1124), *range(1140, 1147), 1200, 1204)
            grips = (1001, 1004, 1005, *range(1040, 1045), *range(1060, 1063), *range(1080, 1083),
                     *range(1160, 1163), *range(1180, 1183))
            numbers = (*range(1240, 1244), *petting_ids, *grips)
            hotspots = {n: (i % 16, i // 16 + 3) for i, n in enumerate(numbers)}
            for index, number in enumerate(numbers):
                member = len(numbers) - index
                data = pack("<HH", *hotspots[number]) + mono_cursor()[4:]
                resources[1, member] = data
                resources[12, number] = pack("<7HIH", 0, 2, 1, 32, 64, 1, 1, len(data), member)
            rows = []
            for name, folder, data in (
                ("Babyz.exe", "program", resource_pe(resources)[0] + descriptors()),
                ("Resource/Area/Nursery.env", "rooms/Nursery", room),
                ("baby.dat", "adoption/baby.txt", b"choices\r\n"),
            ):
                path = game / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(data)
                rows.append(dict(install=name, tree=folder, size=len(data), sha256=sha256(data).hexdigest()))
            # A refresh must keep the project arrangement even with a same-named installed record.
            record = "Resource/Songz/Record.mid"
            song = b"MThd" + b"CC0-1.0"
            (game / "Resource/Songz").mkdir()
            (game / record).write_bytes(b"other arrangement")
            (root / "songs").mkdir()
            (root / "songs/Record.mid").write_bytes(song)
            rows.append(dict(install=record, tree="songs/Record.mid", origin="reframed", size=len(song),
                             sha256=sha256(song).hexdigest()))
            baby = authored_save()
            filename = f"{saved_baby_identity(baby)[0]}.baby"
            (game / filename).write_bytes(baby)
            with (patch("tools.babyz.assets.tree.stock", return_value=rows),
                  patch("tools.babyz.assets.source.REFRAMED", root),
                  patch.dict(os.environ, PETZ_JXL_TOOLS="", PETZ_FLAC_TOOLS="", PETZ_JXL_ENCODER="vendored",
                             PETZ_FLAC_ENCODER="own"),
                  patch.object(_graphics, "_game_palette", None), patch.object(sounds, "_table", None)):
                manifest = extract(game, tree)
                self.assertEqual(manifest["files"][-1]["origin"], "reframed")
                self.assertEqual((tree / "songs/Record.mid").read_bytes(), song)
                self.assertEqual((game / record).read_bytes(), b"other arrangement")
            self.assertFalse((root / "shared").exists())
            self.assertFalse((tree / "program/pe").exists())
            self.assertTrue((tree / "rooms/Nursery/bitmaps/NURSERY.jxl").is_file())
            with (patch("tools.babyz.assets.build.stock", return_value=rows),
                  patch("tools.babyz.assets.build.BOOK_BITMAPS", (227,))):
                self.assertEqual(reconstruct(tree, game_dir=game), 4)
                hand = support_hand(game)
                frames = json.loads(hand.split(">", 1)[1].split("<", 1)[0])
                self.assertEqual([(f["x"], f["y"]) for f in frames], [hotspots[n] for n in range(1240, 1244)])
                self.assertTrue(all(f["src"].startswith("data:image/png;base64,") for f in frames))
                petting = json.loads(hand.split('id="babyz-petting-hand">')[1].split("<", 1)[0])
                self.assertEqual(set(map(int, petting)), set(petting_ids))
                hands = json.loads(hand.split('id="babyz-toy-hands">')[1].split("<", 1)[0])
                self.assertEqual(hands["normal"], [1080, 1081, 1082, 1004])
                self.assertEqual(hands["normalRelease"], [1082, 1081, 1080, 1000])
                self.assertEqual(hands["special"], [1040, 1041, 1042, 1043, 1044, 1005])
                self.assertEqual(hands["specialRelease"], [1060, 1061, 1062, 1000])
                self.assertEqual(hands["pet"], [1160, 1160, 1161, 1161, 1162, 1162, 1001])
                self.assertEqual(hands["petRelease"], [1180, 1181, 1182, 1000])
                self.assertEqual(set(map(int, hands["frames"])), {1000, *grips})
                self.assertEqual(hands["frames"]["1000"], petting["1000"])
                for number, frame in {**petting, **hands["frames"]}.items():
                    self.assertEqual((frame["x"], frame["y"]), hotspots[int(number)])
                    self.assertTrue(frame["src"].startswith("data:image/png;base64,"))
                review = adoption_certificate(game)
                self.assertIn(pledge, review)
                self.assertIn('src="data:image/png;base64,', review)
                game.rename(root / "offline")
                source = source_directory(tree, output)
                self.assertEqual(source, output / "source")
                self.assertEqual((source / record).read_bytes(), song)
                self.assertEqual((source / "program/bitmaps/227.dib").read_bytes(), image[14:])
                self.assertEqual(adoption_certificate(source), review)
                self.assertEqual(script_source(source), descriptors()[64:])
                self.assertEqual(support_hand(source), hand)
                self.assertFalse((source / "Babyz.exe").exists())
                self.assertFalse((source / filename).exists())
                self.assertEqual((source / "Resource/Area/Nursery.env").read_bytes(), room)
                self.assertEqual((source / "baby.dat").read_bytes(), b"choices\r\n")
                with patch("tools.babyz.assets.build.build") as run:
                    self.assertEqual(source_directory(tree, output), source)
                    run.assert_not_called()
                (source / "baby.dat").write_bytes(b"modified")
                self.assertEqual((source_directory(tree, output) / "baby.dat").read_bytes(), b"choices\r\n")
                extra = source / filename
                extra.write_bytes(baby)
                with self.assertRaisesRegex(ValueError, "new Babyz build directory"):
                    source_directory(tree, output)
                self.assertEqual(extra.read_bytes(), baby)
                (tree / "adoption/baby.txt").write_bytes(b"invalid")
                with self.assertRaisesRegex(ValueError, "baby.txt"):
                    source_directory(tree, output)
                self.assertEqual((source / "baby.dat").read_bytes(), b"choices\r\n")
                index = json.loads((tree / "index.json").read_bytes())
                index["files"] = []
                (tree / "index.json").write_text(json.dumps(index), encoding="utf-8")
                with self.assertRaisesRegex(ValueError, "asset list"):
                    reconstruct(tree)
