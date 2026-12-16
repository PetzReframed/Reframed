# The irises showed past their eyes

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

On the house page the baby's irises were drawn whole, whatever covered them. This page gives the failure, its cause, the fix and the check that verifies it.

A baby that looked to the side showed an iris past the edge of its eye, and a hand or hair before an eye did not cover the iris. Closing lids made the fault plain: a crescent of the iris stayed below a shut lid. The pages of single rooms, and the house page with its pose view open, drew the same frames correctly.

**Cause.** A frame held each iris as a circle in a group with a clip path, the pixels of the eye that show. The house page keeps the frames in its pose view, a `<details>` element that is closed until it is opened, and shows a frame through a `<use>` elsewhere on the page. Chromium lays nothing out inside a closed `<details>`. The shapes there still draw through the `<use>`, but a clip path there clips nothing.

**Fix.** The page draws the iris and the lids of an eye from pixels, and only those pixels where the eye shows, so the eyes need no clip path. [`ball-model-drawing.mjs`](../../../../web/babyz/ball-model-drawing.mjs) makes the pixels with the functions that fill the balls, and [`live-models.mjs`](../../../../web/babyz/live-models.mjs) writes them into the group of each iris in every frame it shows, live or prepared ([the lids on the pages](../../live-drawing.md#the-lids-on-the-pages)). An iris so has the pixels that the original gives it, where the browser's circle had its own.

Frames outside the closed element would also have been clipped. On a house page prepared from the reference installation that doubled the time that the idle page takes on the main thread, from 0.31 to 0.64 seconds for each second, since the browser then lays out every frame of the pose view.

**Check.** The authored checks build their own eyes and frames.

- [`eyes.test.mjs`](../../../../tests/babyz/eyes.test.mjs) compares three eyes with the pictures that the original's routine drew of them in an emulator.
- [`live-models.test.mjs`](../../../../tests/babyz/live-models.test.mjs) checks that the group of an eye holds the pixels of the iris and the lids where the eye shows and none beside them.
- The [authored browser check](../../../../tests/babyz/check_browser_authored_nursery.py) lays a hand over one eye, then moves the frame into a closed `<details>`, and reads the same pixels of both eyes in Chromium before and after, with the lids at rest and shut.

Run them with `node --test tests/babyz/eyes.test.mjs tests/babyz/live-models.test.mjs` and `python -m tests.babyz.check_browser_authored_nursery --live-baby-only`.

**Limits.** A page shows the circles of the first frame until its modules run. Other browsers than Chromium were not tried.
