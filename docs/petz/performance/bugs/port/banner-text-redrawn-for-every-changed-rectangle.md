# The banner's text was drawn in full for every changed rectangle

[Documentation](../../../../README.md) | [Performance](../../README.md) | [Bugs](../../README.md#bugs)

While a banner was on screen and it rained or snowed, the banner's whole text was drawn about twenty times in every update. This page gives the failure, its cause, the fix and its measured effect.

**Failure.** With a tip banner at the bottom of the Back Yard and rain forced on, text drawing took about 7.5 ms of
every update in a worker profile of the production page (four pets, 200 updates), against 0.3 ms per update in a run
of the same workload with no banner. The banner's text was also blended over itself: the pixels of a draw start from
what the previous draw left.

**Cause.** Frame publication paints a sprite that did not change once for every changed rectangle that meets it,
and passes that rectangle as the clip (`48f780`). Banner Draw (`4b4c50`) ignores the clip and draws its whole text.
In the original that costs little and changes nothing: its text is not anti-aliased, so a second draw stores the
same pixels. The port draws text from converted glyphs with coverage levels
([`browser-font-platform.js`](../../../../../web/petz/browser-font-platform.js)), a per-pixel routine that blends
with the destination. Every raindrop that crossed the banner added one full draw.

**Fix.**

- [`native-banner-drawing.js`](../../../../../web/petz/native-banner-drawing.js) passes the paint's clip to the text
  draw when the clip does not hold the banner's whole bounds. The text is laid out and centered as before and stored
  only inside the clip, through `setTextClip` of the font platform. Inside a changed rectangle, which publication
  has just restored from the background, the pixels are those of one whole draw. Outside it nothing is stored, so the
  text drawn earlier stays as it is. A whole paint (the banner appeared, changed or moved) draws as before. The
  bitmap banner is not affected.
- DrawTextA's loop over a bitmap visits only the pixels inside its rectangle and computes each row's offset once.
  This is exact: one draw of the banner sentence stores the same pixels in about half the time (0.35 ms against
  0.19 ms in Node for a 54-character line of 14 by 28 glyphs).

**Measured effect.** The same workload with a banner on screen: text drawing fell from about 7.5 ms per update to
under 0.1 ms. The runs are single sessions whose simulations differ, so the whole-update figures of the two are not
compared.

**Verified by** `tests/petz/native-banner-text-clip.test.mjs`: the clip the banner passes (moved by the surface
origin, cleared after the draw and after a failed draw), whole paints and platforms without the service drawing
unclipped, and for top-down and bottom-up bitmaps in both background modes that a clipped draw stores the whole
draw's pixels inside the clip and nothing outside. `tests/petz/browser-font-platform-fast.test.mjs` compares the
faster loop with the per-pixel reference. A browser run with rain and a banner showed the complete text. The
main-thread runtime and banners over a moving pet were not looked at separately.
