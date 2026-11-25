# A press on the name tag of a pet that was out stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A press on the Case's name tag of a pet that was out stopped the game, for every species, because the Case input sent the warning-message call to two world services that were never written. This page gives the failure and its cause; the Case input as it is now is described in [Adoption Center slot messages](../../../pets/adoption.md#adoption-center-slot-messages).

An earlier
`native-case-phases.js` sent this call to two world services that were never
written, `showNativeCasePetDialog401b40` and `getNativeCaseGlobals478410`. A
press on the name tag of any pet that was out therefore stopped the game
(seen on the worker runtime, Family Room). It
happened for every species, not only on a pig or bunny path. The boundary dated
from the first Case input port, and the PETZ_MAX_PETS slot list
left it as it was.
