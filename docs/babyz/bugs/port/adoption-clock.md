# Downloading a baby could change the adoption date

When a new adoption was downloaded as a `.baby` file, the writer used
the download time for both the starting dates and the last save. A second
download made the same baby look newly adopted. The dates for empty toy,
food and word preferences also advanced without a choice.

[The original game](../../save-layout.md#new-adoption-transfers) initializes
the starting dates in `InitNewBabySprite` and dates the last save separately.
The [house](../../../../web/babyz/storage-page.mjs) now records the starting
time once per baby, including twins. Renaming, saving, backing up and moving
a baby to another house preserve it. For earlier records the only available
estimate is the saved time before the next update.

A separate problem affected visits with a newly adopted baby. The house
recorded contact with an imported baby but skipped it for a baby adopted
in the house. When play registers, the [storage listener](../../../../web/babyz/storage-page.mjs)
keeps the latest contact for that baby. [The original writer](../../save-layout.md#new-adoption-transfers)
uses it for both play clocks. Restoring one baby's care restores its play
time without changing the other babies.

The [File Manager checks](../../../../tests/babyz/babyz-storage.test.mjs)
compare the dates in the body, preferences and tail after play and transfers.
[The independent reader](../../../../tests/babyz/test_adoption_transfer.py)
checks a generated baby whose starting date, last meal and last save differ.
