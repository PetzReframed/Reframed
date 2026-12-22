"""The baby's layers as the preparer reads them, on authored scripts and frames (babyz/live-drawing.md#the-layers):
the frame a layered script is measured from and the frames it shows, the scripts of the layered groups and of the
mouth's and the brows' layer types, the moves a layer frame adds to the frame it lies on, and the form a page that
draws the baby live carries them in.
Run with `python -m unittest tests.babyz.test_face_layers`; no installation is read."""
import base64
import json
from pathlib import Path
import re
import struct
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest

from server.petz.assets import AssetError, PeFile
from server.petz.scp import Action, Expression, Instruction, Script
from tests.babyz.test_baby_drawing import BALLS, CU, MASTER
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.baby_model import layer_form, layer_frames, pack_layer
from tools.babyz.entry_animation import FACE_LAYERS, face_poses, layer_poses, layered_poses

ROOT = Path(__file__).resolve().parents[2]


def script(*ops):
    """A script that shows the given frames in turn, a command standing among them as (name, *arguments)."""
    items = [("startPos",), *((("frame", op) if type(op) is int else op) for op in ops), ("endPos",)]
    return Script(0, 0, tuple(Instruction(index, None, name, tuple(arguments))
                              for index, (name, *arguments) in enumerate(items)))


def source(actions):
    """A script resource as the preparer reads one: each action's scripts by their place in the script pool."""
    scripts, table = {}, {}
    for action_id, bodies in actions.items():
        offsets = []
        for body in bodies:
            offsets.append(len(scripts))
            scripts[len(scripts)] = body
        table[action_id] = Action(action_id, 0, 0, (), tuple(offsets))
    return SimpleNamespace(actions=table, scripts=scripts)


def face_actions():
    """The actions of FACE_LAYERS as the original's scripts hold them, with shorter frame runs: each script names
    the frame its slot is measured from, the mouth's on slot 1 and the brows' on slot 2. The types the first five do not
    cover show authored frames, 10 * type + 1000 and the two after it."""
    mouth, brows = ("setLayeredBaseFrame2", 4906, 1), ("setLayeredBaseFrame2", 626, 2)
    others = {}
    for base, name in ((mouth, "mouth"), (brows, "brows")):
        for kind, (intro, loop, outro) in FACE_LAYERS[name]["types"].items():
            first = 10 * kind + 1000
            others.update({intro: [script(base, ("sequence2", first, first + 2))], loop: [script(base, first + 2)],
                           outro: [script(base, ("sequence2", first + 2, first))]})
    return {**others, 264: [script(mouth, 4792, 4792)], 345: [script(mouth, 4792, 4792, 4792)],
            338: [script(mouth, ("sequence2", 4659, 4661))], 339: [script(mouth, 4661, 4661)],
            340: [script(mouth, ("sequence2", 4661, 4659))],
            244: [script(brows, ("sequence2", 626, 628))], 245: [script(brows, 628, 628)],
            246: [script(brows, ("sequence2", 628, 626))],
            323: [script(brows, ("sequence2", 626, 631))], 324: [script(brows, 631, 631)],
            325: [script(brows, ("sequence2", 631, 633))]}


def moves(text):
    """The moves a packed layer frame holds, each as (ball, x, y, z)."""
    return list(struct.iter_unpack("<B3b", base64.b64decode(text)))


