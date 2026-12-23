# A baby could speak before its turn

In the hand a baby chose its sound before acting. On the floor and in furniture it could act first. A new babble could play one update early, a new request could lose its place to an older one and a cry could start as soon as the spoon left the mouth.

The original `RunUpdate` checks the environment at `0x588098`, then the face and voice at `0x5880b6` and `0x5880d4`. Social awareness, tugging, tickling and care follow. Events, goals and the state run later at `0x58816a`, `0x5881a7` and `0x5881df`. The [installation test](../../../../tests/babyz/test_installed_cry_causes.py) checks the calls in that order.

[Room playback](../../../../web/babyz/entry-playback.mjs) checks the previous request before the state asks for another. A sound that plays can free the request slot on that update. A phrase with more syllables keeps it. A chew or swallow takes the whole voice turn. A recognized word remains available until the state, including a picture book, has read it. A new burst of tears starts at the eye position visible before the next body pose.

A loud sound reaches a held baby before it decides whether to chew (`0x58807a`). The voice checks for a remaining frame before starting a syllable or a new cry (`0x4341cd`, `0x52f0cf`). Reading the next frame first could play its sound but replace its mouth pose immediately. [Layered playback](../../live-drawing.md) now shows that last frame for a full update. A new script starts on the next one.

[Speech tests](../../../../tests/babyz/idle-goal.test.mjs) follow a greeting, a babble, a call during a pause, a long cry and a change of head direction. [Feeding tests](../../../../tests/babyz/kitchen-spoon.test.mjs) keep a request waiting behind a busy layer. [Bottle tests](../../../../tests/babyz/bottle-cry.test.mjs) separate the end of a meal from the first sound of a hungry cry.
