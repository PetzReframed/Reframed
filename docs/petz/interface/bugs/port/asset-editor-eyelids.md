# A saved eyelid color masked a new coat during blinks

[AI Asset Editor](../../asset-editor.md)

A pet can have a saved eyelid color even with no painted balls. The [native appearance loader](../../../../../web/petz/native-ballz-appearance.js) applies that color over both life stages when the saved colors are enabled. The pen used only the definition, so a blink could show the old color in the game.

The [editor](../../../../../desktop/src/editor-pets.js) reads the same override and shows its effect. An explicit lid color edit clears the shared override on the new copy and preserves the visible color of an untargeted stage. Group changes alone leave the override in place.
