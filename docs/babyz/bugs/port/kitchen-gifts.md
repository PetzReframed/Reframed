# Babies passed over Spoons and Milk Bottles when choosing gifts

A baby could pick up a loose Spoon or Milk Bottle during ordinary play but leave it lying there when choosing a [gift](../../autonomous-play.md#bringing-a-toy-to-a-playmate). The search used the room's movable toy drawings. The Kitchen draws these two tools separately to show their grip and feeding points.

## What the game checks

The gift goal and the [directed throw](../../autonomous-play.md#throwing-a-toy-at-a-playmate) both call `FindSmallDesktopToy` (`0x5433da`, `0x54f676`). It asks for size at most 40, then at most 80 if nothing qualifies (`0x596f45–0x597149`). With favorites disabled, `GenericFindDesktopToyMatch` lists toys, removes rooted sprites, applies the size limit and draws a random match (`0x59485d–0x594a46`). A [Spoon or Milk Bottle](../../feeding.md#reaching-for-the-tray) has size 55 to 65. The jars and bowls have size 100.

The [gathering goal](../../autonomous-play.md#gathering-toys) accepts size up to 99. It measures the distance from each toy's draw point to the collection spot, rounds it and skips a toy within 100 pixels (`0x58eb2f–0x58ec75`).

## On the page

[Entry playback](../../../../web/babyz/entry-playback.mjs) includes both tools in the searches that can select them. Their size range lets the game keep the individual size draw for the first play. The page screens out stored toys, tray slots and occupied copies before drawing. The original can draw a second time after picking a contained sprite (`0x594a46–0x594ab5`).

When the giver names a gift, the [recipient can learn the word](../../voice-recognition.md#learning-an-objects-name). Milk has concept 108. A Spoon carries the food's concept, including after the last bite. An exchange leaves the meal and the amount of food unchanged.

[Playmate tests](../../../../tests/babyz/idle-goal.test.mjs) cover both size limits, a recipient learning milk or banana, a tool taken before pickup, directed hits, gathering at the distance boundary and unavailable copies. The [gift](../../../../tests/babyz/test_installed_glance.py) and [goal](../../../../tests/babyz/test_installed_goal_manager.py) comparisons cover the original selection instructions. The exchanges have not been compared with the running original.
