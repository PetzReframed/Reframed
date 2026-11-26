# Dogs do not dance to the Music Box

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

In the original, only cats dance to a playing Music Box: a dog's dance frames are in a format the game no longer loads, so its music goal ends at once. This page gives the evidence in the original program, the port's correction and the checks that verify it.

In the original Petz 4 and Petz 5, only cats dance to a playing Music Box. The
community reported this for both games ([Glitched Toyz](../../../../research/references.md)). A
dog takes the music goal, but its downloaded dance frames fail to load and the
goal ends at once. The port fixes it.

- **Cause:**
  - The goal's Execute (`10002b10`) gives a dog the frames byte, so
    `LoadDownloadedScripts` (`47d2f0`) first loads the dog's dance frames
    through `LoadBreedFrames` (`4534e0`). These are the Music Box's
    `_DOG_MBOX_H1` BHD and `_DOG_MBOX_H10` BDT.
  - Both are version 14, the Petz 3 format. The game loads only version 15
    (`_LoadBallzHeader` `451ae5`, `GetRawFramePtr` `452242`). It reports "File
    %s is corrupt. Verison number is 14 and should be 15" and throws error 9.
  - `LoadDownloadedScripts` catches it and unloads the dog's scripts, so `+1ec`
    returns false and the goal ends before `MusicBox_plan`.
  - Petz 4 converted every other Petz 3 frame file to version 15 and updated
    the cat script, but left the dog's script and frames unchanged. They are
    byte-identical in Petz 3, 4 and 5.
  - See [the Music Box in the port](../../toys-in-the-port.md#the-music-box-in-the-port).
- **Fix:** the two resources travel converted to version 15, done once at
  import as a named resource conversion (`bhd14-to-bhd15-v1`,
  [`server/petz/ballz_version_conversion.py`](../../../../../server/petz/ballz_version_conversion.py)).
  It is the conversion the shipped files show:
  - the BHD's version word becomes 15;
  - each nonzero frame offset grows by 32;
  - the BDT's 0x34-byte header becomes the 0x54-byte version-15 header, with
    its size grown by 32 and the version-15 text that every shipped BDT carries;
  - the frame data is unchanged.

  The converted rows replace their sources in the Music Box's Family Room toy
  resource rows (same type, name and source offset). No game code changes,
  and there is no cost per update.
- **Effect:**
  - A dog that takes the goal now loads the 18 downloaded dog actions and its
    dance frames. It walks to the box, runs `MusicBox_plan` and dances in the
    Music Box state.
  - The Enchanted Box and Haunted Box copies of the goal reach the same
    Music Box `+1ec`, so they work for dogs too.
  - Cats are unchanged.
  - Saves are unaffected: the live test's native save and reload pass.
- **Tests:**
  - `tests/petz/test_ballz_version_conversion.py` rebuilds every Petz 3 / Petz 5
    pair that differs only by format, byte for byte: Bone, Clothes, Dirt,
    Grass, Milk, Mouse, Sand, Stick and Tug, 9 BHDs and 25 BDTs. It also
    checks the Music Box dog frames and refuses anything that is not
    version 14.
  - `tests/petz/test_native_music_box.py` pins the original cause (the EXE
    version tests and the version-14 resources) and the converted inventory
    rows.
  - `tests/petz/test_native_family_room_toy_resources.py` and
    `tests/petz/native-family-room-toy-resources.test.mjs` cover the packet.
  - `tests/petz/native-music-box-original.test.mjs` runs the built test male dog
    and male cat. In its runs with the saved test male dog and male cat, before it
    built its pets, the dog chose the goal and loaded 18 actions and its frames;
    `MusicBox_plan` ran and the dog entered the Music Box state 4 updates later. The
    cat was unchanged (goal at 92, state at 406, 14 actions). Save and reload passed
    for both.
  - `tests/petz/check_browser_native_music_box_dog.py` (both runtimes) brings the
    test male dog built for the run into the Family Room on the production page, plays a Music Box
    with real input only, and records the dog's frames and pixels while it
    dances.
