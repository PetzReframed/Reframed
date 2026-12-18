# Dragging a toy out of the food closet selected the room

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Dragging a toy out of the Kitchen's food closet made the browser select the room, which it then painted in its selection color. This page gives the failure, its cause, the fix and the check that verifies it.

On the Kitchen page and in the Kitchen of the house page, a press on a slot of the open food closet gives the hand a new toy ([the food closet](../../kitchen.md#the-food-closet)). While the hand then carried a jar, the Spoon, the Sponge or the Rag, the browser took the same press and the movement after it as the start of a selection. The selection grew with the pointer, and Chromium painted its highlight over the backdrop and the pictures of the room that the selection spanned, until the next press cleared it.

**Cause.** The [food closet module](../../../../web/babyz/kitchen-closet.mjs) answers the press on the room's scene and passes its pointer event to the module of the toy that the slot gives. Neither cancelled the press's default action for these toys, and nothing in the page's style kept the room from being selected, so the browser started a selection at the press, as it does for a drag across any page.

**Fix.** The style that every prepared page shares, written by `room_page` in [`nursery_browser.py`](../../../../tools/babyz/nursery_browser.py), gives the room's scene `user-select: none`, with the prefixed form for browsers that need it. A press in a room then starts no selection, whichever module answers it. The text outside the room, the instructions and the care lines among it, can still be selected.

**Check.** The authored Kitchen test in [`test_kitchen_scene.py`](../../../../tests/babyz/test_kitchen_scene.py) checks the rule in the page's style. Run it with `python -m unittest tests.babyz.test_kitchen_scene`. In headless Chromium, on a Kitchen prepared from an installation, a jar, the Spoon, a Milk Bottle, the Sponge and the Rag were each dragged out of the food closet: with the rule the page held no selection during any of the drags, and without it every drag but the Milk Bottle's left one.

**Limits.** No tracked browser check drags a toy on a page that carries the shared style, as the authored browser pages write their own. Other browsers were not tried.
