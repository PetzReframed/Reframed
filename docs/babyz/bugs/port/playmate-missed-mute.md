# A playmate missed the microphone turning off

The microphone reports when the sound crosses the loudness threshold. Muting it sends a final quiet level. While a playmate was away in a crib or entering another room, the house filtered out these updates. If the last level the baby heard was loud, the baby could still react to it on return.

The [playmate listener](../../../../web/babyz/house-playmates.mjs) keeps the current microphone level for each baby. Words and one-time room events still reach only babies who are present. The [playmate checks](../../../../tests/babyz/house-playmates.test.mjs) cover both a mute while away and a sound that starts during entry.
