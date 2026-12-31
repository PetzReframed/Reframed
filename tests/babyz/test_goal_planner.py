"""Authored checks of the frames the Nursery preparer adds for the goal drawn after a landing and for the reach for an
offered toy.

The rules are described in `babyz/autonomous-play.md` and `babyz/toys.md`. Run with
`python -m unittest tests.babyz.test_goal_planner`; no installation is read.
"""
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest

from server.petz.assets import PeFile
from server.petz.scp import ScpFile, command_table
from tests.petz.fixtures.resource_pe import resource_pe
from tests.shared.scp_fixture import END, SEQUENCE, START, descriptors, fixture as script_fixture
from tools.babyz.pose_preview import interrupted_lift, transition_pickups
from tools.babyz.entry_animation import (CHAIR_GROUPS, CRIB_GROUPS, IDLE_GROUPS, LANDING_STATES, LIFT_STATES,
                                         PLANNER_STATES, STAND_ACTIONS, WALK_LIFT, WALK_STATE, entry_animation, held_motion_prefix,
                                         transition_action)

# (action, script count, start state, end state, transition flag, script). A two-script action reads the
# script of the row after it, which the fixture also gives an unused action of its own.
ACTIONS = (
    (2, 2, 24, 24, 0, [START, 1, END]),
    (900, 1, 0, 0, 0, [START, 2, END]),
    (17, 1, 3, 6, 0, [START, SEQUENCE, 0, 1, END]),
    (19, 1, 6, 6, 0, [START, 2, END]),
    (67, 1, 6, 6, 0, [START, 1, END]),
    (20, 1, 6, 3, 1, [START, SEQUENCE, 2, 1, END]),
    # The table skips an unflagged action and keeps the lowest flagged ID for a pair of states.
    (250, 1, 3, 24, 0, [START, 2, 2, END]),
    (286, 1, 3, 24, 1, [START, SEQUENCE, 0, 2, END]),
    (300, 1, 3, 24, 1, [START, 1, 1, END]),
)
# The reach for an offered toy (babyz/toys.md#reaching-for-the-toy): the transitions from state 24 to 3, from 3 to the
# reach state 30 and back, and action 372 in state 30.
REACH = (
    (287, 1, 24, 3, 1, [START, 2, END]),
    (371, 1, 3, 30, 1, [START, 1, END]),
    (372, 1, 30, 30, 0, [START, SEQUENCE, 0, 2, END]),
    (373, 1, 30, 3, 1, [START, 0, END]),
)


def with_crib(actions):
    """`actions` and a one-frame action for every crib and sleep group they lack. Each transition is flagged and
    numbered from 2000, so that a lower flagged one already among `actions` stays the table's."""
    have = {row[0] for row in actions}
    rows = list(actions)
    for index, (_, action_id, start, end, *_) in enumerate(CRIB_GROUPS):
        if action_id is None:
            rows.append((2000 + index, 1, start, end, 1, [START, 0, END]))
        elif action_id not in have:
            rows.append((action_id, 1, start, end, 0, [START, 0, END]))
    return tuple(rows)


def baby_script(actions=ACTIONS) -> bytes:
    master = script_fixture([body for *_, body in actions])
    for row, (action, count, start, end, flag, _) in enumerate(actions):
        struct.pack_into("<4I", master, 82 + 32 * row, action, count, start, end)
        struct.pack_into("<H", master, 82 + 32 * row + 20, flag)
    return bytes(master)


def baby_frames() -> dict:
    """A version-14 skeleton of three two-ball frames: frame 0 in BABY0, frames 1 and 2 in BABY1."""
    pose = struct.pack("<6hH", -11, -12, -13, 21, 22, 23, 7)
    pose += struct.pack("<3h2H", -8, 4, -1, 9, 10) + struct.pack("<3h2H", 3, -6, 7, 121, 0xffff) + bytes(2)
    header = bytearray(0xd70 + 4 * 3)
    struct.pack_into("<4H", header, 0, 0xd70, 14, 14, 2)
    struct.pack_into("<I", header, 12, 3)
    struct.pack_into("<2H", header, 38, 12, 20)
    struct.pack_into("<3h", header, 0x1b6, 2, 1, 3)
    struct.pack_into("<3I", header, 0xd70, 6, 6, 6 + len(pose))
    return {("BHD", "BABY"): bytes(header), ("BDT", "BABY0"): struct.pack("<IH", 6 + len(pose), 14) + pose,
            ("BDT", "BABY1"): struct.pack("<IH", 6 + 2 * len(pose), 14) + pose * 2}


