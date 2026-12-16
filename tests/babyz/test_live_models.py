"""The baby's frames drawn live on the pages (web/babyz/live-models.mjs, babyz/live-drawing.md#on-the-pages). The pose
view of an authored baby carries the converted frames of its sitting action and leaves their groups to the page, but
for the first entry frame's, which keeps its shapes for the page's first paint. The data the page works out for each
group it makes and its drawing of each frame, made by the module through Node, equal the prepared ones."""
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET

from server.petz.assets import AssetError, PeFile
from tests.babyz.test_baby_drawing import COLORS, CU, prepared_frame, primitives, write_baby
from tests.babyz.test_doll_drawing import NODE, ROOT
from tools.babyz.baby_model import live_frames, pack_frame, packed_form, unpack_frame
from tools.babyz.entry_animation import entry_animation
from tools.babyz.nursery_browser import script_sounds
from tools.babyz.page_modules import LIVE_MODULE, module_script
from tools.babyz.pose_preview import entry_point, entry_pose_view
from tools.babyz.pose_tears import after_tilt, rotation_coefficients

# Draws the frames named on standard input in turn as the page draws them, turned by `yaw`: each from ball order, as
# the prepared frames are, into the markup the page gives the frame's group, with its drawn balls moved as the frame's
# hit data and the data the page works out for a group it makes, and each again on the depth order the frame before
# left, giving the order of its drawn balls. A turned baby is drawn about the first frame's center, as the prepared
# frames are. Given `trayBall`, the ball the high chair's tray is drawn after, each markup ends with the group of what
# the frame draws after that ball, as the page's drawing of a chair frame does.
SCRIPT = """
import {drawBabyFrame, liveFrameAttributes, pictureMarkup} from %s;
let text = "";
for await (const chunk of process.stdin) text += chunk;
const {form, numbers, yaw, trayBall} = JSON.parse(text);
if (yaw) {
  const center = liveFrameAttributes({...form, origin: [0, 0]}, numbers[0], {}, yaw)["data-hold-center"];
  form.origin = center.split(",").map(Number);
}
const [x, y] = form.origin;
let carried = null;
process.stdout.write(JSON.stringify(numbers.map(number => {
  const fresh = drawBabyFrame(form, number, null, yaw, trayBall);
  carried = drawBabyFrame(form, number, carried?.depthOrder, yaw);
  return {markup: pictureMarkup(fresh, {dx: -x, dy: -y, clipId: `live-eye-${number}`,
                                        overId: `live-${number}-over-tray`}),
          hits: fresh.balls.map(([ball, bx, by, half]) => [ball, bx - x, by - y, half]),
          attributes: liveFrameAttributes(form, number, form.ballPoints ?? {}, yaw),
          order: carried.balls.map(([ball]) => ball)};
})));
"""
# The data of a group that depends on where its frame's balls lie, which the page works out for a group it makes.
COMPUTED = ("data-hit-balls", "data-hold-center", "data-landing-ball", "data-frame-height", "data-grab-center",
            "data-head-ball", "data-hand-ball", "data-glue-ball", "data-paws", "data-pivots", "data-suckle-ball",
            "data-eye-basis")


def frames_of(html: str) -> dict[str, ET.Element]:
    """The groups of a pose view's frames, by their ids."""
    defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + len("</defs>")])
    return {group.get("id"): group for group in defs}


def live_frame_numbers(test: unittest.TestCase, prepared: str, live: str, form: dict) -> dict[str, str]:
    """The frame number of each group a live pose view leaves to the page, by the group's id, after checking its groups
    against the prepared view's: the groups the page makes are left out and listed in the live `form` with their data
    that does not depend on where the balls lie, a group the page draws gains data-live-frame and loses its shapes,
    but for the first entry frame, which keeps them for the page's first paint, and the other groups are as prepared.
    The live view alone carries the colors of the eyelids."""
    prepared_groups, live_groups = frames_of(prepared), frames_of(live)
    test.assertNotIn("baby-eyes", prepared_groups)
    live_groups.pop("baby-eyes", None)
    made = {name: (str(number), data) for name, number, data in form["groups"]}
    test.assertEqual(list(live_groups), [name for name in prepared_groups if name not in made])
    numbers = {}
    for name, (number, data) in made.items():
        with test.subTest(group=name):
            test.assertEqual(data, {key: value for key, value in prepared_groups[name].attrib.items()
                                    if key != "id" and key not in COMPUTED})
        numbers[name] = number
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


