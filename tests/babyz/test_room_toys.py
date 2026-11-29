"""The Playroom's Rubber Star Ball on the room page from authored resources: carried as the Nursery's, kept under the
Playroom's name, with its own sounds (tools/babyz/room_browser.py, babyz/toys.md)."""

from html.parser import HTMLParser
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from tests.babyz.test_kitchen_scene import filmstrip
from tests.babyz.test_nursery_inventory import pcm_clip
from tests.babyz.test_nursery_props import bitmap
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
        """The room's page and the layers its one image above the backdrop draws."""
        drawn = []
        draw = room_browser.draw_layers

        def record(indices, width, height, layers):
            drawn.extend(layer["name"] for layer in layers)
            draw(indices, width, height, layers)

        output = self.root / f"{room.lower().replace(' ', '-')}.html"
        with (patch("tools.babyz.room_browser.entry_pose_view", return_value=POSE),
              patch("tools.babyz.room_browser.larger_layout", return_value=larger),
              patch("tools.babyz.room_browser.draw_layers", side_effect=record)):
            write_room_page(self.root, room, output)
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

    def test_room_without_a_first_fill_ball_or_its_module_draws_every_toy_in_its_image(self):
        (self.toys / "Rubber Star Ball.toy").unlink()
        html, drawn = self.page()
        self.assertNotIn('class="movable-toy"', html)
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
