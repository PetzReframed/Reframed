# A tap on a Rag or Towel brought from another room made no sound

Pack a Rag or Towel in the Clothes Closet, take it out in the Kitchen and put it on a high chair tray. The baby could tap the toy without a sound. Reloading the Kitchen restored the sound.

The [toy](../../../../web/babyz/intercom.mjs) listened for tray taps only if its starting room had a chair. The listener now follows every toy that fits on a tray. Moving a toy changes the room that supplies the tray positions.

The [Kitchen test](../../../../tests/babyz/kitchen-spoon.test.mjs) checks one sound on the first tap after travel and the saved place on reload.
