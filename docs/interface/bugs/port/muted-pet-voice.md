# A pet could stay silent after choosing a voice

[File Manager](../../local-files.md) | [Interface bugs](../../README.md#bugs)

When a pet's definition pointed to a missing sound list,
[sound startup](../../../../web/petz/native-sound-startup.js) released the
mixer. Playback returned before checking the selected voice.

[Playback](../../../../web/petz/native-sound-playback.js) can now use an
assigned action number directly when the original list is unavailable.
It opens a mixer on the first matching request and checks the current choice
on each request. The [mixer test](../../../../tests/petz/browser-pet-sounds.test.mjs)
checks the sample for a pet, clears the selection and assigns a breed voice.
