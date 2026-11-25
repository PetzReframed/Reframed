# Petting a pet in the Adoption Center stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

Hovering the cursor over a slot pet in the Adoption Center stopped the game, because the port's petting cast had no answer for the Adoption Center's Area. This page gives the failure, its cause, the fix and the check that passes with it.

The
port already returned null for the root, Crib, Family Room and Nursery Areas;
the Adoption Center's `Area_AdoptionCenter` (RTTI: DownloadArea, Area, Host, …)
was missing, so hovering a slot pet stopped the game at
`castPettingAttachment`. The production page also lacked the automatic storage
for the reward notice (`+8a8`, `getNativePetGoalNotificationStackBytes`), so no
browser-page petting had reached that step. With both fixed,
`check_browser_native_adoption_petting.py` strokes a slot pet into StatePetting
on the production page.
