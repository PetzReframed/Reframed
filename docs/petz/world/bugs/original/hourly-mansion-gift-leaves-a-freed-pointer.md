# Returning an hourly Mansion gift to the Case leaves a freed pointer

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Haunted Mansion keeps its hourly gift as a raw pointer, so a gift returned to the Case leaves a freed pointer that the next minute-one update reads. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original Haunted Mansion stores the hourly gift as a raw pointer at Area
`+c78` (`10003cd7`). It does not register a sprite reference or clear the pointer
when the toy is removed. Minute-one processing reads that pointer, loads the
actor's vtable and calls `+34` (`10003d0f..10003d16`). Returning the gift to the
Case queues normal actor destruction, so the later room update can read freed
memory. The native regression reproduces this with the original Red Boomerang
through actual hourly construction, Case Host `+14` and ordinary retirement.

`native-haunted-mansion-hourly-reference.js` keeps a non-owning lifetime
association outside native layouts. Alpo destruction clears the room's hourly
pointer before freeing its toy; Mansion head destruction removes the association
before freeing the room. Minute-one processing also forgets a gift already
queued for deletion, preventing duplicate destruction. Moving a live toy still
uses the original minute-one retention rule. Selection, toy ownership and `.pet`, `.dog` and `.cat` formats are unchanged.
A sidecar marker preserves the original occupied slot after deletion until
the room observes minute one, preventing extra minute-zero gifts or random
draws. Failed downloads still retry as in the original.

`tests/petz/native-haunted-mansion-hourly-retirement-original.test.mjs` fails before
the correction and passes both queued-deletion and already-retired cases after
it. Reference tests cover owner aliases, replacement, forgotten gifts and the
actual Mansion deleting head. Original-source checks pin every `+c78` access
in the module's executable section. The full original-resource sweep still
passes all 164 hourly entries and moved/unmoved cleanup. See
[validation](../../../testing/rooms-castle-and-haunted-mansion.md#haunted-mansion-hourly-gift-retirement).
