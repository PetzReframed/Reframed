"""The sitting action a fresh baby enters with, drawn live by the Nursery page and by the Kitchen's page, whose pose
view the house page shows in every room (web/babyz/live-models.mjs), against the prepared frames it replaces, from a
supplied Babyz installation (babyz/live-drawing.md#on-the-pages).

Every group the page draws live is compared pixel for pixel with its prepared frame, drawn from ball order as the
prepared frames are, and the data the page works out for a group it makes with the prepared group's. Over two laps of
the action, the depth order the page carries from frame to frame is compared with a sort that keeps the balls of one
depth in the order the frame before left them in. The action's frames drawn turned are compared with the frames the
pose view prepares at the same turns. What each high chair frame draws after the ball the chair's tray follows is
compared with the same part of its prepared frame (babyz/kitchen.md#the-prepared-kitchen).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_live_baby`. Nothing is written to the
installation.
"""
import os
from pathlib import Path
import unittest

from server.petz.assets import PeFile
from server.petz.textures import indexed_bitmap
from tests.babyz.test_doll_drawing import NODE
from tests.babyz.test_live_models import (carried_orders, compare_frame, compare_over, frames_of, live_drawings,
                                          live_form, live_frame_numbers, over_part)
from tools.babyz.baby_model import live_frames
from tools.babyz.kitchen_preview import KITCHEN_MODULE
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.babyz.pose_preview import TRAY_BALL, entry_pose_view

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the baby's live frames.")
@unittest.skipUnless(NODE, "Node.js draws the baby's live frames with web/babyz/live-models.mjs")
class InstalledLiveBabyTests(unittest.TestCase):
    def test_every_frame_the_nursery_draws_live_matches_its_prepared_frame(self):
        # The Nursery page's pose view, with the crib's and the reach's groups.
        self.compare_room(NURSERY_MODULE, "NURSERY", {"crib": True, "reach": True})

    def test_every_frame_the_kitchen_and_the_house_draw_live_match_their_prepared_frames(self):
        # The Kitchen's pose view with the high chair's groups and the crib's, the reach's and the changing table's for
        # the house. The house page shows it in every room with the crawl besides, and
        # tests.babyz.test_installed_crawl compares the frames the crawl adds and checks that the high chair's keep the
        # records they have here.
        self.compare_room(KITCHEN_MODULE, "KITCHEN", {"chair": True, "crib": True, "reach": True, "table": True})

    def compare_room(self, module: str, backdrop: str, group_options: dict[str, bool]) -> None:
        """Compares every frame a room's pose view, with the `group_options`, leaves to the page with its prepared
        frame, both in the palette of the room's backdrop."""
        game = Path(GAME_DIR)
        colors = indexed_bitmap(PeFile(game / module).get("BMP", backdrop))[3]
        options = {"room_pose": True, "interactive": True, **group_options}
        prepared = entry_pose_view(game, colors, 0, 0, 0, **options)
        live = entry_pose_view(game, colors, 0, 0, 0, live=True, **options)
        form = live_form(self, prepared, live)
        numbers = live_frame_numbers(self, prepared, live, form)
        # The first entry frame and the chair groups keep their initial attributes in the pose view.
        groups = frames_of(prepared)
        chair = {name for name, group in groups.items() if "data-suckle-ball" in group.attrib}
        self.assertEqual({name for name, *_ in form["groups"]}, set(numbers) - {"entry-reference-0"} - chair)
        self.assertEqual(form["ballPoints"], {"data-landing-ball": 70, "data-grab-center": 81, "data-head-ball": 63,
                                              "data-hand-ball": 91})
        # The first script of the sitting action 2, which the entry, the crib's sitting group and the idle goal's
        # planner show, and the 93 frames of the tickle, actions 682 to 690 (babyz/autonomous-play.md#tickling).
        frames = list(form["frames"])
        expected = [*range(5691, 5710), *range(7242, 7335)]
        if group_options.get("chair"):
            # The drop and lift, spoon, later seated actions, transitions and both bottle actions.
            expected += [*range(2365, 2391), *range(2563, 2719), *range(2760, 2766),
                         *range(2893, 2956), *range(6191, 6204), *range(6235, 6244), *range(6253, 6269)]
            self.assertEqual({name for name, number in numbers.items() if "mouth" in form["frames"][number]}, chair)
        self.assertEqual(sorted(map(int, frames)), sorted(expected))
        self.assertEqual(set(numbers.values()), set(frames))
        for prefix in ("entry-reference-", "crib-sit-"):
            self.assertEqual({name for name in numbers if name.startswith(prefix)},
                             {f"{prefix}{index}" for index in range(19)})
        # A chair frame is outlined in two parts about the ball the tray follows
        # (babyz/live-drawing.md#the-outline-around-the-baby), so it is compared below, drawn with that ball.
        drawings = live_drawings(form, frames + frames)
        for number, drawing in zip(frames, drawings):
            for name in sorted(name for name, shown in numbers.items() if shown == number and name not in chair):
                with self.subTest(group=name):
                    compare_frame(self, drawing, groups[name])
        # On the carried order balls of one depth keep the order the frame before left them in, so that a frame can
        # differ from its prepared picture where such balls overlap, as the game's frames do.
        orders = [drawing["order"] for drawing in drawings]
        self.assertEqual(orders, carried_orders(form, frames + frames,
                                                [{hit[0] for hit in drawing["hits"]} for drawing in drawings]))
        self.assertNotEqual(orders, [[hit[0] for hit in drawing["hits"]] for drawing in drawings])
        if group_options.get("chair"):
            # A high chair frame ends with what it draws after the ball the chair's tray follows, in a group of its own
            # (babyz/kitchen.md#the-prepared-kitchen). Every chair frame of a fresh baby draws that ball, and the
            # page's drawing of the frame ends with the same part.
            self.assertEqual({name for name, group in groups.items() if "data-tray-ball" in group.attrib}, chair)
            seated = sorted(chair)
            parts = live_drawings(form, [numbers[name] for name in seated], tray_ball=TRAY_BALL)
            for name, drawing in zip(seated, parts, strict=True):
                with self.subTest(group=name, part="after the tray's ball"):
                    self.assertEqual(groups[name].get("data-tray-ball"), str(TRAY_BALL))
                    self.assertIsNotNone(over_part(groups[name]))
                    compare_frame(self, drawing, groups[name])
                    compare_over(self, drawing, groups[name])

    def test_the_turned_frames_match_the_frames_prepared_at_the_same_turns(self):
        # The entry's frames at turns InitBabySprite can draw, rand2(-32, 32), each drawn about the first frame's
        # center at that turn as the prepared frames are (babyz/live-drawing.md#the-turn).
        game = Path(GAME_DIR)
        colors = indexed_bitmap(PeFile(game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        options = {"room_pose": True, "interactive": True}
        # Without the reach the prepared groups give the landing ball and the pickup center. The page's form asks for
        # the baby's outline (tools/babyz/pose_preview.py).
        form = {**live_frames(PeFile(game / "Resource/BabyzRez.dll"), (game / "Babyz.exe").read_bytes(), colors),
                "ballPoints": {"data-landing-ball": 70, "data-grab-center": 81}, "outline": True}
        frames = list(form["frames"])
        for yaw in (-32, -9, 16, 32):
            groups = frames_of(entry_pose_view(game, colors, 0, 0, 0, entry_rotation=yaw, **options))
            drawings = live_drawings(form, frames, yaw)
            for index, drawing in enumerate(drawings):
                with self.subTest(yaw=yaw, group=f"entry-reference-{index}"):
                    compare_frame(self, drawing, groups[f"entry-reference-{index}"])


if __name__ == "__main__":
    unittest.main()
