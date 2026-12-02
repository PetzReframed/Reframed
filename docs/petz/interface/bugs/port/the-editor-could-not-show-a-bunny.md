# The editor could not show a bunny

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

Tools > Editor showed no picture of a bunny: its preview stopped with "The game holds no LNZ resource CATMASTER." in
place of the pet. This page gives the failure, its cause, the fix and the checks.

**Cause.** The [editor's preview](../../pet-editor.md#the-preview) read the species' master definition (`CATMASTER`)
from the breed's resources and required it. A breed's packet holds the master only when its definitions name one, and
the Bunny's do not (its `BN.lnz` has no `[Default Linez File]`), so the game holds none for a bunny, and every bunny's
preview was refused.

**Fix.** The master is optional in the preview
([`preview-model.js`](../../../../../web/petz/editor/preview-model.js) `createPreviewModels`). It gives a definition
without `[Eyes]` or `[256 Eyelid Color]` those rows; a saved pet's definition has both, since the game's LnZ writer always
writes them ([`native-lnz-materialized-writing.js`](../../../../../web/petz/native-lnz-materialized-writing.js)). Without
a master its sections are empty, and a definition without `[Eyes]` is refused by the eyes' own check
(`petEditor.refusal.model.eyeRows`).

**Checks.** [`tests/petz/pet-picture-render.test.mjs`](../../../../../tests/petz/pet-picture-render.test.mjs) draws a
breed written in the test whose packet holds no master from the definition's own `[Eyes]`, and refuses the definition
without them; [`tests/petz/pet-picture-original.test.mjs`](../../../../../tests/petz/pet-picture-original.test.mjs)
draws the male bunny built by role from its saved file with the Bunny's packet and look textures, each frame covering at
least 0.9 of its balls. Both passed on a development machine with the asset tree. They draw the editor's model outside
the browser; no browser check has opened the editor on a bunny.
