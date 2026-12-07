# Plan 24 had no docking route for the Wild West trough

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

Plan 24 could not calculate the mouth offset for a pet approaching the Wild West trough.
The trough already implemented the offset, but the plan did not dispatch that target's virtual call.

In phase 4, `eatDrinkFromBowl` asks its target for `+0x258` before starting the docking action.
The port routed bowls, seeds, mugs and flowers, but omitted the canonical `westtrough` class.
The request therefore reached the unimplemented fallback instead of the trough's method.
Its `SpriteDrinkable` interface and State 37 sip handler did not cover this earlier approach step.

[The plan dispatcher](../../../../../web/petz/native-plan-eat-drink-from-bowl.js) now forwards
`+0x258` for the canonical trough table to
[the existing pump implementation](../../../../../web/petz/native-wild-west-pump.js).
That method clamps the facing angle to -50 through 50, calculates the horizontal mouth offset,
and returns a vertical offset of -5. It preserves the trough's class and rejects copied tables.
The same route serves the stock and restored Wild West.

[The target type query](../../../../../web/petz/native-goal-target-types.js) also
reports the canonical trough as rooted. Its unchanged ungrabbable flag still
blocks pickup, while the existing fixed-food exceptions in the Eat filter,
GoalEat and Plan 24 allow a pet to approach it for water.

[Authored targeting tests](../../../../../tests/petz/native-wild-west-trough-targeting.test.mjs)
exercise actual Plan 24 phase 4 at five headings with a constructed, initialized trough.
Pet action endpoints are isolated, while target dispatch and the mouth offset execute normally.
The tests also cover the normal social-object query, candidate and Eat-filter
eligibility around consumption and manual refill, the real ungrabbable target
gate, GoalEat selecting Plan 24, and its phase 1 approach check.
These component checks do not establish naturally selected drinking in the browser, and the
original-asset checks have not been rerun for the related finite-water behavior. See
[the drinking checks](../../../testing/rooms-circus-and-wild-west.md#wild-west-staged-room-components).
