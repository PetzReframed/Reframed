"""The baby's frames drawn live on the pages (web/babyz/live-models.mjs, babyz/live-drawing.md#on-the-pages). The pose
view of an authored baby marks each frame of its sitting action for the page to draw and carries the converted frames,
keeping only the first entry frame's shapes for the page's first paint. The page's drawing of each frame, made by the
module through Node, equals the prepared frame pixel for pixel."""
from ctypes import c_int16
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import unittest
import xml.etree.ElementTree as ET

from server.petz.assets import PeFile
from tests.babyz.test_baby_drawing import COLORS, prepared_frame, write_baby
from tests.babyz.test_doll_drawing import NODE, ROOT
from tools.babyz.baby_model import live_frames
from tools.babyz.page_modules import LIVE_MODULE, module_script
from tools.babyz.pose_preview import entry_pose_view

# Draws the frames named on standard input in turn as the page draws them: each from ball order, as the prepared frames
# are, into the markup the page gives the frame's group, with its drawn balls moved as the frame's hit data, and each
# again on the depth order the frame before left, giving the order of its drawn balls.
SCRIPT = """
import {drawBabyFrame, pictureMarkup} from %s;
let text = "";
for await (const chunk of process.stdin) text += chunk;
const {form, numbers} = JSON.parse(text), [x, y] = form.origin;
let carried = null;
process.stdout.write(JSON.stringify(numbers.map(number => {
  const fresh = drawBabyFrame(form, number);
  carried = drawBabyFrame(form, number, carried?.depthOrder);
  return {markup: pictureMarkup(fresh, {dx: -x, dy: -y, clipId: `live-eye-${number}`}),
          hits: fresh.balls.map(([ball, bx, by, half]) => [ball, bx - x, by - y, half]),
          order: carried.balls.map(([ball]) => ball)};
})));
"""


def frames_of(html: str) -> dict[str, ET.Element]:
    """The groups of a pose view's frames, by their ids."""
    defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + len("</defs>")])
    return {group.get("id"): group for group in defs}


def live_frame_numbers(test: unittest.TestCase, prepared: str, live: str) -> dict[str, str]:
    """The frame number of each group a live pose view leaves to the page, by the group's id, after checking that its
    groups are the prepared view's: a group the page draws gains data-live-frame and loses its shapes, but for the
    first entry frame, which keeps them for the page's first paint."""
    prepared_groups, live_groups = frames_of(prepared), frames_of(live)
    test.assertEqual(list(live_groups), list(prepared_groups))
    numbers = {}
    for name, group in live_groups.items():
        attributes = dict(group.attrib)
        number = attributes.pop("data-live-frame", None)
        content = [ET.tostring(child) for child in group]
        with test.subTest(group=name):
            test.assertEqual(attributes, prepared_groups[name].attrib)
            if number is None or name == "entry-reference-0":
                test.assertEqual(content, [ET.tostring(child) for child in prepared_groups[name]])
            else:
                test.assertEqual(content, [])
        if number is not None:
            numbers[name] = number
    return numbers


def live_form(test: unittest.TestCase, prepared: str, live: str) -> dict:
    """The converted frames a live pose view carries, after checking that the view is the prepared one but for its
    groups and for the frames and their module, which come before the playback's script so that the page draws every
    frame the playback shows."""
    end = "</defs></svg>"
    test.assertEqual(live[:live.index("<defs>")], prepared[:prepared.index("<defs>")])
    start = '<script type="application/json" id="baby-live">'
    rest = live[live.index(end) + len(end):]
    test.assertTrue(rest.startswith(start))
    data, rest = rest[len(start):].split("</script>", 1)
    test.assertEqual(rest, module_script(LIVE_MODULE) + prepared[prepared.index(end) + len(end):])
    return json.loads(data)


def live_drawings(form: dict, numbers: list[str]) -> list[dict]:
    """Each frame of `numbers` drawn in turn by web/babyz/live-models.mjs as the page draws it: its markup and hit data
    from ball order, and its drawn balls' order on the depth order carried from the frame before."""
    module = json.dumps((ROOT / "web/babyz/live-models.mjs").as_uri())
    done = subprocess.run([NODE, "--input-type=module", "-e", SCRIPT % module],
                          input=json.dumps({"form": form, "numbers": numbers}), cwd=ROOT, capture_output=True,
                          text=True, check=True, timeout=600)
    return json.loads(done.stdout)


