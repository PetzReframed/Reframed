# Restoring a baby could discard unsaved practice and clothes

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

When browser storage filled during play, a lesson or outfit could remain only in the
current visit. Restoring an earlier `.baby` reloaded the house even if the file could
not store those changes.

[Restore](../../../../web/babyz/storage-page.mjs) now saves outstanding browser settings
for the selected import in the same operation as the file. Values supplied by the
file take precedence. If a write fails, earlier writes roll back and the house stays
open. Free some space and try again, or use **Back Up** to take a ZIP of the visit.

[Generated tests](../../../../tests/babyz/babyz-storage.test.mjs) refuse an outfit
write after a lesson, check for partial changes, then free space and restore the
same file. They also check that a readable earlier word list replaces new toy words
even when those words had not yet reached storage.
