# A backup could contain a baby too large to restore

Restore accepts saves up to 1 MiB. Back Up used to write larger saves into the ZIP, so Restore could refuse a backup the same page had just made.

[Back Up](../../../../web/babyz/backup.mjs) now checks each save against the same limit before writing the archive. It explains the limit and leaves the baby in the browser. [The backup test](../../../../tests/babyz/babyz-backup.test.mjs) checks both the refusal and the saved copy.
