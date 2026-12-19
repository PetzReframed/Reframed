# The medicine tip and the Kitchen's High Chair

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Medicine](../../illness.md#the-medicine)

The original provides a way to get a Medicine Dropper in the Kitchen. That rules out the claim that the tip names an unreachable room. Whether a seated baby completes the dose in a running original game remains unverified.

**The Kitchen bottle.** The [left cabinet](../../kitchen.md#the-left-and-middle-cabinets) starts with a Medicine Bottle in its single slot. Cabinet number 1 selects `\Resource\Toyz\Medicine Bottle.toy` in `SpriteCabinet::initfill_contained_sprites` (Kitchen RVA `0x68e1`, Babyz.exe VA `0x65c623–0x65c6ec`). The door accepts a press when the shell's right edge exceeds 950. Taking the bottle from the open cabinet brings it out of Limbo into the room (`0x65c90a–0x65c91a`). The [Clothes Closet](../../rooms.md#the-medicine-cabinet) also supplies bottles. The hand can stay in the Kitchen throughout.

**The dropper.** Set the bottle down and press its top. The [bottle's click routine](../../toys.md#the-medicine-bottle) checks that its host is an `Area` (module RVA `0x1317–0x133e`). The capped resting frame is 81 pixels tall, and the top 41 pixels are the dropper's press region. The routine loads `\Resource\Toyz\Medicine Dropper.toy`, puts the new toy in the hand, moves it into the same room and uncaps the bottle (`0x13e3–0x1497`). The dropper itself has no slot in the closet catalogue.

**The tip.** Both toy modules hold the text "When sick, sit your Babyz in the High Chair to give them Medicine." After making the dropper the bottle copies its first banner text to `BannerAble::s_BEvent` (RVA `0x149d–0x14ae`). Plan 15 and the seat's state 25 both check [medicine](../../illness.md#the-medicine) at the baby's mouth (VAs `0x56d90a–0x56d955`, `0x5c588f–0x5c58da`). The connection from the text resources to the visible banner has not been traced.

**On the pages.** The Kitchen and Clothes Closet both supply a dropper from the bottle. The house page supports [giving a dose on the floor](../../illness.md#the-medicine-on-the-pages). Its seated feeding does not yet apply the medicine test. The pages have no banner.

**Evidence.** The [Kitchen comparison](../../../../tests/babyz/test_installed_kitchen.py) checks first contents, the [cabinet comparison](../../../../tests/babyz/test_installed_fridge.py) checks the doors and shelves, the [medicine cabinet comparison](../../../../tests/babyz/test_installed_medicine_cabinet.py) checks the bottle's clicks and both texts, and the [illness comparison](../../../../tests/babyz/test_installed_sickness.py) checks the two high-chair tests.
