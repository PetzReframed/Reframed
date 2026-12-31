# More pets out

[Documentation](../../README.md) | [Pets](README.md)

A port addition that lets more than two pets be out at once (`PETZ_MAX_PETS`): what the original two slots assume, what the port changes and how the interface shows it.

## More pets out (port addition)

The original Case has two pet slots. Reframed lets you take up to 50 pets out by default.
In General Options you can choose any limit from 2 up to the deployment cap, normally 100.
At 2 the Case works like the original. A deployment can set a different starting limit
with `PETZ_MAX_PETS` and a cap from 2 to 100 with `PETZ_MAX_PETS_CAP`.
See [Deployment settings](../../setup/deployment-settings.md) and
[what to expect with many pets out](#what-to-expect-with-many-pets-out). The Case itself could
take 1000 pets out: adopted pets take the IDs 3000 to 3999, the only ones Pick
A Pet can bring out (see [At most 1000](#more-pets-out-than-two-slots-port-addition-petz_max_pets)).

Choose **Options > General Options > Gameplay > Maximum Pets Out**. The dropdown shows
the limit for the next game. OK, the title-bar X and Escape keep the choice. Cancel
discards it. The saved choice overrides the deployment default and is capped if the
deployment lowers the maximum. Use **File > Save Petz** and restart to apply the limit.

Changing the preference leaves the live Case and adopted files alone. A failed storage
write reports an error and leaves the previous limit intact. Resetting game settings
clears the preference. The control follows `menu.options.general_options.max_pets`.
The server also accepts the earlier `menu.options.cheat_options.max_pets` key.

Earlier MAIN and WORKER checks used the old Cheat Options control. Capacity changed from
2 to 4 after reload, three adopted pets come out, and reducing it to 2 on a
later reload preserves all three adopted files and roster entries. The same
sessions save and reload a selected four-offspring pregnancy and close cleanly.
A second check takes 20 pets out under a cap of 40 (see
[what to expect](#what-to-expect-with-many-pets-out) and
[Many pets out](../testing/pets-together.md#many-pets-out)). This does not claim delivery or
every possible occupancy; see [Cheat Options checks](../testing/cheats.md#cheat-options).

Above 2 the Case keeps a list of slots and still shows two slot buttons at a
time. Two small arrow buttons sit in the yellow gap just right of the slot
buttons: an up arrow beside the top slot and a down arrow beside the bottom
one. Pressing and releasing an arrow shows the previous or next slot; an arrow
with nothing further that way is greyed (its triangle in the light edge blue,
without the dark shadow) and does nothing. The arrows use the Case buttons'
own colours (blue fill, light blue top and left edge, white triangle with a dark
shadow), are drawn by the Case itself, follow it when it is dragged and darken
with the room at night. They show whenever the slot buttons show (open and small
Case; not when the Case is folded to the side).

With N pets in slots the list has N+1 slots, at least two and at most the
maximum, so there is always one empty "Pick A Pet" slot ready until the maximum
is out. Taking a pet out into the bottom slot makes a new ready slot below it:
the down arrow then shows it. When a pet leaves a slot (put back into the Case,
walked out through the Door, or gone with the Nursery), its slot becomes the
ready one; if that leaves more slots than pets plus one, the empty slot at the
end goes, or else the pets after the highest empty slot move up one slot.

Each slot works like the original two: Pick A Pet lists the roster (pets
already out greyed), an occupied slot shows the pet's icon and name and gives
the "already out" message when pressed, its species icon opens the Petz
Profile. In the Nursery Pick A Pet lists only the pets that keep a litter
([Go To](../world/scene-travel.md)). Pets
taken out through the extra slots are ordinary pets in the room: they travel
with Go To, mate, nurse, play mini-games and are saved like any other.

After Adopt Now, the adopted pets fill the first two slots. When the Case's
slots are restored on entering a scene, a pet that lost its slot and is still
out takes the first free slot, in its old order.
In play the pets that were out before Adopt Now are no longer out afterwards,
so none is re-slotted there.

### What to expect with many pets out

See [Crowded Family Room](../performance/profiling.md#crowded-family-room) for paired
measurements with up to 100 pets and the costs of movement, animation and drawing.

Every pet out thinks, moves and is drawn in every update, and the game updates
20 times a second, as the original does (50 ms an update). The cost of an
update grows with each pet, so beyond a few pets the game runs slower than the
original: pets, toys and weather move in slow motion and input waits for the
next update. The game never skips updates to catch up, so nothing is lost; it
is only slower. In the worker runtime (the default) the page itself stays
responsive, although each mouse press or key press waits up to 250 ms for the
busy game before the page goes on. On the main thread (`?runtime=main`) the
whole page answers only between updates.

Measured in headless Edge with the GPU disabled, with 80 adopted
pets in the Family Room, on a computer that other work kept 10–85% busy (see
[Many pets out](../testing/pets-together.md#many-pets-out)). An update is the median (and 95th
percentile) of up to 100; the page's memory is what Edge measures for the page
and its worker:

| Pets out | Worker: update | Worker: updates a second | Main thread: update | Main thread: updates a second | Page memory, worker / main thread |
| --- | --- | --- | --- | --- | --- |
| 2 | 23 ms (34) | 20.0 | 27 ms (42) | 20.1 | 1625 / 858 MB |
| 10 | 110 ms (150) | 8.8 | 98 ms (134) | 9.8 | 1944 / 1156 MB |
| 20 | 219 ms (280) | 4.5 | 199 ms (243) | 4.9 | 2338 / 1558 MB |
| 50 | 865 ms (1222) | 1.1 | 809 ms (949) | 1.2 | 3507 / 2725 MB |
| 80 | 1449 ms (3619) | 0.6 | 1927 ms (4166) | 0.5 | 4653 / 3868 MB |

At the default `PETZ_FPS` of 20 the game shows one frame an update, so the
frame rate was the update rate. Each
pet out adds about 10 ms to an update up to 20 pets and about 20 ms a pet
beyond (37 ms a pet from 50 to 80 on the main thread), so 10 pets out run at
about half the original speed, 20 at a quarter, 50 at a twentieth and 80 at a
fortieth.

In that benchmark, each pet out also took about 35 MB of the game's JavaScript memory, and each
adopted pet about 2 MB. The browser stops the game when that memory reaches
its limit, which V8 sets from the computer's memory: 4192 MB in Edge on the
32 GB test computer, where the game stopped with 100 pets out (see
[memory measurements](#more-pets-out-than-two-slots-port-addition-petz_max_pets)).
Sustained play at the selectable limit of 100 remains unverified.

- Pets come out of the Case beside it, so with many pets out they crowd the
  Case and stand in front of its buttons and arrows. A press there goes to the
  pet instead, as a press on a pet does anywhere. Drag the Case by its handle
  to a quieter part of the room, or wait until the pets walk off.
- The arrows move one slot a press. With many pets out the ready slot is at
  the end of the list, so taking the next pet out means paging to the end.
- Pick A Pet lists every adopted pet, 19 pixels a row. A list taller than the
  game area scrolls with the mouse wheel (the original's list scrolls with
  arrows of its own).
- After a reload only the original's first one or two pets come back out:
  "Pets in Playpen" keeps eight IDs and startup reads the first two. The
  others wait in the Case.
- Going to the Adoption Center leaves the pets in their room; they are still
  out when the player comes back.

## More pets out than two slots (port addition, `PETZ_MAX_PETS`)

The original Case (`Sprite_Case`, 0x43bc bytes) has two slots: SpriteReferences
`+3d98`/`+3da8` (type `5b6400`, targets `+3da4`/`+3db4`), roster indices
`+3db8`/`+3dbc`, the selected slot `+3dc0` and the slot pets' leaving flags
`+3d6e`/`+3d6f` (each pet's `+13c`, read in Case history `4e4e80`). With a
limit above 2 (`PETZ_MAX_PETS`, or the player's General Options choice up to
`PETZ_MAX_PETS_CAP`), `native-case-slots.js` adds logical slots 2..max-1:
SpriteReferences of the same type in one extra heap allocation (made the first
time the Case is drawn, run or asked, freed in Case destruction `4e0f60` with
the two native references), each with a roster index (-1 when empty) and a
leaving flag. Logical slots 0 and 1 are the native fields, so nothing moves
while two or fewer pets are out. The Case's own layout is unchanged.

The slot buttons (0 and 1) show logical slots `page` and `page+1`. Every Case
body that reads a slot asks for the logical one; at 2 each runs its original
expression:

- drawing `4e40e0` (label, "Pick A Pet", buttons 8/9's visibility `+3e38`/`+3e39`,
  the leaving-flag re-layout) and button frames `4e3fd0` (slot and species icon frames);
- input `4e17a0`: a slot press opens Pick A Pet (`+2d8`) for the logical slot or
  gives the occupied-slot message `401b40(0x13)`; a species-icon press posts the
  profile notice with that slot's roster index;
- Pick A Pet `4e3420` stores the logical slot in `+3dc0` and places the popup at
  the button showing it; admission `4e37b0` (`+2dc`) fills the logical slot's
  reference and index. If a moved pet has filled that slot while the list was open,
  the pet takes the first empty slot instead;
- run `4e2020` (after its two index resets) and history `4e4e80` (each extra slot
  pet's `+13c`);
- SetSize `4e2b90`: folding the Case (size 2) is refused while any slot pet,
  extra ones included, is in states 13..16;
- the saved slot vector `+2e0` (`4e3d20`) writes one row per slot (the original
  writes two) and its restore `+2e4` (`4e3e20`) fills every slot from its row; a
  slot the vector has no row for (a two-row vector, such as the Adoption
  Center's after Adopt Now) is emptied, as the original does for both slots;
- automatic admission's empty-slot choice (`4f2600`) takes the first empty
  logical slot; the "fewer than two pets in the scene" rule for pets walking in
  on their own is unchanged;
- the Petz Profile's roster reindex `4e4ff0` and name refresh `4e5050` cover every slot;
- the Cheat Options' family round trip takes the first empty logical slot.

The list length is max(2, min(max, N+1)) for N slot pets. Each Case run closes
gaps: trailing empty slots are dropped, and while the list is still too long the
highest empty slot below a pet is removed and the later slot pets move down one
slot (their reference, roster index and leaving flag). The page is kept inside
the list. A change sets `+43a8`, so the next drawing recomputes the button
rectangles (`4e26c0`), and dirties the Case (`+4c`).

The arrows (13 pixels wide, as tall as the slot button, 2 pixels right of slot
buttons 0 and 1) are drawn after the Case's buttons into the drawing's
destination, inside its clip: the world's back buffer is 24-bit, bottom-up BGR
(stride 3840 for 1280 pixels, origin 128,128), so the Case button colours are
written as they are; an 8-bit surface would take the game palette (`662cd8`)
entries nearest to them. Case input takes a press on an enabled arrow on the
button-down update (Shell `+514` = 10, as the Case buttons set it) and moves
the page on the release over the same arrow, with the slot buttons' click (Case
`+2a4`, sound 0, the call `4e17a0` makes for a slot button); a blocked Case
input (another sprite held or selected) drops the press.

Cost: with the key absent or 2 nothing is created; each Case body tests one
world property (`nativeCaseSlots`) and takes its original expression. Above 2,
Case run and history loop over every slot up to the limit each update. In Node
on a loaded machine the two together cost 7 µs per update with a limit of 10,
52 µs with 100 and 0.4 ms with 1000, whatever the number of pets; the extra
references take 16 bytes a slot. The pets themselves cost far more (see
[what to expect with many pets out](#what-to-expect-with-many-pets-out)).

**At most 1000.** The Case's list cannot go above 1000
(`NATIVE_CASE_MAX_PETS_LIMIT`). The settings allow at most 100.
Adopted pets take their IDs from 3000
(`Sprite_Adpt::LoadPetz` `4ddfe0` calls `GetNewSessionID` `4ac930` with 3000,
which counts up past every live and adopted ID), and
`Oberon::HandleWindozMessage` (`4ce4b0`) passes only WM_COMMAND 3000..3999 to
the scene Case's LoadPetz (`+2dc`, `4e37b0`), the command each Pick A Pet row
sends. The port's save synchronization, active save and cheats also take a pet
by an ID in that range. A thousand adopted pets fill it; the original sets no
cap, so a 1001st adoption would get ID 4000, which no Pick A Pet row can bring
out. The other per-pet stores grow with the pet count: the adopted pet vectors
(`66aa00`, `66aa10`), the world's actor vector (Oberon `+4c`), the saved pets of
a scene change (`Area::HidePetz` `4af5f0`, `66a0e8`) and each pet's association
matrix (PetzInfo `+5bb7c`, streamed with counts by `533dd0`/`533fe0`), whose
sprite keys grow by one for every pet a pet meets.

**Memory measurements.** The browser's JavaScript heap limited the recorded run. Measured in the worker after a forced collection,
the worker's heap was 99 MB on a fresh
page, 390 MB with 101 adopted pets and 2 out (about 2.2 MB an adopted pet),
and grew by about 35 MB for each pet out: 929 MB with 20 out, 1979 MB with 50,
3053 MB with 80 and 3795 MB with 100. Edge on the 32 GB test machine gives the
heap 4192 MB (`performance.memory.jsHeapSizeLimit`; V8 sets the limit from the
computer's memory). Less than a minute after the hundredth pet came out the
game's worker ended and the game stopped; in an earlier run with 101 adopted
pets the game stopped on the way from 50 to 100 pets out. A sampled heap
profile taken while 28 pets came out puts most of a pet's share in the port's
per-word views of native memory: `nativeBallzDwords`
(`native-ballz-storage.js`: the pet's script
and Ballz storage, about 17 MB a pet) and `nativeStackWords`
(`native-stack-storage.js`: its Stack48d4d0 stacks, about 14 MB), each of which
kept a getter and setter pair for every 4-byte word in the profiled build.
With 80 pets out, roughly a quarter of that machine's heap limit remained free.
The current engine shares each index's getter and setter across vectors in the same heap.
Each pet keeps its own backing bytes. The earlier run measured about 1.3 MB
of native allocations per active pet. Sustained browser use at 100 with the shared
accessors has yet to be measured.

**Where an update's time goes.** A CPU profile of 30 updates of the worker
with 50 pets out puts 91% of
the samples in the update (`402f30`): 46% in the scene's update, mostly the
pets' own, about a quarter in drawing them (the Ballz kernel) and 8% in
garbage collection. Two parts run for every pet over the scene's actors, so
they grow with the square of the pets out: social awareness
(`native-pet-social-awareness.js`, 15% of the samples) and the scene candidate
queries (`native-scene-candidate-query.js`, 13%). That is why each pet out
costs more as more are out (about 10 ms an update up to 20 pets, 20 to 37 ms
beyond; see [what to expect](#what-to-expect-with-many-pets-out)).
None of them was changed.

Unchanged original rules that matter with more pets out:

- Startup brings back saved playpen pets only as the original does: Shell
  `+348`/`+34a` are read at ticks 1 and 80, and the admission countdown usually
  leaves the second in the Case. "Pets in Playpen" (Shell `+348`, 16 bytes) holds
  at most eight IDs: with more than eight pets out the save stops at eight (the
  original has no cap and would write into Shell `+358`).
- Scene host characters (`4b0e20`) do not appear while more than two pets are in
  the scene.
- The territory table `66a250` keeps two rows for the whole world.
- The Adoption Center keeps its own two preview slots.
- After Adopt Now the Family Room's Case takes its slots from the Adoption
  Center's saved vector, which has two rows (`4de310`): the adopted pets fill
  slots 0 and 1, and the restore empties the other slots, as the original does
  with its two (read from `4de310`/`4e3e20`/`4af810`, not observed in the
  running original). In the browser runs the pets that were out before Adopt
  Now are no longer out afterwards.
- The pets out stay in their room when the player goes to the Adoption Center:
  the Adoption Center's own pets are the two in its preview slots (a walk-in
  stray takes one of them), so its two-row icon list
  (`Sprite_Adpt::GetIconList` `4de310`, which the original fills with no
  bound) never sees a third pet. The port stops with an error naming that write
  if one ever did. Back in the room the pets are still out (observed with 6 and
  20 pets); after Adopt Now they are not, as above (`Area::HidePetz` `4af5f0`
  puts the room's pets away when the scene left holds a pet, here the two
  adopted).

Evidence for the slot list: `tests/petz/native-case-slots.test.mjs` (11 tests: list
length, paging, gap closing with index and flag, history, SetSize, saved vector
round trip, arrows' input and drawing, and the real Case phases' input, run and
history); the existing Case, world admission, area save/restore, profile,
settings-save and cheat suites pass unchanged (273 tests). The production-page
check `tests/petz/check_browser_native_max_pets.py` (both runtimes, `--max 4`) now
makes its own pets in the Adoption Center: two Adopt Now rounds, adopting any
stray that walks into a slot and answering the Petz Care Alert. It pages
through the four slots with the arrows, puts one pet back and takes it out
again through the ready slot, shrinks the Case to its small size with the
arrows still beside the slots, goes to the Kitchen and back with every slot
pet, saves pets and reloads; `--max 2` checks that there is no list and no
arrows, and that after the second round only the two new pets hold slots. Gates with the key absent are exact: startup 60 updates
(60,574 draws, RNG 1424101048, display 4100639181) and the cat pair at 300
updates (666 frames, d5d1a79f, frequency md5 17b45424...); the cat pair with a
4-slot list switched on gives the same frames and frequencies.

Evidence for the raised limit: `tests/petz/native-case-slots.test.mjs` has
14 tests; the three new ones run the slot list at 1000 slots (one allocation of
998 references, the list growing one ready slot at a time, a page for every
slot, gaps closing across the list with roster indices and leaving flags, the
saved slot vector restoring every slot) and the real Case input paging through
100 slots one slot a press. On the production page
`tests/petz/check_browser_many_pets.py` takes 20 pets out in both runtimes (paging,
Go To trips, saving and reloading, a lower limit; see
[Many pets out](../testing/pets-together.md#many-pets-out)), and its measurement mode held 80
pets out in both runtimes (see
[what to expect](#what-to-expect-with-many-pets-out)). Every native
Close in those runs left no heap allocation or stack frame.

**A pet that loses its slot in a restore.** With
`PETZ_MAX_PETS` above 2, the restore of the Case slots on scene entry (Case
`+2e4`, `native-case-restored-objects.js`) first notes which pets hold slots.
After the original restore, each of those pets that lost its slot and is still
out takes the first free slot, in its old order, with its roster index. With 2
slots nothing changes. After Adopt Now the browser runs find no such pet
(above), so the rule matters only when a pet that lost its slot is still out.
`tests/petz/native-case-slots.test.mjs` covers the old order, no room for a fifth
pet, a slot pet whose row was emptied (it takes the first free slot, here its
own) and the two original slots unchanged. The max-pets check passes in both
runtimes with `--max 4` and `--max 2`, and the gates are exact.

### Pets in Playpen holds eight pets

*Port option: more pets out (`PETZ_MAX_PETS` above 2).* The settings save
writes the IDs of the pets out into "Pets in Playpen" (Shell `+348`, 16 bytes,
eight IDs). The original has no cap, because it can never have more than two
pets out; with more than eight pets out the loop would write past the field
into Shell `+358`. The port stops at eight IDs when the extra slots are on
(`native-application-settings-save.js`); with the key absent or 2 the original
loop runs unchanged. This is a deliberate deviation that only the port option
reaches. See
[More pets out](#more-pets-out-than-two-slots-port-addition-petz_max_pets).
Tests: `tests/petz/native-case-slots.test.mjs` and
`tests/petz/check_browser_native_max_pets.py`.
