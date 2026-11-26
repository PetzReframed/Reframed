# Leaving the Kitchen can discard a stored toy's nested contents

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Kitchen cabinet keeps its own inventory when the room closes but does not pass that intent to the toys it retires, so a stored toy such as a Paint Can can lose its nested contents. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original Kitchen cabinet preserves its direct inventory when the room
closes, but does not pass that preservation intent to the toys it retires.
Cabinet initialization sets its embedded Host's persistent flag at `4df83c`.
`Host::~Host` (`4c0620`) saves that Host with persistence enabled
(`4c0681..4c06a0`), then uses ordinary deferred child removal (`4c073b`).
A Paint Can's own Host starts with the flag clear (`4c05b7`). Its later
destruction removes its nested inventory and OnceOnly key; the Can and Brush
color destructors also remove their keys because the game itself is not
closing. Paint Can's original color-removal branch is `49e4c9..49e4f6`.
The saved cabinet row can therefore restore the Can with a newly filled
Brush instead of its saved child. This is separate from saved-ID collisions.

[`native-persistent-retirement.js`](../../../../../web/petz/native-persistent-retirement.js)
retains this intent on the exact saved toy while it travels through Crib and
deferred destruction. Host destruction passes it to eligible descendants;
Paint, Clock, Picture Frame, Carpet, Red Toy Car and Xmas decoration
keyed destructors preserve their current-ID options. The marker is cleared
on canceled removal and final Alpo destruction. Unsaveable, already deleted,
option-excluded and non-toy children retain ordinary deletion behavior.
The correction does not change the global shutdown flag, native Host flags,
deferred deletion order, IDs, random draws or existing save formats.

`tests/petz/native-cabinet-persistent-retirement.test.mjs` covers canonical
Cabinet/Can/Brush owners and Crib membership, ordinary deletion, whole-game
Close, cancellation, native-error cleanup and the excluded-child cases.
All nine checks pass. The maintained persistent case fails with original
core/destructor preimages: Host save flags are `[1,0,0]` instead of `[1,1,1]`.
A reached public WORKER diagnostic also recorded the exact Can/Brush before
exit, deletion of their nested ListSize/OnceOnly keys and colors, and a newly created Brush
on re-entry. Both runtimes pass the public empty-roster, Both-mode Kitchen Paint stack
through exit/re-entry, page refresh and zero-owner Close. See
[the bounded acceptance](../../../testing/rooms-kitchen-and-family-room.md#kitchen-nested-inventory-retirement).
This does not establish arbitrary nested toys or every inheritance path.
