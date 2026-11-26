# Entry doubloons and host-gifted jewels are invisible

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

South Seas entry doubloons and the jewels that hosts give are invisible in the original: the doubloons lack the resting group, and the jewels never advance their animation. This page gives the evidence in the original program, the port's correction and the checks that verify it.

South Seas entry doubloons begin with no drawing or grab rectangle. Ruby,
Diamond, Emerald and Sapphire gifts likewise remain invisible through the
host, room and pet paths. Both failures are established from the original
executable and module bytes and were reproduced in the port before correction;
the original game was not run.

- **Entry coins:** `ToySprite::RemInHostExtraCode` (`4ebe10`) asks for
  `RestingA`, but all three doubloon strips omit that group. The empty queue
  leaves their initial zero-sized bounds untouched. The port now queues only
  the final frame of `DroppedA` for a doubloon's missing resting group, through
  `native-sprite-shel.js` and `native-toy-scene-membership.js`. The normal toy
  update publishes its bounds. No random draw or falling animation is added;
  explicitly requested animations and a replacement strip's authored
  `RestingA` keep their normal selection. A visible coin has a footprint that
  pets can bump, rather than the original zero-sized point.
- **Jewels:** their module update (`100011e0`) omits the Host's `+1f8`
  (`UpdateFilmstripAndRect`, `4a7f70`), so the queued animation never advances
  or supplies bounds. `native-sprite-shel.js` calls it after the original base
  update and sparkle selection, as the ordinary toy update does. Resting,
  carried, dropped and sparkle frames can then be shown. Once a strip ends,
  the original sparkle probability checks now run, so later random-number
  choices can differ from the invisible-jewel behavior.

