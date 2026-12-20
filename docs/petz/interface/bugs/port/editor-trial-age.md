# The Test Pen started at the saved age after selecting Child or Adult

[AI Asset Editor](../../asset-editor.md)

Rotate View kept the preview age with each pet’s position. **Run in Game**
and `pen_run` passed the unmodified draft to the game, so the live actor
always loaded at its saved age.

The [workspace](../../../../../desktop/src/editor-workspace.js) now supplies the selected stage
when starting a trial. The [trial](../../../../../desktop/src/editor-trial.js) changes only its
temporary copy. Child uses the juvenile coat and age 12. Adult uses age 100.
Saved Age keeps the draft’s original bytes.

The [browser check](../../../../../tests/petz/check_browser_asset_editor.py)
reads the age used for geometry on the temporary actor in the game worker
and checks that the original draft retains its age.