def house_actions():
    """Yield script state, requested pose and action from the same frame groups the house prepares."""
    rows = list(with_crib(ACTIONS + REACH))
    for _, action, start, end, *_ in (*IDLE_GROUPS, *CHAIR_GROUPS):
        if action is None or not any(row[0] == action for row in rows):
            # Each missing action gets one frame. A transition has its own ID and the transition flag.
            rows.append((action or 3000 + len(rows), 1, start, end, int(action is None), [START, 1, END]))
    files = {("SCP", "BABY"): baby_script(rows), **baby_frames()}
    module = SimpleNamespace(resources=(), get=lambda kind, name: files[kind, name])
    entries = [entry_animation(module, descriptors(), index, 0, pose_variant=0, include_held=True,
                               include_crib=True, include_chair=True, include_reach=True) for index in range(3)]
    for entry in entries:
        candidate = entry["candidates"][0]
        state = candidate["states"][1]
        yield state, 0, entry["action"]
        yield state, 1, candidate["initialPickupAction"]

    # Entry zero sits in the same pose as the planner after landing. Its lift doubles as the
    # pickup from the held loop or an interrupted landing.
    first = entries[0]["candidates"][0]
    yield PLANNER_STATES[0], 0, entries[0]["action"]
    lifts = {prefix: action for prefix, action, _, end, *_ in (*CRIB_GROUPS, *CHAIR_GROUPS) if end == 6}
    lifts["held-reference-"] = first["initialPickupAction"]
    repickup = lifts[first["stateSixPickup"]]
    for state in LANDING_STATES:
        yield state, 1, repickup
    for key in ("cribGroups", "chairGroups", "reachGroups"):
        for group in first[key].values():
            yield group["states"][1], 1, lifts[group["pickup"]]

    # Other actions share these lifts while crawling, walking, playing and dancing.
    by_state = {start: action for _, action, start, end, *_ in IDLE_GROUPS if end == 6}
    by_state.update({3: repickup, 23: lifts[WALK_LIFT]})
    by_state.update({start: action for _, action, start, end, *_ in (*CRIB_GROUPS, *CHAIR_GROUPS) if end == 6})
    by_state.update({start: action for action, start, end in STAND_ACTIONS if end == 6})
    yield WALK_STATE, 1, lifts[WALK_LIFT]
    yield 47, 1, by_state[47]
    for state, base in LIFT_STATES.items():
        yield state, 1, by_state[base]


