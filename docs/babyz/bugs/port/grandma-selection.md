# Grandma could only visit with the selected baby

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

The Send button always sent the baby on screen. The original menu lists babies
by name. Its handler subtracts 24000 from the command to get the chosen index
(`0x50c085`), checks for a dependent (`0x517275`) and a last baby at home,
then opens dialog 161 (`0x517303`).

The [house](../../../../web/babyz/storage-page.mjs) lists babies at home beside
the visiting list. The confirmation names the chosen baby. Sending another
baby preserves the current selection and room. The house checks the selection,
name, number at home and dependent status again before writing the visit.

The [storage tests](../../../../tests/babyz/babyz-storage.test.mjs) cover a
cancelled send, changes from another tab and a dependent. The
[original comparison](../../../../tests/babyz/test_installed_save_layout.py)
checks the indexed call and confirmation dialog.
