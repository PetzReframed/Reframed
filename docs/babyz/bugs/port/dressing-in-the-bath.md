# A baby could wear a fresh diaper in the bath

Dropping a diaper on a baby in the water could put it on and prevent the bubble suit from appearing on pickup. During the glide into the tub, pressing a shirt could take it off instead of lifting the baby.

The original [clothing drop](../../clothing.md#putting-clothes-on) asks the area for its direct children with flags zero (`0x698fea`, `0x5e41ef`). Taking clothes off also requires the area as the baby's host (`0x586c8b`). The [bath](../../clothing.md#the-bath-and-the-bubble-suit) takes the baby inside when the glide starts (`MoveAlpoInside`, BathTub RVA `0x22c0`). Lifting the baby returns it to the room (`0x539f95`).

[The house](../../../../web/babyz/entry-playback.mjs) now skips the bather when looking for someone to dress and skips the clothing hit test for a press on that baby. A playmate outside the tub can still take the garment. The [generated cases](../../../../tests/babyz/nursery-crib.test.mjs) cover an early lift, a diaper and shirt dropped in the water, the bubble suit and dressing on the floor. The [clothing](../../../../tests/babyz/test_installed_clothing.py) and [bath](../../../../tests/babyz/test_installed_bath.py) comparisons check the original instructions.
