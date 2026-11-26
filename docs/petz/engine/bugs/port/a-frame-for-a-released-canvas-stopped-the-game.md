# A frame for a released canvas stopped the game

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

In the [worker runtime](../../worker-runtime.md), the page could stop the game with "Released or unknown page object handle." when the worker dropped a canvas while that canvas's last frame was still waiting in the page's message queue. This page gives the failure, its cause, the fix and the check that covers it.

## Failure

The page's handler of the worker's messages (`web/petz/browser-native-application-host.js`, `publication()`) threw
"Released or unknown page object handle." for a `frame` message. An uncaught page error stops a game that plays with
the crash window; while the game loads it is reported as a recovered error. The Petz Photo formats check
(`tests/petz/check_browser_native_photo_formats.py`, worker runtime) met it while its phone profile started the game,
after two starts in the desktop profile had passed. The main-thread runtime has no page object handles and cannot
meet it.

## Cause

A frame names its page canvas by the handle of the worker's proxy for that canvas. When the proxy is garbage
collected, the worker releases the handle and the page frees the canvas. Frames travel with the worker's posted
messages, which the page takes one at a time in order. Releases travelled through the shared slot of the synchronous
calls (`web/petz/browser-remote-channel.js`), which the page serves as soon as the worker writes it
(`Atomics.waitAsync`), and also while it handles any earlier message. A canvas dropped right after its last frame, as
a window's canvas is when the window closes, could therefore be freed while that frame still waited in the page's
queue; the frame then named an unknown handle. The more messages a busy page thread keeps queued (a phone, a game
that is loading), the wider that window is. Which canvas it was in the failing run was not established.

## Fix

The worker posts its releases on the path of its frames (`{k:'release'}` from `web/petz/browser-worker-bridge.js`,
the `release` delivery of `createBrowserRemoteWorkerObjects`), after its queued writes. A release now reaches the page
after every frame, poses and retire message that named its handle, so the page's rule that a frame needs a live handle
holds. Property writes and `later()` calls keep the shared slot.

## Verification

`tests/petz/browser-worker-frame-retirement.test.mjs` ("a released canvas handle reaches the page after the last
frame that named it") joins the worker bridge, with the actual remote objects, to the page bridge; it collects the
proxy of a canvas the worker dropped after one frame and checks that the frame is shown and that the release follows
it and frees the canvas. With the release sent through the slot, the case fails with the error above. Browser timing
is not modelled: the slot is served at once and the posted messages wait. A browser run of the Petz Photo formats
check with the fix is not recorded here.
