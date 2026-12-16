# Scene list growth bypassed a replacement pointer writer

When a scene needed more slots, the [scene list](../../../../../web/petz/native-scene-membership.js)
cleared the new storage before copying the old entries. For lists of at least
16 entries, each loop wrote its first slot normally and could write the rest
directly into memory. A writer installed during allocation saw just the first
clear and the first copy. Any further changes it would have made were lost.

The [heap](../../../../../web/shared/native-runtime-memory.js) now checks that
the destination still uses the original fixed slot writer before either
shortcut. Replacing that writer keeps every store in the original order.
The same check protects the scratch list used to find scene actors.

The [reserve test](../../../../../tests/petz/native-scene-reserve.test.mjs)
wraps the writer during allocation. It checks all 16 clears followed by all
16 copies, including the difference between zero and a null pointer.
