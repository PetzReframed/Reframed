# Deep plan re-entry overflowed the JavaScript stack

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

A plan whose locomotion target was already reached re-entered the state machine about 150 levels deep in one update, and the port, at about 106 JavaScript frames a level, overflowed the worker's stack and stopped the game in the Haunted Mansion. This page gives the failure, its cause and the measurements that verify the explicit native call stack that replaced the recursion.

In the port each level took about 106 JavaScript frames, mostly `yield*`
delegation through the plan, owner-virtual and state-dispatch chains. In Edge
a dedicated worker's stack holds about 56% of the page thread's (9,336
against 16,664 frames of a trivial recursion). The worker overflowed after
32 levels (3,408 frames) and stopped with an uncaught "Maximum call stack
size exceeded". The page thread overflows too, later. The worker's own
`error` event has the stack, but the page reports the error from
`worker.onerror`, which carries only the message.

The failing Haunted Mansion runs did not record the region.

With RunAround's region forced to the pet's own spot in a scratch copy, the
cat in the Haunted Mansion reached the target on entry 142 times, and no
arrival was deeper than 142 frames. With the original modules the 33rd
nested arrival was 3,286 frames deep and the worker then overflowed; on the
page thread the 63rd was 6,638 frames deep before it overflowed. In the Edge
worker the original modules fit 178 levels of the regression test's re-entry;
the explicit stack fits any depth tried (2,000).
