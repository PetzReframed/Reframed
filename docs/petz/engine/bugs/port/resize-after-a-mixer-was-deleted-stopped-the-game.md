# A window resize after a sound's mixer was deleted stopped the game

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

After a sound's mixer was deleted, the next WM_SIZE that was not a minimize stopped the game, because the port's XSoundPauseAll read each slot's owning-mixer word as a pointer where the original only compares it. This page gives the failure, its cause and the fix.

The port read each slot's `+150` owning-mixer DWORD as a resolved pointer, so after a sound's
mixer was deleted, the next WM_SIZE that was not a minimize stopped the game
("Native runtime memory requires pointer to an allocation that has not been
freed"). It compares the raw DWORDs, as the mixer's own stop loop
already did.
