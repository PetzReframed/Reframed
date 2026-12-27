# A loose record could not teach the baby to say music

Take a [record](../../songs.md#the-prepared-family-room) to another room in the Toy Chest. Take it out and [teach the baby](../../voice-recognition.md#teaching-with-a-toy) **music**, **record** or **record player**. The baby used to miss the disc because the search could find only the Record Player.

An offered disc with the right word wins. Otherwise the baby looks for the nearest match in the room. The lesson follows that copy. Putting it away or mounting it on the player ends the lesson, even if another copy is close. After a completed lesson the baby looks again and can play with another disc.

## How the game finds the disc

- `Record.toy` at RVA `0x1273` and `Record Player.toy` at RVA `0x15bf` both write concept 104 to `+0x3e08`. The record has type 48 and size 100 (`0x63bef8`, `0x63bf2e`).
- The [offer](../../toys.md#the-offer-test) takes precedence at `0x59a46a`. The lesson, the search after it and a request call `GenericFindDesktopConceptMatch` at `0x59a4bc`, `0x54f108` and `0x57a67f`. Its call to `GetAllToys` skips the optional size limit (`0x594bb4`, `0x5d7181`). It checks the word at `0x594c56` and keeps the first match for equal distances at `0x594e23`.
- Size 100 selects the swat. The baby can give the disc velocity before calling `SetUsed` (`0x55fb93–0x55fc80`). The disc's method returns immediately (`0x63bcfa`). The [player's method](record-player-play.md) can release a held player.

[Entry playback](../../../../web/babyz/entry-playback.mjs) looks for visible discs in their own drawing layers. It skips copies in the cabinet, chest, shelf, crib, high chair or turntable. [The record controller](../../../../web/babyz/records.mjs) gives each copy its own identity and applies the swat to a floor disc through the same motion used on release.

[Generated babies](../../../../tests/babyz/idle-goal.test.mjs) cover a missing pronunciation, a request and both searches. [Record tests](../../../../tests/babyz/records.test.mjs) follow two copies through a swat. [Installed checks](../../../../tests/babyz/test_installed_event_search.py) compare the original instructions. The order of equally distant matches in a running original room has not been compared.
