"""The Clothes Closet's tub from authored resources: its front's slosh frames where Sprite_BathTub_X1::Draw shows them,
its drip's frames where the drip's draw point puts them, the room's image that keeps the tub without its front, and the
front's layer above that image on the room page (tools/babyz/bathtub.py, babyz/clothing.md#the-bath-on-the-pages)."""

from pathlib import Path
import re
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from tests.babyz.test_kitchen_scene import filmstrip, module
from tests.babyz.test_nursery_props import bitmap
from tests.babyz.test_room_scenes import COLORS, pixel_filmstrip
from tests.babyz.test_room_toys import Tags
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.bathtub import bathtub_view
from tools.babyz.kitchen_preview import draw_layers
from tools.babyz.room_browser import write_room_page
from tools.babyz.room_preview import toy_layer
from tools.petz.assets.kinds.surface_maps import encode as surface_map

# A pose view that holds the bath's frames, and one without them.
BATH, NO_BATH = '<section id="pose"><g id="bath-499-0-0"></g></section>', '<section id="pose"></section>'
# The tub's back, 20 by 12 pixels, and its front's slosh groups in the installed order, each frame in a color of its
# own: SloshSmall of two frames, the second wider and taller, SloshBig of one, and SloshInMid of three, the second
# narrower and shorter. Flag 2 starts a group and flag 4 ends it.
TUB = {"BATHTUB_X1_BACK": (("Back", (0, 0, 20, 12), 30, 6),),
       "BATHTUB_X1_FRONT": (("SloshSmall", (0, 3, 20, 12), 40, 2), ("", (0, 1, 22, 12), 41, 4),
                            ("SloshBig", (2, 4, 18, 12), 42, 6), ("SloshInMid", (0, 2, 20, 12), 43, 2),
                            ("", (1, 4, 19, 12), 44, 0), ("", (0, 2, 20, 12), 45, 4))}
# The drip's filmstrip of BabyzRez.dll, its group Drip of three frames: a drop 3 pixels wide and 1 high, as the
# installed group starts, a larger drop below it and a splash lower down, each in a color of its own.
DRIP = (("Drip", (10, 20, 13, 21), 50, 2), ("", (9, 22, 14, 26), 51, 0), ("", (8, 30, 15, 33), 52, 4))


class BathTubTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        (self.root / "Resource/Area").mkdir(parents=True)
        (self.root / "Resource/Toyz").mkdir()
        module(self.root / "Resource/Toyz/BathTub.toy", TUB)

    def test_the_front_holds_each_slosh_frame_where_draw_shows_it(self):
        tub = toy_layer(self.root, COLORS, "BathTub", (500, 600), 1024, 768)
        self.assertEqual(tub["rect"], (490, 594, 510, 606))
        # Without the bath's frames the tub keeps its front, and the page has no bath.
        self.assertEqual(bathtub_view(self.root, COLORS, [tub], NO_BATH, 1024, 768, "1033"), ("", "", ""))
        self.assertEqual(len(tub["draws"]), 2)
        attributes, layer, scripts = bathtub_view(self.root, COLORS, [tub], BATH, 1024, 768, "1033")
        # The sit point lies 10 pixels below the tub's middle, the groups of states 0, 1 and 2, SloshSmall, SloshInMid
        # and SloshBig, have 2, 3 and 1 frames, and the tub's update makes its bubbles in its draw rectangle. Without
        # BabyzRez.dll the page has no drip.
        self.assertEqual(attributes, ' data-bathtub="500,610" data-bathtub-slosh="2,3,1"'
                                     ' data-bathtub-rect="490,594,510,606"')
        self.assertNotIn("bathtub-drip", layer)
        self.assertIn('<g id="bathtub-front" style="image-rendering:pixelated"><g id="bathtub-water"><image ', layer)
        self.assertTrue(layer.endswith('</g></defs><g id="bathtub-rim"><use href="#bathtub-front"/></g></svg>'))
        self.assertIn('id="bathtub-audio">{}</script>', scripts)
        # Draw puts the first frame of the state's group 15 pixels below the tub's top-left, at (490, 609), and each
        # other frame as far left and up of it as the frame is wider and taller than the first: SloshSmall's second
        # frame 2 pixels each way, and SloshInMid's second 2 pixels back each way, as it is narrower and shorter. Only
        # the first SloshSmall frame shows.
        tags = Tags(layer).tags
        back = next(attrs for tag, attrs in tags if tag == "g" and attrs.get("id") == "bathtub")
        self.assertEqual((back["transform"], back["role"], back["data-unsaved"]), ("translate(490 594)", "button", ""))
        self.assertIn("pointer-events:all", back["style"])
        self.assertEqual([attrs.get("data-toy-frame") for tag, attrs in tags if tag == "image"][:1], ["Back"])
        placed = []
        for tag, attrs in tags:
            if tag == "image" and "data-toy-frame" not in attrs:
                dx, dy = map(int, re.fullmatch(r"translate\((\S+) (\S+)\)", attrs["transform"]).groups())
                placed.append((attrs["id"], int(attrs["x"]) + dx, int(attrs["y"]) + dy, int(attrs["width"]),
                               int(attrs["height"]), attrs.get("display")))
        self.assertEqual(placed, [("bathtub-slosh-0-0", 490, 609, 20, 9, None),
                                  ("bathtub-slosh-0-1", 488, 607, 22, 11, "none"),
                                  ("bathtub-slosh-1-0", 490, 609, 20, 10, "none"),
                                  ("bathtub-slosh-1-1", 492, 611, 18, 8, "none"),
                                  ("bathtub-slosh-1-2", 490, 609, 20, 10, "none"),
                                  ("bathtub-slosh-2-0", 490, 609, 16, 8, "none")])
        # Each frame is a picture of its own.
        self.assertEqual(len({attrs["href"] for tag, attrs in tags if tag == "image"}), 7)
        # Neither half leaves a copy on the floor when the hand moves the tub.
        indices = bytearray(1024 * 768)
        draw_layers(indices, 1024, 768, [tub])
        self.assertEqual([indices[y * 1024 + x] for x, y in ((490, 594), (509, 605), (490, 609), (509, 617))],
                         [0, 0, 0, 0])

    def test_the_front_holds_the_drip_where_its_draw_point_puts_it(self):
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe(filmstrip("BIGDRIP_X1", DRIP))[0])
        tub = toy_layer(self.root, COLORS, "BathTub", (500, 600), 1024, 768)
        attributes, layer, scripts = bathtub_view(self.root, COLORS, [tub], BATH, 1024, 768, "1033")
        # The scene names the drip's three frames. Without BabyzSnd.dll the page has no bubble layer.
        self.assertEqual(attributes, ' data-bathtub="500,610" data-bathtub-slosh="2,3,1"'
                                     ' data-bathtub-rect="490,594,510,606" data-bathtub-drip="3"')
        self.assertNotIn("toy-bubbles", layer)
        # After the slosh frames the front holds the drip's group, hidden, which the page moves to the drip's draw
        # point. Inside it the first frame's middle, (11, 20), lies at the origin, and every frame, hidden, at its own
        # bounds.
        tags = Tags(layer).tags
        start = tags.index(("g", {"id": "bathtub-drip", "display": "none"}))
        self.assertEqual([attrs.get("id") for tag, attrs in tags[:start] if tag == "image"][-1], "bathtub-slosh-2-0")
        self.assertEqual(tags[start + 1], ("g", {"transform": "translate(-11 -20)"}))
        self.assertEqual([(attrs["id"], int(attrs["x"]), int(attrs["y"]), int(attrs["width"]), int(attrs["height"]),
                           attrs["display"]) for tag, attrs in tags[start + 2:] if tag == "image"],
                         [("bathtub-drip-0", 10, 20, 3, 1, "none"), ("bathtub-drip-1", 9, 22, 5, 4, "none"),
                          ("bathtub-drip-2", 8, 30, 7, 3, "none")])
        self.assertTrue(layer.endswith('</g></g></g></defs><g id="bathtub-rim"><use href="#bathtub-front"/></g></svg>'))

    def test_the_clothes_closet_page_moves_both_halves_even_without_other_toys(self):
        # The Clothes Closet's props, with the mirror's glass over the backdrop.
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
        drawn = []

        def record(indices, width, height, layers):
            drawn.extend((layer["name"], len(layer["draws"])) for layer in layers)
            draw_layers(indices, width, height, layers)

        output = self.root / "clothes-closet.html"
        with (patch("tools.babyz.room_browser.entry_pose_view", return_value=BATH),
              patch("tools.babyz.room_browser.larger_layout", return_value=True),
              patch("tools.babyz.room_browser.draw_layers", side_effect=record)):
            write_room_page(self.root, "Clothes Closet", output)
        html = output.read_text(encoding="utf-8")
        self.assertEqual(drawn[-1], ("BathTub", 0))
        back = html.index('<g id="bathtub"')
        front = html.index('<svg class="nursery-prop" aria-hidden="true" viewBox="0 0 240 48"><defs>'
                           '<g id="bathtub-front"')
        self.assertLess(html.index('<img style="inset:0;width:100%;height:100%"'), back)
        self.assertLess(back, front)
        self.assertLess(front, html.index('aria-label="Baby in the Clothes Closet"'))
        self.assertEqual(html.count('bindNurseryToy(doc.getElementById("bathtub"), clock)'), 1)
        self.assertIn(' data-bathtub="500,610" data-bathtub-slosh="2,3,1" data-bathtub-rect="490,594,510,606"', html)


if __name__ == "__main__":
    unittest.main()
