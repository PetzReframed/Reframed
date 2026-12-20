"""Authored feeding scripts exercise the house preparer without an installation or a saved baby."""
from types import SimpleNamespace
import unittest

from server.petz.scp import Action, Instruction, Script
from tools.babyz.entry_animation import food_reaction_groups


def reaction_scripts(chair, hand_cue):
    source = SimpleNamespace(header_words=(0,), actions={}, scripts={})

    def add(number, start, end, *ops):
        source.actions[number] = Action(number, start, end, (), (number,))
        source.scripts[number] = Script(number, 0, tuple(Instruction(i, None, op, args)
                                                        for i, (op, args) in enumerate(ops)))

    meta, spit, take, sit, reach, hold = (465, 445, 677, 42, 42, 44) if chair else (352, 349, 393, 3, 2, 11)
    add(meta, 0, 0, *(("playAction2", (number, 1)) for number in (12, spit, 348)))
    add(12, 0, 0, ("setFudgerTarget2", (16, 100)))
    add(348, 0, 0, ("setFudgerTarget2", (16, 33)))
    add(spit, sit, sit, ("frame", (10,)), ("playLayeredAction3", (110, 1, 0)), ("cueCode1", (0,)),
        ("sequence2", (11, 12)), ("cueCode1", (3,)), ("frame", (13,)))
    add(take, reach, hold, ("sequence2", (24, 23)), ("soundPlay2", (80, 81)), ("cueCode1", (hand_cue,)),
        ("sequence2", (22, 20)))
    add(110, 1, 1, ("soundPlay1", (90,)), ("frame", (25,)))
    add(351, 1, 1, ("frame", (30,)), ("soundPlay1", (91,)), ("sequence2", (32, 34)))
    return [("BABY", source)]


class FoodReactionTests(unittest.TestCase):
    def test_spit_and_retrieval_leave_bite_scripts_intact(self):
        for chair, prefix, key, voice, spit, take, cue in (
                (True, "chair", "chairScripts", "chairVocal", "445", "677", 3),
                (False, "floor", "scripts", "vocalActions", "349", "393", 2)):
            with self.subTest(prefix=prefix):
                candidate = {key: {"actions": {}, "variants": {"46": ["rest-"]}}, voice: {},
                             "frameEvents": {"46-0": [(1, "look")]}}
                groups = food_reaction_groups(reaction_scripts(chair, cue), candidate, chair=chair)
                self.assertEqual(candidate[key]["variants"],
                                 {"46": ["rest-"], spit: [f"{prefix}-{spit}-"], take: [f"{prefix}-{take}-"]})
                self.assertEqual([[(frame, mask) for frame, mask, *_ in row[3]] for row in groups],
                                 [[(10, 0), (11, 1), (12, 0), (13, 8)],
                                  [(24, 0), (23, 0), (22, 1 << cue), (21, 0), (20, 0)]])
                self.assertEqual(candidate["frameEvents"], {"46-0": [(1, "look")], f"{spit}-0": [(1, "action", 110, 1)],
                                                            f"{take}-0": [(2, "sound", (80, 81))]})
                self.assertEqual(candidate[voice], {"110": [(1, ((0, (90,)),))], "351": [(4, ((1, (91,)),))]})

    def test_missing_voice_or_wrong_hand_cue_leaves_the_ordinary_bite_alone(self):
        missing_voice = reaction_scripts(True, 3)
        del missing_voice[0][1].actions[351]
        for sources in (missing_voice, reaction_scripts(True, 2)):
            candidate = {"chairScripts": {"actions": {}, "variants": {}}, "chairVocal": {}}
            self.assertEqual(food_reaction_groups(sources, candidate, chair=True), [])
            self.assertEqual(candidate, {"chairScripts": {"actions": {}, "variants": {}}, "chairVocal": {}})
