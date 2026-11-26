# Lining up with a dropped Locopop blocked coat strokes

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

After an Oddball starts begging for the Locopop the player pulled away, dropping it onto the floor can make the creature line up for a lick. A free hand pressing exposed coat can interrupt this alignment before the creature takes the toy into its mouth. The port skipped the press during this phase.

The native begging local sends an available loose Locopop to alignment at `10d0:0724`. The alignment at `1190:053f` admits the usual coat-contact check at `10e0:0000`. It leaves without further work at `1190:06c4`. The feeding activity's exit at `1190:013d` restores the Locopop's normal depth and visible parts.

The authored regression starts during alignment and samples two pointer presses. The first leaves alignment active while the player holds the toy. The second starts petting once the hand is free. It checks that the Locopop stays loose at normal depth and the lick count stays at zero. [Coat receiver](../../../../web/oddballz/cat-petting-input.js) · [Authored regression](../../../../tests/oddballz/oddballz-petting-input.test.mjs)

The stock replay reaches alignment through pointer input. During the first hand-fed lick, the player pulls and releases the Locopop between stage updates. Walret begins lining up with the loose toy in that update. On the next update, its inherited event 97 selects response 203 and ends alignment before a new coat press can reach it. The stock replay checks both updates and verifies that the lick count stays at its hand-fed value. [Stock replay](../../../../tests/oddballz/oddballz-world-native-startup.test.mjs)
