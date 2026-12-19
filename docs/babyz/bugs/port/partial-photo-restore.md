# A failed restore could leave photos in the gallery

Restore used to finish adding photos before it wrote the baby and room records. If the browser refused a record because storage was full, the profile kept its old baby alongside photos from the failed restore.

[Babyz Restore](../../../../web/babyz/backup.mjs) now writes the selected records while [the photo transaction](../../../../web/shared/browser-picture-keep.js) can still abort. A refused write cancels the additions. If the photo transaction fails to finish, Restore puts back the previous records.

[The photo tests](../../../../tests/babyz/babyz-photos.test.mjs) simulate both failures and check that existing gallery entries survive. The two browser stores have separate transactions. This recovery covers errors returned to the page. It cannot run if the browser process stops during a restore.
