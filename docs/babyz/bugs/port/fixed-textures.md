# A pattern turned despite a saved texture lock

Turn a baby whose saved appearance lists the head under `[No Texture Rotate]`.
The head and its markings should move together, with the same part of the texture
showing through the head each time. Earlier imports moved that pattern too.

`Linez::ReallyLoadLinezFile` initializes 645 rotation switches. A list of ball
numbers clears individual switches. A single −1 clears all of them
(`0x4bc5ce–0x4bc6a5`). `SetBallTextureInfo` keeps the texture but clears the
circle’s angle pointer (`0x48b425`, `0x48b884`). That leaves the sample centered
and stops paint from inheriting a turn (`0x4a119a`, `0x48bb79`). Placement
still uses the full pose, including the head turn.

The house accepts the list on a matching form. A bad number invalidates the
whole list. [Drawing checks](../../../../tests/babyz/test_saved_appearance.py)
compare the live and prepared pixels of a generated baby with a textured
head and tuft. [Restore checks](../../../../tests/babyz/babyz-storage.test.mjs)
also cover an older download that turned every texture. Recovery still requires
an exact picture and leaves the kept portrait intact.
