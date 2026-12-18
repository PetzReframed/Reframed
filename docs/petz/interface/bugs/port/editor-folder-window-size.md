# File Manager changed size in the Editor folder

Switching to Editor made the window shorter and moved the folder list under the pointer. Switching back restored the previous size.

[File Manager](../../../../../web/shared/browser-local-files-window.js) sizes itself to its contents. Editor does not accept uploads. Removing its upload controls and drop area changed the height of the dialog. On narrower windows the toolbar could also lose a row when a folder changed.

Upload buttons now stay in place and are disabled in Editor. The drop area keeps its space while hidden. Open in Editor, Move to Petz and the Case color picker share one space sized for the widest label.

The [browser check](../../../../../tests/petz/check_browser_asset_editor.py) compares the window's position and dimensions before and after selecting Editor. The [folder tests](../../../../../tests/petz/browser-local-files-editor.test.mjs) check that uploads become available again when returning to Petz.
