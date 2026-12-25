# A baby forgot what it wanted when another baby joined

A baby could ask for a bottle, then lose the request from **Help** as soon as a playmate joined. The baby also lost the history of recent requests and could ask again too soon.

The original `CheckForAdoptedBabyz` counts the babies already present before bringing out the others (`0x60e6ad`, `0x60f476`). `SetWhatICurrentlyWant` records the concept, strength and shell frame and marks drama variable 4 (`0x52fbd0–0x52fc0f`). The baby can start forgetting a request after 140 shell updates (`0x55aaa3–0x55ab5e`). The chance of [choosing another](../../autonomous-play.md#what-the-baby-wants) depends on the number of requests in the last 600 seconds (`0x453a35–0x453a67`, `0x55ad3a–0x55ada0`).

[Play Together](../../../../web/babyz/storage-page.mjs) rebuilds the house when the group changes. [Entry playback](../../../../web/babyz/entry-playback.mjs) now passes each continuing baby's request and recent choices to the new page. It carries the elapsed time so a change of group cannot restart either wait. An answered request stays cleared. A new visit starts with fresh choices.

The [house tests](../../../../tests/babyz/babyz-storage.test.mjs) cover separate requests, changes of lead baby, the Help card and reopening the house. The [playback tests](../../../../tests/babyz/idle-goal.test.mjs) check the 140-update and 8,400-update boundaries.
