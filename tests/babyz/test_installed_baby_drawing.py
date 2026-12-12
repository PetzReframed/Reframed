"""The frame a fresh Nursery baby shows sitting on the floor, drawn live with the shared ball renderer
(web/babyz/ball-model-drawing.mjs) against the prepared picture the Nursery page shows, from a supplied Babyz
installation (babyz/live-drawing.md).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_baby_drawing`. Nothing is written to the
installation.
"""
import os
from pathlib import Path
import unittest

from server.petz.assets import PeFile
from server.petz.textures import indexed_bitmap
from tests.babyz.test_baby_drawing import entry_frame, live_frame, prepared_frame
from tests.babyz.test_doll_drawing import NODE, live_pictures
from tools.babyz.baby_model import baby_model
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.babyz.pose_preview import entry_pose_view

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the live baby.")
@unittest.skipUnless(NODE, "Node.js draws the converted baby with web/babyz/ball-model-drawing.mjs")
class InstalledBabyDrawingTests(unittest.TestCase):
    def test_the_live_baby_matches_the_prepared_picture_of_its_first_nursery_frame(self):
        game = Path(GAME_DIR)
        # The pictures take the Nursery backdrop's palette, as the page does.
        colors = indexed_bitmap(PeFile(game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        model = baby_model(game, colors)
        # The baby enters a fresh Nursery with the sitting action 2, whose first variant starts on frame 5691.
        self.assertEqual(model["entry"], {"action": 2, "frame": 5691})
        prepared = prepared_frame(entry_frame(entry_pose_view(game, colors, 0, 0, 0, room_pose=True,
                                                              interactive=True)))
        live, = live_pictures([model])
        moved = live_frame(live, prepared["hits"])
        self.assertEqual(moved["hits"], prepared["hits"])
        self.assertEqual(moved["pixels"], prepared["pixels"])
        self.assertEqual(moved["irises"], prepared["irises"])


if __name__ == "__main__":
    unittest.main()
