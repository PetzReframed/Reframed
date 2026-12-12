"""The live doll drawing (web/babyz/ball-model-drawing.mjs) against the prepared picture of the same resting frame
(babyz/doll-models.md#in-the-browser). An authored doll is converted by tools/babyz/doll_model.py, drawn by the shared
ball renderer through Node and compared pixel for pixel with the Python rasterizer's picture of the Nursery page."""
import json
from pathlib import Path
import shutil
import struct
import subprocess
from tempfile import TemporaryDirectory
import unittest
import xml.etree.ElementTree as ET

from tests.babyz.test_nursery_props import COLORS, DOLL, doll_skeleton
from tests.petz.fixtures.resource_pe import resource_pe
from tests.shared.scp_fixture import END, START, descriptors, fixture as script_fixture
from tools.babyz.ball_raster import run_pixels
from tools.babyz.doll_model import doll_model
from tools.babyz.nursery_preview import posed_3d_toys

ROOT = Path(__file__).resolve().parents[2]
NODE = shutil.which("node")
# Draws each converted model read from standard input and prints its frame rectangle, its drawn pixels' colors, its
# drawn balls and its irises, each iris with the points of its clip.
SCRIPT = """
import {drawBallModel} from %s;
let text = "";
for await (const chunk of process.stdin) text += chunk;
const hex = value => value.toString(16).padStart(2, "0");
process.stdout.write(JSON.stringify(JSON.parse(text).map(model => {
  const {bounds, width, data, balls, irises} = drawBallModel(model), pixels = {};
  const point = pixel => `${pixel %% width + bounds[0]},${Math.floor(pixel / width) + bounds[1]}`;
  for (let at = 0; at < data.length; at += 4) {
    if (data[at + 3]) pixels[point(at / 4)] = `#${hex(data[at])}${hex(data[at + 1])}${hex(data[at + 2])}`;
  }
  return {bounds, pixels, balls, irises: irises.map(({clip, ...iris}) => ({...iris,
    clip: [...clip.keys()].filter(pixel => clip[pixel]).map(point)}))};
})));
"""


def live_pictures(models: list[dict]) -> list[dict]:
    """Each converted model drawn by web/babyz/ball-model-drawing.mjs: its frame rectangle, its pixels' colors, its
    drawn balls deepest first and its irises."""
    module = json.dumps((ROOT / "web/babyz/ball-model-drawing.mjs").as_uri())
    done = subprocess.run([NODE, "--input-type=module", "-e", SCRIPT % module], input=json.dumps(models), cwd=ROOT,
                          capture_output=True, text=True, check=True, timeout=300)
    return json.loads(done.stdout)


def prepared_picture(shapes: str) -> dict:
    """The colors the prepared shapes give their pixels, later shapes over earlier ones, keyed as live_pictures keys
    them."""
    pixels = {}
    for path in ET.fromstring(f"<g>{shapes}</g>").iter("path"):
        for x, y in run_pixels(path.get("d")):
            pixels[f"{x},{y}"] = path.get("fill")
    return pixels


@unittest.skipUnless(NODE, "Node.js draws the converted dolls with web/babyz/ball-model-drawing.mjs")
class AuthoredDollDrawingTests(unittest.TestCase):
    def test_the_live_doll_matches_the_prepared_picture_of_its_resting_frame(self):
        # The doll of the Nursery prop tests: moved and projected balls, added balls of the dolls' groups, an inactive
        # and an omitted one, a line after its balls and paint balls in front, behind and projected.
        with TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "Resource").mkdir()
            script = script_fixture([[START, 1, 2, END]])
            struct.pack_into("<I", script, 82, 4)
            entries = {("SCP", "DOLL"): bytes(script), ("LNZ", "DOLLY"): DOLL}
            entries["BHD", "DOLL"], entries["BDT", "DOLL1"] = doll_skeleton(
                ((99, 99, 99, 0, 0),) * 4,
                ((0, 0, 0, 0, 0), (0, -40, 0, 0, 64), (30, -10, -10, 0, 0), (0, 10, 0, 0, 0)))
            (root / "Resource/BabyzRez.dll").write_bytes(resource_pe(entries)[0])
            (root / "Babyz.exe").write_bytes(descriptors())
            model = doll_model(root, COLORS, "Pink Rag Doll")
            prepared, = posed_3d_toys(root, COLORS, "Pink Rag Doll", (0,))
        self.assertEqual(model["restingAction"], {"action": 4, "frame": 2})
        self.assertEqual([record is None for record in model["frame"]], [False] * 6 + [True, False])
        live, = live_pictures([model])
        self.assertEqual(tuple(live["bounds"]), prepared["bounds"])
        self.assertEqual(live["pixels"], prepared_picture(prepared["shapes"]))


if __name__ == "__main__":
    unittest.main()
