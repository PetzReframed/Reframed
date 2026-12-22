# Milk and medicine could not interrupt a pillow sit

An awake baby on a [White or Blue Pillow](../../toys.md#the-white-and-blue-pillow) could notice the Medicine Dropper or Milk Bottle in the player's hand. [Entry playback](../../../../web/babyz/entry-playback.mjs) discarded the glance before the baby could respond. The held toy could aim at a more distant playmate instead.

## Offering the toy

The held toy can send event 20 every fifth update, with a wait of 70 updates for the same toy (`0x57fea5–0x57ff36`). The pillow goal leaves byte `+0x19` clear (`0x547814–0x547825`, `0x5aa6ff`). Both `HandleEvents` and `SearchAndAddGoal` allow that goal through to the search (`0x53073c`, `0x531062`, `0x5ad153–0x5ad177`). The dropper and bottle compare distances from their tips to the babies' mouths (`0x62514e`, `0x67bf14`).

The baby can now draw [goal 34](../../illness.md#the-medicine) during the sit, subject to the same room margins, comfort and refusal checks as on the floor. It ties the pillow's goal 18 at priority 99 (`0x54e238`, `0x5ca8a9`). The newer goal goes first and the old one waits with status 2 (`0x5ab83f–0x5ab860`, `0x5ab921`). On resuming, plan 22 starts the sit again and watches the pillow's center (`0x56f712`, `0x5cab7c–0x5cabcd`). A baby put down asleep goes straight to sleep instead (`0x5ca763`).

[Room tests](../../../../tests/babyz/idle-goal.test.mjs) cover the dose, refusal, moving the pillow after a dose, aiming between two babies, a nap and the front edge. [Installed comparisons](../../../../tests/babyz/test_installed_sickness.py) check the search, distances and priorities. The movement and timing have not been compared with the running original.