`tests/petz/native-doubloon-frames.test.mjs` uses the three real strips from the
named asset tree: the missing group reproduces empty bounds, while room
removal queues one flat frame and the production rectangle refresh supplies
nonzero bounds, retaining the entry position and consuming no random draw.
Explicit `DroppedB` and a replacement strip's `RestingA` remain intact.
`tests/petz/native-sprite-shel.test.mjs` checks the update order for every jewel.
`tests/petz/native-jewel-visibility-original.test.mjs` uses SHA-verified SPR records
for all four jewels and the production rectangle refresh, including each
sparkle frame. Sapphire lacks `GrabbedA`; its test starts with empty bounds
and runs the real `SetUsed` and pending-drop input paths to queue the authored
`DroppedA`/`RestingA` before checking its visible rectangle.
The executable evidence suites `tests/petz/test_native_doubloon_frames.py` and
`tests/petz/test_native_sprite_shel.py` passed all ten tests with the original
installation available. See the detailed source evidence for
[entry coins](#south-seas-entry-doubloons-cannot-be-seen) and
[jewels](#jewels-skip-their-host-update).

The [browser visibility check](../../../testing/mini-games-and-hosts.md#entry-coin-and-jewel-visibility)
passes MAIN and WORKER for all three entry coins and host-gifted Sapphire,
then for Ruby with real mouse pickup, carrying and release. Ruby screenshots
were visually inspected; Diamond and Emerald have original-resource component
coverage rather than separate browser gift runs.

## South Seas entry doubloons cannot be seen

*Verified from the bytes and traced step by step again; the
original game was not run.* Three of the eighteen toys the South Seas may lay
out on a visit are DoubloonA, DoubloonB and DoubloonC (`InitTempAlpo`
`10001b00`, table `10006150`). A doubloon made this way is in the room but has
no size: it is not drawn and cannot be clicked until a pet walks into it or
picks it up.

- `XSprite::XSprite` (`48cc20`) clears the rectangle `+140..+14c`
  (`48cd4c..48cd5e`).
- InitTempAlpo calls `InitToy(1, 0)` (`4eb890`), which loads the strip, sets
  its current frame to 0 without queueing anything (`4eb900`) and puts the
  toy in the Crib (`Oberon::AddAlpo` `4cdca0`), then `SetDrawPoint`
  (`AlpoSprite` `4a80a0`), which moves both sides of the rectangle by the same
  offset, so an empty rectangle stays empty (`+1ac` FixRects is `ret 4`,
  `4ad580`), then `Oberon::MoveAlpoToHere` (`4cdec0`).
- The move takes the toy out of the Crib (`Host::RemAlpo` `4c21c0`), and
  `ToySprite::RemInHostExtraCode` (`4ebe10`) resets the strip and pushes
  "RestingA". `Petz5Filmstrip::PushGroup` (`4351a0`) returns without a word
  when the strip has no group of that name. The three doubloon strips
  (`SHEL_C1..C3`) hold "GrabbedA", "DroppedA", "DroppedB" and "DroppedC"
  only. Every other toy that was looked at has "RestingA": the Coconut,
  Pirate Skull, Purple Feather and Parrot Plush of the same table, the Green
  Shell, the four gems and both Scarabs.
- Entering the room does not step the strip: `ToySprite::AddInHostExtraCode`
  (`4ebdb0`) calls `UpdateFilmstripAndRect` (`+1f8`, `4a7f70`) only for a
  Host whose type is not 3 (`4ebdf4`), and the Crib and every room are type 3
  like a pet ([below](#jewels-skip-their-host-update)). On every later update
  `ToySprite::RunUpdate` (`58bd00`) calls it, but with nothing queued
  `Petz5Filmstrip::Update` (`435da0`) returns false (`435dd6..435dd8`,
  `43609e`) and the rectangle is left alone.
- `AlpoSprite::Draw` (`4ac7e0`) draws the current frame through
  `DrawFilmstripImage` (`435540`), which takes the sprite's rectangle as the
  destination and only narrows it to the frame (`4355f1..43561a`). An empty
  rectangle draws nothing. The cursor's grab test uses the same rectangle
  (`GetGrabRect` `420970`), so the player cannot pick the coin up.

Pets find it by its position. A walking pet bumps the room's toys under it
(`StatePerformLocomote` `52707e`, `PetSprite::BumpAnyToys` `528c30`): it
pushes a toy whose adjective 8 is below 100 (a doubloon's is 15 to 25) and,
in 80% of bumps, calls the toy's `SetUsed`. A pet that catches the coin calls
`SetUsed` too. A doubloon's `SetUsed` leaves a pending drop
([a held doubloon](held-doubloon-drawn-lying-flat.md#a-pet-holding-a-doubloon-shows-it-lying-on-the-ground-below-it)),
so the coin plays one of its dropped groups, which its own update steps, and
from then on it lies flat on that group's last frame, where it can be seen
and clicked.

A doubloon a host carries in is different: holding it queues "GrabbedA", and
letting it go queues one of the dropped groups (the module's own
RunClicksDropped, `100011e0`), whose last frame it then lies on. So the three
doubloons are meant to be seen in a host's paws and after a drop, and the
entry table's doubloons are a slip of the data, like the [treasure holes](south-seas-never-buries-its-treasure.md):
the strips lack the resting group that the entry steps ask for.

Before correction, the port took the same path; the
original's steps are pinned by `tests/petz/test_native_doubloon_frames.py`. On the
production page (`local/south-seas`) an entry DoubloonA (chosen
with the test hook `world.forceNativeSouthSeasThemedToy`) kept its empty
rectangle on both runtimes while each update's step found nothing queued, and
on the worker runtime it appeared, lying flat, each of the two times a walking
cat passed over it (where the groups were recorded, "DroppedB" came with no
"GrabbedA" before it: a bump, not a catch). In the original, on about one visit in six the themed toy is such a doubloon;
it is deleted on leaving like any themed toy. Cheat Options > Rooms >
**Room items** brings doubloons with a host.

The port corrects this with the final `DroppedA` frame as a resting stand-in
when a doubloon has no `RestingA`. Its normal update supplies visible bounds,
without a random draw or falling animation. The coin can be seen and picked
up before a pet touches it; its nonzero footprint also changes bump detection.

## Jewels skip their Host update

*Verified from the bytes and traced step by step; the original
game was not run.* The Ruby, Diamond, Emerald and Sapphire replace the toy's
Host update with one of their own (`100011e0`, the same in all four). It runs
`AlpoSprite::RunUpdate` (`4a7670`) and, once the strip has played out, may
start a sparkle ("HiLiteA", behind a 1% and then a 10% draw), but it never
calls the Host's `+1f8`, which ToySprite's update (`58bd00`) calls at its end.

That call (`UpdateFilmstripAndRect`, `4a7f70`) steps a toy's strip and gives
it its rectangle, and nothing else on a jewel's way does it. A jewel a host
brings is therefore never drawn, whether the host holds it, it lies on the
ground or a pet holds it, and the player cannot click it:

- The gift (South Seas `100022c5..10002348`, Arabia `10001e1d..10001e73`) is
  made with `InitToy(1, 0)`, which leaves it in the Crib with the empty
  rectangle `XSprite::XSprite` (`48cc20`) gave it. `MoveAlpoToHere` moves it
  into the room ("RestingA" queued by `ToySprite::RemInHostExtraCode`,
  `4ebe10`), the host's `AttachSprite` (`4b6c90`) into the host's own Host
  ("GrabbedA"), and `SetUsed(host)` finds no "UsedA" and leaves a pending
  drop, for which `ToySprite::RunClicksDropped` (`4ebb50`) queues "DroppedA"
  and "RestingA". The host letting it go (`DetachSprites` `4b6ee0`) and a
  pet's catch move it the same ways.
- `ToySprite::AddInHostExtraCode` (`4ebdb0`) steps a toy entering a Host only
  when the Host's type is not 3 (`4ebdf4`). `InitHost` (`4c0790`) takes the
  type from its caller, and the Crib, every room and every pet ask for 3
  (`Area::RealInitArea` `4ad7a6`, which the Crib's runs too;
  `DownloadArea::RealInitArea` `4b0256`; `InitPetSprite` `4d1aab`).
- `ToySprite::RunClicksGrabbed` (`4ebad0`), the other ToySprite step, runs
  only for a grab made inside the toy's own `RunClicks`: `GetGrabbed`
  (`420710`) wants a holder and none remembered, and `RunClicks` remembers
  the holder before its click code (`4a70b3`). Only the cursor grabs there,
  and the cursor's grab test needs the rectangle (`GetGrabRect` `420970`).
- Nothing ever steps the queue, so it never plays out, and the sparkle's
  draws are never made either.

A jewel moved into a Host of another type (a hole, a sandbox, a paint can,
the Case) would be stepped there once; whether a pet ever carries one there
was not traced.

Before correction, the port took the same path. On the production page (both
runtimes, `local/south-seas`) a Ruby the South Seas host brought (asked for
with Cheat Options' Room items) queued the groups above, was never stepped,
and kept an empty rectangle while the host held it, while it lay on the sand
and while a cat held it; nothing was seen.
`tests/petz/test_native_sprite_shel.py` pins the original's steps and
`tests/petz/native-sprite-shel.test.mjs` covers the port's update.

The port now calls `+1f8` at the end of the jewel update, giving the queued
frames their rectangles and allowing the sparkle to play. After the strip
finishes, the original sparkle percentage checks run, so subsequent random
choices may differ from the invisible-jewel sequence.
