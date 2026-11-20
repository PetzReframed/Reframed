"""Evidence required by the opt-in browser test for travel with a waiting Case pet."""


def require_waiting_pet(state):
    assert state['currentCase'], 'waiting Case must be hosted by the current scene'
    assert state['doors'] == [0], ('expected the closed Case Door at command time', state)
    pets = state['pets']
    assert len(pets) == 1 and state['slots'].count(3004) == 1, ('fixture pet must occupy one slot', state)
    pet = pets[0]
    assert pet['id'] == 3004, ('waiting actor is a different pet', pet)
    slot = state['slots'].index(3004)
    assert pet['slot'] == slot, ('waiting actor differs from the occupied slot reference', state)
    assert pet['waiting'] and pet['writable'] and pet['state'] in (14, 15) and not pet['departing'], (
        'fixture pet must still be waiting inside the Case when travel is selected', state)
    return slot


def verify_travel_save(after, saves, baseline, autosaves, saved, reopened):
    assert after['currentCase'], 'arrival readback must use the current scene Case'
    assert not after['pets'] and after['slots'] == [None, None], ('travel did not clear the actor and both slots', after)
    assert [row['id'] for row in saves] == [3004], ('expected exactly one live save for the fixture pet', saves)
    assert saves[0]['sameActor'], 'a different actor with the same pet ID was saved'
    assert autosaves == baseline['autosaves'], 'an intervening autosave prevents attribution to travel'
    assert saved['verified'], 'the native reader did not consume the committed PET'
    assert saved['id'] != baseline['head'], 'the committed PET still has its pre-travel content address'
    assert reopened == saved['id'], 'reloading changed the committed PET content address'
