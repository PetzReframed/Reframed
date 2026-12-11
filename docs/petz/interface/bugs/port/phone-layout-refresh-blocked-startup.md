# Phone layout refresh blocked page startup

The Petz page could stop before showing Run because its first phone-layout
refresh updated the file toolbar before the backup state was initialized.
Reading that state raised a JavaScript initialization error.

The initial refresh now runs after the toolbar and its state are ready, before
automatic startup. The shell regression mounts the file-toolbar queries so an
early refresh cannot hide behind an incomplete DOM fixture.

[Page startup](../../../../../web/petz/native-application-page.js) ·
[Shell regression](../../../../../tests/petz/browser-shell-i18n.test.mjs)
