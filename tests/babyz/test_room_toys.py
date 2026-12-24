"""The Playroom's Rubber Star Ball, Firetruck, Rattle, Floor Piano and Drum, the Family Room's Train and Plane, the
Clothes Closet's Rubber Ducky and the Back Yard's Beach Ball and Rubber Duo Ball on the room page from authored
resources: carried as the Nursery's ball, kept under their room's name, with their own sounds and the ground's, and a
closet's toy that the first fill does not place (tools/babyz/room_browser.py, babyz/toys.md). The Clothes Closet's
diapers taken off a baby and its diaper genie come from the same resources (tools/babyz/diaper_genie.py,
babyz/clothing.md)."""

from html.parser import HTMLParser
import json
from pathlib import Path
import re
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError
from tests.babyz.test_kitchen_scene import COLORS, filmstrip, string_block, write_cookie_jar
from tests.babyz.clothing_fixture import HAT, write_garment
from tests.babyz.test_nursery_inventory import pcm_clip
from tests.babyz.test_nursery_props import RATTLE, bitmap, single_pose
from tests.babyz.test_room_inventory import catalogue, saved
from tests.babyz.test_room_scenes import FAMILY_ROOM, pixel_filmstrip
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz import room_browser
from tools.babyz.chest import chest_pictures
from tools.babyz.pose_preview import SCRIPT_SOUND_LISTENER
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


