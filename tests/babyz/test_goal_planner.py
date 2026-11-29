"""Authored checks of the frames the Nursery preparer adds for the goal drawn after a landing.

The rules are described in `babyz/autonomous-play.md`. Run with
`python -m unittest tests.babyz.test_goal_planner`; no installation is read.
"""
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest

from server.petz.assets import PeFile
from server.petz.scp import ScpFile, command_table
from tests.petz.fixtures.resource_pe import resource_pe
from tests.shared.scp_fixture import END, SEQUENCE, START, descriptors, fixture as script_fixture
from tools.babyz.entry_animation import entry_animation, held_motion_prefix, transition_action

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


class GoalPlannerFrameTests(unittest.TestCase):
    def held(self, actions=ACTIONS) -> dict:
        with TemporaryDirectory() as temp:
            path = Path(temp) / "BabyzRez.dll"
            path.write_bytes(resource_pe({("SCP", "BABY"): baby_script(actions), **baby_frames()})[0])
            entry = entry_animation(PeFile(path), descriptors(), 0, 0, pose_variant=0, include_held=True)
        candidate = entry["candidates"][0]
        return {"ids": candidate["heldIds"], "frames": [frame for frame, _ in candidate["heldFrames"]],
                "cues": candidate["heldCueMasks"]}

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


if __name__ == "__main__":
    unittest.main()
