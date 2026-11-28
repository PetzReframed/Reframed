# Growing up part of a litter stopped the game at the Growing Up message

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

The Cheat Options' **Grow up** grew a dependent kitten on its own, so a litter could be left with kittens of different
ages. When such a family next came out, the Growing Up message stopped the game as it was drawn. This page gives the
failure, its cause, the fix and the checks that cover it.

## Failure

Grow up took one dependent kitten at a time. While others of its litter were younger, it wrote the growth and asked
for the rest to be grown too ("Grow up ... too: when the whole litter is old enough"). Without an empty Case slot it
left the family to come out later. Either way the litter could come out with kittens of different ages: after a
reload, or when the mother was taken out of the Case in another room, such as the Beach. Her first update restores her
children (`4d1270`, then `4d1590`). With the kitten in her first slot younger than 12 and a later one 12 or older, the
Growing Up dialog 186 (command `411770`, procedure `4112f0`) stopped the game as it painted, with "Native runtime
memory requires unsigned DWORD." from `readPointer`, called by the dialog's `info` and `draw`.

## Cause

Saved-child restoration `4d1590` sets the lifecycle globals of `668a88` as it goes. It sets `+178` to the mother's
registry index (Pet `+8fc`) and every child slot `+17c + i*4` to -1. A child whose growth (biorhythm 8) is at least
`GetJuvenileAge` (`4db210`, 12) is detached, and its slot then holds the child's registry index. When any child was
detached, it posts notice `0x864` with `+178`. The dialog's paint (`0xf`) tests the mother's picture (`+1404` of the
PetzInfo at `+178`) and then draws child 0 from `+17c` without testing that index. It draws `+180`, `+184` and `+188`
only when they are 0 or more. The original relies on a litter growing up together. Its launch-day step
(`4d982f..4d9ae2`, in `LoadAdoptedPets` `4d93d0`) adds the same growth to every pet of the registry, the newborns in a
mother's file included. `4d1270` runs `4d1590` only when the first slot (`+5bc10`) holds a child. So whenever the
notice is posted, the first child grew up too and `+17c` is set.

A litter split by the cheat breaks that. The first kitten stays dependent, `+17c` stays -1 and the notice is still
posted. The paint then reads the roster `66aa10` at index -1. The port's `readPointer(66aa10, -4)` refuses a negative
offset. The original reads the DWORD before the roster's allocation and then `+0x1404` of it. That read has no defined
result, so there is no original behaviour to match. The same restoration leaves the mother with her first kitten and
empty later slots, and her saved file then stopped the next start
([its own page](../../../pets/bugs/port/a-family-file-with-an-empty-child-slot-stopped-the-start.md)).

## Fix

- **Grow up grows a litter together** (`web/petz/browser-cheat-pets.js`). Grow up on a dependent now gives the same
  growth to every younger child of its litter. The litter is the set of children in its mother's slots
  (`+5bc10 + i*16`), found through her registry row by her ID (`+4902`), whether she is out or in the Case. The growth
  goes through the same trait setter (`+10`), as natural growth leaves a litter. The result names the littermates that
  grew with it. The family round trip, or the next restoration when the cheat cannot run it, then makes the whole
  litter independent at once. The "Grow up ... too" step is gone.
- **The dialog draws the first portrait only when it is set** (`web/petz/native-independence-dialog.js`). This guard
  is for litters that an earlier version already split and saved. The kittens that grew up are drawn in their places,
  and the dialog works as before. A litter that grows up together never reaches the guard, so the dialog draws exactly
  what the original draws.

## Checks

The tests below were written with the fix and had not been run when this page was written.

- `tests/petz/browser-cheat-grow-up-instant.test.mjs`, on native storage. Grow up of one kitten takes a litter of three
  to 12 and runs the round trip. A litter left at 6, 12 and 12 is grown from 6 and comes out whole. Without the round
  trip the littermates still grow and are named. An infant stage grows only the younger littermates. The litter is
  found through the mother's registry row while she is in the Case.
- `tests/petz/native-pet-child-restoration.test.mjs`. A litter at 6, 12 and 12 keeps its first child, posts the notice
  and leaves `+17c` at -1: the state the guard handles.
- `tests/petz/native-independence-dialog.test.mjs`. The paint with `+17c` at -1 draws only the grown children's
  portraits. Before the guard it stopped with the error above.
- `tests/petz/browser-cheat-grow-up-original.test.mjs`, which needs the imported originals. A litter born through the
  port is split as the earlier cheat left it, and the game's own restoration paints the Growing Up dialog. The mother's
  file then loads, and so does the next start.
- `tests/petz/browser-cheat-grow-up-instant-original.test.mjs` and `tests/petz/check_browser_cheat_options.py --part
  grow` grow one kitten of a born litter, and the whole litter comes out independent.
