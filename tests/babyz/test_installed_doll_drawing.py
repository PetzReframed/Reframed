"""Every doll the Nursery shows resting, the Panda Bear and the Pink Rag Doll of its first fill and the dolls a saved
Nursery may hold, drawn live with the shared ball renderer (web/babyz/ball-model-drawing.mjs) against the prepared
pictures the Nursery page showed, from a supplied Babyz installation (babyz/doll-models.md#in-the-browser).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_doll_drawing`. Nothing is written to the
installation.
"""
import os
from pathlib import Path
import unittest

from server.petz.assets import PeFile
from server.petz.textures import indexed_bitmap
from tests.babyz.test_doll_drawing import NODE, live_pictures, prepared_picture
from tools.babyz.doll_model import doll_model
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.babyz.nursery_preview import DOLLS as ALL_DOLLS, posed_3d_toys

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
# The Nursery page draws each of them live (babyz/doll-models.md#on-the-nursery-page).
DOLLS = tuple(sorted(ALL_DOLLS))


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the live dolls.")
@unittest.skipUnless(NODE, "Node.js draws the converted dolls with web/babyz/ball-model-drawing.mjs")
class InstalledDollDrawingTests(unittest.TestCase):
    def test_the_live_dolls_match_the_prepared_pictures_of_their_resting_frame(self):
        game = Path(GAME_DIR)
        # The pictures take the Nursery backdrop's palette, as the page does.
        colors = indexed_bitmap(PeFile(game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        models = [doll_model(game, colors, toy) for toy in DOLLS]
        for toy, model, live in zip(DOLLS, models, live_pictures(models), strict=True):
            with self.subTest(toy=toy):
                # The DOLL script's resting action ends on frame 297, its single resting frame.
                self.assertEqual(model["restingAction"], {"action": 4, "frame": 297})
                prepared, = posed_3d_toys(game, colors, toy, (model["roll"],))
                self.assertEqual(tuple(live["bounds"]), prepared["bounds"])
                self.assertEqual(live["pixels"], prepared_picture(prepared["shapes"]))


if __name__ == "__main__":
    unittest.main()
