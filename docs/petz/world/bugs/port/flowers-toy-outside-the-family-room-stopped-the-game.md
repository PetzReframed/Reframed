# A Flowers toy outside the Family Room stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A full-grown Flowers toy left outside the Family Room stopped the game, because the port answered the room query it makes only for a few rooms and asked an absent service for the butterfly's cast. This page gives the failure, its cause and the fix.

- **A Flowers toy outside the Family Room.** A full-grown potted flower
  (Flower RunUpdate, Flowers.toy `10002940`) asks the room's +cc before it calls
  a butterfly. `native-sprite-flowers.js` knew the Family Room, the scenes with
  a +cc of their own and the Editor's room, so a Flowers toy left in the
  Kitchen stopped the game about half a minute after it was put down ("Native
  Flowers requires invokeNativeFlowersAreaVirtual"); the Nursery and the
  Adoption Center had no answer either. Each Area gives its constant.
  Out of doors the flower then loads a butterfly (`DLLNew(2, Flowers.toy, 1)`)
  and casts it to a ToySprite. The port asked a host cast service that the
  production page does not have, so a full-grown Flowers toy in the Back Yard
  stopped the game as well ("Native Flowers requires
  castNativeHostToyDownload"); a loaded toy class casts to itself, as the
  rooms' own butterflies are admitted.
