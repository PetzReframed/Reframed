"""The baby's frames, drawn live by the Nursery page and by the Kitchen's page, whose pose view the house page shows in
every room (web/babyz/live-models.mjs), against the prepared frames they replace, from rebuilt files or a Babyz installation
(babyz/live-drawing.md#on-the-pages).

Every group of the two rooms' pose views is compared pixel for pixel with its prepared frame, drawn from ball order as
the prepared frames are, and the data the page works out for it with the prepared group's. Over two laps of the frames
the depth order the page carries from frame to frame is compared with a sort that keeps the balls of one depth in the
order the frame before left them in. The entry's frames drawn turned, drawn with the head turned and drawn with the
tears are compared with the frames the pose view prepares so. What each high chair frame draws after the ball the
chair's tray follows is compared with the same part of its prepared frame (babyz/kitchen.md#the-prepared-kitchen).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_live_baby`. Nothing is written to the
installation.
"""
import os
from pathlib import Path
import unittest
from unittest.mock import patch

from server.petz.assets import PeFile
from server.petz.textures import indexed_bitmap
from tests.babyz.test_baby_drawing import converted_entry
from tests.babyz.test_doll_drawing import NODE
from tests.babyz.test_live_models import (carried_orders, compare_frame, compare_over, frames_of, live_drawings,
                                          live_form, live_frame_numbers, over_part)