def live_drawings(form: dict, numbers: list[str], yaw: int = 0, tray_ball: int | None = None) -> list[dict]:
    """Each frame of `numbers` drawn in turn by web/babyz/live-models.mjs as the page draws it, turned by `yaw`: its
    markup, hit data and the data the page works out for a group it makes from ball order, and its drawn balls' order
    on the depth order carried from the frame before. With `tray_ball` each markup ends with the group of what the
    frame draws after that ball, as the page's drawing of a high chair frame does."""
    module = json.dumps((ROOT / "web/babyz/live-models.mjs").as_uri())
    done = subprocess.run([NODE, "--input-type=module", "-e", SCRIPT % module],
                          input=json.dumps({"form": form, "numbers": numbers, "yaw": yaw, "trayBall": tray_ball}),
                          cwd=ROOT, capture_output=True, text=True, check=True, timeout=600)
    return json.loads(done.stdout)


def compare_frame(test: unittest.TestCase, drawing: dict, group: ET.Element) -> None:
    """Checks a live drawing against the prepared group of its frame: its drawn balls deepest first with their places,
    the data the page works out for a group it makes, the color of every pixel and each iris with the pixels of its eye
    it shows on."""
    prepared = prepared_frame(group)
    drawn = prepared_frame(ET.fromstring(f"<g data-hit-balls='[]'>{drawing['markup']}</g>"))
    test.assertEqual(drawing["hits"], prepared["hits"])
    test.assertEqual(drawing["attributes"], {key: value for key, value in group.attrib.items() if key in COMPUTED})
    test.assertEqual(drawn["pixels"], prepared["pixels"])
    test.assertEqual(drawn["irises"], prepared["irises"])


def over_part(group: ET.Element) -> dict | None:
    """What a frame's shapes draw after the ball the high chair's tray follows, in the form of prepared_frame: the
    shapes of the group with an id among them (babyz/kitchen.md#the-prepared-kitchen). None for a frame without one."""
    part = next((child for child in group if child.tag == "g" and child.get("id")), None)
    if part is None:
        return None
    shapes = ET.Element("g", {"data-hit-balls": "[]"})
    shapes.extend(part)
    return prepared_frame(shapes)


def without_outline(group: ET.Element) -> ET.Element:
    """A frame's group with its primitives in drawing order but those of the outline
    (babyz/live-drawing.md#the-outline-around-the-baby)."""
    bare = ET.Element("g", group.attrib)
    bare.extend([item for item in primitives(group) if item.get("data-outline") is None])
    return bare


def compare_over(test: unittest.TestCase, drawing: dict, group: ET.Element) -> None:
    """Checks what a live drawing made with a tray ball draws after that ball against the prepared group's: the color
    of every pixel of that part and each iris of it with the pixels of its eye it shows on."""
    test.assertEqual(over_part(ET.fromstring(f"<g>{drawing['markup']}</g>")), over_part(group))


def chair_entry(root: Path) -> dict:
    """The authored baby's entry with a frame of the high chair's own: frame 1, in the pose of the entry's frame, as
    the one frame of the group chair-drop-."""
    write_baby(root, frames=(0, 0))
    entry = entry_animation(PeFile(root / "Resource/BabyzRez.dll"), (root / "Babyz.exe").read_bytes(), 0, 0,
                            pose_variant=0)
    candidate = entry["candidates"][0]
    candidate.update(heldIds=["chair-drop-0"], heldFrames=[(1, candidate["poses"][0])],
                     heldCueMasks=[0], heldScuffles=[False], heldSounds=[()],
                     chairGroups={"chair-drop-": {"states": (6, 42), "pickup": "chair-lift-"}})
    return entry


