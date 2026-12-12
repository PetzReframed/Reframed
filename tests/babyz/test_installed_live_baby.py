"""The sitting action a fresh Nursery baby enters with, drawn live by the Nursery page (web/babyz/live-models.mjs)
against the prepared frames it replaces, from a supplied Babyz installation (babyz/live-drawing.md#on-the-pages).

Every group the page draws live is compared pixel for pixel with its prepared frame, drawn from ball order as the
prepared frames are. Over two laps of the action, the depth order the page carries from frame to frame is compared with
a sort that keeps the balls of one depth in the order the frame before left them in.

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_live_baby`. Nothing is written to the
installation.
"""
import os
from pathlib import Path
import unittest

from server.petz.assets import PeFile
from server.petz.textures import indexed_bitmap
from tests.babyz.test_doll_drawing import NODE
from tests.babyz.test_live_models import (carried_orders, compare_frame, frames_of, live_drawings, live_form,
                                          live_frame_numbers)
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.babyz.pose_preview import entry_pose_view

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the baby's live frames.")
@unittest.skipUnless(NODE, "Node.js draws the baby's live frames with web/babyz/live-models.mjs")
class InstalledLiveBabyTests(unittest.TestCase):
    def test_every_frame_the_nursery_draws_live_matches_its_prepared_frame(self):
        game = Path(GAME_DIR)
        # The Nursery page's pose view, with the crib's and the reach's groups, in its backdrop's palette.
        colors = indexed_bitmap(PeFile(game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        options = {"room_pose": True, "interactive": True, "crib": True, "reach": True}
        prepared = entry_pose_view(game, colors, 0, 0, 0, **options)
        live = entry_pose_view(game, colors, 0, 0, 0, live=True, **options)
        numbers = live_frame_numbers(self, prepared, live)
        form = live_form(self, prepared, live)
        # The first script of the sitting action 2, which the entry, the crib's sitting group and the idle goal's
        # planner show.
        frames = list(form["frames"])
        self.assertEqual(sorted(map(int, frames)), list(range(5691, 5710)))
        self.assertEqual(set(numbers.values()), set(frames))
        for prefix in ("entry-reference-", "crib-sit-"):
            self.assertEqual({name for name in numbers if name.startswith(prefix)},
                             {f"{prefix}{index}" for index in range(19)})
        groups = frames_of(prepared)
        drawings = live_drawings(form, frames + frames)
        for number, drawing in zip(frames, drawings):
            for name in sorted(name for name, shown in numbers.items() if shown == number):
                with self.subTest(group=name):
                    compare_frame(self, drawing, groups[name])
        # On the carried order balls of one depth keep the order the frame before left them in, so that a frame can
        # differ from its prepared picture where such balls overlap, as the game's frames do.
        orders = [drawing["order"] for drawing in drawings]
        self.assertEqual(orders, carried_orders(form, frames + frames,
                                                [{hit[0] for hit in drawing["hits"]} for drawing in drawings]))
        self.assertNotEqual(orders, [[hit[0] for hit in drawing["hits"]] for drawing in drawings])


if __name__ == "__main__":
    unittest.main()
