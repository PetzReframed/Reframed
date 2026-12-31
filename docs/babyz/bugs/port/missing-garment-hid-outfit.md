# One missing garment hid the rest of an imported outfit

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A saved baby wearing a familiar diaper and hat could arrive without either
if a third garment was unavailable. The house required the whole outfit to
pass the native writer's checks before it could show any of it.

The original `Clothing::LoadClothingSpec` tries slots 1 through 20. After
reporting an unavailable garment, it continues with the next slot
(`0x4417c4–0x4417f4`). The [house](../../../../web/babyz/storage-page.mjs)
can now display the [recognized garments](../../../../web/babyz/care-fields.mjs)
without treating that partial outfit as a replacement for the saved one.

The same routine (`0x4416c9`) skips a slot when the first byte of either
path is zero. The house used to treat a blank path like an unterminated
string and leave out the rest of the outfit. With the right kind in the
slot and a terminator in each field, the house now treats the piece as
unavailable. The [partial wardrobe cases](../../../../tests/babyz/partial-wardrobe.test.mjs)
check both paths on socks and a hat. Download and Restore protect the
whole slot, including any bytes after the terminators.

The [storage regression](../../../../tests/babyz/babyz-storage.test.mjs)
imports a generated baby with unavailable socks between a diaper and a hat.
It checks both visible pieces, a change of clothes, a care restore and
rejection of an edited unknown slot. Download and File Manager carry the
removal of the hat while preserving the unavailable socks, the related
clothes, remembered names and both portraits. A ZIP keeps the entire
browser outfit. The [transfer rules](../../clothing.md#taking-an-outfit-with-a-saved-baby)
describe which changes travel together. The
[installed comparison](../../../../tests/babyz/test_installed_clothing.py)
checks the loader call, error report and jump back to the slot increment.
