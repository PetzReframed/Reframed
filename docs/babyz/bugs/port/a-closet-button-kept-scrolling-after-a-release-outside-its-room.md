# A closet button kept scrolling after a release outside its room

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A press on a closet's Up or Down button that ended outside the room's scene left the button held. This page gives the failure, its cause, the fix and the check that verifies it.

On the room pages and the house page, a press in a room whose closet has buttons starts the update that runs them while the press is held. Only a release or a cancel that reached the room's scene stopped that update. A press on Up or Down that ended over another part of the page, or outside the window where the browser tells the page, left it running. The button fired every eighth update and scrolled its closet, and the closets it also moves, to the end of the catalogue with the case sound at each step. The closet's buttons ignored new presses until a later release reached the scene.

**Cause.** The [closet module](../../../../web/babyz/closet.mjs) listened for `pointerup` and `pointercancel` on the scene and did not capture the pointer, so a release elsewhere never reached it. The original runs its buttons from the state of the mouse button in each update ([closets](../../rooms.md#closets)), so a button stops at the first update that finds the mouse button up.

**Fix.** The module takes the release and the cancel from the document, which hears them anywhere on the page. It does not capture the pointer, because a capture by the scene would take the pointer from a toy that the same press picks up, which captures it for itself. The Kitchen's food closet and the Family Room's record cabinet run their buttons through the same `bindCloset`, so the fix covers them too.

**Check.** A test in [`closets.test.mjs`](../../../../tests/babyz/closets.test.mjs) presses Down and ends the press, once with a `pointerup` and once with a `pointercancel`, that only the document hears, and checks that the button stops, that the closet stays where the press moved it over 16 updates, and that the next press on the button moves it again. Run it with `node --test tests/babyz/closets.test.mjs`.

**Limits.** Whether the page hears a release outside the browser window depends on the browser and the kind of pointer. A release the page never hears still leaves the button held until the next release on the page. The fix was not watched in a browser.
