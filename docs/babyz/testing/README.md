# Testing

[Documentation](../../README.md) | [Babyz](../README.md)

Babyz checks combine fast asset-free fixtures for pull requests, rebuilt stock-house checks in Chromium, and optional comparisons against a local Babyz installation.

| Page | Contents |
| --- | --- |
| [Authored browser checks](authored-browser-checks.md) | Asset-free Chromium scenarios covering pickup, landing, storage, picture frames, feeding, closets, voice, and room toys. |
| [Check the rebuilt house](../assets.md#check-the-rebuilt-house) | Stock-asset rebuild checks, `Rebuilt*Tests` resource comparisons, and end-to-end seven-room Chromium verification. |

## Running checks locally

- Run JavaScript component suites with `node --test tests/babyz/*.test.mjs`.
- Run Python unit and fixture suites with `python -m unittest discover -s tests/babyz`.
- Run rebuilt stock-house comparisons after `python -m tools.babyz.assets build` with `python -m tests.babyz.check_rebuilt build/resources/babyz/source`.
- Installation-backed tests under `tests/babyz/test_installed_*.py` and `tests/babyz/check_original_*.py` require `BABYZ_GAME_DIR` and skip when it is unset ([environment names](../../setup/environment.md)).
