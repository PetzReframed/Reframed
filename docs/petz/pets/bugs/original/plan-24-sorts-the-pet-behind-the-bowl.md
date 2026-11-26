# Plan 24 sorts the pet behind the bowl before it docks

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

The original Plan 24 sorts the pet behind its food or water bowl before the pet docks, so a pet that walks up in front of the bowl can push it around instead of eating. This page gives the evidence in the original program, the port's correction and the checks that verify it.

A hungry pet sent to a food or water bowl (Plan 24 `eatDrinkFromBowl`) can
knock the bowl around instead of eating. The original game was confirmed
to do this.

- **The order:** the original sets the pet's draw order against the bowl in
  phase 4 (`558f59..559035`), before the BounceDock walk: `+3b7c` = bowl, and
  `+3b8c` = 1 (just behind it), or 3 for a type 6 target.
- **Who clears it:** only Pet `+2e0` (`5523f0`) clears the order. GoalManager
  `+54` (`51bb50`) and `+58` (`51bb80`) call it when the goal ends.
- **The re-approach:** a failed or refused dock reaches phase 7 (`5590a2`),
  which jumps back to phase 0 through GoalManager `+68` (`51cd50`) without
  `+2e0`. Phase 0 (`558dfc`) and the walk it starts (`+740` `4f5a70`, `+6b8`
  `4f4990`, BounceDock `+744`/`+654`) never write `+3b8c`.
- **The shove:** the bowl's `Alpo::DoPhysics` (`4aa19b..4aa28a`) treats an
  overlapping sprite as an obstacle when the sprite is drawn behind it but
  its rectangle bottom is more than 10 pixels nearer the camera. A pet still
  standing in front of the bowl when phase 4 runs, or walking up again with
  the old order, passes that test. The bowl is pushed toward the camera, the
  next dock misses its moved target (the tolerance `+3c70` is 2) and fails, and
  the cycle repeats.
- **The trigger:** a first dock that starts in front of the bowl or is
  refused, for example while the pet's rectangle still overlaps the Case
  (`+354` `4b59e0` differs for pet and bowl).

[Plan 24](../../../../../web/petz/native-plan-eat-drink-from-bowl.js)
now applies the same order (same target and same side 1 or 3) in phase 8,
once the dock has succeeded and just before eating or drinking starts.
- **Phase 4** clears `+3b7c`/`+3b8c` instead of setting them. The original
  assignment there also replaced any earlier order.
- **Phase 0** clears the order when it still links this plan's bowl, as
  `+2e0` would. That covers walking up again after a failed dock and after
  eating.
- **Re-sorting:** both clears also set the one-shot re-sort byte `+3b78`, as
  the original `SetHolder` does when it releases an order (`4a87c6..4a87f7`).
  The scene sort (`4c1ce0`, cleared at `4c1f0d`) keeps an overlapping pair in
  its old relative order unless one of them is marked. Without the mark, a
  pet that had been drawn behind the bowl would stay behind it while walking
  out in front.
- **Walking up:** phase 1, the walk that phase 0
  starts (the first approach, and walking up again after a failed dock or
  after eating), sets `+3b78` on every update. With no order set, the scene
  sort keeps an overlapping pair in its old order, so a pet that crosses its
  bowl from behind stays drawn behind it, and once its bottom is more than 10
  pixels nearer the camera the bowl's physics shoves the bowl. Marked, the pet
  is sorted by depth while it walks: it is drawn in front of the bowl as soon
  as its depth is the greater, where the original keeps it behind until they
  no longer overlap. It is sorted the same way against any other sprite it
  overlaps during the walk. Neither Plan 24 nor the walk it starts (`+740`,
  `+6b8`) sets `+3b78` in the original.
- **Unchanged:** the dock prediction, the dock itself, the order while eating
  or drinking, the bowl's physics and every other plan or state that uses
  `+3b8c`. Carrying, dropping, throwing or moving a bowl, toys landing in
  it, and nose-pushing or nudging it do not go through these phases.

[Plan 24 regressions](../../../../../tests/petz/native-plan-batch-h.test.mjs)
cover these paths:
- phase 4 leaves no order;
- phase 8 sets side 1, or side 3 for a type 6 target;
- phase 0 clears only its own bowl's order;
- phase 1 marks the pet on every update, and phases 5, 9 and 13 do not;
- phase 7 still re-approaches only through `+68`.

[Executable evidence](../../../../../tests/petz/test_native_plan_eat_drink_from_bowl_redock_order.py)
pins the original phase 4 order store before the `+654` dock call, the
`+2e0` reset and its GoalManager `+54`/`+58` callers, phase 7's single `+68`
call, and the re-approach bodies that never write `+3b8c`. It also pins
`SetHolder`'s release pattern and the sort's `+3b78` clear, the sort's pair
rule (`4c1d82..4c1dd3`: by depth only when forced, marked or not
overlapping), and that Plan 24 and its walk bodies never set `+3b78`.

