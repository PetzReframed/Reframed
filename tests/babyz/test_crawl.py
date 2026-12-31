"""The idle goal's crawl as the preparer reads it, on authored scripts and frames (babyz/autonomous-play.md#the-crawl):
the groups of the transitions to state 5 and back and of action 15's scripts, the fudgers' aim that draws nothing, the
frames of a frame list, the poses of all the frames a pose view shows, which the page draws live
(babyz/live-drawing.md#on-the-pages), the Nursery page's option that leaves the crawl out and the pose views that leave
it out because they keep the prepared frames.
Run with `python -m unittest tests.babyz.test_crawl`; no installation is read."""
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError, PeFile
from server.petz.scp import Action, Instruction, Script
from tests.babyz.test_goal_planner import baby_frames
from tests.babyz.test_nursery_inventory import backdrop
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.entry_animation import (DROP_ACTIONS, DROP_STATES, GRAB_GROUPS, HOLD_ACTIONS, HOLD_STATES, HOLD_TRANSITIONS,
                                        PICK_ACTIONS, block_groups, candidate_poses, chair_frames, crawl_groups, drum_groups, frame_poses,
                                        held_motion_prefix, hold_groups, piano_groups, pick_groups, spin_groups, swat_groups, tickle_groups,
                                        standing_script, target_crawl_groups, walk_groups)
from tools.babyz.nursery_browser import main as nursery_page, write_browser_preview
from tools.babyz.pose_preview import entry_pose_view


def script(offset, *ops):
    items = (("startPos", ()), *ops, ("endPos", ()))
    return Script(offset, 0, tuple(Instruction(i, None, name, args) for i, (name, args) in enumerate(items)))


def crawl_master(second=(10, 11)):
    """A master script with the crawl as the original's holds it: transition 14 from state 4 to 5, action 15 in state 5,
    whose three scripts switch the fudgers' aim on and show their frames, cue 24 before the last, the second script
    showing `second` first, and transition 16 back to state 4. The third script also switches the aim off."""
    aim = ("enableFudgeAim1", (0,))
    scripts = {0: script(0, ("sequence2", (1, 2))),
               1: script(1, aim, ("sequence2", (10, 11)), ("cueCode1", (24,)), ("frame", (12,))),
               2: script(2, aim, ("sequence2", second), ("cueCode1", (24,)), ("frame", (12,))),
               3: script(3, aim, ("sequence2", (20, 21)), ("cueCode1", (24,)), ("frame", (22,)),
                         ("disableFudgeAim1", (0,))),
               4: script(4, ("frame", (30,)))}
    return SimpleNamespace(scripts=scripts, actions={
        14: Action(14, 4, 5, (0, 0, 1), (0,)), 15: Action(15, 5, 5, (0, 0, 0), (1, 2, 3)),
        16: Action(16, 5, 4, (0, 0, 1), (4,))})


class CrawlGroupTests(unittest.TestCase):
    def test_the_crawl_plays_action_15_behind_transitions_14_and_16(self):
        master = crawl_master()
        groups, scripts = crawl_groups([("BABY", master)], master)
        self.assertEqual([(prefix, start, end, [frame for frame, *_ in frames])
                          for prefix, start, end, frames in groups],
                         [("idle-4-5-", 4, 5, [1, 2]), ("idle-crawl-0-", 5, 5, [10, 11, 12]),
                          ("idle-crawl-2-", 5, 5, [20, 21, 22]), ("idle-5-4-", 5, 4, [30])])
        # Cue 24, the movement sound's, sets its bit on the frame after it.
        self.assertEqual([[mask for _, mask, *_ in frames] for *_, frames in groups[1:3]], [[0, 0, 1 << 24]] * 2)
        # The first two scripts show the same frames and share their group, so that ScriptRand draws from three.
        self.assertEqual(scripts, {"15": ["idle-crawl-0-", "idle-crawl-0-", "idle-crawl-2-"]})

    def test_the_fudgers_aim_draws_nothing_and_stops_a_script_read_without_it(self):
        sources = [("BABY", crawl_master())]
        self.assertEqual(held_motion_prefix(15, sources, start_state=5, end_state=5, variant=2), ([], False))
        self.assertEqual(held_motion_prefix(15, sources, start_state=5, end_state=5, variant=2, aims=True),
                         ([(20, 0, False), (21, 0, False), (22, 1 << 24, False)], True))

    def test_the_crawl_needs_three_scripts_the_second_like_the_first_and_both_transitions(self):
        # The second script shows other frames than the first.
        master = crawl_master(second=(10, 10))
        self.assertEqual(crawl_groups([("BABY", master)], master), ([], {}))
        # Action 15 has two scripts.
        master = crawl_master()
        master.actions[15] = Action(15, 5, 5, (0, 0, 0), (1, 3))
        self.assertEqual(crawl_groups([("BABY", master)], master), ([], {}))
        # No transition takes the baby back to state 4.
        master = crawl_master()
        del master.actions[16]
        self.assertEqual(crawl_groups([("BABY", master)], master), ([], {}))
        # The master and the child both define action 15.
        master = crawl_master()
        self.assertEqual(crawl_groups([("BABY", master), ("CU", crawl_master())], master), ([], {}))


