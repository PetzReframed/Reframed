# Babies missed feeding tools, flowers and butterflies

A baby could drink milk or chase a butterfly without ever recognizing that kind of object. The house left class numbers off the feeding tools, seeds and visitors. It also excluded a Spoon, a Medicine Dropper and a rooted plant from the [investigation](../../autonomous-play.md#investigating-an-unfamiliar-toy).

When the baby gets a turn to investigate a Milk Bottle, Medicine Dropper or Spoon in the hand, it learns the class straight away. The baby can watch a flower where it grows. A butterfly keeps its own class and position while it flies. Losing sight of it before discovery leaves the class unknown.

The [stock comparison](../../../../tests/babyz/test_installed_event_search.py) checks the three tools and the separate class entries for seeds, boxes, the Flowers bowl and its visitor. The [room tests](../../../../tests/babyz/idle-goal.test.mjs) check that the baby keeps the classes separate and leaves the items in place. The [plan tests](../../../../tests/babyz/goal-manager.test.mjs) cover the immediate recognition of feeding tools and the watch for a rooted plant.
