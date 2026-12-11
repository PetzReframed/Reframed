# The photo limit warning names one photo too many

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Auto Save keeps at most 256 photos in the `BabyPix` folder by default, and the warning that it can keep no more says that no more than 257 can be saved. This page gives the defect, its evidence and what the port does.

**Defect.** `BabyPhotos::GetUniquePhotoName` takes the first of `babyz0.bmp`, `babyz1.bmp` and on that no file has, and accepts its number only below the limit, the dialog globals' field `0x2c` (VA `0x503d8f–0x503d9e`). The limit is 256 unless `Max Auto Save Photos` in the game's data file says otherwise (`CDlgGlobals::CDlgGlobals`, VA `0x4cd739`), so Auto Save fills `babyz0.bmp` to `babyz255.bmp`. When no number is left, `BabyPhotos::DoPhotoDialog` shows warning 0x21, "You cannot Auto Save more than %s Babyz photos. Please delete some to make more room.", and passes the limit plus 1 as the number (VA `0x505ec5–0x505ece`). The warning therefore names 257, one more than the folder can hold, and with any other limit it names that limit plus 1. [Photos and the Baby Book](../../photos-and-baby-book.md#the-photo-dialog) describes Auto Save.

**Port.** The house page's camera corrects the number. Its Auto Save warning keeps the original's sentence but names the limit itself, 256, because the sentence tells the player how many photos can be kept, and the Picture Gallery keeps `babyz0.jxl` to `babyz255.jxl` (`autoSaveFull` in [`camera-plan.mjs`](../../../../web/babyz/camera-plan.mjs), [the camera](../../photos-and-baby-book.md#the-camera-on-the-house-page)).

**Check.** With `BABYZ_GAME_DIR` set, the [media comparison](../../../../tests/babyz/test_installed_media.py) pins the name test, the default limit and the warning's number. Run it with `python -m unittest tests.babyz.test_installed_media`. The behaviour was not reproduced in the running original game. [`babyz-camera.test.mjs`](../../../../tests/babyz/babyz-camera.test.mjs) checks the page's warning at the limit. Run it with `node --test tests/babyz/babyz-camera.test.mjs`.
