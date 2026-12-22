"""The Back Yard's Watering Can and Tulip Seeds on the room page from authored resources: carried from their first-fill
points with their own groups and sounds, the hidden model of the box's seed with the groups a plant grows through, the
ground a seed sprouts on and the instructions (tools/babyz/room_browser.py, babyz/toys.md#the-watering-can,
babyz/toys.md#the-seed-boxes-and-their-seeds)."""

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
from tools.babyz.nursery_browser import SEED_GROUPS, SEEDS
from tools.babyz.room_browser import (CAN_INSTRUCTIONS, NO_GROUND_INSTRUCTIONS, SEED_BOX_INSTRUCTIONS, SEED_GROUND,
                                      SEED_INSTRUCTIONS, write_room_page)
from tools.babyz.room_preview import ROOMS
from tools.petz.assets.kinds.surface_maps import encode as surface_map

CAN_SOUNDS = ("candrop1", "candrop2", "candrop3", "canpick1", "canpick2", "canpick3", "pour", "pourend")
BOX_SOUNDS = ("boxdrop1", "boxdrop2", "boxdrop3", "boxdrop4", "boxpick1", "boxpick2")


def sound_list(name: str, rows) -> dict:
    """A sound list of `rows` with a recording for each."""
    return {("TXT", name): "\r\n".join(["Sounds root path=.", *(f"{row}.wav" for row in rows)]).encode(),
            **{("WAV", row.upper()): pcm_clip(bytes([number, 20])) for number, row in enumerate(rows)}}


class GardenPageTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        (self.root / "Resource/Area").mkdir(parents=True)
        self.toys = self.root / "Resource/Toyz"
        self.toys.mkdir()
        # A 64 by 48 Back Yard over eight 8-pixel floor columns of sandy ground, material 2, with its Dino.
        (self.root / "Resource/Area/Back Yard.env").write_bytes(resource_pe({
            ("BMP", "BACKYARD"): bitmap(64, 48, [bytes(64)] * 48),
            ("SRF", "BACKYARD"): surface_map({"cellSize": 8, "materials": ["22222222"], "horizon": [30] * 8,
                                              "lowest": [0] * 8}),
            **filmstrip("BACKYARD_DINO", (("Dino", (2, 2, 6, 6), 9),))})[0])
        # The global list's pickups of slots 26 and 27 and its sandy contacts of slots 70 to 76.
        rows = (["Sounds root path=."] + ["unused.wav"] * 26 + ["pick1.wav", "pick2.wav"] + ["unused.wav"] * 42
                + [f"sandy{n}.wav" for n in range(7)])
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
            ("TXT", "SOUNDS_GLOBAL"): "\r\n".join(rows).encode()})[0])
        (self.root / "Resource/BabyzSnd.dll").write_bytes(resource_pe({
            ("WAV", "PICK1"): pcm_clip(b"\x03\x04"), ("WAV", "PICK2"): pcm_clip(b"\x05\x06"),
            **{("WAV", f"SANDY{n}"): pcm_clip(bytes([n, 15])) for n in range(7)}})[0])

    def garden_toys(self):
        """The Watering Can, ten by eight pixels, with two frames of PourA, and the Tulip Seeds: the box, eight by six,
        and its seed, four pixels square, with two frames of UsedAB."""
        (self.toys / "Watering Can.toy").write_bytes(resource_pe({
            **sound_list("SOUNDS_WCAN_X1", CAN_SOUNDS),
            **filmstrip("WCAN_X1", (("RestingA", (0, 0, 10, 8), 40, 6), ("GrabbedA", (0, 0, 10, 8), 41, 6),
                                    ("DroppedA", (0, 0, 10, 8), 42, 6), ("PourA", (0, 0, 10, 8), 43, 2),
                                    ("", (0, 0, 10, 8), 44, 4), ("PourB", (0, 0, 10, 8), 45, 6),
                                    ("PourC", (0, 0, 10, 8), 46, 6)))})[0])
        seed = []
        for number, group in enumerate(SEED_GROUPS):
            seed.append((group, (0, 0, 4, 4), 60 + number, 2 if group == "UsedAB" else 6))
            if group == "UsedAB":
                seed.append(("", (0, 0, 4, 4), 100, 4))
        (self.toys / "Tulip Seeds.toy").write_bytes(resource_pe({
            **sound_list("SOUNDS_SBOX_T1", BOX_SOUNDS),
            **filmstrip("SBOX_T1", (("RestingA", (0, 0, 8, 6), 50, 6), ("GrabbedA", (0, 0, 8, 6), 51, 6),
                                    ("DroppedA", (0, 0, 8, 6), 52, 6))),
            **filmstrip("SEED_T1", seed)})[0])

    def page(self) -> str:
        output = self.root / "back-yard.html"
        with (patch("tools.babyz.room_browser.entry_pose_view", return_value='<section id="pose"></section>'),
              patch("tools.babyz.room_browser.larger_layout", return_value=True)):
            write_room_page(self.root, "Back Yard", output)
        return output.read_text(encoding="utf-8")

    def test_back_yard_carries_its_watering_can_and_seed_box_with_the_seed_model_and_the_ground(self):
        self.garden_toys()
        html = self.page()
        points = dict(ROOMS["Back Yard"].larger)

        def element(toy_id: str) -> str:
            start = html.index(f'<g id="{toy_id}" ')
            return html[html.rindex("<svg", 0, start):html.index("</svg>", start)]

        # SetDrawPoint centres RestingA on the first-fill point, and both toys have the size 100.
        for toy_id, kind, name, (half_x, half_y), frames in (
                ("back-yard-watering-can", "watering-can", "Watering Can", (5, 4),
                 ["RestingA", "GrabbedA", "DroppedA", "PourA", "PourA", "PourB", "PourC"]),
                ("back-yard-tulip-seeds", "tulip-seeds", "Tulip Seeds", (4, 3), ["RestingA", "GrabbedA", "DroppedA"])):
            with self.subTest(toy=name):
                x, y = points[name]
                view = element(toy_id)
                self.assertTrue(view.startswith(
                    f'<svg class="movable-toy" viewBox="0 0 64 48"><g id="{toy_id}" data-toy-kind="{kind}" '
                    f'tabindex="0" role="button" aria-label="{name}" aria-pressed="false" data-room="Back Yard" '
                    f'data-toy-size="100" transform="translate({x - half_x} {y - half_y})">'), view[:300])
                self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', view), frames)
        # The seed is the hidden model of the copies the box gives the hand, under the name of the module's second
        # class. It names no size, which each copy draws, and holds a seed's groups, a picked plant's and the groups
        # of every variety's stages and bloom.
        self.assertEqual(SEEDS["Tulip"], ("Tulip Seeds", "tulip-seed"))
        view = element("back-yard-tulip-seed")
        self.assertTrue(view.startswith(
            '<svg class="movable-toy" display="none" viewBox="0 0 64 48"><g id="back-yard-tulip-seed" '
            'data-toy-kind="tulip-seed" tabindex="0" role="button" aria-label="Tulip" aria-pressed="false" '
            'data-room="Back Yard" transform="translate('), view[:300])
        groups = re.findall(r'data-toy-frame="([^"]+)"', view)
        self.assertEqual(groups, [group for group in SEED_GROUPS for _ in range(2 if group == "UsedAB" else 1)])
        self.assertEqual(SEED_GROUPS[:6], ("RestingA", "GrabbedA", "DroppedA", "RestingB", "GrabbedB", "DroppedB"))
        # A touch has a Used sequence even in bloom. Only the first variety's two earliest stages have no rest.
        stages = [v + s for v in "ABC" for s in "ABCDEF"]
        self.assertEqual(SEED_GROUPS[6:24], tuple("Used" + tag for tag in stages))
        self.assertEqual(SEED_GROUPS[24:27], ("BloomAA", "BloomBA", "BloomCA"))
        self.assertEqual(SEED_GROUPS[27:], tuple("Planted" + tag for tag in stages if tag not in ("AE", "AF")))
        # Both toys draw apart from the room's image, the model after them and all before the baby.
        self.assertLess(html.index('id="back-yard-tulip-seeds"'), html.index('id="back-yard-tulip-seed"'))
        self.assertLess(html.index('id="back-yard-tulip-seed"'), html.index('aria-label="Baby in the Back Yard"'))
        # The scene names the rectangles of the Back Yard's region row 2, the ground a seed sprouts on.
        self.assertEqual(SEED_GROUND, {"Back Yard": ((0, 464, 1023, 767), (0, 273, 113, 463), (423, 326, 790, 463),
                                                     (938, 329, 1023, 463))})
        self.assertIn('<div class="scene" data-room="Back Yard" '
                      'data-seed-ground="0,464,1023,767;0,273,113,463;423,326,790,463;938,329,1023,463">', html)
        self.assertIn("Press the watering can and drag to carry it. Let go to drop it, or let go while you move it to "
                      "throw it." + CAN_INSTRUCTIONS + SEED_BOX_INSTRUCTIONS + SEED_INSTRUCTIONS, html)
        self.assertNotIn(NO_GROUND_INSTRUCTIONS, html)
        # The can's own pickups, drops, loop and last of the water, the box's own pickups and drops, the seed's global
        # pickup of slots 26 and 27, and the sandy contacts of the room's ground.
        sounds = json.loads(re.search(r'id="back-yard-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual({bank: {key: value for key, value in sounds[bank].items() if key != "clips"}
                          for bank in sounds},
                         {"wateringCan": {"drop": [0, 1, 2], "pickup": [3, 4, 5], "pour": [6], "pourEnd": [7]},
                          "tulipSeeds": {"drop": [0, 1, 2, 3], "pickup": [4, 5]}, "pickup": {"pickup": [0, 1]},
                          "ground": {"sandy": list(range(7))}})
        self.assertEqual({bank: len(sounds[bank]["clips"]) for bank in sounds},
                         {"wateringCan": 8, "tulipSeeds": 6, "pickup": 2, "ground": 7})
        self.assertIn("  let canWater = null;\n", html)
        for event, call in (
                ("watering-can-pickup", 'playFoley(toySounds.wateringCan, "pickup")'),
                ("watering-can-drop", 'playFoley(toySounds.wateringCan, "drop")'),
                ("watering-can-contact", 'playFoley(toySounds.wateringCan, "drop")'),
                ("watering-can-pour", '{ canWater?.pause(); canWater = playFoley(toySounds.wateringCan, "pour", 0); '
                                      'if (canWater) canWater.loop = true; }'),
                ("watering-can-pour-end", '{ canWater?.pause(); canWater = null; '
                                          'playFoley(toySounds.wateringCan, "pourEnd", 0); }'),
                ("tulip-seeds-pickup", 'playFoley(toySounds.tulipSeeds, "pickup")'),
                ("tulip-seeds-drop", 'playFoley(toySounds.tulipSeeds, "drop")'),
                ("tulip-seeds-contact", 'playFoley(toySounds.tulipSeeds, "drop")'),
                ("tulip-seed-pickup", 'playFoley(toySounds.pickup, "pickup")'),
                ("tulip-seed-drop", 'playFoley(toySounds.pickup, "pickup")'),
                ("tulip-seed-contact", 'playFoley(toySounds.pickup, "pickup")'),
                ("surface-sandy", 'playFoley(toySounds.ground, "sandy")')):
            self.assertIn(f'toyScene.addEventListener("babyz-{event}", () => {call});', html)
        # A seed box that the hand takes a seed from plays nothing of its own (Sprite_SBox::GetNewSeed).
        self.assertNotIn('toyScene.addEventListener("babyz-seed-drop"', html)

    def test_back_yard_without_the_garden_modules_names_no_ground(self):
        html = self.page()
        self.assertIn('<div class="scene" data-room="Back Yard">', html)
        for words in (CAN_INSTRUCTIONS, SEED_BOX_INSTRUCTIONS, SEED_INSTRUCTIONS):
            self.assertNotIn(words, html)
        self.assertNotIn('id="back-yard-watering-can"', html)


if __name__ == "__main__":
    unittest.main()