from tools.babyz.baby_model import TEAR_LEVEL
from tools.babyz.kitchen_preview import KITCHEN_MODULE
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.babyz.pose_preview import TRAY_BALL, entry_pose_view
from tools.babyz.pose_tears import rotation_coefficients

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
@unittest.skipUnless(NODE, "Node.js draws the baby's live frames with web/babyz/live-models.mjs")
class RebuiltLiveBabyTests(unittest.TestCase):
    def test_every_frame_the_nursery_draws_live_matches_its_prepared_frame(self):
        # The Nursery page's pose view, with the crib's and the reach's groups.
        self.compare_room(NURSERY_MODULE, "NURSERY", {"crib": True, "reach": True}, 1362)

    def test_every_frame_the_kitchen_and_the_house_draw_live_match_their_prepared_frames(self):
        # The Kitchen's pose view with the high chair's groups and the crib's, the reach's and the changing table's for
        # the house. The house page shows it in every room with the crawl besides, and
        # tests.babyz.test_installed_crawl compares the frames the crawl adds.
        self.compare_room(KITCHEN_MODULE, "KITCHEN", {"chair": True, "crib": True, "reach": True, "table": True},
                          2396)

    def compare_room(self, module: str, backdrop: str, group_options: dict[str, bool], count: int) -> None:
        """Compares every frame of a room's pose view with the `group_options`, which shows `count` frames of the
        master file, as the page draws it with its prepared frame, both in the palette of the room's backdrop."""
        game = Path(GAME_DIR)
        colors = indexed_bitmap(PeFile(game / module).get("BMP", backdrop))[3]
        options = {"room_pose": True, "interactive": True, **group_options}
        prepared = entry_pose_view(game, colors, 0, 0, 0, **options)
        live = entry_pose_view(game, colors, 0, 0, 0, live=True, **options)
        form = live_form(self, prepared, live)
        numbers = live_frame_numbers(self, prepared, live, form)
        groups = frames_of(prepared)
        # The frames of the high chair's groups, whose tray follows a ball of theirs.
        chair = {name for name, group in groups.items() if "data-tray-ball" in group.attrib}
        self.assertEqual(bool(chair), "chair" in group_options)
        self.assertEqual(form["ballPoints"], {"data-landing-ball": 70, "data-grab-center": 81, "data-head-ball": 63,
                                              "data-hand-ball": 91,
                                              **({"data-suckle-ball": 123, "data-pivots": [119]} if chair else {})})
        # The first script of the sitting action 2, which the entry, the crib's sitting group and the idle goal's
        # planner show, is frames 5691 to 5709.
        frames = list(form["frames"])
        self.assertEqual(len(frames), count)
        self.assertEqual(set(numbers.values()), set(frames))
        for prefix in ("entry-reference-", "crib-sit-"):
            self.assertEqual({name: number for name, number in numbers.items() if name.startswith(prefix)},
                             {f"{prefix}{index}": str(5691 + index) for index in range(19)})
        # The second crawl after waking on the tummy shares its group with the changing table.
        self.assertEqual({name: number for name, number in numbers.items() if name.startswith("table-483-1-")},
                         {f"table-483-1-{index}": str(140 + index) for index in range(35)})
        # A chair frame is outlined in two parts about the ball the tray follows
        # (babyz/live-drawing.md#the-outline-around-the-baby), so it is compared below, drawn with that ball.
        drawings = live_drawings(form, frames + frames)
        by_number = dict(zip(frames, drawings))
        for name, number in numbers.items():
            if name not in chair:
                with self.subTest(group=name):
                    compare_frame(self, by_number[number], groups[name])
        # On the carried order balls of one depth keep the order the frame before left them in, so that a frame can
        # differ from its prepared picture where such balls overlap, as the game's frames do.
        orders = [drawing["order"] for drawing in drawings]
        self.assertEqual(orders, carried_orders(form, frames + frames,
                                                [{hit[0] for hit in drawing["hits"]} for drawing in drawings]))
        self.assertNotEqual(orders, [[hit[0] for hit in drawing["hits"]] for drawing in drawings])
        if chair:
            # A high chair frame ends with what it draws after the ball the chair's tray follows, in a group of its own
            # (babyz/kitchen.md#the-prepared-kitchen). Every chair frame of a fresh baby draws that ball, and the
            # page's drawing of the frame ends with the same part.
            seated = sorted(chair)
            parts = live_drawings(form, [numbers[name] for name in seated], tray_ball=TRAY_BALL)
            for name, drawing in zip(seated, parts, strict=True):
                with self.subTest(group=name, part="after the tray's ball"):
                    self.assertEqual(groups[name].get("data-tray-ball"), str(TRAY_BALL))
                    self.assertIsNotNone(over_part(groups[name]))
                    compare_frame(self, drawing, groups[name])
                    compare_over(self, drawing, groups[name])


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
@unittest.skipUnless(NODE, "Node.js draws the baby's live frames with web/babyz/live-models.mjs")
class RebuiltLiveEntryTests(unittest.TestCase):
    # Even without the reach animation, pickup needs the head as well as the seat and grab center.
    entry_points = {"data-landing-ball": 70, "data-grab-center": 81, "data-head-ball": 63}

    def test_the_turned_frames_match_the_frames_prepared_at_the_same_turns(self):
        # The entry's frames at turns InitBabySprite can draw, rand2(-32, 32), each drawn about the first frame's
        # center at that turn as the prepared frames are (babyz/live-drawing.md#the-turn).
        game = Path(GAME_DIR)
        colors = indexed_bitmap(PeFile(game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        options = {"room_pose": True, "interactive": True}
        form = {**converted_entry(game, colors)[0], "ballPoints": self.entry_points}
        frames = [str(number) for number in range(5691, 5710)]
        self.assertEqual(list(form["frames"]), frames)
        for yaw in (-32, -9, 16, 32):
            groups = frames_of(entry_pose_view(game, colors, 0, 0, 0, entry_rotation=yaw, **options))
            drawings = live_drawings(form, frames, yaw)
            self.assertEqual(len(drawings), len(frames))
            for index, drawing in enumerate(drawings):
                with self.subTest(yaw=yaw, group=f"entry-reference-{index}"):
                    compare_frame(self, drawing, groups[f"entry-reference-{index}"])

    def test_the_frames_with_a_turned_head_match_the_frames_prepared_at_the_same_turns(self):
        # The head at the limits of its turn and its nod and between them, with a tilt to the side, on an unturned baby
        # and on one turned as far as the hand turns it, drawn with the tears
        # (babyz/live-drawing.md#the-turn-of-the-head).
        game = Path(GAME_DIR)
        colors = indexed_bitmap(PeFile(game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        form = {**converted_entry(game, colors)[0], "ballPoints": self.entry_points}
        head = form["head"]
        self.assertEqual((head["neck"], head["yaw"], head["pitch"]), (81, [-35, 35], [-20, 25]))
        frames = [str(number) for number in range(5691, 5710)]
        for yaw, turn in ((0, (35, 0, 0)), (0, (-35, -20, 0)), (0, (12, 25, 10)), (64, (-35, 0, 0)),
                          (-64, (35, 10, -9)), (20, (-20, 0, 0))):
            # The entry turns the baby up to 32, and the hand up to 64.
            with patch("tools.babyz.pose_preview.entry_trig", rotation_coefficients):
                view = entry_pose_view(game, colors, 0, 0, 0, room_pose=True, interactive=True, entry_rotation=yaw,
                                       head_turn=turn, tear_level=TEAR_LEVEL)
            groups = frames_of(view)
            drawings = live_drawings(form, frames, yaw, layers="tears", head_turn=turn)
            self.assertEqual(len(drawings), len(frames))
            for index, drawing in enumerate(drawings):
                with self.subTest(yaw=yaw, head=turn, group=f"entry-reference-{index}"):
                    compare_frame(self, drawing, groups[f"entry-reference-{index}"])

    def test_the_tears_on_every_entry_frame_match_the_frames_prepared_with_them(self):
        # The frames as the page draws them while the tears are up, unturned and turned, against the frames prepared
        # with the tears at the sizes of their first level (babyz/live-drawing.md#the-tears).
        game = Path(GAME_DIR)
        colors = indexed_bitmap(PeFile(game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        form = {**converted_entry(game, colors)[0], "ballPoints": self.entry_points}
        tears = list(range(132, 138))
        self.assertEqual(form["tears"], tears)
        self.assertEqual([(form["balls"][ball]["diameter"], form["balls"][ball]["fill"], form["attached"][str(ball)][0])
                          for ball in tears], [(1, 108, 35), (1, 108, 35), (0, 108, 35),
                                               (0, 108, 36), (1, 108, 36), (1, 108, 36)])
        frames, shown = list(form["frames"]), set()
        for yaw in (0, -32, 32):
            groups = frames_of(entry_pose_view(game, colors, 0, 0, 0, room_pose=True, interactive=True,
                                               entry_rotation=yaw, tear_level=TEAR_LEVEL))
            drawings = live_drawings(form, frames, yaw, layers="tears")
            self.assertEqual(len(drawings), len(frames))
            for index, drawing in enumerate(drawings):
                with self.subTest(yaw=yaw, group=f"entry-reference-{index}"):
                    compare_frame(self, drawing, groups[f"entry-reference-{index}"])
                shown |= {ball for ball, *_ in drawing["hits"]}
        # The four balls that have a size are drawn.
        self.assertEqual(shown & set(tears), {132, 133, 136, 137})


if __name__ == "__main__":
    unittest.main()
