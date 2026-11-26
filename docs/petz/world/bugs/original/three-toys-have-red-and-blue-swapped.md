# Three toys have incorrect red and blue descriptors

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

In the original, the Blue Tasselled Pillow and two circus balls carry the colour adjective of the other colour, red for blue and blue for red. This page gives the evidence in the original program, the port's correction and the checks that verify it.

Adjective 6 describes an object's color. The original Red and Blue Pillow
and Red and Blue Feather property bodies independently establish red as 2
and blue as 5. Three other modules disagree with their original sprite art:

| Toy | Original value | Corrected value |
| --- | --- | --- |
| Blue Tasselled Pillow | 2 (red) | 5 (blue) |
| Red And Yellow Circus Ball | 5 (blue) | 2 (red) |
| Striped Circus Ball | 2 (red) | 5 (blue) |

The pillow's property body starts at `100012d0`; both balls' bodies start at
`10001110`. Their adjective-6 `SetAdjValue` calls and original `PILL_S1`,
`BALL_C1` and `BALL_C2` sprite resources are pinned in
`tests/petz/test_native_toy_color_corrections.py`, together with all four comparator
modules. The artwork was decoded and visually inspected using the original
palette. No named color enumeration is inferred beyond those verified values.

The first-fill tables in
[`native-family-room-toy-initialization.js`](../../../../../web/petz/native-family-room-toy-initialization.js)
and
[`native-adoption-ball-initialization.js`](../../../../../web/petz/native-adoption-ball-initialization.js)
apply the correction. Other adjectives, shared random draws and artwork are
unchanged. Existing saved toys retain their stored color values: a previously
wrong default cannot be distinguished from an intentional custom value.

`tests/petz/native-toy-color-corrections.test.mjs` failed for all three original
defaults before correction. It now verifies constructed toys, unchanged
property rows and RNG counts, and preservation of all 37 saved adjectives.
Together with the ball-initialization, pillow/post-variant and original-resource
toy-spawn suites, 23 Node tests pass. Its red/blue evidence covers seven original
modules. 
