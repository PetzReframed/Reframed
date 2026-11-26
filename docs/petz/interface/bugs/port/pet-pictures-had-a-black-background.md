# Pet pictures and photos had a black background

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

The port's `XFillRect` read the fill colour from a copy of the palette whose colour table stayed zero, so every surface fill was black: every pet picture's background and the Petz Photo background, and in the mother-and-newborn picture the newborn's black box hid its mother. This page gives the failure, its cause, the fix and what became of the pictures saved before it.

**The fill colour (port fix).** The browser kept `662cb0` as its
own 1064-byte storage and the game palette separately as `global662cd8`, so
`662cb0`'s colour table stayed zero and the port's `XFillRect`, which read it
there, filled every surface black: every pet picture's background, and the Petz Photo background
(see [Petz Photo](../../petz-photo.md#petz-photo-in-the-port)). The newborn's black box then hid the mother,
leaving only her head beside the newborn. `XFillRect`
(`native-surface-fill.js`) reads the colour from `global662cd8`, the
original's `662cd8..662cda`. Pictures saved by the port before the fix keep their black
background until the original rules retake them: a mother when she next
leaves the world (put away, or her family leaving the Nursery), her newborns
when the family is next restored, and any other pet when it is next taken out
and put away. Pet files saved by the original game were never affected. This
was a port bug, not an original one. The Cheat Options' **Retake picture** and **Retake all pictures**
retake the pictures of pets out in the game at once, through `4d3620` and its
combined-picture rule, and save them as **Save pets** does. For the saved test
male cat the retaken picture is byte for byte the one the game takes when the
pet is put away (`4d0220`) at the same moment.
