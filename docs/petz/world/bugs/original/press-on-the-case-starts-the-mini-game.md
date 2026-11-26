# A press on the Case starts the mini-game behind it

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original starts a room's mini-game on any new press inside a fixed rectangle, even a press on the Case lying over it. This page gives the evidence in the original program, the port's correction and the checks that verify it.

With the Case over Arabia's vases, presses on the Case and its Pick A Pet
button started the vase mini-game. With no pet out it showed "A pet is
required to play the game." on every press.

- **The original:** Arabia's click handler (`100016f0`) passes a fixed
  rectangle, x 60-160, y 300-460 (the vases), to
  `Area::CheckForMiniGameStart` (`4adb70`). `4adb70` checks only four things:
  - a new press (Shell `+2da` set, `+2db` clear);
  - nothing on the cursor;
  - nothing in `66a094`;
  - the pointer inside the rectangle.

  It never tests which sprite is on top. With no pet out, message `0x20a9`
  "A pet is required to play the game." appears once per press. The message
  box (`41b170`) clears `6587ec`/`6587ed` and raises Shell `+550` while it is
  open, so nothing repeats without a new press. Its OK click also closes the
  Pick A Pet list, so the player can never pick a pet that way.
- **Who calls it:** Arabia, AsianTemple, the Fantasy Castle (the book) and the
  Haunted Mansion pass fixed rectangles; the Wild West passes the prairie
  dog's own rectangle. All share the body.
- **Fix:** `checkMiniGame` in
  [`native-arabia-lifecycle.js`](../../../../../web/petz/native-arabia-lifecycle.js),
  the port of `4adb70` that every caller uses, ignores a press inside the
  Case's drawn bounds (Case `+140..+14c`) when the Case is in the current
  scene. Presses outside the Case are unchanged. While the Case's Pick A Pet
  list is open (Shell `+554`), presses never reach `4adb70` anyway. Saves are
  unchanged.
- **Tests:**
  - `tests/petz/native-mini-game-launch.test.mjs`: a press inside the Case neither
    starts the game nor posts the message. Outside the Case, or with the Case
    in another scene, the original answers stay.
  - `tests/petz/check_browser_native_mini_game_case_press.py` passes in both
    runtimes. It adopts a pet, puts it away, goes to Arabia and drags the Case
    so its Pick A Pet button lies over the vases. Pick A Pet opens with no
    message, and a press on the uncovered vases shows the message once.

## The Case sits on Arabia's vases

*Seen in the port; the original Case position was not checked.* Arabia starts
its vase mini-game on a fresh click inside `[60,300,160,460]` with exactly one
pet in the scene. At the Case's place in the port that rectangle covers the
Case's Go To buttons, so pressing Go To there with a pet in the scene (a host
counts) also starts the mini-game. In the original two or more pets show the
"too many pets" notice instead; the port starts the game with them too
([several pets](../../mini-games.md#mini-games-with-several-pets)).

*Fixed in the port:* a press inside the Case no longer reaches the mini-game.

## Go To on the vases shows the notice instead

*Verified for the bytes; seen in the port.* The application keeps one pending
command (`CommandList::Push` `406280` replaces row zero when the list is not
empty). Arabia's RunClicks (`100016f0`) runs `Host::RunClicks` first, so a
press on the Case's Go To button queues the Go To menu (command 9), and then
`CheckForMiniGameStart` (`4adb70`) queues the "too many pets" notice
(request 15) for the same press when it lies inside the vase rectangle
`[60,300,160,460]` and the scene holds two or more pets. The notice replaces
the menu: you see the message box and the Go To menu never opens. Whether the
Case's button overlaps the rectangle depends on where the Case lies; in the
port it sometimes does by a few pixels.

*In the port* a press inside the Case never reaches the mini-game, so this
cannot happen.
