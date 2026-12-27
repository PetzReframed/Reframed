# The stock baby missed landings at a book or instrument

The house uses an invisible point to place a baby at a book, instrument,
block tower or bowl. The stock form omitted this point from the drawing.
The converter also removed it from the list of positions. Without a
position, dropping a baby there took the ordinary floor path. Adoption
forms that put the point in group 0 already had it.

Universal ball 24 maps to ball 122. The stock form places it at offset
`(0, 30, -60)` from ball 4 in group 1. `InitBabySprite` sets controller
`0x34` to 100 at `0x5837d0`. `UpdateFudgers` subtracts `0x33` from the
controller number at `0x4e6f35` and calls `MorphAddedBallz` at `0x4e7023`.
`GetCartesianCoordinates` rotates an active point with its parent even
when the point has no visible pixels.

[Pose preparation](../../../../tools/babyz/pose_preview.py) and the
[live model](../../../../tools/babyz/baby_model.py) now keep this point
for both groups. [The generated model test](../../../../tests/babyz/test_live_models.py)
compares its position and drawing on both paths. The
[installed music check](../../../../tests/babyz/test_installed_play_music.py)
verifies the mapping and the controller against the executable.
