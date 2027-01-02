"""Verify restored Babyz toys, closets, chest pictures, palette remapping and room wiring against a Babyz
installation or rebuilt tree (tools/babyz/restored_toys.py, babyz/toys.md, babyz/feeding.md).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_restored_toys`. Nothing is written.
"""

import os
from pathlib import Path
import unittest

from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from server.petz.textures import indexed_bitmap
from tools.babyz.chest import CHEST_TOYS, chest_pictures
from tools.babyz.closet import CLOSETS, closet_entries, closet_toys, room_closets
from tools.babyz.doll_model import playable_dolls
from tools.babyz.kitchen_closet import catalogue_order, closet_view as kitchen_closet_view
from tools.babyz.kitchen_feeding import extra_spoon_views, sippy_cup_views
from tools.babyz.kitchen_fridge import fridge_view
from tools.babyz.kitchen_preview import KITCHEN_MODULE
from tools.babyz.nursery_browser import movable_toy_view, room_toy_effects
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.babyz.nursery_preview import posed_3d_toys
from tools.babyz.restored_toys import (
    KITCHEN_RESTORED,
    PLAYROOM_RESTORED,
    RESTORED_3D_TOYS,
    RESTORED_DOLLS,
    RESTORED_SIPPY_CUPS,
    RESTORED_SPOONS,
    SURPRISE_TOYS,
    THUMBNAIL_BOUNDS,
    TRANSPARENT,
    available_restored,
    remap_petz_frames,
    surprise_away_frames,
    surprise_frames,
    thumbnail_frame,
)
from tools.babyz.room_preview import room_module

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to a Babyz installation or rebuilt asset tree.")
class RebuiltRestoredToysTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(GAME_DIR)
        cls.colors = indexed_bitmap(PeFile(cls.game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]

    def test_all_playroom_and_kitchen_restored_items_are_available(self):
        self.assertEqual(available_restored(self.game, PLAYROOM_RESTORED), list(PLAYROOM_RESTORED))
        self.assertEqual(available_restored(self.game, KITCHEN_RESTORED), list(KITCHEN_RESTORED))

    def test_restored_dolls_build_playable_models_with_hidden_grip_ball_18(self):
        names = tuple(RESTORED_DOLLS)
        data = playable_dolls(self.game, self.colors, names)
        self.assertEqual(set(data["models"]), set(names))
        for name in names:
            with self.subTest(name=name):
                model = data["models"][name]
                self.assertEqual(model["attached"][0], [2, -20, 0, 0])
                self.assertFalse(model["balls"][18]["shown"])
                self.assertIn(297, model["frames"])

    def test_every_restored_3d_toy_renders_and_produces_a_compact_thumbnail(self):
        for name, (_, _, roll) in RESTORED_3D_TOYS.items():
            with self.subTest(name=name):
                [pose] = posed_3d_toys(self.game, self.colors, name, (roll,))
                left, top, right, bottom = pose["bounds"]
                self.assertGreater(right, left)
                self.assertGreater(bottom, top)
                thumb = thumbnail_frame(self.game, self.colors, name)
                max_w, max_h = THUMBNAIL_BOUNDS[name]
                self.assertLessEqual(thumb["width"], max_w)
                self.assertLessEqual(thumb["height"], max_h)
                self.assertTrue(any(pixel != TRANSPARENT for pixel in thumb["pixels"]))

    def test_surprise_lid_remaps_from_petz_palette_and_away_variants_differ(self):
        surprise = PeFile(self.game / "Resource/Toyz/Surprise.toy")
        lid_frames = surprise_frames(surprise, "PRES_W2", self.colors)
        self.assertGreater(len(lid_frames), 0)
        if "rgba" in lid_frames[0]:
            self.assertTrue(any(lid_frames[0]["rgba"][3::4]))
        else:
            self.assertTrue(any(pixel != TRANSPARENT for pixel in lid_frames[0]["pixels"]))
        remapped = remap_petz_frames(
            decode_legacy_filmstrip(surprise.get("FLH", "PRES_W2"), surprise.get("FLM", "PRES_W2"))["frames"],
            self.colors,
        )
        self.assertTrue(any(pixel != TRANSPARENT for pixel in remapped[0]["pixels"]))
        closed_frames, closed_idx = surprise_away_frames(self.game, self.colors, "Surprise")
        lid_away, lid_idx = surprise_away_frames(self.game, self.colors, "Surprise Lid")
        self.assertEqual(closed_frames[closed_idx]["name"], "AwayA")
        self.assertEqual(lid_away[lid_idx]["name"], "AwayA")

    def test_playroom_kitchen_closets_and_chest_keep_stock_helpers_and_include_restored_items(self):
        playroom = room_module(self.game, "Playroom")
        self.assertEqual(len(closet_entries(self.game, CLOSETS["playroom-closet"])), 19)
        held = closet_toys(self.game, "Playroom", playroom)
        for name, _ in PLAYROOM_RESTORED:
            self.assertIn(name, held)
        playroom_html = room_closets(self.game, "Playroom", playroom, self.colors, 1024, 768, [*held, "Surprise Lid"])
        for name, kind in PLAYROOM_RESTORED:
            self.assertIn(f'data-takes="{kind}"', playroom_html, name)
        self.assertNotIn('data-takes="surprise-box-open"', playroom_html)
        self.assertNotIn('data-takes="surprise-lid"', playroom_html)
        self.assertIn("surprise-lid", playroom_html.split('data-keeps="', 1)[1].split('"', 1)[0].split(","))

        self.assertEqual(len(catalogue_order(self.game)), 12)
        kitchen = PeFile(self.game / KITCHEN_MODULE)
        dummy = {"rect": (0, 0, 1, 1), "draws": []}
        kitchen_html = kitchen_closet_view(self.game, kitchen, self.colors, 1024, 768, dummy)
        for name, kind in KITCHEN_RESTORED:
            self.assertIn(f'data-takes="{kind}"', kitchen_html, name)

        stock_chest = chest_pictures(self.game, self.colors)
        self.assertEqual(stock_chest.count('id="chest-picture-'), len(CHEST_TOYS))
        full_chest = chest_pictures(self.game, self.colors, restored=True)
        for _, kind in (*PLAYROOM_RESTORED, ("Surprise Lid", "surprise-lid"), *KITCHEN_RESTORED):
            self.assertIn(f'id="chest-picture-{kind}"', full_chest)

    def test_playroom_and_kitchen_views_wire_surprise_sippy_cups_and_restored_spoons(self):
        surprise_closed = movable_toy_view(self.game, 1024, 768, self.colors, "Surprise", center=(300, 300),
                                           room="Playroom", hidden=True)
        surprise_lid = movable_toy_view(self.game, 1024, 768, self.colors, "Surprise Lid", center=(300, 300),
                                        room="Playroom", hidden=True)
        self.assertIn('data-surprise-box=""', surprise_closed)
        self.assertNotIn('data-surprise-open="true"', surprise_closed)
        self.assertIn('data-surprise-lid=""', surprise_lid)
        self.assertIn('data-toy-frame="RestingC"', surprise_closed)
        self.assertIn("Hide toys in the Surprise Box!", surprise_closed)
        self.assertIn("Entertain your Babyz with this Surprise Box!", surprise_lid)

        layer, sounds, calls = room_toy_effects(self.game, "Playroom", SURPRISE_TOYS, 1024, 768, self.colors, "English")
        self.assertIn("export function bindSurpriseBoxes", layer)
        self.assertIn('"surpriseBox"', sounds)
        self.assertIn('"surpriseLid"', sounds)
        self.assertIn("babyz-surprise-box-lid-off", calls)
        self.assertIn("babyz-surprise-box-insert", calls)
        self.assertIn("babyz-surprise-lid-pickup", calls)

        cups_html = sippy_cup_views(self.game, self.colors, 1024, 768, live=True)
        for name, (_, kind, _) in RESTORED_SIPPY_CUPS.items():
            self.assertIn(f'data-bottle-kind="{kind}"', cups_html, name)
            self.assertIn('data-bottle-model=""', cups_html, name)
            self.assertIn("data-bottle-live=", cups_html, name)

        spoons_html = extra_spoon_views(self.game, self.colors, 1024, 768, (512, 384), {"banana-food-jar": 184}, live=True)
        for name, (_, kind, _) in RESTORED_SPOONS.items():
            self.assertIn(f'data-spoon-kind="{kind}"', spoons_html, name)
            self.assertIn("data-spoon-live=", spoons_html, name)
            self.assertIn('data-spoon-pose="full-banana-food-jar"', spoons_html, name)

        kitchen = PeFile(self.game / KITCHEN_MODULE)
        dummy = {"rect": (0, 0, 1, 1), "draws": []}
        fridge_html = fridge_view(
            self.game, kitchen, self.colors, 1024, 768, "English", dummy, dummy,
            restored_bottles=tuple((name, kind) for name, (_, kind, _) in RESTORED_SIPPY_CUPS.items()),
            restored_spoons=tuple((name, kind) for name, (_, kind, _) in RESTORED_SPOONS.items()),
        )["images"]
        for _, (_, kind, _) in RESTORED_SIPPY_CUPS.items():
            self.assertIn(f'data-bottle-shelf="{kind}"', fridge_html)
        for _, (_, kind, _) in RESTORED_SPOONS.items():
            self.assertIn(f'data-caseable="{kind}"', fridge_html)


if __name__ == "__main__":
    unittest.main()
