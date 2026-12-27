# A hatchling missed hand waves and shaking

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

In a playpen that loaded creatures without the optional food sprites, the player could pick up a hatchling but could not get its attention by waving an empty hand or shaking it while it dangled. The Cat update skipped cursor-motion sampling whenever those sprites were absent.

The original Cat update at `10c0:2ddc` checks Grub presence when its target is a Grub. It dispatches Cat `+20c` for the active creature even when the left button is up. The motion receiver at `10e0:052f` collects twenty positions from the cursor sprite and examines their direction changes on the following update. A shake with nothing in the hand queues event 16. A shake while holding the creature sets its shaken flag. The dangling handler at `10e0:5e5d` consumes that flag and queues event 18.

The authored scenario takes Alder's egg out of the Incubator, hatches it on the floor, waves the unpressed pointer, picks up Alder with the right button and shakes it. It checks both distinct events and verifies that Alder stays in hand until the player releases it. [Cat input](../../../../web/oddballz/states.js) · [Authored hatch replay](../../../../tests/oddballz/oddballz-authored-hatching.test.mjs)