[The food-bowl observation](../../../../../tests/petz/native-pet-bowl-eating-original.test.mjs)
places a real Red Cat Food Bowl in the Family Room with a male B+W Shorthair
that the test adopts through port code and makes hungry.
- **Before (measured with the saved test male cat):** in 700 updates the bowl
  moved 136 times. The cat entered State 37 only twice, late in the run, and
  took 3 bites.
- **After:** the observation asserts that the bowl does not move while the
  cat walks up under the eating goal before its first State 37, that no
  obstruction shove (the bowl's `Alpo` state 3) happens while the cat holds
  the plan's bowl order, and that no release of the bowl names the eating
  cat. In the same run the saved cat took 9 bites; the built cat enters State
  37 four times and takes 3.
- **The walk up:** without the phase 1 mark the built cat's run sees the bowl
  released three times during the eating goal (state 3, 10 moves): twice
  under the room's other cat (below) and once, at update 454, under the eating
  cat walking up again across the bowl after a failed dock (phase 1, no order
  set): drawn behind the bowl, he reaches 13 pixels below its bottom. With the
  mark that release is gone (the new assertion fails without it), and from
  there the run takes another course: the bowl is released nine times (35
  moves), each time under the room's other cat. Scratch runs with the bowl at
  three other points saw 6, 2 and 0 releases under the other cat without the
  mark and none with it, and none under the eating cat either way.
- **Shoves this fix leaves:** every release left is the original's rule for
  [a resting toy](../../../world/toy-interactions.md#a-resting-toy-steps-out-from-behind-a-sprite)
  under the room's other cat, never with the plan's order set:
  - The other cat stands over the bowl when it comes back from the eating
    cat's mouth (57 and 20 pixels below its bottom in the first two). State 37
    mouths the bowl, and when the plan starts over its phase 0 lets go of it
    (`+3a0`, `CharacterSprite::DetachSprites` `4b6ee0`), which returns it
    through `Oberon::MoveAlpoToHere` with index -1: `Host::AddAlpo`
    (`4c1fd0`) appends it to the Area's list, in front of every sprite,
    without the re-sort mark, and `DetachSprites` orders it against the
    eating cat alone (`+3b88`, with `+3b8c` 3 or 0). `Host::FixZOrder`
    (`4c1ce0`) compares a pair by depth only when forced, marked or not
    overlapping, so the bowl stays in front of the other cat.
  - The other cat crosses the bowl while the pair keeps its old order.
  The candidate loop of `DoDefaultPhysics` (`4aa17d` onward) leaves out only
  the toy itself, the cursor sprite, the sprite in the user's hand and scenery
  (adjective 0 of 4 or 5) other than the Case; it has no exception for a pet,
  an eating pet included. The observation records each release with the
  sprites that pass that rule (before the bowl in the list, over its
  rectangle, more than 10 pixels below its bottom) and asserts that every
  release has one, that no bowl order is set then and that the eating cat is
  not one of them. In the saved cat's run of the same length neither case
  came up.
- **In the browser:** `tests/petz/check_browser_native_food_bowl_walk_up.py` lets a
  hungry adopted cat find a bowl by himself on the production page and
  requires that he eats, that he is drawn in front of the bowl on every update
  of a walk up on which he is over it and more than 10 pixels below its
  bottom, and that no release of the bowl names him. Worker: 70.9 seconds, 403
  updates, one walk up and no crossing, one State 37 entry with 60 bites; an
  earlier run of the same steps (before a correction to the check's walk
  count) took 175.1 seconds and 2,894 updates, with five walks up, one
  crossing on which he was drawn in front of the bowl, two State 37 entries
  and 21 bites. Main: 163.0 seconds, 2,790 updates, 12 walks up and 88
  crossing updates, on every one of which he was drawn in front of the bowl,
  one State 37 entry with 9 bites. No run released the bowl during the eating
  goal; the processor was 50 to 100% busy with other work. Whether a
  walk crosses the bowl is the cat's own course; the crossing that shoved the
  bowl is reproduced deterministically only by the Node observation
  ([testing](../../../testing/toys.md#sprite_bowl-food-and-water-bowls)).
- **Drinking run:** the observation asserts no shove while the pet holds the
  plan's bowl order. That run is longer, and there the bowl is still shoved
  at other times:
  - the cat carries it into the Case's area under other goals, where the Case
    itself pushes it;
  - when the cat walks through the bowl with no order set, the scene sort
    keeps an overlapping pair in their old order. This is general engine
    behaviour; only Plan 24's walk up is covered by this fix.
  With the built cat this run takes 3,000 updates: he first carries the bowl
  (130 updates in his mouth) and drinks at update 2,547, with no shove while
  the plan's order is set. Why he comes to it so late is
  [a quirk of the original](../../../original-game/quirks.md#a-hungry-pet-does-not-look-for-water).
- The opt-in Hearts Mug and Cheese observations still pass with the walk-up
  mark (eight sips from the mug, the first emptying it; the cat snubs the
  Cheese through Plan 86, which this fix does not touch), and so do the
  original-data nose-push, nudge and treat-box observations.

The fix changes only when the draw-order fields and the re-sort byte are set
during Plan 24. No `.pet`, `.dog` or `.cat` data is involved.
