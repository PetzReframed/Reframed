"""The baby's frames drawn live on the pages (web/babyz/live-models.mjs, babyz/live-drawing.md#on-the-pages). The pose
view of an authored baby carries its converted frames and leaves their groups to the page, but for the first entry
frame's, which keeps its shapes for the page's first paint. The data the page works out for each group it makes and its
drawing of each frame, made by the module through Node, equal the prepared ones, with the tears and without."""
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET

from server.petz.assets import AssetError, PeFile
from tests.babyz.test_baby_drawing import (COLORS, CU, HEAD, MASTER, all_records, converted_entry, frame_words,
                                           prepared_frame, primitives, write_baby)
from tests.babyz.test_doll_drawing import NODE, ROOT
from tools.babyz.baby_model import pack_frame, packed_form, unpack_frame
from tools.babyz.entry_animation import entry_animation
from tools.babyz.kitchen_feeding import scene_attribute
from tools.babyz.nursery_browser import script_sounds
from tools.babyz.page_modules import LIVE_MODULE, module_script
from tools.babyz.pose_preview import entry_point, entry_pose_view
from tools.babyz.pose_tears import after_tilt, rotation_coefficients

# Draws the frames named on standard input in turn as the page draws them, in the clothes the form's baby starts with,
# turned by `yaw`, with the layers named by
# `layers` and with the head turned by `headTurn`: each from ball order, as the prepared frames are, into the markup the
# page gives the frame's group, with its drawn balls moved as the frame's hit data and the data the page works out for a
# group it makes, and each again on the depth order the frame before left, giving the order of its drawn balls. A baby
# turned in any way, and a form without an origin, is drawn about the first frame's center, as the prepared frames are.
# Given `trayBall`, the ball the high chair's tray is drawn after, each markup ends with the group of what the frame
# draws after that ball, as the page's drawing of a chair frame does.
SCRIPT = """
import {drawBabyFrame, liveFrameAttributes, pictureMarkup} from %s;
import {dressedForm} from %s;
let text = "";
for await (const chunk of process.stdin) text += chunk;
const {form: undressed, numbers, yaw, trayBall, layers, headTurn} = JSON.parse(text), form = dressedForm(undressed);
if (yaw || headTurn || !form.origin) {
  const plain = {...form, origin: [0, 0]};
  form.origin = liveFrameAttributes(plain, numbers[0], {}, yaw, layers, headTurn)["data-hold-center"].split(",")
    .map(Number);
}
const [x, y] = form.origin;
let carried = null;
// Two laps need two depth orders, but the independent picture and hit data are identical.
const pictures = Object.create(null), orders = [];
for (const number of numbers) {
  if (!pictures[number]) {
    const fresh = drawBabyFrame(form, number, null, yaw, trayBall, layers, headTurn);
    pictures[number] = {
      markup: pictureMarkup(fresh, {dx: -x, dy: -y, clipId: `live-eye-${number}`,
                                    overId: `live-${number}-over-tray`}),
      hits: fresh.balls.map(([ball, bx, by, half]) => [ball, bx - x, by - y, half]),
      attributes: liveFrameAttributes(form, number, form.ballPoints ?? {}, yaw, layers, headTurn),
    };
  }
  carried = drawBabyFrame(form, number, carried?.depthOrder, yaw, null, layers, headTurn);
  orders.push(carried.balls.map(([ball]) => ball));
}
process.stdout.write(JSON.stringify({pictures, orders}));
"""
# The data of a group that depends on where its frame's balls lie, which the page works out for a group it makes.
COMPUTED = ("data-hit-balls", "data-hold-center", "data-landing-ball", "data-frame-height", "data-grab-center",
            "data-head-ball", "data-hand-ball", "data-glue-ball", "data-paws", "data-pivots", "data-suckle-ball",
            "data-hand-angles", "data-eye-basis")


def frames_of(html: str) -> dict[str, ET.Element]:
    """The groups of a pose view's frames, by their ids."""
    defs = ET.fromstring(html[html.index("<defs>"):html.index("</defs>") + len("</defs>")])
    return {group.get("id"): group for group in defs}


