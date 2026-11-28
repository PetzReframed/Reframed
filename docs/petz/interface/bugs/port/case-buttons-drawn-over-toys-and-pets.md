# The port's Case buttons were drawn over toys and pets in front of the Case

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

The port's buttons on the Toy Case, the search magnifier and the gear that shows or hides the menu bar, were drawn
over any toy or pet in front of the Case and took the pointer there. This page gives the failure, its cause, the fix
and the checks that cover it.

## Failure

A toy held over the Case's right margin was drawn under the magnifier and the gear, so it looked partly hidden behind
them, and a pet in front of the Case was drawn under them in the same way. A click on such a part of a button went to
the button, not to the toy or pet the game shows there. The camera button's alternate-press zone, which draws nothing,
also took an alternate press (the secondary button, the primary one with Alt, or a held finger) on a toy in front of
the camera button and opened the Picture Gallery.

## Cause

The game draws each frame's picture in order (48e350): the Case, then every sprite in front of it. The magnifier and
the gear were page elements in the Case's button style over the game canvas, at stack level 0 of the game client,
placed with the frame of each Case drawing ([`browser-case-search.js`](../../../../../web/petz/browser-case-search.js)).
A page element over the canvas is in front of the whole picture, so every sprite drawn after the Case was behind the
buttons, and every pixel of a button or of the camera zone took the pointer.

## Fix

The magnifier and the gear are drawn in the Case's picture. Each Case drawing (4e40e0,
[`native-case-drawing.js`](../../../../../web/petz/native-case-drawing.js)) paints them after everything the Case draws,
over their whole rectangle within the Case's bounds, as it paints its own buttons
([`browser-case-controls.js`](../../../../../web/petz/browser-case-controls.js)). A sprite drawn after the Case covers
them and one drawn before it stays behind them. The in-between frames slide them with the Case's layer and keep a
later sprite in front of them, through the same motion and pose compositing as the Case's own pixels. Their page
buttons draw nothing, and 43e770 shades the pictures with the rest of the game picture.

Each page element (the two buttons and the camera zone) takes the pointer only where the frame shows the Case's own
pixels under it. The frame publication
([`native-world-frame-publication.js`](../../../../../web/petz/native-world-frame-publication.js)) names the screen
surface it composes. Each Case drawing into that surface keeps the Case's pixels at each control within the drawing's
clip, which lies in the dirty rectangles where every later sprite is drawn again. Once every sprite is drawn, before
43e770 shades the picture, the kept pixels that the surface still shows are the control's shown part. When that part
changes, the control's element gets it as a clip-path in an overlay record of that frame. The record carries the Case
actor, so it applies in the animation frame that shows the frame and slides with the Case's layer, on the main thread
and from the worker alike. A press on a covered part reaches the game's client under the element and goes to the game.

The design keeps the original drawing and draw order and adds no drawing pass: each Case drawing paints two 20 × 23
pictures at most and copies the pixels under three controls, and each frame publication compares those pixels where
the Case was drawn again. Its limits:

- The buttons are pixels of the game picture, so a picture made from it, such as a Petz Photo with its background
  next to the Case, shows them as it shows the Case's own buttons.
- The pointer follows the published frame, which is the state the game's own hit test reads. While a toy moves over a
  button, the in-between frames before a published frame already have that frame's covered part, at most one update
  (50 ms at Normal speed) ahead of the picture.
- A sprite pixel of exactly the colour the Case shows at that place counts as shown, because it looks the same.

## Checks

- [`tests/petz/browser-case-controls.test.mjs`](../../../../../tests/petz/browser-case-controls.test.mjs) draws a control
  into a screen surface: a sprite drawn after the Case covers its pixels and takes them out of the control's clip-path,
  a sprite drawn before the Case stays behind it with no clip-path, a control with nothing over it gets no clip-path,
  a covered part comes back when the sprite leaves, pixels outside a drawing's clip keep their part, a Case drawing
  outside a frame publication changes nothing, and the camera zone works the same without a picture. With the frame
  producer, its motion capture and the page presenter at 60 FPS, the in-between phase shows the gear moved with the
  Case and a toy drawn after the Case in front of it, while the gear's button sits on the drawn gear with its frame's
  clip-path.
- [`tests/petz/browser-worker-frame-retirement.test.mjs`](../../../../../tests/petz/browser-worker-frame-retirement.test.mjs)
  sends the gear's clip-path through both worker bridges to the page presenter.
- [`tests/petz/native-world-frame-publication.test.mjs`](../../../../../tests/petz/native-world-frame-publication.test.mjs)
  and [`tests/petz/native-case-drawing.test.mjs`](../../../../../tests/petz/native-case-drawing.test.mjs) check where the
  publication and the Case drawing hand the frame to the controls.
- [`tests/petz/check_browser_case_controls_cover.py`](../../../../../tests/petz/check_browser_case_controls_cover.py)
  holds a toy over part of the gear and then of the magnifier on the production page. Where the toy changed the
  button's pixels in the presented canvas, the point gives no button, and at its other pixels it does
  ([Case buttons and sprites in front of the Case](../../../testing/interface-controls.md#case-buttons-and-sprites-in-front-of-the-case)).
