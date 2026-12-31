# Stroking ignored the baby’s personality

Stroke a baby's head on the floor and watch where the baby looks. The house used to wait for eight matching entries in the [tickling](../../autonomous-play.md#tickling) history for every baby. The original gives some babies the chance to look forward sooner and others later.

`BabySprite::IsPetGettingMoreIntimate` (`0x5ce4d7`) compares successive pairs of recent modes. The number of entries comes from `MapTraitToRange(1, 10, 6)`. The second [behavioral attitude](../../save-layout.md#behavioral-attitudes) includes its temporary adjustment. For these descending limits, `0x5da6bd–0x5da7c6` gives `6 + trunc((1 − value / 100) × 4)`. A value of 100 gives six entries, 50 gives eight and zero gives ten. [Playback](../../../../web/babyz/entry-playback.mjs) keeps the middle value when the row is absent.

Entering the tickle records mode 2. Each time the baby needs another action, matching entries in this mode allow a 15 percent draw. A success while the hand keeps stroking makes the baby look forward. Otherwise the baby records the current mode again. A brush-type toy such as the Rag also records mode 2 (`0x5cda39–0x5cdab5`). The separate 5 percent chance to look during each update still applies.

The [generated tests](../../../../tests/babyz/tickling.test.mjs) stroke ball 63 with the bare hand and the Rag. They cover the thresholds, a temporary adjustment, a missing row and draws of 14 and 15. The [installed comparison](../../../../tests/babyz/test_installed_tickling.py) reads the original instructions and constants. No live comparison of these looks with the original game was made.
