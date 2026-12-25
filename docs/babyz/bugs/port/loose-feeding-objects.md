# A baby overlooked food on the floor

A baby could cry for a Milk Bottle beside it or miss a lesson about a nearby Banana Food Jar. Holding up the jar could also leave the baby looking at a different copy. The room search and the offer check looked for ordinary toy drawings. The Kitchen gives bottles, Spoons and food containers their own drawings to show the grip, the serving or the level left in the container.

## What the game checks

`BabySprite::GenericFindDesktopConceptMatch` asks for toys, compares word concepts and keeps the nearest matching draw point (`0x594b40–0x594e31`). [Requests and cries](../../autonomous-play.md#asking-for-the-player-or-looking-for-a-toy) use this search. A [lesson](../../voice-recognition.md#teaching-with-a-toy) checks the offered object first (`0x59a46a–0x59a4bc`) and checks the room again after the conversation (`0x54f190–0x54f1a1`).

The Milk Bottle sets concept 108 (`0x69ffd0`). The [jars and bowls](../../kitchen.md#the-refrigerator) set 111 through 116. `SetFood` gives a Spoon the word of its serving (`0x63cad9`, `0x63e251–0x63e25d`). `ClearFood` removes the food and resets Edible and flavor while leaving the word in place (`0x63e1cc`).

Below fullness 10, any positive value of Edible can comfort a crying baby (`0x52fc6e`). This includes a jar or bowl. An empty Spoon has Edible zero. Its last word can still match a favorite food (`0x590866`). [Event checks](../../../../tests/babyz/goal-manager.test.mjs) cover the threshold and that distinction.

## On the page

[Entry playback](../../../../web/babyz/entry-playback.mjs) includes the separate drawings in room glances and searches. A baby can recognize a class and pick it for ordinary play before knowing its name. A lesson follows the chosen copy while it remains available, including [one held by the player](teaching-with-food-in-hand.md) or [a playmate](../../voice-recognition.md#teaching-with-a-toy). The house skips stored copies, cribs and high chair slots. It leaves the original's extra search among contained sprites open.

When the player holds up a jar or bowl, the baby checks the offer for a lesson first. Listening for an answer blocks the [ordinary offer test](../../toys.md#the-offer-test) at `0x5566be`. Otherwise a baby can swat the container in the player's hand. A requested food passes the first chance check. Edible above zero adds a second 75 percent chance of leaving it alone (`0x556a29–0x556b0b`). A successful swat runs the container's drop effect and leaves it in the hand (`0x69dfe9–0x69e12b`).

[Kitchen controls](../../../../web/babyz/kitchen-fridge.mjs) stop a moving [Spoon](../../../../web/babyz/spoon.mjs) or [Milk Bottle](../../../../web/babyz/milk-bottle.mjs) at pickup. The house draws the tool's size from 55 to 65 at first play and keeps it on that copy. Size 100 sends a jar or bowl to the swat. Playing with food leaves the [meal rules](../../feeding.md#spoon-and-hand-feeding) in force.

[Room cases](../../../../tests/babyz/idle-goal.test.mjs) exercise recognition, crying, proximity, lessons and changes of copy. [Utensil cases](../../../../tests/babyz/kitchen-spoon.test.mjs) and [jar cases](../../../../tests/babyz/kitchen-fridge.test.mjs) cover pickup during motion, a second baby's attempt, release and a swat. These checks use prepared scenes. The interactions have not been compared with the running original.
