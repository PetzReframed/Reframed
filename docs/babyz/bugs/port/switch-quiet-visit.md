# Switching babies counted play as time away

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Return after three hours away and play for a minute without feeding the baby. Switching to another baby and back could reset energy to 100 and change the course of an illness. The house counted 181 minutes since the last care change, even though the baby had just left play.

The [house](../../../../web/babyz/storage-page.mjs) stops the normal exit saves when it switches babies. It now dates the active visit before switching. This includes [playmates](../../../../web/babyz/house-playmates.mjs) and keeps the time of each baby's last meal. A File Manager upload that leaves everyone playing does not end a visit.

The [storage checks](../../../../tests/babyz/babyz-storage.test.mjs) switch away from a generated import and a visiting adoption at this boundary, check an inactive adoption and resume play with both babies.
