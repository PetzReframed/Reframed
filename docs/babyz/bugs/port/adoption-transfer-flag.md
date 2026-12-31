# A house transfer marked its baby as unadopted

An experimental `.baby` transfer could send a named house baby through adoption again in the original game. The [header writer](../../../../web/babyz/save-copy.mjs) left the adopted flag at zero, even when both checksums were valid.

## How the original decides

`PetModule::CheckForAdoptedBabyz` uses the byte at `LoadInfo+0x530` to skip babies already adopted (`0x60f0ee`). When the player completes adoption, it sets the byte to 1 and copies the chosen name (`0x60f2e6`). For a new adoption it passes 1 to `CreateBaby` for the first baby and again for a twin (`0x60fc86`, `0x60fcc9`). The routine stores that argument at the same offset (`0x610088`).

`LoadInfo::StreamOut` and `StreamIn` write and read this byte between the adoption code and child script (`0x5ebce2`, `0x5ebdaf`). The [file offset](../../save-layout.md#header-and-fixed-positions) is `0x430`. The house sets it to 1 before calculating the header sum for a new transfer. A native import keeps the flag it arrived with.

## Checks

The [header tests](../../../../tests/babyz/adoption-header.test.mjs) change just the flag to check that the checksum covers it. The [house tests](../../../../tests/babyz/babyz-storage.test.mjs) export each twin separately and compare a native file awaiting adoption with its backup byte for byte. The [transfer checks](../../../../tests/babyz/test_adoption_transfer.py) read a generated file independently. The [instruction checks](../../../../tests/babyz/test_installed_save_layout.py) inspect the original executable without running the Windows adoption dialog.
