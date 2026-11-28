# Catching a fetched toy stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

A pet that caught a thrown toy while playing fetch stopped the game, because the port's State 20 router had no route
for the caught toy's `+274` when the toy was a ball, a Flying Disk or another module toy. This page gives the failure,
its cause, the fix and its tests.

**Port defect (fixed).** A puppy playing fetch with a thrown Green Flying Disk stopped the game with "Native state20
requires invokeUnknownNativeState20Virtual" at the moment it caught the disk, both times it leapt for it (worker
runtime, a custom playscene).

State 20 (`4fc7c0..4fc9c5`) is the catch of Plan 65 `playFetch`. When the toy is in reach, an unflagged pet attaches it
(`+394`) and calls the toy's own `+274` SetUsed with itself. The port's router
([`native-pet-state20.js`](../../../../../web/petz/native-pet-state20.js)) answered `+274` only for Family Room toys,
the Enchanted and Haunted Boxes and the Mouse. The fetched toy can be any light toy the play selection offers, so a
ball, a Flying Disk, a chew toy, a doll, a feather, a message bottle, a Plush or a starter toy reached the unknown
route instead. In the original EXE these classes keep AlpoSprite::SetUsed `4a88f0` or their own module bodies.

State 20 now routes the caught toy's `+274` as State 81, the toss catch
([`native-pet-state-toss.js`](../../../../../web/petz/native-pet-state-toss.js)), routes it: through the toy router for
Family Room toys, both Boxes, the ball modules, the starter toys and the Picture Frames. The Picture Frames were missing
from both catches, and both now route them, as the Case's locomotion router already did.

[`native-pet-bump-set-used-routing.test.mjs`](../../../../../tests/petz/native-pet-bump-set-used-routing.test.mjs)
builds every toy the Family Room toy factory publishes and every adoption-ball layout, both Flying Disks among them, and
hands each its `+274` from State 20 and from State 81. Before the fix State 20 left the Flying Disks and most other
module toys unrouted. The test runs in the source build's component list. The original-resource toss catch
([`native-pet-toss-catch-original.test.mjs`](../../../../../tests/petz/native-pet-toss-catch-original.test.mjs), with
`PETZ_TOSS_CATCH_ALL=1`) plays catch with a Green Flying Disk through the same toy router. A natural game of fetch in the
browser has not been replayed.
