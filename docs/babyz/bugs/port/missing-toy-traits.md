# The Intercom and Block Bucket had incomplete play traits

## Reproduction

Start a fresh Nursery with an Intercom or take a Block Bucket from the Playroom closet. When [weighing the toy](../../autonomous-play.md#how-the-baby-weighs-play), a baby skipped its Mass, Chew, Soft and Fuzzy traits even if the baby had preferences for them. Those four entries in the toy's descriptor were still unknown.

## Cause and fix

[The room](../../../../web/babyz/intercom.mjs) drew only friction and bounce. Both toys use the [same six rolls](../../toys.md#the-block-bucket) as the Drum. Each copy now gets its own values in the original order. When a toy's position is saved, those values go with it. Opening an older record keeps its friction and bounce and draws only the missing traits. Imported placements already supply their own values.

## Checks

The [room tests](../../../../tests/babyz/room-toys.test.mjs) cover the six rolls, a reload with no new rolls and a record with only friction and bounce. The original ranges and order come from [the Intercom module](../../../../tests/babyz/test_installed_event_search.py) and [the bucket initializer in the executable](../../../../tests/babyz/test_installed_block_bucket.py).
