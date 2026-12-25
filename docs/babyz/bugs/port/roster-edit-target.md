# Previewing a different baby could rename the baby in play

Choosing a baby in the roster changed the portrait. The name and appearance fields still belonged to the active baby. Pressing **Save** could rename that baby and move their Baby Book even though the player had picked a different face.

In the original game, `PetzApp::DoWM_COMMAND` passes the chosen adoption index to `DoRenamePetDialog` (VA `0x50bfe5` and `0x51c36d`). The [browser house](../../../../web/babyz/storage-page.mjs) gives the selected playmate a separate **Rename** button. It saves any pending care first, checks the name and record again and carries the Baby Book to the new name. A playmate keeps a separate live copy of their progress. The new name also reaches that copy, the progress card and the voice controls. The roster shows whose fields are on screen and disables **Save** and **Adopt Another** while showing another baby. Selecting the active baby again restores access to the pending edits. **Switch Baby** starts the selected baby in solo play.

**Rename**, **Switch Baby**, **Send to Grandma's House** and **Bring Home** recheck the name in the chosen list. Two households can share the first roster key, so these commands also compare the first baby's identity when choosing that baby. A stale choice leaves the current group and visits alone.

The [roster tests](../../../../tests/babyz/babyz-storage.test.mjs) check both books and the group during a preview, a name change in another tab and a replacement first baby under the same name. The [three-baby house check](../../../../tests/babyz/check_playmates.py) follows the renamed guest through all seven rooms and a reload.