class CandidatePoseTests(unittest.TestCase):
    def test_a_candidate_gives_the_pose_of_every_frame_it_shows_once(self):
        # The entry's frames, one of which it shows twice, and the frames of the groups the page holds besides.
        candidate = {"frames": [5, 6, 5], "poses": ["pose 5", "pose 6", "pose 5"],
                     "heldFrames": [(1, "pose 1"), (6, "pose 6"), (2, "pose 2")]}
        self.assertEqual(candidate_poses(candidate), {5: "pose 5", 6: "pose 6", 1: "pose 1", 2: "pose 2"})
        # An entry that holds no other group.
        del candidate["heldFrames"]
        self.assertEqual(candidate_poses(candidate), {5: "pose 5", 6: "pose 6"})


def tickle_master():
    """A master script with the tickle as the original's holds it: actions 686, 683 and 689 in states 69, 67 and 70,
    each showing a frame, cue 24 and two more frames, and a transition from state 3 to each state and back."""
    rows = {686: (69, 69, 0), 683: (67, 67, 0), 689: (70, 70, 0), 685: (3, 69, 1), 687: (69, 3, 1), 682: (3, 67, 1),
            684: (67, 3, 1), 688: (3, 70, 1), 690: (70, 3, 1)}
    scripts = {}
    for index, (action_id, (_, _, transition)) in enumerate(rows.items()):
        first = action_id * 10
        scripts[index] = (script(index, ("frame", (first,))) if transition else
                          script(index, ("frame", (first,)), ("cueCode1", (24,)), ("sequence2", (first + 1, first + 2))))
    return SimpleNamespace(scripts=scripts, actions={
        action_id: Action(action_id, start, end, (0, 0, transition), (index,))
        for index, (action_id, (start, end, transition)) in enumerate(rows.items())})


class TickleGroupTests(unittest.TestCase):
    def test_each_tickle_action_plays_behind_the_transition_from_state_3_and_before_the_one_back(self):
        master = tickle_master()
        groups, actions = tickle_groups([("BABY", master)], master)
        self.assertEqual([(prefix, start, end, [frame for frame, *_ in frames])
                          for prefix, start, end, frames in groups],
                         [("tickle-686-", 69, 69, [6860, 6861, 6862]), ("tickle-3-69-", 3, 69, [6850]),
                          ("tickle-69-3-", 69, 3, [6870]), ("tickle-683-", 67, 67, [6830, 6831, 6832]),
                          ("tickle-3-67-", 3, 67, [6820]), ("tickle-67-3-", 67, 3, [6840]),
                          ("tickle-689-", 70, 70, [6890, 6891, 6892]), ("tickle-3-70-", 3, 70, [6880]),
                          ("tickle-70-3-", 70, 3, [6900])])
        self.assertEqual(actions, {"686": "tickle-686-", "683": "tickle-683-", "689": "tickle-689-"})
        # Cue 24, the movement sound's, sets its bit on the frame after it.
        self.assertEqual([mask for _, mask, *_ in groups[0][3]], [0, 1 << 24, 0])
        # A transition the scripts lack leaves the tickle out.
        del master.actions[690]
        self.assertEqual(tickle_groups([("BABY", master)], master), ([], {}))


def spin_master():
    """A master script with the spins as the original's holds them: actions 363 and 364 in state 4, each showing
    frames, cue 24, the rotation's aim switched on and the pivot ball set, more frames, the aim switched off, cue 24
    and its last frames."""
    def spin(offset, first, pivot):
        return script(offset, ("sequence2", (first, first + 1)), ("cueCode1", (24,)), ("enableFudgeAim1", (0,)),
                      ("setRotationPivotBall1", (pivot,)), ("sequence2", (first + 2, first + 3)),
                      ("disableFudgeAim1", (0,)), ("cueCode1", (24,)), ("frame", (first + 4,)))
    return SimpleNamespace(scripts={0: spin(0, 40, 71), 1: spin(1, 50, 72)}, actions={
        363: Action(363, 4, 4, (0, 0, 0), (0,)), 364: Action(364, 4, 4, (0, 0, 0), (1,))})


