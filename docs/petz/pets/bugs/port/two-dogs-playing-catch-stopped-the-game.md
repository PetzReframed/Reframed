# Two dogs playing catch stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

Two friendly dogs that started to play catch with each other stopped the game with "Native toss states require
invokeUnknownNativeTossStateMachineVirtual", every time, as the waiting dog sat down. Past that wait, the catch itself
would have stopped it whenever a dog caught a ball, a chew toy, a doll, a Flying Disk or a bone. Two pets nipping at
each other and the catch attachment's test on a pet target had the first fault. This page gives the failures, their
causes, the fixes and the tests that verify them.

The failure was seen in the Back Yard, in the worker runtime, with three male puppies out: two of them lined up to
toss a toy back and forth (Plan 98 `tossSpriteWithPet`), and the game stopped. The pet that waits for the throw enters
State 80 (`4fb430`), which reads its partner's current state through the partner's state machine (`+3d00`, table slot
`+8`, `45b580` `mov eax,[ecx+4]`) to catch when the partner is in State 79.

A pet built in the runtime's memory owns that embedded state machine as `actor.stateMachine`
(`web/petz/native-actor-storage.js`). Its execution record's `+3d00` is a pointer slot: it reads the machine's first
word, which is the machine's table. `web/petz/native-pet-state-toss.js` read the partner's machine there, took the
table for the machine, found no table in it and stopped at its explicit boundary. The unit tests had not seen it: their
stand-in partner set `execution.field3d00` to a plain record, which no pet in a running game has.

The same read was in the nip states 76 and 77 (`web/petz/native-pet-state-nip.js`, the peer's state and the pet's own
state at exit) and in the catch attachment's state test (`web/petz/native-pet-pickup-attachment.js`, see
[the earlier fix](pickup-attachment-stopped-at-an-unimplemented-hook.md)). All three now read `actor.stateMachine` and
fall back to `execution.field3d00` only for a stand-in without one, as the wrestling states, States 62 and 63 and the
special-breed behaviours already did. The tables each accepts are unchanged.

The catch had a second stop. On its second update State 81 hands the toy it took its `+274`, SetUsed (`4fb6a6`, on
`+4b1c`). `native-pet-state-toss.js` routed that slot only for the Family Room toys, the Enchanted and Haunted Box and
the Mouse. The toss filter (`54f2e0`) takes any toy the dog knows of weight (adjective 8) 40 or less, else 80 or less,
and the catching dog's filter one under 50, so the toy can as well be a ball, a chew toy or doll, a Flying Disk, a
Feather, the Hermit Crab, a message bottle or the Snowballz (ball modules), or the Bone, Fish Bone or Auto-Rolling
Ball (starter toys). A dog that caught one of them would stop the game at `invokeUnknownNativeTossStateVirtual`; this
was found by reading the route, before a run reached it. Their `+274` is AlpoSprite::SetUsed `4a88f0` (ordinal 6290:
the balls, Flying Disks, Snowballz, Pirate Flag, Hoops and starter toys), Sprite_Chew `495aa0` (6294: the chew toys
and dolls), Sprite_Fthr `49b790` (1550: the Feathers), Sprite_Crab `4975b0` (6295), `49aec0` (the flying bugs) or the
module's own body (the message bottles, the Plush and the Red Boomerang). The toy router
(`native-toy-update-virtuals.js`) already holds each of them; State 81 now sends the slot there for every ball module
and starter toy.

Covered by:

- `tests/petz/native-pet-states-37-79-81.test.mjs`: a partner built in the runtime's memory; State 80 catches when the
  partner is in State 79 and not in State 80. Before the fix this test stopped with the production message.
- `tests/petz/native-pet-state-nip.test.mjs`: a peer built in the runtime's memory moves the initiator to 0x4d or ends
  the nip; the link test keeps each pet's state in its embedded machine.
- `tests/petz/native-pet-pickup-attachment.test.mjs`: a pet target built in the runtime's memory in state 1 or 2 is not
  safe.
- `tests/petz/native-toy-update-set-used-routes.test.mjs`: State 81 hands every ball module and every starter toy,
  built from their original modules, its own `+274`.
- `tests/petz/test_native_toy_update_pet_and_set_used_routes.py` (`PETZ_GAME_DIR`): State 81's call
  (`4fb69d..4fb6a6`) and the `+274` body of every ball and starter module.
- `tests/petz/native-pet-toss-catch-original.test.mjs` (`PETZ_GAME_DIR`): the test dog pair plays catch in a Family
  Room of ordinary updates, with the Tennis Ball and with the Arrowhead. Nothing stops, and the first catch takes the
  toy from the throwing dog's mouth into the catching dog's, which then throws it back. See
  [the toss game test](../../../testing/goals-plans-and-states.md#plans-24-41-and-98).

Verification limits: the end-to-end test runs in Node, in a 1024 by 768 view, with the Case moved away from the
throwing place (beside the Case, the original's own rule makes many catches miss:
[a catch beside the Case can miss the toy](../original/a-catch-beside-the-case-can-miss-the-toy.md)). Two dogs were
not brought to play catch in a browser or in the worker runtime.
