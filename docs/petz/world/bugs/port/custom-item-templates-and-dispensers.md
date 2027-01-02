# Custom item templates and multi-record dispensers were refused on import

Custom `.toy` and `.clo` files failed to import in three cases: clones of
multi-record dispensers such as Candy Hearts, retail Petz 4 and Petz 5 items
whose `SetAdjValue` properties were edited in place (for example with Tinker),
and items compiled from the C++ item SDK.

First, [`legacyToyChildren`](../../../../../web/petz/native-legacy-toy-load-info.js)
omitted `Toyz/Candy Hearts.toy`, `Toyz/Cheese.toy`,
`Toyz/Love Potion Bottle.toy` and `Toyz/Yellow Cat Dancer.toy`, and
`legacyToyChildSeriesCount` lacked the three numbered treat sprites of Candy
Hearts (`TREA_H1` through `TREA_H3`). In addition,
[`createNativeSpriteFood`](../../../../../web/petz/native-sprite-food.js) and
[`createNativeYellowCatDancer`](../../../../../web/petz/native-yellow-cat-dancer.js)
loaded selector 1 from the stock container path rather than
[`nativeToyDispenserPath`](../../../../../web/petz/native-breed-load-info.js).
Second, [`browser-item-file.js`](../../../../../web/petz/browser-item-file.js)
required an exact `.text` SHA-256 match against
[`NATIVE_ITEM_CODE_EVIDENCE`](../../../../../web/petz/native-item-code-evidence.js).
Any edit to a `SetAdjValue` (`+0x190`) immediate operand changed the `.text`
digest, as did compiling a custom `Sprite_Bowl` or other item class with a
different compiler.

The importer now maps all four dispenser families, converts all three Candy
Hearts child filmstrips and normalizes blanked `BEVENT_*` treat banner tables to
`BEVENT_TREA_H1` through
[`native-texture-resources.js`](../../../../../web/petz/native-texture-resources.js).
When a `.text` digest does not match directly,
[`scanSetAdjectiveCalls`](../../../../../web/petz/native-item-adjective-code.js)
and [`NATIVE_ITEM_PROGRAM_SIGNATURES`](../../../../../web/petz/native-item-program-signatures.js)
restore stock `SetAdjValue` immediates to verify adjective-edited retail modules
against `NATIVE_ITEM_CODE_EVIDENCE`, or match structurally verified C++ SDK and
Petz 3 PE32 DLLs by their four required item exports, host executable imports,
C++ RTTI class hierarchy, category adjective and filmstrip group counts while
still rejecting corrupted retail binaries. Extracted adjective overrides are
stored on the prepared item record and
[`PREPARED_ITEMS_CACHE_VERSION`](../../../../../web/petz/browser-prepared-items-cache.js)
is bumped so cached items re-prepare cleanly.

[`browser-item-file.test.mjs`](../../../../../tests/petz/browser-item-file.test.mjs)
and [`native-custom-items.test.mjs`](../../../../../tests/petz/native-custom-items.test.mjs)
verify multi-record dispenser clones, blanked Candy Hearts treat banners,
adjective-edited retail binaries, C++ SDK food and water bowls, and rejection of
corrupted retail code sections.
