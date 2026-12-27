"""Authored checks of what the preparer builds for the Nursery's crib and sleep (docs/babyz/sleep.md): the crib's and
sleep's pose groups, the crib's places on the scene, the energy line and the energy a copied save can be given."""
from contextlib import redirect_stdout
import io
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError
from server.petz.scp import Action, Instruction, Script
from tests.babyz.test_care_fields import authored_save
from tools.babyz import care_fields
from tools.babyz.care_fields import fed_copy, read_care_fields
from tools.babyz.entry_animation import CRIB_GROUPS, CRIB_LIFTS, SLEEP_CUES, SNORE_ACTIONS, chair_frames, vocal_actions
from tools.babyz.nursery_browser import saved_baby_identity
from tools.babyz.nursery_crib import crib_attribute, crib_toy_attribute, energy_output

LAYERED_CHANCE = (("startBlockChance1", (50,)), ("playLayeredAction3", (109, 1, 0)), ("endBlock0", ()),
                  ("startBlockElse0", ()), ("playLayeredAction3", (110, 1, 0)), ("endBlock0", ()))


def script(offset, *ops):
    items = (("startPos", ()), *ops, ("endPos", ()))
    return Script(offset, 0, tuple(Instruction(i, None, name, args) for i, (name, args) in enumerate(items)))


def crib_sources(changed=None, missing=()):
    """A script source with one action for every crib group, each playing its row's number as one frame unless
    `changed` gives other commands. The transitions carry the table's flag, and an action whose row names a script has
    a second one."""
    changed = changed or {}
    actions, scripts = {}, {}
    for row, (_, action_id, start, end, *variant) in enumerate(CRIB_GROUPS):
        transition = action_id is None
        action_id = 1000 + row if transition else action_id
        if action_id in missing:
            continue
        scripts[2 * row] = script(2 * row, *changed.get(action_id, (("frame", (row,)),)))
        scripts[2 * row + 1] = script(2 * row + 1, ("frame", (row,)))
        actions[action_id] = Action(action_id, start, end, (0, 0, int(transition)),
                                    (2 * row, 2 * row + 1) if variant else (2 * row,))
    source = SimpleNamespace(actions=actions, scripts=scripts)
    return [("BABY", source)], source


class CribGroupTests(unittest.TestCase):
    def test_every_crib_and_sleep_group_plays_from_its_action_or_transition(self):
        sources, master = crib_sources()
        self.assertEqual(chair_frames(sources, master, CRIB_GROUPS, cues=SLEEP_CUES, layered=True),
                         [(prefix, start, end, [(row, 0, False, ())])
                          for row, (prefix, _, start, end, *_) in enumerate(CRIB_GROUPS)])
        # A missing action leaves every group out.
        sources, master = crib_sources(missing=(598,))
        self.assertEqual(chair_frames(sources, master, CRIB_GROUPS, cues=SLEEP_CUES, layered=True), [])

    def test_the_two_breaths_keep_both_sound_scripts_without_adding_sleep_frames(self):
        sources, master = crib_sources()
        for i, slots in enumerate(((323, 324, 325), (326, 327, 328), (329, 330, 331), (332, 333, 334))):
            master.scripts[100 + i] = script(100 + i, ("soundPlay3", slots))
        master.actions[616] = Action(616, 0, 0, (), (100, 101))
        self.assertEqual(vocal_actions(sources, SNORE_ACTIONS), {})
        master.actions[617] = Action(617, 0, 0, (), (102, 103))
        self.assertEqual(vocal_actions(sources, SNORE_ACTIONS), {
            "616": [(0, ((0, (323, 324, 325)),)), (0, ((0, (326, 327, 328)),))],
            "617": [(0, ((0, (329, 330, 331)),)), (0, ((0, (332, 333, 334)),))],
        })

    def test_sleep_cue_9_marks_its_frame_and_a_layered_chance_plays_neither_layer(self):
        # Action 476 holds cue 9 after its first frame, and 571 a chance between two layered actions after cue 0.
        changed = {476: (("frame", (7139,)), ("cueCode1", (9,)), ("sequence2", (7140, 7141))),
                   571: (("frame", (1,)), ("cueCode1", (0,)), *LAYERED_CHANCE, ("frame", (2,)))}
        sources, master = crib_sources(changed)
        groups = {prefix: frames for prefix, _, _, frames in
                  chair_frames(sources, master, CRIB_GROUPS, cues=SLEEP_CUES, layered=True)}
        self.assertEqual(groups["crib-sleep-back-"], [(7139, 0, False, ()), (7140, 1 << 9, False, ()),
                                                      (7141, 0, False, ())])
        self.assertEqual(groups["crib-wake-tummy-"], [(1, 0, False, ()), (2, 1, False, ())])
        # Without them the page cannot play either script, and the crib is left out.
        self.assertEqual(chair_frames(sources, master, CRIB_GROUPS), [])
        self.assertEqual(chair_frames(*crib_sources({571: changed[571]}), CRIB_GROUPS, cues=SLEEP_CUES), [])

    def test_each_lift_is_a_group_that_starts_in_a_state_it_lifts_from(self):
        starts = {prefix: start for prefix, _, start, *_ in CRIB_GROUPS}
        for lift in set(CRIB_LIFTS.values()):
            self.assertIn(starts[lift], {state for state, name in CRIB_LIFTS.items() if name == lift}, lift)


