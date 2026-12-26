# Select All shifted on hover in the AI Asset Editor

Moving the pointer over **Select All** in the [AI Asset Editor](../../asset-editor.md) shifted the button toward the middle of the Drafts header and enlarged its label, so clicks missed the control. The Drafts header and action buttons also sat above the **Folders** tree instead of beside the draft list.

The shared [classic dialog sheet](../../../../../web/shared/browser-classic-dialog-style.js) resets push-button margins, padding and font inheritance on `:hover:not(:disabled)` and `:active:not(:disabled)` with four-class specificity, which outranked the editor's three-class `.panel` button selectors and cleared `margin-left: auto` on **Select All**.

The [editor](../../../../../desktop/src/asset-editor.js) now scopes its panel push-button styles above the shared hover and active rules, keeps **Select All** and **Clear** at a fixed width on the right edge after the item count, and places the Drafts header and action buttons below **Folders** directly above the list.

The [layout unit test](../../../../../desktop/tests/editor-layout.test.mjs) checks selector specificity and DOM order, and the [browser check](../../../../../tests/petz/check_browser_asset_editor.py) verifies the vertical placement above the list and that hovering and clicking **Select All** and **Clear** keep the button's position and size intact.
