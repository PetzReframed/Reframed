# Repeated saves filled local storage

Saving the same draft repeatedly created new copies in File Manager without
using another slot for an open draft. A connected client could fill the
player's storage this way.

The [workspace](../../../../../desktop/src/editor-workspace.js) counts copies
and their total bytes separately from open drafts. It reserves both before
each write and releases them on failure. Moving drafts to the Recycle Bin through a connected tool also uses this
allowance. The player can still use Save Draft and Discard.
