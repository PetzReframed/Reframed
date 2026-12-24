# Unchecked picture references

The [house bar](../../../../web/babyz/house-travel.mjs) and [food stains](../../../../web/babyz/kitchen-fridge.mjs) copied image sources from page data into HTML and SVG attributes. A changed page could point either image at an unrelated resource. Both controls now accept only embedded base64 PNGs and the content-hashed PNG paths written by the [hosted page builder](../../../../tools/babyz/hosted_nursery.py). An invalid frame clears its source so the previous picture does not persist.

[Live drawing](../../../../web/babyz/live-models.mjs) reused frame names in SVG markup. A quotation mark in a frame name could introduce another attribute. Frame references now have to name a local ID. The hand and tray use nonnegative integer ball numbers to identify the parts drawn in front of a toy or tray.

The [bar](../../../../tests/babyz/house-travel.test.mjs) and [stain](../../../../tests/babyz/kitchen-fridge.test.mjs) tests cover both image formats and invalid sources. The [live drawing tests](../../../../tests/babyz/live-models.test.mjs) check a malformed frame name, a non-integer reference and ball zero.