class CribPageTests(unittest.TestCase):
    def test_the_scene_names_the_crib_ledges_only_with_the_crib_frames(self):
        self.assertEqual(crib_attribute('<g id="crib-sit-0" data-states="24,24">'),
                         ' data-crib-ledges="715,0,880,250,785,285,2;595,0,790,250,675,285,-7;'
                         '785,0,980,250,900,285,7"')
        self.assertEqual(crib_attribute('<g id="chair-sit-0">'), "")
        # A crib's sitting group drawn live is one the page makes from the live frames' list.
        live = '<script type="application/json" id="baby-live">{"groups":[["crib-sit-0",5691,{}]]}</script>'
        self.assertEqual(crib_attribute(live), crib_attribute('<g id="crib-sit-0" data-states="24,24">'))

    def test_toy_drop_area_follows_the_front_without_using_the_baby_ledges(self):
        frame = {"left": 100, "top": 190, "width": 250, "height": 115}
        self.assertEqual(crib_toy_attribute(frame), ' data-crib-drop="100,40,350,280"')

    def test_the_energy_line_starts_from_the_save_or_from_the_fresh_brain_value(self):
        self.assertEqual(energy_output(), '<output id="baby-energy" aria-live="polite" data-energy="50" '
                                          'data-brain3="0">Energy: 50</output>')
        self.assertEqual(energy_output(authored_save(brains=(21, 47, 50, 13, 4, 5, 6, 7, 12))),
                         '<output id="baby-energy" aria-live="polite" data-energy="21" data-brain3="13">'
                         'Energy: 21</output>')

    def test_a_copied_save_takes_an_energy_from_0_to_100(self):
        save = authored_save()
        self.assertEqual(read_care_fields(fed_copy(save, energy=20)).brains, (20, 47, 50, 3, 4, 5, 6, 7, 12))
        for energy in (-1, 101, 20.0, True):
            with self.subTest(energy=energy), self.assertRaises(AssetError):
                fed_copy(save, energy=energy)
        with TemporaryDirectory() as folder:
            source = Path(folder) / f"{saved_baby_identity(save)[0]}.baby"
            copy = source.with_name("copy-" + source.name)
            source.write_bytes(save)
            with patch("sys.argv", ["care_fields", str(source), str(copy), "--energy", "20"]):
                care_fields.main()
            output = io.StringIO()
            with patch("sys.argv", ["care_fields", str(copy)]), redirect_stdout(output):
                care_fields.main()
            self.assertEqual(json.loads(output.getvalue())["energy"], 20)


if __name__ == "__main__":
    unittest.main()
