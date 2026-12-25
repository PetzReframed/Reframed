# Babies missed the hand moving a record

Lift a [record](../../songs.md#the-prepared-family-room) from the cabinet and put it down near a baby. A baby on the floor can [investigate](../../autonomous-play.md#investigating-an-unfamiliar-toy) the record or bat it away. The same works with the silent player. The house used to send only the music events, so handling either toy gave the baby no such cue.

## What the baby learns

The catalogue in `Record.toy` gives every disc class 10063. The player has its own class 10062. Learning a class adds a neutral [association](../../save-layout.md#behavioral-attitudes) for that baby. A different song on another disc is familiar too. The [word for music](loose-record-lessons.md) covers both classes.

## How the hand tells the baby

- The disc and player each call `AlpoSprite::RunClicksGrabbed` at pickup (`0x63bb49`, `0x639feb`) and `RunClicksDropped` on release (`0x63b95a`, `0x63a13d`). The base handlers send event 2 for pickup, 3 for a drop below 30 pixels per update and 5 for a throw. The event carries the toy and the cursor.
- [Entry playback](../../../../web/babyz/entry-playback.mjs) checks unfamiliar toys before the ordinary event search (`0x530dc9–0x530ecf`). Investigation has priority 75. Play has priority 25 for pickup and gentle release, or 98 for a throw by the hand (`0x54a640–0x54a690`).
- [Room preparation](../../../../tools/babyz/record_player.py) gives the discs their class and adjectives. [The record controls](../../../../web/babyz/records.mjs) report a pickup and a release into the room. Cancelling, mounting, putting a toy away or a baby's own swat creates no floor release.

[Generated babies](../../../../tests/babyz/idle-goal.test.mjs) cover discovery and recognition. [Room tests](../../../../tests/babyz/records.test.mjs) follow the two toys across the throw boundary and between rooms. [Installed checks](../../../../tests/babyz/test_installed_event_search.py) compare the classes, disc adjectives and hand handlers. The timing of a specific baby's reaction in a running original room has not been compared.