class SpinGroupTests(unittest.TestCase):
    def test_each_spin_gives_its_frames_and_the_frames_its_aim_and_pivot_commands_come_before(self):
        groups, spins = spin_groups([("BABY", spin_master())])
        self.assertEqual([(prefix, start, end, [frame for frame, *_ in frames])
                          for prefix, start, end, frames in groups],
                         [("spin-363-", 4, 4, [40, 41, 42, 43, 44]), ("spin-364-", 4, 4, [50, 51, 52, 53, 54])])
        # Cue 24 sets its bit on the frame after it.
        self.assertEqual([[mask for _, mask, *_ in frames] for *_, frames in groups],
                         [[0, 0, 1 << 24, 0, 1 << 24]] * 2)
        self.assertEqual(spins, {"363": {"group": "spin-363-", "aim": [2, 4], "pivot": [2, 71]},
                                 "364": {"group": "spin-364-", "aim": [2, 4], "pivot": [2, 72]}})

    def test_a_spin_needs_its_aim_its_pivot_state_4_and_no_other_command(self):
        # Action 364 is missing.
        master = spin_master()
        del master.actions[364]
        self.assertEqual(spin_groups([("BABY", master)]), ([], {}))
        # A spin plays in another state.
        master = spin_master()
        master.actions[363] = Action(363, 3, 3, (0, 0, 0), (0,))
        self.assertEqual(spin_groups([("BABY", master)]), ([], {}))
        # A script sets no pivot, never switches the aim off, or holds a command the page does not play.
        for ops in ((("enableFudgeAim1", (0,)), ("frame", (1,)), ("disableFudgeAim1", (0,))),
                    (("enableFudgeAim1", (0,)), ("setRotationPivotBall1", (71,)), ("frame", (1,))),
                    (("enableFudgeAim1", (0,)), ("setRotationPivotBall1", (71,)), ("frame", (1,)),
                     ("disableFudgeAim1", (0,)), ("soundPlay1", (5,)))):
            master = spin_master()
            master.scripts[0] = script(0, *ops)
            with self.subTest(ops=ops):
                self.assertEqual(spin_groups([("BABY", master)]), ([], {}))
        # The master and the child both define a spin.
        self.assertEqual(spin_groups([("BABY", spin_master()), ("CU", spin_master())]), ([], {}))


def walk_master():
    """A master script with the walk as the original's holds it: action 432 in state 26, whose two scripts show
    frames, switch the rotation's aim on, cue 24, more frames, cue 24, the aim switched off and their last frame, and
    the transitions between states 3, 4, 23 and 26 that lead to it and back, one frame each, the action ID times
    10."""
    def lap(offset, first):
        return script(offset, ("frame", (first,)), ("enableFudgeAim1", (0,)), ("cueCode1", (24,)),
                      ("sequence2", (first + 1, first + 2)), ("cueCode1", (24,)), ("disableFudgeAim1", (0,)),
                      ("frame", (first + 3,)))
    rows = {377: (3, 23), 284: (4, 23), 335: (23, 26), 337: (26, 23), 282: (23, 4)}
    scripts = {index: script(index, ("frame", (action_id * 10,))) for index, action_id in enumerate(rows)}
    actions = {action_id: Action(action_id, start, end, (0, 0, 1), (index,))
               for index, (action_id, (start, end)) in enumerate(rows.items())}
    return SimpleNamespace(scripts={**scripts, 5: lap(5, 60), 6: lap(6, 70)},
                           actions={**actions, 432: Action(432, 26, 26, (0, 0, 0), (5, 6))})


class WalkGroupTests(unittest.TestCase):
    def test_a_standing_attempt_keeps_the_chance_and_layered_sound_at_their_frames(self):
        trial = script(0, ("startBlockChance1", (50,)), ("setFudgerTarget2", (16, 100)), ("endBlock0", ()),
                       ("sequence2", (10, 11)), ("cueCode1", (24,)), ("playAction2", (512, 1)), ("frame", (12,)))
        frames, before = standing_script(trial)
        self.assertEqual(frames, [(10, 0, False, ()), (11, 0, False, ()), (12, 1 << 24, False, ())])
        self.assertEqual(before, {0: [["startBlockChance1", 50], ["setFudgerTarget2", 16, 100], ["endBlock0"]],
                                  2: [["playAction2", 512, 1]]})
        for action in (("playAction2", (4, 1)), ("startBlockChance1", (50,))):
            self.assertEqual(standing_script(script(0, action, ("frame", (3,)))), ([], {}))


    def test_the_target_crawls_keep_both_scuffles_and_the_long_stride(self):
        master = crawl_master()
        scuffle = (("startBlockChance1", (50,)), ("soundPlay4", (2445, 2446, 2447, 2448)), ("endBlock0", ()),
                   ("startBlockElse0", ()), ("soundPlay3", (2449, 2450, 2451)), ("endBlock0", ()))
        master.actions[71] = Action(71, 5, 5, (0, 0, 0), (5, 6))
        master.actions[72] = Action(72, 5, 5, (0, 0, 0), (7,))
        for index in (5, 6):
            master.scripts[index] = script(index, ("frame", (index,)), *scuffle, ("frame", (index + 10,)))
        master.scripts[7] = script(7, ("enableFudgeAim1", (0,)), ("frame", (30,)),
                                   ("cueCode1", (24,)), ("frame", (31,)))
        sources = [("BABY", master)]
        groups, variants = target_crawl_groups(sources, master)
        self.assertEqual(variants, {"71": ["crawl-71-0-", "crawl-71-1-"], "72": ["crawl-72-"]})
        self.assertEqual([frames for *_, frames in groups],
                         [[(5, 0, False, ()), (15, 0, True, ())], [(6, 0, False, ()), (16, 0, True, ())],
                          [(30, 0, False, ()), (31, 1 << 24, False, ())]])
        # An unsupported command in the second variant must not leave an incomplete choice.
        master.scripts[6] = script(6, ("frame", (6,)), ("lookAtUser0", ()))
        self.assertEqual(target_crawl_groups(sources, master), ([], {}))

    def test_the_walk_plays_each_script_of_action_432_behind_the_transitions_through_state_23(self):
        master = walk_master()
        groups, scripts = walk_groups([("BABY", master)], master)
        self.assertEqual([(prefix, start, end, [frame for frame, *_ in frames])
                          for prefix, start, end, frames in groups],
                         [("walk-3-23-", 3, 23, [3770]), ("walk-4-23-", 4, 23, [2840]), ("walk-23-26-", 23, 26, [3350]),
                          ("walk-26-23-", 26, 23, [3370]), ("walk-23-4-", 23, 4, [2820]),
                          ("walk-432-0-", 26, 26, [60, 61, 62, 63]), ("walk-432-1-", 26, 26, [70, 71, 72, 73])])
        # Each script switches the aim on before its second frame and off before its fourth, and cue 24 sets its bit
        # on the frame after it.
        self.assertEqual(scripts, [{"group": "walk-432-0-", "aim": [1, 3]}, {"group": "walk-432-1-", "aim": [1, 3]}])
        self.assertEqual([[mask for _, mask, *_ in frames] for *_, frames in groups[5:]],
                         [[0, 1 << 24, 0, 1 << 24]] * 2)

    def test_the_walk_needs_every_transition_state_26_its_aim_and_no_other_command(self):
        # A transition is missing.
        master = walk_master()
        del master.actions[337]
        self.assertEqual(walk_groups([("BABY", master)], master), ([], []))
        # Action 432 plays in another state.
        master = walk_master()
        master.actions[432] = Action(432, 4, 4, (0, 0, 0), (5, 6))
        self.assertEqual(walk_groups([("BABY", master)], master), ([], []))
        # A script never switches the aim on, sets a pivot, or holds a command the page does not play.
        for ops in ((("frame", (1,)),),
                    (("enableFudgeAim1", (0,)), ("setRotationPivotBall1", (71,)), ("frame", (1,)),
                     ("disableFudgeAim1", (0,))),
                    (("enableFudgeAim1", (0,)), ("frame", (1,)), ("disableFudgeAim1", (0,)), ("soundPlay1", (5,)))):
            master = walk_master()
            master.scripts[6] = script(6, *ops)
            with self.subTest(ops=ops):
                self.assertEqual(walk_groups([("BABY", master)], master), ([], []))
        # The master and the child both define the action.
        master = walk_master()
        self.assertEqual(walk_groups([("BABY", master), ("CU", walk_master())], master), ([], []))


