# Retaking a picture lost the saved pose

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

The Babyz menu and **Download with new picture** always drew the stock portrait. An imported baby with a wink or a different gaze lost it in both views.

[The reader](../../../../web/babyz/save-layout.mjs) takes the frame, six angles, two eyelid heights, two slants and one eye target from a complete `[Head Shot]` section. Each eyelid height must be from 0 to 100. The house accepts up to one turn in either direction and up to 256 pixels for each target coordinate. The renderer accepts only signed half-turns. Passing it a saved angle of 213 could leave the Babyz menu without a picture and interrupt a retake. The reader now converts the six rotations to their equivalents from −128 to 128, so 213 becomes −43. Eye offsets and original file bytes stay unchanged. [The renderer](../../../../web/babyz/live-models.mjs) uses the matching pose without moving the baby in the room. An unavailable frame or invalid setting leaves the stock pose in use.

[Restore](../../../../web/babyz/storage-page.mjs) can also verify a picture made before the house read these settings and the saved head and foot sizes. It keeps the original picture. [The restore check](../../../../tests/babyz/babyz-storage.test.mjs) changes a single pixel to confirm that a different picture still fails. [The drawing checks](../../../../tests/babyz/baby-headshot.test.mjs) cover independent eye settings, missing frames and a switch to another appearance.
