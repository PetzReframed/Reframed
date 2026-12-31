"""The prepared Family Room's records from authored resources: the record cabinet, the records, the Record Player's
needle and the rendered songs (babyz/songs.md#the-prepared-family-room)."""

from base64 import b64encode
from contextlib import redirect_stderr
from hashlib import sha256
import io
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError, PeFile
from tests.babyz.test_kitchen_scene import filmstrip
from tests.babyz.test_nursery_inventory import pcm_clip
from tests.babyz.test_nursery_props import bitmap
from tests.babyz.test_room_inventory import catalogue
from tests.babyz.test_room_scenes import COLORS, FAMILY_ROOM
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz import record_player
from tools.babyz.kitchen_preview import draw_layers
from tools.babyz.page_modules import inline_module
from tools.babyz.room_browser import RECORD_INSTRUCTIONS, main as room_browser_main, write_room_page
from tools.babyz.room_preview import room_layers
from tools.petz.assets.kinds.surface_maps import encode as surface_map

# The installed songs, in an order other than the cabinet's, which lists them by name without regard to case.
SONGS = ("Lullaby.mid", "bounce.mid", "Clap.MID")
CABINET_ORDER = (SONGS[1], SONGS[2], SONGS[0])
# The Record Player rests on its point of the smaller layout, (445, 439): its rectangle is (405, 409)-(485, 469).
PLAYER_RECT = (405, 409, 485, 469)
POSE = '<section id="pose"></section>'


def record_frames(color: int, resting_bottom: int = 304) -> tuple:
    """A record's filmstrip in one palette color: GrabbedS, DroppedS's two frames, RestingS, Resting and Play's two
    frames, the last frame of each group with the end flag."""
    return (("GrabbedS", (290, 294, 310, 306), color, 4), ("DroppedS", (290, 295, 310, 305), color),
            ("", (290, 296, 310, 306), color, 4), ("RestingS", (290, 296, 310, resting_bottom), color, 4),
            ("Resting", (289, 296, 311, 304), color, 4), ("Play", (289, 296, 311, 304), color),
            ("", (289, 296, 311, 304), color, 4))


class RecordPlayerTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.toys = self.root / "Resource/Toyz"
        self.toys.mkdir(parents=True)
        (self.root / "Resource/Area").mkdir()
        songz = self.root / "Resource/Songz"
        songz.mkdir()
        for name in (*SONGS, "Readme.txt"):
            (songz / name).write_bytes(b"MThd")
        # Each rendered song is a FLAC stream of its own.
        self.songs = self.root / "rendered"
        self.songs.mkdir()
        for index, name in enumerate(SONGS):
            (self.songs / f"{name[:-4]}.flac").write_bytes(b"fLaC" + bytes([index]))
        self.write_record()
        # The player in palette color 50, its needle resting in 51 and playing in 52 and 53, and its two scratches.
        (self.toys / "Record Player.toy").write_bytes(resource_pe({
            (10, 1003): catalogue(("Sprite_Record_Player_X1", 10062, 0x83)),
            **filmstrip("RECORD_PLAYER_X1_AWAY", (("AwayA", (3, 4, 57, 31), 61),
                                                  ("", (2, 2, 56, 30), 62, 4))),
            **filmstrip("RECORD_PLAYER_X1", (("RestingA", (260, 280, 340, 340), 50, 4),
                                             ("GrabbedA", (260, 300, 340, 340), 54, 4),
                                             ("DroppedA", (260, 300, 340, 340), 55),
                                             ("", (260, 290, 340, 340), 56, 4))),
            **filmstrip("RECORD_PLAYER_NEEDLE_X1", (("RestingA", (0, 0, 6, 4), 51, 4), ("Playing", (0, 0, 6, 4), 52),
                                                    ("", (1, 0, 7, 4), 53, 4), ("GrabbedA", (0, 1, 5, 4), 57, 4),
                                                    ("DroppedA", (0, 2, 4, 4), 58), ("", (0, 1, 6, 4), 59, 4))),
            ("TXT", "SOUNDS_RECORD_PLAYER_X1"):
                b"Sounds root path=Art\\Sprites\\Record_Player_X1\\Sounds\r\nscratch1.wav\r\nscratch2.wav\r\n",
            ("WAV", "SCRATCH1"): pcm_clip(b"\x01\x02"), ("WAV", "SCRATCH2"): pcm_clip(b"\x03\x04")})[0])
        entries = {("BMP", "FAMILYROOM"): bitmap(16, 8, [bytes(16)] * 8),
                   ("SRF", "FAMILYROOM"): surface_map({"cellSize": 8, "materials": ["00"], "horizon": [6, 2],
                                                       "lowest": [0, 0]}),
                   **filmstrip(record_player.CABINET, (("EntireArea", (226, 0, 402, 205), 1),))}
        for name, frames in FAMILY_ROOM.items():
            entries.update(filmstrip(name, frames))
        path = self.root / "Resource/Area/Family Room.env"
        path.write_bytes(resource_pe(entries)[0])
        self.room = PeFile(path)

    def write_record(self, *, odd_away: bool = False, odd_strip: bool = False) -> None:
        """Record.toy: each color's filmstrip in palette color 100 plus the color, and the away frames, each named by
        its color, in 200 plus the color. An odd away frame or filmstrip differs in the fourth color."""
        entries = {(10, 1003): catalogue(("Sprite_Record_X1", 10063, 0x200a3))}
        for color, suffix in enumerate(record_player.COLORS):
            odd = odd_strip and color == 3
            entries.update(filmstrip(suffix.upper(), record_frames(100 + color, 305 if odd else 304)))
            entries.update(filmstrip(suffix.upper() + "_AWAY", (("AwayA", (2, 3, 23, 52), 70 + color, 4),)))
        entries.update(filmstrip(record_player.AWAY, tuple(
            (suffix, (-10, -49, 12 if odd_away and color == 3 else 11, 0), 200 + color)
            for color, suffix in enumerate(record_player.COLORS))))
        (self.toys / "Record.toy").write_bytes(resource_pe(entries)[0])

    def write_shared_sounds(self) -> None:
        """The shared sound lists: the global list, whose slots 29 to 31 are drops and 42 to 44 pickups, and the case
        list, whose slot 1 the cabinet plays."""
        rows = "".join(f"global{index:02}.wav\r\n" for index in range(45))
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
            ("TXT", "SOUNDS_GLOBAL"): f"Sounds root path=Art\\Sounds\r\n{rows}".encode(),
            ("TXT", "SOUNDS_CASE"): b"Sounds root path=Art\\Sounds\r\ncaseclose01.wav\r\ncaseopen01.wav\r\n"})[0])
        waves = {("WAV", f"GLOBAL{index:02}"): pcm_clip(bytes([index, index])) for index in (*range(29, 32),
                                                                                             *range(42, 45))}
        (self.root / "Resource/BabyzSnd.dll").write_bytes(resource_pe({
            **waves, ("WAV", "CASEOPEN01"): pcm_clip(b"\x05\x06")})[0])

    def view(self) -> tuple[str, str]:
        return record_player.records_view(self.root, self.room, self.songs, COLORS, 1024, 768, "1033", PLAYER_RECT)

    def test_banners_scroll_steps_slots_and_songs(self):
        # A three-letter extension is cut from the banner, and any other ending is kept.
        self.assertEqual([record_player.banner(name) for name in ("Lullaby.mid", "Tune.midi", "A.b")],
                         ['Song: "Lullaby"', 'Song: "Tune.midi"', 'Song: "A.b"'])
        # Fifteen songs fill the two rows of ten from the first step.
        self.assertEqual([record_player.scroll_step(count) for count in (0, 3, 15, 20, 21, 30, 41)],
                         [0, 0, 0, 0, 1, 1, 2])
        # An away frame (-10, -49)-(11, 0) puts slot 0's record at (271, 29)-(292, 78). The second row lifts each
        # record 10 above its slot's bottom.
        slots, places = record_player.slot_places({"left": 226, "top": 0}, {"left": -10, "right": 11, "bottom": 0})
        self.assertEqual((slots[0], slots[9], slots[10], slots[19]),
                         ((276, 10, 287, 85), (375, 14, 386, 89), (276, 96, 287, 178), (375, 100, 386, 182)))
        self.assertEqual((places[0], places[1], places[2], places[10]), ((281, 78), (292, 78), (303, 78), (281, 168)))
        # Middles are halved toward zero.
        self.assertEqual(record_player.centred({"left": 289, "top": 296, "right": 311, "bottom": 303}, (420, 422)),
                         (120, 123))
        self.assertEqual(record_player.centred({"left": -3, "top": -3, "right": 0, "bottom": 0}, (0, 0)), (1, 1))
        self.assertEqual(record_player.song_files(self.root), list(CABINET_ORDER))
        self.assertEqual(record_player.song_audio(self.songs, SONGS[0]),
                         "data:audio/flac;base64," + b64encode(b"fLaC\0").decode("ascii"))
        (self.songs / f"{SONGS[2][:-4]}.flac").unlink()
        with self.assertRaisesRegex(AssetError, "render the songs with tools/babyz/render_songs.mjs"):
            record_player.song_audio(self.songs, SONGS[2])
        (self.songs / f"{SONGS[1][:-4]}.flac").write_bytes(b"RIFF")
        with self.assertRaisesRegex(AssetError, "is not a FLAC stream"):
            record_player.song_audio(self.songs, SONGS[1])
        for name in SONGS:
            (self.root / "Resource/Songz" / name).unlink()
        with self.assertRaisesRegex(AssetError, "holds no MIDI file"):
            record_player.song_files(self.root)

    def test_the_records_layer_holds_the_cabinet_the_records_the_needle_and_the_songs(self):
        self.write_shared_sounds()
        layer, scripts = self.view()
        data = json.loads(re.search(r'<script type="application/json" id="family-room-record-data">(.*?)</script>',
                                    scripts)[1])
        self.assertEqual(data["rects"], {str(index): [left, top, right - left, bottom - top]
                                         for index, (_, (left, top, right, bottom), *_) in enumerate(record_frames(0))})
        self.assertEqual(data["groups"], {"grabbed": [0], "dropped": [1, 2], "resting": [3]})
        # The player's middle, (445, 439), puts the record's draw point at (420, 422) and the needle's top-right
        # corner at (499, 404).
        self.assertEqual(data["onPlayer"], {"resting": [[4, 120, 122]], "play": [[5, 120, 122], [6, 120, 122]]})
        self.assertEqual(data["body"], {
            "rects": {"0": [260, 280, 80, 60], "1": [260, 300, 80, 40], "2": [260, 300, 80, 40],
                      "3": [260, 290, 80, 50]},
            "groups": {"resting": [0], "grabbed": [1], "dropped": [2, 3]}, "holdMagic": [300, 310]})
        self.assertEqual(data["needle"], {"resting": [[0, 493, 404]], "playing": [[1, 493, 404], [2, 492, 404]],
                                          "grabbed": [[3, 494, 403]], "dropped": [[4, 495, 402], [5, 493, 403]]})
        self.assertEqual((data["cabinet"], data["mask"], data["slots"][0], data["slots"][19], data["columns"], data["scroll"]),
                         ([226, 0, 402, 205], [10, 0, 12, 6], [276, 10, 287, 85], [375, 100, 386, 182], 10, 0))
        # Three songs fill one row of ten, less the second row shown: the cabinet's buttons cannot move it.
        self.assertEqual(data["limit"], 0)
        self.assertEqual((data["player"], data["holdMagic"], data["colors"]), (list(PLAYER_RECT), [300, 300], 20))
        self.assertEqual(data["songs"],
                         [{"file": file, "banner": record_player.banner(file)} for file in CABINET_ORDER])
        # Every color's frames, the away frames and the needle's, each color in its own palette color.
        images = dict(re.findall(r'<image id="([^"]+)"[^>]*href="([^"]+)"', layer))
        self.assertEqual(list(images), [*(f"record-{color}-{index}" for color in range(20) for index in range(7)),
                                        *(f"record-away-{color}" for color in range(20)),
                                        *(f"record-player-{index}" for index in range(4)),
                                        *(f"record-needle-{index}" for index in range(6))])
        self.assertIn('data-record-closet-mask="" pointer-events="none"', layer)
        self.assertLess(layer.index("data-cabinet-records="), layer.index("data-record-closet-mask="))
        self.assertLess(layer.index("data-record-closet-mask="), layer.index("data-record-player="))
        self.assertIn('<g id="record-player" data-record-player="" data-toy-kind="record-player" '
                      'data-toy-size="100" data-toy-class="10062" ', layer)
        self.assertIn('data-draw-rect="405,409,485,469" pointer-events="all" '
                      'cursor="grab" transform="translate(145 129)"><use href="#record-player-0"/></g>', layer)
        self.assertLess(layer.index("data-record-player="), layer.index("data-records="))
        self.assertNotEqual(images["record-0-0"], images["record-1-0"])
        self.assertNotEqual(images["record-away-0"], images["record-away-1"])
        self.assertTrue(layer.startswith('<svg class="closet-contents" id="family-room-records" '
                                         'viewBox="0 0 1024 768">'))
        for slot, (x, y) in ((0, (281, 78)), (10, (281, 168))):
            self.assertIn(f'<g data-slot="{slot}" display="none" pointer-events="all" cursor="grab" '
                          f'transform="translate({x} {y})"><title></title><use/></g>', layer)
        self.assertEqual(len(re.findall(r"<g data-slot=", layer)), 20)
        self.assertEqual(re.findall(r'<g data-record="(\d+)" data-audio="([^"]+)"', layer),
                         [(str(index), record_player.song_audio(self.songs, file))
                          for index, file in enumerate(CABINET_ORDER)])
        self.assertEqual(layer.count('data-toy-class="10063" data-toy-adjectives="6,-1,48,-1,-1,-1,5,8,100,50,50,'),
                         len(CABINET_ORDER))
        self.assertIn('<g data-needle="" transform="translate(493 404)">'
                      '<use href="#record-needle-0"/></g></svg>', layer)
        self.assertIn('id="family-room-records-search"', layer)
        self.assertIn('data-closet-search="family-room-records"', layer)
        self.assertIn('data-closet-search-empty="family-room-records-search"', layer)
        # The sounds: a record's pickups and drops, the player's two scratches and the case's slot 1.
        sounds = json.loads(re.search(r'<script type="application/json" id="record-audio">(.*?)</script>', scripts)[1])
        self.assertEqual({bank: {key: value for key, value in sounds[bank].items() if key != "clips"}
                          for bank in sounds},
                         {"record": {"pickup": [0, 1, 2], "drop": [3, 4, 5]}, "player": {"scratch": [0, 1]},
                          "cabinet": {"refill": [0]}})
        self.assertEqual([len(sounds[bank]["clips"]) for bank in ("record", "player", "cabinet")], [6, 2, 1])
        self.assertIn('document.addEventListener("babyz-record-cabinet", () => playFoley(recordSounds.cabinet, '
                      '"refill", 0));', scripts)
        # The module imports the shared closet by its name in the page's import map.
        module = inline_module(record_player.WEB / "records.mjs")
        self.assertTrue(scripts.endswith(module))
        self.assertIn('from "babyz-module/babyz/closet.mjs"', module)
        # Without the shared lists only the player's own scratches remain.
        for name in ("BabyzRez.dll", "BabyzSnd.dll"):
            (self.root / "Resource" / name).unlink()
        sounds = json.loads(re.search(r'id="record-audio">(.*?)</script>', self.view()[1])[1])
        self.assertEqual((sounds["record"], sounds["cabinet"], sounds["player"]["scratch"]), ({}, {}, [0, 1]))

    def test_the_chest_uses_the_first_player_away_frame_and_each_records_own_colour(self):
        layer, _ = self.view()
        pictures = dict(re.findall(r'<g id="chest-picture-record-([^"]+)">(<image [^>]+/>)</g>', layer))
        self.assertEqual(set(pictures), {"player", *map(str, range(20))})
        self.assertIn('width="54" height="27"', pictures["player"])
        self.assertIn('width="21" height="49"', pictures["0"])
        self.assertNotEqual(pictures["0"], pictures["1"])

    def test_records_whose_frames_do_not_match_are_refused(self):
        self.write_record(odd_away=True)
        with self.assertRaisesRegex(AssetError, "The frames of RECORD_X1_AWAY do not share one rectangle"):
            self.view()
        self.write_record(odd_strip=True)
        with self.assertRaisesRegex(AssetError, "The record's Gy filmstrip does not match its DB filmstrip"):
            self.view()

    def test_the_entire_player_leaves_the_background_for_the_records_layer(self):
        layers = room_layers(self.root, "Family Room", self.room, COLORS, 1024, 768, False)
        player = next(layer for layer in layers if layer["name"] == "Record Player")
        self.assertEqual((player["rect"], len(player["draws"])), (PLAYER_RECT, 2))
        self.assertEqual(record_player.take_player(layers, "Family Room"), PLAYER_RECT)
        self.assertNotIn("Record Player", [layer["name"] for layer in layers])
        indices = bytearray(1024 * 768)
        draw_layers(indices, 1024, 768, layers)
        # No needle or body remains behind when the hand moves the player.
        self.assertEqual((indices[405 * 1024 + 495], indices[420 * 1024 + 420]), (0, 0))
        (self.toys / "Record Player.toy").unlink()
        layers = room_layers(self.root, "Family Room", self.room, COLORS, 1024, 768, False)
        with self.assertRaisesRegex(AssetError, "The Family Room has no Record Player to play the songs"):
            record_player.take_player(layers, "Family Room")

    def test_the_family_room_page_plays_the_records_and_hosts_the_songs(self):
        page, site, plain = self.root / "family-room.html", self.root / "family-room", self.root / "plain.html"
        with patch("tools.babyz.room_browser.entry_pose_view", return_value=POSE):
            write_room_page(self.root, "Family Room", page, songs=self.songs)
            write_room_page(self.root, "Family Room", site, hosted=True, songs=self.songs)
            write_room_page(self.root, "Family Room", plain)
        html = page.read_text(encoding="utf-8")
        self.assertIn(RECORD_INSTRUCTIONS, html)
        self.assertEqual(html.count('id="family-room-records"'), 1)
        # The data, the sounds and the module follow the page's script, whose playFoley they use.
        places = [html.index(text) for text in ("function playFoley(", 'id="family-room-record-data"',
                                                'id="record-audio"', "export function bindRecords(")]
        self.assertEqual(places, sorted(places))
        hosted = (site / "index.html").read_text(encoding="utf-8")
        self.assertNotIn("data:audio/flac", hosted)
        names = re.findall(r'data-audio="\./assets/([0-9a-f]{64})\.flac"', hosted)
        self.assertEqual(names, [sha256((self.songs / f"{file[:-4]}.flac").read_bytes()).hexdigest()
                                 for file in CABINET_ORDER])
        self.assertTrue(all((site / "assets" / f"{name}.flac").is_file() for name in names))
        # Without the songs the room has no records.
        self.assertNotIn('id="family-room-records"', plain.read_text(encoding="utf-8"))

    def test_only_the_family_room_takes_songs(self):
        arguments = ["room_browser", "--game-dir", str(self.root), "--room", "Back Yard", "--songs", str(self.songs),
                     str(self.root / "back-yard.html")]
        error = io.StringIO()
        with patch("sys.argv", arguments), redirect_stderr(error), self.assertRaises(SystemExit) as stop:
            room_browser_main()
        self.assertEqual(stop.exception.code, 2)
        self.assertIn("Only the Family Room plays songs", error.getvalue())
        self.assertFalse((self.root / "back-yard.html").exists())


if __name__ == "__main__":
    unittest.main()