def carried_orders(form: dict, numbers: list[str], drawn: list[set[int]]) -> list[list[int]]:
    """The drawn balls of each frame of `numbers` deepest first, sorted from the order the frame before left, as
    XBallz::DisplayBallzFrame sorts them on every update of the baby (VA 0x48d10e): the base balls and the added balls
    up to the last of group 0, by a sort that keeps balls of one depth in their order. `drawn` holds each frame's drawn
    balls."""
    count = form["baseBallCount"]
    active = max([count, *(count + index + 1 for index, group in enumerate(form["addedGroups"]) if group == 0)])
    facer = form["actorTilt"]["referenceBall"]
    order, orders = list(range(len(form["balls"]))), []
    for number, balls in zip(numbers, drawn, strict=True):
        records = unpack_frame(form["frames"][number]["frame"], form["recorded"], len(form["balls"]))
        # The unturned baby's after-tilt, from the frame angles of its facer ball, bytes 6, 7 and 8 of the frame words.
        words = None
        if facer >= 0:
            first, second, third = (angle & 255 for angle in records[facer][3:])
            words = (second << 8 | first, third)
        turn = rotation_coefficients(0), rotation_coefficients(after_tilt(0, words))
        # A ball's depth is its Z, scaled and tilted, as a signed short (tools/babyz/pose_preview.py entry_point). A
        # ball without a record is parked at 0x5000.
        depth = [0x5000 if record is None else entry_point(record[:3], form["scales"]["points"], turn)[2]
                 for record in records]
        order[:active] = sorted(order[:active], key=lambda ball: -depth[ball])
        orders.append([ball for ball in order if ball in balls])
    return orders


