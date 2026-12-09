# Visible joins in the wide Nursery

The previous widescreen Nursery mixed the original 1024 by 768 background with
extensions whose wallpaper grain and floor plank scale did not match. The floor
lines stepped at the side boundaries, the lower floor changed scale, and a white
speck remained beside the lamp shade.

The day and night backgrounds now use complete paintings across the wider view.
The [room compositor](../../../../../web/petz/native-wide-room.js) keeps those
paintings intact instead of restoring the original center over them. The crib,
changing table, window, lamp and rug retain their layout. Classic mode retains
the original bitmap, and the original window and mobile sprites remain in use.

The [compositor regression](../../../../../tests/petz/native-wide-nursery-art.test.mjs)
checks both lighting keys across the former side and bottom boundaries and checks
that missing artwork preserves the native center. Fresh lossless JPEG XL decodes
were inspected as full native-rendered composites and boundary crops, with both
window states and all 60 mobile frames in each lighting state. A narrower viewport
crop was also inspected. These checks do not establish browser gameplay or pet
interaction coverage on the added floor.
