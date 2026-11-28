# Game stops found by soak runs

[Documentation](../../README.md) | [Engine](README.md)

Failures that long unattended runs of the real page exposed, each with its cause in the port and the correction. The soak checks themselves are described in the testing pages.

## Game stops found by the scene soak

A static sweep and the scene soak found and fixed stops that have pages of
their own, listed under [Bugs](#bugs).

The soak ran cats in both runtimes, dogs (main) and a cat with a dog (worker)
in the Family Room, Kitchen, Back Yard, Arabia, AsianTemple, Fantasy Castle,
Beach and Salon. The Haunted Box carried in the Haunted Mansion and carrying
the Enchanted Box are fixed; see
[A sprite a pet holds](../world/toy-interactions.md#a-sprite-a-pet-holds-drawing-carrying-and-tugging). The
stops of a dog digging on the Beach and of the Nursery pointer are fixed; see
[Sprite_Hole and MakeHoleHere](../world/toy-interactions.md#sprite_hole-and-makeholehere) and
[the Nursery ledges](../world/room-contents.md#nursery-initial-stock-and-per-visit-fixtures).

## Game stops found by the long-play soak

A long-play soak on the production page (both runtimes) found and
fixed stops that have pages of their own, listed under [Bugs](#bugs).

In all 32 shipped breed files, Pet `+410` is the import of EXE ordinal 5499,
`CharacterSprite::MapTraitToRange` `4b8b40`; no breed overrides it.

Tests added:

- `tests/petz/browser-runtime-filesystem.test.mjs`: "one private copy per mounted file
  serves both the CRT and the namespace" (see
  [Startup memory](../performance/memory.md#startup-memory)).

The stops found but not yet fixed are listed in
[reported bugs](https://github.com/PetzReframed/Reframed/issues).

**Reported stops, fixed** (port bugs, not original ones) have pages of their
own too, listed under [Bugs](#bugs).

See [the checks](../testing/soaks-and-long-sessions.md#reported-game-stops).

## Bugs

- [A dog's wantAttention plan stopped the game](../pets/bugs/port/want-attention-plan-stopped-the-game.md) (port): Plan 107 wantAttention was not routed.
- [A dog's custom locomotion stopped the game](../pets/bugs/port/dog-custom-locomotion-stopped-the-game.md) (port): Dogs' custom locomotion and its three slots were missing.
- [Long stroking stopped the game](../pets/bugs/port/long-stroking-stopped-the-game.md) (port): CanGoToSleepAfterPetting was missing.
- [Two pet slots of watchObject and StalkAttackSprite stopped the game](../pets/bugs/port/watch-object-and-stalk-attack-slots-stopped-the-game.md) (port): Pet +364 and +710 had no routes.
- [A picture frame's basket check stopped the game](../world/bugs/port/picture-frame-basket-check-stopped-the-game.md) (port): The picture frames' +240 had no route.
- [Pet calls on the Enchanted Box, Haunted Box and cursor stopped the game](../world/bugs/port/pet-calls-on-the-boxes-and-the-cursor-stopped-the-game.md) (port): The boxes and the cursor lacked the shared Alpo bodies pets read.
- [The exit door's sound stopped the game now and then](../world/bugs/port/exit-door-sound-stopped-the-game.md) (port): A 16-byte record was reused for a 20-byte sound handle.
- [A fault inside GoalToken destroyed its argument references twice](../pets/bugs/port/goal-token-arguments-were-destroyed-twice.md) (port): Callers destroyed GoalToken's argument references again after a fault.
- [The distant dog's bark stopped the game in the Back Yard](../pets/bugs/port/distant-dog-bark-stopped-the-game.md) (port): The bark filter's MapTraitToRange went down unrouted chains.
- [A pet's footsteps in the Editor stopped the game](../world/bugs/port/pet-footsteps-in-the-editor-stopped-the-game.md) (port): The Editor's footprint letters were missing.
- [A cold pet stopped the game](../pets/bugs/port/a-cold-pet-stopped-the-game.md) (port): ActCold's MapTraitToRange went down unrouted chains.
- [A toy dropped while the obstacle course runs stopped the game](../world/bugs/port/toy-dropped-during-the-obstacle-course-stopped-the-game.md) (port): The obstacle course did not answer the drop tests.
- [The Adoption Center's butterfly could stop the game](../world/bugs/port/adoption-center-butterfly-could-stop-the-game.md) (port): The butterfly's cast asked for a missing host service.
- [The Back Yard's arriving butterfly could stop the game](../world/bugs/port/back-yard-butterfly-arrival-could-stop-the-game.md) (port): The butterfly's cast asked for a missing host service.
- [A stronger goal over an Enchanted Box goal stopped the game](../pets/bugs/port/stronger-goal-over-an-enchanted-box-goal-stopped-the-game.md) (port): The box's goal descriptors hid the bytes AddGoal reads.
- [PopScript on an unused slot stopped the game](bugs/port/popscript-on-an-unused-slot-stopped-the-game.md) (port): PopScript did not ignore slot -1 and inactive slots.
- [A dog burying a toy on the Beach or in the Back Yard stopped the game](../world/bugs/port/dog-burying-a-toy-outside-the-family-room-stopped-the-game.md) (port): The drop-target Host dispatch did not know the hole.
