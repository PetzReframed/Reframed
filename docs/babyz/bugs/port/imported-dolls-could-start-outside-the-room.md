# Imported dolls could start outside the room

A doll whose saved centre was beyond a room edge could be cut off or impossible to pick up. The problem affected imported room placements for dolls drawn live, including the Panda Bear and Pink Rag Doll in the [Nursery](../../nursery.md#resting-panda-bear-and-pink-rag-doll).

The [room preparer](../../../../tools/babyz/nursery_browser.py) sorted a doll using its resting rectangle fitted to the room. It sent only the original centre to the live renderer. The renderer learned the size of the doll when it drew the first pose. The hand already kept later poses in bounds, but a doll out of reach could never start that transition.

The [toy binding](../../../../web/babyz/intercom.mjs) now fits the first live frame to the room when loading an imported placement. A valid browser record takes precedence. If the record does not fit, the binding measures the default pose again. Fitting the starting pose leaves the saved record untouched and does not start a fall.

The [doll tests](../../../../tests/babyz/doll.test.mjs) use generated positions and poses to check each edge, pickup and cancellation, and valid and invalid browser records. These checks use stand-ins for browser elements. They do not establish the exact first update of an imported doll in the original game.
