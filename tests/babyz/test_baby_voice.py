"""The baby's voice as the preparer reads it, on authored scripts and sound libraries (babyz/autonomous-play.md)."""
from base64 import b64decode
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest

from server.petz.assets import PeFile
from server.petz.scp import Action, Instruction, Script
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.entry_animation import (VOCAL_ACTIONS, add_child_voice, follow_up_groups, frame_events, metascripts,
                                         vocal_actions)
from tools.babyz.nursery_browser import held_audio, script_sounds, sound_bank


def script(offset, *ops):
    items = (("startPos", ()), *ops, ("endPos", ()))
    return Script(offset, 0, tuple(Instruction(i, None, name, args) for i, (name, args) in enumerate(items)))


def pcm_clip(pair: bytes) -> bytes:
    fmt = struct.pack("<HHIIHH", 1, 1, 8000, 8000, 1, 8)
    body = b"WAVEfmt " + struct.pack("<I", len(fmt)) + fmt + b"data" + struct.pack("<I", len(pair)) + pair
    return b"RIFF" + struct.pack("<I", len(body)) + body


class BabyVoiceTests(unittest.TestCase):
    def test_a_vocal_action_counts_each_script_of_the_child_s_record(self):
        # The master and the child both define every vocal action: the child's two scripts replace the master's one.
        master = SimpleNamespace(actions={action: Action(action, 1, 1, (), (0,)) for action in VOCAL_ACTIONS},
                                 scripts={0: script(0, ("lookAtUser0", ()))})
        child = SimpleNamespace(actions={action: Action(action, 1, 1, (), (0, 1)) for action in VOCAL_ACTIONS},
                                scripts={0: script(0, ("frame", (4914,)), ("soundPlay1", (118,)),
                                                   ("sequence2", (4916, 4922))),
                                         1: script(1, ("soundPlay1", (125,)), ("frame", (4914,)))})
        sources = [("BABY", master), ("CU", child)]
        found = vocal_actions(sources)
        self.assertEqual(list(found), [str(action) for action in VOCAL_ACTIONS])
        self.assertEqual(found["23"], [(8, ((1, (118,)),)), (1, ((0, (125,)),))])
        # Played by the master alone, a script with another command leaves the voice out, and so does a missing action.
        self.assertEqual(vocal_actions([("BABY", master)]), {})
        del child.actions[112]
        self.assertEqual(vocal_actions([("CU", child)]), {})

    def test_another_child_only_adds_the_voices_asked_for_and_keeps_its_own_layer_frames(self):
        master = SimpleNamespace(actions={23: Action(23, 1, 1, (), (0,)), 109: Action(109, 1, 1, (), (0,))},
                                 scripts={0: script(0, ("frame", (5,)), ("soundPlay1", (119,)))})
        child = SimpleNamespace(actions={23: Action(23, 1, 1, (), (0,)), 27: Action(27, 1, 1, (), (0,))},
                                scripts={0: script(0, ("sequence2", (10, 11)), ("soundPlay1", (118,)),
                                                   ("frame", (12,)))})
        candidate = {"vocalActions": {"23": []}, "chairVocal": {"109": []}, "layerPoses": {"23": [(5, (5,))]}}
        add_child_voice(candidate, [("BABY", master), ("SH", child)])
        self.assertEqual(candidate["otherVoices"], {"SH-23": [(3, ((2, (118,)),))], "SH-109": [(1, ((1, (119,)),))]})
        self.assertEqual(candidate["layerPoses"], {"23": [(5, (5,))], "SH-23": [(10, (10, 11, 12))],
                                                    "SH-109": [(5, (5,))]})

    def test_identical_layered_scripts_share_a_group_only_when_their_recording_matches(self):
        child = SimpleNamespace(actions={23: Action(23, 1, 1, (), (0,))},
                                scripts={0: script(0, ("frame", (5,)), ("soundPlay1", (119,)))})
        sources = [("CR", child)]
        candidate = {"vocalActions": vocal_actions(sources, (23,)), "layerPoses": {"23": [(5, (5,))]}}
        add_child_voice(candidate, sources, {119})
        self.assertNotIn("otherVoices", candidate)
        add_child_voice(candidate, sources, {118})
        self.assertEqual(candidate["otherVoices"], {"CR-23": [(1, ((1, (119,)),))]})

    def test_the_entry_s_follow_up_and_action_66_keep_their_vocal_commands(self):
        scripts = {0: script(0, ("playLayeredVocalAction3", (23, 1, 0))),
                   1: script(1, ("playLayeredVocalAction3", (24, 1, 0))),
                   2: script(2, ("lookAtUser0", ()), ("playAction2", (2, 1)), ("playVocalAction2", (66, 1)),
                             ("playAction2", (2, 1)))}
        master = SimpleNamespace(header_words=(0,), scripts=scripts,
                                 actions={66: Action(66, 0, 0, (), (0, 1)), 73: Action(73, 0, 0, (), (2,))})
        self.assertEqual(metascripts([("BABY", master)], (66, 73)), {
            "66": [[["playLayeredVocalAction3", 23, 1, 0]], [["playLayeredVocalAction3", 24, 1, 0]]],
            "73": [[["lookAtUser0"], ["playAction2", 2, 1], ["playVocalAction2", 66, 1], ["playAction2", 2, 1]]]})
        self.assertEqual(metascripts([("BABY", master)], (66, 696)), {})

    def test_the_commands_between_an_action_s_frames_come_before_the_frame_that_follows_them(self):
        # As action 691 does, the script looks forward, shuts the lids with fudgers 16 and 15 and plays its frames.
        shut = ("setFudgerTarget2", (16, 100)), ("setFudgerTarget2", (15, 100))
        sources = [("BABY", SimpleNamespace(
            actions={691: Action(691, 3, 71, (), (0, 1))},
            scripts={0: script(0, ("lookForward0", ()), *shut, ("sequence2", (10, 11)), ("soundPlay1", (7,)),
                               ("lookForward0", ()), ("cueCode1", (24,)), ("frame", (12,)), shut[0]),
                     1: script(1, ("lookAtUser0", ()), ("frame", (10,)))}))]
        self.assertEqual(frame_events(691, sources, 3, 71, aims=True),
                         ([(10, 0, False, ()), (11, 0, False, ()), (12, 1 << 24, False, ())],
                          [(0, "look"), (0, "aim", 16, 100), (0, "aim", 15, 100), (2, "sound", (7,)), (2, "look"),
                           (3, "aim", 16, 100)]))
        # Without `aims`, between other states or with a command the page does not play there, the action is left out.
        self.assertIsNone(frame_events(691, sources, 3, 71))
        self.assertIsNone(frame_events(691, sources, 3, 3, aims=True))
        self.assertIsNone(frame_events(691, sources, 3, 71, 1, aims=True))

    def test_a_follow_up_s_actions_take_a_group_for_each_script_and_their_transitions(self):
        # Follow-up 73's second and third scripts play action 46 in state 13 and action 390 in state 3, two scripts
        # each. The transition table keeps 45 from state 3 to 13 and 47 back, the lowest ID with its third field set.
        frames = {0: script(0, ("cueCode1", (24,)), ("sequence2", (10, 12))), 1: script(1, ("frame", (20,))),
                  2: script(2, ("sequence2", (30, 31))), 3: script(3, ("frame", (40,))), 4: script(4, ("frame", (50,))),
                  5: script(5, ("frame", (60,))), 6: script(6, ("frame", (70,)))}
        master = SimpleNamespace(scripts=frames, actions={
            46: Action(46, 13, 13, (0, 0, 0), (0, 1)), 390: Action(390, 3, 3, (0, 0, 0), (2, 3)),
            45: Action(45, 3, 13, (0, 0, 1), (4,)), 47: Action(47, 13, 3, (0, 0, 1), (5,)),
            48: Action(48, 13, 3, (0, 0, 1), (6,))})
        groups, variants = follow_up_groups([("BABY", master)], master, 73)
        self.assertEqual([(prefix, start, end, [frame for frame, *_ in played])
                          for prefix, start, end, played in groups],
                         [("follow-46-0-", 13, 13, [10, 11, 12]), ("follow-46-1-", 13, 13, [20]),
                          ("follow-390-0-", 3, 3, [30, 31]), ("follow-390-1-", 3, 3, [40]),
                          ("follow-3-13-", 3, 13, [50]), ("follow-13-3-", 13, 3, [60])])
        self.assertEqual(groups[0][3][0][1], 1 << 24)
        self.assertEqual(variants, {"46": ["follow-46-0-", "follow-46-1-"],
                                    "390": ["follow-390-0-", "follow-390-1-"]})
        # Without a transition back from state 13 the follow-up has no groups, and the preparer leaves it out.
        for action in (47, 48):
            del master.actions[action]
        self.assertEqual(follow_up_groups([("BABY", master)], master, 73), ([], {}))

    def test_child_syllables_prefer_the_named_recording_and_never_remap_room_sounds(self):
        with TemporaryDirectory() as folder:
            path = Path(folder) / "voices.dll"
            text = b"Sounds root path=.\r\nTALK_DEE_ANGR01.wav\r\nCU_PA_SAD09.wav\r\nTALK_GEE_SAD08.wav"
            resources = {("TXT", table): text for table in ("CUSND", "SHSND", "CRSND", "SOUNDS_AREA_ROOM")}
            expected = ["CU_DEE_ANGR01", "CU_PA_SAD07", "SH_GEE_SAD06"]
            for i, clip in enumerate(expected):
                resources["WAV", clip] = pcm_clip(bytes([i, i + 1]))
            path.write_bytes(resource_pe(resources)[0])
            module = PeFile(path)
            names = {"group": [0, 1, 2]}
            bank = sound_bank(module, module, module.resources[0].language, "CUSND", names,
                              more_lists=[("SHSND", {"sh": [0, 1, 2]}), ("CRSND", {"cr": [0, 1, 2]}),
                                          ("SOUNDS_AREA_ROOM", {"room": [0, 1, 2]})])
            self.assertEqual(bank["group"], [0, 1, None])
            self.assertEqual(bank["cr"], bank["group"])
            self.assertEqual(bank["sh"], [None, None, 2])
            self.assertEqual(bank["room"], [None, None, None])
            self.assertEqual([b64decode(uri.split(",", 1)[1]) for uri in bank["clips"]],
                             [resources["WAV", name] for name in expected])
            original = pcm_clip(b"ab")
            resources["WAV", "CU_PA_SAD09"] = original
            path.write_bytes(resource_pe(resources)[0])
            module = PeFile(path)
            bank = sound_bank(module, module, module.resources[0].language, "CUSND", {"group": [1]})
            self.assertEqual(b64decode(bank["clips"][0].split(",", 1)[1]), original)

    def test_the_scripts_sounds_come_from_every_sound_library(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "Resource").mkdir()
            rows = ["Sounds root path=."] + ["unused.wav"] * 118 + ["cu/cu_delight01.wav", "both.wav", "missing.wav"]
            (root / "Resource/BabyzRez.dll").write_bytes(resource_pe({
                ("TXT", "CUSND"): "\r\n".join(rows).encode(),
                ("TXT", "SHSND"): "\r\n".join([*rows[:120], "sh/sh_delight00.wav"]).encode(),
                ("TXT", "CRSND"): "\r\n".join(rows).encode()})[0])
            second, fourth, other = pcm_clip(bytes([1, 2])), pcm_clip(bytes([3, 4])), pcm_clip(bytes([5, 6]))
            (root / "Resource/Babyz2Snd.dll").write_bytes(resource_pe({("WAV", "BOTH"): second})[0])
            (root / "Resource/Babyz4Snd.dll").write_bytes(resource_pe({
                ("WAV", "CU_DELIGHT01"): fourth, ("WAV", "BOTH"): other, ("WAV", "SH_DELIGHT00"): other})[0])
            room_path = root / "Resource/Nursery.env"
            room_path.write_bytes(resource_pe({("TXT", "SOUNDS_AREA_NURSERY"): b"Sounds root path=."})[0])
            room = PeFile(room_path)
            bank = held_audio(root, room, room.resources[0].language, script_sounds=[(118,), (119,), (120,)])["script"]
            # A recording Babyz2Snd.dll lacks comes from Babyz4Snd.dll, and one in both from the first in load order.
            clips = [b64decode(uri.split(",", 1)[1]) for uri in bank["clips"]]
            self.assertEqual((bank["118"], bank["119"], bank["120"]), ([0], [1], [None]))
            self.assertEqual(clips, [fourth, second])
            # The two other children use their own lists, including a recording borrowed from CU.
            view = '<g data-sound="118"></g><g data-sound="SH:119"></g><g data-sound="CR:118,119"></g>'
            self.assertEqual(script_sounds(view), [(118,)])
            voices = {child: script_sounds(view, child) for child in ("SH", "CR")}
            bank = held_audio(root, room, room.resources[0].language, script_sounds=script_sounds(view),
                              other_voices=voices)["script"]
            self.assertEqual((bank["118"], bank["SH:119"], bank["CR:118,119"]), ([0], [1], [0, 2]))
            self.assertEqual([b64decode(uri.split(",", 1)[1]) for uri in bank["clips"]], [fourth, other, second])


if __name__ == "__main__":
    unittest.main()