def compare_frame(test: unittest.TestCase, drawing: dict, group: ET.Element) -> None:
    """Checks a live drawing against the prepared group of its frame: its drawn balls deepest first with their places,
    the color of every pixel and each iris with the pixels of its eye it shows on."""
    prepared = prepared_frame(group)
    drawn = prepared_frame(ET.fromstring(f"<g data-hit-balls='[]'>{drawing['markup']}</g>"))
    test.assertEqual(drawing["hits"], prepared["hits"])
    test.assertEqual(drawn["pixels"], prepared["pixels"])
    test.assertEqual(drawn["irises"], prepared["irises"])


def carried_orders(form: dict, numbers: list[str], drawn: list[set[int]]) -> list[list[int]]:
    """The drawn balls of each frame of `numbers` deepest first, sorted from the order the frame before left, as
    XBallz::DisplayBallzFrame sorts them on every update of the baby (VA 0x48d10e): the base balls and the added balls
    up to the last of group 0, by a sort that keeps balls of one depth in their order. `drawn` holds each frame's drawn
    balls."""
    count = form["baseBallCount"]
    active = max([count, *(count + index + 1 for index, group in enumerate(form["addedGroups"]) if group == 0)])
    order, orders = list(range(len(form["balls"]))), []
    for number, balls in zip(numbers, drawn, strict=True):
        # A ball's depth is its scaled Z as a signed short. A ball without a record is parked at 0x5000.
        depth = [0x5000 if record is None else c_int16((record[2] * form["scales"]["points"]) >> 8).value
                 for record in form["frames"][number]["frame"]]
        order[:active] = sorted(order[:active], key=lambda ball: -depth[ball])
        orders.append([ball for ball in order if ball in balls])
    return orders


@unittest.skipUnless(NODE, "Node.js draws the baby's live frames with web/babyz/live-models.mjs")
class AuthoredLiveBabyTests(unittest.TestCase):
    def test_the_page_draws_the_frames_the_pose_view_leaves_to_it_as_they_were_prepared(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            # The entry shows the skeleton's one frame twice: two groups of one frame number.
            write_baby(root, frames=(0, 0))
            options = {"room_pose": True, "interactive": True}
            prepared = entry_pose_view(root, COLORS, 0, 0, 0, **options)
            live = entry_pose_view(root, COLORS, 0, 0, 0, live=True, **options)
            converted = live_frames(PeFile(root / "Resource/BabyzRez.dll"), (root / "Babyz.exe").read_bytes(), COLORS)
            # A turned baby, one looking at the player and the pose view without the page's controls keep their
            # prepared frames.
            for other in ({"entry_rotation": 8}, {"look_at_user": True}, {"interactive": False}):
                with self.subTest(**other):
                    view = entry_pose_view(root, COLORS, 0, 0, 0, **{**options, "live": True, **other})
                    self.assertNotIn("data-live-frame", view)
                    self.assertNotIn(module_script(LIVE_MODULE), view)
        numbers = live_frame_numbers(self, prepared, live)
        self.assertEqual(set(numbers.values()), {"0"})
        self.assertLessEqual({"entry-reference-0", "entry-reference-1"}, set(numbers))
        form = live_form(self, prepared, live)
        self.assertEqual({key: value for key, value in form.items() if key != "origin"},
                         json.loads(json.dumps(converted)))
        groups, names = frames_of(prepared), sorted(numbers)
        drawings = live_drawings(form, [numbers[name] for name in names])
        for name, drawing in zip(names, drawings, strict=True):
            with self.subTest(group=name):
                compare_frame(self, drawing, groups[name])
        # The frame drawn again on the order it left keeps that order.
        self.assertEqual([drawing["order"] for drawing in drawings],
                         carried_orders(form, [numbers[name] for name in names],
                                        [{hit[0] for hit in drawing["hits"]} for drawing in drawings]))


if __name__ == "__main__":
    unittest.main()
