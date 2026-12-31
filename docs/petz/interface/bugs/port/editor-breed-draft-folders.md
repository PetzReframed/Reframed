# Finding saved breed drafts in File Manager

The Breeds and species counts included game files but missed editor drafts.
Several revisions could also share the same name in the workbench. The
save confirmation gave the folder without the number File Manager assigned.

[File Manager](../../../../../web/petz/browser-local-files-panel.js) counts
saved drafts and appearance overrides alongside game files. An installed
breed backed by a game file counts once. The
[editor library](../../../../../desktop/src/editor-library.js) returns
the numbered name only after the save commits.

The [draft list](../../../../../desktop/src/editor-drafts.js) reveals the
species folders for a breed and clears a selection hidden by a folder change.
The [connected tools](../../../../../desktop/src/editor-workspace.js)
use the same species categories, including Pigz and Bunnyz for Petz 4.
A pet points to its open breed draft so either can be saved separately.
Filtering only reads the open workbench.
