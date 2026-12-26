# Buttons shifted on hover in the AI Asset Editor

Moving the pointer over buttons in the [AI Asset Editor](../../asset-editor.md) reset their padding, alignment or font size: **Select All** jumped toward the middle of the Drafts header and grew larger, and the footer (**Export…**, **Install…**, **Close**, **Help**), Test Pen and session buttons shifted or shrank on hover or press. The Drafts header and action buttons also sat above the **Folders** tree instead of beside the draft list.

The shared [classic dialog sheet](../../../../../web/shared/browser-classic-dialog-style.js) resets push-button margins, padding and font inheritance on `:hover:not(:disabled)` and `:active:not(:disabled)` with four-class specificity, which outranked the editor's two- and three-class `.panel` button selectors.

The [editor](../../../../../desktop/src/asset-editor.js) now scopes all panel and sub-dialog push-button styles above the shared hover and active rules with stable pressed padding, keeps **Select All** and **Clear** at a fixed width on the right edge after the item count, gives the **Rename session**, **Export** and **Install** prompts classic window frames and buttons, and places the Drafts header and action buttons below **Folders** directly above the list.

The [layout unit test](../../../../../desktop/tests/editor-layout.test.mjs) checks that every push-button rule in the editor outranks the shared hover and active rules and verifies the Drafts toolbar DOM order. The [browser check](../../../../../tests/petz/check_browser_asset_editor.py) verifies the vertical placement above the list and that hovering and clicking **Select All**, **Clear** and the panel controls keep their positions and sizes intact.
