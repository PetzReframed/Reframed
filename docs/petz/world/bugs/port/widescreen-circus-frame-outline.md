# A darker first column outlined the old frame in the widescreen restored Gypsy Circus

The widescreen restored Gypsy Circus showed a thin darker line down the tent along the
left edge of the original room rectangle, and a short one on the lit ground under the
town. This page gives the cause, the fix and its checks.

The first column of the original 1024 by 768 picture is darker than the column beside
it. On the tent, from the top of the picture to row 178, its mean brightness is 78
against 85. On the lit ground from row 313 to row 344 it is 62 against 67. In the
opening between them and on the floor below, the two columns differ by about one
level. At the edge of the Classic view this goes unnoticed. In the wider room the
column lies inside the tent and the ground, so it drew the old frame whatever artwork
surrounded it.

The [daytime widescreen artwork](../../../../../resources/shared/widescreen/wide-p4-circus.jxl)
and its night variant supply the complete backdrop. The
[room compositor](../../../../../web/petz/native-wide-room.js) uses that image
throughout the tent and ground, including the original room rectangle. It does not
restore the darker native column or use a first-column repair mask. The
[packer](../../../../../tools/petz/pack_widescreen_art.py) keeps all prepared pixels
without clearing the center. Classic retains the original bitmap, and the separate
Circus travel scene retains its own restoration rules.

The broader [interior artwork repair](widescreen-circus-interior-artwork.md) covers
the tent and ground seams, repeated buildings and actual-file visual and codec
checks for the complete replacement backdrops.

The [compositor regression](../../../../../tests/petz/browser-wide-room.test.mjs)
checks artwork pixels in the center, both wings and added floor in both lighting
states, while leaving the source bitmap unchanged. It also checks native-center
fallback without artwork and the Petz 5 Circus's existing restoration behavior.
The [packer regression](../../../../../tests/petz/test_pack_widescreen_circus.py)
checks that only the restored interior omits its native-center input and that both
prepared states retain every RGB pixel. Its codec calls are substituted, so these
component checks do not establish JPEG XL encoding, visual quality or browser
gameplay acceptance.