PICK_ENDS = {247: 17, 250: 20, 253: 18, 256: 21, 259: 19}


def pick_master():
    """A master script with the pick-up as the original's holds it: five actions from state 4, each to a state of its
    own, whose script shows two frames, cue 2, a frame, cue 0, a frame, cue 3 and its last frame, from the action ID
    times 10, and the transition from each of those states back to state 4, one frame, two IDs on."""
    scripts, actions = {}, {}
    for index, (action_id, end) in enumerate(PICK_ENDS.items()):
        first = action_id * 10
        scripts[2 * index] = script(2 * index, ("sequence2", (first, first + 1)), ("cueCode1", (2,)),
                                    ("frame", (first + 2,)), ("cueCode1", (0,)), ("frame", (first + 3,)),
                                    ("cueCode1", (3,)), ("frame", (first + 4,)))
        scripts[2 * index + 1] = script(2 * index + 1, ("frame", (first + 20,)))
        actions[action_id] = Action(action_id, 4, end, (0, 0, 1), (2 * index,))
        actions[action_id + 2] = Action(action_id + 2, end, 4, (0, 0, 1), (2 * index + 1,))
    return SimpleNamespace(scripts=scripts, actions=actions)


def swat_master():
    """A master script with the swat as the original's holds it: transition 420 from state 4 to 40, action 421 in
    state 40, action 422 there, which shows a frame, plays layered action 109 at a chance of 30, shows two frames,
    cue 6 and its last frame, and transition 423 back to state 4."""
    scripts = {0: script(0, ("frame", (4200,))), 1: script(1, ("sequence2", (80, 81))),
               2: script(2, ("frame", (90,)), ("startBlockChance1", (30,)), ("playLayeredAction3", (109, 1, 0)),
                         ("endBlock0", ()), ("sequence2", (91, 92)), ("cueCode1", (6,)), ("frame", (93,))),
               3: script(3, ("frame", (4230,)))}
    return SimpleNamespace(scripts=scripts, actions={
        420: Action(420, 4, 40, (0, 0, 1), (0,)), 421: Action(421, 40, 40, (0, 0, 0), (1,)),
        422: Action(422, 40, 40, (0, 0, 0), (2,)), 423: Action(423, 40, 4, (0, 0, 1), (3,))})


