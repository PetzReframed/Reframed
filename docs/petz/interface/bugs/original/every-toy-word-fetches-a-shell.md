# Every toy word made a pet fetch a shell (Petz 4 voice commands)

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

In Petz 4, whose voice commands the port reproduces as an option, every toy word made a pet look for a shell. This page gives the evidence in the original program, the port's correction and the checks that verify it.

*Port option: voice commands.* Petz 4's `ReactToVoiceInterpretation`
(`4ea790`) answers every toy word with one AdjMatch, adjective 2 == 26, the
shell class (`4eb307`/`4eb318`). Saying "ball" brought a shell if one was in
the room. The port searches the class of the named toy and keeps the original
outcomes: ball 1, stick 29, milk 18, disk 34, bowl 5, brush 6, chew toys and
dolls 7, garments 9, shell 26. Code: `NATIVE_VOICE_TOY_CLASSES` in
`web/petz/native-voice-recognition.js`. Tests: `tests/petz/native-voice-recognition.test.mjs`,
with pins in `tests/petz/test_native_voice_evidence.py`.

## "doll" does nothing and "clothes" fetches a shell

The jump table (`4eba2c`) sends `chewMan` to the no-op arm and `clothes` to the
toy search. *Port: both search their own class.*
