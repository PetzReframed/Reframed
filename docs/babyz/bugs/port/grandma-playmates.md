# A visit to Grandma could split up a group

When the active baby left for [Grandma’s House](../../storage.md#grandmas-house), the house picked the first other baby in the roster. That could bring in a baby who had been sitting out and leave both playmates behind. A returning visitor also started alone.

[Play Together](../../../../web/babyz/house-playmates.mjs) reports the babies who joined. This includes babies in a crib and excludes changes still waiting for **Apply**. The [house](../../../../web/babyz/storage-page.mjs) saves care before recording a new group in the tab. When the active baby goes away, the first remaining playmate leads the group. Bringing a visitor home through either menu keeps the group together in the returning baby's last room. **Switch Baby** still starts solo play.

The original [return dialog](../../save-layout.md#the-house-and-grandmas-house) checks for three babies before offering a return. The browser counts the babies in play because it can keep more adoptions at home. With no access to session storage, the visit still works with one baby.

[House tests](../../../../tests/babyz/babyz-storage.test.mjs) check a departing player, a departing guest, a baby outside the group and a full house. [Playmate tests](../../../../tests/babyz/house-playmates.test.mjs) check the crib count. The [browser check](../../../../tests/babyz/check_built_house.py) looks for the playmate after a return through File Manager.
