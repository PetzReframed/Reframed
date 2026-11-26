# Night Lights crash when a container owns them

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Cat and Paw Night Lights assume that their direct parent is a room, so a light inside a Basket reads through an unchecked cast and the game crashes. This page gives the evidence in the original program, the port's correction and the checks that verify it.

Both original Cat and Paw Night Lights allow Basket admission, but their
update routine assumes that the direct parent is a room. It reads the parent
Host at `10001609`, casts it to Area at `10001628`, then dereferences the
result at `10001642` without checking it. A Basket Host is not an Area.
The drop routine repeats the unchecked cast at `100018b3` and dereference
at `100018c4`. The original contains no ancestor-room lookup.

This is reachable through ordinary containment: `Sprite_Cloc` enables
basket admission at `495c7c`; Basket update `493400` calls Alpo update
`4a7670`, whose Host update `4c0c20` traverses the Basket's children and
calls each child's update slot.

[`native-toy-night-light.js`](../../../../../web/petz/native-toy-night-light.js)
treats a failed direct-parent Area lookup as no wall outlet. Ordinary clock
updates still run; a drop takes the existing physical/off branch. It does not
mount a contained light against the surrounding room's wall. Direct-room
outlet behavior, RNG, ownership and original save formats remain unchanged.
Unknown parent tables still require their explicit RTTI service.

Eight Cat/Paw, Basket/null-parent update/drop regressions failed before the
correction. The full Night Light suite now passes 17 tests, including existing
wall-outlet behavior and the unknown-table boundary. Eight source checks pin
both original modules, the unchecked casts and inherited basket eligibility
(`tests/petz/test_native_night_light.py`, `tests/petz/test_native_night_light_parent.py`).
The JavaScript regression is `tests/petz/native-toy-night-light.test.mjs`.

These component checks cover both modules. Cat Night Light public pickup,
Basket retention across Castle exit/re-entry, exact recorded save-field
restoration and zero-owner Close now pass in both browser runtimes
([testing](../../../testing/toys.md#night-light-container-ownership)). The light remains off;
its ordinary public drop changes physical 0 to 1, retained after refresh.
A separately public Case-acquired Paw light also passes Basket retention and
exact recorded-field restoration in Catz Castle MAIN/WORKER, remaining
physical/off with zero-owner Close. This does not establish natural Haunted
Mansion stock, wall-outlet mounting, every container or pet-carried workflows.
