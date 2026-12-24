"""Every doll the Nursery shows resting, the Panda Bear and the Pink Rag Doll of its first fill and the dolls a saved
Nursery may hold, drawn live with the shared ball renderer (web/babyz/ball-model-drawing.mjs) against the prepared
pictures the Nursery page showed, from a supplied Babyz installation (babyz/doll-models.md#in-the-browser).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_doll_drawing`. Nothing is written to the
installation.
"""
import json
import os
import subprocess
from pathlib import Path
import unittest

from server.petz.assets import PeFile
from server.petz.textures import indexed_bitmap
from tests.babyz.test_doll_drawing import NODE, ROOT, live_pictures, prepared_picture
from tools.babyz.doll_model import doll_model, playable_dolls, toy_model
from tools.babyz.milk_materials import toy_materials
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.babyz.nursery_preview import DOLLS as ALL_DOLLS, RESTING_3D_TOYS, posed_3d_toys

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
# The Nursery page draws each of them live (babyz/doll-models.md#on-the-nursery-page).
DOLLS = tuple(sorted(ALL_DOLLS))


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the live dolls.")
@unittest.skipUnless(NODE, "Node.js draws the converted dolls with web/babyz/ball-model-drawing.mjs")
class RebuiltDollDrawingTests(unittest.TestCase):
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

    def test_the_playroom_draws_every_pose_with_its_grip_and_uses_the_same_resting_records(self):
        game = Path(GAME_DIR)
        colors = indexed_bitmap(PeFile(game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        data = playable_dolls(game, colors, DOLLS)
        self.assertEqual(set(data["models"]), set(DOLLS))
        self.assertEqual(data["actions"][6][-1], 411)
        self.assertEqual(data["actions"][14][-1], 437)
        for name, model in data["models"].items():
            with self.subTest(name=name):
                if name == "Big Teddy Bear":
                    self.assertFalse(model["attached"])
                else:
                    self.assertEqual(model["attached"][0], [2, -20, 0, 0])
                    self.assertFalse(model["balls"][18]["shown"])
        script = """
import {readFileSync} from "node:fs";
import {playableDollFrame} from "./web/babyz/live-models.mjs";
const data = JSON.parse(readFileSync(0, "utf8"));
const doc = {createElementNS() { return {setAttribute(key, value) { this[key] = value; }}; }};
const resting = {};
for (const [name, model] of Object.entries(data.models)) {
  const seen = new Set();
  for (const [action, sequence] of Object.entries(data.actions)) {
    for (const [index, number] of sequence.entries()) {
      if (seen.has(number)) continue;
      seen.add(number);
      const {frame, count} = playableDollFrame(doc, data, {name, action, index, yaw: (number << 24) >> 24});
      if (model.attached.length && !/^-?[0-9]+,-?[0-9]+$/.test(frame["data-baby-hold"])) throw Error(name + " grip " + number);
      if (sequence.length !== count || !frame.innerHTML.includes("<path") ||
          !frame["data-hold"].split(",").every(n => Number.isFinite(+n))) throw Error(name + " frame " + number);
    }
  }
  resting[name] = model.frames[297];
}
console.log(JSON.stringify(resting));
"""
        done = subprocess.run([NODE, "--input-type=module", "-e", script], input=json.dumps(data),
                              cwd=ROOT, capture_output=True, text=True, timeout=60)
        self.assertEqual(done.returncode, 0, done.stderr)
        records = json.loads(done.stdout)
        for toy in DOLLS:
            with self.subTest(toy=toy):
                self.assertEqual(records[toy], doll_model(game, colors, toy)["frame"])

    def test_the_live_rattle_matches_the_loose_toy_at_rest_and_upright(self):
        game = Path(GAME_DIR)
        colors = indexed_bitmap(PeFile(game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        module = PeFile(game / "Resource/BabyzRez.dll")
        model = toy_model(module, colors, "Rattle", toy_materials(module, colors, "RATTLE", "Rattle", -64))
        poses = posed_3d_toys(game, colors, "Rattle", (-64, 0))
        for live, pose in zip(live_pictures([model, {**model, "roll": 0}]), poses, strict=True):
            self.assertEqual(tuple(live["bounds"]), pose["bounds"])
            self.assertEqual(live["pixels"], prepared_picture(pose["shapes"]))
            grip = next(ball for ball in live["balls"] if ball[0] == 0)
            self.assertEqual(tuple(grip[1:3]), pose["points"][0])

    def test_the_rattle_and_the_spoon_are_outlined_and_the_milk_bottle_is_not(self):
        # Their modules set both outline bytes of the ball state, as Sprite_Doll's code does for a doll, and the Milk
        # Bottle's module sets neither (babyz/live-drawing.md#the-outline-around-the-baby).
        game = Path(GAME_DIR)
        module = PeFile(game / "Resource/BabyzRez.dll")
        colors = indexed_bitmap(PeFile(game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        for toy, outlined in (("Rattle", True), ("Spoon", True), ("Milk Bottle", False)):
            with self.subTest(toy=toy):
                name, _, roll = RESTING_3D_TOYS[toy]
                prepared, = posed_3d_toys(game, colors, toy, (roll,))
                self.assertEqual('data-outline=""' in prepared["shapes"], outlined)
                model = toy_model(module, colors, toy, toy_materials(module, colors, name, toy, roll))
                self.assertIs(model["outline"], outlined)


if __name__ == "__main__":
    unittest.main()