def live_frame_numbers(test: unittest.TestCase, prepared: str, live: str, form: dict) -> dict[str, str]:
    """The frame number of each group a live pose view leaves to the page, by the group's id, after checking its groups
    against the prepared view's: the groups the page makes, every frame's but the first entry frame's, are left out and
    listed in the live `form` with their data that does not depend on where the balls lie. The first entry frame keeps
    its shapes for the page's first paint and gains data-live-frame, and the groups that show no frame are as prepared.
    The live view alone carries the colors of the eyelids."""
    prepared_groups, live_groups = frames_of(prepared), frames_of(live)
    test.assertNotIn("baby-eyes", prepared_groups)
    live_groups.pop("baby-eyes", None)
    made = {name: (str(number), data) for name, number, data in form["groups"]}
    test.assertEqual(list(live_groups), [name for name in prepared_groups if name not in made])
    test.assertEqual({"entry-reference-0", *made},
                     {name for name, group in prepared_groups.items() if "data-hit-balls" in group.attrib})
    numbers = {}
    for name, (number, data) in made.items():
        with test.subTest(group=name):
            test.assertEqual(data, {key: value for key, value in prepared_groups[name].attrib.items()
                                    if key != "id" and key not in COMPUTED})
        numbers[name] = number
    for name, group in live_groups.items():
        attributes = dict(group.attrib)
        number = attributes.pop("data-live-frame", None)
        with test.subTest(group=name):
            test.assertEqual(attributes, prepared_groups[name].attrib)
            test.assertEqual([ET.tostring(child) for child in group],
                             [ET.tostring(child) for child in prepared_groups[name]])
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


