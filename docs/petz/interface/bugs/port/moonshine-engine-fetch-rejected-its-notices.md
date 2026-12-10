# The Moonshine engine fetch rejected its own notices file

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

`python -m tools.petz.fetch_voice_engine` stopped before any download with "Moonshine third-party notices: SHA-256
... does not match the pinned ...", so a deployment could not fetch or refresh the Moonshine voice engine.

**Cause.** The fetcher verifies the tracked notices file `resources/petz/voice/notices/moonshine-third-party.txt`
against `MOONSHINE_NOTICES_SHA256` in `server/petz/voice_engine.py` before it downloads or writes anything. The
project's name in the first line of that file was changed, and the pinned hash still described the earlier text.

**Fix.** The pin is the SHA-256 of the tracked file as it is now. The file is byte-exact in the repository
(`resources/petz/** -text`), so the hash of the committed blob and of a working copy are the same.

**Check.** `python -m unittest tests.petz.test_server_voice`: `FetchScriptTests` compares the tracked file with the
pin and runs the fetcher against a stand-in download. Both failed before the fix. The fetch itself was not run
against the network.

The engine, its pins and its notices are described in
[browser dependencies](../../../../setup/browser-dependencies.md).
