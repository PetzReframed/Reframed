# A doubloon a host or a pet holds is drawn lying flat below it

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A doubloon that a host or a pet holds plays its dropped animation in the original, so it is drawn lying flat below the holder. This page gives the evidence in the original program, the port's correction and the checks that verify it.

In the South Seas a coin that the pirate host or a pet carries looks like a
small dark flat oval, and a cat that caught one seems to carry something lying
on the ground below it (with two screenshots).
Verified from the bytes and reproduced in the port; the original game was not
run.

- **Cause:** the host's gift (`100022c5..10002348`) and a pet's catch (State
  32, `4f7258..4f72ad`) attach the toy to a ball (`+394`), which selects
  "GrabbedA" (`ToySprite::RemInHostExtraCode` `4ebe10`), and then call the
  toy's `SetUsed` with the holder. `AlpoSprite::SetUsed` (`4a88f0`) plays
  "UsedA" when the strip has it. The three doubloon strips (`SHEL_C1..C3`) do
  not, so it calls `SetGrabbing(0, user)` (`+220`): no holder, the user
  pending. The holder runs the held toy's `RunClicks` every update
  (`Host::RunClicks` `4c0b50`). `AlpoSprite::RunClicks` (`4a7070`) takes the
  pending holder for a drop (`+1d4`, `420740`: no holder, one remembered) and,
  while the toy's Host is a pet's (type 3), calls `RunClicksDropped(0, 0)`
  (`+19c`, `4a74a6..4a74cd`). The doubloon's own `RunClicksDropped`
  (`100011e0`) draws "DroppedA" (10%), else "DroppedB" or "DroppedC", and
  `ToySprite::RunClicksDropped` (`4ebb50`) resets the strip and plays that
  group. The coin falls inside the holder's hold and stays on the group's last
  frame: the coin lying flat, about 24 by 10 pixels. Away from the mouth ball a
  frame is placed by the strip's canvas hold point (128, 90), and DoubloonA's
  lying frame is at canvas y 160 to 168, so a cat carries it about 80 pixels
  below the ball it holds it by
  ([the quirk](#a-pet-holding-a-doubloon-shows-it-lying-on-the-ground-below-it)).
- **Correction:** in
  [the toy router](../../../../../web/petz/native-toy-update-virtuals.js)
  a doubloon's `RunClicksDropped` still makes its two draws and runs
  `AlpoSprite::RunClicksDropped` (`4a7720`: the drop sound and the event sent
  to the pets). While the coin has a holder (`+3320`) it leaves out
  ToySprite's strip change, so the coin keeps "GrabbedA" and is drawn in the
  holder's mouth or paw.
- **Unchanged:** a doubloon that is let go plays its dropped group and lies
  flat, as in the original; the random draws (the same number in the same
  order), the holder, the hold points and every other toy. The separate entry-coin
  and jewel visibility corrections are described
  [on their own page](entry-doubloons-and-gifted-jewels-are-invisible.md).
  No file format changes.
- **Verification:** `tests/petz/native-doubloon-frames.test.mjs` plays the real
  DoubloonA through the router. Held, the pending drop makes its two draws and
  sends its event with no strip change; let go, the strip is reset and the
  dropped group queued. That test fails on the code before the correction.
  `tests/petz/test_native_doubloon_frames.py` pins `SetUsed`'s "UsedA" lookup and
  its `SetGrabbing(0, user)` call, the "just dropped" test, `RunClicks`' call
  of `+19c`, State 32's catch, and that no doubloon strip has "UsedA".
  `tests/petz/check_browser_native_doubloon_catch.py` requires on the production
  page that the coin keeps "GrabbedA" (frame 0, a rectangle with an area) and
  plays no dropped group while the host and then a cat hold it, the cat's coin
  inside the cat's rectangle, and that a dropped group plays once the host
  lets it go. It passes on both runtimes
  ([testing](../../../testing/rooms-beach-south-seas-and-arabia.md#a-cat-catching-a-south-seas-doubloon)).

## A pet holding a doubloon shows it lying on the ground below it

*Verified from the bytes; the original game was not run. The port showed the
same on the production page before its fix.* A doubloon a host or a pet holds
plays its "dropped" animation while it is held, and stays on that animation's
last frame: the coin lying flat, a small dark oval. A cat that catches one
carries that frame about 80 pixels below the ball it holds it by, on the ground
under it.

- The host's gift (`100022c5..10002348`) is held at the mouth ball (`+394`
  with `+e8(3)`), which selects "GrabbedA" (`4ebe10`), and then gets
  `SetUsed(host)`. A pet's catch (State 32, `4f7258..4f72ad`) does the same
  with the `+e8(20)` ball: `+394`, then the toy's `SetUsed(pet)`.
- `AlpoSprite::SetUsed` (`4a88f0`) plays "UsedA" when the strip has it;
  otherwise it calls `SetGrabbing(0, user)` (`+220`, `4a86e0`), which clears
  the holder and keeps the user as a pending one. The three doubloon strips
  have no "UsedA" (nor "RestingA").
- The holder runs the held toy's `RunClicks` every update (`Host::RunClicks`
  `4c0b50`; `InitPetSprite` makes a pet's Host type 3). `AlpoSprite::RunClicks`
  (`4a7070`) remembers the holder, or the pending one, and its "just dropped"
  test (`+1d4`, `420740`: no holder, one remembered) then calls the coin's
  `RunClicksDropped` (`100011e0`): "DroppedA" (10%), else "DroppedB" or
  "DroppedC", ending on a frame about 24 by 10 pixels at canvas y 160 to 168
  in DoubloonA ("GrabbedA" is at 81). `ToySprite::RunClicksDropped`
  (`4ebb50`) also sends every pet event 3 for the coin (`4a7720`).
- A sprite held by the mouth ball hangs from the mouth by its top
  (`AlpoSprite::GetHoldPoint` `4a8180`), so the host carries the flat coin.
  Any other ball places the frame by the strip's canvas hold point (128, 90)
  (`+204`, `420920`): the lying frame is drawn about 80 pixels below the cat's
  `+e8(20)` ball.

Pets also find the doubloon the room lays out with an empty rectangle
([entry doubloons](entry-doubloons-and-gifted-jewels-are-invisible.md#south-seas-entry-doubloons-cannot-be-seen)).
In the port a cat took the investigate goal toward one by itself, sniffed it
and pounced on it, and once caught it appeared below the cat as described.
The jewels' strips have no "UsedA" either, but a jewel a host brings is not
drawn at all ([jewels](entry-doubloons-and-gifted-jewels-are-invisible.md#jewels-skip-their-host-update)). The shells, the
Scarabs and the Coconut have no "UsedA" but have "RestingA": held after a
catch they would show their resting frame, 10 to 34 pixels lower in the
canvas than "GrabbedA" (from the strips and the steps above; not observed).
The Tennis, Jingle and Rubber Star Balls have "UsedA" and rest where they are
grabbed. The port keeps a held doubloon on "GrabbedA";
`tests/petz/test_native_doubloon_frames.py` pins the original's steps.