class PlayGroupTests(unittest.TestCase):
    def test_the_pick_up_plays_each_of_its_actions_and_the_transition_back_to_state_4(self):
        master = pick_master()
        groups, scripts = pick_groups([("BABY", master)], master)
        expected = []
        for action_id, end in PICK_ENDS.items():
            first = action_id * 10
            expected += [(f"pick-{action_id}-", 4, end, list(range(first, first + 5))),
                         (f"pick-{end}-4-", end, 4, [first + 20])]
        self.assertEqual([(prefix, start, end, [frame for frame, *_ in frames])
                          for prefix, start, end, frames in groups], expected)
        self.assertEqual(scripts, {str(action_id): prefix for action_id, prefix in PICK_ACTIONS.items()})
        # Cues 2, 0 and 3 each set their bit on the frame after them.
        self.assertEqual([[mask for _, mask, *_ in frames] for *_, frames in groups[::2]],
                         [[0, 0, 1 << 2, 1 << 0, 1 << 3]] * 5)

    def test_the_pick_up_needs_every_action_from_state_4_its_cues_and_the_transitions_back(self):
        # A transition back is missing.
        master = pick_master()
        del master.actions[255]
        self.assertEqual(pick_groups([("BABY", master)], master), ([], {}))
        # An action starts in another state.
        master = pick_master()
        master.actions[250] = Action(250, 3, 20, (0, 0, 1), (2,))
        self.assertEqual(pick_groups([("BABY", master)], master), ([], {}))
        # An action lacks cue 3, or holds a command the page does not play.
        for ops in ((("frame", (1,)), ("cueCode1", (2,)), ("frame", (2,))),
                    (("frame", (1,)), ("cueCode1", (2,)), ("lookForward0", ()), ("cueCode1", (3,)), ("frame", (2,)))):
            master = pick_master()
            master.scripts[0] = script(0, *ops)
            with self.subTest(ops=ops):
                self.assertEqual(pick_groups([("BABY", master)], master), ([], {}))

    def test_the_swat_plays_actions_422_and_421_behind_the_transitions_to_state_40(self):
        master = swat_master()
        groups, scripts = swat_groups([("BABY", master)], master)
        self.assertEqual([(prefix, start, end, [frame for frame, *_ in frames])
                          for prefix, start, end, frames in groups],
                         [("swat-4-40-", 4, 40, [4200]), ("swat-421-", 40, 40, [80, 81]), ("swat-40-4-", 40, 4, [4230]),
                          ("swat-422-", 40, 40, [90, 91, 92, 93])])
        # The block comes before the second frame of action 422, and cue 6 sets its bit on the last.
        self.assertEqual(scripts, {"group": "swat-422-", "again": "swat-421-",
                                   "block": {"frame": 1, "chance": 30, "action": 109, "count": 1}})
        self.assertEqual([mask for _, mask, *_ in groups[3][3]], [0, 0, 0, 1 << 6])

    def test_the_swat_needs_its_transitions_state_40_cue_6_and_no_other_block(self):
        # A transition is missing.
        master = swat_master()
        del master.actions[423]
        self.assertEqual(swat_groups([("BABY", master)], master), ([], {}))
        # Action 422 plays in another state.
        master = swat_master()
        master.actions[422] = Action(422, 4, 4, (0, 0, 0), (2,))
        self.assertEqual(swat_groups([("BABY", master)], master), ([], {}))
        # Its script lacks cue 6, holds another block or a command the page does not play.
        for ops in ((("sequence2", (90, 93)),),
                    (("frame", (90,)), ("startBlockChance1", (30,)), ("frame", (91,)), ("endBlock0", ()),
                     ("cueCode1", (6,)), ("frame", (93,))),
                    (("frame", (90,)), ("soundPlay1", (5,)), ("cueCode1", (6,)), ("frame", (93,)))):
            master = swat_master()
            master.scripts[2] = script(2, *ops)
            with self.subTest(ops=ops):
                self.assertEqual(swat_groups([("BABY", master)], master), ([], {}))


def hold_master():
    """A master script with the pick-up (pick_master) and the play with a held toy as the original's holds it: the
    transition from each end state of the pick-up to state 7 and those between the states of the held toy's actions,
    one frame each, the six actions the metascripts play and the throw's action 392, each showing two frames, actions
    602 and 392 with cue 3 between them, and the five drops, which show a frame, cue 2, a frame, cue 6, a frame, cue 3
    and their last frame. Transition 59 to 7 aims two fudgers first, and actions 56 and 392 play a layered action."""
    master = pick_master()
    index, frame = len(master.scripts), 9000

    def add(action_id, start, end, transition, *ops):
        nonlocal index
        master.scripts[index] = script(index, *ops)
        master.actions[action_id] = Action(action_id, start, end, (0, 0, transition), (index,))
        index += 1

    for number, (start, end) in enumerate([*((end, 7) for end in PICK_ENDS.values()), *HOLD_TRANSITIONS]):
        aims = (("setFudgerTarget2", (3, 25)), ("setFudgerTarget2", (4, -7))) if (start, end) == (59, 7) else ()
        add(700 + number, start, end, 1, *aims, ("frame", (frame + number,)))
    for action_id, (start, end) in HOLD_STATES.items():
        first = action_id * 10
        layer = (("playLayeredAction3", (109, 1, 0)),) if action_id in (56, 392) else ()
        cue = (("cueCode1", (3,)),) if action_id in (602, 392) else ()
        add(action_id, start, end, 0, ("frame", (first,)), *layer, *cue, ("frame", (first + 1,)))
    for action_id, (start, end) in DROP_STATES.items():
        first = action_id * 10
        add(action_id, start, end, 0, ("frame", (first,)), ("cueCode1", (2,)), ("frame", (first + 1,)),
            ("cueCode1", (6,)), ("frame", (first + 2,)), ("cueCode1", (3,)), ("frame", (first + 3,)))
    return master


