# Building at the side of a tower

When a baby lands beside a wide tower, the outside block can belong to a structure held together by a different block. The search for a column top and the test for placing a block both expected the outside block itself to hold the structure. The baby could reach the right spot and still miss a supported drop.

[Block play](../../../../web/babyz/blocks.mjs) keeps the outside block as the point the baby sits beside. When the baby reaches or drops a block, it looks up the structure that currently contains that point. A different tower cannot accept a missed drop.

The [block tests](../../../../tests/babyz/blocks.test.mjs) place a block above an outer member, check the new top and try a second drop over another tower.
