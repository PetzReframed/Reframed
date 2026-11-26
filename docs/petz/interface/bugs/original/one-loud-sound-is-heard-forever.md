# One loud sound made Petz 4 pets react to "a sound" forever

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

In Petz 4, whose voice commands the port reproduces as an option, a pet repeated its reaction to "a sound" on every update after the first sound it did not recognise. This page gives the evidence in the original program, the port's correction and the checks that verify it.

*Port option: voice commands.* The "heard a sound" flag (`+4917`) is set by
event 0x34 (`4fa0eb`) and cleared only by `InitPetSprite` (`4ccce3`). After the
first unrecognized sound, `HandleVoiceRecognition` (`4ea650`) retried the sound
reaction on every update without a word. The port clears the flag when the
reaction runs. Tests as for [the toy words](every-toy-word-fetches-a-shell.md), including a byte scan of every `+4917` access.
