# Copies of a toy could lose the traits a baby compares

A baby comparing a Ducky to a plush toy could find the same missing chew
rating on both. The room drew friction and bounce for each copy, but most
other values came from the shared model or stayed unset. The missing
draws also changed which value became the bounce.

[The toy initializer](../../../../web/babyz/intercom.mjs) follows the
individual modules' `InitToyExtraCode` routines. For example, Rubber Ducky
(RVA `0x1120`) draws mass, friction, adjective 11, chew, softness, fuzz
and bounce after size. The Rubber Star and Duo Balls choose friction in
a separate lottery after adjective 36. The [room builder](../../../../tools/babyz/nursery_browser.py)
supplies the fixed traits used alongside those draws.

A room restored through [File Manager](../../../../web/babyz/room-restore.mjs)
carries the 39 original fields by index. A toy reads its own ratings,
keeping each valid draw and filling only the gaps. On the next move it
saves the varying ratings in draw order, apart from the separate size and
motion fields. This also reads older saves that kept just the motion.
An original placement already prepared with its own fields stays intact.

[Room tests](../../../../tests/babyz/room-toys.test.mjs) cover both orders,
two kinds of original placement, and reload. [Kitchen tests](../../../../tests/babyz/kitchen-spoon.test.mjs)
keep three copies of the same visiting toy distinct. With `BABYZ_GAME_DIR`
set and Capstone and pefile installed, run
`python -m tests.babyz.check_original_toy_traits` from the repository root.
The [comparison](../../../../tests/babyz/check_original_toy_traits.py)
reads draw instructions from 21 stock modules and checks the browser
initializer on 11 input sequences per toy. It checks the order and ranges
of those draws. It does not compare a complete play session or the
game's global random seed.
