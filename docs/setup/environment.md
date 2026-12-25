# Environment names for local set-up

[Documentation](../README.md) | [Set-up and deployment](README.md)

Tools and tests never contain the location of something outside the repository. A location comes from an environment
variable or a command-line option; without it a tool stops with one sentence that names the variable, and a test that
needs it skips with that sentence. This page lists the names once. Settings of a running server (`.env`) are in
[deployment settings](deployment-settings.md).

| Name | Names | Read by |
| --- | --- | --- |
| `PETZ_GAME_DIR` | The original Petz 5 installation (the folder that holds `Petz 5.exe` and `Resource`). Read only. | Original-evidence tests and checks under `tests/`. The asset tool takes the same folder as `--game-dir` (`python -m tools.petz.assets extract`, `verify`). |
| `PETZ4_GAME_DIR` | An original Petz 4 installation. Read only. | Tests of the toys, garments and animals restored from the earlier game. |
| `PETZ3_GAME_DIR` | An original Petz 3 installation. Read only. | Tests of the items restored from that game (`tests/petz/test_native_legacy_*.py`, `test_ballz_version_conversion.py`). |
| `ODDBALLZ_DISK_DIR` | The Oddballz installer disk folder. Read only. | `python -m tools.oddballz.assets` (also `--disk-dir`), `server/oddballz/disk.py`. |
| `ODDBALLZ_ESP_DIR` | The folder of downloadable Oddballz eggs (`.esp` files). | `python -m tools.oddballz.assets` (also `--esp-dir`), `server/oddballz/downloads.py`. |
| `BABYZ_GAME_DIR` | An original Babyz installation (the folder holding `Babyz.exe` and `Resource`). Read only. | `python -m tools.babyz.assets` (also `--game-dir`), `tools/babyz/make_site_icons.py`, installation comparison tests under `tests/babyz/`. |
| `BABYZ_SOUNDFONT` | The pinned `GeneralUser-GS.sf2` soundfont file used when rendering Babyz record-player songs. | `tools/babyz/render_songs.mjs` (also `--soundfont`). |
| `PETZ_JXL_TOOLS` | The folder holding libjxl's `cjxl` and `djxl`. Needed only when a picture of an asset tree is added or edited. | `python -m tools.petz.assets`, `tools.oddballz.assets` and `tools.babyz.assets` (also `--jxl-tools DIR`). |
| `PETZ_FLAC_TOOLS` | The folder holding the reference `flac` program. Needed only when a sound of the asset tree is added or edited. A Babyz page prepared with it carries its recordings as FLAC, without it as PCM WAV ([the pages' sounds](../babyz/prepared-pages.md#sounds-of-the-prepared-pages)). The browser workflow's `fixtures` job sets it to the folder of Ubuntu's `flac` package. | `python -m tools.petz.assets` (also `--flac-tools DIR`), the Babyz page preparers under `tools/babyz/`, `.github/workflows/browser-tests.yml`. |
| `PETZ_TEST_PYTHON` | The Python program that Node tests spawn. Default: the repository's `.venv`. | `tests/petz/game-files.mjs`, `tests/petz/build-test-pets.mjs`, `tests/shared/check-release-lockstep.mjs`. |
| `PETZ_NODE` | Another Node.js program for the release lock-step check. Default: `node` on the path. | `tests/petz/check_release_lockstep.py`. |
| `PETZ_MODS_REPOSITORY` | A checkout of the Mods repository. Unset: its comparisons are skipped, or a check that needs it stops. | `tests/petz/browser-mod-manifest-schema.test.mjs` (compares the schema snapshot), `tests/petz/check_reviewed_room_feed.py` (also `--mods`). |

Related names that select a folder inside or beside the build rather than an original installation:
`PETZ_ASSETS_DIR` (a built asset directory other than `build/resources/petz/`) and `PETZ_CLOTHING_PACK_DIR` (the nine
downloadable garments for the reviewed-garment check) are described where they are used, in
[running the game and managing assets](assets-and-running.md) and [test environment](../testing/environment.md).

Example for a PowerShell session (the paths are placeholders):

```powershell
$env:PETZ_GAME_DIR = '<the original Petz 5 installation>'
python -m unittest discover -s tests -v
```
