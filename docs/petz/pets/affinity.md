# Affinity Goals

[Documentation](../../README.md) | [Pets](README.md)

Options > Behavior Options > Affinity Goals is a port addition about how two pets get on. It adds a goal for two buddies
of each kind (dogs play chase, cats groom each other, pigs root side by side, bunnies nap together), and twenty-seven
rules that lift what the original game always enforces about courtship,
the Mate scene, litters and the relationship two pets draw when they first meet. This page describes the original
system the group changes, each goal and rule with the routine it attaches to, and the limits of what was verified.

## The original system

**What two pets are to each other.** Each pet keeps a row for every pet it knows in its AssociationMatrix (PetzInfo
`+5bb7c`: the rows at `+3c`, their count at `+40`). A row is 36 bytes: the other pet's GUID, a base pair (type at
`+16`, level at `+20`), a temporary pair (`+24`, `+28`) and a byte at `+32` that says which pair is in force. Type 0 is
an enemy, 1 neutral and 2 a buddy. The level of a buddy pair is its courtship stage: 0 none, 1 to 3 the flirting
stages, 4 the Mate stage. A pet file keeps the GUID, the four values and the byte
([native-relationship-reading.js](../../../web/petz/native-relationship-reading.js)). The row's padding is not saved,
so a pet file has no free field for a counter.

**The first meeting** (`575400`, [native-pet-social-pair.js](../../../web/petz/native-pet-social-pair.js)) draws the
base pair once, as 1 + rand % 16. Two pets of one species value (0 for cats and bunnies, 1 for dogs and pigs) are
neutral in 8 of 16 cases, buddies in 5 and enemies in 3. Two pets of different values are neutral in 6, buddies in 3
and enemies in 7. Nothing in the original writes the base pair again.

