"""Evidence required by the opt-in browser test for travel with a waiting Case pet."""


def require_waiting_pet(state, pet_id):
    """pet_id: the ID of the check's pet, as the page's roster holds it."""
    assert state['currentCase'], 'waiting Case must be hosted by the current scene'
    assert state['doors'] == [0], ('expected the closed Case Door at command time', state)
    pets = state['pets']
    assert len(pets) == 1 and state['slots'].count(pet_id) == 1, ('fixture pet must occupy one slot', state)
    pet = pets[0]
    assert pet['id'] == pet_id, ('waiting actor is a different pet', pet)
    slot = state['slots'].index(pet_id)
    assert pet['slot'] == slot, ('waiting actor differs from the occupied slot reference', state)
    # A pet the game brings to the Door itself waits behind the closed Door: first in state 14, hosted by the Case
    # (waiting), then in StateExitPetDoor 15 hosted by the room, asking to come out (+4b89 1, asking). Either way it
    # still holds its Case slot, and travel returns it to the Case.
    assert (pet['waiting'] or pet.get('asking')) and pet['writable'] and pet['state'] in (14, 15) and not pet['departing'], (
        'fixture pet must still be waiting behind the closed Case Door when travel is selected', state)
    return slot


def verify_travel_save(after, saves, baseline, autosaves, saved, reopened, pet_id):
    assert after['currentCase'], 'arrival readback must use the current scene Case'
    assert not after['pets'] and after['slots'] == [None, None], ('travel did not clear the actor and both slots', after)
    assert [row['id'] for row in saves] == [pet_id], ('expected exactly one live save for the fixture pet', saves)
    assert saves[0]['sameActor'], 'a different actor with the same pet ID was saved'
    assert autosaves == baseline['autosaves'], 'an intervening autosave prevents attribution to travel'
    assert saved['verified'], 'the native reader did not consume the committed PET'
    assert saved['id'] != baseline['head'], 'the committed PET still has its pre-travel content address'
    assert reopened == saved['id'], 'reloading changed the committed PET content address'
