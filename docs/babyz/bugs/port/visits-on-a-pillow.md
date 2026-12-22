# A baby sitting on a pillow could miss a playmate’s greeting

An awake baby on a [White or Blue Pillow](../../toys.md#the-white-and-blue-pillow) could miss a visitor, a first introduction through music or a playmate being tickled. [Entry playback](../../../../web/babyz/entry-playback.mjs) left the pillow out of the places where babies could [meet](../../autonomous-play.md#greeting-a-playmate).

## Taking turns

The original gives an awake baby goal 18 at priority 99 after the landing (`0x5ca8a9`). The pillow constructor changes byte `+0x18` and leaves `+0x19` clear (`0x547814–0x547828`, `0x5aa6ff`). That lets `HandleEvents` process the introduction (`0x530712–0x53075a`). A glance or a first note from another baby can add goal 10 at priority 98 and send event 24 to the playmate (`0x530bb8–0x530dc4`). A reply to event 24 or 25 also has priority 98 (`0x531268`, `0x531854`, `0x53198c`).

The visitor can approach while the seated baby waits. The reply can start when the sit ends, including when the pillow moves. An invitation sent on that last update survives the end of the sit. A lift or a change of room cancels it. A baby put down asleep gets goal 32 (`0x5ca763`) and stays out of the visit.

## Tickling a playmate

An unfamiliar playmate gets the ordinary introduction. With a familiar playmate, event 27 can draw a look and a call on a 20 percent chance. Otherwise the gesture takes the higher of 98 and the current priority (`0x531f12–0x531fc5`). At 99 the new gesture goes first, leaving the sit waiting (`0x5ab83f–0x5ab860`, `0x5ab921`). The baby can resume the sit at the pillow's current position without landing again.

[Generated visits](../../../../tests/babyz/idle-goal.test.mjs) cover both colors, a moved pillow, a lift, a departing visitor, notes and tickles. [Event comparisons](../../../../tests/babyz/test_installed_event_search.py) check the instructions for the introductions, priorities and interruptions. The exact timing of the exchange has not been compared with the running original game.
