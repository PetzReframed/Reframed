# Camera and house alert notices never disappeared

[`classic-ui.mjs`](../../../../web/babyz/classic-ui.mjs) showed `#house-status-toast` notices matching `ALERT_TEXT` (such as `"There are no Babyz out to photograph. Please bring one out before you start taking pictures."`) with `role="alert"` and `duration: 0`, and [`browser-game-page.js`](../../../../web/shared/browser-game-page.js) skipped auto-hide timers whenever `role === "alert"`. Because `#house-status-toast` has `pointer-events: none` and no close button, and routine `#babyz-storage-status` updates returned early without hiding an existing notice, the banner remained over the room until reload.

[`browser-game-page.js`](../../../../web/shared/browser-game-page.js) now honors an explicit positive `duration` on alert notices while keeping `duration: 0` alerts persistent. [`classic-ui.mjs`](../../../../web/babyz/classic-ui.mjs) gives house alert toasts a 7-second duration and dismisses an active toast immediately when its status source clears or returns to routine storage text, when the player changes rooms or takes a photo, or on `Escape`.

[`classic-ui.test.mjs`](../../../../tests/babyz/classic-ui.test.mjs) checks the 7-second alert timer and immediate dismissal when bringing a baby out, changing rooms or pressing `Escape`.
