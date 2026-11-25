# Snow Scene selects an unrelated animation instead of sliding

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Snow Scene RunAndSlide goal passes a generic action number to a helper that expects a species action, so the pet plays an unrelated animation instead of sliding. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original Snow RunAndSlide goal writes generic action 460 into its plan
(`Snow Scene.env`, `10004cb7`). The plan passes that value to species-direct
helpers `+8c0` or `+8c4`, which play the supplied species action number without
mapping it. The original executable forwards the plan unchanged through
`51b520`, `51cbd0`, `56dd40` and `50c160`. Its generic-action tables map 460 to
CAT 1672 or DOG 1621; raw species action 460 instead selects unrelated scripts
without the cue 27 needed to start sliding. This is established by original
instruction and script-resource checks, rather than running the original game.
A browser observation of the faithful path also recorded completed raw Scottie
460 playback without cue 27.

`web/petz/native-snow-scene-run-and-slide.js` maps only this known generic action
through the existing `+8bc` mapper before calling the unchanged species-direct
helper. Other action numbers, reference updates, resets, species guards and
state transitions keep their original paths. This adds no RNG draw for action
460 and changes no original assets or `.pet`, `.dog` or `.cat` formats.

`tests/petz/native-snow-scene-run-and-slide.test.mjs` covers both species mappings,
call order and the direct-helper guards. Original byte and script evidence is
checked by `tests/petz/test_native_snow_scene_run_and_slide.py`. The
[selected browser check](../../../testing/rooms-snow-scene.md#selected-runandslide-completion) passes in
MAIN and WORKER with the male dog: one explicitly selected native goal produces actual
cue-27 launches, continuing movement/deceleration and its own native completion,
then clean shutdown. Natural selection through completed sliding, cat browser
playback and persistence of the resulting effects remain unverified.
