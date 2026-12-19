# Dolls turned too fast when picked up

[Babyz](../../README.md) | [Doll models](../../doll-models.md#bugs)

Taking a doll from the Playroom closet made its head turn three units in the first update. The shared rotation code had started deriving acceleration from the rolling toy's speed and ignored the values supplied by the doll.

The [rotation step](../../../../web/babyz/intercom.mjs) now respects the [doll's](../../../../web/babyz/doll.mjs) top speed of three units and acceleration of one and a half per update. The Rattle still uses its own roll speed. The [closet test](../../../../tests/babyz/doll.test.mjs) turns a copy from zero to seven and checks that it faces two and then five on its way, with the grip still under the pointer.
