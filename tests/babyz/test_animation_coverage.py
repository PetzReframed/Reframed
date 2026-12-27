"""Measure authored action references without preparing a rendered house."""

from types import SimpleNamespace
import unittest

from server.petz.scp import ScpFile, command_table
from tests.babyz.test_goal_planner import baby_frames, baby_script
from tests.shared.scp_fixture import END, SEQUENCE, START, descriptors
from tools.babyz.animation_coverage import coverage, house_candidate
from tools.babyz.entry_animation import candidate_poses, entry_animation


class AnimationCoverageTests(unittest.TestCase):
    def test_metadata_keeps_entry_and_held_frame_numbers_without_reading_any_animation_group(self):
        files = {("SCP", "BABY"): baby_script(), **baby_frames()}
        module = SimpleNamespace(resources=(), get=lambda kind, name: files[kind, name])
        decoded = entry_animation(module, descriptors(), 0, 0, pose_variant=0, include_held=True)["candidates"][0]
        del files["BDT", "BABY0"], files["BDT", "BABY1"]
        candidate = house_candidate(module, descriptors())
        self.assertEqual(candidate_poses(candidate).keys(), candidate_poses(decoded).keys())
        self.assertEqual(candidate_poses(candidate), {0: None, 1: None, 2: None})
        for key in ("firstGroup", "firstLocalFrame", "heldIds", "heldCueMasks"):
            self.assertEqual(candidate[key], decoded[key])

    def test_shared_frames_and_layer_references_do_not_inflate_the_body_or_count_as_gaps(self):
        master = ScpFile(baby_script((
            (10, 1, 1, 2, 1, [START, SEQUENCE, 9, 3, 9, END]),
            (11, 1, 2, 2, 0, [START, 7, END]),
            (12, 1, 2, 2, 0, [START, 3, END]),
        )), command_table(descriptors()))
        candidate = {
            "frames": [1, 1], "poses": [None, None], "heldFrames": [(2, None), (2, None)],
            "layerPoses": {"22": [(3, (2, 4)), (3, (4,)), (0, ())]}, "facePoses": {"scripts": {8: (3, (5, 1))}},
            "scripts": {"actions": {"10": [[]]}}, "chairScripts": {"actions": {"10": [[]], "11": [[]]}},
        }
        report = coverage(candidate, master, 10)
        self.assertEqual(report["frames"], {"original": 10, "body": 2, "voiceAndGesture": 2, "face": 2,
                                             "referenceOnly": 1, "distinctUsed": 5})
        self.assertEqual(report["master"], {"actions": 3, "scripts": 3})
        self.assertEqual(report["house"], {"metascriptActions": 2, "layerScripts": 3, "faceScripts": 1})
        self.assertEqual(report["masterActionsWithUnpreparedFrames"], 2)
        self.assertEqual(report["largestDirectFrameGaps"], [
            {"action": 10, "states": [1, 2], "transition": True, "missingFrames": 4, "firstMissingFrame": 6},
            {"action": 11, "states": [2, 2], "transition": False, "missingFrames": 1, "firstMissingFrame": 7},
        ])