class HoldGroupTests(unittest.TestCase):
    def test_a_piano_solo_needs_both_transitions_and_a_key_cue_on_every_hit(self):
        master = SimpleNamespace(header_words=(0,), actions={}, scripts={})

        def add(action, start, end, *ops):
            master.actions[action] = Action(action, start, end, (0, 0, 1), (action,))
            master.scripts[action] = script(action, *ops)

        for action, start, end in ((515, 4, 53), (519, 53, 4), (516, 53, 53)):
            add(action, start, end, ("frame", (1,)))
        for action in (505, 517, 518):
            add(action, 53, 53, ("frame", (2,)), ("startBlockChance1", (50,)),
                ("cueCode1", (24,)), ("endBlock0", ()), ("cueCode1", (6,)), ("frame", (3,)))
        for action in range(545, 549):
            add(action, 0, 0, ("playAction2", (505, 1)))
        args = [("BABY", master)], master
        groups, scripts, names, commands = piano_groups(*args)
        self.assertEqual(set(scripts), {"545", "546", "547", "548"})
        self.assertEqual(names["516"], "piano-516-")
        self.assertEqual([(frame, mask) for *_, frames in groups for frame, mask, *_ in frames if mask],
                         [(3, 64)] * 3)
        self.assertEqual(commands, {f"{n}-0": [(1, "cue24", 50)] for n in (505, 517, 518)})
        for action in (515, 519, 505, 517, 518, 548):
            with self.subTest(action=action):
                previous = master.scripts[action]
                master.scripts[action] = script(action, ("frame", (1,))) if action in (505, 517, 518) else script(action)
                self.assertEqual(piano_groups(*args), ([], {}, {}, {}))
                master.scripts[action] = previous
        add(517, 53, 53, ("startBlockChance1", (50,)), ("cueCode1", (6,)), ("frame", (2,)))
        self.assertEqual(piano_groups(*args), ([], {}, {}, {}))

    def test_only_a_complete_drum_approach_can_start_the_strikes(self):
        master = SimpleNamespace(header_words=(0,), actions={}, scripts={})
        for n in (537, 540, 544, 546, 547):
            master.actions[n] = Action(n, 0, 0, (0, 0, 1), (n,))
            master.scripts[n] = script(n, ("playAction2", (528, 1)))
        for n in (528, 529, 530):
            master.actions[n] = Action(n, 55, 55, (0, 0, 1), (n,))
            master.scripts[n] = script(n, ("cueCode1", (6,)), ("frame", (n,)))
        master.actions[539] = Action(539, 4, 3, (0, 0, 1), (539,))
        args = [("BABY", master)], master
        aim = ("enableFudgeAim1", (0,))
        align = ("alignBallToPtGo0", ())
        after = ("frame", (3,))
        for tail in ((), (aim,), (align, after), (aim, align), (aim, after, align)):
            master.scripts[539] = script(539, ("frame", (2,)), *tail)
            self.assertEqual(drum_groups(*args), ([], {}, {}, None))
        master.scripts[539] = script(539, ("frame", (2,)), aim, align, after)
        groups, scripts, names, at = drum_groups(*args)
        self.assertEqual((at, groups[-1][:3]), (1, ("drum-dock-", 4, 3)))
        self.assertEqual(names["530"], "drum-530-")
        self.assertIn("544", scripts)
        master.scripts[528] = script(528, after)
        self.assertEqual(drum_groups(*args), ([], {}, {}, None))

    def test_a_tower_needs_every_hand_transfer_and_reuses_the_music_transitions(self):
        master = SimpleNamespace(header_words=(0,), actions={}, scripts={})

        def add(action, start, end, *ops):
            master.actions[action] = Action(action, start, end, (0, 0, 1), (action,))
            master.scripts[action] = script(action, *ops)

        for action in (552, 553, 554, 556, 557, 558, 281):
            add(action, 22 if action == 281 else 2, 9, ("cueCode1", (2,)), ("frame", (1,)))
        for action in (559, 560, 561, 563, 564, 565):
            add(action, 9, 2, ("cueCode1", (3,)), ("frame", (2,)))
        for action, start, end in ((551, 2, 2), (268, 22, 22), (267, 2, 22), (269, 22, 2)):
            add(action, start, end, ("frame", (3,)))
        for action in (618, 619, 620):
            add(action, 0, 0, ("playAction2", (551, 3)))
        args = [("BABY", master)], master
        groups, actions, scripts = block_groups(*args)
        self.assertEqual(actions["281"], "block-281-")
        self.assertEqual(scripts["620"], [[["playAction2", 551, 3]]])
        transitions = {"music-2-22-", "music-22-2-"}
        self.assertEqual({row[0] for row in groups}, set(actions.values()) | transitions)
        self.assertEqual({row[0] for row in block_groups(*args, transitions)[0]}, set(actions.values()))
        for action in (281, 558, 565, 618, 269):
            with self.subTest(action=action):
                previous = master.scripts[action]
                master.scripts[action] = script(action, ("frame", (4,)))
                if action == 269:
                    master.scripts[action] = script(action)
                self.assertEqual(block_groups(*args), ([], {}, {}))
                master.scripts[action] = previous

    def test_the_grab_plays_cue_two_and_needs_each_transition_from_its_end_state(self):
        master = hold_master()
        master.actions[374] = Action(374, 30, 35, (0, 0, 1), (374,))
        master.scripts[374] = script(374, ("frame", (10,)), ("cueCode1", (2,)), ("frame", (11,)))
        for end in (3, 7, 9, 30):
            master.actions[800 + end] = Action(800 + end, 35, end, (0, 0, 1), (800 + end,))
            master.scripts[800 + end] = script(800 + end, ("frame", (30 + end,)))
        groups = chair_frames([("BABY", master)], master, GRAB_GROUPS, cues=(2,))
        self.assertEqual([(prefix, start, end) for prefix, start, end, _ in groups],
                         [("grab-", 30, 35), ("grab-35-3-", 35, 3), ("grab-35-7-", 35, 7),
                          ("grab-35-9-", 35, 9), ("grab-35-30-", 35, 30)])
        self.assertEqual([(frame, mask) for frame, mask, *_ in groups[0][3]], [(10, 0), (11, 4)])
        del master.actions[807]
        self.assertEqual(chair_frames([("BABY", master)], master, GRAB_GROUPS, cues=(2,)), [])

    def test_the_held_toy_s_groups_are_the_transitions_the_played_actions_and_the_drops(self):
        master = hold_master()
        pick_scripts = pick_groups([("BABY", master)], master)[1]
        groups, actions, drop = hold_groups([("BABY", master)], master, pick_scripts)
        transitions = [*((end, 7) for end in PICK_ENDS.values()), *HOLD_TRANSITIONS]
        expected = [(f"hold-{start}-{end}-", start, end, [9000 + number])
                    for number, (start, end) in enumerate(transitions)]
        expected += [(prefix, *HOLD_STATES[action_id], [action_id * 10, action_id * 10 + 1])
                     for action_id, prefix in HOLD_ACTIONS.items()]
        expected += [(prefix, *DROP_STATES[action_id], list(range(action_id * 10, action_id * 10 + 4)))
                     for action_id, prefix in DROP_ACTIONS.items()]
        self.assertEqual([(prefix, start, end, [frame for frame, *_ in frames])
                          for prefix, start, end, frames in groups], expected)
        self.assertEqual(actions, {str(action_id): prefix for action_id, prefix in HOLD_ACTIONS.items()})
        # BabyStateDropSprite draws from the five drops in this order.
        self.assertEqual(drop, {"actions": [69, 37, 263, 588, 589],
                                "groups": {str(action_id): prefix for action_id, prefix in DROP_ACTIONS.items()}})
        # Cue 3 sets its bit on the last frame of actions 602 and 392, and cues 2, 6 and 3 theirs on a drop's frames.
        masks = {prefix: [mask for _, mask, *_ in frames] for prefix, *_, frames in groups}
        self.assertEqual([masks["hold-602-"], masks["hold-392-"]], [[0, 1 << 3]] * 2)
        self.assertEqual(masks["hold-56-"], [0, 0])
        self.assertEqual([masks[prefix] for prefix in DROP_ACTIONS.values()], [[0, 1 << 2, 1 << 6, 1 << 3]] * 5)

    def test_the_held_toy_needs_the_pick_up_every_group_its_states_and_the_cue_that_lets_go(self):
        master = hold_master()
        pick_scripts = pick_groups([("BABY", master)], master)[1]
        self.assertEqual(hold_groups([("BABY", master)], master, {}), ([], {}, {}))
        # A transition is missing: the one from state 12 back to state 9.
        master = hold_master()
        del master.actions[next(action_id for action_id, action in master.actions.items()
                                if (action.start_state, action.end_state) == (12, 9))]
        self.assertEqual(hold_groups([("BABY", master)], master, pick_scripts), ([], {}, {}))
        # An action plays in another state.
        master = hold_master()
        master.actions[36] = Action(36, 4, 4, (0, 0, 0), master.actions[36].scripts)
        self.assertEqual(hold_groups([("BABY", master)], master, pick_scripts), ([], {}, {}))
        # Action 602, the throw's action 392 or a drop lacks cue 3, or an action holds a command the page does not play.
        for action_id, ops in ((602, (("sequence2", (1, 2)),)), (392, (("sequence2", (1, 2)),)),
                               (588, (("sequence2", (1, 2)),)),
                               (262, (("frame", (1,)), ("lookForward0", ()), ("frame", (2,))))):
            master = hold_master()
            offset = master.actions[action_id].scripts[0]
            master.scripts[offset] = script(offset, *ops)
            with self.subTest(action=action_id):
                self.assertEqual(hold_groups([("BABY", master)], master, pick_scripts), ([], {}, {}))


