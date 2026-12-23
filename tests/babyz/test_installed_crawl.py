"""Compare crawl, tickle, spin, grab and block actions with the stock animation scripts.

Set BABYZ_GAME_DIR to rebuilt files or an installation. The installation also supplies the executable
for the checks in babyz/autonomous-play.md under "The crawl" and "Turning back into the room".

The crawl's groups come from the scripts, every frame the page shows with the crawl is compared pixel for pixel with its
prepared frame and the data the page works out for its group with the prepared group's, at turn 0 and at the turns the
page gives a baby it turns back, the glue ball's points move the baby as the original's alignment does, and into the
room at those turns, the alignment turns no frame of the crawl's path, and the instructions at the addresses the
documentation cites are decoded, so that a different build fails instead of passing silently.

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_crawl`. Nothing is written to the
installation.
"""
import json
import os
from pathlib import Path
import re
import struct
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET

from server.petz.assets import PeFile, lnz_sections
from server.petz.scp import ScpFile, command_table
from server.petz.textures import indexed_bitmap
from tests.babyz.test_baby_drawing import prepared_frame
from tests.babyz.test_doll_drawing import NODE
from tests.babyz.test_live_models import COMPUTED, frames_of, live_drawings, live_form, live_frame_numbers
from tools.babyz.entry_animation import (CLOTHES_GROUPS, CRAWL_REACH_GROUPS, GRAB_GROUPS, HOLD_TRANSITIONS,
                                        IDLE_GROUPS, LOW_REACH_GROUPS, LOW_REACH_TRANSITIONS, block_groups,
                                        candidate_poses, chair_frames, crawl_groups, eat_held_groups, entry_animation,
                                        frame_events, frame_poses, hold_groups, metascripts, pick_groups, spin_groups, standing_groups,
                                        swat_groups, target_crawl_groups, tickle_groups, transition_action, walk_groups)
from tools.babyz.kitchen_preview import KITCHEN_MODULE
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.babyz.pose_preview import entry_pose_view
from tools.babyz.pose_tears import rotation_coefficients
from tools.babyz.program import script_source

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
BABY_VTABLE = 0x6ce744
# The crawl's groups: transition 14 to state 5, the scripts of action 15 and transition 16 back to state 4.
CRAWL_PREFIXES = ("idle-4-5-", "idle-crawl-0-", "idle-crawl-2-", "idle-5-4-")
# The reaction to clothes and the floor snack both need the crawl plus groups from the Kitchen.
HOUSE_ONLY = ("clothes-", "eat-held-")
# The id of an eye's clip, which ends with the eye's number, in its definition and where an iris names it.
CLIP_ID = re.compile(r'(id="|url\(#)[^")]*-(\d+)(?=["\)])')


def shapes_text(group: ET.Element) -> str:
    """The shapes of a frame's group as text, each eye clip named by its eye alone. prepared_frame reads nothing else of
    a group but its hit data, so two groups of one text hold one picture."""
    return CLIP_ID.sub(r"\1eye-\2", "".join(ET.tostring(child, encoding="unicode") for child in group))


def compare_drawing(test: unittest.TestCase, drawing: dict, groups: list[tuple[str, ET.Element]]) -> None:
    """Checks a live drawing against each prepared group of its frame as tests.babyz.test_live_models compare_frame
    does: its drawn balls deepest first with their places, the data the page works out for a group it makes, the color
    of every pixel and each iris with the pixels of its eye it shows on. The drawing is read into pixels once for all
    its groups and each picture of the groups once, and a group whose shapes are the drawing's as text is not read: it
    holds the same pixels and irises."""
    live = ET.fromstring(f"<g data-hit-balls='[]'>{drawing['markup']}</g>")
    live_text, pictures = shapes_text(live), {}

    def picture(text, node):
        if text not in pictures:
            pictures[text] = prepared_frame(node)
        return pictures[text]

    for name, group in groups:
        with test.subTest(group=name):
            test.assertEqual(drawing["hits"], json.loads(group.get("data-hit-balls")))
            test.assertEqual(drawing["attributes"],
                             {key: value for key, value in group.attrib.items() if key in COMPUTED})
            text = shapes_text(group)
            if text != live_text:
                drawn, prepared = picture(live_text, live), picture(text, group)
                test.assertEqual(drawn["pixels"], prepared["pixels"])
                test.assertEqual(drawn["irises"], prepared["irises"])


