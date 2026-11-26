# Social goals ignored the partner relationship requirement

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

Pets of almost every pairing flirted with each other in the port, because it read the minimum relationship type of a social goal's partner range from the wrong word and so skipped every relationship requirement. This page gives the failure, its cause in the original's assembly, the fix and the checks that verify it.

## Failure

Pets of almost every combination flirted: a cat with a pig, juvenile puppies with each other. The same pets,
exported and played in the original game, behaved normally.

## Cause

Pet `+814`, `PetSprite::MatchRelationships` (`551d70`), reads the minimum relationship type from word 2 of the
RelationshipRange: `mov ebx,[esp+0x34]` after `sub esp,0x20; push ebx` is argument word 3, which is range word 2,
because MCIFilter (`551850`) copies the nine words in order from `[ebp+0x30]`, range word 0. The range is two
16-byte relationship records (field 0, valid, type, level) and an adult rule: words 2 and 3 are the minimum type and
level, words 6 and 7 the maximum type and level, word 8 the adult rule. The original's goal filters write only the
type and level words; words 0, 1, 4 and 5 are never written and never read.

The port (`check` in `web/petz/native-pet-goal-target-config.js`) read the minimum type from word 0, which the goal
filters never write and which is 0 in the port's fresh automatic frame. The branch for a minimum type of 1 or more
therefore never ran: no IFeelOKAbout (`+7f0`, `5203d0`) or IFeelFinickyAbout (`+7f4`, `5204d0`) test, no test of
the reciprocal type and no level test. With the flag set (the searches of event 19) only "the actor's type toward
the target lies in 0 to the maximum type" remained. The maximum type (word 6), the levels (words 3 and 7) and the
flag were read correctly, and so was `PetSprite +818` (`551e60`, the adult rule), which reads word 8 and the flag
(`native-pet-goal-pairing.js`). The tests of that time pinned the routine's bytes and its slot but not which word
each operand reads, and the Node test was written for word 0.

What the misreading opened, by the range's word 2 in the original:

- **Word 2 = 2** (type 2 both ways, the courtship relationship, with the levels in range and feelings OK):
  chaseFlirt 13, runawayFlirt 80, circleTogether and sniffPet (`549010`, levels 1 to 2); BattEyes 4 and lookAtLover
  52 (`537040`, 1 to 3); lickNoses and loveEyes (`542120`, 2 to 3); Mate (`543020`, level 4, in love);
  givingGiftsTogether (`53e480`, 1 to 2); showOff (`54a4a0`, 2 to 2); groomOther (`54b9a0`, 2 to 3); bondWithBuddy
  (`537950`, 0 to 0). In the port these were open to nearly any pair: any mix of species, juveniles, the same sex,
  with no courtship.
- **Word 2 = 1** (type 1 or more both ways, feelings OK): adultAndChildTogether `536640`, idleWithPet `540e10`,
  nipAtPet `544a10`, followSprite `53d080`, tossSpriteWithPet `54f2e0`, tugOnSprite `54fdb0`. The port accepted
  strangers (type 0) and ignored the reciprocal type and the feelings.
- **Word 2 = -1** (no requirement and no relationship lookup): greetPet `53f0a0`. The result was the same, but the
  port made two GetSpriteRelationship (`5751e0`) calls that the original does not make; that call can draw a chance
  and push an event on an unknown object.
- **Word 2 = 0**: catFight `5386b0`, dealWithEnemy `549c00`, wrestlePet `551400`, with the same result in both.
- **Random draws.** The IFeelOKAbout and IFeelFinickyAbout calls draw chances (`+2b8`) in the original, so every
  social search drew fewer random numbers in the port than in the original, and everything after it differed.

A pair's first relationship type is drawn the first time a pet learns the other (Pet `+764`, SetFreshPetAffinity
`575400`; the port's `native-pet-social-pair.js` makes the same draw): a roll from 1 to 16 gives type 1 up to 8,
type 2 up to 13 and type 0 above for two pets of the same species, and type 1 up to 6, type 2 up to 9 and type 0
above for two pets of different species. So the word-2 = 1 goals can run between two pets soon after they meet, when
both draws gave type 1 or 2.

Age was not the cause: the flirt filter's age flags were right (a newborn, 0 to 5, and an infant, 6 to 11, are
refused in both games). Juveniles from 12 to 29 are not refused by age in the original either; they flirt there only
with the courtship relationship both ways, which is rare. Kittens and puppies leave the Nursery at 12, so the young
pets of the failure were juveniles.

## Fix

`web/petz/native-pet-goal-target-config.js` reads the minimum relationship type from range word 2 (`551d74`,
`mov ebx,[esp+0x34]`), as the original does. Its header comment states the RelationshipRange layout. The partner
checks now run as in the original, with their random draws.

## Checks

- `tests/petz/native-pet-goal-target-config.test.mjs`, rewritten to the original's words, with two new tests: words
  0, 1, 4 and 5 are never read; the flirt range of `549010` refuses strangers, type-1 friends, a one-sided pair, a
  pair past the flirt levels and a partner the pet does not feel OK about, and passes a courting pair. With the old
  reading 6 of its 7 tests fail.
- `tests/petz/test_native_pet_goal_target_config.py`, `test_operands_name_the_range_words`: the operand bytes of
  `551d70` (words 2, 3, 6 and 7 and the flag) and MCIFilter's in-order copy from `[ebp+0x30]`. It needs
  `PETZ_GAME_DIR`.
- The 95 test files of social goals, flirting, mating and goal filters pass: 732 of 734 tests, 2 skipped.
- A seeded session of two cats, two adult males of different breeds, over 660 updates
  (`tests/petz/native-update-session-fingerprint.test.mjs`): with the old reading the second cat had chaseFlirt
  (Goal 13) on its stack in 39 updates; with the fix neither cat flirts. The rest of the session differs too, because
  the partner checks draw their random numbers as in the original.

The natural mating observations have since run with the fix and built pairs. Mate came only after a courtship, as the
range asks: the cat pair began its first Mate episode at update 12,530, and the dog pair, with an idle cursor, had none in
12,000 updates ([courtship](../../../testing/breeding-and-family.md#built-pairs-and-the-courtship-mate-needs)). Their
earlier conceptions were recorded before the fix, with the range open. The browser natural dog conception check also
passed with the fix: its pair conceived 12,184 updates into the observation, after the courtship. Not run with the
fix: the other browser checks of two pets together. The two-pet
observations recorded before the fix ([natural two-pet observation](../../../testing/pets-together.md#natural-two-pet-observation),
[natural two-pet sessions](../../peers.md#natural-two-pet-sessions)) include flirting that this bug produced.

Not read: the word 2 that stealToy (`54dcb0`), defendToy (`53b870`), giftSolo (`53daa0`), spraySprite (`54cc20`) and
chaseSprite (`539f10`) pass; each calls `+814` with a frame of its own, and stealToy and defendToy pass the same
nine-word block to `+818` and then to `+814`.
