# Taking a toy from the Toy Closet stopped the game

Taking a starter or ball-family toy from the restored Toy Closet stopped the
runtime with `Native toy spawn requires invokeUnknownNativeSpawnedToyVirtual`.
The failure occurred while selecting the hand cursor, after the toy had been
initialized and attached to the hand.

The [closet pickup sequence](../../../../../web/petz/native-clothes-closet.js)
uses the [Case inventory dispatcher](../../../../../web/petz/native-case-phases.js)
for toys. Starter and ball-family tables enter the
[spawn dispatcher](../../../../../web/petz/native-toy-spawn.js), which handled
initialization, attachment and sound but omitted the next call, `+180`
(`GetGrabCurs`, `4206a0`). The original getter reads the toy's `+366c` cursor
value. The dispatcher now returns that value for its known toy tables.
Unknown tables and unsupported slots retain their explicit errors.

The asset-free component tests in
[native-toy-closet-inventory.test.mjs](../../../../../tests/petz/native-toy-closet-inventory.test.mjs)
exercise the cursor getter and actual shelf-click dispatch across 20 constructed
toy types, including hand attachment, foley dispatch, room admission and shelf
cooldown. The shelf tests replace asset initialization and audio playback while
leaving dispatch intact. The Milk Bottle and Flying Disk cases reproduced the
missing dispatch error before the fix. Unknown-table errors and explicit
overrides are also checked. These component tests do not establish browser
gameplay acceptance.
