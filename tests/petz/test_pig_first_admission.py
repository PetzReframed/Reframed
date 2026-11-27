import unittest

from tests.petz.built_pets import names
from tests.petz.pig_first_admission import carried_pose_pair, finish_attempt, resident_pet, steady_residency, window_summary

# The pets carry the names of test pets (tests/petz/test-pets.js): the sow, a bunny (the doe), the control subject of
# the pig cadence check (the male dog) and another pet (the boar). A newborn is named as the game names one: its
# breed and a number.
SOW, BUNNY, CONTROL, OTHER = (names()[role] for role in ('sow', 'doe', 'maleDog', 'boar'))
PIGLET = 'Pig' + '1'


class FirstAdmissionTests(unittest.TestCase):
    def test_pose_packets_follow_the_admitted_mother_and_her_resident_carried_actor(self):
        mother = dict(name=SOW, id=71, inArea=True, state=3, flags=0, carriedById=0xffff)
        child = dict(mother, name=PIGLET, id=72, carriedById=71)
        other = dict(mother, id=11)
        pets = [other, dict(child, id=12, carriedById=11),
                dict(child, id=73, flags=0x200), dict(child, id=74, state=14), dict(child, id=75, inArea=False)]
        self.assertIsNone(carried_pose_pair({'pets': pets + [child]}, SOW, 71))
        self.assertIsNone(carried_pose_pair({'pets': pets + [mother]}, SOW, 71))
        self.assertEqual(carried_pose_pair({'pets': pets + [mother, child]}, SOW, 71), [71, 72])

    def test_case_door_state14_in_current_area_is_still_awaiting_admission(self):
        door = {'name': SOW, 'id': 71, 'inArea': True, 'state': 14, 'flags': 0}
        self.assertIsNone(resident_pet({'pets': [door]}, SOW))
        out = dict(door, state=3)
        self.assertIs(resident_pet({'pets': [door, out]}, SOW), out)

    def test_readonly_namesake_cannot_confirm_writable_pet_or_piglet(self):
        for name, newborn in [(CONTROL, 0), (PIGLET, 1)]:
            actor = {'name': name, 'inArea': True, 'state': 3, 'newbornState': newborn,
                     'flags': 0x200}
            live = dict(actor, flags=0)
            self.assertIsNone(resident_pet({'pets': [actor]}, name))
            self.assertIs(resident_pet({'pets': [actor, live]}, name), live)

    def test_residency_requires_named_active_pet_in_current_area_for_any_species(self):
        for name in (SOW, BUNNY):
            pets = [{'name': name, 'inArea': True, 'state': state, 'flags': 0} for state in (13, 15, 16)]
            pets.extend([{'name': name, 'inArea': False, 'state': 3, 'flags': 0},
                         {'name': OTHER, 'inArea': True, 'state': 3, 'flags': 0},
                         {'name': name, 'inArea': True, 'state': 3}])
            self.assertIsNone(resident_pet({'pets': pets}, name))
            live = {'name': name, 'inArea': True, 'state': 3, 'flags': 0}
            self.assertIs(resident_pet({'pets': pets + [live]}, name), live)

    def test_steady_cadence_requires_admitted_actor_and_scene_at_both_boundaries(self):
        actor = {'name': CONTROL, 'id': 17, 'inArea': True, 'state': 3, 'flags': 0}
        namesake = dict(actor, id=23)
        admission = {'resident': actor, 'scene': 'Family Room'}
        room = {'pets': [namesake, actor], 'scene': 'Family Room'}
        sample = {'native': room}
        check = lambda first, samples, last: steady_residency(first, samples, last, admission, CONTROL)
        self.assertTrue(check(room, [sample], room)['confirmed'])
        self.assertFalse(check(room, [], room)['confirmed'])
        result = check(dict(room, pets=[namesake]), [sample], dict(room, pets=[dict(actor, state=14)]))
        self.assertEqual(result['failedObservations'], ['start', 'end'])
        self.assertFalse(result['confirmed'])
        moved = check(room, [{'native': dict(room, scene='Nursery')}], room)
        self.assertEqual(moved['failedObservations'], ['sample-0'])

    def test_command_frame_and_resident_observations_use_separate_endpoints(self):
        start = {'time': 110, 'frames': 8, 'ticks': 90}
        end = {'time': 640, 'frames': 18, 'ticks': 100}
        self.assertEqual(window_summary(start, end), {
            'milliseconds': 530, 'newContentFrames': 10, 'nativeUpdates': 10})
        no_frame = {'click': 700, 'before': 18, 'next': None}
        incomplete = finish_attempt(no_frame, {'time': 950}, None)
        self.assertIsNone(incomplete['firstObservedNewContentMs'])
        self.assertIsNone(incomplete['residentObservedMs'])
        next_frame = {'click': 1020, 'before': 24, 'next': {'time': 1120, 'frames': 26}}
        resident = {'name': SOW, 'inArea': True, 'state': 3}
        confirmed = finish_attempt(next_frame, {'time': 1330}, resident)
        self.assertEqual((confirmed['firstObservedNewContentMs'], confirmed['residentObservedMs'],
                          confirmed['framesAtFirstObservation'], confirmed['resident']), (100, 310, 26, resident))
        with self.assertRaisesRegex(AssertionError, 'public click'):
            finish_attempt({'click': None}, {'time': 0}, resident)
