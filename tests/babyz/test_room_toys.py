"""The Playroom's Rubber Star Ball, Firetruck, Rattle, Floor Piano and Drum on the room page from authored resources:
carried as the Nursery's ball, kept under the Playroom's name, with their own sounds (tools/babyz/room_browser.py,
babyz/toys.md)."""

from html.parser import HTMLParser
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from tests.babyz.test_kitchen_scene import filmstrip
from tests.babyz.test_nursery_inventory import pcm_clip
from tests.babyz.test_nursery_props import RATTLE, bitmap, single_pose
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz import room_browser
from tools.babyz.room_browser import write_room_page
from tools.babyz.room_preview import ROOMS
from tools.petz.assets.kinds.surface_maps import encode as surface_map

POSE = '<section id="pose"></section>'


class Tags(HTMLParser):
    """Every start tag of a page with its attributes, in document order."""
    def __init__(self, html: str):
        super().__init__()
        self.tags = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))


class RoomToyTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        (self.root / "Resource/Area").mkdir(parents=True)
        self.toys = self.root / "Resource/Toyz"
        self.toys.mkdir()
        # A 64 by 48 room over eight 8-pixel floor columns, each prop in its own color.
        room = {("BMP", "PLAYROOM"): bitmap(64, 48, [bytes(64)] * 48),
                ("SRF", "PLAYROOM"): surface_map({"cellSize": 8, "materials": ["5d" * 4], "horizon": [30] * 8,
                                                  "lowest": [0] * 8})}
        room.update(filmstrip("PLAYROOM_WIND", (("Window_State1", (0, 0, 4, 4), 1), ("Window_State0", (0, 0, 4, 4), 2))))
        room.update(filmstrip("PLAYROOM_STATIC_WINDOW", (("Static_Wind", (8, 0, 12, 4), 3),)))
        (self.root / "Resource/Area/Playroom.env").write_bytes(resource_pe(room)[0])
        # The ball's three groups, its own sound list and recording, and the global slots 26 and 27 of its pickup.
        ball = filmstrip("BALL_S1", (("RestingA", (0, 0, 6, 6), 30), ("GrabbedA", (0, 0, 6, 6), 31),
                                     ("DroppedA", (0, 0, 6, 6), 32)))
        ball["TXT", "SOUNDS_BALL_S1"] = b"Sounds root path=.\r\nball.wav"
        ball["WAV", "BALL"] = pcm_clip(b"\x01\x02")
        (self.toys / "Rubber Star Ball.toy").write_bytes(resource_pe(ball)[0])
        rows = ["Sounds root path=."] + ["unused.wav"] * 26 + ["pick1.wav", "pick2.wav"]
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
            ("TXT", "SOUNDS_GLOBAL"): "\r\n".join(rows).encode()})[0])
        (self.root / "Resource/BabyzSnd.dll").write_bytes(resource_pe({
            ("WAV", "PICK1"): pcm_clip(b"\x03\x04"), ("WAV", "PICK2"): pcm_clip(b"\x05\x06")})[0])

    def page(self, room: str = "Playroom", *, larger: bool = False) -> tuple[str, list[str]]:
        """The room's page and the layers its one image above the backdrop draws. The options the page gave its pose
        view are kept in `pose_options`."""
        drawn = []
        draw = room_browser.draw_layers

        def record(indices, width, height, layers):
            drawn.extend(layer["name"] for layer in layers)
            draw(indices, width, height, layers)

        output = self.root / f"{room.lower().replace(' ', '-')}.html"
        with (patch("tools.babyz.room_browser.entry_pose_view", return_value=POSE) as pose_view,
              patch("tools.babyz.room_browser.larger_layout", return_value=larger),
              patch("tools.babyz.room_browser.draw_layers", side_effect=record)):
            write_room_page(self.root, room, output)
        self.pose_options = pose_view.call_args.kwargs
        return output.read_text(encoding="utf-8"), drawn

    def test_ball_is_carried_from_its_first_fill_point_and_kept_under_the_playroom(self):
        for larger, point in ((False, ROOMS["Playroom"].smaller[0][1]), (True, ROOMS["Playroom"].larger[0][1])):
            with self.subTest(larger=larger):
                self.assertEqual(ROOMS["Playroom"].smaller[0][0], "Rubber Star Ball")
                html, drawn = self.page(larger=larger)
                (self.root / "playroom.html").unlink()
                tags = Tags(html).tags
                group, = [attrs for tag, attrs in tags if tag == "g" and attrs.get("data-toy-kind") == "star-ball"]
                # SetDrawPoint centres RestingA, 6 pixels square, on the first-fill point.
                self.assertEqual((group["id"], group["data-room"], group["role"], group["aria-label"],
                                  group["transform"]),
                                 ("playroom-star-ball", "Playroom", "button", "Rubber Star Ball",
                                  f"translate({point[0] - 3} {point[1] - 3})"))
                frames = [attrs["data-toy-frame"] for tag, attrs in tags if tag == "image" and "data-toy-frame" in attrs]
                self.assertEqual(frames, ["RestingA", "GrabbedA", "DroppedA"])
                # The ball is drawn on its own above the room's image and below the baby, and the image holds only the
                # props.
                self.assertEqual(sorted(drawn), ["PLAYROOM_STATIC_WINDOW", "PLAYROOM_WIND"])
                self.assertLess(html.index('<img style="inset:0;width:100%;height:100%"'), html.index('class="movable-toy"'))
                self.assertLess(html.index('class="movable-toy"'), html.index('aria-label="Baby in the Playroom"'))
                self.assertIn('<div class="scene" data-room="Playroom">', html)
                self.assertEqual(html.count("export function bindMovableToys"), 1)
                self.assertIn("Press the ball and drag to carry it.", html)
                self.assertIn(f"in the {'larger' if larger else 'smaller'} window layout", html)

    def test_baby_reaches_for_the_ball_by_the_size_the_playroom_keeps(self):
        # The offer test reads the ball's size, adjective 8, which the Playroom's saved room keeps as 50, and the pose
        # view holds the reach (babyz/toys.md#reaching-for-the-toy).
        html, _ = self.page()
        group, = [attrs for tag, attrs in Tags(html).tags if tag == "g" and attrs.get("data-toy-kind") == "star-ball"]
        self.assertEqual(group["data-toy-size"], "50")
        self.assertIs(self.pose_options["reach"], True)

    def test_ball_plays_its_pickup_and_drop_for_the_playroom_scene_alone(self):
        html, _ = self.page()
        sounds = json.loads(re.search(r'<script type="application/json" id="playroom-toy-audio">(.*?)</script>', html)[1])
        # Two global recordings for the pickup and the ball's own for a drop or a contact.
        self.assertEqual((sounds["pickup"]["pickup"], len(sounds["pickup"]["clips"])), ([0, 1], 2))
        self.assertEqual((sounds["ball"]["drop"], len(sounds["ball"]["clips"])), ([0], 1))
        self.assertIn("""const toyScene = document.querySelector('.scene[data-room="Playroom"]');""", html)
        for event, call in (("pickup", 'toySounds.pickup, "pickup"'), ("drop", 'toySounds.ball, "drop", 0'),
                            ("contact", 'toySounds.ball, "drop", 0')):
            self.assertIn(f'toyScene.addEventListener("babyz-star-ball-{event}", () => playFoley({call}));', html)
        self.assertNotIn('document.addEventListener("babyz-star-ball', html)

    def test_firetruck_of_the_larger_layout_is_carried_beside_the_ball_with_its_own_sounds(self):
        # The truck's three groups, eight by four pixels, and its own list: five drops, five pickups and two horns, each
        # with its recording. The global list adds the plastic drops of slots 29 to 31.
        truck = filmstrip("TRUK_F1", (("RestingA", (0, 0, 8, 4), 40), ("GrabbedA", (0, 0, 8, 4), 41),
                                      ("DroppedA", (0, 0, 8, 4), 42)))
        rows = ([f"car_drop0{n}.wav" for n in range(5)] + [f"car_pikup0{n}.wav" for n in range(5)]
                + ["horn1.wav", "horn2.wav"])
        truck["TXT", "SOUNDS_TRUK_F1"] = "\r\n".join(["Sounds root path=.", *rows]).encode()
        for n, row in enumerate(rows):
            truck["WAV", row.removesuffix(".wav").upper()] = pcm_clip(bytes([n, n]))
        (self.toys / "Firetruck.toy").write_bytes(resource_pe(truck)[0])
        rows = ["Sounds root path=."] + ["unused.wav"] * 26 + ["pick1.wav", "pick2.wav", "unused.wav", "plastic1.wav",
                                                               "plastic2.wav", "plastic3.wav"]
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
            ("TXT", "SOUNDS_GLOBAL"): "\r\n".join(rows).encode()})[0])
        (self.root / "Resource/BabyzSnd.dll").write_bytes(resource_pe({
            ("WAV", "PICK1"): pcm_clip(b"\x03\x04"), ("WAV", "PICK2"): pcm_clip(b"\x05\x06"),
            **{("WAV", f"PLASTIC{n}"): pcm_clip(bytes([n, 9])) for n in (1, 2, 3)}})[0])
        # Only the larger layout's first fill places the Firetruck.
        html, _ = self.page()
        self.assertNotIn('data-toy-kind="firetruck"', html)
        (self.root / "playroom.html").unlink()
        html, drawn = self.page(larger=True)
        tags = Tags(html).tags
        (name, point), = [(toy, point) for toy, point in ROOMS["Playroom"].larger if toy == "Firetruck"]
        group, = [attrs for tag, attrs in tags if tag == "g" and attrs.get("data-toy-kind") == "firetruck"]
        # SetDrawPoint centres RestingA on the first-fill point, and the offer test reads the size of 100.
        self.assertEqual((group["id"], group["data-room"], group["role"], group["aria-label"], group["data-toy-size"],
                          group["transform"]),
                         ("playroom-firetruck", "Playroom", "button", name, "100",
                          f"translate({point[0] - 4} {point[1] - 2})"))
        frames = [attrs["data-toy-frame"] for tag, attrs in tags if tag == "image" and "data-toy-frame" in attrs]
        self.assertEqual(frames, ["RestingA", "GrabbedA", "DroppedA"] * 2)
        # Both toys are drawn on their own in Host::FixZOrder's order, by the bottom of their rectangles (603 and 617),
        # above the room's image, which holds only the props, and below the baby. One copy of the module binds them.
        self.assertEqual(sorted(drawn), ["PLAYROOM_STATIC_WINDOW", "PLAYROOM_WIND"])
        self.assertLess(html.index('id="playroom-star-ball"'), html.index('id="playroom-firetruck"'))
        self.assertLess(html.index('id="playroom-firetruck"'), html.index('aria-label="Baby in the Playroom"'))
        self.assertEqual(html.count("export function bindMovableToys"), 1)
        self.assertIn("Press the ball or the fire truck and drag to carry it.", html)
        self.assertIs(self.pose_options["reach"], True)
        # Its pickup, its drop with a horn and the plastic contact of flavor 8 (babyz/toys.md#the-firetruck).
        sounds = json.loads(re.search(r'id="playroom-toy-audio">(.*?)</script>', html)[1])
        bank = sounds["firetruck"]
        self.assertEqual((bank["pickup"], bank["drop"], bank["horn"], len(bank["clips"])),
                         ([0, 1, 2, 3, 4], [5, 6, 7, 8, 9], [10, 11], 12))
        self.assertEqual((sounds["plastic"]["contact"], len(sounds["plastic"]["clips"])), ([0, 1, 2], 3))
        self.assertEqual(sounds["pickup"]["pickup"], [0, 1])
        drop = '{ playFoley(toySounds.firetruck, "drop"); playFoley(toySounds.firetruck, "horn"); }'
        for event, call in (("pickup", 'playFoley(toySounds.firetruck, "pickup")'), ("drop", drop),
                            ("contact", 'playFoley(toySounds.plastic, "contact")')):
            self.assertIn(f'toyScene.addEventListener("babyz-firetruck-{event}", () => {call});', html)

    def test_rattle_turns_through_a_frame_for_each_roll_and_plays_its_own_sounds(self):
        # A Rattle-like model beside the global list, whose slots 29 to 31 are the plastic drops, and the Rattle's own
        # list: two drops and four rattles, each with its recording.
        rows = ["Sounds root path=."] + ["unused.wav"] * 26 + ["pick1.wav", "pick2.wav", "unused.wav", "plastic1.wav",
                                                               "plastic2.wav", "plastic3.wav"]
        rez = {("TXT", "SOUNDS_GLOBAL"): "\r\n".join(rows).encode(), ("LNZ", "RATTLE"): RATTLE}
        rez["BHD", "RATTLE"], rez["BDT", "RATTLE0"] = single_pose((4, 6, 2), ((0, 0, 0), (0, -20, 0), (0, -8, 0)))
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe(rez)[0])
        (self.root / "Resource/BabyzSnd.dll").write_bytes(resource_pe({
            ("WAV", "PICK1"): pcm_clip(b"\x03\x04"), ("WAV", "PICK2"): pcm_clip(b"\x05\x06"),
            **{("WAV", f"PLASTIC{n}"): pcm_clip(bytes([n, 9])) for n in (1, 2, 3)}})[0])
        own = ["rattledrop1.wav", "rattledrop2.wav", "rattle1.wav", "rattle2.wav", "rattle3.wav", "rattle4.wav"]
        rattle = {("TXT", "SOUNDS_RATTLE_X1"): "\r\n".join(["Sounds root path=.", *own]).encode()}
        for n, row in enumerate(own):
            rattle["WAV", row.removesuffix(".wav").upper()] = pcm_clip(bytes([n, 7]))
        (self.toys / "Rattle.toy").write_bytes(resource_pe(rattle)[0])
        html, drawn = self.page()
        tags = Tags(html).tags
        group, = [attrs for tag, attrs in tags if tag == "g" and attrs.get("data-toy-kind") == "rattle"]
        # The element's point is the midpoint of the resting frame, 40 by 22 pixels at the roll of -64, centred on the
        # first-fill point and clipped into the 64 by 48 room. The offer test reads the size of 41.
        self.assertEqual((group["id"], group["data-room"], group["role"], group["aria-label"], group["data-toy-size"],
                          group["transform"]),
                         ("playroom-rattle", "Playroom", "button", "Rattle", "41", "translate(44 37)"))
        # The Rattle's frames are the images inside its element, which the page puts before the ball's.
        start = tags.index(("g", group))
        end = next(index for index in range(start + 1, len(tags)) if "data-toy-kind" in tags[index][1])
        frames = [attrs for tag, attrs in tags[start:end] if tag == "image" and "data-toy-frame" in attrs]
        # One frame for each roll, 256 to a turn, each centred on the element's point, and only the resting roll
        # shows. Each frame carries the point of ball 0, by which the hand holds the toy: at -64 the model maps (x, y)
        # to (-y, x), so ball 0 stays at the model's origin, 11 pixels left of the midpoint.
        self.assertEqual({frame["data-toy-frame"] for frame in frames}, {"Turn"})
        self.assertEqual([int(frame["data-roll"]) for frame in frames], list(range(-128, 128)))
        self.assertTrue(all((int(frame["x"]), int(frame["y"])) == (-(int(frame["width"]) // 2),
                                                                   -(int(frame["height"]) // 2)) for frame in frames))
        shown, = [frame for frame in frames if "display" not in frame]
        self.assertEqual((shown["data-roll"], shown["x"], shown["y"], shown["width"], shown["height"],
                          shown["data-hold"]), ("-64", "-20", "-11", "40", "22", "-11,0"))
        # Host::FixZOrder draws by the bottom of each toy's rectangle: the clipped Rattle ends at 48 and the ball at
        # 465, so the Rattle comes first although the first fill creates it second. Neither is in the room's image.
        self.assertEqual(sorted(drawn), ["PLAYROOM_STATIC_WINDOW", "PLAYROOM_WIND"])
        self.assertLess(html.index('id="playroom-rattle"'), html.index('id="playroom-star-ball"'))
        self.assertLess(html.index('id="playroom-star-ball"'), html.index('aria-label="Baby in the Playroom"'))
        self.assertEqual(html.count("export function bindMovableToys"), 1)
        self.assertIn("Press the rattle or the ball and drag to carry it. Let go to drop it, or let go while you move "
                      "it to throw it. Move the rattle quickly while you carry it to shake it.", html)
        self.assertIs(self.pose_options["reach"], True)
        # Its own slots 2 to 5 for a pickup and a shake, slots 0 and 1 for a slow drop, and flavor 8's plastic drops
        # for that drop and for a contact (babyz/toys.md#the-rattle).
        sounds = json.loads(re.search(r'id="playroom-toy-audio">(.*?)</script>', html)[1])
        bank = sounds["rattle"]
        self.assertEqual((bank["pickup"], bank["drop"], len(bank["clips"])), ([0, 1, 2, 3], [4, 5], 6))
        self.assertEqual((sounds["plastic"]["contact"], len(sounds["plastic"]["clips"])), ([0, 1, 2], 3))
        drop = '{ playFoley(toySounds.rattle, "drop"); playFoley(toySounds.plastic, "contact"); }'
        shake = '{ if (rattleShake?.paused !== false) rattleShake = playFoley(toySounds.rattle, "pickup"); }'
        for event, call in (("pickup", 'playFoley(toySounds.rattle, "pickup")'), ("drop", drop),
                            ("contact", 'playFoley(toySounds.plastic, "contact")'), ("shake", shake)):
            self.assertIn(f'toyScene.addEventListener("babyz-rattle-{event}", () => {call});', html)
        # A shake waits for the last shake's recording to finish.
        self.assertIn("  let rattleShake = null;\n", html)

    def test_floor_piano_of_the_larger_layout_shows_and_plays_each_key(self):
        # The piano's groups, ten by four pixels: three grabbed frames, two dropped frames, the resting frame and a
        # frame for each key, and its own list of seven recordings, the highest first. The global list adds the plastic
        # drops of slots 29 to 31 and the plastic pickups of slots 42 to 44.
        piano = filmstrip("PIANO_F1", (("GrabbedA", (0, 0, 10, 4), 50, 2), ("", (0, 1, 10, 4), 51),
                                       ("", (0, 0, 10, 4), 52, 4), ("DroppedA", (0, 0, 10, 4), 53, 2),
                                       ("", (0, 0, 10, 4), 54, 4), ("RestingA", (0, 0, 10, 4), 55, 6),
                                       *((f"Key{key}", (0, 0, 10, 4), 55 + key, 6) for key in range(1, 8))))
        keys = [f"piano{n}.wav" for n in range(7, 0, -1)]
        piano["TXT", "SOUNDS_PIANO_F1"] = "\r\n".join(["Sounds root path=.", *keys]).encode()
        for n, row in enumerate(keys):
            piano["WAV", row.removesuffix(".wav").upper()] = pcm_clip(bytes([n, 8]))
        (self.toys / "Floor Piano.toy").write_bytes(resource_pe(piano)[0])
        rows = (["Sounds root path=."] + ["unused.wav"] * 26 + ["pick1.wav", "pick2.wav", "unused.wav"]
                + [f"plastic{n}.wav" for n in (1, 2, 3)] + ["unused.wav"] * 10 + [f"lift{n}.wav" for n in (1, 2, 3)])
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
            ("TXT", "SOUNDS_GLOBAL"): "\r\n".join(rows).encode()})[0])
        (self.root / "Resource/BabyzSnd.dll").write_bytes(resource_pe({
            ("WAV", "PICK1"): pcm_clip(b"\x03\x04"), ("WAV", "PICK2"): pcm_clip(b"\x05\x06"),
            **{("WAV", f"PLASTIC{n}"): pcm_clip(bytes([n, 9])) for n in (1, 2, 3)},
            **{("WAV", f"LIFT{n}"): pcm_clip(bytes([n, 10])) for n in (1, 2, 3)}})[0])
        # Only the larger layout's first fill places the Floor Piano.
        html, _ = self.page()
        self.assertNotIn('data-toy-kind="floor-piano"', html)
        (self.root / "playroom.html").unlink()
        html, drawn = self.page(larger=True)
        tags = Tags(html).tags
        (name, point), = [(toy, point) for toy, point in ROOMS["Playroom"].larger if toy == "Floor Piano"]
        group, = [attrs for tag, attrs in tags if tag == "g" and attrs.get("data-toy-kind") == "floor-piano"]
        # SetDrawPoint centres RestingA on the first-fill point, and the offer test reads the size of 100.
        self.assertEqual((group["id"], group["data-room"], group["role"], group["aria-label"], group["data-toy-size"],
                          group["transform"]),
                         ("playroom-floor-piano", "Playroom", "button", name, "100",
                          f"translate({point[0] - 5} {point[1] - 2})"))
        # The piano's frames, then the ball's.
        frames = [attrs["data-toy-frame"] for tag, attrs in tags if tag == "image" and "data-toy-frame" in attrs]
        self.assertEqual(frames, ["RestingA", *["GrabbedA"] * 3, *["DroppedA"] * 2,
                                  *(f"Key{key}" for key in range(1, 8)), "RestingA", "GrabbedA", "DroppedA"])
        # Host::FixZOrder draws the piano before the ball by the bottoms of their rectangles, 519 and 603. Neither is in
        # the room's image.
        self.assertEqual(sorted(drawn), ["PLAYROOM_STATIC_WINDOW", "PLAYROOM_WIND"])
        self.assertLess(html.index('id="playroom-floor-piano"'), html.index('id="playroom-star-ball"'))
        self.assertLess(html.index('id="playroom-star-ball"'), html.index('aria-label="Baby in the Playroom"'))
        self.assertEqual(html.count("export function bindMovableToys"), 1)
        self.assertIn("Press the ball and drag to carry it. Let go to drop it, or let go while you move it to throw "
                      "it. Press the keys of the piano to play them, and keep pressing while you slide along them to "
                      "play one after another. Press its top edge and drag to carry it.", html)
        # A recording of its own for each key, flavor 8's plastic pickups for a pickup and its plastic drops for a slow
        # drop and a contact (babyz/toys.md#the-floor-piano).
        sounds = json.loads(re.search(r'id="playroom-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual((sounds["piano"]["key"], len(sounds["piano"]["clips"])), (list(range(7)), 7))
        self.assertEqual((sounds["plasticPickup"]["pickup"], len(sounds["plasticPickup"]["clips"])), ([0, 1, 2], 3))
        self.assertEqual((sounds["plastic"]["contact"], len(sounds["plastic"]["clips"])), ([0, 1, 2], 3))
        for event, call in (("pickup", 'playFoley(toySounds.plasticPickup, "pickup")'),
                            ("drop", 'playFoley(toySounds.plastic, "contact")'),
                            ("contact", 'playFoley(toySounds.plastic, "contact")'),
                            *((f"key{key}", f'playFoley(toySounds.piano, "key", {key - 1})') for key in range(1, 8))):
            self.assertIn(f'toyScene.addEventListener("babyz-floor-piano-{event}", () => {call});', html)

    def test_drum_of_both_layouts_shows_its_beat_and_plays_its_own_recording(self):
        # The drum's groups, eight by six pixels: the grabbed frame, two dropped frames, the resting frame and three
        # frames of a beat, and its own list of one recording. The global list adds the plastic drops of slots 29 to 31
        # and the plastic pickups of slots 42 to 44.
        drum = filmstrip("DRUM_X1", (("GrabbedA", (0, 0, 8, 6), 60, 6), ("DroppedA", (0, 0, 8, 6), 61, 2),
                                     ("", (0, 0, 8, 6), 62, 4), ("RestingA", (0, 0, 8, 6), 63, 6),
                                     ("Beats", (0, 0, 8, 6), 64, 2), ("", (0, 0, 8, 6), 65),
                                     ("", (0, 0, 8, 6), 66, 5)))
        drum["TXT", "SOUNDS_DRUM_X1"] = b"Sounds root path=.\r\nbang.wav"
        drum["WAV", "BANG"] = pcm_clip(b"\x07\x08")
        (self.toys / "Drum.toy").write_bytes(resource_pe(drum)[0])
        rows = (["Sounds root path=."] + ["unused.wav"] * 26 + ["pick1.wav", "pick2.wav", "unused.wav"]
                + [f"plastic{n}.wav" for n in (1, 2, 3)] + ["unused.wav"] * 10 + [f"lift{n}.wav" for n in (1, 2, 3)])
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
            ("TXT", "SOUNDS_GLOBAL"): "\r\n".join(rows).encode()})[0])
        (self.root / "Resource/BabyzSnd.dll").write_bytes(resource_pe({
            ("WAV", "PICK1"): pcm_clip(b"\x03\x04"), ("WAV", "PICK2"): pcm_clip(b"\x05\x06"),
            **{("WAV", f"PLASTIC{n}"): pcm_clip(bytes([n, 9])) for n in (1, 2, 3)},
            **{("WAV", f"LIFT{n}"): pcm_clip(bytes([n, 10])) for n in (1, 2, 3)}})[0])
        # Both layouts' first fills place the Drum.
        for larger, toys in ((False, ROOMS["Playroom"].smaller), (True, ROOMS["Playroom"].larger)):
            with self.subTest(larger=larger):
                html, drawn = self.page(larger=larger)
                (self.root / "playroom.html").unlink()
                tags = Tags(html).tags
                (name, point), = [(toy, point) for toy, point in toys if toy == "Drum"]
                group, = [attrs for tag, attrs in tags if tag == "g" and attrs.get("data-toy-kind") == "drum"]
                # SetDrawPoint centres RestingA on the first-fill point, and the offer test reads the size of 100.
                self.assertEqual((group["id"], group["data-room"], group["role"], group["aria-label"],
                                  group["data-toy-size"], group["transform"]),
                                 ("playroom-drum", "Playroom", "button", name, "100",
                                  f"translate({point[0] - 4} {point[1] - 3})"))
                # The drum's frames, then the ball's.
                frames = [attrs["data-toy-frame"] for tag, attrs in tags
                          if tag == "image" and "data-toy-frame" in attrs]
                self.assertEqual(frames, ["RestingA", "GrabbedA", *["DroppedA"] * 2, *["Beats"] * 3,
                                          "RestingA", "GrabbedA", "DroppedA"])
                # Host::FixZOrder draws the drum before the ball by the bottoms of their rectangles, 410 and 465 in the
                # smaller layout and 527 and 603 in the larger. Neither is in the room's image.
                self.assertEqual(sorted(drawn), ["PLAYROOM_STATIC_WINDOW", "PLAYROOM_WIND"])
                self.assertLess(html.index('id="playroom-drum"'), html.index('id="playroom-star-ball"'))
                self.assertLess(html.index('id="playroom-star-ball"'), html.index('aria-label="Baby in the Playroom"'))
                self.assertEqual(html.count("export function bindMovableToys"), 1)
                self.assertIn("Press the ball and drag to carry it. Let go to drop it, or let go while you move it to "
                              "throw it. Press the top of the drum to beat it. Press its lower part and drag to carry "
                              "it.", html)
                self.assertIs(self.pose_options["reach"], True)
                # Its own recording for a beat, flavor 8's plastic pickups for a pickup and its plastic drops for a slow
                # drop and a contact (babyz/toys.md#the-drum).
                sounds = json.loads(re.search(r'id="playroom-toy-audio">(.*?)</script>', html)[1])
                self.assertEqual((sounds["drum"]["beat"], len(sounds["drum"]["clips"])), ([0], 1))
                self.assertEqual((sounds["plasticPickup"]["pickup"], len(sounds["plasticPickup"]["clips"])),
                                 ([0, 1, 2], 3))
                self.assertEqual((sounds["plastic"]["contact"], len(sounds["plastic"]["clips"])), ([0, 1, 2], 3))
                for event, call in (("pickup", 'playFoley(toySounds.plasticPickup, "pickup")'),
                                    ("drop", 'playFoley(toySounds.plastic, "contact")'),
                                    ("contact", 'playFoley(toySounds.plastic, "contact")'),
                                    ("beat", 'playFoley(toySounds.drum, "beat", 0)')):
                    self.assertIn(f'toyScene.addEventListener("babyz-drum-{event}", () => {call});', html)

    def test_room_without_a_first_fill_ball_or_its_module_draws_every_toy_in_its_image(self):
        (self.toys / "Rubber Star Ball.toy").unlink()
        html, drawn = self.page()
        self.assertNotIn('class="movable-toy"', html)
        # With no toy to offer, the pose view leaves the reach out.
        self.assertIs(self.pose_options["reach"], False)
        self.assertNotIn("playroom-toy-audio", html)
        self.assertNotIn("Press the ball", html)
        self.assertEqual(sorted(drawn), ["PLAYROOM_STATIC_WINDOW", "PLAYROOM_WIND"])
        (self.root / "Resource/Area/Back Yard.env").write_bytes(resource_pe({
            ("BMP", "BACKYARD"): bitmap(64, 48, [bytes(64)] * 48),
            ("SRF", "BACKYARD"): surface_map({"cellSize": 8, "materials": ["0" * 8], "horizon": [30] * 8,
                                              "lowest": [0] * 8}),
            **filmstrip("BACKYARD_DINO", (("Dino", (2, 2, 6, 6), 9),))})[0])
        html, _ = self.page("Back Yard")
        self.assertIn('<div class="scene" data-room="Back Yard">', html)
        self.assertNotIn('class="movable-toy"', html)


if __name__ == "__main__":
    unittest.main()
