# A retake could leave the camera stuck

With Auto Save on and all 256 slots full, the camera opens a preview. Freeing a slot and taking another picture could save the new picture but leave the old preview open. Its buttons no longer had a photo to work with. Retaking a picture could also reset a change to the Auto Save checkbox before the player could save it.

[The camera](../../../../web/babyz/camera.mjs) reads the checkbox from preferences when it opens a preview and keeps the choice during retakes. A successful automatic save closes the preview. If the gallery is still full, the new photo stays available for another choice.

[Camera tests](../../../../tests/babyz/babyz-camera.test.mjs) fill the gallery, free a slot, retake the picture and fill it again. They also check that a retake keeps the pending Auto Save selection.
