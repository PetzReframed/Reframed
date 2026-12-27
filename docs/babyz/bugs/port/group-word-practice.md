# Changing playmates interrupted word practice

Play Together could leave a baby waiting for its next lesson with no
memory of the word it was practicing. The speech request at `0x74d8`
and the repetition count are separate from the lesson timer and the
baby's request for a toy. After four complete attempts a free voice
can let the word go (`0x434418–0x434639`).

[Voice playback](../../../../web/babyz/entry-playback.mjs) carries the
concept, variation choice and number of attempts in the same one-use
visit record as the lesson timer. Only the continuing listener can use
that record. The concept must exist in its dictionary. A fresh visit
starts without a pending word. An interrupted syllable stays silent.

[Storage tests](../../../../tests/babyz/babyz-storage.test.mjs) move
the listener to a different place in the group and check the newcomer
and the next fresh visit. [Playback tests](../../../../tests/babyz/idle-goal.test.mjs)
check both syllables on the fourth attempt, the next release draw and
invalid practice data.
