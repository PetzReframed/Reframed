# The palette used the browser's CSS system colors

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

The page read the browser's CSS system colors for the palette's system entries; Chromium maps the deprecated keywords to modern values, so ten entries were wrong and index 9 drew white pixels on sprites such as the balloons. This page gives the failure, its cause and the balloon check's counts before and after the fix.

The page used to read the browser's CSS system colors. Chromium maps the
deprecated keywords to modern values: `Background`, `Scrollbar`,
`ActiveCaption`, `InactiveCaption`, `Menu` and `AppWorkspace` become white;
`WindowFrame`, `ActiveBorder` and `InactiveBorder` become black;
`InactiveCaptionText` becomes 128 grey. That made palette entries 8, 9, 229,
230, 231, 233, 237, 238, 239 and 255 wrong. Index 9 drew white on every sprite
above (white pixels on the red star and blue twisted
balloons). `readBrowserSystemColors` is still exported for the older browser
fixtures. Production no longer uses it.

Before the fix the balloon check
(`python -m tests.petz.check_browser_native_balloon_pixels`) found that the Red Balloon's RestingA frame showed 6
white pixels and the Blue Balloon's 40, all of them index 9, in both runtimes.
After the fix every shown balloon pixel matches the rule.
