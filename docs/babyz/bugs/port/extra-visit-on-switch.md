# Changing playmates counted extra visits

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

Pressing **Apply** in Play Together used to add a visit to each baby already playing. Bringing a baby home from Grandma's House also added visits to the babies at home. This could end the [early visits](../../storage.md#grandmas-house) when a returning baby can ask to be held or allow [spot setup](../../illness.md#on-the-pages) during a baby's first visit.

The original `PetModule::CheckForAdoptedBabyz` counts the babies present, including those in the Nursery crib, and creates the remaining babies (`0x60e6ad`, `0x60f476`). `LoadBabyBiorhythms` increments the visit count at `0x58cbf3–0x58cc0f`.

[House storage](../../../../web/babyz/storage-page.mjs) includes the previous count and save time in the tab's one-use [care handoff](extra-care-step-on-switch.md). A baby with the same identity, count, save time and launch day keeps that count through the change. A long absence starts another visit. The handoff leaves the normal dirty-diaper and illness rules on load in place.

[Generated house tests](../../../../tests/babyz/babyz-storage.test.mjs) follow a stock baby and imports with native and browser visit counts through a change of lead, a trip to Grandma's House and a download. They also cover a fresh load, a newer save and blocked session storage.
