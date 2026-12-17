# A saved baby was drawn without its hair and never walked

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A baby prepared from a save was drawn with a bare head and black eyes, and it stayed where it sat. The pages read a part of the appearance that a save holds, and they drew such a baby from prepared pictures alone. This page gives the failure, its cause, the fix and the check that verifies it.

On every page prepared with `--saved-baby` the baby had the skin color, the sizes and the lines of its save. Its hair and its freckles were missing, its eyebrows had one plain color, and its irises were black circles without the ring that shows the eye color. It never crawled, turned or walked, its mouth and its brows never moved, and on the house page it appeared near the left edge of each room it arrived in. The stock baby's irises lacked their ring too.

**Cause.** Two parts of the pages left the saved appearance out.

- The [pose view](../../../../tools/babyz/pose_preview.py), which prepares the pictures, took the body colors and sizes, the moves, the projections, the omissions, the lines, the faces and the plain added balls from the saved text. It read neither `[Texture List]` nor `[Paint Ballz]`, left out every added ball that names a texture and drew each iris as one plain circle. In the original a textured ball, a paint ball and the outline ring of an iris give a baby its hair, its freckles and its eye color. [The saved appearance](../../poses-and-saves.md#the-saved-appearance) gives the rules with their addresses.
- The [converter](../../../../tools/babyz/baby_model.py) of the frames that the browser draws read the stock appearance only, so the pose view kept the prepared pictures for a baby with an appearance of its own. Those pictures exist at turn 0 only. A pose view without live frames therefore holds no crawl, no spin and no walk, and it shows no layers of the mouth and the brows.

**Fix.** The prepared pictures and the live frames now read one appearance and draw the same picture from it.

- [`baby_appearance.py`](../../../../tools/babyz/baby_appearance.py) answers the sections that a baby is drawn from: those of the stock baby, with each section of the save that reads in its place. It also answers the textures, the added balls and the paint balls that the pages draw.
- The pose view draws the textures, the paint balls, the textured added balls and the ring of each iris in its pictures. The converter puts the same fields into the live form, and [`ball-model-drawing.mjs`](../../../../web/babyz/ball-model-drawing.mjs) draws them, with the two line draw modes that the stock baby does not use and the transparent pixels of a texture.
- The pose view draws a saved baby live when the converter converts its appearance, so the baby crawls, turns, walks, plays and sits in the high chair as the stock baby does. Otherwise it keeps the prepared pictures. [A saved appearance](../../live-drawing.md#a-saved-appearance) describes the drawing.

**Check.** The authored checks write their own appearance text and read no saved baby file.

- [`test_saved_appearance.py`](../../../../tests/babyz/test_saved_appearance.py) checks which sections of the text are taken and what the pages draw from them, and compares each live frame of that baby with its prepared picture pixel for pixel, unturned and turned.
- [`baby-appearance.test.mjs`](../../../../tests/babyz/baby-appearance.test.mjs) draws authored models with the browser's module: the line draw modes 2 and 3, transparent texture pixels, the ring of an iris and a form read in another palette.

Run them with `python -m unittest tests.babyz.test_saved_appearance` and `node --test tests/babyz/baby-appearance.test.mjs`.

**Limits.** The rules rest on the code, on the installed appearance resources and on one saved portrait that the original drew. No picture of a room of the running original was compared, and no tracked browser check shows a baby with an appearance of its own. On a house page prepared from the reference installation's save the hair, the eyebrows, the freckles and the eye color were seen in Chromium by hand, and the baby walked to a toy by itself. The pages draw no clothes, and they draw the spots of chicken pox only in the frames they draw live ([the illness on the pages](../../illness.md#on-the-pages)). [The saved appearance](../../poses-and-saves.md#the-saved-appearance) lists what both drawings leave out.
