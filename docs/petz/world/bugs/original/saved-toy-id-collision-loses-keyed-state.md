# Saved toy ID collisions lose keyed state and nested contents

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

When a saved toy's ID is already in use at restore, the original gives the toy a new ID before its initialization, which then reads its saved options and nested contents under the wrong ID. This page gives the evidence in the original program, the port's correction and the checks that verify it.

Original HostLoad `4c15d0` restores a saved toy ID, then calls unique-ID
allocation `4a6ff0` before InitToy `4eb890` and nested Host loading. If the
saved ID is already in use, initialization reads options using the new ID,
although saved keyed attributes and child Host rows still use the old ID.
Paint Brush `49d660` and Paint Can `49e580` demonstrate the current-ID color
reads. The original bodies are pinned by
`tests/petz/test_native_host_save_identity.py`.

The corrected preimage MAIN regression saved Can 131 with adjective 26 equal
to 31 and color 3, containing Brush 132 with adjective 26 equal to 42 and color
11. Restore assigned Can 133: its ordinary saved adjective survived, but its
keyed color became 7. The old nested AlpoInfo was never read; initialization
created Brush 134 with adjective 26 equal to 25 and color 7. This proves a
selected collision trigger, not its frequency in ordinary play.

[`native-saved-toy-read-identity.js`](../../../../../web/petz/native-saved-toy-read-identity.js)
retains the saved name/ID only for that actor's synchronous initialization
reads and its embedded Host's nested load. The live ID remains unique. Host
OnceOnly reads use the saved Host name, while writes use its current name.
Clock, Carpet, Picture Frame, Paint, Red Toy Car and Xmas decoration keyed
reads use this scope. Destruction, deletion and checkpoint writes retain
current identities. Success and exceptions remove the temporary context;
unrelated actors do not inherit it. Original option, Host row and pet file
formats are unchanged.

Both selected MAIN and WORKER regressions preserve all 37 saved properties
and the saved nested Brush identity after reassignment. Can color stays 3;
Brush reads saved color 11, then its normal Added behavior changes the final
color to its containing Can's color 3. The original live pair remains
unchanged. The initial checks perform selected native loading and Close. Separate
selected MAIN and WORKER extensions also pass an actual checkpoint and page
refresh: eight room rows, both one-child Hosts, all four explicit current-ID
color options, IDs 131/132/133/134 and all 37 properties survive. This remains
a deliberately selected collision setup. The separate public Kitchen Paint
stack also passes both runtimes
([nested retirement](../../../testing/rooms-kitchen-and-family-room.md#kitchen-nested-inventory-retirement)).
Component tests also verify exception cleanup. See
[the exact regression scope](../../../testing/toys.md#saved-toy-id-collision-restoration).
