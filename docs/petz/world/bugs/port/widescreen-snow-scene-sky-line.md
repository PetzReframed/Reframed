# A darker line in the sky marked the old right edge of the widescreen Snow Scene

The widescreen restored Snow Scene showed a short darker line in the open sky at the
right edge of the original room rectangle, in daylight and at night. This page gives the
cause, the fix and its checks.

The last column of the original 1024 by 768 picture holds a line from row 21 to row 50,
where the sky beside it has one flat colour. The sky is RGB 22, 26, 215. The line is 51,
67, 206 in row 21 and 22, 28, 169 in the 29 rows below it. At the edge of the Classic
view this goes unnoticed. In the wider room the line stands in open sky, 30 pixels long,
so it marked the old right edge whatever artwork surrounded it. The relit night picture
carried the line too. Its brightness there was 69 in row 21 and 34 to 36 below it,
against 42 to 43 in the sky, and the column beside the line was 2 to 3 darker than the
sky.

The [daytime widescreen artwork](../../../../../resources/shared/widescreen/wide-p4-snowscene.jxl)
and [night picture](../../../../../resources/shared/widescreen/wide-p4-snowscenen.jxl)
are complete backdrops. The [room compositor](../../../../../web/petz/native-wide-room.js)
uses their sky throughout the original room rectangle and its extensions, without
restoring the old line or applying a last-column mask. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) keeps every prepared pixel.
Classic retains the original picture.

The [compositor regression](../../../../../tests/petz/browser-wide-room.test.mjs)
checks both ends of the former line along with the center, wings and bottom of the
complete backdrops. It also checks the unchanged source bitmap, missing-art fallback
and the Petz 5 Snow Scene's separate native-center rule. The broader
[Snow artwork repair](widescreen-snow-artwork.md) covers the side and bottom seams,
repeated terrain and verification status.
