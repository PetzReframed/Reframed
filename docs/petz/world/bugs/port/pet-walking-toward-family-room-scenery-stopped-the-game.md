# A pet walking toward the Family Room scenery stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

After the fireplace switch was used, a pet walking toward the Family Room scenery stopped the game, because the port's locomotion dispatcher had no answer for the scenery's inherited speed query. This page gives the failure, its cause, the fix and its tests.

Family Room scenery must answer the inherited speed query when a pet walks toward it; a game stop after using the
fireplace switch showed that the port's locomotion dispatcher lacked it. The dispatcher accepts only the verified
`+27c` query on the four canonical background roots. Component tests reproduce the dispatch failure, including the
real `executeTask` call for the target's speed; source tests pin the four module thunks and the float64 getter at
`420b50`.
