# Olives, popcorn and cotton candy can be taken only at the top of the box

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Olive Treat Dish and the Popcorn and Cotton Candy Treat Boxes give their treat a grab strip only 5 or 10 rows high at the top of the box, so a press on the visible treats lifts the box instead. This page gives the evidence in the original program, the port's correction and the checks that verify it.

A treat box hands out a treat that sits in the box's Host. The press that takes
the treat and the press that lifts the box are decided by AlpoSprite's input
phase (`4a7070`): `Host::RunClicks` runs the box's children first, and a press
takes a sprite when the cursor is inside its `GetGrabRect` (`+228`, `420970`).
`Sprite_TBox::FixRects` (`4a4d50`) copies the box's draw rectangle into the
inner rectangle (`+3c68..+3c74`), makes it 20 rows high in the Case and 25
elsewhere, and gives the last child that rectangle as its grab rectangle
(`+22c`, `SetGrabRect`). Three modules override FixRects only to change those
heights: the Olive Treat Dish (`100014a0`: 5 in the Case, 5 elsewhere) and the
Popcorn and Cotton Candy Treat Boxes (`100014b0`: 5 and 10). Everything below
that strip lifts the box.

The box art draws the treats much lower than that strip. Measured in the port
at scale 1 outside the Case:

| Box | Draw rectangle (rows x columns) | Treat strip in the original | Rows with visible treats |
| --- | --- | --- | --- |
| Olive Treat Dish | 44 x 84 | 0..4 | olives 1..33; rim and base 34..43 |
| Popcorn Treat Box | 71 x 87 | 0..9 | kernels 3..24; front flap from 25 |
| Cotton Candy Treat Box | 71 x 88 | 0..9 | cotton candy 3..25; front flap from 25 |

A press on the middle of the olives (row 17) or of the popcorn or cotton candy
(row 14) therefore lifts the container instead of taking a treat.

Reframed extends only the treat's grab rectangle, and only outside the Case:
it reaches 34 rows below the box's top for the Olive Treat Dish (the last row
of olives) and 25 rows for the Popcorn and Cotton Candy Treat Boxes (the edge of
the front flap, which is also Sprite_TBox's own height). The rest of the draw
rectangle still lifts the box. The inner rectangle is unchanged, so the
treat's position, `GetDropTest`, the Case heights and the other eight treat
boxes behave as in the original. The other eight were measured the same way and
the middle of their visible treats already lies inside the original 25-row strip: Beef, Bone, Chicken
and Fish Treat Boxes and Candy Hearts (59 rows, treats around rows 9..20),
Healthy Treat Box and Bacon Treat Box (49 rows, treats around rows 0..12) and
Spider Snacks Box (72 rows, snacks 14..26 with only a few pixels in 25..26).
The cotton candy picture in the Cotton Candy box's front window is box art and
still lifts the box.

Code: `web/petz/native-sprite-treat-box.js` (module `press` heights, `treatGrab`,
FixRects).
Tests: `tests/petz/native-sprite-treat-box.test.mjs` adds two tests. One checks the
treat's grab rectangle for the three boxes outside and inside the Case, with
Beef and Spider Snacks unchanged; it fails on the earlier code (the Olive grab
rectangle ended 5 rows below the top, not 34). The other checks that an
unmoved FixRects call restores the grab rectangle; it also failed on the
earlier code. `tests/petz/test_native_sprite_treat_box.py` pins the inner heights
(`0x14`/`0x19`, `5`/`5`, `5`/`0xa`) and the unmoved branch rejoining between
the recentring loop and `+22c` in `4a4d50` and the three module bodies against
the original binaries.
Real-click checks: `tests/petz/check_browser_native_treat_box_press.py` (headless
Edge, main and worker). Before the change, a press in the middle of
each pile lifted the box. After it, in both runtimes, the same presses take a
treat and a press on the lower body (Olive row 39, the boxes row 57) lifts the
box; presses on the boxes' Case cells still take the boxes. The
60-update gate passes with 60,574 draws, RNG 1424101048 and display 4100639181.
The change introduces no save-format or food-value changes. These browser checks
do not exercise refresh restoration or native Close cleanup.