def write_layer_frames(root: Path) -> Path:
    """A resource module whose baby's skeleton holds the authored balls of tests/babyz/test_baby_drawing.py in five
    frames. Frames 0 and 1 are the balls as authored. Frame 2 has ball 12 moved by 8 along X before BABYMASTER
    projects it halfway to ball 0. Frame 3 has ball 1 moved by (-3, 2, 1) and ball 10 with frame angles of 0, so
    that CU's [Move] shifts it along X instead of Y. Frame 4 has a size change on ball 12."""
    def frame(balls, changes=()):
        return (struct.pack("<6hH", 0, 0, 0, 0, 0, 0, 0) + b"".join(struct.pack("<3h2H", *ball[:5]) for ball in balls)
                + struct.pack("<h", len(changes)) + b"".join(struct.pack("<2h", *change) for change in changes))

    def with_ball(index, ball):
        return tuple(ball if at == index else kept for at, kept in enumerate(BALLS))

    x, y, z, *rest = BALLS[12]
    pushed = with_ball(12, (x + 8, y, z, *rest))
    x, y, z, *rest = BALLS[1]
    turned = tuple((*ball[:4], 0, ball[5]) if at == 10 else ball
                   for at, ball in enumerate(with_ball(1, (x - 3, y + 2, z + 1, *rest))))
    # Group 0 holds one frame, as the layout requires, and group 1 the other four.
    later = [frame(BALLS), frame(pushed), frame(turned), frame(BALLS, [(12, 6)])]
    header = bytearray(0xd70 + 4 * 5)
    struct.pack_into("<4H", header, 0, 0xd70, 14, 14, len(BALLS))
    struct.pack_into("<I", header, 12, 5)
    struct.pack_into("<3h", header, 0x1b6, 2, 1, 5)
    struct.pack_into(f"<{len(BALLS)}H", header, 38, *(ball[5] for ball in BALLS))
    offsets = [11, *(11 + sum(map(len, later[:index])) for index in range(len(later)))]
    struct.pack_into("<5I", header, 0xd70, *offsets)

    def group(frames):
        return struct.pack("<IH", 11 + sum(map(len, frames)), 14) + bytes(5) + b"".join(frames)

    path = root / "BabyzRez.dll"
    path.write_bytes(resource_pe({
        ("BHD", "BABY"): bytes(header), ("BDT", "BABY0"): group([frame(BALLS)]), ("BDT", "BABY1"): group(later),
        ("LNZ", "BABYMASTER"): MASTER, ("LNZ", "CU"): CU})[0])
    return path