class GoalPlannerFrameTests(unittest.TestCase):
    def test_a_second_lift_uses_the_nearer_state_and_favors_held_at_the_midpoint(self):
        for length, early in ((20, 9), (21, 10), (23, 11), (26, 12)):
            choices = [interrupted_lift(54, 17, shown, length) for shown in range(1, length + 1)]
            self.assertEqual(choices, [54] * early + [17] * (length - early))

    def test_a_pickup_can_switch_between_lifts_in_either_direction(self):
        groups = {"sit": {"states": (4, 6)}, "low": {"states": (2, 6)}, "back": {"states": (23, 6)},
                  "take": {"states": (7, 9)}, "return": {"states": (9, 7)}, "fall": {"states": (33, 48)},
                  "stay": {"states": (7, 4)}, "held": {"states": (62, 6)}}
        self.assertEqual(transition_pickups(groups, "default"), {
            "sit": ("sit", "default"), "low": ("low", "default"), "back": ("back", "default"),
            "take": ("sit", "low"), "return": ("low", "sit"), "fall": ("default", "back")})
        del groups["back"]
        self.assertNotIn("fall", transition_pickups(groups, "default"))

    def test_generated_actions_match_the_core_pose_selector(self):
        # GetNearestActionForCorePose (0x5942ad), checked independently by check_original_pickups.
        sitting = {2: 1, 3: 2, 4: 3, 24: 2}
        lifts = {17: (3, 6, 16, 24, 30, 52, 55, 62),
                 18: (4, 5, 7, 8, 17, 18, 19, 20, 21, 28, 31, 40, 53, 59),
                 54: (2, 9, 10, 11, 12, 14, 22, 29, 37, 38, 39, 54),
                 290: (23, 26, 48, 49, 61), 429: (27, 41, 50, 58), 442: (42, 43, 44, 45, 46), 502: (47, 64, 65, 66)}
        wanted = {(state, 0, action) for state, action in sitting.items()}
        wanted.update((state, 1, action) for action, states in lifts.items() for state in states)
        self.assertEqual(set(house_actions()), wanted)

    def held(self, actions=ACTIONS, **options) -> dict:
        with TemporaryDirectory() as temp:
            path = Path(temp) / "BabyzRez.dll"
            path.write_bytes(resource_pe({("SCP", "BABY"): baby_script(actions), **baby_frames()})[0])
            entry = entry_animation(PeFile(path), descriptors(), 0, 0, pose_variant=0, include_held=True, **options)
        candidate = entry["candidates"][0]
        return {"ids": candidate["heldIds"], "frames": [frame for frame, _ in candidate["heldFrames"]],
                "cues": candidate["heldCueMasks"], "reach": candidate.get("reachGroups")}

    def test_landing_is_followed_by_the_transition_from_state_3_and_the_first_script_of_action_2(self):
        held = self.held()
        self.assertEqual(held["ids"], ["held-reference-0", "held-reference-1", "held-still-0", "held-moving-0",
                                       "landing-0", "landing-1", "planner-0", "planner-1", "planner-2", "planner-3"])
        # Action 286 plays frames 0 to 2, then action 2 its first script's frame 1.
        self.assertEqual(held["frames"][-4:], [0, 1, 2, 1])
        self.assertEqual(held["cues"][-4:], [0, 0, 0, 0])

    def test_without_a_flagged_transition_the_page_keeps_only_the_landing(self):
        actions = tuple(row[:4] + (0,) + row[5:] if row[2:4] == (3, 24) else row for row in ACTIONS)
        self.assertEqual(self.held(actions)["ids"][-2:], ["landing-0", "landing-1"])

    def test_transition_table_and_script_variants(self):
        master = ScpFile(baby_script(), command_table(descriptors()))
        self.assertEqual(transition_action(master, 3, 24), 286)
        self.assertIsNone(transition_action(master, 3, 6))
        sources = [("BABY", master)]
        # Without a variant a two-script action is refused, and a variant selects one script.
        self.assertEqual(held_motion_prefix(2, sources, end_state=24), ([], False))
        self.assertEqual(held_motion_prefix(2, sources, end_state=24, variant=1), ([(2, 0, False)], True))
        self.assertEqual(held_motion_prefix(2, sources, end_state=24, variant=2), ([], False))
        self.assertEqual(held_motion_prefix(2, sources, start_state=3, end_state=24, variant=0), ([], False))

    def test_reach_follows_the_goal_frames_with_its_transitions_and_action_372(self):
        held = self.held(ACTIONS + REACH, include_reach=True)
        self.assertEqual(held["ids"][10:], ["reach-24-3-0", "reach-3-30-0", "reach-0", "reach-1", "reach-2",
                                            "reach-30-3-0"])
        # Transition 287 plays frame 2, 371 frame 1, 372 frames 0 to 2 and 373 frame 0.
        self.assertEqual(held["frames"][10:], [2, 1, 0, 1, 2, 0])
        # Every reach frame is picked up with action 17, as the landing's are.
        self.assertEqual(held["reach"], {prefix: {"states": states, "pickup": "held-reference-"} for prefix, states in
                                         (("reach-24-3-", (24, 3)), ("reach-3-30-", (3, 30)), ("reach-", (30, 30)),
                                          ("reach-30-3-", (30, 3)))})

    def test_the_reach_needs_the_option_every_group_and_the_goal_frames(self):
        self.assertIsNone(self.held(ACTIONS + REACH)["reach"])
        # Without the transition from state 30 back to state 3 no reach group joins.
        held = self.held(ACTIONS + REACH[:-1], include_reach=True)
        self.assertIsNone(held["reach"])
        self.assertEqual(held["ids"][-1], "planner-3")
        # Without the goal's frames, which the reach starts from, neither.
        actions = tuple(row[:4] + (0,) + row[5:] if row[2:4] == (3, 24) else row for row in ACTIONS + REACH)
        self.assertIsNone(self.held(actions, include_reach=True)["reach"])

    def test_a_page_with_the_crib_reaches_from_state_24_behind_the_crib_transition(self):
        held = self.held(with_crib(ACTIONS + REACH), include_crib=True, include_reach=True)
        self.assertIn("crib-24-3-0", held["ids"])
        self.assertNotIn("reach-24-3-0", held["ids"])
        self.assertEqual(held["ids"][-5:], ["reach-3-30-0", "reach-0", "reach-1", "reach-2", "reach-30-3-0"])
        self.assertEqual(set(held["reach"]), {"reach-3-30-", "reach-", "reach-30-3-"})


if __name__ == "__main__":
    unittest.main()
