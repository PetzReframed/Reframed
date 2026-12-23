# A rename could block restoring an earlier download

An imported baby could have a matching saved copy but a different name
in the house. The old name made Restore reject the copy.

Choose the baby first. To restore a playmate, switch to that baby. If
the file carries a different name, [Restore](../../../../web/babyz/storage-page.mjs)
checks that the nonzero identifier matches only the selected baby in
the house, including babies at Grandma's. It applies the current name
to a temporary copy and then runs the usual header, body, care and
portrait checks. It shows both names and checks again after confirmation.
The current name, room and Baby Book stay with the baby.

An unreadable or ambiguous record can prevent this check. A series of
renames can leave different bytes after the name in the header. Those
copies still fail the exact comparison. Use **Import baby** to keep a
separate copy. A prepared page still requires its own matching file.

[Generated saves](../../../../tests/babyz/babyz-storage.test.mjs) cover
cancellation, a dependent, a second copy arriving during confirmation
and changes outside the supported care fields.
