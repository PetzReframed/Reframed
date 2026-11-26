# A Bunny cat or Pig dog stopped the game where its icon is shown

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

The browser's `LoadBitmapA` served only the executable's menu bitmaps, so asking a Bunny cat's or Pig dog's breed module for its icon, as the Case popup and the profile dialog do, stopped the game. This page gives the failure and its cause; the tests that check the fix are named in [Native Case popup transport](../../menus.md#native-case-popup-transport).

The browser's
`LoadBitmapA` (`browser-shell-bitmap-platform.js`) used to serve only the
executable's menu bitmaps and stopped the game on a breed module.
