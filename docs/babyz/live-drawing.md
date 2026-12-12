# The baby drawn live

The port can draw the frame that a fresh Nursery baby shows sitting on the floor live in the browser, with the ball rasterizers that Petz 5 draws with, as it draws the resting dolls ([the dolls' models](doll-models.md#in-the-browser)). This page covers the baby's converted frame, what the drawing adds for the baby, the original's rules for the order of the balls and for the added balls that the frame needs, and what animating the baby needs. The pages still show the prepared pictures.

## The frame

A fresh Nursery enters the baby as adopted index 0, which plays action 2 of `SCP/BABY`, and the page shows the action's first variant, frames 5691 to 5709 ([pickup and landing](poses-and-saves.md#pickup-and-landing)). The live drawing draws frame 5691. The page's prepared pose view holds the same frame as `entry-reference-0`, drawn by [`pose_preview.py`](../../tools/babyz/pose_preview.py).

## The converted frame

[`baby_model.py`](../../tools/babyz/baby_model.py) converts that frame into the form of a converted doll ([the converted doll](doll-models.md#the-converted-doll)), from the `CU` appearance and `BABYMASTER`, in the Nursery backdrop's palette. It takes its ball and line fields from the dolls' converter ([`doll_model.py`](../../tools/babyz/doll_model.py)) and adds the faces of `[Polygons]`, each with its four corners and its palette index, and the eye and iris pairs of `[Eyes]`.

- **The pose.** Species 3's `BabyModifyRawBallzData` moves the balls by the appearance's `[Move]` rows and then projects them by `[Project Ball]` (VA `0x47fad7–0x47fafe`, [pickup and landing](poses-and-saves.md#pickup-and-landing)). The converter does so at preparation, with the Python code of the prepared pictures, as for the dolls. A ball's diameter is its skeleton size plus its `[Ballz Info]` difference and the frame's size change (`DoDynamicBallSizeMods`, VA `0x488bd4–0x488c59`).
- **The added balls.** `CU` adds 18 balls, 120 to 137. The form places the untextured balls of group 0 at their parents, each offset turned by its parent's frame angles: 120 and 121, which `BABYMASTER` omits, and 130 and 131. The others have no position. Ball 122 and the teeth 124 to 129 are in groups 1 to 3, the tears 132 to 137 in groups 4 and 5, and ball 123 is textured ([added balls](#added-balls)).
- **The lines.** Of `CU`'s 75 `[Linez]` rows the form keeps the 71 that join base balls or added balls up to 131, all of draw mode −1 or 0, and leaves out the four that join tears. Three of the 71 join teeth, which have no position, so they are not drawn. The converter refuses draw modes 2 and 3, which the live drawing does not place, and leaves out a line of another outline mode than −1, 0 and 1, which draws nothing.
- **The faces and the eyes.** The five faces of the mouth, on balls 73 to 78 and 110 to 115, of palette index 49. `BABYMASTER`'s `[Eyes]` pairs the eyes 36 and 35 with the irises 69 and 68.
- **The fields.** `BABYMASTER`'s scales are 100 and 100, and its `[Draw Linez Before Ballz]` is 0. It has no `[Draw Small Balls]`, so a small ball is drawn.

The frame holds what the prepared picture draws. It has no texture. `CU`'s balls 37 to 46 name texture 2, outside its two-entry `[Texture List]`, and ball 123's texture `CLEAR` holds the transparent index 253 at every pixel, so that ball draws nothing ([textures](nursery.md#textures)). It has no paint ball, as `CU`'s `[Paint Ballz]` is empty, no tear at the entry's tear level 0, and no eyelid.

## Drawing it

[`ball-model-drawing.mjs`](../../web/babyz/ball-model-drawing.mjs) draws the baby's frame in the steps it takes for a doll ([the live drawing](doll-models.md#the-live-drawing)) and adds the faces and the irises.

### Faces

`DrawAllPolygons` (VA `0x48bdeb`) walks a drawn ball's faces from its last to its first and draws a face once each of its distinct corners has been drawn, after the ball and its iris and before the lines drawn after the ball ([the mouth](poses-and-saves.md#pickup-and-landing)). `DoDrawPolygon` fills the quadrilateral between the corners, each moved one pixel up and left, as a line is filled (VA `0x490391–0x4903e7`). The module fills it with `rasterNativeQuad` of [`line-surface.js`](../../web/shared/line-surface.js), the shared line's fill without its taper. That fill belongs to no game, so it sits in `web/shared` beside the line. A quadrilateral whose four corners meet in one point draws nothing (`Vertex4List::CalcBounds`, VA `0x4a66ca`). A face waits for all its corners, so a face with a hidden corner is not drawn. `CU`'s faces have base balls for corners.

### Irises

The original draws an iris with its eye rather than in the order of the balls, held within half the eye's radius ([irises](poses-and-saves.md#pickup-and-landing)). The prepared picture draws it as a circle clipped to the eye's pixels, so that the gaze control can move it. The module draws the frame without the irises and answers each iris as the prepared picture places it: its eye and its ball, the eye's centre, the iris's centre, radius and colour, and a mask of the eye's pixels that nothing drawn after the iris covers. A page lays the circle on the frame inside that mask. A line to an iris is left out, as the prepared pictures leave it out. `CU` has none.

### The hit list

The module also answers the drawn balls deepest first, irises included, with their centres and half-widths, as the prepared frame lists them in `data-hit-balls`.

The cases where the shared rasterizers and the prepared pictures part ([not established](doll-models.md#not-established)) do not arise in this frame. Its lines have no fuzz and no texture, and it has no textured ball and no paint ball.

## The original's rules for the frame

### The order's threshold

`XBallz::DisplayBallzFrame` (VA `0x48c419`) orders the balls with `XBallz::ZOrder` (VA `0x48a76f`) before it draws them. When the byte at `XBallz` offset `0x966c` is set, it sorts at threshold 0, a full sort, and clears the byte. Otherwise it sorts at threshold 4 and swaps only balls more than 4 apart in depth (`0x48d0ff–0x48d131`). Either sort starts from the order of the previous drawing. The byte is set:

- by `XBallz::XBallz` (VA `0x4834e4`, at `0x483aff`), so a model's first drawing sorts fully from ball order,
- by `BabySprite::RunUpdate` (VA `0x58749a`, at `0x58766a`) on the baby's model in every update, so each frame drawn after an update sorts fully from the previous frame's order, and balls of equal depth keep that order,
- by `XBallz::MorphAddedBallz` (VA `0x48488c`, at `0x484c17`) when the set of active groups changes ([added balls](#added-balls)),
- by `BabySprite::CreateHeadShot` (VA `0x588b3c`) and `PetSprite::CreateHeadShot` (VA `0x5f89d7`),
- and by `XBallz::DoZorderExactNextFrame` (VA `0x41c460`), which `Babyz.exe` exports and does not call itself.

The live drawing sorts the frame at threshold 0 from ball order, as the first drawing does. The prepared pictures sort each frame from ball order, which can part from the original only for balls of equal depth after an earlier frame has changed their order.

### The order's slots

`XBallz` keeps the order in 645 slots at offset `0xbac4`, as many as its ball sizes ([compared with Petz 5](doll-models.md#compared-with-petz-5)), and the constructor and `XBallz::InitAddedBallz` (VA `0x4840b9`) set it to ball order. `ZOrder` sorts the base balls and the added balls up to the last active one, whose count `MorphAddedBallz` keeps at offset `0x12d4`. The shared ordering in [`renderer.js`](../../web/shared/renderer.js) takes at most 512 balls, Petz 5's count. The baby's 120 base and 18 added balls fit.

### Added balls

`InitAddedBallz` gives group 0 the level 100 and groups 1 to 15 the level −1, then sets the level of each group that an added ball names to 0 and gives that group's balls no offset and no diameter. It then morphs group 0 to 100 and sets the fatness 50. `MorphAddedBallz` scales a group's offsets, and the diameters of its balls without a size reference, by the group's level over 100. A ball of a group whose level is not above 0 is inactive, and `GetCartesianCoordinates` parks it (VA `0x487a00–0x487a1f`). `ScriptSprite::UpdateFudgers` (VA `0x4e5b6b`) carries the level of each of groups 1 to 15 through fudgers `0x34` to `0x42` and morphs the group to the fudger's value. In a fresh baby group 0 is active, with `CU`'s balls 120, 121, 123, 130 and 131.

`XBallz::SetFatness` (VA `0x4889e9`) adds the `[Thin/Fat]` change of each ball for a fatness other than 50, and none at 50. `BABYMASTER` declares 25 `[Thin/Fat]` rows. `HandleBiorhythms` passes 50 for a fatness from 20 to 75 ([hunger and fatness over time](feeding.md#hunger-and-fatness-over-time)), and the converter applies no change.

## What animating the baby needs

The live drawing draws one converted frame. Drawing the baby as the pages play it, a frame at each update, needs:

- **Frames on demand.** A converted frame is the 138 balls' positions and frame angles, 1,656 bytes as six signed shorts a ball. The baby's 7,444 frames come to about 12 MB, so a page would fetch the frames of an animation group, about 18 frames and 30 KB, when its script first reaches the group, and keep the appearance's fields, the lines, the faces, the eyes and the palette once. The pose stays at preparation while the appearance is the stock one. A saved appearance with its own `[Move]` or `[Project Ball]` needs the pose converted for it, or the moves and projections run in the browser.
- **The order across frames.** The page keeps the order from frame to frame and sorts at threshold 0 on every update, as `RunUpdate` asks, through the shared ordering's state (`stepNativeDepthOrderState` with its forced reset). Balls of equal depth then keep the previous frame's order, as in the original.
- **Surfaces reused.** A ball's surface depends on its half-width, fuzz, outline mode and colours alone while it has no texture, so a cache keyed by those serves most balls of most frames. Lines and faces depend on the frame's geometry and are filled each frame. The palette's colours are read once. How long a frame takes to draw was not measured.
- **The update rate.** The frame changes once each update. The pages update every 30 milliseconds, where the original counts 14 updates a second ([poop on the pages](autonomous-play.md#poop-on-the-pages)). The page shows the last frame drawn at its own display rate, and nothing waits for a later frame, so input is not delayed.
- **The turn.** The baby turns about its vertical axis as it moves. The shared point transform takes that turn, so a converted frame can be drawn at any turn, its textured balls and paint turned with it.
- **The eyes.** The gaze modes move the irises: looking at the user centres each iris on its eye, and a gaze target offsets it ([irises](poses-and-saves.md#pickup-and-landing)). The eyelids and the blink need `DrawEyeball`'s lids, which neither picture draws.
- **The added balls in play.** The tears and the teeth need their groups' levels in each frame, from the cry and the fudgers, and the order's repair when the active groups change, which the shared ordering's state already models (`setNativeDepthOrderGroup` in [`renderer.js`](../../web/shared/renderer.js)).
- **The prepared pictures replaced.** A page can show the live frames in place of an action's prepared frames once every frame of that action matches, checked as the installed comparison below checks one frame.

## Checks

- [`baby-drawing.test.mjs`](../../tests/babyz/baby-drawing.test.mjs) draws authored converted models with the live module: a face over the balls drawn before it and under a line drawn after it, a face left out when a corner is hidden, an iris held within half its eye's radius whose mask leaves out a ball drawn after it, a hidden iris, lines placed by their draw modes with a line to an iris left out, and the shared quadrilateral's outline colours and a quadrilateral whose corners meet. Run it with `node --test tests/babyz/baby-drawing.test.mjs`.
- [`test_baby_drawing.py`](../../tests/babyz/test_baby_drawing.py) converts an authored baby and compares the live drawing of its entry frame, drawn in Node, with the first frame of the prepared pose view: the drawn balls in order, the colour of every pixel and each iris with its mask. The authored baby has moved, projected, omitted and resized balls, added balls of group 0, of group 1, textured and omitted, lines of draw modes −1, 0 and 1, a line of an outline mode that draws nothing, lines to hidden balls and to an iris, faces with a hidden corner and with an added ball for a corner, and an iris held within half its eye's radius. Run it with `python -m unittest tests.babyz.test_baby_drawing`.
- With `BABYZ_GAME_DIR` set, [`test_installed_baby_drawing.py`](../../tests/babyz/test_installed_baby_drawing.py) makes the same comparison for the installation's frame 5691 in the Nursery's palette. Run it with `python -m unittest tests.babyz.test_installed_baby_drawing`.
- The order's threshold and slots, the added balls' levels and the fatness were read in the decompiled reading aid. Nothing on this page was compared with the running original game.

## Not established

- Which levels fudgers `0x34` to `0x42` give groups 1 to 15 in a fresh baby's first frame, and so whether the original draws ball 122 or the teeth there. Both pictures draw group 0 only.
- Whether a press on ball 123, which draws nothing, reaches the baby in the original. Both hit lists leave it out.
- What the original draws for a line to an iris. Both pictures leave it out.
- Whether the original draws an eyelid in this frame. Neither picture draws one.
- The fatness a fresh baby is drawn at. Outside 20 to 75 the original adds `[Thin/Fat]` changes that neither picture applies.
