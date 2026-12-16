# A toy carried with the mouse kept a focus ring

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A toy that the mouse had carried stayed framed by the browser's focus ring. This page gives the failure, its cause, the fix and the check that verifies it.

Every movable toy of the prepared pages is a button that the keyboard can reach: Tab moves to it, and Enter or Space lifts it and lets it go ([the hand and a toy](../../toys.md#the-hand-and-a-toy)). A press with the mouse focuses the toy as well. From that press on, Chromium drew a rounded frame around the toy's whole element, light outside and dark inside. The frame followed the toy through the room while the hand carried it and stayed around it where it came to rest, until a press somewhere else moved the focus.

**Cause.** A toy is a group of an SVG picture, and Chromium's own style sheet gives a focused SVG element an outline whenever it has the focus, whether the keyboard or the pointer gave it. The pages styled only the focus that the browser shows for the keyboard, `:focus-visible`, with their own ring. A toy focused by a press does not match that rule, so it kept the browser's outline.

**Fix.** The style that every prepared page shares, written by `room_page` in [`nursery_browser.py`](../../../../tools/babyz/nursery_browser.py), now removes the outline of an element in a room that has the focus without matching `:focus-visible`. A toy reached with the keyboard keeps the pages' ring.

**Check.** The authored Kitchen test in [`test_kitchen_scene.py`](../../../../tests/babyz/test_kitchen_scene.py) checks both rules in the page's style. Run it with `python -m unittest tests.babyz.test_kitchen_scene`. In headless Chromium, on a house page prepared from an installation, the Playroom's Drum was carried with the mouse. Without the rule its computed outline was the browser's, and the frame showed in the picture of the room. With the rule it had no outline, and the Drum and the Rubber Star Ball each showed the pages' ring when Tab reached them.

**Limits.** No tracked browser check reads a toy's outline on a page that carries the shared style, as the authored browser pages write their own. Other browsers were not tried.
