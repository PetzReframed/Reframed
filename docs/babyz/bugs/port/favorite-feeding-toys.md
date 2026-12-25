# A favorite Milk Bottle or Spoon could go unnoticed

Leave a Milk Bottle or a Spoon on the floor where a baby can [investigate it](../../autonomous-play.md#investigating-an-unfamiliar-toy). A baby that knows the toy may ask for it or choose another copy with the same word. Choosing it for play does not start a meal. A favorite can also comfort a crying baby.

The house remembered the classes of both tools but skipped their separate layer when looking for a [favorite](../../autonomous-play.md#walking-toward-a-toy). The next search for copies also missed the words these tools use for feeding.

The original compares the first live sprite in each known class (`0x5b5193`). A Milk Bottle is type 36 and a Spoon is type 50. Both have size 55 to 65 (module offsets `0x1147` and `0x1177` for the bottle, `0x115f` and `0x118f` for the Spoon). They pass the type and size tests for the winning copy in `GetAllToys` (`0x5d70e7–0x5d7218`).

`GetAFavoriteConcept` adds the winner's word unless it is −1 (`0x58fd70–0x58fdc8`). A bottle has word 108 (`0x69ffd0`). The Spoon copies the food's word on a dip and keeps it when emptied (`0x63e1cc–0x63e25d`). Even a Spoon without a word can win. In that case the search adds no word and gives no second choice.

[Playback](../../../../web/babyz/entry-playback.mjs) includes the feeding tools on the floor, in the player's hand and carried by a baby. As for other toys, the house takes the room order and then the babies' possessions. It uses class associations where the tools lack full adjective data. The food preference lists and the current favorite toy stay unchanged.

The [play tests](../../../../tests/babyz/idle-goal.test.mjs) cover requests, matching copies, a Spoon after a dip, hands and inaccessible tools. The [installed comparisons](../../../../tests/babyz/test_installed_event_search.py) read the original filters, the toy initializers and the word handling. The choice among copies has not been compared with a running original game.
