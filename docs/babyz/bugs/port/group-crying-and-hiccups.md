# Changing playmates stopped a crying baby

Adding or removing a playmate in **Play Together** rebuilt the room with every continuing baby back at crying stage −1. An upset baby stopped crying at once, lost its tears and crying expression, forgot recent soothing or a touch from the hand, and stopped hiccupping.

In the original game, `PetModule::CheckForAdoptedBabyz` brings out arriving babies without resetting the ones already in the room (`0x60e6ad`, `0x60f476`). [Crying](../../autonomous-play.md#the-crying-stage) keeps the stage, sub-stage, concept, start frame, sound chance, current sound, play count and crying emotion on the baby (`0x52ec68–0x52ee62`), along with the [soothed count and frame](../../autonomous-play.md#a-crying-babys-voice) (`0x52f68f`), the tear level and direction (`0x52f857`), the three-second touch stamp (`0x55b5e3`, `0x5cee54`) and the hiccup counter (`0x55ad0b`).

[Play Together](../../../../web/babyz/storage-page.mjs) carries each continuing baby's visit snapshot into the rebuilt house. [Entry playback](../../../../web/babyz/entry-playback.mjs) now includes the active cry, elapsed cry and word timings on the house clock, soothing count and age, tear state, recent touch age and remaining hiccups in that snapshot. On resume it restores emotion 1 and shows welled or drying tears from the first frame while fresh loads and room restorations still start clean.

The [house storage tests](../../../../tests/babyz/babyz-storage.test.mjs) cover continuing cries, soothing, tears, hiccups and recent touches across a group change. The [playback tests](../../../../tests/babyz/idle-goal.test.mjs) check the restored crying emotion, tear layer, three-second touch window and hiccup countdown.
