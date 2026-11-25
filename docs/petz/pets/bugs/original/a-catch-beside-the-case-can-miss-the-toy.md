# A catch beside the Case can miss the toy

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

Two dogs playing catch beside the Case often fail to hand the toy over: the pet's attach routine refuses the catch
by its Case rule, and the toy falls to the floor. This page gives the rule, why the toss game meets it, and what the
port does with it.

*Verified for the code; seen in the port.* State 79 takes the toy back into the thrower's mouth before the throw,
and State 81 takes it from the thrower into the catcher's mouth, both through AttachSprite (Pet `+394`, `4b6c90`).
After its other checks, AttachSprite asks whether the Case is in the room (Pet `+350`, `4b6cff`) and, when it is,
whether the toy and the grabbing pet are each on the Case (Pet `+354`, `4b59e0`, at `4b6d10` and `4b6d1f`). A sprite
is on the Case when its rectangle overlaps the Case's columns and its bottom lies between the Case's top less half
the sprite's height and the Case's bottom. When the two answers differ, AttachSprite returns without taking the toy
(`4b6d25` `cmp al,bl`, `4b6d27` `jne`).

[Plan 98](../../plans.md#plans-24-41-and-98) sends the thrower to the bottom left of the view (left + 50,
bottom − 150), and the Case arrives at the bottom left as well (`[20,400,327,632]`). A thrown toy is still held: the
throw's script carries it towards the catcher, so beside the Case the toy in the air and the catcher are often on
different sides of the rule. In the port, in a 1024 by 768 view with the Case at `[151,436,458,668]`, the recorded
catches show both: the toy over the Case's rows (`[211,421,233,443]`) with the catcher below them
(`[350,590,484,707]`), and the toy above them (`[117,369,139,391]`) with the catcher on them (`[204,540,340,654]`).
Each of these catches was refused, and the toy was later taken from the floor. The same rule applies when the thrower
takes the toy back for its throw (State 79).

The port keeps the original rule. A player can carry the Case like a toy (Sprite_Case::RunClicksGrabbed `4e2090`,
RunClicksDropped `4e20b0`), and its place is saved as "Case Spot" (written by its destruction, read by its
initialization). With the Case at the right edge of the view (`[697,400,1004,632]`), the first catch took the toy, with
the Tennis Ball and with the Arrowhead.

[The toss game test](../../../testing/goals-plans-and-states.md#plans-24-41-and-98) records every grab of the toss
states with these inputs. Its Case test leaves the Case where it arrives and requires a catch refused by this rule and
a grab that takes the toy, and all its tests require each grab to be refused exactly when one of AttachSprite's
refusals applies. `tests/petz/native-pet-pickup-attachment.test.mjs` covers the routine's order of refusals and its
low-byte comparison. Not checked: which window sizes the original offers, and where the throwing place falls in them.