**Courtship and its decay** are Pet+59c `52a630`
([native-pet-peer-relationship-update.js](../../../web/petz/native-pet-peer-relationship-update.js),
[Periodic peer relationships](peers.md#periodic-peer-relationships)).

- A step (mode 1) needs one species value, a female and a male (a sex byte that is not 0 is a female, a
  [port deviation](bugs/original/sex-byte-other-than-0-or-1-pairs-with-both-sexes.md)), both pets adult (30 or older),
  not recently mated and able to breed. Pet+594 must also be false: neither pet pregnant (PetzInfo `+5bb90`) and
  neither keeping a dependent child (`+4900` not -1). The step writes the temporary pair {2, stage + 1}, or {2, 0}
  when the pair in force is not a buddy pair. It never writes the base pair.
- The decay (mode 0) runs at most once in twenty minutes the two spend together. Stage 3 becomes 2, 2 becomes 1 and 1
  becomes 0, and stage 0 or 4 is cleared. While Pet+594 holds, the result is stage 1.

**Which social goal a pair may choose.** Each social goal's Filter gives Pet+810 `551850`
([native-pet-goal-social-filter.js](../../../web/petz/native-pet-goal-social-filter.js)) a range: a lowest and a
highest type and level, read from the pair in force each way, and an adult rule. Rule 0 refuses a pair of one pet 50
or older and one 30 or younger (Pet+920, [native-pet-goal-pairing.js](../../../web/petz/native-pet-goal-pairing.js)),
rule 1 lets such a pair through without the range, and rule 2 requires it. Pet+810 also needs the partner free
(Pet+7e0) and the pet ready (Pet+7e8). On the nearby-pet search (event 19) it then draws its chance and gives
priority 98. The descriptor's `+19` byte says whether a pet with a dependent child may choose the goal.

| Goals | Type, stages | Adult rule | A mother may choose |
| --- | --- | --- | --- |
| battEyes, lookAtLover | 2, 1 to 3 | 0 | yes |
| lickNoses, loveEyes | 2, 2 to 3 | 0 | yes |
| chaseFlirt, circleTogether, runawayFlirt | 2, 1 to 2 | 0 | no |
| sniffPet | 2, 1 to 2 | 0 | yes |
| showoff | 2, 2 | 0 | no |
| groomOther | 2, 2 to 3 | 1 | yes |
| sleepTogether | 2, 2 to 3 | 1 | no |
| givingGiftsTogether | 2, 1 to 2 | 1 | no |
| mate | 2, 4 (its weight times 20) | 0 | no |
| bondWithBuddy | 2, 0 | 1 | yes |
| idleWithPet | 1 | 1 | yes |
| adultAndChildTogether, comfortPet | 1 | 2 | |
| nipAtPet (dogs and pigs) | 1 to 2 | 0 | |
| wrestlePet | 0 to 1 | 0 | |
| dealWithEnemy, scarePet, catFight | 0 | 0 | |
| greetPet | any type, the partner's events 24 to 37 only | | |

**Mate.** GoalMate's Filter `543020` asks for a buddy pair at stage 4. It refuses a pregnant pet, a pet with a
dependent child and a visiting host. Plan 52 `55f9f0` ([native-plan-mate.js](../../../web/petz/native-plan-mate.js))
plays the scene. At phase 0 it stops when the pet that started it is neither a cat nor a dog and the pair is not one
pig or bunny breed: a dog may start the scene with a pig, and a cat with a bunny, but not the other way round. In the
scene's State 72 the pet that started it calls PetSprite::Mate `57f1b0`
([native-pet-mating.js](../../../web/petz/native-pet-mating.js)). Mate refuses two pets of one sex, a pet that cannot
breed and a pig or bunny with any other breed, and the female carries the litter. The Hart names the female first
([native-pet-state-mate.js](../../../web/petz/native-pet-state-mate.js)). The lifecycle `4d1270`
([native-pet-lifecycle.js](../../../web/petz/native-pet-lifecycle.js)) returns at once for a male: in the original
no male is ever pregnant.

## The group in Behavior Options

The group is a fieldset, **Affinity Goals**, on every tab of
[Behavior Options](../interface/options-windows.md#behavior-options): right after Goals, in a scrolling list of its
own. The tab's goal comes first: Play Chase With Buddy on Dogz, Groom Buddy on Catz, Root Together on Pigz and Nap
With Buddy on Bunnyz. Then come the rules under four headings: Same-sex pairs, Different kinds, Parents, and
Relationships over time. Each tab has 19 rule lines. Different kinds lists the tab's three pairs of two kinds, each as
its courtship, mating and litter lines where it has them:

| Tab | Different kinds |
| --- | --- |
| Dogz | Dogz with Catz courtship, Dogz with Catz mating, Dogz with Catz litter, Dogz with Pigz mating, Dogz with Pigz litter, Dogz with Bunnyz courtship, Dogz with Bunnyz mating, Dogz with Bunnyz litter |
| Catz | Dogz with Catz courtship, Dogz with Catz mating, Dogz with Catz litter, Catz with Pigz courtship, Catz with Pigz mating, Catz with Pigz litter, Catz with Bunnyz mating, Catz with Bunnyz litter |
| Pigz | Dogz with Pigz mating, Dogz with Pigz litter, Catz with Pigz courtship, Catz with Pigz mating, Catz with Pigz litter, Pigz with Bunnyz courtship, Pigz with Bunnyz mating, Pigz with Bunnyz litter |
| Bunnyz | Dogz with Bunnyz courtship, Dogz with Bunnyz mating, Dogz with Bunnyz litter, Catz with Bunnyz mating, Catz with Bunnyz litter, Pigz with Bunnyz courtship, Pigz with Bunnyz mating, Pigz with Bunnyz litter |

- The goals are on to begin with and every rule is off. Unticked, a goal is its class id in that tab's list of the
  [goal veto](goals.md#behavior-options-the-goal-veto), like any goal.
- Every line of the group is the port's own and is marked "(Reframed)", from the `port` flag of its row
  (`NATIVE_AFFINITY_GOALS`, `NATIVE_AFFINITY_RULES`).
- A rule between two kinds is one setting shown on both kinds' tabs. Ticking it on one tab ticks the other and sends
  one write.
- A mating rule (Female + female mating, Male + male mating: the Mate scene) needs that sex's courtship rule, and a
  litter rule needs that sex's mating rule. Between two kinds, a pair's mating line needs its courtship line where it
  has one (Dogz with Catz, Dogz with Bunnyz, Catz with Pigz, Pigz with Bunnyz), and every pair's litter line needs its
  mating line, so the litter of a pair that courts only through its rule needs all three. While a rule it needs is not
  in effect, the line is greyed, keeps its tick and is not in effect.
- The group has no Enable all and Disable all of its own, and the Goals pair leaves it alone. It has no deployment
  keys.
- Its list grows to six lines at most and the Goals list takes the rest of the window's room, so the window keeps its
  height on every tab ([its height](../interface/options-windows.md#behavior-options)).
- Every line has its "?" ([web/content/ui-en.json](../../../web/content/ui-en.json), the `behavior.affinity.` texts):
  what the line does, in the words of its tab ("two male dogs", "puppies"), what it needs, the tab it shares and, for
  a line about pigs or bunnies, that those animals are in the game only while their Local Files box is ticked. The
  texts are written for the player; the thresholds, chances and routines they leave out are on this page.

**Storage.** The ticked rules are kept in the Behavior Options record `petz-port.behavior-options`
([browser-behavior-options.js](../../../web/petz/browser-behavior-options.js)), as
`affinity:{dogz:[rule names], catz:[], pigz:[], bunnyz:[], pairs:[rule names]}`, only while one is ticked. A record
without it, as written before the group, has none ticked. Unknown names and names that are not a rule of that list
are dropped. The record stays at version 1 and is in Backup and Restore and cleared by Reset rooms and settings, as
before. The game reads the choice as `world.nativeAffinityRules`
([browser-native-application.js](../../../web/petz/browser-native-application.js)): `null` while no rule is in
effect, else each kind's rules in effect and the rules between kinds
([native-affinity-rules.js](../../../web/petz/native-affinity-rules.js)).

## The goals

Two buddies are two pets whose pair in force is type 2 at stage 0 each way, the range Bond With Buddy's Filter
`537950` asks. Each goal's descriptor ([native-affinity-goals.js](../../../web/petz/native-affinity-goals.js)) is in
the default library (`'DEF '`) with a class id of the port's own: Groom Buddy `0x7101`, Root Together `0x7102`, Play
Chase With Buddy `0x7103` and Nap With Buddy `0x7104`. They are registered in that order right after the game's own 107
goals (entries 107 to 110), in the step of `50bc70`
([native-application-world-initialization.js](../../../web/petz/native-application-world-initialization.js)), so the
goal manager searches, scores, inserts and vetoes them like any goal. A goal registered later (a toy's, a room's, the
Pig module's) therefore has a registry index four higher than without them. No saved data holds a registry index. The
registry's teardown frees them ([native-behavior-registry.js](../../../web/petz/native-behavior-registry.js)).

All four are offered where the game offers its social goals, through the social wrapper of
[native-goal-candidate-filters.js](../../../web/petz/native-goal-candidate-filters.js) and Pet+810 with Bond With
Buddy's range (type 2 at stage 0 each way) and the adult rule of the goal each is modelled on. Before Pet+810 the
wrapper refuses, with no draw, a pet without a partner, the pet itself as partner, a partner that is not a pet, a
visiting host as either pet (Pet+930), and a pair that is not of the goal's kind. The weight is half of what Pet+810
gives. With adult rule 1, as for Bond With Buddy, a pet of 50 or older and one of 30 or younger pass whatever they are
to each other. With adult rule 0 such a pair is refused.

- **Groom Buddy (Catz).** Both pets are cats (IsCat `+14`, which is false for a bunny). The descriptor bytes are Groom
  Other's, so a mother with a dependent child may choose it and a newborn (`+1a`) or an infant (`+1b`) may not. The
  priority is Pet+810's 98, which the partner needs to join. The Execute is Groom Other's `53fe00`
  ([native-goal-groom-other.js](../../../web/petz/native-goal-groom-other.js)): Pet+804 with the paired actions 341
  and 342, plan 30 getFaceToFace and then plan 50 maltoscript, the partner joining through event 26. Groom Other
  itself needs courtship stages 2 to 3, so the game keeps this grooming for cats that court.
- **Root Together (Pigz).** Both pets are the Pig (its breed module), and the buddy's current goal (slot 0 of its
  GoalManager) is the Pig module's GoalRooting (its registry index, the pig's `+4be8`) or Root Together itself. Only
  the `+16` byte is set, which AddGoal `51b7c0` reads to keep a goal put aside while it runs, as GoalRooting has it.
  The priority is 75, GoalRooting's usual. Its Execute ([native-affinity-goals.js](../../../web/petz/native-affinity-goals.js),
  routed by [native-pet-goal-dispatch.js](../../../web/petz/native-pet-goal-dispatch.js)): phase 0 is plan 34
  goToSprite to the buddy at the pig's own width (`+3e04`); phase 1 is the Pig module's rooting plan (its registry
  index, the pig's `+4bdc`) in mode 1 after `+3a0(5, 666)`, with the Empty sprite as its second target, as GoalRooting
  starts it in seven of ten choices. The plan roots where the pig stands once Pet+544 finds it on screen. Status 3
  after phase 1 ends the goal.
- **Play Chase With Buddy (Dogz).** Both pets are dogs by IsDog (`+18`), which the Pig answers 0, so a pig is never
  one. The descriptor bytes and adult rule 0 are Run Away Flirt's (registry entry 80, class 20082; `+19` is 0, so a dog
  with a dependent child does not choose it). Its word `+8` stays -1 as in the port's other goals, where Run Away
  Flirt's constructor writes 0; no reader of that word was found in the goal manager, the search or the registry. The
  priority is Pet+810's 98. The Execute is Run Away Flirt's `549120`
  ([native-goal-runaway-flirt.js](../../../web/petz/native-goal-runaway-flirt.js)) with this goal's own registry index
  where the original compares the buddy's current goal with 80: two dogs that chose it toward each other in one role
  take the two roles. It starts Plan 75 runAwayFlirt
  ([native-plan-runaway-flirt.js](../../../web/petz/native-plan-runaway-flirt.js)). The dog in role 1 (the one a
  nearby-pet search chose it for) first builds a Chase Flirt goal (entry 13, class 20014) at its own priority and hands
  it to the buddy's GoalManager through AddGoal `51b7c0`, then runs off. The buddy's Plan 14 chaseFlirt
  ([native-plan-chase-flirt.js](../../../web/petz/native-plan-chase-flirt.js)) chases it. Plan 14 asks at phases 9 and
  17 whether the pet it chases runs goal 80 and has reached its fleeing phases, and at phase 18 whether it runs goal
  80. For a dog running Play Chase With Buddy it answers as for 80 (`isNativeAffinityChaseRunner`, a read of the
  registry, reached only when the goal is not 80), so a buddy's chase plays as a flirt's does. Its tail needs the
  runner's plan to be 75, which it is.
- **Nap With Buddy (Bunnyz).** Both pets are the Bunny (its breed module). The descriptor bytes are Sleep Together's
  (entry 87, class 20089; only `+16`), with its adult rule 1. The priority is Pet+810's 98. The Execute is Sleep
  Together's `54bab0` (in [native-pet-goal-dispatch.js](../../../web/petz/native-pet-goal-dispatch.js)): Plan 81
  sleepTogether ([native-plan-sleep-together.js](../../../web/petz/native-plan-sleep-together.js)) with the goal's role
  and mode. In role 1 the bunny walks to a spot, then at phase 8 sends its buddy event 37 (PushEvent `+790`; the mode
  a search leaves is -1) and plays action 449. The buddy answers in role 0, goes to it and settles against it (phases 40
  to 52, the dock beside ball 6 or 7).

**The partner's half is not refused by the partner's own range.** The two new goals reach the buddy in two ways, and
neither asks a range that buddies fail:

- Play Chase With Buddy hands the buddy Chase Flirt through AddGoal `51b7c0`
  ([native-goal-insertion.js](../../../web/petz/native-goal-insertion.js)). AddGoal calls no Filter. It refuses only
  when the owner's `+310` is set and the priority is not 100, at priority 0, for a goal the game starts itself that the
  player cleared (the five of Started by the game; Chase Flirt is not one), and when all ten slots hold higher
  priorities. So Chase Flirt's own range (type 2 at stages 1 to 2, its Filter `549010`) is never asked, and the buddy
  pair at stage 0 is not refused. Unticking Chase Flirt for a kind does not stop it either, since the veto of a
  searched goal is in the search.
- Nap With Buddy reaches the buddy through its event search. On an event of 24 to 37 Pet+810 accepts a goal only when
  the sender's current goal (slot 0 of its GoalManager) is that same goal (its registry index), and then gives role 0
  (`551850`, [native-pet-goal-social-filter.js](../../../web/petz/native-pet-goal-social-filter.js)). The goal the buddy
  takes is therefore Nap With Buddy itself, through its own Filter and the buddy range, which a buddy pair passes. Sleep
  Together's Filter is asked too and refuses, since the sender's goal is not Sleep Together. Groom Buddy's partner joins
  the same way (event 26).

This was established by reading those routines. The Node tests pin the pieces: the two Filters' ranges and refusals,
the two Executes through the dispatcher, Plan 14 with a runner of Play Chase With Buddy, and Run Away Flirt's Execute
with another index (`tests/petz/native-affinity-goals.test.mjs`, `native-chase-flirt.test.mjs`,
`native-goal-runaway-flirt.test.mjs`). No test runs a whole chase or nap between two pets.

A goal for another kind is one more entry in `NATIVE_AFFINITY_GOAL_DEFINITIONS`, a row of `NATIVE_AFFINITY_GOALS`
([native-behavior-options.js](../../../web/petz/native-behavior-options.js)) and its branch of the Execute dispatch.

## The rules

A rule of one kind's tab is that kind's own setting. A rule about two pets is in effect when both pets' kinds have it.
A rule about one pet (raising young, pregnant, the two relationship rules) is in effect when that pet's kind has it.

| Rule | Change point | Routine |
| --- | --- | --- |
| Female + female courtship, Male + male courtship | the step's "a female and a male" | Pet+59c `52a630` |
| Female + female mating, Male + male mating | a pair of one sex may choose Mate | GoalMate::Filter `543020` |
| Female + female litter, Male + male litter | a pair of one sex may conceive | PetSprite::Mate `57f1b0` |
| Dogz with Catz, Dogz with Bunnyz, Catz with Pigz, Pigz with Bunnyz courtship | the step's "one species value" | Pet+59c `52a630` |
| Dogz with Catz, Dogz with Bunnyz, Catz with Pigz, Pigz with Bunnyz mating | the pair may choose Mate, and its pig or bunny may start the scene | GoalMate::Filter `543020`, Plan 52 phase 0 `55f9f0` |
| Dogz with Pigz mating, Catz with Bunnyz mating | the pig or the bunny may start the scene | Plan 52 phase 0 `55f9f0` |
| Dogz with Catz, Dogz with Pigz, Dogz with Bunnyz, Catz with Pigz, Catz with Bunnyz, Pigz with Bunnyz litter | the pair may conceive, a litter of the carrier's kind | PetSprite::Mate `57f1b0` |
| Courtship while raising young, Courtship while pregnant | each pet's part of Pet+594 in the step | Pet+59c `52a630` |
| Enemies can become friends, Friends can fall out | the base type after a goal with a partner | the goals' completions |
| Courtship does not fade | the decay | Pet+59c `52a630` |

**Same-sex pairs.** With a courtship rule, two pets of one sex court by the rules a female and a male follow. Mate is
refused for a pair of one sex unless that sex's mating rule is in effect, whatever the other rules say. With a
mating rule the pair may choose and play the Mate scene. Without the litter rule Mate refuses the litter as before, so
no Hart follows. With the litter rule the pet that calls Mate, the one that started the scene, carries the litter and
the other is the father in the litter's ancestry. Neither may be pregnant or keep a dependent child. The Hart names the
carrier first. Tools > Breed lets two of one sex be parents only while that sex's litter rule is in effect for their
kind ([Parents](../interface/tools-menu.md#parents)).

A male that carries a litter, or keeps one in a child slot, goes through the lifecycle as a female does: the birth in
the Nursery, the restoring of his young and their independence. This holds whatever the litter rule says now, so
unticking it never strands a litter. No male is in that state otherwise. He also gets a pregnant pet's start-up
weight change ([native-pet-bootstrap.js](../../../web/petz/native-pet-bootstrap.js)), the Petz Profile shows his
"Pregnant:" row ([native-petz-profile.js](../../../web/petz/native-petz-profile.js)) and the pregnancy cheats work for
him ([browser-cheat-pets.js](../../../web/petz/browser-cheat-pets.js)). The slow walk, nursing, mothering, carrying the
young, the Nursery's rules and the save format test the pregnancy or the child, not the sex. Whether his nursing and
mothering look right was not checked. **The original game, given the file of such a male, never delivers his
pregnancy and never brings out his litter**, because `4d1270` returns for him. The data stays in the file.

**Different kinds.** A dog and a cat, a dog and a bunny, a cat and a pig, or a pig and a bunny have different species
values, so the original never lets them court. With their pair's courtship rule they court through the stages and the
flirting goals. GoalMate's Filter refuses these four pairs the Mate scene unless their pair's mating rule is in effect
too. With it they choose and play the scene, and its pig or bunny may start it (Plan 52 phase 0). The scene's scripts
were made for a partner of the pet's own kind. PetSprite::Mate refuses their litter, since their species values
differ, so no Hart follows, unless their pair's litter rule is in effect too. A dog and a pig, or a cat and a bunny,
already court and reach stage 4 in the original, and the dog or the cat already plays the Mate scene. Their mating
rule lets the pig or the bunny start it too. Mate refuses their litter as before (a pig or a bunny conceives only with
its own breed) unless their litter rule is in effect. For every pair the litter rule works whichever pet started the
scene ([A litter of two kinds](#a-litter-of-two-kinds)).

**No rule for a much younger partner.** Pet+920's pair is one pet 50 or older and one 30 or younger. With the age
gates of courtship kept, lifting it would only matter for a pet of exactly 30, about its first day as an adult, so the
group has no such rule.

**Parents.** Pet+594 is rebuilt from its parts: each pet's pregnancy and each pet's dependent child. A part is
dropped only when that pet's kind has the rule for it. The decay's stage 1 for such a family is unchanged. The Mate
Filter's own refusals stay, and so does the descriptor's `+19` byte: a pet with young chooses only the flirting goals
the original lets a mother choose. There is never a second litter.

**Relationships over time.** When a pet's goal with a partner has done what it is for, that pet's own base type for
the partner (`+16` of its row) may move one step, on one draw of the game's random stream: up after a goal of friends,
1 in 10, and down after a fight, 1 in 4. It never goes past enemy (0) or buddy (2), and there is no draw when there is
no step to take. The temporary pair and the row's layout are untouched. The goals of friends are every Pet+804 goal
but Deal With Enemy, and Groom Buddy (Play Chase With Buddy and Nap With Buddy are not counted: they run Plans 75 and
81, which have no such completion hook). Their completion is status 3 after the paired script in Pet+804's coordinator
([native-goal-tug-execution.js](../../../web/petz/native-goal-tug-execution.js)). Of these only the greeting is open
to enemies, so a finished greeting is what can turn them neutral. The fights are Cat Fight and Wrestle Pet, after the fight
(phase 1, [native-goal-peer-combat.js](../../../web/petz/native-goal-peer-combat.js)), and Nip At Pet after the nip
([native-pet-goal-dispatch.js](../../../web/petz/native-pet-goal-dispatch.js)). Two buddies that are both cats or
bunnies never fall out: Cat Fight needs enemies, Wrestle Pet pets that are at most neutral, and Nip At Pet is for dogs
and pigs.

**Courtship does not fade.** A decay result that would lower the stage, or clear the pair, is not written for two pets
whose kinds both have the rule. The twenty-minute clock is still written, and a family's stage 1 is still written
when it raises stage 0. A couple therefore stays at its last stage and may choose Mate again once neither is pregnant
or raising young.

## A litter of two kinds

Every pair of two kinds has a litter rule: Dogz with Catz, Dogz with Pigz, Dogz with Bunnyz, Catz with Pigz, Catz with
Bunnyz and Pigz with Bunnyz litter. Each needs its pair's mating rule, and the four pairs that court only through a
rule need their courtship rule as well. With a pair's litter rule in effect PetSprite::Mate `57f1b0`
([native-pet-mating.js](../../../web/petz/native-pet-mating.js)) lifts two refusals for that pair. The first is its
first test, one species value (`+18c(1)`), which a dog and a cat, a dog and a bunny, a cat and a pig, and a pig and a
bunny fail. The second is its refusal of a pig or a bunny with a pet of another breed. Both are lifted only while each
pig or bunny of the pair has its animal on (its Local Files box, [Pigs and bunnies](pigs-and-bunnies.md)), as a
litter of two pigs or two bunnies needs. With such an animal off the refusals stand: every caller keeps the original
path for it, and `ensureLnzGenes` would build no LnZ genes for a pig or a bunny that carries. A dog and a cat need no
switch. Every other refusal of Mate stays. A female and a male: the female carries, whichever started the scene. Two
of one sex need that sex's chain too, on both kinds' tabs, and then the caller carries. Tools > Breed follows the same
rules ([Parents](../interface/tools-menu.md#parents)): it asks them of its pair by kinds and sexes
(`nativeAffinityLitterNeeds`) and calls Mate with its chosen mother, who then carries, so its kids of two kinds are
made by this same path. The Make pregnant and Love cheats are unchanged and never give a litter of two kinds.

**The gates on the way.** Each gate that keeps two kinds apart on the way to a litter is lifted for exactly the pair
whose rule is in effect. The courtship step's one species value (`52a630`) gives way to the pair's courtship rule (the
four pairs that court only through a rule). The port's refusal in GoalMate's Filter `543020` (for a pair of those four
that reached stage 4, under its courtship rule or through a pet file changed outside the game) and Plan 52 phase 0's
IsCat and IsDog test of the pet that starts the scene give way to the pair's mating rule. Mate's species value and its IsCat and IsDog tests give
way to the pair's litter rule. Tools > Breed asks the species value of its parents' sprites only for two pets of one
kind (a put-away parent's stand-in is a sprite made from the file). After conception no routine compares the parents'
kinds: State 72, the lifecycle `4d1270`, the child factory `57eb70`, the restoring of the young, the Nursery and the
ancestry (its kind byte is the purebred flag). The carrying and pick-up actions read the young's own species value,
which is its carrier's. This was established by reading those routines in the port.

The litter is of the carrier's kind:

- **The genome.** The carrier's gamete is the maternal side, as for any mother. On the paternal side the other parent's
  gamete gives chromosomes 0 (sprite genes) and 1 (behavior genes), but for the genes PetSprite::ConstructGenome
  `4bed10` starts by the species value ([native-genome-startup.js](../../../web/petz/native-genome-startup.js)
  `createBody`), which a second gamete of the carrier gives, with its whole chromosome 2 (the LnZ genes). Those genes
  and their starts:

  | Gene | Dog kind (species value 1: dogs and pigs) | Cat kind (0: cats and bunnies) |
  | --- | --- | --- |
  | Sprite 7, a set of bits | mostly bit 1, 7 or 11 | mostly bit 0, 2, 3, 4 or 7 |
  | Sprite 19 | 50 to 100 in 90 of 100, else 0 to 25 | 0 to 25 in 90 of 100, else 75 to 100 |
  | Sprite 20 | 50 to 100 in 90 of 100, else 0 to 25 | 0 |
  | Sprite 24, 27 and 31 | 0 to 20 | 80 to 100 |
  | Sprite 32 | 0 in 20 of 100, else 100 | 0 in 90 of 100, else 100 |
  | Sprite 36 | 100 in 75 of 100, else 0 | 100 in 95 of 100, else 0 |
  | Sprite 38, a bit | bit 0 to 5 | bit 0 to 6: bit 6 is the cat kind's alone |
  | Behavior 9, Finickiness | 0 | 0 to 20 |
  | Behavior 16, Dogginess | 100 | 100 in 10 of 100, else 0 |

  For the four pairs whose species values differ, the parents' starts of these genes differ, and the young keep their
  own kind's. A dog and a pig, or a cat and a bunny, share the value and start these genes alike, and the carrier
  gives them all the same, so one rule holds for every pair. Every other gene of chromosomes 0 and 1 starts alike in
  both kinds (a value of 0 to 100, or -1 for none) or is set by a breed's own genome routine
  ([native-breed-genome.js](../../../web/petz/native-breed-genome.js): the Pig's sets sprite genes 11, 12 and 19, the
  Bunny's 28 and 31, and both set behavior genes). Breed values are already mixed by the original in a litter of two
  breeds of one kind, and several cat breeds set sprite gene 19 to the dog kind's range. The port's readers of these
  genes do not read them by kind: a sprite gene is the pet's liking for the adjective of that number in the sprites it
  meets (the attitudes the personality compares,
  [native-personality-goal-scoring.js](../../../web/petz/native-personality-goal-scoring.js)), and a behavior gene is
  a trait read through MapTraitToRange `0x410`. So the carrier's genes are taken whole and no value is clamped
  (`NATIVE_AFFINITY_CARRIER_GENES` in [native-affinity-rules.js](../../../web/petz/native-affinity-rules.js),
  `takeCarrierLine` in [native-genome-reproduction.js](../../../web/petz/native-genome-reproduction.js)). The second
  gamete is made by the same routine as the first, so it draws from the game's random stream as a gamete does. The
  look of each child then changes some LnZ genes on the maternal side, as in every litter
  ([Breeding and litters](breeding-and-litters.md#the-litters-lnz-genes)).
- **The look.** BodyDef `4c8260` gathers the breeds of the LnZ rows from chromosome 2 on both sides, so the rows name
  only the carrier's family's breeds and the young's breed is one of them (its nearest size). A pig or a bunny that
  carries gets the LnZ genes `4bed10` builds for cats and dogs first if its file has none (`ensureLnzGenes`), as for
  its own kind's litter, and a pig's young keep the Pig's scale clamp. DoLnzMate's finish follows the carrier: the pig's
  coat pass for a pig, the bunny's for a bunny, none for a dog or a cat. The eye colour gene (LnZ gene 12) is in
  chromosome 2, so both its copies are the carrier's, and the eyes are copied from the carrier's look whichever copy is
  chosen ([native-lnz-offspring-appearance.js](../../../web/petz/native-lnz-offspring-appearance.js)).
- **Sounds, voice, scripts and actions.** The child factory `57eb70` makes each young from the breed file of its
  carrier's family, so its breed sprite, and with it the sounds, the scripts and the actions it plays, are that kind's.
  The voice reads the young's own species value.
- **The family.** The young are never purebred (the parents' breeds differ), so the Petz Profile gives them the
  mixed-breed line. The litter's ancestry has the carrier in the mother's place and the other parent, of another kind,
  in the father's.
- **The Hart** names the carrier's young: "piglet" for a pig, "baby bunny" for a bunny, else "puppy" or "kitten" by the
  carrier's IsDog (State 72 `529c90`, [native-pet-state-mate.js](../../../web/petz/native-pet-state-mate.js)). For two
  pets of one kind the label is the original's call on the pet whose state it is.

Not established: how the Mate scene of two kinds looks, how the original game shows a pet whose father or second
parent is of another kind (in its family tree or anywhere else), and whether the original reads a gene not listed above
by kind anywhere the port's readers do not.

## With every box at its default

The goals are on and the rules off. Each change point reads `world.nativeAffinityRules` once and, with `null`, takes
the original path: no call, no write and no random draw of its own. The Hart's label and the young's look compare the
parents' kinds instead, which differ only in a litter the rules allowed. A goal that is unticked is passed over before its
Filter, as any cleared goal. A goal that is ticked (the default) is searched. When a dog's nearby-pet search names a
buddy dog, a cat's a buddy cat, a pig's a buddy pig that is rooting or a bunny's a buddy bunny, Pet+810 accepts the
pair and draws its chance, as for the game's own social goals, so from then on that game's random sequence differs
from the original's. With the four goals unticked and no rule in effect the game is the original's, except that a goal
registered after them has a registry index four higher. Plan 14's extra question (whether the pet it chases runs Play
Chase With Buddy) is then a read of the registry that always answers no.

## Limits

What was checked and on what it ran is in [Behavior Options: Affinity
Goals](../testing/options-and-windows.md#behavior-options-affinity-goals),
[Affinity rules between two pets](../testing/pets-together.md#affinity-rules-between-two-pets), [Litters of one
sex](../testing/breeding-and-family.md#litters-of-one-sex) and [Litters of two
kinds](../testing/breeding-and-family.md#litters-of-two-kinds). Not established: how often the four goals are chosen in
play, a whole chase or nap of two buddies in play and how it looks, how a courting pair of two kinds looks in its
flirting scripts and its Mate scene, how a male mother's nursing and mothering look, the birth of a litter of a pair
that courts only through a rule, and how the original game shows a pet with a parent of another kind. The Pigz and Bunnyz lines have no effect while that animal's Local Files box is off, since no such pet is then
in the game ([Pigs and bunnies](pigs-and-bunnies.md)).
