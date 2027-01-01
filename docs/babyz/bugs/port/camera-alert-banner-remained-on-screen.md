# Camera and storage alert notices stayed on screen

Pressing the camera control with no baby out in the active room writes the no-subject message from [`camera-plan.mjs`](../../../../web/babyz/camera-plan.mjs) and [`camera.mjs`](../../../../web/babyz/camera.mjs) into `#babyz-storage-status`. [`classic-ui.mjs`](../../../../web/babyz/classic-ui.mjs) classified `"no Babyz"` as an alert and passed `duration: 0` to [`browser-game-page.js`](../../../../web/shared/browser-game-page.js). Because `#house-status-toast` ignores pointer events and has no close button, and routine `"is kept in this browser"` updates returned early without hiding an active storage notice, the banner stayed over the room for the rest of the visit.

`bindHouseNotices` in [`classic-ui.mjs`](../../../../web/babyz/classic-ui.mjs) now expires house alert notices after eight seconds, clears an active notice when its status output returns to empty or routine household text, and dismisses visible notices on room travel or `Escape`.

[`classic-ui.test.mjs`](../../../../tests/babyz/classic-ui.test.mjs) checks the eight-second alert timer alongside immediate dismissal on routine household updates, room travel and `Escape`.
