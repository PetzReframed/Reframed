# Arabia's host almost never brings a gem or a Scarab

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Arabia host's gift is gated by two 1-in-100 draws, so a gem or a Scarab is practically never seen. This page gives the evidence in the original program, the port's correction and the checks that verify it.

Players report that ScarabA and ScarabB, two toys made for Arabia, never
appear. Arabia's entry table does not hold them and the Case does not offer
them as stock; the only source found in the code is the gift the Arabia host
may carry, and the original gates that gift so narrowly that it is practically
never seen.

- **Cause:** `MakeHostCharacter` of `Arabia.env` (`10001cf0`) makes two draws
  once its host is in, each `(rand() >> 2) % 100` compared with **1**
  (`10001dca` and `10001de0`): the first decides whether the host gets the
  goal toward the player (goal `0x2a`), the second, inside it, whether it
  holds a gift, and a third draw picks one of six (Ruby, Diamond, Emerald,
  Sapphire, ScarabA, ScarabB). One host creation in 10,000 therefore brings a
  gift, one in 30,000 a Scarab and one in 60,000 a given Scarab. Petz 4's
  `Arabia.env` has the same two gates (`10001c0a`, `10001c20`). The other host
  rooms run the same steps, instruction for instruction, with far wider
  gates:

  | Room | Goal gate | Gift gate | Gifts per 10,000 host creations |
  | --- | --- | --- | --- |
  | Arabia (Petz 4 and Petz 5) | 1 | 1 | 1 |
  | South Seas (Petz 4 and Petz 5) | 50 | 10 | 500 |
  | Circus (Petz 4 Gypsy Circus and Petz 5) | 30 | 20 | 600 |
  | Wild West (Petz 4) | 50 | 20 | 1,000 |

  Arabia's gates are 500 to 1,000 times narrower than every other room's. The
  Scarabs themselves are complete in both versions: named downloads, exported
  factories, artwork with resting, held and dropped groups, distinct IDs
  10165 and 10166 (see
  [the earlier source finding](#arabias-rare-scarab-gifts)).
- **Correction (raise the chance:
  rare walk, always a gift):**
  [`native-arabia-lifecycle.js`](../../../../../web/petz/native-arabia-lifecycle.js)
  compares the two draws with **5** and **100**. The first gate keeps the
  walk to the player rare: the host gets its goal toward the player in 5
  visits of 100 (the original: 1). The second always passes, so every host
  that walks up carries a gift, since a gift is given only through that
  goal. A gift comes with 5 host creations in 100, a Scarab with one in 60, a
  given Scarab with one in 120: the rate the South Seas' gates (50 and 10)
  give. That rate was taken because the South Seas host runs the same
  routine, its gift table holds the same four gems, and its rate is the
  lowest of the other three rooms. The South Seas' gates themselves would
  send half of Arabia's hosts to the player, nine in ten of them
  empty-handed. The Ruby, Diamond, Emerald and Sapphire of Arabia become as
  frequent as the Scarabs, since one gate serves all six; the six-way draw is
  unchanged.
- **Unchanged:** the three draws are made in the original's order, the gift
  draw too although it always passes, so a sequence of random numbers is
  consumed exactly as before whenever the verdicts are the same; the 80% gate
  on a repeated visit, host creation
  (`CreateHostCharacter`, Hosts Options, the pet limit, a running mini-game),
  the gift's loading, holding and goal, and the toys themselves. No file
  format changes; a gem or Scarab is saved with its room like any toy.
- **Verification:** `tests/petz/test_native_arabia_scarab_reachability.py` pins the
  two compares in both versions of `Arabia.env` and, for the same instruction
  sequence, the goal and gift values of the South Seas, the Circus and the
  Petz 4 Wild West, then checks the port's statements: 5 and 100 in Arabia,
  whose product is the South Seas' 500 gifts per 10,000 host creations, and
  the South Seas' own 50 and 10.
  `tests/petz/native-arabia-host-gift-chance.test.mjs` runs the port's
  `MakeHostCharacter` (cut from the module, as the goal-ownership tests cut
  it) over every pair of gate draws: 500 of 10,000 get the goal, each with a
  gift, one draw is made when the goal fails and three when it passes, and
  every one of the six gifts is reached; over the same pairs the South Seas
  gives as many gifts and 5,000 goals. The harness and oracle of the Arabia
  gift checks (`tests/petz/native_arabia_host_gift_source.py`,
  `tests/petz/native_arabia_host_gift_oracle.py`) follow the new statements, and
  the controlled ScarabA check passes with them on both runtimes (see
  [testing](../../../testing/rooms-beach-south-seas-and-arabia.md#arabia-host-gift-attachment-and-retained-references)).
  No natural gift was waited for in the browser: the rate is derived from the
  branches, not measured. A Scarab can be had at once with
  [Cheat Options > Rooms > Room items](../../../interface/menus.md#native-page-menus-go-to-and-options).

## Arabia's rare Scarab gifts

ScarabA and ScarabB are conditional host gifts, not members of Arabia's five
ordinary entry toys. Both Petz 4 and Petz 5 use two consecutive
`(rand() >> 2) % 100 < 1` gates, followed by a six-way selection among Ruby,
Diamond, Emerald, Sapphire and the two Scarabs. The gate sequences begin at
`10001c0a` in Petz 4 and `10001dca` in Petz 5; their filename tables are at
`10004154` and `10006158` respectively.

This gives approximately one gift per 10,000 successful host creations, one
specific Scarab per 60,000, or either Scarab per 30,000, treating the draws as
uniform. These are approximate rates derived from the conditional branches,
not measured arrivals or a per-update probability. Host availability, game
options, pet count, the mini-game state and earlier random gates further
restrict opportunities. Neither Scarab has an additional species gate in
the gift selection.

Both versions have the matching named downloads, exported factories, shell
constructor imports and artwork. IDs 10165 and 10166 are distinct and do not
collide with other toys in the inspected installations. Their inherited shell
flag allows Case storage. `tests/petz/test_native_arabia_scarab_reachability.py`
pins both Area files, gate instructions, CRT import, filenames, load metadata,
required art resources and explicit CRT states reaching each of the six results.
The combined Arabia source suite passes 13 checks
(`local/arabia-scarab-source-tests.log`).

This establishes source reachability, not spontaneous browser gift delivery.
The same host-gift steps have far wider gates in the other host rooms (50 and
10 in the South Seas, 30 and 20 in the Circus, 50 and 20 in the Petz 4 Wild
West). The port gates
Arabia's two draws at 5 and 100: as many gifts as the South Seas' gates give,
and every host that walks up to the player carries one.
The numbers above describe the original.