class CrawlInputs(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(GAME_DIR)
        cls.module = PeFile(cls.game / "Resource/BabyzRez.dll")
        cls.script_bytes = script_source(cls.game)
        cls.commands = command_table(cls.script_bytes)

    @classmethod
    def tearDownClass(cls):
        del cls.module, cls.commands, cls.script_bytes

    def sources(self):
        """The baby's scripts for load type 0, BABY and its child script CU, and BABY."""
        master = ScpFile(self.module.get("SCP", "BABY"), self.commands)
        return [("BABY", master), ("CU", ScpFile(self.module.get("SCP", "CU"), self.commands))], master


@unittest.skipUnless(GAME_DIR and (Path(GAME_DIR) / "Babyz.exe").is_file(),
                     "Set BABYZ_GAME_DIR to compare the baby's crawl with a Babyz installation.")
class InstalledCrawlTests(CrawlInputs):
    @classmethod
    def setUpClass(cls):
        import capstone
        super().setUpClass()
        cls.exe = PeFile(cls.game / "Babyz.exe")
        cls.decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        offset = self.exe.rva_offset(address - IMAGE_BASE, size)
        return self.exe.data[offset:offset + size]

    def at(self, *addresses):
        """The instruction that starts at each address, as (mnemonic, operands)."""
        return [next((i.mnemonic, i.op_str) for i in self.decoder.disasm(self.read(address, 15), address))
                for address in addresses]

    def nursery_view(self, live=False, turn=0):
        """The Nursery page's pose view with the crawl, prepared or, with `live`, drawn live, in the Nursery's palette.
        A prepared view takes `turn` for every frame."""
        colors = indexed_bitmap(PeFile(self.game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        return entry_pose_view(self.game, colors, 0, 0, 0, room_pose=True, interactive=True, crib=True, reach=True,
                               crawl=True, live=live, entry_rotation=turn)

    def prepared_view(self):
        """The prepared Nursery pose view with the crawl at turn 0, built once for the tests that read it."""
        cls = type(self)
        if not hasattr(cls, "prepared"):
            cls.prepared = self.nursery_view()
        return cls.prepared

    def live_view(self):
        """The prepared Nursery pose view with the crawl, the form of its live frames and the frame number of each group
        the page draws live, built once for the tests that need them."""
        cls = type(self)
        if not hasattr(cls, "built"):
            prepared, live = self.prepared_view(), self.nursery_view(live=True)
            form = live_form(self, prepared, live)
            cls.built = prepared, form, live_frame_numbers(self, prepared, live, form)
        return cls.built

    def test_the_nursery_s_pose_view_holds_the_tickle_with_the_actions_it_plays_between(self):
        # The tickle joins where the follow-up's action 46, the poop's action 64 and the giggles are there.
        view = self.prepared_view()
        scripts = json.loads(re.search(r"id=\"baby-scripts\" data-scripts='([^']*)'", view).group(1))
        self.assertEqual(scripts["tickle"], {"groups": {"686": "tickle-686-", "683": "tickle-683-",
                                                         "689": "tickle-689-"}})
        self.assertEqual(scripts["variants"]["46"], ["follow-46-0-", "follow-46-1-"])
        self.assertEqual(scripts["frames"]["64"], "poop-64-")
        for action in (21, 22, 24, 26):
            self.assertIn(f'id="layered-{action}"', view)
        for prefix, count in (("tickle-686-", 18), ("tickle-683-", 11), ("tickle-689-", 11), ("tickle-3-69-", 9),
                              ("tickle-70-3-", 11)):
            self.assertIn(f'id="{prefix}{count - 1}"', view)
            self.assertNotIn(f'id="{prefix}{count}"', view)

    def test_walk_pickup_and_held_toy_ball_and_routine_tables(self):
        self.assertEqual(struct.unpack("<i", self.read(0x794694 + 15 * 4, 4))[0], 10)
        self.assertEqual([struct.unpack("<i", self.read(0x794694 + ball * 4, 4))[0] for ball in (20, 22, 23, 7)],
                         [119, 120, 121, 91])
        # BabySprite's slot 0x7c8 is DropSprite1 and its slot 0x17c UpdateShiftSprite, which places the held sprite in
        # every update.
        self.assertEqual([struct.unpack("<I", self.read(BABY_VTABLE + slot, 4))[0] for slot in (0x7c8, 0x17c)],
                         [0x52bda3, 0x4d64f7])

    def test_the_walk_draws_to_lower_energy_and_fullness(self):
        # State 33 calls PetGetsTiredAndHungry(1, 1). A 50 percent draw skips both decrements.
        self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + 0x8f0, 4))[0], 0x58bbc3)
        self.assertEqual(self.at(0x5634dc, 0x5634de, 0x5634e8, 0x58bbcc, 0x58bbd6, 0x58bbe5),
                         [("push", "1"), ("push", "1"), ("call", "dword ptr [edx + 0x8f0]"),
                          ("push", "0x32"), ("call", "dword ptr [edx + 0x394]"), ("jmp", "0x58bd1c")])
        # Energy and fullness have separate draws, both 10 percent when the second argument is 1.
        self.assertEqual(self.at(0x58bbea, 0x58bbf4, 0x58bc01, 0x58bc13, 0x58bc2e),
                         [("push", "0xa"), ("call", "dword ptr [edx + 0x394]"), ("je", "0x58bc31"),
                          ("xor", "eax, eax"), ("call", "dword ptr [edx + 0x18]")])
        self.assertEqual(self.at(0x58bc31, 0x58bc34, 0x58bc3b, 0x58bc3e, 0x58bc4a, 0x58bc57, 0x58bc6d, 0x58bc8b),
                         [("mov", "eax, dword ptr [ebp + 0xc]"), ("sub", "eax, 1"), ("and", "eax, 5"),
                          ("add", "eax, 0xa"), ("call", "dword ptr [edx + 0x394]"), ("je", "0x58bd1c"),
                          ("mov", "eax, 1"), ("call", "dword ptr [edx + 0x18]")])
        # XBrain::Decrement subtracts the argument, then SetVal clamps to 0 through 100.
        self.assertEqual(struct.unpack("<3I", self.read(0x6c8784 + 0x10, 12)), (0x492f81, 0x4930f9, 0x49311b))
        self.assertEqual(self.at(0x493128, 0x493134, 0x492f8a, 0x492f97),
                         [("sub", "ecx, dword ptr [ebp + 8]"), ("call", "dword ptr [eax + 0x10]"),
                          ("cmp", "dword ptr [ebp + 8], 0"), ("cmp", "dword ptr [ebp + 8], 0x64")])

    def test_walking_can_lower_fatness_to_its_initial_value(self):
        # After the fullness draw, PetGetsTiredAndHungry tests 50 percent, then compares brain 2 to
        # the value that CreateBaby takes from the adoption code (test_installed_adoption.py).
        self.assertEqual(self.at(0x58bc8e, 0x58bc98, 0x58bca5, 0x58bcb3, 0x58bcdd, 0x58bce3, 0x58bce9, 0x58bd19),
                         [("push", "0x32"), ("call", "dword ptr [edx + 0x394]"), ("je", "0x58bd1c"),
                          ("mov", "edx, 2"), ("call", "dword ptr [edx + 0xc]"),
                          ("cmp", "eax, dword ptr [ecx + 0x95484]"), ("jle", "0x58bd1c"),
                          ("call", "dword ptr [eax + 0x18]")])
        # PetzInfo::StreamOut writes the initial value after a four-byte load count and a one-byte illness flag.
        self.assertEqual(self.at(0x6014c6, 0x6014cb, 0x6014da, 0x6014df, 0x6014ef, 0x6014f4, 0x6014fe),
                         [("push", "4"), ("add", "eax, 0x9547c"), ("push", "1"), ("add", "ecx, 0x95480"),
                          ("push", "4"), ("add", "edx, 0x95484"), ("call", "dword ptr [0x6c8308]")])

    def test_the_nursery_holds_the_spins_and_marks_the_frames_the_queue_reads_for_the_alignment(self):
        groups = frames_of(self.prepared_view())
        scripts = json.loads(groups["baby-scripts"].get("data-scripts"))
        # The play with a held toy: the drop's actions and groups, plan 27's metascripts and the actions they play, and
        # the throw's action and metascript. States 7 and 9 keep the lift of the corresponding free-hand pose.
        self.assertEqual(scripts["hold"], {"drop": {"actions": [69, 37, 263, 588, 589],
                                                    "groups": {"69": "drop-69-", "37": "drop-37-", "263": "drop-263-",
                                                               "588": "drop-588-", "589": "drop-589-"}}})
        self.assertLessEqual({"53", "289", "52", "288", "670", "65", "114", "66"}, set(scripts["actions"]))
        self.assertEqual([scripts["frames"][action] for action in ("36", "56", "58", "262", "591", "602", "392")],
                         ["hold-36-", "hold-56-", "hold-58-", "hold-262-", "hold-591-", "hold-602-", "hold-392-"])
        self.assertEqual([groups[f"hold-7-9-{i}"].get("data-pickup-sequence") for i in range(18)],
                         ["crib-lift-sit-"] * 8 + ["idle-lift-2-"] * 10)
        self.assertEqual([groups[prefix + "0"].get("data-pickup-sequence")
                          for prefix in ("hold-36-", "hold-602-", "drop-69-", "drop-588-")],
                         ["idle-lift-2-"] * 3 + ["crib-lift-sit-"])
        self.assertEqual([groups[name].get("data-cue-mask")
                          for name in ("hold-602-10", "hold-392-10", "drop-69-12", "drop-69-32")],
                         ["8", "8", "64", "8"])
        self.assertEqual([node.attrib for node in groups["events-hold-59-7-"]],
                         [{"data-at": "4", "data-aim": "3,25"}, {"data-at": "4", "data-aim": "4,-7"}])
        self.assertEqual([node.attrib for node in groups["events-392-0"]],
                         [{"data-at": "9", "data-layered-action": "109", "data-count": "1"}])
        self.assertIsNotNone(groups["layered-109"].get("data-voice"))
        # The balls whose points the frames carry: the walk's belly, the spins' pivots and the pick-up's two balls.
        self.assertEqual(scripts["pivotBalls"], [4, 71, 72, 119, 120])
        self.assertEqual(scripts["pickUp"], {"groups": {"247": "pick-247-", "250": "pick-250-", "253": "pick-253-",
                                                        "256": "pick-256-", "259": "pick-259-"},
                                             "holdBall": 119, "measureBall": 120})
        self.assertEqual(scripts["swat"]["group"], "swat-422-")
        # GetNearestActionForCorePose lifts a baby in the pick-up's states 17 to 21, the reach's 28 and the swat's 40
        # with the case of state 4, action 18 (byte table at VA 0x59450a by state less 2), the crib's lift.
        self.assertEqual([self.read(0x59450a + state - 2, 1) for state in (4, 17, 18, 19, 20, 21, 28, 40)], [b"\x01"] * 8)
        self.assertEqual({groups[prefix + "0"].get("data-pickup-sequence")
                          for prefix in ("pick-247-", "pick-17-4-", "pick-19-4-", "swat-4-40-", "swat-422-",
                                         "swat-40-4-", "reach-366-", "reach-368-", "reach-28-4-")}, {"crib-lift-sit-"})
        self.assertEqual([groups[name].get("data-cue-mask") for name in ("pick-247-22", "pick-247-23", "pick-247-31",
                                                                         "swat-422-7")], ["4", "1", "8", "64"])
        self.assertEqual(scripts["walk"], {"groups": [{"group": "walk-432-0-", "aim": [2, 13]},
                                                      {"group": "walk-432-1-", "aim": [2, 13]}], "aimBall": 4})
        self.assertEqual(scripts["variants"]["71"], ["crawl-71-0-", "crawl-71-1-"])
        self.assertEqual(scripts["variants"]["72"], ["crawl-72-"])
        self.assertEqual({name for name, group in groups.items()
                          if name.startswith("crawl-71-") and group.get("data-scuffle") == "true"},
                         {"crawl-71-0-8", "crawl-71-1-11"})
        self.assertEqual({action: spin["group"] for action, spin in scripts["spins"].items()},
                         {"363": "spin-363-", "364": "spin-364-"})
        # GetNearestActionForCorePose lifts a baby in script state 23 or 26 with action 290, the crib's lift from state
        # 23 (VA 0x594381).
        self.assertEqual({groups[prefix + "0"].get("data-pickup-sequence")
                          for prefix in ("walk-23-26-", "walk-26-23-", "walk-23-4-", "walk-432-0-", "walk-432-1-")},
                         {"crib-lift-back-"})
        self.assertEqual([groups[f"walk-23-4-{i}"].get("data-pickup-sequence") for i in range(20)],
                         ["crib-lift-back-"] * 9 + ["crib-lift-sit-"] * 11)
        # The first frame of each action the queue plays carries the mark, and no later one: of the frames of the
        # landing's goal, the first of transition 286 and the first of action 2, behind the transition's five.
        for prefix in ("spin-363-", "spin-364-", *CRAWL_PREFIXES, "reach-", "walk-432-0-", "walk-3-23-"):
            with self.subTest(prefix=prefix):
                self.assertEqual(groups[prefix + "0"].get("data-align"), "")
                self.assertIsNone(groups[prefix + "1"].get("data-align"))
        self.assertEqual([index for index in range(24) if groups[f"planner-{index}"].get("data-align") == ""], [0, 5])
        # The headings the alignment compares, at the ends of the crawl's groups, and both pivot balls' points in
        # every frame of a spin.
        ends = [[groups[name].get("data-heading") for name in (prefix + "0", last)]
                for prefix, last in zip(CRAWL_PREFIXES, ("idle-4-5-6", "idle-crawl-0-12", "idle-crawl-2-12",
                                                         "idle-5-4-8"))]
        self.assertEqual(ends, [["62", "59"], ["59", "59"], ["59", "59"], ["59", "62"]])
        self.assertIsNone(groups["idle-crawl-0-5"].get("data-heading"))
        for name in (*(f"spin-363-{index}" for index in range(21)), *(f"walk-432-1-{index}" for index in range(15))):
            self.assertRegex(groups[name].get("data-pivots"), r"^-?\d+,-?\d+( -?\d+,-?\d+){4}$")

    def test_every_frame_the_nursery_draws_live_with_the_crawl_matches_its_prepared_frame(self):
        if not NODE:
            self.skipTest("Node.js draws the baby's live frames with web/babyz/live-models.mjs")
        prepared, form, numbers = self.live_view()
        # The page works out the glue ball, the paws, the spins' pivot balls, the belly the walk aims from and the two
        # balls of the pick-up. It carries each frame's records packed, 9 bytes for each of the 120 base balls.
        self.assertEqual((len(numbers), len(form["frames"])), (2874, 2750))
        # A fresh baby can learn the grab during the visit. Its five groups are all on the page.
        sources, master = self.sources()
        grasps = {f"{prefix}{i}": str(frame[0])
                  for prefix, _, _, poses in chair_frames(sources, master, GRAB_GROUPS, cues=(2,))
                  for i, frame in enumerate(poses)}
        self.assertEqual({name: number for name, number in numbers.items() if name.startswith("grab-")}, grasps)
        self.assertEqual({len(frame["frame"]) for frame in form["frames"].values()}, {12 * 120})
        self.assertEqual(form["ballPoints"], {"data-landing-ball": 70, "data-grab-center": 81, "data-head-ball": 63,
                                              "data-hand-ball": 91, "data-glue-ball": 10,
                                              "data-paws": [90, 91, 59, 60], "data-pivots": [4, 71, 72, 119, 120]})
        self.assertEqual(set(form["frames"]), set(numbers.values()))
        groups = frames_of(prepared)
        drawn = list(form["frames"])
        # One pass over the frames: each drawing is compared with every group that shows its frame.
        for number, drawing in zip(drawn, live_drawings(form, drawn)):
            compare_drawing(self, drawing, [(name, groups[name]) for name in sorted(numbers) if numbers[name] == number])

    def test_the_turned_baby_s_frames_match_those_prepared_at_its_turns(self):
        # The page turns a baby to 128 at the room's bottom edge and to 64 or -64 at its sides. The preparer takes the
        # entry's turns only, rand2(-32, 32), and the test lifts that bound to prepare every frame at those turns. Each
        # live frame is drawn about the first entry frame's center at the turn, as the prepared frames are, and compared
        # with one group that shows it (babyz/live-drawing.md#the-turn).
        if not NODE:
            self.skipTest("Node.js draws the baby's live frames with web/babyz/live-models.mjs")
        _, form, numbers = self.live_view()
        shown = {}
        for name, number in numbers.items():
            shown.setdefault(number, name)
        drawn = list(form["frames"])
        for turn in (128, 64, -64):
            with patch("tools.babyz.pose_preview.entry_trig", rotation_coefficients):
                groups = frames_of(self.nursery_view(turn=turn))
            for number, drawing in zip(drawn, live_drawings(form, drawn, turn)):
                compare_drawing(self, drawing, [(f"{shown[number]} at turn {turn}", groups[shown[number]])])

    def test_the_house_s_pose_view_holds_the_nursery_s_frames_and_the_kitchen_s(self):
        # The house page shows the Kitchen's pose view in every room: in the Kitchen's palette, with the high chair,
        # the crib, the reach, the changing table and the crawl (tools/babyz/kitchen_browser.py). Its live form is the
        # Nursery's with the crawl, which the tests above compare with the prepared frames, and the Kitchen's without
        # it, which tests.babyz.test_installed_live_baby compares, put together: one model in one palette, and each
        # frame with the record and each group with the frame and data that the room's view gives it. It alone holds the
        # reaction to clothes (walk and changing table) and eating a snack in hand on the floor (pick-up and
        # the hand-fed bite layer). Compare both with their own prepared frames.
        _, nursery, _ = self.live_view()
        colors = indexed_bitmap(PeFile(self.game / KITCHEN_MODULE).get("BMP", "KITCHEN"))[3]
        options = {"room_pose": True, "interactive": True, "live": True, "chair": True, "crib": True, "reach": True,
                   "table": True}

        def form(view):
            return json.loads(re.search(r'<script type="application/json" id="baby-live">(.*?)</script>', view,
                                        re.S)[1])

        house = form(entry_pose_view(self.game, colors, 0, 0, 0, crawl=True, **options))
        kitchen = form(entry_pose_view(self.game, colors, 0, 0, 0, **options))
        # Each view carries the layers of its own layered groups (babyz/live-drawing.md#the-layers), the mouth's point
        # where it holds the high chair and, where it holds the changing table, every garment in the place of the one
        # the baby wears (babyz/clothing.md#in-the-browser).
        shared = ("frames", "groups", "layers", "layerScripts", "ballPoints", "clothing")
        rest = lambda data: {key: value for key, value in data.items() if key not in shared}
        self.assertEqual(rest(house), rest(nursery))
        for key in ("layers", "layerScripts"):
            self.assertEqual(house[key], {**nursery[key], **kitchen[key]}, key)
        # Without floor movement the Kitchen keeps just ball 119. The house needs all the crawl pivots.
        self.assertEqual(kitchen["ballPoints"]["data-pivots"], [119])
        self.assertEqual(house["ballPoints"], {**kitchen["ballPoints"], **nursery["ballPoints"]})
        extra = {name: (str(number), data) for name, number, data in house["groups"] if name.startswith(HOUSE_ONLY)}
        self.assertEqual([sum(name.startswith(prefix) for name in extra) for prefix in HOUSE_ONLY], [105, 47])
        extra_frames = {number: house["frames"][number] for number, _ in extra.values()}
        self.assertEqual(house["frames"], {**nursery["frames"], **kitchen["frames"], **extra_frames})
        self.assertEqual(house["clothing"], kitchen["clothing"])
        self.assertEqual([(view["clothing"]["worn"], len(view["clothing"]["garments"])) for view in (house, nursery)],
                         [(["White Diaper"], 123), (["White Diaper"], 1)])
        self.assertEqual(set(house["layerScripts"]) - set(nursery["layerScripts"]),
                         {"bite", "chew", "swallow", "hand-bite"})
        self.assertEqual({key: value for key, value in house["ballPoints"].items() if key not in nursery["ballPoints"]},
                         {"data-suckle-ball": 123})
        # Only a view with the crawl marks the headings and the paws in the air, so the groups that the Kitchen alone
        # has are compared without these.
        by_crawl = ("data-heading", "data-air")
        groups, known, others = ({name: (number, data) for name, number, data in view["groups"]}
                                 for view in (house, nursery, kitchen))
        self.assertEqual({name: groups[name] for name in known}, known)
        added = {name: (number, {key: value for key, value in data.items() if key not in by_crawl})
                 for name, (number, data) in groups.items() if name not in known and name not in extra}
        self.assertEqual(added, {name: group for name, group in others.items() if name not in known})
        self.assertEqual((len(groups) + 1, len(house["frames"])), (4162, 3844))
        self.compare_house_only(house, colors, {**options, "live": False}, extra)

    def compare_house_only(self, house, colors, options, extra):
        """Draw just the groups that neither room holds alone, plus the entry frames."""
        def house_only(*args, **kwargs):
            entry = entry_animation(*args, **kwargs)
            candidate = entry["candidates"][0]
            kept = [index for index, name in enumerate(candidate["heldIds"]) if name.startswith(HOUSE_ONLY)]
            for key in ("heldIds", "heldFrames", "heldCueMasks", "heldScuffles", "heldSounds"):
                candidate[key] = [candidate[key][index] for index in kept]
            return entry

        with patch("tools.babyz.pose_preview.entry_animation", house_only):
            prepared = frames_of(entry_pose_view(self.game, colors, 0, 0, 0, crawl=True, **options))
        self.assertEqual(set(extra), {name for name in prepared if name.startswith(HOUSE_ONLY)})
        for name, (_, data) in extra.items():
            self.assertEqual(data, {key: value for key, value in prepared[name].attrib.items()
                                    if key != "id" and key not in COMPUTED}, name)
        if not NODE:
            self.skipTest("Node.js draws the baby's live frames with web/babyz/live-models.mjs")
        numbers = sorted({number for number, _ in extra.values()})
        for number, drawing in zip(numbers, live_drawings(house, numbers), strict=True):
            compare_drawing(self, drawing, [(name, prepared[name]) for name, (shown, _) in extra.items()
                                            if shown == number])

    def test_a_lap_of_the_crawl_moves_the_baby_into_the_room_at_the_turns_the_page_gives_it(self):
        # MoveFrameRectBall moves the model origin by the glue ball of a lap's last frame less that of the next lap's
        # first (VA 0x485294). PtToPtAngle gives 128 for a point straight above the draw point, -64 for one to its right
        # and 64 for one to its left (VA 0x649222), and at each of those turns a lap moves the baby that way: 8 pixels
        # down at turn 0 and up at 128, and 27 pixels sideways.
        if not NODE:
            self.skipTest("Node.js draws the baby's live frames with web/babyz/live-models.mjs")
        _, form, _ = self.live_view()
        for turn, shift in ((0, [0, 8]), (128, [0, -8]), (-64, [27, 0]), (64, [-27, 0])):
            last, first = (drawing["attributes"]["data-glue-ball"]
                           for drawing in live_drawings(form, ["682", "683"], turn))
            with self.subTest(turn=turn):
                self.assertEqual([int(a) - int(b) for a, b in zip(last.split(","), first.split(","))], shift)

    def test_the_glue_ball_moves_the_baby_8_pixels_a_lap_and_14_as_it_sits_back(self):
        groups = frames_of(self.prepared_view())

        def glue(name):
            return [int(value) for value in groups[name].get("data-glue-ball").split(",")]

        # MoveFrameRectBall puts the new frame's chest where the frame before had it, so the origin moves by the
        # difference of the two points (VA 0x485294).
        for before, after, shift in (("idle-4-5-6", "idle-crawl-0-0", [0, 0]),
                                     ("idle-crawl-0-12", "idle-crawl-2-0", [0, 8]),
                                     ("idle-crawl-2-12", "idle-crawl-0-0", [0, 8]),
                                     ("idle-crawl-0-12", "idle-5-4-0", [0, 0]), ("idle-5-4-8", "idle-4-0", [0, 14])):
            with self.subTest(before=before, after=after):
                self.assertEqual([a - b for a, b in zip(glue(before), glue(after))], shift)
        crawling = {name: group for name, group in groups.items() if name.startswith(CRAWL_PREFIXES)}
        self.assertEqual(len(crawling), 42)
        # The crawl's frames hold every paw on the ground.
        self.assertFalse([name for name, group in crawling.items() if group.get("data-air")])
        # GetNearestActionForCorePose lifts a crawling baby as one sitting in state 4, with action 18, which the
        # Nursery's page holds as the crib's lift (VA 0x594337).
        self.assertEqual({group.get("data-pickup-sequence") for group in crawling.values()}, {"crib-lift-sit-"})

    def test_the_addresses_the_turn_back_cites(self):
        # BabySprite::IfOffscreenThenAnimateOnscreen is slot 0x668 of the baby's table, which the updates of states 31
        # and 28 call before they pop.
        self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + 0x668, 4))[0], 0x53dbd9)
        self.assertEqual(self.at(0x539871, 0x539883, 0x53d3ab, 0x53d3bd),
                         [("call", "dword ptr [edx + 0x668]"), ("call", "dword ptr [edx + 0x578]")] * 2)
        # The draw rectangle, byte 0x7568, the draw point, field 0x46b0 on each side, PtToPtAngle and its 0x7fff.
        self.assertEqual(self.at(0x53dbf5, 0x53dcca, 0x53dcdb, 0x53dcfe, 0x53dd3b, 0x53dd65, 0x53ddf5, 0x53ddfe),
                         [("call", "dword ptr [eax + 0x430]"), ("mov", "cl, byte ptr [eax + 0x7568]"),
                          ("mov", "byte ptr [edx + 0x7568], 1"), ("call", "dword ptr [eax + 0x420]"),
                          ("add", "edx, dword ptr [eax + 0x46b0]"), ("sub", "edx, dword ptr [ecx + 0x46b0]"),
                          ("call", "dword ptr [eax + 0x3a8]"), ("cmp", "dword ptr [ebp - 0x30], 0x7fff")])
        # ResetStack(2, 5), SupressNextAutoTransition and AreWeAsleep.
        self.assertEqual(self.at(0x53de47, 0x53de49, 0x53de53, 0x53de61, 0x53de6f),
                         [("push", "5"), ("push", "2"), ("call", "dword ptr [eax + 0x98]"),
                          ("call", "dword ptr [edx + 0xd4]"), ("call", "dword ptr [edx + 0x418]")])
        # State 31's entry and the reach state's clear byte 0x7568, and the held state sets it at its first completed
        # action.
        self.assertEqual(self.at(0x53970a, 0x55e15d, 0x53b58b),
                         [("mov", "byte ptr [edx + 0x7568], 0"), ("mov", "byte ptr [eax + 0x7568], 0"),
                          ("mov", "byte ptr [ecx + 0x7568], 1")])
        # The entries of the held state and of BabyStatePerformLocomote clear it too.
        self.assertEqual(self.at(0x539ed7, 0x56174f),
                         [("mov", "byte ptr [eax + 0x7568], 0"), ("mov", "byte ptr [ecx + 0x7568], 0")])
        # The rotation fudger at offset 0x1d0: state 31's exit, the held state's exit and the dropped state's entry set
        # its drift to 0 (Fudger::SetDriftTarget, VA 0x4ae644). The held state aims it at field 0x7620, and the dropped
        # state at field 0x7614, rand2(-10, 10) from its entry, at an aim rate of 400 (Fudger::SetAimTarget and
        # Fudger::SetAimRate, VA 0x4ae505 and 0x4ae5f2, rand2 at VA 0x4f9165).
        drift = ("call", "0x4ae644")
        self.assertEqual(self.at(0x53984b, 0x539858, 0x53985f),
                         [("push", "0"), ("lea", "ecx, [edx + ecx + 0x1d0]"), drift])
        self.assertEqual(self.at(0x53a67d, 0x53a68a, 0x53a691),
                         [("push", "0"), ("lea", "ecx, [ecx + eax + 0x1d0]"), drift])
        self.assertEqual(self.at(0x53be17, 0x53be1e), [("lea", "ecx, [edx + ecx + 0x1d0]"), drift])
        self.assertEqual(self.at(0x53b408, 0x53b41a, 0x53b421),
                         [("mov", "ecx, dword ptr [eax + 0x7620]"), ("lea", "ecx, [eax + edx + 0x1d0]"),
                          ("call", "0x4ae505")])
        self.assertEqual(self.at(0x53be50, 0x53be52, 0x53be54, 0x53be5f),
                         [("push", "0xa"), ("push", "-0xa"), ("call", "0x4f9165"),
                          ("mov", "dword ptr [edx + 0x7614], eax")])
        self.assertEqual(self.at(0x53ca1f, 0x53ca31, 0x53ca38, 0x53ca3d, 0x53ca4d, 0x53ca54),
                         [("mov", "eax, dword ptr [edx + 0x7614]"), ("lea", "ecx, [edx + ecx + 0x1d0]"),
                          ("call", "0x4ae505"), ("push", "0x190"), ("lea", "ecx, [ecx + eax + 0x1d0]"),
                          ("call", "0x4ae5f2")])
        # Step 0 of the babble, the cry, LookAroundAtToys and the poop tests the turn against 60.
        self.assertEqual(self.at(0x568ab9, 0x568ad8, 0x569f7e, 0x569f9d, 0x56f074, 0x56f093, 0x572915, 0x57293a),
                         [("call", "dword ptr [edx + 0x47c]"), ("cmp", "dword ptr [ebp - 0x6c], 0x3c"),
                          ("call", "dword ptr [eax + 0x47c]"), ("cmp", "dword ptr [ebp - 0x48], 0x3c"),
                          ("call", "dword ptr [eax + 0x47c]"), ("cmp", "dword ptr [ebp - 0x20], 0x3c"),
                          ("call", "dword ptr [eax + 0x47c]"), ("cmp", "dword ptr [ebp - 0x188], 0x3c")])

    def test_room_presses_and_drop_searches_read_the_same_sorted_sprites_in_opposite_directions(self):
        # FixZOrder writes the sorted sprites to Host+0x110, with the count at +0x114.
        self.assertEqual(self.at(0x5e63be, 0x5e63cd, 0x5e63d0),
                         [("mov", "eax, dword ptr [edx + 0x110]"), ("mov", "edx, dword ptr [esi + edx*4]"),
                          ("mov", "dword ptr [eax + ecx*4], edx")])
        # RunClicks starts at count - 1. The frontmost hit can claim the hand first.
        self.assertEqual(self.at(0x5e38c4, 0x5e38d0, 0x5e38db, 0x5e38ea, 0x5e3919),
                         [("mov", "ecx, dword ptr [eax + 0x114]"), ("sub", "edx, 1"), ("sub", "eax, 1"),
                          ("mov", "edx, dword ptr [ecx + 0x110]"), ("call", "dword ptr [eax]")])
        # The unflagged GetHostList starts at zero for both GetAllToys and the character list.
        self.assertEqual(self.at(0x5d727b, 0x53f389, 0x5e41ef, 0x5e41fb, 0x5e4207, 0x5e4228),
                         [("call", "0x5401e0"), ("call", "0x5401e0"), ("mov", "dword ptr [ebp - 8], 0"),
                          ("add", "edx, 1"), ("mov", "ecx, dword ptr [eax + 0x114]"),
                          ("mov", "ecx, dword ptr [eax + 0x110]")])

    def test_auto_drop_clears_the_chest_large_toys_and_other_babies(self):
        # Screen size 100, append the chest and look for other characters in the room.
        self.assertEqual(self.at(0x53f15b, 0x53f1a7, 0x53f20b, 0x53f210, 0x53f35f, 0x53f53f),
                         [("call", "dword ptr [edx + 0x488]"), ("mov", "dword ptr [ebp - 0x12c], 0x64"),
                          ("call", "0x5ec20e"), ("mov", "edx, dword ptr [0x7c905c]"),
                          ("mov", "edx, dword ptr [0x7c7420]"), ("call", "dword ptr [edx + 0x684]")])
        # Strict horizontal overlap and bottom strictly inside the obstacle.
        self.assertEqual(self.at(0x53fd50, 0x53fd58, 0x53fd60, 0x53fd68),
                         [(branch, "0x53fd6e") for branch in ("jle", "jge", "jge", "jle")])
        self.assertEqual(self.at(0x53f56e, 0x53f57a, 0x53f58d, 0x53f599, 0x53f5cd, 0x53f721, 0x53f73e),
                         [("mov", "ecx, dword ptr [eax + 0x43f8]"), ("cmp", "dword ptr [ebp - 0x17c], 0xffffb1e0"),
                          ("add", "edx, 0x14"), ("mov", "dword ptr [ebp - 0xac], 0x96"), ("sub", "edx, 0x64"),
                          ("setg", "cl"), ("setl", "cl")])
        # Only the middle box rechecks the depth. PickFrom2 receives +150 then -150.
        self.assertEqual(self.at(0x53f92b, 0x53f99c, 0x53f99e, 0x53f9a5, 0x53f9a6, 0x53fc7f, 0x53fd1d),
                         [("cmp", "dword ptr [ebp - 0x198], 0xffffb1e0"), ("neg", "eax"), ("push", "eax"),
                          ("push", "ecx"), ("call", "0x4f8f5f"), ("push", "0x11"), ("mov", "ecx, 0xa")])

    def test_a_near_floor_landing_faces_the_nearest_toy_and_can_look_at_it(self):
        # The dropped state draws the look bit before DoWeNeedToAutoDrop. An auto-drop or sleep skips the toy search.
        self.assertEqual(self.at(0x53bf09, 0x53bf0f, 0x53bf13, 0x53bf18, 0x53bf1c, 0x53bf1f, 0x53bf25),
                         [("call", "dword ptr [0x6c842c]"), ("sar", "eax, 2"), ("mov", "ecx, 0x64"), ("idiv", "ecx"),
                          ("cmp", "edx, 0x32"), ("setl", "al"), ("mov", "byte ptr [ecx + 0x760c], al")])
        self.assertEqual(self.at(0x53bf44, 0x53bf51, 0x53bf72),
                         [("call", "dword ptr [edx + 0x680]"), ("je", "0x53bf92"),
                          ("mov", "dword ptr [edx + 0x5420], ecx")])
        self.assertEqual(self.at(0x53c249, 0x53c24f, 0x53c251, 0x53c259, 0x53c260, 0x53c396),
                         [("cmp", "dword ptr [eax + 0x5420], edx"), ("jne", "0x53c256"), ("jmp", "0x53c870"),
                          ("cmp", "dword ptr [ecx + 0x4730], 0x64"), ("jne", "0x53c39b"), ("jmp", "0x53c870")])
        # GetAllToys with all four options clear selects kind 6 except type 31 (test_installed_tickling).
        # Skip all toys on the shelf. Only rooted toys qualify inside a strong container.
        self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + 0x488, 4))[0], 0x5d7043)
        self.assertEqual(self.at(0x53c3f8, 0x53c3fa, 0x53c400, 0x53c402, 0x53c40c),
                         [("push", "0")] * 4 + [("call", "dword ptr [edx + 0x488]")])
        self.assertEqual(self.at(0x53c48a, 0x53c49a, 0x53c4a0, 0x53c4a3),
                         [("push", "0"), ("call", "dword ptr [eax + 0x238]"), ("cmp", "eax, 6"), ("jne", "0x53c69f")])
        self.assertEqual(self.at(0x53c4cb, 0x53c4d8, 0x53c500, 0x53c50d, 0x53c53c, 0x53c549),
                         [("call", "dword ptr [eax + 0x450]"), ("jne", "0x53c69f"),
                          ("call", "dword ptr [eax + 0x464]"), ("je", "0x53c54f"),
                          ("call", "dword ptr [eax + 0x334]"), ("je", "0x53c69f")])
        # GetAngleBetweenSprites2 uses both draw points and counts coincident points as turn 0.
        self.assertEqual(struct.unpack("<3I", self.read(BABY_VTABLE + 0x41c, 12)), (0x5d582e, 0x5d5961, 0x5d5a67))
        self.assertEqual(self.at(0x5d5a4e), [("call", "dword ptr [edx + 0x40]")])
        self.assertEqual(self.at(0x5d5847, 0x5d5868, 0x5d5a80, 0x5d5aa1), [("call", "dword ptr [eax + 0x420]")] * 4)
        self.assertEqual(self.at(0x5d5ab2, 0x5d5ab6, 0x5d5ac2, 0x5d5acb, 0x5d5ad4),
                         [("lea", "eax, [ebp - 0xc]"), ("lea", "ecx, [ebp - 0x14]"),
                          ("call", "dword ptr [eax + 0x3a8]"), ("cmp", "dword ptr [ebp - 4], 0x7fff"),
                          ("mov", "dword ptr [ebp - 4], 0")])
        # Keep the first nearest toy at an absolute angle below 64. At a rounded distance below 150 its angle
        # replaces the random rotation target, independently of the look bit.
        self.assertEqual(self.at(0x53c575, 0x53c587, 0x53c59a, 0x53c5a1, 0x53c5c9, 0x53c5d5, 0x53c5d8),
                         [("call", "dword ptr [edx + 0x424]"), ("neg", "eax"), ("cmp", "dword ptr [ebp - 0x2a0], 0x40"),
                          ("jge", "0x53c69f"), ("call", "dword ptr [edx + 0x41c]"),
                          ("cmp", "eax, dword ptr [ebp - 0x3c]"), ("jge", "0x53c69f")])
        self.assertEqual(self.at(0x5d58dc, 0x5d58e7, 0x5d58fe),
                         [("fcomp", "qword ptr [0x6cae98]"), ("je", "0x5d58f6"), ("add", "eax, 1")])
        self.assertEqual(struct.unpack("<d", self.read(0x6cae98, 8))[0], 0.5)
        self.assertEqual(self.at(0x53c6a4, 0x53c6ab, 0x53c6b0, 0x53c6cf, 0x53c6d8),
                         [("cmp", "dword ptr [ebp - 0x3c], 0x96"), ("jge", "0x53c6e3"),
                          ("mov", "edx, dword ptr [ecx + 0x7658]"), ("call", "dword ptr [eax + 0x424]"),
                          ("mov", "dword ptr [ecx + 0x7614], eax")])
        # LookAtSprite1 needs both the toy reference and the bit. Otherwise call LookAtUser.
        self.assertEqual(self.at(0x53ca66, 0x53ca7f, 0x53ca86, 0x53ca8e, 0x53cab0, 0x53cac0),
                         [("mov", "eax, dword ptr [edx + 0x7658]"), ("je", "0x53cab8"),
                          ("mov", "al, byte ptr [edx + 0x760c]"), ("je", "0x53cab8"),
                          ("call", "dword ptr [edx + 0x7f4]"), ("call", "dword ptr [edx + 0xf4]")])

    def test_another_baby_stops_the_crawler_but_cannot_be_nudged(self):
        # BabySprite::BabySprite clears bump and use, then sets GetDodgeable.
        self.assertEqual(self.at(0x580e44, 0x580e51, 0x580e5e),
                         [("mov", "byte ptr [edx + 0x3dd7], 0"), ("mov", "byte ptr [eax + 0x3dd8], 0"),
                          ("mov", "byte ptr [ecx + 0x3dd9], 1")])
        self.assertEqual(struct.unpack("<3I", self.read(BABY_VTABLE + 0x224, 12)),
                         (0x40f0b0, 0x40f0d0, 0x40f0f0))
        # HandleDodging searches the direct Area list with DodgeMatch. Test calls +0x22c on each sprite.
        self.assertEqual(self.at(0x557e93, 0x557eb7, 0x557ed9, 0x411cdf),
                         [("mov", "dword ptr [ebp - 0xc0], 0x6c8a10"), ("mov", "ecx, dword ptr [0x7c7420]"),
                          ("call", "0x506140"), ("call", "dword ptr [edx + 0x22c]")])
        self.assertEqual(struct.unpack("<I", self.read(0x6c8a10 + 0x14, 4))[0], 0x411cd0)
        # Skip this baby and sprites held by the cursor or on another host. Restore the previous
        # draw point on contact before testing whether the obstacle can move.
        self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + 0x438, 4))[0], 0x5d60c9)
        self.assertEqual(self.at(0x557f31, 0x557f37, 0x557f53, 0x557f60, 0x557fe7, 0x558631, 0x558726),
                         [("cmp", "eax, dword ptr [ebp - 0x218]"), ("jne", "0x557f3b"),
                          ("call", "dword ptr [edx + 0x438]"), ("je", "0x557f64"), ("je", "0x557fee"),
                          ("call", "dword ptr [edx + 0x44]"), ("call", "dword ptr [eax + 0x224]")])

    def test_the_crawler_sets_its_draw_order_against_another_baby(self):
        # AlpoSprite enables GetDodgeZFixable. The baby's table uses this getter at +0x230.
        self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + 0x230, 4))[0], 0x40f110)
        self.assertEqual(self.at(0x63f16a, 0x40f11a, 0x558cda),
                         [("mov", "byte ptr [eax + 0x3dda], 1"), ("mov", "al, byte ptr [eax + 0x3dda]"),
                          ("call", "dword ptr [edx + 0x230]")])
        # The stop restores the previous point. The overlap test reads both bounds again afterwards.
        self.assertEqual(self.at(0x558631, 0x558b98, 0x558bde),
                         [("call", "dword ptr [edx + 0x44]"), ("call", "dword ptr [edx + 0x38]"),
                          ("call", "dword ptr [eax + 0x38]")])
        # Side 2 requests mode 0 behind the peer. Side 1 requests mode 3 in front.
        # The mark at +0x4404 also lets the normal sort compare overlapping drawings.
        self.assertEqual(self.at(0x558d03, 0x558d1b, 0x558d58, 0x558d72),
                         [("cmp", "dword ptr [ecx + 0x5218], 2"), ("cmp", "dword ptr [edx + 0x5218], 1"),
                          ("cmp", "eax, dword ptr [ebp - 0x58]"), ("je", "0x558ec6")])
        self.assertEqual(self.at(0x558e8c, 0x558eae, 0x558eba, 0x558fd9, 0x558ffb, 0x559007),
                         [("mov", "dword ptr [ebp - 0x29c], 0"), ("mov", "dword ptr [ecx + 0x4418], edx"),
                          ("mov", "byte ptr [eax + 0x4404], 1"), ("mov", "dword ptr [ebp - 0x2a0], 3"),
                          ("mov", "dword ptr [eax + 0x4418], ecx"), ("mov", "byte ptr [edx + 0x4404], 1")])

    def test_the_toy_chest_stops_the_baby_and_can_be_pushed_a_pixel(self):
        # Sprite_Case is a prop (kind 4), bumpable and dodgeable but not used on contact.
        self.assertEqual(self.at(0x680645, 0x68097e, 0x68098b, 0x680998, 0x6812ec, 0x681308),
                         [("mov", "dword ptr [edx], 0x6e4f3c"), ("mov", "byte ptr [eax + 0x3dd7], 1"),
                          ("mov", "byte ptr [ecx + 0x3dd8], 0"), ("mov", "byte ptr [edx + 0x3dd9], 1"),
                          ("push", "4"), ("call", "dword ptr [edx + 0x2c8]")])
        self.assertEqual(struct.unpack("<4I", self.read(0x6e4f3c + 0x224, 16)),
                         (0x40f0b0, 0x40f0d0, 0x40f0f0, 0x40f110))
        # HandleDodging restores the baby's previous place and draws PercentChance(3) before the horizon test.
        self.assertEqual(self.at(0x558631, 0x5586fe, 0x558726, 0x558735, 0x558745, 0x558754, 0x558758),
                         [("call", "dword ptr [edx + 0x44]"), ("call", "dword ptr [edx + 0x78]"),
                          ("call", "dword ptr [eax + 0x224]"), ("push", "3"), ("call", "dword ptr [edx + 0x394]"),
                          ("cmp", "dword ptr [ebp - 0x80], 0x4b"), ("jle", "0x558766")])
        # Cap each hand displacement at one, check the side and turn, then set the chest's draw point.
        self.assertEqual(self.at(0x55875a, 0x5588aa, 0x5588f6, 0x558945, 0x558963, 0x558975, 0x558a45),
                         [("mov", "dword ptr [ebp - 0x260], 1"), ("sub", "ecx, dword ptr [eax + 0x4694]"),
                          ("sub", "edx, dword ptr [ecx + 0x4698]"), ("cmp", "dword ptr [edx + 0x5218], 1"),
                          ("cmp", "dword ptr [eax + 0x5218], 2"), ("cmp", "dword ptr [ebp - 0x7c], 0"),
                          ("call", "dword ptr [eax + 0x44]")])
        # Overlap or a stop keeps the approach side for drawing until both clear.
        self.assertEqual(self.at(0x558602, 0x558cda, 0x558d03, 0x558d1b, 0x558d58, 0x559025),
                         [("mov", "dword ptr [eax + 0x5218], edx"), ("call", "dword ptr [edx + 0x230]"),
                          ("cmp", "dword ptr [ecx + 0x5218], 2"), ("cmp", "dword ptr [edx + 0x5218], 1"),
                          ("cmp", "eax, dword ptr [ebp - 0x58]"), ("mov", "dword ptr [ecx + 0x5218], 0")])

    def test_a_target_crawl_can_spin_only_once_between_strides(self):
        # State 33 measures distance to the original target at +0x4680 but takes its angle to the current waypoint,
        # which can be a detour. The raw rounded distance at -0x134 survives the scaling used to choose a stride.
        self.assertEqual(self.at(0x5617da, 0x5617fc, 0x561820, 0x562665, 0x56267e, 0x56269b, 0x562eb8),
                         [("mov", "eax, dword ptr [edx + 0x4680]"), ("call", "dword ptr [edx + 0x420]"),
                          ("call", "dword ptr [eax + 0x420]"), ("mov", "dl, byte ptr [ecx + 0x466d]"),
                          ("mov", "edx, dword ptr [ecx + 0x53ec]"), ("mov", "dword ptr [ebp - 0x48], ecx"),
                          ("mov", "dword ptr [ebp - 0x134], ecx")])
        # The impossible action 35 still draws for a crawler over 200 away and more than 80 off course.
        # The tired draw and the short stride's 99 percent draw also precede the spin decision.
        rand = ("call", "dword ptr [0x6c842c]")
        self.assertEqual(self.at(0x562ec6, 0x562ecc, 0x562f2f, 0x562f5a, 0x562f61, 0x562f63, 0x562f6d),
                         [("call", "dword ptr [eax + 0x634]"), ("mov", "byte ptr [ebp - 0x138], al"),
                          ("je", "0x562fca"), ("cmp", "dword ptr [ebp - 0x36c], 0x50"), ("jle", "0x562fca"),
                          ("cmp", "dword ptr [ebp - 0x134], 0xc8"), ("jle", "0x562fca")])
        self.assertEqual(self.at(0x562f6f, 0x562f82, 0x562f84, 0x563087, 0x5631d2, 0x5631e5, 0x563220),
                         [rand, ("test", "edx, edx"), ("setl", "al"), rand, rand, ("cmp", "edx, 0x63"),
                          ("mov", "dword ptr [edx + 0x4668], eax")])
        # State 27 allows a spin on the first approach. A crawler needs that byte set. Mode 11 bypasses both
        # requirements and uses the middle of the desired turn range instead of the waypoint's angle.
        self.assertEqual(self.at(0x561168, 0x563232, 0x56323a, 0x56323c, 0x563249, 0x56324e, 0x563255),
                         [("mov", "byte ptr [eax + 0x760c], 1"), ("mov", "dl, byte ptr [ecx + 0x760c]"),
                          ("je", "0x56324b"), ("mov", "eax, dword ptr [ebp - 0x138]"), ("jne", "0x56325b"),
                          ("cmp", "dword ptr [ecx + 0x462c], 0xb"), ("jne", "0x5633cc")])
        self.assertEqual(self.at(0x563265, 0x563273, 0x56327c, 0x563287, 0x563295, 0x5632a1, 0x5632bf, 0x5632c6),
                         [("jne", "0x563291"), ("sub", "eax, dword ptr [ecx + 0x460c]"), ("sar", "eax, 1"),
                          ("add", "ecx, eax"), ("mov", "eax, dword ptr [ebp - 0x48]"),
                          ("call", "dword ptr [edx + 0x424]"), ("sub", "eax, dword ptr [ebp - 0x164]"),
                          ("call", "0x4f8c16")])
        # Outside mode 11 the absolute turn must exceed 30 and the distance must lie strictly between 130 and 260.
        self.assertEqual(self.at(0x5632de, 0x563305, 0x56330c, 0x563315, 0x56331b, 0x563321, 0x563332, 0x563338),
                         [("je", "0x56333e"), ("cmp", "dword ptr [ebp - 0x380], 0x1e"), ("jle", "0x5633cc"),
                          ("mov", "ecx, dword ptr [ebp - 0x134]"), ("cmp", "ecx, dword ptr [eax + 0x46b0]"),
                          ("jle", "0x5633cc"), ("cmp", "dword ptr [ebp - 0x134], eax"), ("jge", "0x5633cc")])
        # The spin replaces the stride. Only the stride sets the byte again, increments the walk count and costs
        # energy. State 45 aims at the stored angle at rate 1000 and clears the byte before returning to state 33.
        self.assertEqual(self.at(0x563347, 0x563356, 0x56335c, 0x563361, 0x5633cf, 0x5634d6, 0x5634e8),
                         [("mov", "dword ptr [ecx + 0x7618], edx"), ("mov", "dword ptr [eax + 0x761c], ecx"),
                          ("push", "0x2d"), ("call", "0x5885da"), ("mov", "byte ptr [edx + 0x760c], 1"),
                          ("mov", "dword ptr [eax + 0x7564], edx"), ("call", "dword ptr [edx + 0x8f0]")])
        self.assertEqual(self.at(0x56371e, 0x56372c, 0x56377a, 0x5637ab, 0x5637b2, 0x5637b7),
                         [("mov", "ecx, dword ptr [eax + 0x7618]"), ("push", "0x3e8"), ("call", "0x4ae49d"),
                          ("mov", "byte ptr [ecx + 0x760c], 0"), ("push", "0x21"), ("call", "0x5885da")])

    def test_wait_below_the_horizon_resumes_the_approach_or_gives_up(self):
        # ResetLocomoteVariables0 clears the exception. Only the approaches to the Record Player, a toy under
        # investigation, a picture book and a teaching target set it before LocomoteToSprite1.
        self.assertEqual(self.at(0x52d999, 0x56a73d, 0x56e92e, 0x56fde4, 0x5781bd),
                         [("mov", "byte ptr [ecx + 0x4629], 0")] +
                         [("mov", "byte ptr [ecx + 0x4629], 1"), ("mov", "byte ptr [edx + 0x4629], 1")] * 2)
        self.assertEqual(self.at(0x56a75f, 0x56e95a, 0x56fe06, 0x5781ef),
                         [("call", "dword ptr [eax + 0x7ec]"), ("call", "dword ptr [edx + 0x7ec]")] * 2)
        # State 33 moves the waypoint 30 below the horizon only when the target's bottom is above it.
        # Reaching that point starts state 54 unless the exception is set or the target is on a shelf.
        self.assertEqual(self.at(0x5616e1, 0x5619d9, 0x5619dc, 0x5619e1, 0x5619f0, 0x5619f8, 0x5619fa, 0x5619fb),
                         [("mov", "byte ptr [ebp - 0x20], 0"), ("cmp", "eax, dword ptr [ebp - 0x60]"),
                          ("jle", "0x5619fe"), ("add", "ecx, 0x1e"), ("mov", "al, byte ptr [edx + 0x4629]"),
                          ("sbb", "eax, eax"), ("inc", "eax"), ("mov", "byte ptr [ebp - 0x20], al")])
        self.assertEqual(self.at(0x562bd2, 0x562bdd, 0x562c01, 0x562c0e, 0x562c10, 0x562c15),
                         [("mov", "edx, dword ptr [ebp - 0x20]"), ("je", "0x562c80"),
                          ("call", "dword ptr [edx + 0x450]"), ("jne", "0x562c80"), ("push", "0x36"), ("call", "0x5885da")])
        # Push the core pose and track the target. Script states 23 and 26 use action 283 after a walk.
        self.assertEqual(self.at(0x563898, 0x5638a2, 0x5638b1, 0x5638b7, 0x5638c1, 0x5638ca),
                         [("push", "0"), ("call", "dword ptr [eax + 0x994]"), ("call", "dword ptr [edx + 0x8e8]"),
                          ("push", "0"), ("call", "dword ptr [edx + 0x6dc]"), ("mov", "dword ptr [eax + 0x7614], 0")])
        self.assertEqual([self.read(0x59450a + state - 2, 1) for state in (23, 26)], [b"\x04"] * 2)
        self.assertEqual(struct.unpack("<I", self.read(0x5944d2 + 4 * 4, 4))[0], 0x594381)
        self.assertEqual(self.at(0x594391, 0x594397), [("cmp", "dword ptr [ebp + 8], 0"), ("mov", "eax, 0x11b")])
        sources, master = self.sources()
        (_, _, _, frames), = chair_frames(sources, master, [("wait-", 283, 23, 23)])
        self.assertEqual([frame[0] for frame in frames], list(range(7046, 7064)))
        # Before each pop, resume state 33 through ResetStack(0, 5) once the original target's center descends
        # strictly below the horizon. A center on the horizon keeps the baby waiting.
        self.assertEqual(self.at(0x5638e9, 0x563902, 0x56392d, 0x563936, 0x563939, 0x56393b, 0x56393d, 0x563947,
                                 0x56394d, 0x563952, 0x563968),
                         [("mov", "eax, dword ptr [edx + 0x4680]"), ("call", "dword ptr [edx + 0x420]"),
                          ("call", "dword ptr [edx + 0x78]"), ("cmp", "eax, dword ptr [ebp - 0xc]"), ("jge", "0x56395c"),
                          ("push", "5"), ("push", "0"), ("call", "dword ptr [edx + 0x98]"), ("push", "0x21"),
                          ("call", "0x5885da"), ("call", "dword ptr [edx + 0x578]")])
        # Test the previous count, so the first 25 percent failure draw comes after the fourth complete action.
        self.assertEqual(self.at(0x56398d, 0x56399c, 0x5639a2, 0x5639a8, 0x5639ab, 0x5639ad, 0x5639c0, 0x5639cf),
                         [("mov", "edx, dword ptr [ecx + 0x7614]"), ("add", "ecx, 1"),
                          ("mov", "dword ptr [eax + 0x7614], ecx"), ("cmp", "edx, 2"), ("jle", "0x5639ea"),
                          ("call", "dword ptr [0x6c842c]"), ("cmp", "edx, 0x19"), ("push", "4")])
        # Repeat the core pose, split the look evenly between target and player and pop again in this update.
        self.assertEqual(self.at(0x5639f4, 0x563a03, 0x563a1c, 0x563a29, 0x563a35, 0x563a45, 0x563a57),
                         [("call", "dword ptr [edx + 0x994]"), ("call", "dword ptr [edx + 0x8e8]"),
                          ("cmp", "edx, 0x32"), ("je", "0x563a3d"), ("call", "dword ptr [edx + 0x6dc]"),
                          ("call", "dword ptr [edx + 0xf4]"), ("call", "dword ptr [edx + 0x578]")])

    def test_floor_checks_resume_after_the_landing_update(self):
        # InitBabySprite and ResetCharacter start with the floor check on. Both the hand
        # and an ordinary drop clear it before the state's entry check.
        self.assertEqual(self.at(0x583a18, 0x58e470, 0x539ca7, 0x53bde5),
                         [("mov", "byte ptr [edx + 0x51ec], 1"), ("mov", "byte ptr [eax + 0x51ec], 1"),
                          ("mov", "byte ptr [ecx + 0x51ec], 0"), ("mov", "byte ptr [ecx + 0x51ec], 0")])
        # Drops at a food bowl, book, blocks, chair or tub, and instrument do likewise.
        self.assertEqual(self.at(0x533002, 0x5bbcb9, 0x5bef96, 0x5c3d52, 0x604ea5),
                         [("mov", f"byte ptr [{reg} + 0x51ec], 0") for reg in ("eax", "edx", "edx", "eax", "edx")])
        # RunUpdate executes the state and calls HandleDodging and HandleCollisions.
        # Its incoming pointer is 0x3b50 into the baby. The final +0x169c restores +0x51ec.
        self.assertEqual(self.at(0x5881df, 0x5881e2, 0x5881e8, 0x5881fa, 0x588218, 0x5885bf, 0x5885c5),
                         [("call", "dword ptr [edx + 0x10]"), ("mov", "ecx, dword ptr [ebp - 0x4e4]"),
                          ("sub", "ecx, 0x3b50"), ("call", "dword ptr [edx + 0x68c]"),
                          ("call", "dword ptr [edx + 0x690]"), ("mov", "edx, dword ptr [ebp - 0x4e4]"),
                          ("mov", "byte ptr [edx + 0x169c], 1")])
        # The skipped dodge saves the draw point. Both handlers read +0x51ec.
        self.assertEqual(self.at(0x557ae4, 0x557c86, 0x557c94, 0x557c9a, 0x5594f5),
                         [("mov", "cl, byte ptr [eax + 0x51ec]"), ("call", "dword ptr [edx + 0x40]"),
                          ("mov", "dword ptr [eax + 0x469c], ecx"), ("mov", "dword ptr [eax + 0x46a0], edx"),
                          ("mov", "al, byte ptr [edx + 0x51ec]")])
        # GetShouldIDoHorizon separately checks the ledge and the high chair or tub.
        self.assertEqual(self.at(0x58cc57, 0x58cc81, 0x58ccb0),
                         [("mov", "cl, byte ptr [eax + 0x51ec]"), ("mov", "ecx, dword ptr [eax + 0x5454]"),
                          ("mov", "ecx, dword ptr [eax + 0x5444]")])

    def test_pillow_sit_keeps_floor_contact_and_the_cursor_protects_held_toys(self):
        self.assertEqual(self.at(0x55952b, 0x559570, 0x559597, 0x5595a4, 0x58e20e, 0x58e229),
                         [("mov", "eax, dword ptr [edx + 0x5454]"), ("mov", "eax, dword ptr [edx + 0x5444]"),
                          ("call", "dword ptr [edx + 0x418]"), ("jne", "0x55960b"),
                          ("cmp", "dword ptr [eax + 0x45b4], 0x1a"), ("cmp", "dword ptr [eax + 0x45b4], 0x2b")])
        # State 32 uses the pillow as its interactor. It leaves the landing and container gates alone.
        self.assertEqual(self.at(0x52c5ce, 0x5cab6d, 0x559c02),
                         [("push", "0x20"), ("mov", "eax, dword ptr [edx + 0x540c]"),
                          ("mov", "ecx, dword ptr [eax + 0x540c]")])
        sit = list(self.decoder.disasm(self.read(0x5cab1c, 0x5cb095 - 0x5cab1c), 0x5cab1c))
        self.assertEqual(sit[-1].address, 0x5cb092)
        self.assertFalse(any(field in op.op_str for op in sit for field in ("0x51ec", "0x5444", "0x5454")))
        self.assertEqual(self.at(0x559c9c, 0x559ca4, 0x5d698e, 0x649bf0, 0x649bf6, 0x649bfe),
                         [("call", "dword ptr [edx + 0x444]"), ("jne", "0x55a17b"), ("call", "0x649b88"),
                          ("call", "dword ptr [edx + 0x28c]"), ("cmp", "eax, dword ptr [0x7c71a0]"),
                          ("mov", "eax, dword ptr [0x7c71a0]")])

    def test_the_addresses_the_crawl_cites(self):
        # GetNearestActionForCorePose lifts a baby in script state 5 with the case of state 4, action 18
        # (byte table at VA 0x59450a by state less 2, jump table at VA 0x5944d2).
        self.assertEqual(self.read(0x59450a + 2, 2), b"\x01\x01")
        self.assertEqual(struct.unpack("<I", self.read(0x5944d2 + 4, 4))[0], 0x594337)
        self.assertEqual(self.at(0x59433d), [("mov", "eax, 0x12")])
        # MapFromUBall's table: universal balls 6 to 9, the paws, are balls 90, 91, 59 and 60.
        self.assertEqual(self.at(0x58b9d4), [("mov", "ecx, dword ptr [eax*4 + 0x794694]")])
        self.assertEqual(struct.unpack("<4i", self.read(0x794694 + 24, 16)), (90, 91, 59, 60))
        # The default glue ball is key ball 1, BABYMASTER's chest.
        master = lnz_sections(self.module.get("LNZ", "BABYMASTER"))
        self.assertEqual(master["key balls"][1].split()[0], "10")
        # HandleDodging matches a sprite whose slot 0x22c answers true (DodgeMatch::Test, VA 0x411cd0), in the baby's
        # table AlpoSprite::GetDodgeable, which reads byte 0x3dd9.
        self.assertEqual(self.at(0x411cdf), [("call", "dword ptr [edx + 0x22c]")])
        self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + 0x22c, 4))[0], 0x40f0f0)
        self.assertEqual(self.at(0x40f0fa), [("mov", "al, byte ptr [eax + 0x3dd9]")])


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltCrawlActionTests(CrawlInputs):
    def test_fresh_entry_keeps_the_fourth_script_and_the_same_lift_from_sitting(self):
        entry = entry_animation(self.module, self.script_bytes, 0, 0, pose_variant=0, include_held=True,
                                include_chair=True, include_crib=True, include_reach=True, include_entry_choices=True)
        view, second, third, fourth = entry["candidates"]
        self.assertEqual(view["frames"], second["frames"])
        self.assertEqual(view["frames"], third["frames"])
        self.assertNotEqual(view["frames"], fourth["frames"])
        self.assertEqual(len(view["frames"]), len(fourth["frames"]))
        self.assertEqual(view["initialPickupAction"], 17)
        self.assertEqual(view["idleGroups"]["entry-alternate-"], {"states": (24, 24), "pickup": "held-reference-"})
        # Floor action 2 can reuse both strips because transition 286 is available separately.
        self.assertEqual(view["cribGroups"]["crib-3-24-"]["states"], (3, 24))
        self.assertEqual(view["scripts"]["variants"]["2"], ["crib-sit-"] * 3 + ["entry-alternate-"])
        alternate = [(name, number) for name, (number, _) in zip(view["heldIds"], view["heldFrames"], strict=True)
                     if name.startswith("entry-alternate-")]
        self.assertEqual(alternate, [(f"entry-alternate-{i}", number) for i, number in enumerate(fourth["frames"])])

    def test_asking_to_be_picked_up_uses_one_copy_of_each_gesture_and_its_transitions(self):
        from tools.babyz.entry_animation import BATH_CUES, REQUEST_GROUPS

        sources, master = self.sources()
        originals = chair_frames(sources, master, REQUEST_GROUPS, cues=BATH_CUES)
        self.assertEqual(len(originals), 6)
        expected = {f"{prefix}{i}": frame[0] for prefix, _, _, frames in originals for i, frame in enumerate(frames)}
        for table, couch in ((False, False), (False, True), (True, True)):
            with self.subTest(table=table, couch=couch):
                entry = entry_animation(self.module, self.script_bytes, 0, 0, pose_variant=0, include_held=True,
                                        include_crib=True, include_table=table, include_couch=couch,
                                        include_reach=True, include_crawl=True)
                view = entry["candidates"][0]
                self.assertEqual(view["scripts"]["variants"]["294"], [f"bath-294-{i}-" for i in range(4)])
                self.assertIn("347", view["scripts"]["actions"])
                frames = [(name, pose[0]) for name, pose in zip(view["heldIds"], view["heldFrames"]) if name in expected]
                self.assertCountEqual(frames, expected.items())
                del entry, view

    def test_the_nursery_and_house_share_the_book_and_instrument_landing_with_the_floor(self):
        from tools.babyz.entry_animation import held_motion_prefix

        sources, _ = self.sources()
        frames, complete = held_motion_prefix(538, sources, start_state=6, end_state=3)
        self.assertTrue(complete)
        self.assertEqual([number for number, _, _ in frames], list(range(2391, 2417)))
        self.assertEqual([(i, mask) for i, (_, mask, _) in enumerate(frames) if mask],
                         [(1, 1), (3, 1 << 24), (14, 1 << 24)])
        for house in (False, True):
            with self.subTest(house=house):
                entry = entry_animation(self.module, self.script_bytes, 0, 0, pose_variant=0, include_held=True,
                                        include_crib=True, include_chair=house, include_table=house,
                                        include_music=house, include_books=True, include_reach=True,
                                        include_crawl=True, include_grab=True, include_tray=house)
                candidate = entry["candidates"][0]
                self.assertEqual(candidate["scripts"]["toyLanding"], {"cue": 1})
                self.assertLessEqual({"401", "478", "380", "12", "13", "695"}, candidate["scripts"]["actions"].keys())
                self.assertEqual(len(candidate["scripts"]["actions"]["48"]), 3)
                self.assertEqual(len(candidate["vocalActions"]["379"]), 17)
                self.assertEqual(candidate["scripts"]["variants"]["504"], ["book-504-0-", "book-504-1-"])
                self.assertEqual("549" in candidate["scripts"]["actions"], house)
                self.assertEqual("drum" in candidate["scripts"], house)
                self.assertEqual(sum(name.startswith("landing-") for name in candidate["heldIds"]), 26)
                for action, first, last, cue in ((671, 5525, 5541, (5534, 4)), (650, 6049, 6063, None),
                                                 (608, 6024, 6037, (6032, 8))):
                    prefix = f"food-{action}-"
                    self.assertEqual(candidate["scripts"]["frames"].get(str(action)), prefix if house else None)
                    if house:
                        poses = [(frame, mask) for name, (frame, _), mask in zip(
                            candidate["heldIds"], candidate["heldFrames"], candidate["heldCueMasks"], strict=True)
                                 if name.startswith(prefix)]
                        self.assertEqual(poses, [(f, cue[1] if cue and cue[0] == f else 0)
                                                 for f in range(first, last + 1)])
                if house:
                    self.assertEqual(candidate["frameEvents"]["608-0"], [(6, "action", 109, 1)])
                del entry, candidate

    def test_the_house_and_a_room_without_music_both_prepare_one_set_of_block_transitions(self):
        for house in (False, True):
            with self.subTest(house=house):
                entry = entry_animation(self.module, self.script_bytes, 0, 0, pose_variant=0, include_held=True,
                                        include_crib=house, include_chair=house, include_table=house,
                                        include_music=house, include_books=house, include_reach=True,
                                        include_crawl=True, include_grab=True, include_blocks=True)
                candidate = entry["candidates"][0]
                self.assertEqual(candidate["scripts"]["frames"]["281"], "block-281-")
                for action in ("627", "643"):
                    self.assertEqual(candidate["scripts"]["frames"][action], f"block-{action}-")
                self.assertEqual(candidate["scripts"]["frames"]["366"], "reach-366-")
                self.assertEqual(candidate["scripts"]["frames"]["368"], "reach-368-")
                for prefix in ("grab-", "music-2-22-", "block-268-", "music-22-2-", "block-281-", "block-565-",
                               "block-627-", "block-643-", "reach-4-28-", "reach-366-", "reach-368-", "reach-28-4-"):
                    self.assertEqual(candidate["heldIds"].count(prefix + "0"), 1, prefix)
                # State 59 shares state 4's lift. The hold, release and block
                # moves in 9, 12 and 14 all take the lift from state 2.
                for prefix in ("hold-9-12-", "hold-36-", "hold-56-", "hold-58-", "drop-69-", "block-565-"):
                    self.assertEqual(candidate["idleGroups"][prefix]["pickup"], "idle-lift-2-", prefix)
                self.assertEqual(candidate["idleGroups"]["hold-591-"]["pickup"],
                                 "crib-lift-sit-" if house else "idle-lift-4-")
                for start, end, first, last in ((7, 35, 1806, 1828), (9, 35, 4212, 4235), (9, 22, 4195, 4205)):
                    prefix = f"reach-{start}-{end}-"
                    self.assertEqual(candidate["idleGroups"][prefix]["states"], (start, end))
                    frames = [frame for name, (frame, _) in zip(candidate["heldIds"], candidate["heldFrames"])
                              if name.startswith(prefix)]
                    self.assertEqual(frames, list(range(first, last + 1)))
                del entry, candidate


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltCrawlTests(CrawlInputs):
    def test_play_together_prepares_both_greetings_and_their_transitions(self):
        entry = entry_animation(self.module, self.script_bytes, 0, 0, pose_variant=0, include_held=True,
                                include_crib=True, include_chair=True, include_table=True, include_reach=True,
                                include_crawl=True, include_music=True, include_greetings=True, include_carry=True,
                                include_entry_choices=True, include_standing=True)
        candidate = entry["candidates"][0]
        actions = candidate["scripts"]["actions"]
        variants = candidate["scripts"]["variants"]
        frames = {name: pose[0] for name, pose in zip(candidate["heldIds"], candidate["heldFrames"], strict=True)}
        # The house includes music. Tickling uses its single-script action 60 alongside follow-up 696's action 43.
        self.assertEqual(variants["60"], ["music-60-"])
        self.assertEqual([name for name in frames if name.startswith("music-60-")],
                         [f"music-60-{i}" for i in range(16)])
        self.assertIn("663", actions)
        for number in range(653, 661):
            prefix, = variants[str(number)]
            self.assertEqual(candidate["idleGroups"][prefix]["pickup"], "stand-502-0-")
        for number, start, group, first, pickup, moves in (
            ("696", 1, "idle-2-", 3834, "idle-lift-2-", (43, 375)),
            ("697", 3, "idle-4-", 1602, "crib-lift-sit-", (46, 390)),
        ):
            self.assertEqual(candidate["scripts"]["frames"][str(start)], group)
            self.assertEqual([frames[group + str(i)] for i in range(19)], list(range(first, first + 19)))
            self.assertNotIn(group + "19", frames)
            self.assertEqual(candidate["idleGroups"][group]["pickup"], pickup)
            self.assertEqual(actions[number][0][1], ["playAction2", start, ["rand2", 0, 2]])
            self.assertEqual([script[-2][1] for script in actions[number][1:]], list(moves))
            for move in moves:
                self.assertIn(str(move), variants)
        for number in ("664", "665", "667", "668"):
            self.assertEqual([script[:2] for script in actions[number]],
                             [[["cueCode1", 5], ["startBlockLoop1", ["rand2", 1, 3]]]] * 2)
        for number, voice in (("667", 66), ("668", 666)):
            self.assertEqual([script[2:4] for script in actions[number]],
                             [[["startBlockChance1", 50], ["playAction2", voice, 1]]] * 2)
        self.assertEqual(actions["666"], [[["playLayeredVocalAction3", n, 1, 0]] for n in (118, 118, 108)])
        self.assertLessEqual({"23", "24", "108", "118"}, candidate["vocalActions"].keys())
        self.assertEqual(variants["531"], ["greet-531-0-", "greet-531-1-"])
        # Action 673 reuses the first standing fall's poses, with its own gesture, cue and scuffle.
        self.assertEqual(actions["672"], [[["playAction2", 673, 1], ["playAction2", 470, ["rand2", 0, 1]],
                                          ["cueCode1", 5], ["playAction2", 471, 1], ["playAction2", 3, ["rand2", 0, 2]]]])
        self.assertEqual(actions["674"], [[["playLayeredAction3", n, 1, 0]] for n in (111, 111, 111, 118, 108, 109, 110)])
        self.assertLessEqual({"108", "109", "110", "111", "118"}, candidate["vocalActions"].keys())
        self.assertEqual(variants["673"], ["stand-673-0-"])
        self.assertEqual(candidate["idleGroups"]["stand-673-0-"]["states"], (1, 48))
        self.assertEqual(candidate["scripts"]["standing"]["before"]["stand-673-0-"], {0: [["playAction2", 674, 1]]})
        fall = [index for index, name in enumerate(candidate["heldIds"]) if name.startswith("stand-673-0-")]
        self.assertEqual([candidate["heldFrames"][i][0] for i in fall], [frames[f"stand-469-0-{i}"] for i in range(16)])
        self.assertEqual([i for i, index in enumerate(fall) if candidate["heldCueMasks"][index] == 1 << 24], [0])
        self.assertEqual([i for i, index in enumerate(fall) if candidate["heldScuffles"][index]], [2])
        motions = {name: (frame, mask) for name, (frame, _), mask in
                   zip(candidate["heldIds"], candidate["heldFrames"], candidate["heldCueMasks"], strict=True)
                   if name.startswith(("greet-", "carry-"))}
        self.assertEqual(candidate["scripts"]["frames"]["384"], "carry-384-")
        self.assertEqual(candidate["scripts"]["spins"]["584"],
                         {"group": "carry-584-", "aim": [7, 13], "pivot": [7, 71]})
        for prefix, states, first, last, cues in (
                ("carry-7-31-", (7, 31), 1718, 1735, [0]), ("carry-384-", (31, 31), 752, 764, [3]),
                ("carry-31-7-", (31, 7), 788, 797, [0]), ("carry-584-", (31, 31), 1664, 1687, [7, 13])):
            self.assertEqual(candidate["idleGroups"][prefix], {"states": states, "pickup": "crib-lift-sit-"})
            self.assertEqual([motion for name, motion in motions.items() if name.startswith(prefix)],
                             [(frame, 1 << 24 if frame - first in cues else 0) for frame in range(first, last + 1)])
        self.assertEqual(motions["greet-534-0"], (5252, 0))
        self.assertEqual(motions["greet-534-1"], (5253, 1 << 24))
        self.assertEqual(motions["greet-531-1-7"], (3207, 1 << 24))
        self.assertEqual({name: group["states"] for name, group in candidate["idleGroups"].items()
                          if name.startswith("greet-")},
                         {"greet-3-34-": (3, 34), "greet-403-": (34, 34), "greet-34-3-": (34, 3),
                          "greet-3-36-": (3, 36), "greet-407-": (36, 36), "greet-36-3-": (36, 3),
                          "greet-414-": (38, 38), "greet-418-": (39, 39), "greet-531-0-": (2, 2),
                          "greet-531-1-": (2, 2), "greet-534-": (3, 3)})

    def test_disco_moves_loop_in_three_standing_poses_and_keep_their_footfall_cues(self):
        sources, master = self.sources()
        groups, variants, programs, practice = standing_groups(sources, master, disco=True)
        self.assertEqual(programs["663"], [
            [["startBlockLoop1", ["rand2", 4, 8]], ["startBlockChance1", 50], ["playAction2", 380, 1],
             ["endBlock0"], ["startBlockChance1", 50], ["playAction2", 12, 1], ["endBlock0"],
             ["startBlockElse0"], ["playAction2", 13, 1], ["endBlock0"], ["playAction2", move, 1],
             ["endBlock0"], ["lookAtUser0"], ["playAction2", 13, 1]] for move in (655, 657, 659)])
        self.assertEqual(practice["transitions"][-5:], [653, 654, 656, 658, 660])
        motions = {prefix: (start, end, frames) for prefix, start, end, frames in groups}
        for number, start, end, first, last in (
            (653, 47, 64, 6652, 6657), (654, 64, 47, 6657, 6652), (655, 64, 64, 6657, 6667),
            (656, 64, 65, 6667, 6679), (657, 65, 65, 6679, 6714), (658, 65, 66, 6714, 6727),
            (659, 66, 66, 6727, 6742), (660, 66, 47, 6742, 6752),
        ):
            prefix, = variants[str(number)]
            a, b, frames = motions[prefix]
            self.assertEqual((a, b), (start, end))
            step = 1 if last > first else -1
            self.assertEqual([frame for frame, *_ in frames], list(range(first, last + step, step)))
            self.assertEqual([(i, mask) for i, (_, mask, *_) in enumerate(frames) if mask],
                             [(1, 1 << 24)] if 655 <= number <= 659 else [])

        # One missing move drops the alternate dance as a unit and leaves standing practice intact.
        del master.actions[659]
        self.assertEqual(standing_groups(sources, master, disco=True), standing_groups(sources, master))

    def test_the_house_prepares_standing_practice_and_both_falls_to_state_48(self):
        sources, master = self.sources()
        groups, variants, programs, practice = standing_groups(sources, master)
        self.assertEqual(set(programs), {"12", "13", "511", "512", "514"})
        self.assertEqual(practice["transitions"], [388, 395, 397, 399, 434, 468, 469, 471, 472, 474, 510, 513])
        self.assertEqual(variants["469"], ["stand-469-0-", "stand-469-1-"])
        self.assertEqual({key: len(value) for key, value in variants.items() if len(value) > 1},
                         {"468": 2, "469": 2, "472": 2, "509": 3})
        falls = [frames for _, start, end, frames in groups if (start, end) == (33, 48)]
        self.assertEqual([[frame for frame, *_ in frames] for frames in falls],
                         [list(range(455, 471)), list(range(471, 491))])
        self.assertEqual([[frame for frame, _, sound, _ in frames if sound] for frames in falls], [[456], [484]])
        self.assertEqual([practice["before"][name] for name in variants["469"]],
                         [{0: [["playAction2", 512, 1]]}, {13: [["playAction2", 512, 1]]}])
        entry = entry_animation(self.module, self.script_bytes, 0, 0, pose_variant=0, include_held=True,
                                include_crib=True, include_chair=True, include_table=True, include_reach=True,
                                include_crawl=True, include_tickle=True, include_tray=True, include_grab=True,
                                include_standing=True)
        candidate = entry["candidates"][0]
        self.assertEqual((len(candidate["frames"]) + len(candidate["heldIds"]), len(candidate_poses(candidate))),
                         (4908, 4570))
        self.assertEqual(candidate["scripts"]["standing"], practice)
        self.assertNotIn("664", candidate["scripts"]["actions"])
        self.assertNotIn("663", candidate["scripts"]["actions"])
        self.assertEqual(candidate["idleGroups"]["stand-510-0-"]["pickup"], "stand-502-0-")
        self.assertEqual(candidate["idleGroups"]["stand-470-0-"]["pickup"], "crib-lift-back-")
        self.assertEqual({name: number for name, (number, _) in zip(candidate["heldIds"], candidate["heldFrames"],
                                                                  strict=True) if name.startswith("stand-")},
                         {f"{prefix}{index}": frame for prefix, _, _, frames in groups
                          for index, (frame, *_) in enumerate(frames)})

    def test_walking_practice_uses_the_balance_steps_and_falls_in_state_47(self):
        groups, _, _, practice = standing_groups(*self.sources())
        motions = [(prefix, end, frames[0][0], frames[-1][0]) for prefix, start, end, frames in groups
                   if start == 47 and end in (47, 3, 48)]
        self.assertEqual(motions, [("stand-510-0-", 3, 6572, 6594), ("stand-473-0-", 47, 6805, 6821),
                                   ("stand-494-0-", 47, 6595, 6623), ("stand-495-0-", 47, 6624, 6651),
                                   ("stand-503-0-", 3, 6547, 6571), ("stand-509-0-", 47, 6371, 6401),
                                   ("stand-509-1-", 47, 6402, 6425), ("stand-509-2-", 47, 6426, 6463),
                                   ("stand-652-0-", 48, 6520, 6546)])
        self.assertEqual([[frame for frame, mask, *_ in frames if mask == 1 << 24]
                          for prefix, *_, frames in groups if prefix in ("stand-494-0-", "stand-495-0-")],
                         [[6603, 6614], [6630, 6639]])
        self.assertEqual(practice["before"]["stand-503-0-"][7], [["playLayeredAction3", 361, 1, 0]])
        self.assertEqual(practice["before"]["stand-652-0-"][15], [["playAction2", 512, 1]])

    def test_the_house_combines_crawling_with_changing_clothes_and_eating_a_snack(self):
        # Check the same groups as the live drawing comparison without rendering a page.
        entry = entry_animation(self.module, self.script_bytes, 0, 0, pose_variant=0, include_held=True,
                                include_crib=True, include_chair=True, include_table=True, include_reach=True,
                                include_crawl=True, include_tickle=True, include_tray=True, include_grab=True)
        candidate = entry["candidates"][0]
        ids = candidate["heldIds"]
        self.assertEqual((len(candidate["frames"]) + len(ids), len(candidate_poses(candidate))), (4162, 3844))
        # Waiting for a toy held above the horizon adds the full run of action 283 to the house.
        wait = candidate["scripts"]["frames"]["283"]
        self.assertEqual({name: number for name, (number, _) in zip(ids, candidate["heldFrames"], strict=True)
                          if name.startswith(wait)}, {f"{wait}{i}": 7046 + i for i in range(18)})
        # Even without blocks and instruments a floor offer has all three reaches and grabs.
        for action in ("268", "281", "366", "368"):
            self.assertEqual(ids.count(candidate["scripts"]["frames"][action] + "0"), 1)
        for prefix in ("reach-", "grab-", "music-2-22-", "music-22-2-", "reach-4-28-", "reach-28-4-"):
            self.assertEqual(ids.count(prefix + "0"), 1)
        sources, master = self.sources()
        groups = [*chair_frames(sources, master, CLOTHES_GROUPS), *eat_held_groups(sources, master)[0]]
        expected = {f"{prefix}{index}": frame for prefix, _, _, frames in groups
                    for index, (frame, *_) in enumerate(frames)}
        self.assertEqual({name: number for name, (number, _) in zip(ids, candidate["heldFrames"], strict=True)
                          if name.startswith(HOUSE_ONLY)}, expected)

    def test_a_crawler_approaches_a_target_with_the_short_scuffle_or_the_long_stride(self):
        sources, master = self.sources()
        groups, variants = target_crawl_groups(sources, master)
        self.assertEqual(variants, {"71": ["crawl-71-0-", "crawl-71-1-"], "72": ["crawl-72-"]})
        self.assertEqual([(prefix, start, end, [frame for frame, *_ in frames])
                          for prefix, start, end, frames in groups],
                         [("crawl-71-0-", 5, 5, list(range(817, 840))),
                          ("crawl-71-1-", 5, 5, list(range(840, 869))),
                          ("crawl-72-", 5, 5, list(range(696, 707)))])
        self.assertEqual([[frame for frame, mask, *_ in frames if mask == 1 << 24] for *_, frames in groups],
                         [[821, 829], [847, 861], [699, 705]])
        self.assertEqual([[frame for frame, _, sound, _ in frames if sound] for *_, frames in groups],
                         [[825], [851], []])

    def test_the_walk_plays_action_432_behind_the_transitions_through_state_23(self):
        # Action 432 plays in state 26, which BuildTransition reaches through state 23: from state 3 with action 377,
        # from state 4 with 284, on with 335, and back with 337 and 282. Each of its two scripts shows 15 frames and
        # switches the rotation's aim on before the third and off before the fourteenth, each beside cue 24.
        sources, master = self.sources()
        groups, walk = walk_groups(sources, master)
        self.assertEqual([(prefix, start, end, len(frames)) for prefix, start, end, frames in groups],
                         [("walk-3-23-", 3, 23, 21), ("walk-4-23-", 4, 23, 16), ("walk-23-26-", 23, 26, 9),
                          ("walk-26-23-", 26, 23, 8), ("walk-23-4-", 23, 4, 20), ("walk-432-0-", 26, 26, 15),
                          ("walk-432-1-", 26, 26, 15)])
        self.assertEqual([transition_action(master, start, end)
                          for start, end in ((3, 23), (4, 23), (23, 26), (26, 23), (23, 4))],
                         [377, 284, 335, 337, 282])
        self.assertEqual(walk, [{"group": "walk-432-0-", "aim": [2, 13]}, {"group": "walk-432-1-", "aim": [2, 13]}])
        self.assertEqual([[index for index, (_, mask, *_) in enumerate(frames) if mask == 1 << 24]
                          for *_, frames in groups[5:]], [[2, 13]] * 2)
        # The rotation aims from key ball 9, BABYMASTER's belly, and the reach is measured from universal ball 15, the
        # chest (ScriptSprite::SetTargetLocation, VA 0x4d8ee7, MapFromUBall's table at VA 0x794694).
        keys = lnz_sections(self.module.get("LNZ", "BABYMASTER"))["key balls"]
        self.assertEqual([keys[9].split()[0], keys[1].split()[0]], ["4", "10"])

    def test_the_pick_up_and_the_swat_play_their_actions_from_state_4(self):
        # BabyStatePickUpSprite pushes action 247, 250, 253, 256 or 259, each from state 4 to a state of its own, from
        # which BuildTransition takes the baby back with the action two IDs on. Each carries cue 2 before the hands
        # close and cue 3 where the toy must be in them, and all but action 253 cue 0 on the frame after cue 2's.
        sources, master = self.sources()
        groups, picks = pick_groups(sources, master)
        self.assertEqual([(prefix, start, end, [frame for frame, *_ in frames][::len(frames) - 1], len(frames))
                          for prefix, start, end, frames in groups],
                         [("pick-247-", 4, 17, [1160, 1191], 32), ("pick-17-4-", 17, 4, [1381, 1399], 19),
                          ("pick-250-", 4, 20, [1203, 1238], 36), ("pick-20-4-", 20, 4, [1400, 1416], 17),
                          ("pick-253-", 4, 18, [1249, 1279], 31), ("pick-18-4-", 18, 4, [1417, 1438], 22),
                          ("pick-256-", 4, 21, [1295, 1326], 32), ("pick-21-4-", 21, 4, [1439, 1456], 18),
                          ("pick-259-", 4, 19, [1338, 1369], 32), ("pick-19-4-", 19, 4, [1457, 1474], 18)])
        self.assertEqual(picks, {"247": "pick-247-", "250": "pick-250-", "253": "pick-253-", "256": "pick-256-",
                                 "259": "pick-259-"})
        self.assertEqual([transition_action(master, start, 4) for start in (17, 20, 18, 21, 19)],
                         [249, 252, 255, 258, 261])
        cues = [{cue: [index for index, (_, mask, *_) in enumerate(frames) if mask & 1 << cue] for cue in (2, 0, 3)}
                for *_, frames in groups[::2]]
        self.assertEqual(cues, [{2: [22], 0: [23], 3: [31]}, {2: [24], 0: [25], 3: [35]}, {2: [23], 0: [], 3: [30]},
                                {2: [23], 0: [24], 3: [31]}, {2: [23], 0: [24], 3: [27]}])
        # BabyStateSwatSprite pushes action 422 and then 421 or 422, both in state 40, which BuildTransition reaches
        # from state 4 with action 420 and leaves with 423. Action 422 plays layered action 109 once at a chance of 30
        # before its second frame and carries cue 6 on its eighth.
        groups, swat = swat_groups(sources, master)
        self.assertEqual([(prefix, start, end, [frame for frame, *_ in frames])
                          for prefix, start, end, frames in groups],
                         [("swat-4-40-", 4, 40, list(range(1149, 1160))), ("swat-421-", 40, 40, list(range(1645, 1664))),
                          ("swat-40-4-", 40, 4, list(range(1633, 1645))), ("swat-422-", 40, 40, list(range(1621, 1633)))])
        self.assertEqual([transition_action(master, 4, 40), transition_action(master, 40, 4)], [420, 423])
        self.assertEqual(swat, {"group": "swat-422-", "again": "swat-421-",
                                "block": {"frame": 1, "chance": 30, "action": 109, "count": 1}})
        self.assertEqual([index for index, (_, mask, *_) in enumerate(groups[3][3]) if mask == 1 << 6], [7])
        # The baby holds a toy at universal ball 20, ball 119, measures it from universal ball 22, ball 120, and swats
        # with universal ball 7, ball 91 (MapFromUBall's table at VA 0x794694). Ball 120 is the first added ball of
        # the CU appearance, 130 units in front of ball 119, and ball 121, universal ball 23, lies on ball 119.
        appearance = lnz_sections(self.module.get("LNZ", "CU"))
        self.assertEqual(len(appearance["ballz info"]), 120)
        self.assertEqual([[int(value) for value in re.split(r"[,\s]+", row.strip())[:4]]
                          for row in appearance["add ball"][:2]], [[119, 0, 0, 130], [119, 0, 0, 0]])

    def test_the_held_toy_s_actions_play_from_state_7_and_the_drops_let_go_at_cue_3(self):
        # BuildTransition takes the baby from each end state of the pick-up to state 7 and on to the states of the
        # actions plan 27's metascripts play: 36 in state 9, 56 in 12, 58 in 14, 262 in 7 and 591 in 59. Action 602
        # plays from state 14 to 2, and the throw's action 392 from state 9 to 2. BabyStateDropSprite pushes action 69,
        # 37, 263, 588 or 589.
        sources, master = self.sources()
        groups, actions, drop = hold_groups(sources, master, pick_groups(sources, master)[1])
        self.assertEqual([(prefix, start, end, [frame for frame, *_ in frames][::len(frames) - 1], len(frames))
                          for prefix, start, end, frames in groups],
                         [("hold-17-7-", 17, 7, [1191, 1202], 12), ("hold-20-7-", 20, 7, [1239, 1248], 10),
                          ("hold-18-7-", 18, 7, [1279, 1294], 16), ("hold-21-7-", 21, 7, [1326, 1337], 12),
                          ("hold-19-7-", 19, 7, [1369, 1380], 12), ("hold-7-9-", 7, 9, [1788, 1805], 18),
                          ("hold-9-7-", 9, 7, [3958, 3983], 26), ("hold-9-12-", 9, 12, [4181, 4194], 14),
                          ("hold-12-9-", 12, 9, [4339, 4352], 14), ("hold-9-14-", 9, 14, [4206, 4211], 6),
                          ("hold-14-9-", 14, 9, [4401, 4409], 9), ("hold-7-59-", 7, 59, [1711, 1717], 7),
                          ("hold-59-7-", 59, 7, [1839, 1847], 9), ("hold-7-4-", 7, 4, [1736, 1747], 12),
                          ("hold-9-2-", 9, 2, [4070, 4080], 11), ("hold-36-", 9, 9, [4236, 4254], 19),
                          ("hold-56-", 12, 12, [4318, 4338], 21), ("hold-58-", 14, 14, [4385, 4400], 16),
                          ("hold-262-", 7, 7, [1863, 1883], 21), ("hold-591-", 59, 59, [1829, 1838], 10),
                          ("hold-602-", 14, 2, [4385, 4429], 35), ("hold-392-", 9, 2, [4115, 4138], 24),
                          ("drop-69-", 9, 2, [4141, 4174], 34),
                          ("drop-37-", 9, 2, [4022, 4069], 48), ("drop-263-", 9, 2, [4081, 4114], 34),
                          ("drop-588-", 7, 4, [1748, 1767], 20), ("drop-589-", 7, 4, [1768, 1787], 20)])
        self.assertEqual(actions, {"36": "hold-36-", "56": "hold-56-", "58": "hold-58-", "262": "hold-262-",
                                   "591": "hold-591-", "602": "hold-602-", "392": "hold-392-"})
        self.assertEqual(drop["actions"], [69, 37, 263, 588, 589])
        self.assertEqual([transition_action(master, start, 7) for start in (17, 20, 18, 21, 19)],
                         [248, 251, 254, 257, 260])
        self.assertEqual([transition_action(master, start, end) for start, end in HOLD_TRANSITIONS],
                         [265, 266, 40, 57, 55, 59, 586, 592, 587, 291])
        # Transition 592 sets both head targets between its two runs of frames.
        back, aims = frame_events(592, sources, 59, 7, aims=True)
        self.assertEqual(aims, [(4, "aim", 3, 25), (4, "aim", 4, -7)])
        self.assertEqual([frame[0] for frame in back], list(range(1839, 1848)))
        # Cue 3, where the baby lets go, on actions 602 and 392 and on each drop, and cues 2 and 6 on drops 69 and
        # 263. Action 392 carries it before frame 4125, one frame after its layered action 109.
        throw_frames, events = frame_events(392, sources, 9, 2, cues=(3,), layered=True)
        self.assertEqual(events, [(9, "action", 109, 1)])
        self.assertEqual([frame[:2] for frame in throw_frames[9:11]], [(4124, 0), (4125, 8)])
        cues = {prefix: {cue: [index for index, (_, mask, *_) in enumerate(frames) if mask & 1 << cue]
                         for cue in (2, 6, 3)} for prefix, *_, frames in groups}
        self.assertEqual({prefix: cues[prefix] for prefix in ("hold-602-", "hold-392-", *drop["groups"].values())},
                         {"hold-602-": {2: [], 6: [], 3: [10]}, "hold-392-": {2: [], 6: [], 3: [10]},
                          "drop-69-": {2: [8], 6: [12], 3: [32]},
                          "drop-37-": {2: [], 6: [], 3: [17]}, "drop-263-": {2: [11], 6: [15], 3: [32]},
                          "drop-588-": {2: [], 6: [], 3: [11]}, "drop-589-": {2: [], 6: [], 3: [9]}})
        # Plan 27 plays metascript 53 or 289, which play action 52 or 288 two to five times, or once or not at all
        # around one to three plays of action 670.
        scripts = metascripts(sources, (53, 289, 52, 288, 670))
        for outer, inner in (("53", 52), ("289", 288)):
            self.assertEqual(scripts[outer], [[["playAction2", inner, ["rand2", 2, 5]]],
                                              [["playAction2", inner, ["rand2", 0, 1]],
                                               ["playAction2", 670, ["rand2", 1, 3]],
                                               ["playAction2", inner, ["rand2", 0, 1]]]])
        self.assertEqual([len(scripts[action]) for action in ("52", "288", "670")], [5, 3, 1])
        # Plan 41 plays metascript 65 after a throw at the cursor: metascript 114, whose fudgers aim the eyelids, a look
        # at the player, the vocal metascript 66 or vocal action 25 and three plays of action 2.
        throw = metascripts(sources, (65, 114))
        self.assertEqual(throw["65"], [
            [["playAction2", 114, 1], ["lookAtUser0"], ["playLayeredVocalAction3", 25, ["rand2", 0, 1], 0],
             ["playAction2", 2, 1], ["playVocalAction2", 66, 1], ["playAction2", 2, 1], ["playAction2", 2, 1]],
            [["playAction2", 114, 1], ["lookAtUser0"], ["playVocalAction2", 66, 1], ["playAction2", 2, 1],
             ["playVocalAction2", 66, 1], ["playAction2", 2, 1], ["playAction2", 2, 1]]])
        self.assertEqual(throw["114"], [[["setFudgerTarget2", 16, 28], ["setFudgerTarget2", 15, 28],
                                         ["setFudgerTarget2", 18, 36], ["setFudgerTarget2", 17, 36]]])
        # State 48 plays 679 when the toy hits another baby. Both scripts start with 676.
        reaction = metascripts(sources, (676, 679))
        self.assertEqual(reaction["679"], [[["playAction2", 676, 1], ["playAction2", move, 1]]
                                           for move in (43, 60)])
        self.assertEqual(reaction["676"], [[["playLayeredVocalAction3", action, 1, 0] for action in sounds]
                                           for sounds in ((23,), (26,), (26, 26))])

    def test_every_block_row_changes_hands_on_its_original_cue(self):
        groups, actions, scripts = block_groups(*self.sources())
        self.assertEqual(scripts["620"], [[["playAction2", 551, 3]]])
        by_prefix = {prefix: frames for prefix, _, _, frames in groups}

        def transfers(cue, *numbers):
            return [frame for n in numbers for frame, mask, *_ in by_prefix[actions[str(n)]] if mask & (1 << cue)]

        self.assertEqual(transfers(2, 552, 553, 554, 556, 557, 558, 281),
                         [3386, 3405, 3424, 3469, 3491, 3516, 4477])
        self.assertEqual(transfers(3, 559, 560, 561, 563, 564, 565), [3540, 3559, 3578, 3623, 3652, 3680])
        self.assertEqual([frame for frame, *_ in by_prefix[actions["268"]]], list(range(4492, 4511)))
        for action, first, last, take in ((627, 3756, 3774, 3767), (643, 3691, 3716, 3701)):
            frames = by_prefix[actions[str(action)]]
            self.assertEqual([frame for frame, *_ in frames], list(range(first, last + 1)))
            self.assertEqual([(frame, mask) for frame, mask, *_ in frames if mask],
                             [(take - 1, 1 << 24), (take, 1 << 2)])

    def test_the_crawl_plays_action_15_behind_transitions_14_and_16(self):
        groups, scripts = crawl_groups(*self.sources())
        self.assertEqual([(prefix, start, end, [frame for frame, *_ in frames])
                          for prefix, start, end, frames in groups],
                         [("idle-4-5-", 4, 5, list(range(1123, 1130))), ("idle-crawl-0-", 5, 5, list(range(670, 683))),
                          ("idle-crawl-2-", 5, 5, list(range(683, 696))), ("idle-5-4-", 5, 4, list(range(743, 752)))])
        self.assertEqual(scripts, {"15": ["idle-crawl-0-", "idle-crawl-0-", "idle-crawl-2-"]})
        # Each group carries one cue 24, which plays the movement sound.
        self.assertEqual([sum(1 for _, mask, *_ in frames if mask == 1 << 24) for *_, frames in groups], [1, 1, 1, 1])

    def test_the_tickle_plays_actions_686_683_and_689_behind_the_transitions_from_state_3(self):
        # BabyStateTickling pushes action 686, 683 or 689 by the region the hand touches (VA 0x5cdb47-0x5cdbd7).
        # Transitions 685, 682 and 688 lead from state 3 to their states 69, 67 and 70, and
        # 687, 684 and 690 back.
        groups, actions = tickle_groups(*self.sources())
        self.assertEqual([(prefix, start, end, [frame for frame, *_ in frames])
                          for prefix, start, end, frames in groups],
                         [("tickle-686-", 69, 69, list(range(7277, 7295))),
                          ("tickle-3-69-", 3, 69, list(range(7268, 7277))),
                          ("tickle-69-3-", 69, 3, list(range(7295, 7304))),
                          ("tickle-683-", 67, 67, list(range(7249, 7260))),
                          ("tickle-3-67-", 3, 67, list(range(7242, 7249))),
                          ("tickle-67-3-", 67, 3, list(range(7260, 7268))),
                          ("tickle-689-", 70, 70, list(range(7313, 7324))),
                          ("tickle-3-70-", 3, 70, list(range(7304, 7313))),
                          ("tickle-70-3-", 70, 3, list(range(7324, 7335)))])
        self.assertEqual(actions, {"686": "tickle-686-", "683": "tickle-683-", "689": "tickle-689-"})
        self.assertEqual([transition_action(self.sources()[1], *states)
                          for states in ((3, 69), (69, 3), (3, 67), (67, 3), (3, 70), (70, 3))],
                         [685, 687, 682, 684, 688, 690])
        # Each action carries cue 24 before its second frame, and action 686 again before its twelfth.
        cued = {prefix: [index for index, (_, mask, *_) in enumerate(frames) if mask & 1 << 24]
                for prefix, *_, frames in groups}
        self.assertEqual({prefix: at for prefix, at in cued.items() if at},
                         {"tickle-686-": [1, 11], "tickle-683-": [1], "tickle-689-": [1]})

    def test_the_spins_play_actions_363_and_364_about_balls_71_and_72(self):
        # Each spin shows 21 frames in state 4. Its script switches the rotation's aim on and sets the pivot before the
        # eighth frame and switches the aim off before the fourteenth, each after cue 24.
        sources, _ = self.sources()
        groups, spins = spin_groups(sources)
        self.assertEqual([(prefix, start, end, [frame for frame, *_ in frames])
                          for prefix, start, end, frames in groups],
                         [("spin-363-", 4, 4, list(range(1062, 1083))), ("spin-364-", 4, 4, list(range(1083, 1104)))])
        self.assertEqual(spins, {"363": {"group": "spin-363-", "aim": [7, 13], "pivot": [7, 71]},
                                 "364": {"group": "spin-364-", "aim": [7, 13], "pivot": [7, 72]}})
        self.assertEqual([[index for index, (_, mask, *_) in enumerate(frames) if mask == 1 << 24]
                          for *_, frames in groups], [[7, 13]] * 2)

    def test_the_low_and_crawling_reaches_keep_their_own_grabs_and_return_transitions(self):
        sources, master = self.sources()
        rows = (*LOW_REACH_TRANSITIONS, *LOW_REACH_GROUPS, *CRAWL_REACH_GROUPS)
        groups = chair_frames(sources, master, rows, cues=(2, 7))
        self.assertEqual([(start, end, frames[0][0], frames[-1][0]) for _, start, end, frames in groups],
                         [(2, 22, 3802, 3809), (22, 2, 4484, 4491), (22, 22, 4492, 4510), (22, 9, 4461, 4483),
                          (4, 28, 1483, 1501), (28, 28, 1951, 1968), (28, 4, 1908, 1925), (28, 7, 1926, 1950)])
        self.assertEqual([(frame, mask) for *_, frames in groups for frame, mask, *_ in frames if mask],
                         [(3803, 1 << 7), (4477, 1 << 2)])

    def test_a_grab_plays_action_374_and_leaves_state_35_through_its_own_transitions(self):
        sources, master = self.sources()
        groups = chair_frames(sources, master, GRAB_GROUPS, cues=(2,))
        self.assertEqual([(start, end, frames[0][0], frames[-1][0]) for _, start, end, frames in groups],
                         [(30, 35, 6124, 6134), (35, 3, 6013, 6023), (35, 7, 5938, 5969),
                          (35, 9, 5970, 6012), (35, 30, 6038, 6048)])
        self.assertEqual([(frame, mask) for frame, mask, *_ in groups[0][3] if mask], [(6129, 4)])

    def test_the_alignment_turns_no_frame_of_the_crawls_path(self):
        # CheckAlignment takes the heading of the new frame less the old one's, 0 when either is 9999, and PopScript
        # turns the baby only beyond 6 (VA 0x4826b6, 0x4e37c6-0x4e395e). The pairs checked are every group followed by
        # one that starts in the state it ends in, where either starts or ends in state 5, but for the lifts, after
        # which the held state places the baby.
        sources, master = self.sources()
        headings = {}
        rows = [*chair_frames(sources, master, IDLE_GROUPS), *crawl_groups(sources, master)[0]]
        for prefix, start, end, frames in rows:
            poses = frame_poses(self.module, [frame for frame, *_ in frames])
            headings[prefix] = (start, end, *(9999 if pose["alignment"] is None else pose["alignment"]
                                              for pose in (poses[0], poses[-1])))
        steps = [(before, after) for before, (start, end, *_) in headings.items()
                 for after, (next_start, next_end, *_) in headings.items()
                 if end == next_start and 5 in (start, end, next_end) and next_end != 6]
        self.assertEqual(len(steps), 16)
        for before, after in steps:
            with self.subTest(before=before, after=after):
                last, first = headings[before][3], headings[after][2]
                self.assertLessEqual(abs(0 if 9999 in (last, first) else first - last), 6)
        self.assertEqual([headings[prefix][2:] for prefix in CRAWL_PREFIXES], [(62, 59), (59, 59), (59, 59), (59, 62)])


if __name__ == "__main__":
    unittest.main()
