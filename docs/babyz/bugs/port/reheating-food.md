# Reheating food made its steam disappear

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../kitchen.md#bugs)

Heat a jar until it steams, then open and shut the [microwave](../../kitchen.md#microwave). When the second cycle started heating, the steam vanished even though the food was still hot.

## Cause and fix

The [Kitchen](../../../../web/babyz/kitchen-fridge.mjs) replaced the active animation when it started heating. The food kept its temperature, so it could stay above 49 and never cross the threshold again. The original `ToySprite::set_temperature_delta` changes only the rate of heating (VA `0x6795ce`). The loop check keeps the steam going while the food is hot and starts it again if missing (`0x679964`, `0x679b67`).

The microwave now changes the heating flag on the same food. Its steam continues from the current frame.

## Checks

The [control test](../../../../tests/babyz/kitchen-spoon.test.mjs) restarts the oven twice, once with a jar left inside and once with a jar taken out and returned. It checks for one uninterrupted loop through the second cycle and no steam after leaving the room. The [original comparison](../../../../tests/babyz/test_installed_kitchen.py) covers the heating flag and the check for missing steam.
