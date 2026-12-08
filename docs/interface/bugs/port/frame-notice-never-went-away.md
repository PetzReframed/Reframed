# The notice that a picture is in a frame never went away

[Documentation](../../../README.md) | [Shared interface](../../README.md) | [Bugs](../../README.md#bugs)

After **Put in a frame...** gave a picture to a frame, the notice that names the frame ("The picture is in the Yellow Picture Frame.") stayed over the game, even through scene changes, until another notice replaced it. This page gives the failure, its cause and the fix. The window is described in [File > Picture Gallery](../../picture-gallery.md).

The page showed the Picture Gallery's notices on its status line without a duration, and a status notice without
one stays until another notice takes its place. The notice now goes away after 9 seconds, as the notices of the other
windows do (the Picture Gallery's `notify` in
[native-application-page.js](../../../../web/petz/native-application-page.js)).
[browser-game-status.test.mjs](../../../../tests/petz/browser-game-status.test.mjs) shows the notice through the page's
own callback and checks that its timer hides it.