def live_drawings(form: dict, numbers: list[str], yaw: int = 0, tray_ball: int | None = None,
                  layers: str = "", head_turn: tuple[int, int, int] | None = None) -> list[dict]:
    """Each frame of `numbers` drawn in turn by web/babyz/live-models.mjs as the page draws it, turned by `yaw`, with
    the layers the baby's place names, `layers`, and with the head turned by `head_turn`, its yaw, its nod and its tilt:
    its markup, hit data and the data the page works out for a group it makes from ball order, and its drawn balls'
    order on the depth order carried from the frame before. With `tray_ball` each markup ends with the group of what the
    frame draws after that ball, as the page's drawing of a high chair frame does."""
    modules = tuple(json.dumps((ROOT / "web/babyz" / name).as_uri()) for name in ("live-models.mjs", "clothing.mjs"))
    done = subprocess.run([NODE, "--input-type=module", "-e", SCRIPT % modules],
                          input=json.dumps({"form": form, "numbers": numbers, "yaw": yaw, "trayBall": tray_ball,
                                            "layers": layers, "headTurn": head_turn}),
                          cwd=ROOT, capture_output=True, text=True, check=True, timeout=600)
    result = json.loads(done.stdout)
    return [{**result["pictures"][str(number)], "order": order}
            for number, order in zip(numbers, result["orders"], strict=True)]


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
    up to the last of group 0 or of the tears, which lie on the head, by a sort that keeps balls of one depth in their
    order. `drawn` holds each frame's drawn balls."""
    count = form["baseBallCount"]
    active = max([count, *(count + index + 1 for index, group in enumerate(form["addedGroups"]) if group == 0),
                  *(ball + 1 for ball in form["tears"])])
    facer = form["actorTilt"]["referenceBall"]
    order, orders = list(range(len(form["balls"]))), []
    for number, balls in zip(numbers, drawn, strict=True):
        records = all_records(form, number)
        # The unturned baby's after-tilt, from the frame words of its facer ball.
        words = frame_words(records[facer]) if facer >= 0 else None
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
    def test_a_hidden_group_one_point_can_dock_at_a_drum_and_land_at_a_book(self):
        # Use the small form's first added ball as universal ball 24. Like the stock
        # baby's ball 122 it is omitted from the picture, but keeps its rotated offset.
        master = MASTER.replace(b"[Omissions]\n", b"[Omissions]\n13\n") + HEAD
        with TemporaryDirectory() as folder, patch("tests.babyz.test_baby_drawing.MASTER", master):
            root = Path(folder)
            write_baby(root)
            module = PeFile(root / "Resource/BabyzRez.dll")

            def landing(*args, **kwargs):
                entry = entry_animation(module, (root / "Babyz.exe").read_bytes(), 0, 0, pose_variant=0)
                entry["candidates"][0].update(crawl=True, scripts={
                    "pivotBalls": [1], "drum": {"align": 1}, "toyLanding": {"cue": 1}})
                return entry

            with (patch("tools.babyz.pose_preview.entry_animation", landing),
                  patch("tools.babyz.pose_preview.TOY_LANDING_BALL", 13),
                  patch("tools.babyz.baby_model.TOY_LANDING_BALL", 13),
                  patch("tools.babyz.pose_preview.PAW_BALLS", (6, 7, 8, 9))):
                prepared = entry_pose_view(root, COLORS, 0, 0, 0, room_pose=True, interactive=True)
                live = entry_pose_view(root, COLORS, 0, 0, 0, room_pose=True, interactive=True, live=True)
        form = live_form(self, prepared, live)
        self.assertEqual(form["ballPoints"]["data-pivots"], [1, 13])
        self.assertEqual(form["attached"]["13"], [1, 0, 30, -60])
        self.assertFalse(form["balls"][13]["shown"])
        for view in (prepared, live):
            scripts = json.loads(frames_of(view)["baby-scripts"].get("data-scripts"))
            self.assertEqual([scripts[key]["ball"] for key in ("drum", "toyLanding")], [13, 13])
        compare_frame(self, live_drawings(form, ["0"])[0], frames_of(prepared)["entry-reference-0"])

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
        # The Kitchen finds the chair's frames in either view and in none without them.
        chair = (471, 284, 666, 421)
        self.assertIn(" data-chair-sit=", scene_attribute(chair, prepared))
        self.assertEqual(scene_attribute(chair, live), scene_attribute(chair, prepared))
        self.assertEqual(scene_attribute(chair, '<g id="crib-sit-0">'), "")
        # The absent bitmap leaves the mouth's fill and its projected position intact.
        mouth = form["balls"][14]
        self.assertEqual((mouth["shown"], mouth["fill"], mouth["texture"]), (True, 150, None))
        self.assertEqual(form["ballPoints"]["data-suckle-ball"], 14)
        drawing = live_drawings(form, ["0", "1"], yaw=30)[1]
        compare_frame(self, drawing, frames_of(turned)["chair-drop-0"])

    def test_the_standalone_live_chair_keeps_the_hands_pivot_and_nonvocal_throw_event(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            entry = chair_entry(root)
            candidate = entry["candidates"][0]
            candidate["chairScripts"] = {"variants": {"446": ["chair-446-"]}, "actions": {}}
            candidate["frameEvents"] = {"452-0": [(4, "action", 109, ("rand2", 0, 1))]}
            options = {"room_pose": True, "interactive": True, "chair": True}
            # Ball 1 of this small form stands for the hand, 14 for the mouth. There are no floor actions.
            with (patch("tools.babyz.pose_preview.entry_animation", return_value=entry) as prepare,
                  patch("tools.babyz.pose_preview.SUCKLE_BALL", 14), patch("tools.babyz.pose_preview.HOLD_BALL", 1)):
                prepared = entry_pose_view(root, COLORS, 0, 0, 0, **options)
                self.assertTrue(prepare.call_args.kwargs["include_tray"])
                live = entry_pose_view(root, COLORS, 0, 0, 0, live=True, **options)
                self.assertTrue(prepare.call_args.kwargs["include_tray"])
        form = live_form(self, prepared, live)
        self.assertEqual(live_frame_numbers(self, prepared, live, form)["chair-drop-0"], "1")
        self.assertEqual(form["ballPoints"]["data-pivots"], [1])
        self.assertRegex(frames_of(prepared)["chair-drop-0"].get("data-pivots"), r"^-?\d+,-?\d+$")
        groups = frames_of(live)
        chair = json.loads(groups["chair-scripts"].get("data-scripts"))
        self.assertEqual((chair["holdBall"], chair["pivotBalls"]), (1, [1]))
        self.assertEqual(groups["events-452-0"][0].attrib,
                         {"data-at": "4", "data-layered-action": "109", "data-count": "0,1"})

    def test_a_chair_frame_ends_with_what_it_draws_after_the_ball_the_tray_follows(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            entry = chair_entry(root)
            options = {"room_pose": True, "interactive": True, "chair": True}
            # Ball 14 of this small form is its mouth's ball, as in the test before.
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
            converted, *_ = converted_entry(root, COLORS)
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
            self.assertEqual(unpack_frame(form["frames"][number]["frame"], form["baseBallCount"]),
                             [list(record) for record in frame["frame"]])
        groups, names = frames_of(prepared), sorted(numbers)
        drawings = live_drawings(form, [numbers[name] for name in names])
        for name, drawing in zip(names, drawings, strict=True):
            with self.subTest(group=name):
                compare_frame(self, drawing, groups[name])
        # The frame drawn again on the order it left keeps that order.
        self.assertEqual([drawing["order"] for drawing in drawings],
                         carried_orders(form, [numbers[name] for name in names],
                                        [{hit[0] for hit in drawing["hits"]} for drawing in drawings]))

    def test_the_tears_join_a_live_frame_as_a_frame_prepared_with_them_draws_them(self):
        # An appearance of 18 added balls, of which the last six are the tears (tools/babyz/pose_tears.py tear_balls):
        # three on each eye of this small form, in groups 4 and 5. Their own sizes, 40, are not the ones they get. A
        # line joins each to the next of its eye, as in the original's appearance.
        rows = [b"1, 0, 0, 0, 201, 244, 0, 0, 0, -1, 30, 8, 1, -1"] * 8
        rows += [b"%d, %d, %d, -14, 108, 244, 0, 0, 0, -1, 40, 8, %d, -1" % (eye, side * at, 6 + 4 * at, group)
                 for eye, side, group in ((2, 1, 4), (3, -1, 5)) for at in range(3)]
        streaks = b"".join(b"%d, %d, -1, -1, -1, -1, 100, 100, 1, 0\n" % (ball, ball + 1) for ball in (25, 26, 28, 29))
        tearful = CU.replace(b"[Linez]\n", b"\n".join(rows) + b"\n[Linez]\n" + streaks)
        with TemporaryDirectory() as folder, patch("tests.babyz.test_baby_drawing.CU", tearful):
            root = Path(folder)
            write_baby(root, frames=(0, 0))
            options = {"room_pose": True, "interactive": True}
            dry = entry_pose_view(root, COLORS, 0, 0, 0, **options)
            wet = {yaw: entry_pose_view(root, COLORS, 0, 0, 0, tear_level=10, entry_rotation=yaw, **options)
                   for yaw in (0, 30)}
            live = entry_pose_view(root, COLORS, 0, 0, 0, live=True, **options)
        form = live_form(self, dry, live)
        tears = list(range(25, 31))
        self.assertEqual(form["tears"], tears)
        # The sizes of the first of the tears' levels, the only one the original sizes their balls at
        # (babyz/live-drawing.md#the-tears): a tenth of 10, 12, 8, 8, 12 and 10, cut to whole pixels.
        self.assertEqual([(form["balls"][ball]["diameter"], form["balls"][ball]["shown"]) for ball in tears],
                         [(size, False) for size in (1, 1, 0, 0, 1, 1)])
        # Without their name no frame has them.
        compare_frame(self, live_drawings(form, ["0"])[0], frames_of(dry)["entry-reference-0"])
        for yaw, view in wet.items():
            with self.subTest(yaw=yaw):
                drawing, again = live_drawings(form, ["0", "0"], yaw, layers="tears")
                group = frames_of(view)["entry-reference-0"]
                compare_frame(self, drawing, group)
                # The four that have a size are drawn, and the frame drawn again on the order it left keeps it.
                drawn = [ball for ball, *_ in drawing["hits"]]
                self.assertEqual(set(tears) & set(drawn), {25, 26, 29, 30})
                self.assertEqual(again["order"], drawn)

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

    def test_a_turned_head_moves_its_balls_about_the_neck_as_a_frame_prepared_so_draws_them(self):
        with TemporaryDirectory() as folder, patch("tests.babyz.test_baby_drawing.MASTER", MASTER + HEAD):
            root = Path(folder)
            write_baby(root, frames=(0, 0))
            options = {"room_pose": True, "interactive": True}
            prepared = entry_pose_view(root, COLORS, 0, 0, 0, **options)
            live = entry_pose_view(root, COLORS, 0, 0, 0, live=True, **options)
            # The head at its limits and between them, with a tilt to the side, on an unturned and on a turned baby.
            turns = [(0, (35, 0, 0)), (0, (-35, -20, 0)), (0, (7, 25, -10)), (30, (-30, 12, 9))]
            views = [entry_pose_view(root, COLORS, 0, 0, 0, live=True, entry_rotation=yaw, head_turn=head, **options)
                     for yaw, head in turns]
        form = live_form(self, prepared, live)
        # The head's base balls and the added balls whose row names the head, 13 and 14 on it and 16 on the hand. Ball
        # 15 is left out of the baby.
        self.assertEqual(form["head"], {"neck": 0, "balls": [*range(1, 10), 13, 14, 16], "yaw": [-35, 35],
                                        "pitch": [-20, 25]})
        still = prepared_frame(frames_of(prepared)["entry-reference-0"])
        for (yaw, head), view in zip(turns, views, strict=True):
            with self.subTest(yaw=yaw, head=head):
                # The view with a turned head is prepared: it holds no live frame.
                self.assertNotIn("data-live-frame", view)
                group = frames_of(view)["entry-reference-0"]
                compare_frame(self, live_drawings(form, ["0"], yaw, head_turn=head)[0], group)
                self.assertNotEqual(prepared_frame(group)["pixels"], still["pixels"])
        # A baby without the neck or without a limit keeps its head as the frames have it.
        for name, text in (("neck", HEAD.replace(b"1\n1\n0\n", b"1\n1\n-1\n")),
                           ("limits", HEAD[:HEAD.index(b"[Head Tilt")])):
            with (self.subTest(without=name), TemporaryDirectory() as folder,
                  patch("tests.babyz.test_baby_drawing.MASTER", MASTER + text)):
                root = Path(folder)
                write_baby(root, frames=(0, 0))
                self.assertIsNone(converted_entry(root, COLORS)[0]["head"])
                self.assertEqual(entry_pose_view(root, COLORS, 0, 0, 0, head_turn=(20, 0, 0), **options),
                                 entry_pose_view(root, COLORS, 0, 0, 0, **options))

    def test_the_rooms_read_the_groups_the_page_makes_from_the_live_frames_list(self):
        # A soundPlay command of a group the page makes reaches the page's script sounds, as one of the pose view's.
        live = ('<g id="entry-reference-0" data-sound="118"></g><script type="application/json" id="baby-live">'
                '{"groups":[["crib-sit-1",5692,{"data-sound":"2395,2396"}]]}</script>')
        self.assertEqual(script_sounds(live), [(118,), (2395, 2396)])


class PackedFrameTests(unittest.TestCase):
    def test_a_frame_s_records_pack_into_nine_bytes_a_ball_and_unpack_to_themselves(self):
        records = [[-32768, 32767, 258, -128, 127, -1], [1, -2, 3, 0, 64, -64]]
        packed = pack_frame(records)
        # Three little-endian words of position and three signed bytes of angles for each base ball, in base64.
        self.assertEqual(packed, "AID/fwIBgH//AQD+/wMAAEDA")
        self.assertEqual(unpack_frame(packed, 2), records)
        form = {"balls": [{}, {}, {}], "frames": {"7": {"frame": records, "diameters": [1, 2, 3]}}}
        self.assertEqual(packed_form(form), {"balls": [{}, {}, {}],
                                             "frames": {"7": {"frame": packed, "diameters": [1, 2, 3]}}})
        self.assertEqual(packed_form({"frames": {}}), {"frames": {}})

    def test_a_frame_that_does_not_fit_the_packed_form_is_refused(self):
        # A ball without all of its record, a position outside a signed word, an angle outside a signed byte and a
        # value that is no whole number.
        for record in ([0] * 5, [32768, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 128], [0.5, 0, 0, 0, 0, 0]):
            with self.subTest(record=record), self.assertRaises(AssetError):
                pack_frame([[0] * 6, record])
        with self.assertRaises(AssetError):
            unpack_frame("AAAA", 2)


if __name__ == "__main__":
    unittest.main()
