# A colour outside the colour table stopped the game

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

Drawing a ball whose colour or outline colour lies outside 0 to 255 stopped the port with an error, where the original
reads the bytes that lie beside its colour table and draws on. A dog giving birth to a cat's litter with Mixed looks
ticked met it. This page gives the failure, its cause, the fix and the checks that cover it.

## The failure

A female dog carried a male cat's litter, conceived with Mixed looks
([Affinity Goals](../../../pets/affinity.md#mixed-looks)). At the birth (Finish Pregnancy) the game stopped with a
`RangeError` from the thin circle body of the drawing kernel, reached from the picture the game takes of each newborn:
the delivery `4d1390`, the child factory `57eb70` and its picture capture, then the Ballz drawing. A file of the same
pregnant dog, loaded in the original Petz 5, gave birth there without a fault, and the puppies showed both parents'
looks.

## The cause

Every circle body maps its pen's colour (`+4`) and outline colour (`+8`) through XDrawPort's colour table
`sColorIndexTranslateTable` (`663388`, 256 bytes), after the aliases `255 -> 244`, `0 -> 245`, `8 -> 7` and
`9 -> 248`. The original's bodies `4651e0` (rotated), `4657c0` (filled), `465a70` (thin), `466000` (thick) and
`466920` (clipped), and its line routine `4684a0`, index the table with the whole colour DWORD and check no range. The
clipped circle and the line take the fill colour for a negative outline or edge colour. An index outside 0 to 255
reads the storage beside the table instead of failing. The port read the table through a view of its 256 bytes, which
throws for any other index.

What lies beside the table in the original:

| Index | Storage | Its bytes |
| --- | --- | --- |
| -96 to -1 | The eight 12-byte vectors of `XDrawPort::sCircleDeltaOffsetMemory` (`663328`): a data pointer, a count and a capacity. The circle set-up `464870` sizes each to `0x20c1` (`469730`). | The count and the capacity are `c1 20 00 00` in every run: index -1 and -2 read 0, -3 reads `0x20`, -4 reads `0xc1`, and so on every 12 bytes. The pointers' bytes (-9 to -12 and every 12 below) change from run to run. |
| 256 to 267 | `Vertex4List::s_vinfo` (`663488`): a heap pointer, then a count and a capacity that grow with the tallest polygon drawn so far. | They change from run to run. |
| Below -96, and from 268 | Other globals. | Not relied on. |

Every `[Ballz Info]`, `[Add Ball]` and `[Paint Ballz]` row of the dogs', cats', pig's and bunny's tracked breed files
was read: none holds a colour outside 0 to 255 where a body reads it. Their outline colours of -1 (the Sheepdog's three
added balls and many paint balls) belong to balls drawn without an outline, or to paint, whose clipped body takes the
fill colour for a negative outline colour. An imported or edited pet can hold any number, which the LnZ reader keeps as
it is, and its own ball without an outline (outline type -1) never reads its outline colour.
Mixed looks gives a young the other parent's colour and outline colour of each partner ball as they are, while the
young keeps its own outline types ([native-affinity-looks.js](../../../../../web/petz/native-affinity-looks.js)). Such
an outline colour can so reach a ball the young draws with an outline, and the litter keeps it in each unborn young's
LnZ until the birth.

## The fix

`nativeColorTableByte` in [native-palette-spans.js](../../../../../web/petz/native-palette-spans.js) reads the table
for an index from 0 to 255 and, outside it, the bytes the original reads where they are the same in every run: the
counts' and capacities' `c1 20 00 00` below the table. Everywhere else it reads 0, where the original reads pointers and
values that change from run to run, or other globals. The filled, thin, thick and clipped bodies of the drawing kernel
([native-ballz-draw-kernel.js](../../../../../web/petz/native-ballz-draw-kernel.js)), its line colour, the circle
modules (filled, thin, thick, clipped and rotated) and the line module
([native-surface-line.js](../../../../../web/petz/native-surface-line.js)) read through it. A litter stored before the
fix is born and drawn with these bytes, so an index from -1 to -8 draws what the original draws.

## Checks

- `tests/petz/native-ballz-draw-kernel.test.mjs`: the bytes read for every index from -96 to 255 and for indices
  further out, and one ball with a colour or outline colour outside the table drawn through the kernel and through
  the checked circle modules (thin with either edge, filled, thick with insets of 0 and 2), against the same ball with
  an index inside the table that holds the byte read.
- `tests/petz/native-surface-line.test.mjs`, `tests/petz/native-clipped-circle.test.mjs` and
  `tests/petz/native-rotated-circle.test.mjs`: the same comparison for a line, a clipped circle and a rotated circle.
- `tests/petz/native-affinity-cross-litter-original.test.mjs` (with the original's imported files): a male cat whose
  coat balls without an outline hold outline colour -1 and a female dog conceive under Mixed looks, a young carries
  that colour on a ball it outlines, and the saved litter is born.

Verification limits: the stored litter that stopped the game was not read, so which ball and which value lay outside
the table is not known. An outline colour on a parent's ball without an outline fits a parent who is drawn without a
fault, but it was not confirmed. The bytes beside the table were read from the original's code that sizes and uses
that storage, not from its memory while it ran. No such birth was compared between the original and the port pixel by
pixel.
