# The house lost a saved face shape

A baby with a modified head or eye position could arrive in the house with the stock face. The house selected a stock projection from the adoption seed even when the two appearance records agreed on different offsets.

[The importer](../../../../web/babyz/save-layout.mjs) accepts one to five distinct `[Move]` rows for the head, eyes and irises. Each coordinate may range from −96 to 96. The rotation reference must be the moved ball. A valid list replaces the stock moves, including when it leaves a ball out. A `[Project Ball]` list can change the distance from ball 4 to the head, ball 63, to between 50 and 150 percent. The stock rule for an added ball does not move a point in the base skeleton. Unsupported moves and projections fall back independently. The file keeps its original rows.

[The converter](../../../../tools/babyz/baby_model.py) keeps the six original points and their angles for each pose and each end of an expression. Reversing a rounded projection can lose a coordinate. [The house](../../../../web/babyz/live-models.mjs) turns each offset and then projects the head, following [the order in the original game](../../poses-and-saves.md#pickup-and-landing). It calculates expression changes between the adjusted endpoints. A stock face uses the existing prepared poses.

[Generated saves](../../../../tests/babyz/house-appearance.test.mjs) cover the bounds and fallback. [Generated frames](../../../../tests/babyz/test_house_appearance.py) include points used only by an expression. [The installed comparison](../../../../tests/babyz/test_installed_adoption.py) checks four angles and two expressions against a separate conversion of the same appearance. Both pictures use Reframed's renderer.
