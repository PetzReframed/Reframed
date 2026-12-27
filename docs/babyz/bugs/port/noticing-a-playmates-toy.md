# A baby could overlook a toy in a playmate's hand

A baby could [look around](../../autonomous-play.md#lookaroundattoys) and follow a doll that another baby carried, yet miss a chance to speak about it or learn what it was. The ordinary glance checked loose toys and skipped those held by playmates. Looking around could find a held toy but discarded the event about it while the playmate kept hold.

## What the baby can do

When a playmate carries a doll nearby, a baby that knows its name can say it on a glance or start talking about it. A baby still [discovering the toy](../../autonomous-play.md#investigating-an-unfamiliar-toy) can approach, watch and learn its class. The baby can pick it up if the playmate puts it down on the way.

- Every 42 updates and after landing, `HandleSocialAwareness` asks for all toys (`0x57f9a1–0x57f9fb`). `GetAllToys` appends possessions of characters after the room list (`0x5d721d–0x5d73c5`). The strong container check at `0x57fbdf` lets a character's toy through (`0x5d6660–0x5d6685`). A wanted toy or one the baby cries for can take the place of an earlier match. The separate five-update check looks only at the cursor.
- A glance sends event 19 or, after landing, 21 with the cursor second (`0x57fef9–0x57ff15`). Look Around and a completed investigation send event 21 with the empty sprite second (`0x53d714`, `0x56eda6`).
- At the watch step of plan 18, a draw below 25 can skip watching a small loose toy. `GetSpriteHoldingThis` checks the cursor and compares each character's control sprite with the exact toy (`0x649bf0–0x649d82`). Finding a holder keeps the watch (`0x56ea98–0x56eac4`).

[Entry playback](../../../../web/babyz/entry-playback.mjs) checks that the playmate and the same toy are still in the room. A completed lesson or a successful request already queues an approach. The page keeps its follow-up event from starting a second attempt on a toy still held by another baby.

[Generated room tests](../../../../tests/babyz/idle-goal.test.mjs) cover speaking, a first watch, a departing playmate, a wanted doll beside a loose ball, a release during the approach and a single approach to a playmate's Milk Bottle. [Installed checks](../../../../tests/babyz/test_installed_event_search.py) compare the search, holder and watch instructions. The exact sequence in a running original room has not been compared.