class FramePoseTests(unittest.TestCase):
    def test_each_frame_is_decoded_from_its_group_and_a_missing_one_is_refused(self):
        # Frame 0 is the first frame of BABY0, frames 1 and 2 the two frames of BABY1, 36 bytes each.
        with TemporaryDirectory() as temp:
            path = Path(temp) / "BabyzRez.dll"
            path.write_bytes(resource_pe(baby_frames())[0])
            module = PeFile(path)
            self.assertEqual([pose["offset"] for pose in frame_poses(module, [2, 0, 1])], [42, 6, 6])
            with self.assertRaises(AssetError):
                frame_poses(module, [3])


class NurseryPageTests(unittest.TestCase):
    def test_the_playable_nursery_holds_the_crawl_unless_told_to_leave_it_out(self):
        # The baby turns back into the room where it crawls out of it, so the page asks its pose view for the crawl by
        # default (babyz/autonomous-play.md#turning-back-into-the-room). A saved room with the Intercom makes the page
        # playable.
        with TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "Babyz.exe").write_bytes(b"authored executable fingerprint input")
            module = root / "Resource/Area/Nursery.env"
            module.parent.mkdir(parents=True)
            module.write_bytes(resource_pe({("BMP", "NURSERY"): backdrop()})[0])
            record = bytearray(736)
            path = rb"\Resource\Toyz\Intercom.toy"
            record[:len(path)] = path
            struct.pack_into("<h", record, 0x20c, 42)
            host = root / "room.lkv"
            host.write_bytes(record)
            with (patch("tools.babyz.nursery_browser.STARTUP_PROPS", ()),
                  patch("tools.babyz.nursery_browser.entry_center_overlay", return_value=""),
                  patch("tools.babyz.nursery_browser.entry_pose_view", return_value="") as pose_view,
                  patch("tools.babyz.nursery_browser.movable_toy_view", return_value='<g id="intercom"/>'),
                  patch("tools.babyz.nursery_browser.saved_toy_bottom", return_value=0)):
                write_browser_preview(root, root / "default.html", toy_placements=host)
                write_browser_preview(root, root / "sitting.html", toy_placements=host, crawl=False)
        self.assertEqual([call.kwargs["crawl"] for call in pose_view.call_args_list], [True, False])
        # The command line passes its --no-crawl option on, the crawl held by default.
        for options, crawl in (([], True), (["--no-crawl"], False)):
            with (patch("sys.argv", ["nursery_browser", "page.html", "--game-dir", "game", "--play-nursery", *options]),
                  patch("tools.babyz.nursery_browser.write_browser_preview") as write):
                nursery_page()
            self.assertIs(write.call_args.kwargs["crawl"], crawl)

    def test_a_pose_view_that_draws_live_holds_the_crawl_only_for_a_baby_it_draws_live(self):
        # The crawl turns the baby, and the prepared frames exist at turn 0 only. A turned entry, drawn tears and a
        # gaze keep the prepared frames, and so does a saved appearance that the live frames do not convert, so the
        # pose view leaves the crawl out for them. A saved appearance that converts is drawn live as the stock one is,
        # and a view prepared without the live drawing keeps the crawl
        # (babyz/autonomous-play.md#turning-back-into-the-room).
        page = {"room_pose": True, "interactive": True, "crib": True, "reach": True, "live": True, "crawl": True}
        saved = {"saved_appearance": b"[Ballz Info]"}
        cases = (({}, None, True), (saved, None, True), (saved, AssetError("not converted"), False),
                 ({"entry_rotation": 8}, None, False), ({"tear_level": 50}, None, False),
                 ({"look_at_user": True}, None, False), ({"gaze_target": (10, 20)}, None, False),
                 ({"live": False}, None, True), ({"crawl": False}, None, False))
        with TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "Babyz.exe").write_bytes(b"authored executable")
            with (patch("tools.babyz.pose_preview.PeFile") as module,
                  patch("tools.babyz.pose_preview.baby_sections") as sections,
                  patch("tools.babyz.baby_model.baby_form") as form,
                  patch("tools.babyz.pose_preview.entry_animation", side_effect=AssetError("read no further")) as read):
                for options, refusal, crawl in cases:
                    form.reset_mock()
                    form.side_effect = refusal
                    with self.subTest(options=options, refusal=refusal), self.assertRaises(AssetError):
                        entry_pose_view(root, [], 0, 0, 0, blocks=True, **{**page, **options})
                    self.assertIs(read.call_args.kwargs["include_crawl"], crawl)
                    # Both a new and a saved baby can learn to grasp during a live visit.
                    self.assertIs(read.call_args.kwargs["include_grab"], crawl)
                    self.assertIs(read.call_args.kwargs["include_blocks"], crawl and options.get("live", True))
                    # The converter is asked about a saved appearance only, with the sections the baby is drawn from
                    # and no pose.
                    if "saved_appearance" in options:
                        form.assert_called_once_with(module.return_value, [], [], sections.return_value)
                    else:
                        form.assert_not_called()


if __name__ == "__main__":
    unittest.main()
