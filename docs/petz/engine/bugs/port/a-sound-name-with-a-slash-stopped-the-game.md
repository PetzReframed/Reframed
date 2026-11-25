# A sound name with a slash stopped the game

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

A Dachshund or a Jack Russell could stop the game with "Native texture resources: invalid bounded ANSI resource
name" when it played one of seven sounds of its breed's sound list. This page gives the failure, its cause, the fix
and the checks that verify it.

The failure was seen in the Wild West while a Dachshund was beside the tic-tac-toe mini game, in the worker runtime:
a pet script's sound verb reached XSoundPlay for one of the Dachshund's struggle sounds. Those rows name a path with
forward slashes ([the sound list rows](../original/sound-list-rows-name-sounds-that-cannot-be-found.md)), and the raw
memory loader's resource search asks every module for the name after the last backslash, here the whole path.

The port's resource modules (`web/petz/native-texture-resources.js`) check the name of every resource they hold. Their
lookup ran each name it was asked for through the same check, which throws for a name with a slash or a backslash, a
character outside printable ASCII, no character or more than 123 characters. FindResourceA answers NULL for a name its
module does not hold, and the original then fails the load, reports the missing file and plays nothing.

The lookup now answers not found for a string that no resource here can have (`isNativeResourceName`,
`web/petz/native-resource-inspection.js`). The names of the resources the modules hold are checked as before, and a
number for a resource type that takes only names is still refused. A name of that kind is then missing from every
module and from the disk, XSoundPlay reports it and the game goes on, as in the original. The seven rows of the two
breeds no longer reach the lookup in that form: GetSoundName corrects their names, and they play their recordings
([the correction](../original/sound-list-rows-name-sounds-that-cannot-be-found.md)).

Covered by `tests/petz/native-texture-resources.test.mjs` (a slash, a backslash, the Jack Russell row's name, an empty
name, 124 characters and a character outside ASCII are not found; a name the module holds is found) and
`tests/petz/native-memory-loading.test.mjs` (a load of `dh/sounds/dh_struggle01.wav` asks each module for the whole
path, then tries the file, and answers 14, or throws 14 when it is asked to throw). Verification limits: the Wild West
mini game was not played again with a Dachshund in a browser.
