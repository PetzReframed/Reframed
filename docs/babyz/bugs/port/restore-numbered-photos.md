# Restored photos were missing from Baby Books and frames

Each camera starts numbering photos at zero. Restoring a backup from a different browser could leave an empty frame or book page because the gallery already had a different photo under the same name.

[Restore](../../../../web/babyz/backup.mjs) reserves the names in the backup and the local gallery. It finds a free number for each collision and updates the links in the incoming records. The original name and file digest must both match. A page that referred to a deleted photo must not start showing the unrelated picture that took its place.

The [gallery transaction](../../../../web/shared/browser-picture-keep.js) rechecks names before committing. If another tab took a name, or a picture could not be packed, Restore stops before changing the household. Existing photos stay put.

[Gallery tests](../../../../tests/babyz/babyz-photos.test.mjs) cover two households, a repeated restore, a deleted photo, a full gallery and a conflicting write.
