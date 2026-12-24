# The medicine cabinet took toys through the diaper pail

Opening the medicine cabinet and letting go of the Rubber Ducky over the diaper pail could put the duck away. The page asked the pail about dirty diapers only, so toys could reach the cabinet behind the pail.

The [diaper pail](../../clothing.md#the-diaper-genie-on-the-pages) stops a gentle drop from reaching anything behind it. Its drop area starts at row 314 when shut and row 292 when open. Where it meets the cabinet at columns 37 through 52, the duck now falls into the room. At column 53 the open cabinet takes it.

The [pail](../../../../web/babyz/diaper-genie.mjs) passes the bottom of its visible frame to the [closets](../../../../web/babyz/closet.mjs) when the toy's centre lies inside that area. The diaper closet stands in front of the pail, so a clean diaper still goes on the shelf. A dirty one goes into the pail.

The [drop tests](../../../../tests/babyz/diaper-genie.test.mjs) cover both positions of the lid and both kinds of diaper. The [installation comparison](../../../../tests/babyz/test_installed_diaper_changing.py) checks the sorting instructions and all three frame positions.
