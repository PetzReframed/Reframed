# A shared pet could disappear while being adopted

Adopt Now played its sound before the server accepted a visit and before the
browser saved the pet. The server deleted the shared file on acceptance. If
the game stopped or the first write failed, the listing could disappear
without a saved pet in the new household.

A visitor already walking through the door could also leave during a dialog.
A late renewal could see a conflict because the server had accepted the
adoption, then send the pet home while the game was saving it.

The [Adoption Center](../../rehoming-and-sharing.md#rehoming-a-pet) checks
the same visitor and slot across the dialogs. The visit clock, late polls and
renewals cannot end a visit during confirmation or the first save. A failed
write leaves the adoption sound silent. The server keeps the offered file
and its companion files privately for
[recovery](../../../../setup/deployment-settings.md#recovering-an-adopted-pet).
An expired visit without an accepted adoption returns to the list as before.
