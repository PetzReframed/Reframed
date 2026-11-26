# An endless pickup retry writes past a layered script buffer

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

A pet that retries a pickup it can never complete pushes layered actions faster than they play, and the original then writes past the 5,000-word buffer of the layer. This page gives the evidence in the original program, the port's correction and the checks that verify it.

Each layered (secondary) script stack holds 5,000 words: InitStack (`48d650`)
gets its buffer from MSVCRT `calloc`. PushLayeredAction (`480690`) appends a
4-word prefix and the action's script through PushScript (`481020`), and
neither checks capacity. Normally secondary playback (`484d0e..48513c`) uses up
a layer before it fills.

A pet can push one layer faster than that:

- A cat chose the Wool Scratching Post as a solo gift (Goal 29, Plan 64
  PlanPickUpSprite `562960`). The post's module (`10001110`) sets adjective 8
  to 100.
- IsSafeToAttachSprite (`4b6b10`) always refuses such a target
  (`4b6b26..4b6b35`). The gift search (FindPlayToy `572570`), the plan and the
  approach never check it.
- So every update the plan fails, walks to the post again and re-enters
  BlendDock (State 18, `4fb880`). On entry, BlendDock pushes layered action 521
  (859 for cats) into slot 0: 23 words.
- Playback uses about six frames per update, so the layer grows by about
  15 words per update. In a 30,000-update cat observation it filled after about
  340 retries (update 11,893).

From that point the original writes into the next heap block: the next
block's heap header, then likely the next layer's Stack object. That gives
heap corruption or nonsense playback of that layer.

[PushLayeredAction](../../../../../web/petz/native-layered-actions.js)
now handles a push that fails because the layer is full (`+90` equals its
capacity). It resets that layer the way ResetLayeredAction (`480650`) does,
restores the selector cursor `+2dc0`, and queues the action again on its own.
The layered animation restarts instead of overrunning. Other failures, and an
action larger than an empty layer, still fail. A layer that never fills behaves
as in the original.

`tests/petz/native-layered-actions.test.js` covers both a full layer during the
prefix and one during the script (one with a RAND operand), and an action too
large for an empty layer. The pickup retry itself is unchanged: the pet still
keeps trying to pick up the post. Save files are unchanged.
