# A tap during a baby’s note could play an extra key

Touching a key while a baby's note was playing could repeat the sound and
count as the third hit that invites another baby to play. The Floor Piano
checks a fresh press separately from a held finger (RVA `0x1594–0x16eb`).

[Playback](../../../../web/babyz/intercom.mjs) keeps a single update for the
held key and the four updates of a strike. A press during the note adds
no hit. A finger held on a different key plays it on the next update
without extending the strike. Releasing stops the sound. A pickup still
clears the key, so a later press can play it again.

[Floor Piano tests](../../../../tests/babyz/floor-piano.test.mjs) cover a
quick tap, a slide halfway through a strike, the third hit and a pickup.
