# Missed recovery in a prepared room without browser storage

With storage blocked, a prepared room used the baby's time away to
start a fresh diaper countdown. Energy, medicine, illness and chicken
pox still came from the old save. Downloading the baby kept those
old values too.

[Room startup](../../../../web/babyz/storage-page.mjs) now runs the same
[return rules](../../illness.md#loading) on the in-memory copy. It leaves
the source file alone. The [storage test](../../../../tests/babyz/babyz-storage.test.mjs)
builds an ill baby with medicine and early chicken pox. It checks the room
and the downloaded copy at 180 minutes and 59 seconds, and one second later.
