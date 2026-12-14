# Room sounds could stop the game with a custom sound folder active

[File Manager](../../local-files.md#pet-sound-folders) | [Interface bugs](../../README.md#bugs)

A sound from a room object could stop the game while a pet sound folder was
active. Room objects and pets share the playback code. The custom sound lookup
read a flag at offset +0x3e14 before checking the object type. Shorter objects
have no storage there.

The [sound lookup](../../../../web/petz/browser-pet-sounds.js) now checks
the [pet type](../../../../web/petz/browser-hex-pets.js) first. Other objects
keep the ordinary sound path. The [regression test](../../../../tests/petz/browser-pet-sounds.test.mjs)
loads a named list and checks sprite, room object and door storage alongside
the pet that uses the list.