class LayerScriptTests(unittest.TestCase):
    def test_a_layer_script_is_measured_from_its_first_frame_unless_it_names_another(self):
        # The frames between the commands, a sequence run in either direction, and a sound among them.
        self.assertEqual(layer_poses(script(("soundPlay1", 2400), 700, ("sequence2", 701, 703)), 0),
                         (700, (700, 701, 702, 703)))
        self.assertEqual(layer_poses(script(("sequence2", 4664, 4662)), 1), (4664, (4664, 4663, 4662)))
        # The script's own base frame, for its slot or for the slot that holds the script (-1).
        self.assertEqual(layer_poses(script(("setLayeredBaseFrame2", 626, 2), ("sequence2", 626, 628)), 2),
                         (626, (626, 627, 628)))
        self.assertEqual(layer_poses(script(("setLayeredBaseFrame2", 4906, -1), 4792, 4792), 1), (4906, (4792, 4792)))
        # A base frame of -1 is the frame that follows, as the command the game puts before a pushed script names it.
        self.assertEqual(layer_poses(script(("setLayeredBaseFrame2", -1, -1), 5, 6), 0), (5, (5, 6)))
        # A script without a frame shows nothing: the bites' sound scripts.
        self.assertEqual(layer_poses(script(("soundPlay2", 2430, 2431), ("soundPlay1", 2420)), 4), (0, ()))

    def test_a_layer_script_with_a_command_that_is_not_followed_is_left_out(self):
        for name, body in (
                ("a base frame for another slot", script(("setLayeredBaseFrame2", 626, 2), 629)),
                ("a base frame after a frame", script(629, ("setLayeredBaseFrame2", 626, 1), 630)),
                ("a base frame below -1", script(("setLayeredBaseFrame2", -2, 1), 629)),
                ("a base frame drawn at random", script(("setLayeredBaseFrame2", Expression("rand2", (1, 2)), 1), 3)),
                ("a sound drawn at random", script(("soundPlay1", Expression("rand2", (1, 2))), 700)),
                ("a sequence drawn at random", script(("sequence2", Expression("rand2", (1, 2)), 5))),
                ("another command", script(700, ("suspendLayerRotation1", 1), 701))):
            with self.subTest(name):
                self.assertIsNone(layer_poses(body, 1))

    def test_the_layered_groups_scripts_come_from_the_definition_that_replaces_the_masters(self):
        master = source({341: [script(700, 701), script(710, 711, 712)], 342: [script(720)],
                         343: [script(("soundPlay2", 2430, 2431))], 344: [script(("soundPlay1", 2420))],
                         22: [script(("soundPlay1", 103), 730, 731)]})
        sources = [("BABY", master)]
        # A group is named as the pose view names it: the eating actions by name, a vocal action by its ID.
        self.assertEqual(layered_poses(sources, ["bite", "chew", "swallow", "hand-bite", 22]), {
            "bite": [(0, ())], "chew": [(700, (700, 701)), (710, (710, 711, 712))], "swallow": [(720, (720,))],
            "hand-bite": [(0, ())], 22: [(730, (730, 731))]})
        child = source({341: [script(800, 801)]})
        self.assertEqual(layered_poses([*sources, ("CU", child)], ["chew", "swallow"]),
                         {"chew": [(800, (800, 801))], "swallow": [(720, (720,))]})
        # A missing action, or a script that is not followed, leaves every group out.
        self.assertEqual(layered_poses(sources, ["chew", 24]), {})
        broken = source({341: [script(700, ("suspendLayerRotation1", 0), 701)]})
        self.assertEqual(layered_poses([*sources, ("CU", broken)], ["chew", "swallow"]), {})
        self.assertEqual(layered_poses(sources, []), {})

    def test_the_face_carries_each_script_of_the_mouths_and_the_brows_layer_types(self):
        face = face_poses([("BABY", source(face_actions()))])
        self.assertEqual({name: face[name]["rest"] for name in FACE_LAYERS}, {"mouth": 11, "brows": 2})
        self.assertEqual({name: sorted(face[name]["types"]) for name in FACE_LAYERS},
                         {"mouth": list(range(7, 19)), "brows": list(range(7))})
        self.assertEqual(len(face["scripts"]), 3 * 17 + 2)
        self.assertEqual({number: face["scripts"][number] for number in (297, 299, 298)},
                         {297: (626, (1000, 1001, 1002)), 299: (626, (1002,)), 298: (626, (1002, 1001, 1000))})
        copied = {number: poses for number, poses in face["scripts"].items() if not 1000 <= poses[1][0] < 2000}
        self.assertEqual(copied, {
            264: (4906, (4792, 4792)), 345: (4906, (4792, 4792, 4792)),
            338: (4906, (4659, 4660, 4661)), 339: (4906, (4661, 4661)), 340: (4906, (4661, 4660, 4659)),
            244: (626, (626, 627, 628)), 245: (626, (628, 628)), 246: (626, (628, 627, 626)),
            323: (626, (626, 627, 628, 629, 630, 631)), 324: (626, (631, 631)), 325: (626, (631, 632, 633))})
        # Each token rests on one of its types, and every script of a type is carried.
        for name, token in FACE_LAYERS.items():
            with self.subTest(name):
                self.assertIn(token["rest"], token["types"])
                self.assertEqual({len(scripts) for scripts in token["types"].values()}, {3})
                self.assertLessEqual({number for scripts in token["types"].values() for number in scripts},
                                     set(face["scripts"]))

    def test_the_face_is_left_out_unless_every_script_is_one_followed_script_with_a_frame(self):
        changes = {
            "a missing action": lambda actions: actions.pop(340),
            "an action of two scripts": lambda actions: actions[245].append(script(628)),
            "a script without a frame": lambda actions: actions.update({264: [script(("soundPlay1", 1))]}),
            # The brows play on slot 2, so a brows script that names the mouth's slot is not followed.
            "a script for another slot": lambda actions: actions.update(
                {324: [script(("setLayeredBaseFrame2", 4906, 1), 631)]}),
        }
        for name, change in changes.items():
            with self.subTest(name):
                actions = face_actions()
                change(actions)
                self.assertIsNone(face_poses([("BABY", source(actions))]))

    def test_the_playback_asks_only_for_layer_types_the_pages_carry(self):
        # web/babyz/entry-playback.mjs asks for a layer by its type, and a type the page lacks changes nothing there. An
        # expression asks for any of types 0 to 16 (tests/babyz/emotions.test.mjs).
        playback = (ROOT / "web/babyz/entry-playback.mjs").read_text(encoding="utf-8")
        # The seated baby uses different brows for a disliked food. Check both branches of that choice.
        arguments = re.findall(r"setAnimLayer\(baby\.face, ([^()\n]+)\)", playback)
        asked = {int(number) for argument in arguments for number in re.findall(r"\b\d+\b", argument)}
        self.assertEqual(asked, {1, 3, 11, 17, 18})
        self.assertLessEqual(asked, {kind for token in FACE_LAYERS.values() for kind in token["types"]})


class LayerFrameTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = TemporaryDirectory()
        cls.addClassCleanup(cls.folder.cleanup)
        cls.module = PeFile(write_layer_frames(Path(cls.folder.name)))

    def test_a_layer_frames_moves_pack_to_four_bytes_a_ball(self):
        self.assertEqual(pack_layer([(12, 4, 0, 0)]), "DAQAAA==")
        self.assertEqual(pack_layer([]), "")
        wide = [(1, -3, 2, 1), (255, -128, 127, 0)]
        self.assertEqual(moves(pack_layer(wide)), wide)
        for move in ((256, 0, 0, 0), (-1, 0, 0, 0), (0, 128, 0, 0), (0, 0, -129, 0), (0, 1, 2)):
            with self.subTest(move=move), self.assertRaises(AssetError):
                pack_layer([move])

    def test_a_layer_frame_moves_each_ball_by_its_difference_from_the_reference_after_the_moves(self):
        layers = layer_frames(self.module, [(1, 2), (1, 3), (1, 1), (1, 2), (2, 1), (0, 2)])
        # Frame 2 moves ball 12 by 8, and the projection halfway to ball 0 leaves 4 of it. Frame 3's ball 10 lies
        # where frame 1's does, but CU's [Move] shifts it by 4 along its own X, which frame 1 turns a quarter turn
        # to -Y and frame 3 does not. A frame that is its own reference moves nothing and is left out.
        self.assertEqual({pair: moves(text) for pair, text in layers.items()}, {
            "1:2": [(12, 4, 0, 0)], "1:3": [(1, -3, 2, 1), (10, 4, 4, 0)], "2:1": [(12, -4, 0, 0)],
            "0:2": [(12, 4, 0, 0)]})
        self.assertEqual(layers["1:2"], "DAQAAA==")

    def test_a_layer_frame_that_changes_a_size_or_is_missing_is_not_converted(self):
        for pairs in ([(1, 4)], [(4, 1)], [(1, 2), (1, 5)]):
            with self.subTest(pairs=pairs), self.assertRaises(AssetError):
                layer_frames(self.module, pairs)

    def test_the_page_carries_the_scripts_and_their_moves(self):
        groups = {"chew": [(1, (1, 2, 3)), (2, (1,))], "bite": [(0, ())]}
        face = {"mouth": {"rest": 11, "types": {11: (264, 264, 264)}},
                "brows": {"rest": 2, "types": {2: (244, 245, 246)}}, "scripts": {264: (1, (3, 3))}}
        form = layer_form(self.module, groups, face)
        self.assertEqual(set(form), {"layers", "layerScripts", "face"})
        self.assertEqual(form["layerScripts"], {"chew": ["1:1,2,3", "2:1"], "bite": ["0:"]})
        self.assertEqual(form["face"], {"mouth": face["mouth"], "brows": face["brows"], "scripts": {264: "1:3,3"}})
        self.assertEqual({pair: moves(text) for pair, text in form["layers"].items()}, {
            "1:2": [(12, 4, 0, 0)], "1:3": [(1, -3, 2, 1), (10, 4, 4, 0)], "2:1": [(12, -4, 0, 0)]})
        # As JSON, the form the page reads names the types and the scripts by text.
        read = json.loads(json.dumps(form))
        self.assertEqual(read["face"]["mouth"], {"rest": 11, "types": {"11": [264, 264, 264]}})
        self.assertEqual(read["face"]["scripts"], {"264": "1:3,3"})
        # The layered groups without a face, the face without a group, and neither.
        self.assertEqual(set(layer_form(self.module, groups, None)), {"layers", "layerScripts"})
        only_face = layer_form(self.module, {}, face)
        self.assertEqual(only_face["layerScripts"], {})
        self.assertEqual(set(only_face["layers"]), {"1:3"})
        self.assertEqual(layer_form(self.module, {}, None), {})
        with self.assertRaises(AssetError):
            layer_form(self.module, {"chew": [(1, (4,))]}, None)


if __name__ == "__main__":
    unittest.main()
