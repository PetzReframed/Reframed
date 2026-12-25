# Saved details moved with the wrong part of the baby

A detail added to a sleeve could hang in midair while the baby reached for a toy.
A line joining a curl to a hand could also stretch when the baby looked away.

The house used fixed arm lists for the original 120 balls and the two grips.
It assigned extra points to the head from the parent and the area in the saved
row, without checking the line at the other end. It also kept the original
hairstyle’s turns when an edit changed a curl’s body area.

[Saved attachments](../../../../web/babyz/live-models.mjs) now take their
[turns](../../../../web/babyz/ball-model-drawing.mjs) after the house resolves
visible endpoints. The right sleeve follows the reach, then both sleeves turn
with the torso. The same points determine draw order and picking.

[Generated cases](../../../../tests/babyz/house-appearance.test.mjs) cover both
sleeves, a curl reassigned to the body, a hidden endpoint and two lines competing
for an attachment. The [original comparison](../../live-drawing.md#the-turn-of-the-head)
checks the choice of turn. It does not compare full frames with the running game.
