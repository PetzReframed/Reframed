# A weather change could leave the room dark on return

[Weather Effects](../../weather.md) can change the backdrop while a pet is
playing. Leaving during the fade from a clear night to rain and returning
could leave rain falling over a dark room. The request for the night
backdrop never finished, so the rainy night could not take its turn.

The room retains its transition fields between visits. On entry, the old
fade-out and the new fade-in could both run. Each update subtracted and
added the same amount, leaving the brightness at zero. A pending cloud
animation could also refer to a sprite from the previous visit.

[Room entry](../../../../../web/petz/native-area-activation.js) clears the
outgoing fade and cloud transition before starting the new fade-in. The
[transition code](../../../../../web/petz/native-area-media-transition.js)
keeps the original timing. The [room entry tests](../../../../../tests/petz/native-area-activation.test.mjs)
interrupt a weather fade, revisit the room and check that the rainy night
reaches full brightness. They also exercise entry after a cloud animation.
