from unittest import TestCase

from tests.petz.native_case_door_travel_evidence import require_waiting_pet, verify_travel_save


# A pet and another one, as a page's roster would number them.
PET, OTHER = 3000, 3001


class CaseDoorTravelEvidenceTest(TestCase):
    def test_closed_door_and_waiting_pet_required_at_command_time(self):
        pet = dict(id=PET, slot=1, waiting=True, writable=True, state=15, departing=0, asking=0)
        state = dict(currentCase=True, pets=[pet], slots=[None, PET], doors=[0])
        self.assertEqual(require_waiting_pet(state, PET), 1)
        # In StateExitPetDoor 15 the room hosts the pet, which asks at the closed Door (+4b89).
        self.assertEqual(require_waiting_pet(dict(state, pets=[dict(pet, waiting=False, asking=1)]), PET), 1)
        self.assertEqual(require_waiting_pet(dict(state, pets=[dict(pet, slot=0)], slots=[PET, None]), PET), 0)
        for change in [dict(doors=[1]), dict(slots=[None, None]), dict(pets=[dict(pet, departing=1)]),
                       dict(pets=[dict(pet, waiting=False)]), dict(pets=[dict(pet, state=16)]),
                       dict(pets=[dict(pet, id=OTHER)]), dict(pets=[dict(pet, slot=-1)]),
                       dict(pets=[dict(pet, slot=0)], slots=[OTHER, PET]), dict(currentCase=False)]:
            with self.subTest(change=change), self.assertRaises(AssertionError):
                require_waiting_pet(dict(state, **change), PET)

    def test_reloaded_head_must_belong_to_one_travel_save_without_autosave(self):
        evidence = dict(after=dict(currentCase=True, pets=[], slots=[None, None]), saves=[dict(id=PET, sameActor=True)],
                        baseline=dict(autosaves=2, head='before'), autosaves=2,
                        saved=dict(id='after', verified=True), reopened='after')
        verify_travel_save(**evidence, pet_id=PET)
        for change in [dict(reopened='before'), dict(saved=dict(id='before', verified=True), reopened='before'),
                       dict(autosaves=3), dict(saves=[]), dict(saves=[dict(id=OTHER)]),
                       dict(saves=[dict(id=PET)] * 2), dict(saved=dict(id='after', verified=False)),
                       dict(saves=[dict(id=PET, sameActor=False)]),
                       dict(after=dict(currentCase=True, pets=[], slots=[PET, None])),
                       dict(after=dict(currentCase=False, pets=[], slots=[None, None]))]:
            with self.subTest(change=change), self.assertRaises(AssertionError):
                verify_travel_save(**dict(evidence, **change), pet_id=PET)
