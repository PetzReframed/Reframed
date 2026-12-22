# Babies missed a chance to name an offered toy

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A baby could learn the word for a ball and say it while looking at one, yet never
say it as part of reaching for one. The reach played the arm movement without
the voice requests in plan 29 and state 40. Plan 29 also skipped a random draw
when rewarding a successful reach, changing the choices that followed it.

The [reach](../../toys.md#the-offer-and-the-reach-on-the-pages) now requests a
known word in the selected tone or a sound when the baby is unsure. The
[playback code](../../../../web/babyz/entry-playback.mjs) leaves a pending
sound alone. A baby reaching for another block can ask for it by name with
the player's hand empty.

The [original instruction checks](../../../../tests/babyz/test_installed_event_search.py)
cover the voice and reward calls. The [goal tests](../../../../tests/babyz/goal-manager.test.mjs)
check the opening sound and the reward. The [playback tests](../../../../tests/babyz/idle-goal.test.mjs)
follow the word through a repeated reach, a grab, a fumble and a block request.