def toy_attributes(svg):
    """Read a movable toy's two opening tags without decoding its frame images."""
    end = svg.index(">", svg.index("<g ")) + 1
    (outer, view), (inner, toy) = Tags(svg[:end]).tags
    if outer != "svg" or inner != "g":
        raise AssertionError("Expected a movable toy SVG and its group.")
    return view, toy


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

    def page(self, room: str = "Playroom", *, larger: bool = False, pose: str = POSE,
             toy_placements: Path | None = None) -> tuple[str, list[str]]:
        """The room's page with the pose view `pose` and the layers its one image above the backdrop draws. The options
        the page gave its pose view are kept in `pose_options`."""
        drawn = []
        draw = room_browser.draw_layers

        def record(indices, width, height, layers):
            drawn.extend(layer["name"] for layer in layers)
            draw(indices, width, height, layers)

        output = self.root / f"{room.lower().replace(' ', '-')}.html"
        with (patch("tools.babyz.room_browser.entry_pose_view", return_value=pose) as pose_view,
              patch("tools.babyz.room_browser.larger_layout", return_value=larger),
              patch("tools.babyz.room_browser.draw_layers", side_effect=record)):
            write_room_page(self.root, room, output, toy_placements=toy_placements)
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
                self.assertEqual(drawn, ["PLAYROOM_STATIC_WINDOW"])
                self.assertLess(html.index('<img style="inset:0;width:100%;height:100%"'), html.index('class="movable-toy"'))
                self.assertLess(html.index('class="movable-toy"'), html.index('aria-label="Baby in the Playroom"'))
                self.assertIn('<div class="scene" data-room="Playroom">', html)
                self.assertEqual(html.count("export function bindMovableToys"), 1)
                self.assertIn("Press the ball and drag to carry it.", html)
                self.assertIn(f"in the {'larger' if larger else 'smaller'} window layout", html)
                self.assertEqual([attrs["data-stain-area"] for tag, attrs in tags if "data-nursery-window" in attrs],
                                 ["0,0,4,4"])

    def test_saved_playroom_keeps_the_copies_apart_and_the_closet_gives_fresh_toys(self):
        self.playroom_closet()
        self.beach_ball()
        host = self.root / "Host Playroom's AlpoInfo.lkv"
        # Two Beach Balls with the same session, separated in the host by the room's Star Ball. All three
        # rectangles end on the same row, where the draw order keeps creation order.
        beach = bytearray(saved(r"\Resource\Toyz\Beach Ball.toy", "Beach Ball", 7, (20, 30, 20, 30)))
        for adjective, value in ((8, 67), (10, 62), (21, 29), (22, -2), (26, 84)):
            struct.pack_into("<i", beach, 0x220 + adjective * 4, value)
        star = saved(r"\RESOURCE\TOYZ\RUBBER STAR BALL.TOY", "Rubber Star Ball", -3, (43, 29, 49, 35))
        other_record = bytearray(beach)
        struct.pack_into("<4i", other_record, 0x210, 54, 25, 64, 35)
        struct.pack_into("<i", other_record, 0x220 + 8 * 4, 45)
        host.write_bytes(beach + star + other_record)
        html, drawn = self.page(toy_placements=host)
        self.assertEqual(drawn, ["PLAYROOM_STATIC_WINDOW"])
        self.assertIn("The Playroom with its saved toys", html)
        self.assertIn('data-closet-item="beach-ball"', html)
        tags = Tags(html).tags
        models = [attrs for tag, attrs in tags if tag == "g" and "data-toy-kind" in attrs]
        self.assertEqual([g["id"] for g in models], ["playroom-beach-ball", "playroom-beach-ball-7",
                                                     "playroom-star-ball--3", "playroom-beach-ball-7-2"])
        model, first, star, other = models
        self.assertEqual(tags[tags.index(("g", model)) - 1][1]["display"], "none")
        self.assertNotIn("data-placement", model)
        self.assertNotIn("data-friction", model)
        self.assertEqual((model["data-toy-size"], model["data-gravity"]), ("100", "30"))
        self.assertEqual([g["transform"] for g in (first, star, other)],
                         ["translate(15 25)", "translate(43 29)", "translate(54 25)"])
        self.assertEqual((first["data-toy-size"], other["data-toy-size"]), ("67", "45"))
        self.assertEqual(first["data-placement"], "20,30,20,30,62,84,29,-2")
        fields = tuple(map(int, model["data-toy-adjectives"].split(",")))
        self.assertEqual((fields[2], fields[6], fields[7], fields[8], fields[21], fields[26]), (2, 0, 8, 100, 30, -1))
        for group, record in ((first, beach), (other, other_record)):
            self.assertEqual(tuple(map(int, group["data-toy-adjectives"].split(","))),
                             struct.unpack_from("<39i", record, 0x220))
        self.assertEqual((first["data-gravity"], first["data-floor-offset"]), ("29", "-2"))
        self.assertEqual(html.count('toyScene.addEventListener("babyz-beach-ball-drop",'), 1)

    def test_carried_toys_have_a_label_in_every_room(self):
        self.assertEqual(set(room_browser.CARRIED_MODULES), set(room_browser.TOY_LABELS) | set(room_browser.PICTURE_BOOKS))

    def test_cookie_jar_saved_in_the_playroom_can_still_give_a_cookie(self):
        write_cookie_jar(self.toys)
        host = self.root / "room.lkv"
        host.write_bytes(saved(r"\Resource\Toyz\Cookie Jar.toy", "Cookie Jar", 7, (26, 18, 34, 24)))
        html, _ = self.page(toy_placements=host)
        self.assertIn('id="playroom-cookie-jar-7"', html)
        self.assertIn('id="playroom-cookie" data-toy-kind="cookie"', html)
        self.assertIn('"babyz-cookie-pickup"', html)
        self.assertIn('the cookie jar', html)

    def test_saved_playroom_replaces_the_first_fill_and_skips_missing_or_other_classes(self):
        host = self.root / "Host Playroom's AlpoInfo.lkv"
        ball = bytearray(saved(r"\Resource\Toyz\Rubber Star Ball.toy", "Rubber Star Ball", 1, (6, 6, 6, 6)))
        struct.pack_into("<i", ball, 0x208, 1)
        missing = saved(r"\Resource\Toyz\Drum.toy", "Drum", 2, (0, 0, 0, 0))
        unknown = saved(r"\Resource\Toyz\Unknown.toy", "Rubber Star Ball", 3, (0, 0, 0, 0))
        host.write_bytes(ball + missing + unknown)
        html, _ = self.page(toy_placements=host)
        self.assertNotIn('data-toy-kind="star-ball"', html)
        self.assertFalse(self.pose_options["reach"])
        self.assertNotIn("Press the ball", html)
        host.write_bytes(ball[:-1])
        with self.assertRaisesRegex(AssetError, "Incomplete Playroom AlpoInfo record"):
            self.page(toy_placements=host)
        struct.pack_into("<i", ball, 0x208, 0)
        struct.pack_into("<4i", ball, 0x210, 23, 8, 19, 12)
        host.write_bytes(ball)
        with self.assertRaisesRegex(AssetError, "Unsupported saved draw rectangle"):
            self.page(toy_placements=host)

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
        self.assertEqual(drawn, ["PLAYROOM_STATIC_WINDOW"])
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
        self.assertEqual(drawn, ["PLAYROOM_STATIC_WINDOW"])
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
        # A Rattle in the travelling chest can reach sandy ground. The ground sounds between these two recordings.
        drop = 'playFoley(toySounds.rattle, "drop")'
        shake = '{ if (rattleShake?.paused !== false) rattleShake = playFoley(toySounds.rattle, "pickup"); }'
        for event, call in (("pickup", 'playFoley(toySounds.rattle, "pickup")'), ("drop", drop),
                            ("plastic", 'playFoley(toySounds.plastic, "contact")'),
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
        piano[10, 1003] = catalogue(("Sprite_Piano_F1", 10044, 0x1083))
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
        self.assertEqual(group["data-toy-class"], "10044")
        adjectives = tuple(map(int, group["data-toy-adjectives"].split(",")))
        self.assertEqual(len(adjectives), 39)
        self.assertEqual({i: n for i, n in enumerate(adjectives) if n != -1},
                         {0: 6, 2: 37, 6: 5, 7: 8, 8: 100, 9: 50, 10: 50, 19: 10, 21: 50, 22: 0,
                          23: 10, 24: 10, 26: 10, 34: 100, 38: 0})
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
        self.assertEqual(drawn, ["PLAYROOM_STATIC_WINDOW"])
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
        drum[10, 1003] = catalogue(("Sprite_Drum_X1", 10030, 0x1083))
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
                self.assertEqual(group["data-toy-class"], "10030")
                adjectives = tuple(map(int, group["data-toy-adjectives"].split(",")))
                self.assertEqual(len(adjectives), 39)
                self.assertEqual({i: n for i, n in enumerate(adjectives) if n != -1},
                                 {0: 6, 2: 25, 6: 0, 7: 8, 8: 100, 21: 50, 22: 0, 34: 100, 38: 0})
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
                self.assertEqual(drawn, ["PLAYROOM_STATIC_WINDOW"])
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

    def plastic_sounds(self):
        # The global list's plastic drops of slots 29 to 31 and plastic pickups of slots 42 to 44, each with its
        # recording.
        rows = (["Sounds root path=."] + ["unused.wav"] * 26 + ["pick1.wav", "pick2.wav", "unused.wav"]
                + [f"plastic{n}.wav" for n in (1, 2, 3)] + ["unused.wav"] * 10 + [f"lift{n}.wav" for n in (1, 2, 3)])
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
            ("TXT", "SOUNDS_GLOBAL"): "\r\n".join(rows).encode()})[0])
        (self.root / "Resource/BabyzSnd.dll").write_bytes(resource_pe({
            ("WAV", "PICK1"): pcm_clip(b"\x03\x04"), ("WAV", "PICK2"): pcm_clip(b"\x05\x06"),
            **{("WAV", f"PLASTIC{n}"): pcm_clip(bytes([n, 9])) for n in (1, 2, 3)},
            **{("WAV", f"LIFT{n}"): pcm_clip(bytes([n, 10])) for n in (1, 2, 3)}})[0])

    def family_room_toys(self):
        # The Family Room's props, Train, Plane and Tall Green Plant, each with three groups, ten by six pixels and no
        # sound list the page plays.
        (self.root / "Resource/Area/Family Room.env").write_bytes(resource_pe({
            ("BMP", "FAMILYROOM"): bitmap(64, 48, [bytes(64)] * 48),
            ("SRF", "FAMILYROOM"): surface_map({"cellSize": 8, "materials": ["0" * 8], "horizon": [30] * 8,
                                                "lowest": [0] * 8}),
            **{key: data for name, frames in FAMILY_ROOM.items() for key, data in filmstrip(name, frames).items()}})[0])
        for name, strip, color in (("Train", "TRAIN_X1", 70), ("Plane", "PLANE_X1", 80),
                                   ("Tall Green Plant", "PLANT_X1", 90)):
            (self.toys / f"{name}.toy").write_bytes(resource_pe(filmstrip(strip, (
                ("RestingA", (0, 0, 10, 6), color), ("GrabbedA", (0, 0, 10, 6), color + 1),
                ("DroppedA", (0, 0, 10, 6), color + 2))))[0])
        self.plastic_sounds()

    def test_small_house_keeps_hidden_models_for_large_layout_toys_but_imported_records_replace_them(self):
        self.family_room_toys()
        rooms = []
        write_room_page(self.root, "Family Room", None, house=rooms, pose_view=POSE, smaller_layout=True)
        small = rooms[0].parts
        tags = Tags(small.scene).tags
        views = [a for tag, a in tags if tag == "svg" and a.get("class") == "movable-toy"]
        self.assertEqual([a.get("display") for a in views], ["none"] * 3)
        self.assertEqual([a["id"] for tag, a in tags if tag == "g" and "data-larger-only" in a],
                         ["family-room-tall-green-plant", "family-room-train", "family-room-plane"])
        self.assertNotIn("the train", small.instructions)
        self.assertIn("babyz-train-pickup", small.lines)
        host = self.root / "Host Family Room's AlpoInfo.lkv"
        host.write_bytes(b"")
        write_room_page(self.root, "Family Room", None, house=rooms, pose_view=POSE, smaller_layout=True,
                        toy_placements=host)
        self.assertNotIn('class="movable-toy"', rooms[1].parts.scene)

    def test_family_room_carries_its_train_and_plane_of_the_larger_layout_with_flavor_8_sounds(self):
        self.family_room_toys()
        # Only the larger layout's first fill places them.
        html, _ = self.page("Family Room")
        self.assertNotIn('class="movable-toy"', html)
        (self.root / "family-room.html").unlink()
        html, drawn = self.page("Family Room", larger=True)
        tags = Tags(html).tags
        for name, kind in (("Train", "train"), ("Plane", "plane"), ("Tall Green Plant", "tall-green-plant")):
            point, = [point for toy, point in ROOMS["Family Room"].larger if toy == name]
            group, = [attrs for tag, attrs in tags if tag == "g" and attrs.get("data-toy-kind") == kind]
            # SetDrawPoint centres RestingA on the first-fill point, and InitToyExtraCode gives the size 100.
            self.assertEqual((group["id"], group["data-room"], group["role"], group["aria-label"],
                              group["data-toy-size"], group["transform"]),
                             (f"family-room-{kind}", "Family Room", "button", name, "100",
                              f"translate({point[0] - 5} {point[1] - 3})"))
        self.assertEqual([attrs["data-toy-frame"] for tag, attrs in tags if tag == "image" and "data-toy-frame" in attrs],
                         ["RestingA", "GrabbedA", "DroppedA"] * 3)
        # Host::FixZOrder draws the plant, Plane and Train by the bottoms of their rectangles, 281, 440 and 516.
        self.assertNotIn("Tall Green Plant", drawn)
        self.assertLess(html.index('id="family-room-tall-green-plant"'), html.index('id="family-room-plane"'))
        self.assertNotIn("Train", drawn)
        self.assertNotIn("Plane", drawn)
        self.assertLess(html.index('id="family-room-plane"'), html.index('id="family-room-train"'))
        self.assertLess(html.index('id="family-room-train"'), html.index('aria-label="Baby in the Family Room"'))
        self.assertIn("Press the tall green plant, the plane or the train and drag to carry it.", html)
        self.assertIs(self.pose_options["reach"], True)
        # Without a foley of their own they play flavor 8's plastic pickups, drops and contacts
        # (babyz/toys.md#the-train-and-the-plane).
        sounds = json.loads(re.search(r'id="family-room-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual((sounds["plasticPickup"]["pickup"], len(sounds["plasticPickup"]["clips"])), ([0, 1, 2], 3))
        self.assertEqual((sounds["plastic"]["contact"], len(sounds["plastic"]["clips"])), ([0, 1, 2], 3))
        self.assertEqual(set(sounds), {"plastic", "plasticPickup"})
        self.assertIn("""const toyScene = document.querySelector('.scene[data-room="Family Room"]');""", html)
        for kind in ("train", "plane", "tall-green-plant"):
            for event, call in (("pickup", 'playFoley(toySounds.plasticPickup, "pickup")'),
                                ("drop", 'playFoley(toySounds.plastic, "contact")'),
                                ("contact", 'playFoley(toySounds.plastic, "contact")')):
                self.assertIn(f'toyScene.addEventListener("babyz-{kind}-{event}", () => {call});', html)

    def test_family_room_hangs_its_cuckoo_clock_with_its_face_its_pendulum_and_its_walls(self):
        (self.root / "Resource/Area/Family Room.env").write_bytes(resource_pe({
            ("BMP", "FAMILYROOM"): bitmap(64, 48, [bytes(64)] * 48),
            ("SRF", "FAMILYROOM"): surface_map({"cellSize": 8, "materials": ["0" * 8], "horizon": [30] * 8,
                                                "lowest": [0] * 8}),
            **{key: data for name, frames in FAMILY_ROOM.items() for key, data in filmstrip(name, frames).items()}})[0])
        # The clock's groups in the order of the installed filmstrip, with a pendulum and a cuckoo of two frames each,
        # and the face of each of the first five frames 14 places after it. Flag 2 starts a group and flag 4 ends it.
        clock = filmstrip("CLOC_C1", (
            ("GrabbedA", (0, 0, 8, 12), 40, 6), ("DroppedA", (0, 0, 8, 12), 41, 6), ("RestingA", (0, 2, 9, 11), 42, 6),
            ("MountedA", (0, 0, 8, 12), 43, 6), ("HangingA", (0, 0, 8, 8), 44, 6),
            ("TimeA", (2, 8, 6, 12), 45, 2), ("", (3, 8, 7, 12), 46, 4),
            ("BirdA", (0, 0, 8, 8), 47, 2), ("", (0, 0, 8, 8), 48, 4),
            *(("Pad", (0, 0, 1, 1), 49, 6),) * 5,
            ("GrabbedB", (2, 2, 6, 6), 50, 6), ("DroppedB", (2, 2, 6, 6), 51, 6), ("RestingB", (2, 4, 6, 8), 52, 6),
            ("MountedB", (2, 2, 6, 6), 53, 6), ("HangingB", (2, 3, 6, 7), 54, 6)))
        names = ["cuckoo1", "ckhook1", "ckhook2", "ckhook3", "tick"]
        rows = ["Sounds root path=.", *(f"{name}.wav" for name in names), ""]
        clock["TXT", "SOUNDS_CLOC_C1"] = "\r\n".join(rows).encode()
        for number, name in enumerate(names):
            clock["WAV", name.upper()] = pcm_clip(bytes([number, 20]))
        (self.toys / "Cuckoo Clock.toy").write_bytes(resource_pe(clock)[0])
        # The global list's wooden drops of slots 32 to 34 and wooden pickups of slots 45 to 47.
        rows = (["Sounds root path=."] + ["unused.wav"] * 32 + [f"wood{n}.wav" for n in (1, 2, 3)]
                + ["unused.wav"] * 10 + [f"take{n}.wav" for n in (1, 2, 3)])
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
            ("TXT", "SOUNDS_GLOBAL"): "\r\n".join(rows).encode()})[0])
        (self.root / "Resource/BabyzSnd.dll").write_bytes(resource_pe({
            **{("WAV", f"WOOD{n}"): pcm_clip(bytes([n, 11])) for n in (1, 2, 3)},
            **{("WAV", f"TAKE{n}"): pcm_clip(bytes([n, 12])) for n in (1, 2, 3)}})[0])
        # Only the larger layout's first fill places the clock.
        html, _ = self.page("Family Room")
        self.assertNotIn('class="movable-toy"', html)
        self.assertNotIn(room_browser.CLOCK_INSTRUCTIONS, html)
        (self.root / "family-room.html").unlink()
        html, drawn = self.page("Family Room", larger=True)
        tags = Tags(html).tags
        group, = [attrs for tag, attrs in tags if tag == "g" and attrs.get("data-toy-kind") == "cuckoo-clock"]
        point, = [point for toy, point in ROOMS["Family Room"].larger if toy == "Cuckoo Clock"]
        # SetDrawPoint centres HangingA, eight pixels square, on the first-fill point, and InitToyExtraCode gives the
        # size 100.
        self.assertEqual((group["id"], group["data-room"], group["role"], group["aria-label"], group["data-toy-size"],
                          group["transform"]),
                         ("family-room-cuckoo-clock", "Family Room", "button", "Cuckoo Clock", "100",
                          f"translate({point[0] - 4} {point[1] - 4})"))
        self.assertNotIn("Cuckoo Clock", drawn)
        # A new clock rests on HangingA, the one frame shown, and each frame carries the face of the frame 14 places
        # after it, or after HangingA for the cuckoo's frames.
        frames = [(attrs["data-toy-frame"], attrs["data-face"], "display" in attrs)
                  for tag, attrs in tags if tag == "image" and "data-toy-frame" in attrs]
        self.assertEqual(frames, [("HangingA", "2,3,6,7", False), ("GrabbedA", "2,2,6,6", True),
                                  ("DroppedA", "2,2,6,6", True), ("RestingA", "2,4,6,8", True),
                                  ("MountedA", "2,2,6,6", True), ("BirdA", "2,3,6,7", True), ("BirdA", "2,3,6,7", True)])
        # The path of the hands, empty until the clock's update draws it, comes before the pendulum's frames, which
        # stay hidden and take no press.
        marks = [(tag, attrs) for tag, attrs in tags if "data-clock-hands" in attrs or "data-clock-swing" in attrs]
        self.assertEqual([(tag, attrs.get("d"), attrs.get("display")) for tag, attrs in marks],
                         [("path", "", None), ("image", None, "none"), ("image", None, "none")])
        self.assertEqual([(attrs["x"], attrs["y"], attrs["width"], attrs["height"]) for _, attrs in marks[1:]],
                         [("2", "8", "4", "4"), ("3", "8", "4", "4")])
        self.assertIn(".movable-toy [data-clock-swing] { pointer-events:none }", html)
        # The scene names the room's walls, its region row 3, and no toy of its image, which this room has none of.
        scene, = [attrs for tag, attrs in tags if tag == "div" and attrs.get("class") == "scene"]
        self.assertEqual((scene["data-wall"], scene["data-wall-blockers"]),
                         ("410,-100,760,102;761,-100,1023,265;857,266,1023,366", ""))
        self.assertIn("Press the cuckoo clock and drag to carry it.", html)
        self.assertIn(room_browser.CLOCK_INSTRUCTIONS + room_browser.WALL_INSTRUCTIONS, html)
        # The clock's update comes after the module that binds the toys, once.
        driver = (Path(__file__).resolve().parents[2] / "web/babyz/cuckoo-clock.mjs").read_text(encoding="utf-8")
        self.assertEqual(html.count(f'<script type="module">{driver}</script>'), 1)
        self.assertLess(html.index("export function bindMovableToys"),
                        html.index(f'<script type="module">{driver}</script>'))
        # Its own cuckoo, hooks and tick, and flavor 12's wooden pickups and drops (babyz/toys.md#the-cuckoo-clock).
        sounds = json.loads(re.search(r'id="family-room-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual(set(sounds), {"cuckooClock", "wood", "woodPickup"})
        self.assertEqual({key: value for key, value in sounds["cuckooClock"].items() if key != "clips"},
                         {"cuckoo": [0], "hook": [1, 2, 3], "tick": [4]})
        self.assertEqual([len(sounds[bank]["clips"]) for bank in ("cuckooClock", "wood", "woodPickup")], [5, 3, 3])
        for event, call in (("pickup", 'playFoley(toySounds.woodPickup, "pickup")'),
                            ("drop", 'playFoley(toySounds.wood, "contact")'),
                            ("contact", 'playFoley(toySounds.wood, "contact")'),
                            ("hook", 'playFoley(toySounds.cuckooClock, "hook")'),
                            ("cuckoo", 'playFoley(toySounds.cuckooClock, "cuckoo", 0)'),
                            ("tick", 'playFoley(toySounds.cuckooClock, "tick", 0)')):
            self.assertIn(f'toyScene.addEventListener("babyz-cuckoo-clock-{event}", () => {call});', html)

    def test_cabinet_intercom_is_a_hidden_powered_model_with_plastic_sounds(self):
        from tools.babyz.closet import TOY_KINDS
        self.plastic_sounds()
        frames = ("OnResting", "OnGrabbed", "OnDropped")
        (self.toys / "Intercom.toy").write_bytes(resource_pe(
            filmstrip("INTERCOM_X1", [(group, (0, 0, 8, 8), 20 + i) for i, group in enumerate(frames)]))[0])
        layer, data, lines = room_browser.room_toys(self.root, "Clothes Closet", [], 64, 48, ["#000000"] * 256,
                                                     "1033", ["Intercom"])
        self.assertEqual(TOY_KINDS["Intercom"], "intercom")
        tags = Tags(layer).tags
        (index, group), = [(i, attrs) for i, (_, attrs) in enumerate(tags) if attrs.get("data-toy-kind") == "intercom"]
        self.assertEqual(tags[index - 1][1].get("display"), "none")
        self.assertEqual((group["id"], group["data-room"], group["data-toy-size"]),
                         ("clothes-closet-intercom", "Clothes Closet", "100"))
        self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', layer[:layer.index("</svg>")]), list(frames))
        bank = json.loads(re.search(r'id="clothes-closet-toy-audio">(.*?)</script>', data)[1])
        self.assertEqual(bank["plasticPickup"]["pickup"], [0, 1, 2])
        self.assertEqual(bank["plastic"]["contact"], [0, 1, 2])
        for event in ("pickup", "drop", "contact"):
            self.assertIn(f'"babyz-intercom-{event}"', lines)

    def test_clothes_closet_carries_its_rubber_ducky_with_its_own_squeaks(self):
        # The Clothes Closet's props, with the mirror's glass over the backdrop, and the Ducky with its hand's groups,
        # eight by eight pixels, and its own five squeaks.
        glass = (9, 253, 253, 9)
        (self.root / "Resource/Area/Clothes Closet.env").write_bytes(resource_pe({
            ("BMP", "CLOTHESCLOSET"): bitmap(240, 48, [bytes(240)] * 48),
            ("SRF", "CLOTHESCLOSET"): surface_map({"cellSize": 8, "materials": ["5d" * 15], "horizon": [30] * 30,
                                                   "lowest": [0] * 30}),
            **filmstrip("CHANGEROOM_DIAPER_GENIE", (("Closed", (40, 2, 44, 5), 14),)),
            **filmstrip("CHANGEROOM_CLOTHESCLOS", (("EntireArea", (16, 3, 18, 5), 15),)),
            **filmstrip("CHANGEROOM_CLOTHESCLOS_BOTTOM", (("EntireArea", (50, 6, 54, 10), 16),)),
            **filmstrip("CHANGEROOM_MEDCAB", (("CabClosed", (61, 1, 64, 4), 17), ("EntireArea", (60, 1, 66, 4), 5))),
            **pixel_filmstrip("CHANGEROOM_MIRROR", "EntireArea", (230, 2, 234, 6),
                              (glass, glass, glass, (9,) * 4))})[0])
        (self.toys / "Rubber Ducky.toy").write_bytes(resource_pe({
            ("TXT", "SOUNDS_DUCKY_X1"): "\r\n".join(["Sounds root path=."]
                                                    + [f"ducky{n}.wav" for n in range(1, 6)]).encode(),
            **{("WAV", f"DUCKY{n}"): pcm_clip(bytes([n, 11])) for n in range(1, 6)},
            **filmstrip("DUCKY_X1", (("RestingA", (0, 0, 8, 8), 60), ("GrabbedA", (0, 0, 8, 8), 61),
                                     ("DroppedA", (0, 0, 8, 8), 62)))})[0])
        html, drawn = self.page("Clothes Closet", larger=True)
        tags = Tags(html).tags
        point, = [point for toy, point in ROOMS["Clothes Closet"].larger if toy == "Rubber Ducky"]
        group, = [attrs for tag, attrs in tags if tag == "g" and attrs.get("data-toy-kind") == "ducky"]
        # SetDrawPoint centres RestingA on the first-fill point. InitToyExtraCode draws a size of 35 to 45, and the
        # first fill's Ducky keeps 35 (babyz/toys.md#the-rubber-ducky).
        self.assertEqual((group["id"], group["data-room"], group["role"], group["aria-label"], group["data-toy-size"],
                          group["transform"]),
                         ("clothes-closet-ducky", "Clothes Closet", "button", "Rubber Ducky", "35",
                          f"translate({point[0] - 4} {point[1] - 4})"))
        self.assertEqual([attrs["data-toy-frame"] for tag, attrs in tags if tag == "image" and "data-toy-frame" in attrs],
                         ["RestingA", "GrabbedA", "DroppedA"])
        self.assertNotIn("Rubber Ducky", drawn)
        self.assertLess(html.index('id="clothes-closet-ducky"'), html.index('aria-label="Baby in the Clothes Closet"'))
        self.assertIn("Press the rubber ducky and drag to carry it.", html)
        self.assertIs(self.pose_options["reach"], True)
        # Its PlayFoleySound plays one of its five squeaks for a pickup, a drop and a contact alike.
        sounds = json.loads(re.search(r'id="clothes-closet-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual(set(sounds), {"ducky"})
        self.assertEqual((sounds["ducky"]["squeak"], len(sounds["ducky"]["clips"])), ([0, 1, 2, 3, 4], 5))
        for event in ("pickup", "drop", "contact"):
            self.assertIn(f'toyScene.addEventListener("babyz-ducky-{event}", '
                          '() => playFoley(toySounds.ducky, "squeak"));', html)

    def test_clothes_closet_gives_the_hand_its_diapers_and_draws_the_diaper_genie_above_the_room(self):
        # The Clothes Closet's props, the diaper genie with both its frames and the window's sound list, four rows that
        # open it and three that shut it, the White Diaper with a clean and a dirty diaper's groups, a shirt and a hat.
        glass = (9, 253, 253, 9)
        (self.root / "Resource/Area/Clothes Closet.env").write_bytes(resource_pe({
            ("BMP", "CLOTHESCLOSET"): bitmap(240, 48, [bytes(240)] * 48),
            ("SRF", "CLOTHESCLOSET"): surface_map({"cellSize": 8, "materials": ["5d" * 15], "horizon": [30] * 30,
                                                   "lowest": [0] * 30}),
            **filmstrip("CHANGEROOM_DIAPER_GENIE", (("Closed", (40, 2, 44, 5), 14), ("Genie_State1", (39, 0, 44, 5), 18))),
            **filmstrip("CHANGEROOM_CLOTHESCLOS", (("EntireArea", (16, 3, 18, 5), 15),)),
            **filmstrip("CHANGEROOM_CLOTHESCLOS_BOTTOM", (("EntireArea", (50, 6, 54, 10), 16),)),
            **filmstrip("CHANGEROOM_MEDCAB", (("CabClosed", (61, 1, 64, 4), 17), ("EntireArea", (60, 1, 66, 4), 5))),
            **pixel_filmstrip("CHANGEROOM_MIRROR", "EntireArea", (230, 2, 234, 6),
                              (glass, glass, glass, (9,) * 4)),
            ("TXT", "SOUNDS_AREA_CLOTHESCLOSET_WINDOW"): "\r\n".join(["Sounds root path=."] + ["open.wav"] * 4
                                                                     + ["shut.wav"] * 3).encode(),
            ("WAV", "OPEN"): pcm_clip(b"\x07\x08"), ("WAV", "SHUT"): pcm_clip(b"\x09\x0a")})[0])
        write_garment(self.root, "White Diaper", "Clot_DiaperWhite", "Diaper", ("66 15 53 0 -1 1 0 -1",),
                      flags=0x800003)
        # The shirt's filmstrip names its resting frame DroppedA, as those of three installed garments do.
        write_garment(self.root, "Plaid Shirt", "Clot_Plaid", "Shirt", ("4 15 53 0 -1 1 0 -1",), flags=0x102003,
                      number=15002, groups=("DroppedA", "GrabbedA", "DroppedA"))
        write_garment(self.root, "Party Hat", "Clot_Hat", "Hat", flags=0x102003, number=15003, **HAT)
        # The global list's cloth drops of slots 16 to 22 and cloth pickups of slots 35 to 38, each with its recording.
        rows = (["Sounds root path=."] + ["unused.wav"] * 16 + [f"cloth{n}.wav" for n in range(7)] + ["unused.wav"] * 12
                + [f"lift{n}.wav" for n in range(4)])
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
            ("TXT", "SOUNDS_GLOBAL"): "\r\n".join(rows).encode()})[0])
        (self.root / "Resource/BabyzSnd.dll").write_bytes(resource_pe({
            **{("WAV", f"CLOTH{n}"): pcm_clip(bytes([n, 12])) for n in range(7)},
            **{("WAV", f"LIFT{n}"): pcm_clip(bytes([n, 13])) for n in range(4)}})[0])
        # A pose view that holds the changing table's frames.
        html, drawn = self.page("Clothes Closet", pose='<section id="pose"><g id="table-drop-0"></g></section>')
        tags = Tags(html).tags
        # The scene names the mirror's rectangle for a baby in new clothes.
        self.assertIn(' data-mirror="230,2,234,6"', html)
        # The glass, the two middle columns of the frame's first three rows, lies under everything that moves. It shows
        # the strip 215 pixels to the left flipped, so its pixel 231 shows pixel 17 of the room.
        self.assertIn('<svg class="mirror" viewBox="0 0 240 48" aria-hidden="true"><clipPath id="mirror-glass">'
                      '<path d="M231 2h2v3h-2v-2z"/></clipPath><g clip-path="url(#mirror-glass)"><g id="mirror-image" '
                      'data-strip="15,19" transform="matrix(-1 0 0 1 249 0)"></g></g>'
                      '<rect x="230" y="2" width="4" height="4" fill="none" pointer-events="all"/></svg>', html)
        self.assertLess(html.index('class="mirror"'), html.index('class="diaper-genie"'))
        self.assertIn("export function bindMirror", html)
        # The genie leaves the room's image and draws above it, below the toys and the baby, shut.
        self.assertNotIn("CHANGEROOM_DIAPER_GENIE", drawn)
        self.assertIn("CHANGEROOM_MEDCAB", drawn)
        self.assertIn('<svg class="diaper-genie" viewBox="0 0 240 48"><g id="diaper-genie" role="button" tabindex="0" '
                      'aria-label="Diaper pail" aria-pressed="false" pointer-events="all" cursor="pointer">', html)
        self.assertEqual([(attrs["data-genie-frame"], attrs["x"], attrs["y"], attrs["width"], attrs["height"],
                           attrs.get("display")) for tag, attrs in tags if tag == "image" and "data-genie-frame" in attrs],
                         [("Closed", "40", "2", "4", "3", None), ("Genie_State1", "39", "0", "5", "5", "none")])
        self.assertLess(html.index('<img style="inset:0;width:100%;height:100%"'), html.index('class="diaper-genie"'))
        self.assertLess(html.index('class="diaper-genie"'), html.index('class="movable-toy"'))
        self.assertLess(html.index('class="movable-toy"'), html.index('aria-label="Baby in the Clothes Closet"'))
        self.assertIn(".scene .diaper-genie", html)
        # A closet or the baby gives the hand copies of the garments' models, each with the groups of its kind and the
        # gravity 15 of a garment. They lie in a template, so that a browser loads none of their pictures before.
        models, = re.findall(r'<template data-toy-models="">(.*?)</template>', html, re.DOTALL)
        self.assertEqual(html.count('class="movable-toy"'), models.count('class="movable-toy"'))
        groups = re.findall(r'<g id="clothes-closet-([^"]+)" data-toy-kind="([^"]+)".*? aria-label="([^"]+)".*?</g>',
                            models)
        self.assertEqual(groups, [("party-hat",) * 2 + ("Party Hat",), ("plaid-shirt",) * 2 + ("Plaid Shirt",),
                                  ("white-diaper",) * 2 + ("White Diaper",),
                                  ("dirty-white-diaper",) * 2 + ("Dirty White Diaper",)])
        for kind, name, state in (("plaid-shirt", "Plaid Shirt", "A"), ("white-diaper", "White Diaper", "A"),
                                  ("dirty-white-diaper", "White Diaper", "Dirty")):
            _, group = next(tag for tag in tags if tag[1].get("data-toy-kind") == kind)
            self.assertEqual((group["data-garment"], group["data-room"], group["data-gravity"]),
                             (name, "Clothes Closet", "15"))
            self.assertNotIn("data-toy-size", group)
            start = html.index(f'id="clothes-closet-{kind}"')
            self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', html[start:html.index("</svg>", start)]),
                             [group + state for group in ("Resting", "Grabbed", "Dropped")])
        # The hat's model holds no picture: the page draws its frames, whose rectangles take the pointer.
        _, hat = next(tag for tag in tags if tag[1].get("data-toy-kind") == "party-hat")
        self.assertEqual((hat["data-garment"], hat["data-model"], hat["data-gravity"], hat["transform"]),
                         ("Party Hat", "", "15", "translate(120 24)"))
        self.assertRegex(models, r'<g id="clothes-closet-party-hat" [^>]*></g>')
        self.assertIn(".movable-toy image, .movable-toy [data-toy-frame] rect { pointer-events:all; cursor:grab }",
                      html)
        # The shirt rests on the last frame of its drop.
        start = html.index('id="clothes-closet-plaid-shirt"')
        pictures = re.findall(r'data-toy-frame="(\w+)"[^>]* href="([^"]+)"', html[start:html.index("</svg>", start)])
        self.assertEqual(dict(pictures)["RestingA"], dict(pictures)["DroppedA"])
        self.assertNotEqual(dict(pictures)["RestingA"], dict(pictures)["GrabbedA"])
        # The clothes closet's slots give the shirt and the hat, and both closets for clothes take them back, but no
        # diaper.
        self.assertIn('data-closet-item="plaid-shirt" data-slot="1" data-entry="1" data-takes="plaid-shirt"', html)
        self.assertIn('data-closet-item="party-hat" data-slot="0" data-entry="0" data-takes="party-hat"', html)
        self.assertEqual(re.findall(r'data-keeps="([^"]+)"', html), ["party-hat,plaid-shirt"] * 2)
        self.assertIn("Drag clothes out of the closets and let go of them over the baby to dress it.", html)
        # Flavor 10's cloth pickup, drop and contact for every garment.
        sounds = json.loads(re.search(r'id="clothes-closet-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual(set(sounds), {"clothPickup", "cloth"})
        self.assertEqual((sounds["clothPickup"]["pickup"], len(sounds["clothPickup"]["clips"])), ([0, 1, 2, 3], 4))
        self.assertEqual((sounds["cloth"]["contact"], len(sounds["cloth"]["clips"])), (list(range(7)), 7))
        for event, call in (("pickup", 'toySounds.clothPickup, "pickup"'), ("drop", 'toySounds.cloth, "contact"'),
                            ("contact", 'toySounds.cloth, "contact"')):
            self.assertIn(f'toyScene.addEventListener("babyz-garment-{event}", () => playFoley({call}));', html)
        # The genie opens with one of the window list's slots 0 to 3 and shuts with one of slots 4 to 6, and its module
        # comes once.
        genie_sounds = json.loads(re.search(r'id="diaper-genie-audio">(.*?)</script>', html)[1])
        self.assertEqual((genie_sounds["open"], genie_sounds["close"], len(genie_sounds["clips"])),
                         ([0, 0, 0, 0], [1, 1, 1], 2))
        self.assertIn('document.addEventListener("babyz-diaper-genie-open", () => playFoley(genieSounds, "open"));', html)
        self.assertIn('document.addEventListener("babyz-diaper-genie-close", () => playFoley(genieSounds, "close"));',
                      html)
        self.assertEqual(html.count("export function bindDiaperGenie"), 1)
        self.assertIn("Keep pressing after the diaper comes off to carry it. Carry a dirty diaper over the diaper pail to "
                      "open it, and release it slowly there to throw it away. Press the pail to open or close it.", html)

    def test_playroom_closet_gives_a_train_from_a_hidden_model_where_the_first_fill_places_none(self):
        # The Playroom with its toy closet, and a Train in the closet's catalogue with its away frame.
        (self.root / "Resource/Area/Playroom.env").write_bytes(resource_pe({
            ("BMP", "PLAYROOM"): bitmap(64, 48, [bytes(64)] * 48),
            ("SRF", "PLAYROOM"): surface_map({"cellSize": 8, "materials": ["5d" * 4], "horizon": [30] * 8,
                                              "lowest": [0] * 8}),
            **filmstrip("PLAYROOM_WIND", (("Window_State1", (0, 0, 4, 4), 1), ("Window_State0", (0, 0, 4, 4), 2))),
            **filmstrip("PLAYROOM_STATIC_WINDOW", (("Static_Wind", (8, 0, 12, 4), 3),)),
            **filmstrip("PLAYROOM_CLOSET", (("EntireArea", (0, 0, 40, 40), 4),))})[0])
        (self.toys / "Train.toy").write_bytes(resource_pe({
            (10, 1003): catalogue(("Sprite_Train_X1", 10074, 0x1083)), (6, 63): string_block("Train_X1"),
            **filmstrip("TRAIN_X1_AWAY", (("AwayA", (0, 0, 4, 6), 90),)),
            **filmstrip("TRAIN_X1", (("RestingA", (0, 0, 10, 6), 70), ("GrabbedA", (0, 0, 10, 6), 71),
                                     ("DroppedA", (0, 0, 10, 6), 72)))})[0])
        self.plastic_sounds()
        html, _ = self.page()
        tags = Tags(html).tags
        # The model is hidden, keeps the Playroom's name for the Train and the size InitToyExtraCode gives it, and comes
        # after the room's own ball.
        index, (_, group) = next((index, tag) for index, tag in enumerate(tags) if tag[1].get("data-toy-kind") == "train")
        self.assertEqual((group["id"], group["data-room"], group["data-toy-size"]), ("playroom-train", "Playroom", "100"))
        self.assertEqual((tags[index - 1][0], tags[index - 1][1]["class"], tags[index - 1][1].get("display")),
                         ("svg", "movable-toy", "none"))
        self.assertLess(html.index('id="playroom-star-ball"'), html.index('id="playroom-train"'))
        self.assertEqual(html.count('data-toy-kind="train"'), 1)
        # The closet's slot gives the hand a Train, and the closet takes one back.
        self.assertIn('data-closet-item="train" data-slot="0" data-entry="0" data-takes="train"', html)
        self.assertIn('data-keeps="train" data-drop="0,0,40,40"', html)
        self.assertIn("Drag the train out of the closet to take one. Release a toy slowly over the closet to put it "
                      "back.", html)
        # Its sounds come with it.
        self.assertIn('toyScene.addEventListener("babyz-train-pickup", () => playFoley(toySounds.plasticPickup, '
                      '"pickup"));', html)

    def test_ball_shows_the_rolling_groups_its_filmstrip_names(self):
        # The ball's three groups and two of its rolling groups, UsedA with two frames and UsedH with one.
        ball = filmstrip("BALL_S1", (("RestingA", (0, 0, 6, 6), 30, 6), ("GrabbedA", (0, 0, 6, 6), 31, 6),
                                     ("DroppedA", (0, 0, 6, 6), 32, 6), ("UsedA", (0, 0, 6, 6), 33, 2),
                                     ("", (0, 0, 6, 6), 34, 4), ("UsedH", (0, 0, 6, 6), 35, 6)))
        ball["TXT", "SOUNDS_BALL_S1"] = b"Sounds root path=.\r\nball.wav"
        ball["WAV", "BALL"] = pcm_clip(b"\x01\x02")
        (self.toys / "Rubber Star Ball.toy").write_bytes(resource_pe(ball)[0])
        html, _ = self.page()
        images = [attrs for tag, attrs in Tags(html).tags if tag == "image" and "data-toy-frame" in attrs]
        # Sprite_Ball::RunUpdate pushes only the rolling groups the filmstrip names, so the element holds those, after
        # the hand's groups, with the resting frame alone shown (babyz/toys.md#the-roll-of-the-balls).
        self.assertEqual([(image["data-toy-frame"], image.get("display")) for image in images],
                         [("RestingA", None), ("GrabbedA", "none"), ("DroppedA", "none"), ("UsedA", "none"),
                          ("UsedA", "none"), ("UsedH", "none")])

    def playroom_closet(self):
        (self.root / "Resource/Area/Playroom.env").write_bytes(resource_pe({
            ("BMP", "PLAYROOM"): bitmap(64, 48, [bytes(64)] * 48),
            ("SRF", "PLAYROOM"): surface_map({"cellSize": 8, "materials": ["5d" * 4], "horizon": [30] * 8,
                                              "lowest": [0] * 8}),
            **filmstrip("PLAYROOM_WIND", (("Window_State1", (0, 0, 4, 4), 1), ("Window_State0", (0, 0, 4, 4), 2))),
            **filmstrip("PLAYROOM_STATIC_WINDOW", (("Static_Wind", (8, 0, 12, 4), 3),)),
            **filmstrip("PLAYROOM_CLOSET", (("EntireArea", (0, 0, 40, 40), 4),))})[0])

    def test_playroom_closet_gives_a_duo_ball_from_a_hidden_model_that_draws_its_size(self):
        self.playroom_closet()
        (self.toys / "Rubber Duo Ball.toy").write_bytes(resource_pe({
            (10, 1003): catalogue(("Sprite_Ball_D1", 10040, 0x1083)), (6, 63): string_block("Ball_D1"),
            ("TXT", "SOUNDS_BALL_D1"): b"Sounds root path=.\r\nball.wav", ("WAV", "BALL"): pcm_clip(b"\x07\x08"),
            **filmstrip("BALL_D1_AWAY", (("AwayA", (0, 0, 4, 6), 90),)),
            **filmstrip("BALL_D1", (("RestingA", (0, 0, 6, 6), 80, 6), ("GrabbedA", (0, 0, 6, 6), 81, 6),
                                    ("DroppedA", (0, 0, 6, 6), 82, 6), ("UsedE", (0, 0, 6, 6), 83, 6)))})[0])
        html, _ = self.page()
        tags = Tags(html).tags
        # The model is hidden, keeps the Playroom's name and carries no size: each copy draws its own
        # (web/babyz/intercom.mjs). It comes after the room's own ball and holds its rolling group.
        index, (_, group) = next((index, tag) for index, tag in enumerate(tags)
                                 if tag[1].get("data-toy-kind") == "duo-ball")
        self.assertEqual((group["id"], group["data-room"], group.get("data-toy-size")),
                         ("playroom-duo-ball", "Playroom", None))
        self.assertEqual((tags[index - 1][0], tags[index - 1][1].get("display")), ("svg", "none"))
        self.assertLess(html.index('id="playroom-star-ball"'), html.index('id="playroom-duo-ball"'))
        start = html.index('id="playroom-duo-ball"')
        self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', html[start:html.index("</svg>", start)]),
                         ["RestingA", "GrabbedA", "DroppedA", "UsedE"])
        # The closet's slot gives the hand a Duo Ball, and the closet takes one back.
        self.assertIn('data-closet-item="rubber-duo-ball" data-slot="0" data-entry="0" data-takes="duo-ball"', html)
        self.assertIn('data-keeps="duo-ball" data-drop="0,0,40,40"', html)
        self.assertIn("Drag the duo ball out of the closet to take one.", html)
        # Flavor 9's pickup, the Star Ball's, and its own ball.wav for a slow drop and a contact.
        sounds = json.loads(re.search(r'id="playroom-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual((sounds["duoBall"]["drop"], len(sounds["duoBall"]["clips"])), ([0], 1))
        for event, call in (("pickup", 'toySounds.pickup, "pickup"'), ("drop", 'toySounds.duoBall, "drop", 0'),
                            ("contact", 'toySounds.duoBall, "drop", 0')):
            self.assertIn(f'toyScene.addEventListener("babyz-duo-ball-{event}", () => playFoley({call}));', html)

    def test_playroom_closet_dolls_and_saved_copies_share_the_models_but_keep_their_own_sizes_and_foley(self):
        self.playroom_closet()
        names = ("Teddy Bear", "Big Teddy Bear", "Panda Bear", "Clown Doll", "Pink Rag Doll", "Brown Rag Doll")
        for index, name in enumerate(names, 1):
            film = f"DOLL_T{index}"
            count = 16 if index == 4 else 7
            (self.toys / f"{name}.toy").write_bytes(resource_pe({
                (10, 1003): catalogue((f"Sprite_Doll_T{index}", 10022 + index, 0x81 if index == 2 else 0x1081)),
                (6, 63): string_block(f"Doll_T{index}"),
                ("TXT", f"SOUNDS_{film}"): "\r\n".join(["Sounds root path=."]
                                                       + [f"slot{n}.wav" for n in range(count)]).encode(),
                **{("WAV", f"SLOT{n}"): pcm_clip(bytes([index, n])) for n in range(count)},
                **filmstrip(f"{film}_AWAY", (("AwayA", (0, 0, 4, 6), index),))})[0])
        host = self.root / "Host Playroom's AlpoInfo.lkv"
        records = bytearray()
        for name, x, size in (("Big Teddy Bear", 7, 100), ("Clown Doll", 19, 71), ("Clown Doll", 31, 75)):
            record = bytearray(saved(f"\\Resource\\Toyz\\{name}.toy", name, 3, (x - 3, 23, x + 3, 33)))
            for adjective, value in ((8, size), (10, 40), (21, 50), (26, 82)):
                struct.pack_into("<i", record, 0x220 + adjective * 4, value)
            records.extend(record)
        host.write_bytes(records)
        with patch("tools.babyz.doll_model.playable_dolls", return_value={"actions": {4: [297]}}) as prepare:
            html, drawn = self.page(toy_placements=host)
        self.assertEqual(prepare.call_count, 1)
        self.assertEqual(prepare.call_args.args[2], sorted(names))
        self.assertEqual(drawn, ["PLAYROOM_STATIC_WINDOW"])
        self.assertEqual(html.count('id="movable-dolls"'), 1)
        self.assertLess(html.index("export function bindDolls"), html.index("export function bindMovableToys"))
        self.assertIn('from "babyz-module/babyz/live-models.mjs"', html)
        tags = Tags(html).tags
        slots = {attrs["data-takes"] for _, attrs in tags if "data-takes" in attrs}
        self.assertEqual(slots, {"clown-doll", "brown-rag-doll", "pink-rag-doll", "panda-bear", "teddy-bear"})
        toys = {attrs["id"]: attrs for _, attrs in tags if "data-doll" in attrs}
        self.assertEqual(len(toys), len(slots) + 3)
        for kind in slots:
            group = toys[f"playroom-{kind}"]
            self.assertEqual(tags[tags.index(("g", group)) - 1][1]["display"], "none")
            self.assertEqual(group["data-toy-size"], "75")
            self.assertNotIn("data-placement", group)
        for kind, x, size in (("big-teddy-bear-3", 7, "100"), ("clown-doll-3", 19, "71"), ("clown-doll-3-2", 31, "75")):
            group = toys[f"playroom-{kind}"]
            self.assertEqual((group["transform"], group["data-toy-size"]), (f"translate({x} 28)", size))
        sounds = json.loads(re.search(r'id="playroom-toy-audio">(.*?)</script>', html)[1])
        for kind in slots | {"big-teddy-bear"}:
            self.assertEqual(sounds[kind]["own"], list(range(7)))
            for event in ("pickup", "drop", "contact"):
                self.assertEqual(html.count(f'toyScene.addEventListener("babyz-{kind}-{event}",'), 1)
        self.assertEqual(sounds["clown-doll"]["extra"], list(range(7, 16)))

    def test_stuffed_man_is_carried_only_in_the_larger_attic_or_from_a_saved_placement(self):
        (self.root / "Resource/Area/Attic.env").write_bytes(resource_pe({
            ("BMP", "ATTIC"): bitmap(64, 48, [bytes(64)] * 48),
            ("SRF", "ATTIC"): surface_map({"cellSize": 8, "materials": ["0" * 8], "horizon": [30] * 8,
                                           "lowest": [0] * 8}),
            **filmstrip("ATTIC_WINDOW", (("Window_State1", (0, 0, 4, 4), 1), ("Window_State0", (0, 0, 4, 4), 2))),
            **filmstrip("ATTIC_CLOSET", (("EntireArea", (0, 0, 40, 40), 4),))})[0])
        (self.toys / "Stuffed Man.toy").write_bytes(resource_pe({
            (10, 1003): catalogue(("Sprite_Chew_W1", 10014, 3)), (6, 63): string_block("Chew_W1"),
            ("TXT", "SOUNDS_CHEW_W1"): b"Sounds root path=.\r\nTSqueeze1.wav\r\nTSqueeze2.wav",
            ("WAV", "TSQUEEZE1"): pcm_clip(b"\x02\x03"), ("WAV", "TSQUEEZE2"): pcm_clip(b"\x04\x05"),
            **filmstrip("CHEW_W1", tuple((group, (0, 0, 8, 10), 10 + index, 6) for index, group
                                        in enumerate(("GrabbedA", "DroppedA", "RestingA", "UsedA"))))})[0])
        # The only global clips needed are cloth drops, slots 16 to 22.
        rows = ["Sounds root path=."] + ["unused.wav"] * 16 + [f"cloth{n}.wav" for n in range(7)]
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
            ("TXT", "SOUNDS_GLOBAL"): "\r\n".join(rows).encode()})[0])
        (self.root / "Resource/BabyzSnd.dll").write_bytes(resource_pe({
            ("WAV", f"CLOTH{n}"): pcm_clip(bytes([n, 12])) for n in range(7)})[0])
        html, drawn = self.page("Attic", larger=True)
        self.assertNotIn("Stuffed Man", drawn)
        tags = Tags(html).tags
        toy, = [a for tag, a in tags if tag == "g" and a.get("data-toy-kind") == "stuffed-man"]
        self.assertEqual((toy["id"], toy["transform"]), ("attic-stuffed-man", "translate(789 602)"))
        self.assertNotIn("data-toy-size", toy)  # The first fill draws it at run time.
        self.assertEqual([a["data-toy-frame"] for tag, a in tags if "data-toy-frame" in a],
                         ["RestingA", "GrabbedA", "DroppedA", "UsedA"])
        sounds = json.loads(re.search(r'id="attic-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual(sounds["stuffedMan"]["squeak"], [0, 1])
        self.assertEqual(sounds["cloth"]["contact"], list(range(7)))
        self.assertNotIn("clothPickup", sounds)
        for event in ("pickup", "use", "drop", "contact"):
            call = 'toySounds.stuffedMan, "squeak"' if event in ("pickup", "use") else 'toySounds.cloth, "contact"'
            self.assertIn(f'toyScene.addEventListener("babyz-stuffed-man-{event}", () => playFoley({call}));', html)
        (self.root / "attic.html").unlink()
        small, _ = self.page("Attic")
        self.assertNotIn('id="attic-stuffed-man"', small)
        self.assertNotIn('data-closet-item="stuffed-man"', small)
        (self.root / "attic.html").unlink()
        host = self.root / "Host Attic's AlpoInfo.lkv"
        record = bytearray(saved(r"\Resource\Toyz\Stuffed Man.toy", "Stuffed Man", 7, (12, 22, 20, 32)))
        for adjective, value in ((8, 39), (10, 31), (26, 17)):
            struct.pack_into("<i", record, 0x220 + adjective * 4, value)
        host.write_bytes(record)
        restored, drawn = self.page("Attic", toy_placements=host)
        self.assertNotIn("Stuffed Man", drawn)
        toy, = [a for tag, a in Tags(restored).tags if tag == "g" and a.get("data-toy-kind") == "stuffed-man"]
        self.assertEqual((toy["id"], toy["transform"], toy["data-toy-size"], toy["data-friction"],
                          toy["data-elasticity"]), ("attic-stuffed-man-7", "translate(12 22)", "39", "31", "17"))

    def test_playroom_closet_gives_the_plushes_from_hidden_models_with_cloth_and_their_own_sounds(self):
        # The Playroom with its toy closet, and the Dogz and Catz Plush in its catalogue, each with its away frame, its
        # hand's groups and a chewing group, and a list of six recordings.
        (self.root / "Resource/Area/Playroom.env").write_bytes(resource_pe({
            ("BMP", "PLAYROOM"): bitmap(64, 48, [bytes(64)] * 48),
            ("SRF", "PLAYROOM"): surface_map({"cellSize": 8, "materials": ["5d" * 4], "horizon": [30] * 8,
                                              "lowest": [0] * 8}),
            **filmstrip("PLAYROOM_WIND", (("Window_State1", (0, 0, 4, 4), 1), ("Window_State0", (0, 0, 4, 4), 2))),
            **filmstrip("PLAYROOM_STATIC_WINDOW", (("Static_Wind", (8, 0, 12, 4), 3),)),
            **filmstrip("PLAYROOM_CLOSET", (("EntireArea", (0, 0, 40, 40), 4),))})[0])
        for name, film, ident, color in (("Dogz Plush", "CHEW_D1", 10013, 100), ("Catz Plush", "CHEW_C1", 10012, 110)):
            (self.toys / f"{name}.toy").write_bytes(resource_pe({
                (10, 1003): catalogue((f"Sprite_{film.title()}", ident, 0x1083)),
                (6, 63): string_block(film.title()),
                ("TXT", f"SOUNDS_{film}"): "\r\n".join(["Sounds root path=."]
                                                       + [f"{film}_{n}.wav" for n in range(6)]).encode(),
                **{("WAV", f"{film}_{n}"): pcm_clip(bytes([n, color])) for n in range(6)},
                **filmstrip(f"{film}_AWAY", (("AwayA", (0, 0, 4, 6), color),)),
                **filmstrip(film, tuple((group, (0, 0, 8, 8), color + number, 6) for number, group
                                        in enumerate(("GrabbedA", "DroppedA", "RestingA", "ChewA"), start=1)))})[0])
        # The global list's cloth drops of slots 16 to 22 and cloth pickups of slots 35 to 38, each with its recording,
        # and the ball's pickups of slots 26 and 27.
        rows = (["Sounds root path=."] + ["unused.wav"] * 16 + [f"cloth{n}.wav" for n in range(7)] + ["unused.wav"] * 3
                + ["pick1.wav", "pick2.wav"] + ["unused.wav"] * 7 + [f"lift{n}.wav" for n in range(4)])
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
            ("TXT", "SOUNDS_GLOBAL"): "\r\n".join(rows).encode()})[0])
        (self.root / "Resource/BabyzSnd.dll").write_bytes(resource_pe({
            ("WAV", "PICK1"): pcm_clip(b"\x03\x04"), ("WAV", "PICK2"): pcm_clip(b"\x05\x06"),
            **{("WAV", f"CLOTH{n}"): pcm_clip(bytes([n, 12])) for n in range(7)},
            **{("WAV", f"LIFT{n}"): pcm_clip(bytes([n, 13])) for n in range(4)}})[0])
        html, _ = self.page()
        tags = Tags(html).tags
        for kind, name in (("dogz-plush", "Dogz Plush"), ("catz-plush", "Catz Plush")):
            # Each model is hidden, keeps the Playroom's name and has the size 100 its InitToyExtraCode gives it, with
            # the hand's groups and the chewing group its filmstrip names, which shows when the baby uses the plush.
            index, (_, group) = next((index, tag) for index, tag in enumerate(tags)
                                     if tag[1].get("data-toy-kind") == kind)
            self.assertEqual((group["id"], group["aria-label"], group["data-room"], group["data-toy-size"]),
                             (f"playroom-{kind}", name, "Playroom", "100"))
            fields = tuple(map(int, group["data-toy-adjectives"].split(",")))
            self.assertEqual((fields[2], fields[6], fields[7], fields[29]),
                             (23, 9, 10, 50) if kind == "dogz-plush" else (13, 8, 10, 50))
            self.assertEqual((tags[index - 1][0], tags[index - 1][1].get("display")), ("svg", "none"))
            start = html.index(f'id="playroom-{kind}"')
            self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', html[start:html.index("</svg>", start)]),
                             ["RestingA", "GrabbedA", "DroppedA", "ChewA"])
        # The closet shows the higher ID first, and each slot gives the hand a copy, which the closet takes back.
        self.assertIn('data-closet-item="dogz-plush" data-slot="0" data-entry="0" data-takes="dogz-plush"', html)
        self.assertIn('data-closet-item="catz-plush" data-slot="1" data-entry="1" data-takes="catz-plush"', html)
        self.assertIn('data-keeps="catz-plush,dogz-plush" data-drop="0,0,40,40"', html)
        self.assertIn("Drag the Dogz plush or the Catz plush out of the closet to take one.", html)
        # Flavor 10's cloth pickup, drop and contact, and the six recordings of each plush's own list, which the movable
        # toy module asks for by their slot (babyz/toys.md#the-dogz-and-catz-plush).
        sounds = json.loads(re.search(r'id="playroom-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual((sounds["clothPickup"]["pickup"], len(sounds["clothPickup"]["clips"])), ([0, 1, 2, 3], 4))
        self.assertEqual((sounds["cloth"]["contact"], len(sounds["cloth"]["clips"])), (list(range(7)), 7))
        for kind, bank in (("dogz-plush", "dogzPlush"), ("catz-plush", "catzPlush")):
            self.assertEqual((sounds[bank]["own"], len(sounds[bank]["clips"])), (list(range(6)), 6))
            for event, call in (("pickup", 'toySounds.clothPickup, "pickup"'), ("drop", 'toySounds.cloth, "contact"'),
                                ("contact", 'toySounds.cloth, "contact"'),
                                *((f"own{slot}", f'toySounds.{bank}, "own", {slot}') for slot in range(6))):
                self.assertIn(f'toyScene.addEventListener("babyz-{kind}-{event}", () => playFoley({call}));', html)

    def test_playroom_closet_gives_the_red_toy_car_with_its_headings_its_sounds_and_its_driver(self):
        # The Playroom with its toy closet, and a Red Toy Car in the closet's catalogue with its away frame, one frame
        # for each group of each heading and for each turn, and a list of 31 recordings.
        (self.root / "Resource/Area/Playroom.env").write_bytes(resource_pe({
            ("BMP", "PLAYROOM"): bitmap(64, 48, [bytes(64)] * 48),
            ("SRF", "PLAYROOM"): surface_map({"cellSize": 8, "materials": ["5d" * 4], "horizon": [30] * 8,
                                              "lowest": [0] * 8}),
            **filmstrip("PLAYROOM_WIND", (("Window_State1", (0, 0, 4, 4), 1), ("Window_State0", (0, 0, 4, 4), 2))),
            **filmstrip("PLAYROOM_STATIC_WINDOW", (("Static_Wind", (8, 0, 12, 4), 3),)),
            **filmstrip("PLAYROOM_CLOSET", (("EntireArea", (0, 0, 40, 40), 4),))})[0])
        turns = ("SESW", "SWNW", "NWNE", "NESE", "SENE", "NENW", "NWSW", "SWSE")
        groups = [group + heading for heading in ("SE", "SW", "NW", "NE")
                  for group in ("Grabbed", "Dropped", "Resting", "Driving", "Beeping")]
        groups += ["Turning" + turn for turn in turns]
        rows = [f"car{n}.wav" for n in range(31)]
        (self.toys / "Red Toy Car.toy").write_bytes(resource_pe({
            (10, 1003): catalogue(("Sprite_Auto_R1", 10000, 0x1083)), (6, 63): string_block("Auto_R1"),
            ("TXT", "SOUNDS_AUTO_R1"): "\r\n".join(["Sounds root path=.", *rows]).encode(),
            **{("WAV", f"CAR{n}"): pcm_clip(bytes([n, 14])) for n in range(31)},
            **filmstrip("AUTO_R1_AWAY", (("AwayA", (0, 0, 4, 6), 90),)),
            **filmstrip("AUTO_R1", tuple((group, (0, 0, 8, 8), 100 + number, 6)
                                         for number, group in enumerate(groups)))})[0])
        html, _ = self.page()
        tags = Tags(html).tags
        # The model is hidden, keeps the Playroom's name and carries no size: each copy draws its own
        # (web/babyz/intercom.mjs).
        index, (_, group) = next((index, tag) for index, tag in enumerate(tags)
                                 if tag[1].get("data-toy-kind") == "toy-car")
        self.assertEqual((group["id"], group["aria-label"], group["data-room"], group.get("data-toy-size")),
                         ("playroom-toy-car", "Red Toy Car", "Playroom", None))
        fields = tuple(map(int, group["data-toy-adjectives"].split(",")))
        self.assertEqual((fields[2], fields[6], fields[7], fields[8], fields[25], fields[36], fields[37]),
                         (1, 2, 8, -1, 60, 100, 60))
        self.assertEqual((tags[index - 1][0], tags[index - 1][1].get("display")), ("svg", "none"))
        # Each group of each heading, SW first as the car's constructor faces it, then the turns, with RestingSW alone
        # shown (babyz/toys.md#the-red-toy-car).
        start = html.index('id="playroom-toy-car"')
        element = html[start:html.index("</svg>", start)]
        expected = [group + heading for heading in ("SW", "SE", "NW", "NE")
                    for group in ("Resting", "Grabbed", "Dropped", "Driving", "Beeping")]
        expected += ["Turning" + turn for turn in turns]
        self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', element), expected)
        self.assertEqual(element.count('display="none"'), len(expected) - 1)
        # The closet's slot gives the hand a car, and the closet takes one back.
        self.assertIn('data-closet-item="red-toy-car" data-slot="0" data-entry="0" data-takes="toy-car"', html)
        self.assertIn('data-keeps="toy-car" data-drop="0,0,40,40"', html)
        self.assertIn("Drag the red toy car out of the closet to take one.", html)
        self.assertIn(" The red toy car drives around by itself. Hold the up or down arrow key to drive it forward or "
                      "back, and the left or right arrow key to turn it.", html)
        # Its own list: five pickups, five drops, three crashes, the engine's two starts, two runs and two stops, and
        # twelve beeps, one for each beep a car may draw.
        sounds = json.loads(re.search(r'id="playroom-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual({action: sounds["toyCar"][action] for action in
                          ("pickup", "drop", "crash", "start", "run", "stop", "beep")},
                         {"pickup": [0, 1, 2, 3, 4], "drop": [5, 6, 7, 8, 9], "crash": [10, 11, 12], "start": [13, 14],
                          "run": [15, 16], "stop": [17, 18], "beep": list(range(19, 31))})
        self.assertEqual(len(sounds["toyCar"]["clips"]), 31)
        for event, action in (("pickup", "pickup"), ("drop", "drop"), ("crash", "crash"), ("start", "start"),
                              ("run", "run"), ("stop", "stop")):
            self.assertIn(f'toyScene.addEventListener("babyz-toy-car-{event}", () => '
                          f'playFoley(toySounds.toyCar, "{action}"));', html)
        # The driver and the floor contact share the same crash event (babyz/toys.md#the-red-toy-car).
        self.assertNotIn("babyz-toy-car-contact", html)
        for beep in range(12):
            self.assertIn(f'toyScene.addEventListener("babyz-toy-car-beep{beep}", () => '
                          f'playFoley(toySounds.toyCar, "beep", {beep}));', html)
        # The car's driver follows the movable toy module, both written into the page as they are.
        driver = (Path(__file__).resolve().parents[2] / "web/babyz/toy-car.mjs").read_text(encoding="utf-8")
        self.assertLess(html.index("export function bindNurseryToy"),
                        html.index(f'<script type="module">{driver}</script>'))
        self.assertEqual(html.count("export function bindToyCars"), 1)

    def test_playroom_closet_gives_the_bubble_machine_with_its_sounds_its_bubble_layer_and_its_driver(self):
        # The Playroom with its toy closet, and a Bubble Machine in the closet's catalogue with its away frame, its
        # four groups and its list of four recordings. BabyzRez.dll holds a bubble's filmstrip, three groups for each
        # of four size classes, and its list of eight recordings, whose waves are in BabyzSnd.dll.
        (self.root / "Resource/Area/Playroom.env").write_bytes(resource_pe({
            ("BMP", "PLAYROOM"): bitmap(64, 48, [bytes(64)] * 48),
            ("SRF", "PLAYROOM"): surface_map({"cellSize": 8, "materials": ["5d" * 4], "horizon": [30] * 8,
                                              "lowest": [0] * 8}),
            **filmstrip("PLAYROOM_WIND", (("Window_State1", (0, 0, 4, 4), 1), ("Window_State0", (0, 0, 4, 4), 2))),
            **filmstrip("PLAYROOM_STATIC_WINDOW", (("Static_Wind", (8, 0, 12, 4), 3),)),
            **filmstrip("PLAYROOM_CLOSET", (("EntireArea", (0, 0, 40, 40), 4),))})[0])
        rows = [f"pump{n}.wav" for n in range(4)]
        (self.toys / "Bubble Machine.toy").write_bytes(resource_pe({
            (10, 1003): catalogue(("Sprite_BMachine_X1", 10000, 0x1083)), (6, 63): string_block("BMachine_X1"),
            ("TXT", "SOUNDS_BMACHINE_X1"): "\r\n".join(["Sounds root path=.", *rows]).encode(),
            **{("WAV", f"PUMP{n}"): pcm_clip(bytes([n, 15])) for n in range(4)},
            **filmstrip("BMACHINE_X1_AWAY", (("AwayA", (0, 0, 4, 6), 90),)),
            **filmstrip("BMACHINE_X1", (("GrabbedA", (0, 0, 8, 8), 100, 6), ("DroppedA", (0, 0, 8, 8), 101, 6),
                                        ("RestingA", (0, 0, 8, 8), 102, 6), ("UsedA", (0, 0, 8, 8), 103, 2),
                                        ("", (0, 0, 8, 8), 104, 4)))})[0])
        # Each class: one resting frame, a Used group of two frames and one Pop frame, larger class by class.
        bubble = []
        for number, letter in enumerate("ABCD"):
            rect = (10 - number, 10 - number, 12 + number, 12 + number)
            bubble += [("Resting" + letter, rect, 110 + number, 6), ("Used" + letter, rect, 120 + number, 2),
                       ("", rect, 130 + number, 4), ("Pop" + letter, rect, 140 + number, 6)]
        pops = [f"pop{n}.wav" for n in range(8)]
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
            ("TXT", "SOUNDS_GLOBAL"): "\r\n".join(
                ["Sounds root path=."] + ["unused.wav"] * 26 + ["pick1.wav", "pick2.wav"]).encode(),
            ("TXT", "SOUNDS_BUBBLE"): "\r\n".join(["Sounds root path=.", *pops]).encode(),
            **filmstrip("BUBBLE", tuple(bubble))})[0])
        (self.root / "Resource/BabyzSnd.dll").write_bytes(resource_pe({
            ("WAV", "PICK1"): pcm_clip(b"\x03\x04"), ("WAV", "PICK2"): pcm_clip(b"\x05\x06"),
            **{("WAV", f"POP{n}"): pcm_clip(bytes([n, 16])) for n in range(8)}})[0])
        html, _ = self.page()
        tags = Tags(html).tags
        # The model is hidden and keeps the Playroom's name. The machine draws at the size 100 its InitToyExtraCode
        # gives it (babyz/toys.md#the-bubble-machine).
        index, (_, group) = next((index, tag) for index, tag in enumerate(tags)
                                 if tag[1].get("data-toy-kind") == "bubble-machine")
        self.assertEqual((group["id"], group["aria-label"], group["data-room"], group.get("data-toy-size")),
                         ("playroom-bubble-machine", "Bubble Machine", "Playroom", "100"))
        self.assertEqual((tags[index - 1][0], tags[index - 1][1].get("display")), ("svg", "none"))
        start = html.index('id="playroom-bubble-machine"')
        element = html[start:html.index("</svg>", start)]
        self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', element),
                         ["RestingA", "GrabbedA", "DroppedA", "UsedA", "UsedA"])
        self.assertEqual(element.count('display="none"'), 4)
        # The closet's slot gives the hand a machine, and the closet takes one back.
        self.assertIn('data-closet-item="bubble-machine" data-slot="0" data-entry="0" data-takes="bubble-machine"',
                      html)
        self.assertIn('data-keeps="bubble-machine" data-drop="0,0,40,40"', html)
        self.assertIn("Drag the bubble machine out of the closet to take one.", html)
        self.assertIn(" The bubble machine blows bubbles. Move the pointer over a bubble to pop it.", html)
        # The bubbles' layer follows the toys: no movable toy and no toy kind, so neither the hand nor the baby takes a
        # bubble. Each class is a hidden group of its Used frames and its Pop frame, the first one shown.
        layer = next(index for index, tag in enumerate(tags) if "data-bubble-layer" in tag[1])
        self.assertEqual((tags[layer - 1][0], tags[layer - 1][1]["class"], tags[layer - 1][1]["viewbox"]),
                         ("svg", "toy-bubbles", "0 0 64 48"))
        self.assertEqual((tags[layer][1]["id"], tags[layer][1]["data-room"], tags[layer][1]["aria-hidden"]),
                         ("playroom-bubbles", "Playroom", "true"))
        self.assertGreater(layer, index)
        models = tags[layer + 1:layer + 17]
        for number in range(4):
            group, *frames = models[4 * number:4 * number + 4]
            self.assertEqual((group[0], group[1]["data-bubble-class"], group[1]["display"]), ("g", str(number), "none"))
            self.assertEqual([frame[1]["data-bubble-frame"] for frame in frames], ["Used", "Used", "Pop"])
            self.assertEqual([frame[1].get("display") for frame in frames], [None, "none", "none"])
            self.assertEqual({(frame[1]["x"], frame[1]["y"], frame[1]["width"], frame[1]["height"])
                              for frame in frames}, {(str(10 - number),) * 2 + (str(2 + 2 * number),) * 2})
        self.assertNotIn("data-toy-kind", " ".join(" ".join(tag[1]) for tag in tags[layer - 1:layer + 17]))
        # The machine's list: its pickup, its drop and its two pumps. A bubble's: four small pops, and all six pops for
        # the two larger classes. The last two recordings of the bubble's list are not played.
        sounds = json.loads(re.search(r'id="playroom-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual({action: sounds["bubbleMachine"][action] for action in ("pickup", "drop", "pump")},
                         {"pickup": [0], "drop": [1], "pump": [2, 3]})
        self.assertEqual(len(sounds["bubbleMachine"]["clips"]), 4)
        self.assertEqual({action: sounds["bubble"][action] for action in ("smallPop", "pop")},
                         {"smallPop": [0, 1, 2, 3], "pop": [0, 1, 2, 3, 4, 5]})
        self.assertEqual(len(sounds["bubble"]["clips"]), 6)
        for event, call in (("bubble-machine-pickup", 'toySounds.bubbleMachine, "pickup", 0'),
                            ("bubble-machine-drop", 'toySounds.bubbleMachine, "drop", 0'),
                            ("bubble-machine-contact", 'toySounds.bubbleMachine, "drop", 0'),
                            ("bubble-machine-pump", 'toySounds.bubbleMachine, "pump"'),
                            ("bubble-small-pop", 'toySounds.bubble, "smallPop"'),
                            ("bubble-pop", 'toySounds.bubble, "pop"')):
            self.assertIn(f'toyScene.addEventListener("babyz-{event}", () => playFoley({call}));', html)
        # The machine's driver follows the movable toy module, both written into the page as they are.
        driver = (Path(__file__).resolve().parents[2] / "web/babyz/bubbles.mjs").read_text(encoding="utf-8")
        self.assertLess(html.index("export function bindNurseryToy"),
                        html.index(f'<script type="module">{driver}</script>'))
        self.assertEqual(html.count("export function bindBubbleMachines"), 1)

    def test_playroom_closet_gives_the_block_bucket_from_a_hidden_model_with_flavor_8_sounds(self):
        # The Playroom with its toy closet, and a Block Bucket in the closet's catalogue with its away frame and its
        # three groups. Its module has no recordings of its own.
        (self.root / "Resource/Area/Playroom.env").write_bytes(resource_pe({
            ("BMP", "PLAYROOM"): bitmap(64, 48, [bytes(64)] * 48),
            ("SRF", "PLAYROOM"): surface_map({"cellSize": 8, "materials": ["5d" * 4], "horizon": [30] * 8,
                                              "lowest": [0] * 8}),
            **filmstrip("PLAYROOM_WIND", (("Window_State1", (0, 0, 4, 4), 1), ("Window_State0", (0, 0, 4, 4), 2))),
            **filmstrip("PLAYROOM_STATIC_WINDOW", (("Static_Wind", (8, 0, 12, 4), 3),)),
            **filmstrip("PLAYROOM_CLOSET", (("EntireArea", (0, 0, 40, 40), 4),))})[0])
        (self.toys / "Block Bucket.toy").write_bytes(resource_pe({
            (10, 1003): catalogue(("Sprite_Block_Bucket_X1", 10005, 0x1003)),
            (6, 63): string_block("Block_Bucket_X1"),
            **filmstrip("BLOCK_BUCKET_X1_AWAY", (("AwayA", (0, 0, 4, 6), 90),)),
            **filmstrip("BLOCK_BUCKET_X1", (("DroppedA", (0, 0, 8, 10), 70, 2), ("", (0, 0, 8, 10), 71, 4),
                                            ("GrabbedA", (0, 0, 8, 10), 72, 6),
                                            ("RestingA", (0, 1, 8, 11), 73, 6)))})[0])
        self.plastic_sounds()
        html, _ = self.page()
        tags = Tags(html).tags
        # The model is hidden, keeps the Playroom's name and the size InitToyExtraCode gives a bucket.
        index, (_, group) = next((index, tag) for index, tag in enumerate(tags)
                                 if tag[1].get("data-toy-kind") == "block-bucket")
        self.assertEqual((group["id"], group["aria-label"], group["data-room"], group["data-toy-size"]),
                         ("playroom-block-bucket", "Block Bucket", "Playroom", "100"))
        self.assertEqual((tags[index - 1][0], tags[index - 1][1]["class"], tags[index - 1][1].get("display")),
                         ("svg", "movable-toy", "none"))
        start = html.index('id="playroom-block-bucket"')
        element = html[start:html.index("</svg>", start)]
        self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', element),
                         ["RestingA", "GrabbedA", "DroppedA", "DroppedA"])
        # The closet's slot gives the hand a bucket, and the closet takes one back.
        self.assertIn('data-closet-item="block-bucket" data-slot="0" data-entry="0" data-takes="block-bucket"', html)
        self.assertIn('data-keeps="block-bucket" data-drop="0,0,40,40"', html)
        self.assertIn("Drag the block bucket out of the closet to take one.", html)
        # Without a foley of its own the bucket plays flavor 8's pickup, drop and contact.
        for event, call in (("pickup", 'toySounds.plasticPickup, "pickup"'), ("drop", 'toySounds.plastic, "contact"'),
                            ("contact", 'toySounds.plastic, "contact"')):
            self.assertIn(f'toyScene.addEventListener("babyz-block-bucket-{event}", () => playFoley({call}));', html)
        # Without Block.toy the bucket has no block to give.
        self.assertNotIn('data-toy-kind="block"', html)
        self.assertNotIn("take a block out", html)

    def test_playroom_holds_a_hidden_model_of_each_block_with_its_faces_and_its_own_sounds(self):
        # The Playroom with its toy closet and a Block Bucket, as above, and Block.toy: its catalogue, whose flags
        # keep it out of the closet, twelve filmstrips of 61 frames, each in its own color, and its sound list of ten
        # stacking and nine falling recordings, which ends with an empty row.
        (self.root / "Resource/Area/Playroom.env").write_bytes(resource_pe({
            ("BMP", "PLAYROOM"): bitmap(64, 48, [bytes(64)] * 48),
            ("SRF", "PLAYROOM"): surface_map({"cellSize": 8, "materials": ["5d" * 4], "horizon": [30] * 8,
                                              "lowest": [0] * 8}),
            **filmstrip("PLAYROOM_WIND", (("Window_State1", (0, 0, 4, 4), 1), ("Window_State0", (0, 0, 4, 4), 2))),
            **filmstrip("PLAYROOM_STATIC_WINDOW", (("Static_Wind", (8, 0, 12, 4), 3),)),
            **filmstrip("PLAYROOM_CLOSET", (("EntireArea", (0, 0, 40, 40), 4),))})[0])
        (self.toys / "Block Bucket.toy").write_bytes(resource_pe({
            (10, 1003): catalogue(("Sprite_Block_Bucket_X1", 10005, 0x1003)),
            (6, 63): string_block("Block_Bucket_X1"),
            **filmstrip("BLOCK_BUCKET_X1_AWAY", (("AwayA", (0, 0, 4, 6), 90),)),
            **filmstrip("BLOCK_BUCKET_X1", (("DroppedA", (0, 0, 8, 10), 70, 6), ("GrabbedA", (0, 0, 8, 10), 72, 6),
                                            ("RestingA", (0, 1, 8, 11), 73, 6)))})[0])
        groups = [("StackNeutral", 1), *((f"Knock{way}", 4) for way in "LRBF"),
                  *((f"ShortRoll{way}29", 11) for way in "BFLR")]
        letters = "123456ABCDEF"
        rows = [*(f"block{n}.wav" for n in range(1, 11)), *(f"blocksfall{n}.wav" for n in range(1, 10))]
        block = {(10, 1003): catalogue(("Sprite_Block_X1", 10006, 0x1001083)), (6, 63): string_block("Block_X1"),
                 ("TXT", "SOUNDS_BLOCK_X1"): "\r\n".join(["Sounds root path=.", *rows, ""]).encode(),
                 **{("WAV", row[:-4].upper()): pcm_clip(bytes([index, 17])) for index, row in enumerate(rows)}}
        for number, letter in enumerate(letters):
            frames = []
            for group, count in groups:
                # A group's first frame carries its name and its last one the end flag.
                frames += [(group if index == 0 else "", (0, 0, 8, 9), 150 + number,
                            (2 if index == 0 else 0) | (4 if index == count - 1 else 0)) for index in range(count)]
            block.update(filmstrip(f"BLOCK_{letter}", tuple(frames)))
        (self.toys / "Block.toy").write_bytes(resource_pe(block)[0])
        self.plastic_sounds()
        html, _ = self.page()
        tags = Tags(html).tags
        # Twelve hidden models after the bucket's, each named Block, of the kind block, with no size: the movable toy
        # module draws a new block's.
        models = [(index, group) for index, (_, group) in enumerate(tags) if group.get("data-toy-kind") == "block"]
        self.assertEqual([group["id"] for _, group in models], [f"playroom-block-{letter.lower()}" for letter in letters])
        bucket = next(index for index, tag in enumerate(tags) if tag[1].get("data-toy-kind") == "block-bucket")
        for index, group in models:
            self.assertGreater(index, bucket)
            self.assertEqual((group["aria-label"], group["data-room"], group.get("data-toy-size")),
                             ("Block", "Playroom", None))
            fields = tuple(map(int, group["data-toy-adjectives"].split(",")))
            self.assertEqual((fields[2], fields[6], fields[7], fields[8]), (6, 0, 8, -1))
            self.assertEqual((tags[index - 1][0], tags[index - 1][1]["class"], tags[index - 1][1].get("display")),
                             ("svg", "movable-toy", "none"))
        # A model holds the frame a new block shows, the four ways a block is knocked off, the two rolls its bounce
        # plays and only the faces of the two it never plays. The faces of a roll are its second, fifth, eighth and
        # eleventh frame.
        faces = (1, 4, 7, 10)
        expected = [("StackNeutral", False), *((f"Knock{way}", False) for way in "LRBF" for _ in range(4)),
                    *((f"ShortRoll{way}29", True) for way in "BF" for _ in faces),
                    *((f"ShortRoll{way}29", index in faces) for way in "LR" for index in range(11))]
        for letter in letters:
            start = html.index(f'id="playroom-block-{letter.lower()}"')
            element = html[start:html.index("</svg>", start)]
            self.assertEqual([(group, bool(face)) for group, face in
                              re.findall(r'<image data-toy-frame="([^"]+)"( data-neutral="")?', element)], expected)
            self.assertEqual(element.count('display="none"'), len(expected) - 1)
        # The closet lists the bucket and not the block, and the instructions say how to take a block out.
        self.assertNotIn('data-closet-item="block"', html)
        self.assertIn(" Press the top of the block bucket to take a block out, and press its lower part and drag to "
                      "carry the bucket. Let a block go gently on top of another block or right beside it to build "
                      "with them. Let a block go gently over the bucket to put it back.", html)
        # The block's list: ten recordings for a block that comes to rest on a structure and nine for a bounce. The
        # other sounds are flavor 8's.
        sounds = json.loads(re.search(r'id="playroom-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual({action: sounds["block"][action] for action in ("stack", "fall")},
                         {"stack": list(range(10)), "fall": list(range(10, 19))})
        self.assertEqual(len(sounds["block"]["clips"]), 19)
        for event, call in (("pickup", 'toySounds.plasticPickup, "pickup"'), ("drop", 'toySounds.plastic, "contact"'),
                            ("contact", 'toySounds.plastic, "contact"'), ("stack", 'toySounds.block, "stack"'),
                            ("fall", 'toySounds.block, "fall"')):
            self.assertIn(f'toyScene.addEventListener("babyz-block-{event}", () => playFoley({call}));', html)
        # The blocks' rules follow the movable toy module, both written into the page as they are.
        rules = (Path(__file__).resolve().parents[2] / "web/babyz/blocks.mjs").read_text(encoding="utf-8")
        self.assertLess(html.index("export function bindNurseryToy"),
                        html.index(f'<script type="module">{rules}</script>'))
        self.assertEqual(html.count("export function bindBlocks"), 1)

    def test_seed_boxes_and_picked_flowers_use_separate_chest_pictures(self):
        for flower in ("Tulip", "Daisy", "Rose"):
            code = flower[0] + "1"
            box, seed = "SBOX_" + code, "SEED_" + code
            records = catalogue(("Sprite_SBox_" + code, 10064, 0x40003), ("Sprite_Seed_" + code, 10065, 1))
            (self.toys / f"{flower} Seeds.toy").write_bytes(resource_pe({
                (6, 63): string_block(box), (10, 1003): records,
                **filmstrip(box + "_AWAY", (("AwayA", (0, 0, 8, 7), 18),)),
                **filmstrip(seed + "_AWAY", (("AwayA", (1, 2, 4, 8), 40), ("", (1, 2, 4, 9), 41))),
            })[0])
        pictures = chest_pictures(self.root, COLORS)
        for flower in ("tulip", "daisy", "rose"):
            self.assertIn(f'id="chest-picture-{flower}-seeds"><image x="0" y="0" width="8" height="7"', pictures)
            self.assertIn(f'id="chest-picture-{flower}-seed"><image x="0" y="0" width="3" height="6"', pictures)

    def test_attic_closet_gives_the_bowl_of_flowers_from_a_hidden_model_with_flavor_12_sounds(self):
        # The Attic with its window and its closet, and Flowers.toy: the bowl's catalogue record, which holds the
        # Attic's category, beside the butterfly's, which no closet takes, the bowl's away frame and its filmstrip,
        # whose GrabbedA has three frames, the butterflies' filmstrips and the bowl's own sound list, which names no
        # recording. The filmstrip also names DroppedA and RestingA, which no routine of the bowl pushes.
        (self.root / "Resource/Area/Attic.env").write_bytes(resource_pe({
            ("BMP", "ATTIC"): bitmap(64, 48, [bytes(64)] * 48),
            ("SRF", "ATTIC"): surface_map({"cellSize": 8, "materials": ["0" * 8], "horizon": [30] * 8,
                                           "lowest": [0] * 8}),
            **filmstrip("ATTIC_WINDOW", (("Window_State1", (0, 0, 4, 4), 1), ("Window_State0", (0, 0, 4, 4), 2))),
            **filmstrip("ATTIC_CLOSET", (("EntireArea", (0, 0, 40, 40), 4),))})[0])
        flowers = {(10, 1003): catalogue(("Sprite_Bowl_F1", 10008, 0x40083), ("Sprite_BFly_X1", 10009, 1)),
                   (6, 63): string_block("Bowl_F1"), ("TXT", "SOUNDS_BOWL_F1"): b"Sounds root path=.\r\n",
                   **filmstrip("BOWL_F1_AWAY", (("AwayA", (0, 0, 4, 6), 90),)),
                   **filmstrip("BOWL_F1", (("GrabbedA", (0, 0, 8, 10), 70, 2), ("", (0, 0, 9, 10), 71),
                                           ("", (1, 0, 9, 10), 72, 4), ("DroppedA", (0, 0, 8, 10), 73, 6),
                                           ("RestingA", (0, 1, 8, 11), 74, 6)))}
        for kind, color in (("BFLY_O1", 40), ("BFLY_Y1", 50)):
            flowers.update(filmstrip(kind, (("FlyA", (1, 2, 5, 6), color, 6), ("FlyB", (0, 1, 8, 4), color + 1, 6),
                                            ("RestingA", (1, 2, 5, 6), color + 2, 6),
                                            ("RestingB", (0, 1, 8, 4), color + 3, 6))))
        (self.toys / "Flowers.toy").write_bytes(resource_pe(flowers)[0])
        pictures = chest_pictures(self.root, COLORS)
        self.assertIn('id="chest-picture-flowers"><image x="0" y="0" width="4" height="6"', pictures)
        self.assertNotIn('id="chest-picture-flowers-1"', pictures)
        # The global list's wooden drops of slots 32 to 34 and wooden pickups of slots 45 to 47.
        rows = (["Sounds root path=."] + ["unused.wav"] * 32 + [f"wood{n}.wav" for n in (1, 2, 3)]
                + ["unused.wav"] * 10 + [f"take{n}.wav" for n in (1, 2, 3)])
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
            ("TXT", "SOUNDS_GLOBAL"): "\r\n".join(rows).encode()})[0])
        (self.root / "Resource/BabyzSnd.dll").write_bytes(resource_pe({
            **{("WAV", f"WOOD{n}"): pcm_clip(bytes([n, 11])) for n in (1, 2, 3)},
            **{("WAV", f"TAKE{n}"): pcm_clip(bytes([n, 12])) for n in (1, 2, 3)}})[0])
        html, _ = self.page("Attic")
        tags = Tags(html).tags
        # The model is hidden, keeps the Attic's name and the size the bowl's InitToyExtraCode gives it.
        index, (_, group) = next((index, tag) for index, tag in enumerate(tags)
                                 if tag[1].get("data-toy-kind") == "flowers")
        self.assertEqual((group["id"], group["aria-label"], group["data-room"], group["data-toy-size"]),
                         ("attic-flowers", "Flowers", "Attic", "100"))
        self.assertEqual((tags[index - 1][0], tags[index - 1][1]["class"], tags[index - 1][1].get("display")),
                         ("svg", "movable-toy", "none"))
        self.assertEqual(html.count('data-toy-kind="flowers"'), 1)
        # It holds GrabbedA alone, each frame at its own rectangle and the first shown: a new bowl rests on that frame,
        # and the bowl's update shows the group in the hand (web/babyz/intercom.mjs).
        start = html.index('id="attic-flowers"')
        images = [attrs for tag, attrs in Tags(html[start:html.index("</svg>", start)]).tags if tag == "image"]
        self.assertEqual([(image["data-toy-frame"], image["x"], image["y"], image["width"], image["height"],
                           image.get("display")) for image in images],
                         [("GrabbedA", "0", "0", "8", "10", None), ("GrabbedA", "0", "0", "9", "10", "none"),
                          ("GrabbedA", "1", "0", "8", "10", "none")])
        # The closet's slot gives the hand a bowl, and the closet takes one back.
        self.assertIn('data-closet-item="flowers" data-slot="0" data-entry="0" data-takes="flowers"', html)
        self.assertIn('data-keeps="flowers" data-drop="0,0,40,40"', html)
        self.assertIn("Drag the bowl of flowers out of the closet to take one. Release a toy slowly over the closet to "
                      "put it back.", html)
        # Flavor 12's wooden pickups, and its wooden drops for a slow drop and a contact.
        sounds = json.loads(re.search(r'id="attic-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual(set(sounds), {"wood", "woodPickup"})
        self.assertEqual((sounds["woodPickup"]["pickup"], sounds["wood"]["contact"]), ([0, 1, 2], [0, 1, 2]))
        self.assertEqual([len(sounds[bank]["clips"]) for bank in ("wood", "woodPickup")], [3, 3])
        for event, call in (("pickup", 'toySounds.woodPickup, "pickup"'), ("drop", 'toySounds.wood, "contact"'),
                            ("contact", 'toySounds.wood, "contact"')):
            self.assertIn(f'toyScene.addEventListener("babyz-flowers-{event}", () => playFoley({call}));', html)

    def back_yard(self, materials: str) -> None:
        """The Back Yard's backdrop, its surface map of one row of `materials` and its Dino."""
        (self.root / "Resource/Area/Back Yard.env").write_bytes(resource_pe({
            ("BMP", "BACKYARD"): bitmap(64, 48, [bytes(64)] * 48),
            ("SRF", "BACKYARD"): surface_map({"cellSize": 8, "materials": [materials], "horizon": [30] * 8,
                                              "lowest": [0] * 8}),
            **filmstrip("BACKYARD_DINO", (("Dino", (2, 2, 6, 6), 9),))})[0])

    def beach_ball(self):
        # The Beach Ball's hand's groups and three of its rolling groups, ten pixels square, and its own list of two
        # pickups and two drops, each with its recording.
        (self.toys / "Beach Ball.toy").write_bytes(resource_pe({
            (10, 1003): catalogue(("Sprite_Ball_B2", 10001, 0x1083)), (6, 63): string_block("Ball_B2"),
            **filmstrip("BALL_B2_AWAY", (("AwayA", (0, 0, 4, 6), 90),)),
            ("TXT", "SOUNDS_BALL_B2"): "\r\n".join(["Sounds root path=.", "bbgrab1.wav", "bbgrab2.wav", "bbdrop1.wav",
                                                    "bbdrop2.wav"]).encode(),
            **{("WAV", name): pcm_clip(bytes([n, 14])) for n, name in enumerate(("BBGRAB1", "BBGRAB2", "BBDROP1",
                                                                                 "BBDROP2"))},
            **filmstrip("BALL_B2", (("RestingA", (0, 0, 10, 10), 120, 6), ("GrabbedA", (0, 0, 10, 10), 121, 6),
                                    ("DroppedA", (0, 0, 10, 10), 122, 6), ("UsedA", (0, 0, 10, 10), 123, 6),
                                    ("UsedG", (0, 0, 10, 10), 124, 2), ("", (0, 0, 10, 10), 125, 4),
                                    ("UsedH", (0, 0, 10, 10), 126, 6)))})[0])

    def test_playroom_closet_gives_a_beach_ball_with_its_size_gravity_and_sounds(self):
        self.playroom_closet()
        self.beach_ball()
        html, _ = self.page()
        self.assertIn('data-closet-item="beach-ball" data-slot="0" data-entry="0" data-takes="beach-ball"', html)
        self.assertIn('data-keeps="beach-ball" data-drop="0,0,40,40"', html)
        self.assertIn("Drag the beach ball out of the closet to take one.", html)
        # A copy takes its size and gravity from the hidden model, and draws its own bounce.
        tags = Tags(html).tags
        (index, group), = [(index, attrs) for index, (_, attrs) in enumerate(tags)
                           if attrs.get("data-toy-kind") == "beach-ball"]
        self.assertEqual((tags[index - 1][0], tags[index - 1][1].get("display")), ("svg", "none"))
        self.assertEqual((group["id"], group["data-room"], group["data-toy-size"], group["data-gravity"]),
                         ("playroom-beach-ball", "Playroom", "100", "30"))
        self.assertNotIn("data-elasticity", group)
        start = html.index('id="playroom-beach-ball"')
        self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', html[start:html.index("</svg>", start)]),
                         ["RestingA", "GrabbedA", "DroppedA", "UsedG", "UsedG", "UsedH", "UsedA"])
        sounds = json.loads(re.search(r'id="playroom-toy-audio">(.*?)</script>', html)[1])
        beach = sounds["beachBall"]
        self.assertEqual((beach["pickup"], beach["drop"], len(beach["clips"])), ([0, 1], [2, 3], 4))
        self.assertNotIn("ground", sounds)

    def test_back_yard_carries_its_beach_ball_and_duo_ball_with_the_sandy_ground_under_them(self):
        # Sandy ground, material 2, beside a quiet one.
        self.back_yard("dd22dd22")
        self.beach_ball()
        (self.toys / "Rubber Duo Ball.toy").write_bytes(resource_pe({
            ("TXT", "SOUNDS_BALL_D1"): b"Sounds root path=.\r\nball.wav", ("WAV", "BALL"): pcm_clip(b"\x07\x08"),
            **filmstrip("BALL_D1", (("RestingA", (0, 0, 6, 6), 80, 6), ("GrabbedA", (0, 0, 6, 6), 81, 6),
                                    ("DroppedA", (0, 0, 6, 6), 82, 6)))})[0])
        # The global list's sandy contacts of slots 70 to 76 and wet ones of slots 77 to 83, each with its recording,
        # and the ball's pickups of slots 26 and 27.
        rows = (["Sounds root path=."] + ["unused.wav"] * 26 + ["pick1.wav", "pick2.wav"] + ["unused.wav"] * 42
                + [f"sandy{n}.wav" for n in range(7)] + [f"wet{n}.wav" for n in range(7)])
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
            ("TXT", "SOUNDS_GLOBAL"): "\r\n".join(rows).encode()})[0])
        (self.root / "Resource/BabyzSnd.dll").write_bytes(resource_pe({
            ("WAV", "PICK1"): pcm_clip(b"\x03\x04"), ("WAV", "PICK2"): pcm_clip(b"\x05\x06"),
            **{("WAV", f"SANDY{n}"): pcm_clip(bytes([n, 15])) for n in range(7)},
            **{("WAV", f"WET{n}"): pcm_clip(bytes([n, 16])) for n in range(7)}})[0])
        html, drawn = self.page("Back Yard", larger=True)
        tags = Tags(html).tags
        points = dict(ROOMS["Back Yard"].larger)
        # SetDrawPoint centres RestingA on the first-fill point. The Beach Ball's InitToyExtraCode gives it the size 100
        # and the gravity 30, and the first fill's Duo Ball keeps the size 39 its own drew
        # (babyz/toys.md#the-beach-ball).
        for kind, name, size, gravity, half in (("beach-ball", "Beach Ball", "100", "30", 5),
                                                ("duo-ball", "Rubber Duo Ball", "39", None, 3)):
            group, = [attrs for tag, attrs in tags if tag == "g" and attrs.get("data-toy-kind") == kind]
            point = points[name]
            self.assertEqual((group["id"], group["data-room"], group["role"], group["aria-label"],
                              group["data-toy-size"], group.get("data-gravity"), group["transform"]),
                             (f"back-yard-{kind}", "Back Yard", "button", name, size, gravity,
                              f"translate({point[0] - half} {point[1] - half})"))
        # The Beach Ball's update shows only UsedG and UsedH of its rolling groups, and a use or a push shows UsedA.
        # Host::FixZOrder draws it before the Duo Ball by the bottoms of their rectangles, 611 and 633. Neither is in
        # the room's image.
        self.assertEqual([attrs["data-toy-frame"] for tag, attrs in tags if tag == "image" and "data-toy-frame" in attrs],
                         ["RestingA", "GrabbedA", "DroppedA", "UsedG", "UsedG", "UsedH", "UsedA",
                          "RestingA", "GrabbedA", "DroppedA"])
        self.assertEqual(drawn, ["BACKYARD_DINO"])
        self.assertLess(html.index('id="back-yard-beach-ball"'), html.index('id="back-yard-duo-ball"'))
        self.assertLess(html.index('id="back-yard-duo-ball"'), html.index('aria-label="Baby in the Back Yard"'))
        self.assertIn("Press the beach ball or the duo ball and drag to carry it. Let go to drop it, or let go while "
                      "you move it to throw it.", html)
        self.assertIs(self.pose_options["reach"], True)
        # The Beach Ball's own pickups and drops, the Duo Ball's flavor 9 pickup and ball.wav, and the sandy contacts
        # that a ball's slow drop or contact plays first on this ground, without the wet ones of a ground the room
        # lacks (babyz/toys.md#the-ground-under-a-toy).
        sounds = json.loads(re.search(r'id="back-yard-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual(set(sounds), {"pickup", "duoBall", "beachBall", "ground"})
        beach = sounds["beachBall"]
        self.assertEqual((beach["pickup"], beach["drop"], len(beach["clips"])), ([0, 1], [2, 3], 4))
        self.assertEqual((set(sounds["ground"]), sounds["ground"]["sandy"], len(sounds["ground"]["clips"])),
                         ({"clips", "sandy"}, list(range(7)), 7))
        self.assertNotIn("babyz-surface-wet", html)
        self.assertIn("""const toyScene = document.querySelector('.scene[data-room="Back Yard"]');""", html)
        for event, call in (("beach-ball-pickup", 'toySounds.beachBall, "pickup"'),
                            ("beach-ball-drop", 'toySounds.beachBall, "drop"'),
                            ("beach-ball-contact", 'toySounds.beachBall, "drop"'),
                            ("duo-ball-pickup", 'toySounds.pickup, "pickup"'),
                            ("duo-ball-drop", 'toySounds.duoBall, "drop", 0'),
                            ("surface-sandy", 'toySounds.ground, "sandy"')):
            self.assertIn(f'toyScene.addEventListener("babyz-{event}", () => playFoley({call}));', html)
        # Over a ground with no contact of its own the page carries no ground sounds.
        (self.root / "back-yard.html").unlink()
        self.back_yard("dd55dd00")
        html, _ = self.page("Back Yard", larger=True)
        sounds = json.loads(re.search(r'id="back-yard-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual(set(sounds), {"pickup", "duoBall", "beachBall"})
        # The movable toy module the page holds names the event, so only a listener would show a ground sound.
        self.assertNotIn('addEventListener("babyz-surface-', html)

    def test_room_page_hands_the_pose_view_s_script_sounds_to_the_baby_s_sounds(self):
        # The baby's voice and the other soundPlay commands of the pose view play from the script bank
        # (tools/babyz/pose_preview.py), as on the Kitchen's page.
        pose = '<section id="pose"><g data-sound="119"></g><g data-sound="2395,2396"></g></section>' + SCRIPT_SOUND_LISTENER
        with (patch("tools.babyz.room_browser.entry_pose_view", return_value=pose),
              patch("tools.babyz.room_browser.held_audio", return_value={}) as held):
            write_room_page(self.root, "Playroom", self.root / "playroom.html")
        self.assertEqual(held.call_args.kwargs["script_sounds"], [(119,), (2395, 2396)])
        # The page plays babyz-script-sound, the poop's farts among them, through its pose view's one listener.
        html = (self.root / "playroom.html").read_text(encoding="utf-8")
        self.assertEqual(html.count('document.addEventListener("babyz-script-sound"'), 1)
        self.assertIn(SCRIPT_SOUND_LISTENER, html)

    def test_room_without_a_first_fill_ball_or_its_module_draws_every_toy_in_its_image(self):
        (self.toys / "Rubber Star Ball.toy").unlink()
        html, drawn = self.page()
        self.assertNotIn('class="movable-toy"', html)
        # With no toy to offer, the pose view leaves the reach out.
        self.assertIs(self.pose_options["reach"], False)
        self.assertNotIn("playroom-toy-audio", html)
        self.assertNotIn("Press the ball", html)
        self.assertEqual(drawn, ["PLAYROOM_STATIC_WINDOW"])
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