@unittest.skipUnless(NODE, "Node.js draws the baby's live frames with web/babyz/live-models.mjs")
class AuthoredLiveBabyTests(unittest.TestCase):
    def test_a_chair_frame_projects_the_textured_mouth_at_the_babys_turn(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            # Give the chair a frame of its own with this small form's textured ball 14 as the mouth.
            entry = chair_entry(root)
            options = {"room_pose": True, "interactive": True, "chair": True}
            with (patch("tools.babyz.pose_preview.entry_animation", return_value=entry),
                  patch("tools.babyz.pose_preview.SUCKLE_BALL", 14)):
                prepared = entry_pose_view(root, COLORS, 0, 0, 0, **options)
                turned = entry_pose_view(root, COLORS, 0, 0, 0, entry_rotation=30, **options)
                live = entry_pose_view(root, COLORS, 0, 0, 0, live=True, **options)
        form = live_form(self, prepared, live)
        self.assertEqual(live_frame_numbers(self, prepared, live, form)["chair-drop-0"], "1")
        self.assertNotIn(14, form["recorded"])
        self.assertIn("mouth", form["frames"]["1"])
        drawing = live_drawings(form, ["0", "1"], yaw=30)[1]
        compare_frame(self, drawing, frames_of(turned)["chair-drop-0"])

    def test_a_chair_frame_ends_with_what_it_draws_after_the_ball_the_tray_follows(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            entry = chair_entry(root)
            options = {"room_pose": True, "interactive": True, "chair": True}
            # The chair's frames are drawn live where the form has the mouth's ball, ball 14 of this small form.
            with (patch("tools.babyz.pose_preview.entry_animation", return_value=entry),
                  patch("tools.babyz.pose_preview.SUCKLE_BALL", 14)):
                # The tray follows ball 4 (babyz/kitchen.md#high-chairs), an iris of this small form, which is drawn
                # with its eye: the frame gets no group.
                plain = entry_pose_view(root, COLORS, 0, 0, 0, **options)
                # The head, ball 1, stands in for it. The eyes are drawn after the head.
                with patch("tools.babyz.pose_preview.TRAY_BALL", 1):
                    prepared = entry_pose_view(root, COLORS, 0, 0, 0, **options)
                    turned = entry_pose_view(root, COLORS, 0, 0, 0, entry_rotation=30, **options)
                    live = entry_pose_view(root, COLORS, 0, 0, 0, live=True, **options)
        whole = frames_of(plain)["chair-drop-0"]
        self.assertEqual(whole.get("data-tray-ball"), "4")
        self.assertIsNone(over_part(whole))
        groups = frames_of(prepared)
        frame = groups["chair-drop-0"]
        # Only the chair's frames name the ball, and the page's group of a frame it draws live keeps the name.
        self.assertEqual(frame.get("data-tray-ball"), "1")
        self.assertNotIn("data-tray-ball", groups["entry-reference-0"].attrib)
        self.assertIsNone(over_part(groups["entry-reference-0"]))
        form = live_form(self, prepared, live)
        self.assertEqual(live_frame_numbers(self, prepared, live, form)["chair-drop-0"], "1")
        # The group is the frame's last shape, named after the frame. With it the frame is the picture it was, but for
        # the outline: a frame drawn in one piece ends with the outline of its whole shape, and the original copies a
        # frame parted at the tray's ball in two, each part with an outline (XBallz::HandleOutlineDraw, VA 0x48c1db).
        # The first part's lies just before the group.
        self.assertEqual([child.get("id") for child in frame if child.tag == "g" and child.get("id")],
                         ["chair-drop-0-over-tray"])
        self.assertEqual(frame[-1].get("id"), "chair-drop-0-over-tray")
        picture, part = prepared_frame(frame), over_part(frame)
        self.assertEqual(prepared_frame(without_outline(frame)), prepared_frame(without_outline(whole)))
        self.assertEqual([whole[-1].get("data-outline"), frame[-2].get("data-outline")], ["", ""])
        # The head lies before the group with the balls drawn before it, and the group holds balls drawn after it, with
        # the eyes among them and their irises.
        balls = lambda shapes: {int(shape.get("data-ball")) for shape in shapes if shape.get("data-ball")}
        order = [ball for ball, *_ in picture["hits"]]
        after = set(order[order.index(1) + 1:])
        self.assertIn(1, balls(frame[:-1]))
        self.assertFalse(balls(frame[:-1]) & after)
        self.assertTrue(balls(frame[-1]))
        self.assertLessEqual(balls(frame[-1]), after)
        self.assertTrue(part["irises"])
        self.assertEqual([iris["eye"] for iris in part["irises"]],
                         [iris["eye"] for iris in picture["irises"] if iris["eye"] in after])
        # The group's pixels are pixels of the picture, and not all of them.
        self.assertTrue(0 < len(part["pixels"]) < len(picture["pixels"]))
        self.assertLessEqual(part["pixels"].items(), picture["pixels"].items())
        # The page's drawing of the frame ends with the same part, unturned and at the chair's turn.
        for yaw, view in ((0, prepared), (30, turned)):
            with self.subTest(yaw=yaw):
                drawing = live_drawings(form, ["0", "1"], yaw=yaw, tray_ball=1)[1]
                group = frames_of(view)["chair-drop-0"]
                self.assertIsNotNone(over_part(group))
                compare_frame(self, drawing, group)
                compare_over(self, drawing, group)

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
        form = live_form(self, prepared, live)
        numbers = live_frame_numbers(self, prepared, live, form)
        self.assertEqual(set(numbers.values()), {"0"})
        self.assertLessEqual({"entry-reference-0", "entry-reference-1"}, set(numbers))
        # The page makes the second entry frame's group. The authored skeleton has no landing ball, pickup center,
        # head or hand.
        made = [name for name, *_ in form["groups"]]
        self.assertIn("entry-reference-1", made)
        self.assertNotIn("entry-reference-0", made)
        self.assertEqual(form["ballPoints"], {})
        # The authored BABYMASTER names no after-tilt facer, so each frame takes the unturned baby's after-tilt.
        self.assertEqual(form["actorTilt"], {"base": -7, "referenceBall": -1})
        # The page carries each frame's records packed, and they unpack to the converted ones. The converted form
        # asks for the baby's outline (babyz/live-drawing.md#the-outline-around-the-baby), and the page carries that.
        self.assertIs(converted["outline"], True)
        self.assertIs(form["outline"], True)
        self.assertEqual({key: value for key, value in form.items() if key not in ("origin", "groups", "ballPoints")},
                         json.loads(json.dumps(packed_form(converted))))
        for number, frame in converted["frames"].items():
            self.assertEqual(unpack_frame(form["frames"][number]["frame"], form["recorded"], len(form["balls"])),
                             [record and list(record) for record in frame["frame"]])
        groups, names = frames_of(prepared), sorted(numbers)
        drawings = live_drawings(form, [numbers[name] for name in names])
        for name, drawing in zip(names, drawings, strict=True):
            with self.subTest(group=name):
                compare_frame(self, drawing, groups[name])
        # The frame drawn again on the order it left keeps that order.
        self.assertEqual([drawing["order"] for drawing in drawings],
                         carried_orders(form, [numbers[name] for name in names],
                                        [{hit[0] for hit in drawing["hits"]} for drawing in drawings]))

    def test_a_live_view_names_the_eyelids_colors_and_the_way_the_eyes_of_each_frame_look(self):
        # The authored baby names no key ball. With key ball 0, its head, and an eyelid color the live view carries what
        # the page draws the lids with (web/babyz/live-models.mjs): the upper lid's color, the color of the head's ball
        # and the second ball of [Eyes].
        looks = CU + b"[Key Balls]\n1\n[256 Eyelid Color]\n70\n"
        with TemporaryDirectory() as folder, patch("tests.babyz.test_baby_drawing.CU", looks):
            root = Path(folder)
            write_baby(root, frames=(0, 0))
            options = {"room_pose": True, "interactive": True}
            prepared = entry_pose_view(root, COLORS, 0, 0, 0, **options)
            turned = entry_pose_view(root, COLORS, 0, 0, 0, entry_rotation=30, **options)
            live = entry_pose_view(root, COLORS, 0, 0, 0, live=True, **options)
            # Frames that do not convert stay prepared, and the page draws the lids on them all the same.
            with patch("tools.babyz.baby_model.live_frames", side_effect=AssetError("authored")):
                kept = entry_pose_view(root, COLORS, 0, 0, 0, live=True, **options)
            others = [entry_pose_view(root, COLORS, 0, 0, 0, **{**options, "live": True, **other})
                      for other in ({"entry_rotation": 8}, {"interactive": False})]
        colors = {"id": "baby-eyes", "data-upper": COLORS[70], "data-skin": COLORS[45], "data-left": "3"}
        for view in (live, kept):
            self.assertEqual(frames_of(view)["baby-eyes"].attrib, colors)
            self.assertEqual(view.count(module_script(LIVE_MODULE)), 1)
        self.assertNotIn('id="baby-live"', kept)
        # Without the lids' colors and the module the view with prepared frames is the prepared one.
        lids = ET.tostring(frames_of(kept)["baby-eyes"], encoding="unicode", short_empty_elements=False)
        self.assertEqual(kept.replace(lids, "").replace(module_script(LIVE_MODULE), ""), prepared)
        for view in (prepared, *others):
            self.assertNotIn('id="baby-eyes"', view)
            self.assertNotIn(module_script(LIVE_MODULE), view)
        # Each frame names the up and the across row of its eyes' average basis. The eyes of this baby are not turned in
        # its skeleton: the after-tilt of 7 tips them back, and the baby's turn of 30 takes the across row aside.
        for name in ("entry-reference-0", "entry-reference-1"):
            self.assertEqual(frames_of(kept)[name].get("data-eye-basis"), "0,243,80 256,0,0")
            self.assertEqual(frames_of(turned)[name].get("data-eye-basis"), "0,248,62 190,41,-167")

    def test_the_rooms_read_the_groups_the_page_makes_from_the_live_frames_list(self):
        # A soundPlay command of a group the page makes reaches the page's script sounds, as one of the pose view's.
        live = ('<g id="entry-reference-0" data-sound="118"></g><script type="application/json" id="baby-live">'
                '{"groups":[["crib-sit-1",5692,{"data-sound":"2395,2396"}]]}</script>')
        self.assertEqual(script_sounds(live), [(118,), (2395, 2396)])


class PackedFrameTests(unittest.TestCase):
    def test_a_frame_s_records_pack_into_nine_bytes_a_ball_and_unpack_to_themselves(self):
        records = [[-32768, 32767, 258, -128, 127, -1], None, [1, -2, 3, 0, 64, -64]]
        packed = pack_frame(records, [0, 2])
        # Three little-endian words of position and three signed bytes of angles for each recorded ball, in base64.
        self.assertEqual(packed, "AID/fwIBgH//AQD+/wMAAEDA")
        self.assertEqual(unpack_frame(packed, [0, 2], 3), records)
        form = {"balls": [{}, {}, {}], "frames": {"7": {"frame": records, "diameters": [1, 2, 3]}}}
        self.assertEqual(packed_form(form), {"balls": [{}, {}, {}], "recorded": [0, 2],
                                             "frames": {"7": {"frame": packed, "diameters": [1, 2, 3]}}})
        self.assertEqual(packed_form({"frames": {}}), {"frames": {}})

    def test_a_frame_that_does_not_fit_the_packed_form_is_refused(self):
        # A frame with a record for another ball than the first frame's, a position outside a signed word, an angle
        # outside a signed byte and a value that is no whole number.
        for records in ([[0] * 6, [0] * 6, None], [[32768, 0, 0, 0, 0, 0], None, [0] * 6],
                        [[0, 0, 0, 0, 0, 128], None, [0] * 6], [[0.5, 0, 0, 0, 0, 0], None, [0] * 6]):
            with self.subTest(records=records), self.assertRaises(AssetError):
                pack_frame(records, [0, 2])
        with self.assertRaises(AssetError):
            unpack_frame("AAAA", [0, 2], 3)


if __name__ == "__main__":
    unittest.main()
