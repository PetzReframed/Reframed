# A press on the Wild West pump handle also presses the Case behind it

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Wild West pump handle strokes the pump on a press without claiming the pointer, so where it stands in front of the Case one press also presses the Case button behind it. This page gives the evidence in the original program and what the port does with it.

*Verified for the bytes; seen in the port.* The pump handle never becomes the
sprite under the cursor. Its constructor (`Wild West.env` `10001110`) clears
`+3667`, so AlpoSprite::RunClicks (`4a7070`) does not claim the pointer
(`66a0a4`) for it, and its own RunClicks (`100015a0`) strokes the pump on any
fresh press inside its rectangle while nothing is held (`66a094`) and nothing
is under the cursor, without claiming the pointer either. Click phases run
from the front of the room's sprite list (Host::RunClicks `4c0b50`), and the
Case's click code (`4e17a0`) gives way only to a held sprite or to another
sprite under the cursor. So where the handle stands in front of the Case, one
press strokes the pump and presses the Case button behind it.

At the Case's place on arrival in the port, `[20,400,327,632]`, the handle's
rectangle `[78,355,153,559]` covers the Case from row 400 down. The Case's
own film puts both pet rows, Go To, the camera and both fold arrows inside
that rectangle; with the port's toolbar the cells lie a little differently
and the same buttons are there. In a browser run three presses at the
handle's centre `(115,457)` folded the Case, unfolded it to its pet rows and
then pressed the camera, which answered that no pet was out. A press on the
45 rows of the handle above the Case strokes the pump alone. Where the
original puts the Case was not checked.
