# The Case and the Door

[Documentation](../../README.md) | [World](README.md)

How the carrying Case and the pet Door select, accept and ignore presses, and the pet actions aimed at them.

## Presses the Door ignores

`Sprite_Door::RunClicks` (`4e7510..4e76f1`, `native-door-update.js`) acts on a
press only when the Door is active (`+3c94`) and not held (`+21c`), the
cursor holds nothing (`66a094`), no sprite earlier in the update has taken
the cursor (`AlpoSprite::s_UserStop`, `66a0a4`: a pet or toy under it), the
cursor is inside the Door, the button went down in this update (Shell `+2da`
set, `+2db` clear) and the Door's filmstrip is idle. Only then does a press
inside the lock rectangle (`+3c78`) toggle the lock (`+3c66`, Shell `+3f2`),
or a press elsewhere open an unlocked Door. A press on the lock therefore
does nothing while the Door is still swinging, and goes to the pet while a
pet stands over the lock; a later press works. `lock_door` in
`tests/petz/check_browser_rehoming.py` repeats its press for that reason and, if
the lock never takes, reports which of these held.

## Presses the Case ignores

`Sprite_Case::RunClicks` (`4e17a0`, the input of `native-case-phases.js`)
first runs `AlpoSprite::RunClicks`, then handles its ten buttons only while
the cursor holds nothing (`66a094`) and `AlpoSprite::s_UserStop` (`66a0a4`) is
empty or the Case itself. Otherwise it lets go of every button that was down
(`+3d14 + 4i` back to 0) and acts on none. A pet takes `s_UserStop` in its own
input while the pointer is inside its bounds and on one of its balls
(`native-pet-update-phases.js`), and the world update empties it after every
frame (`native-world-update.js`). So a press on a Case button goes to a pet
that stands over the button, and a pet that comes over the button while it is
down ends the press without its action; a later press works, as for the Door
above. Seen in `tests/petz/check_browser_native_photo.py` on the main
thread: with the test male cat over the folded Case in the Circus,
the game received the camera press and its release (both button messages
recorded and sampled by the update) and opened no photo dialog. In another run
the fold button went down and came up without folding the Case while both
cats sat right behind its top row of buttons; what took that release was not
recorded. The photo check presses Case buttons through `press_until`
(`tests/petz/check_browser_native_goto.py`), which waits until no pet's bounds
cover the button and presses again when a pet covered it. Which sprites' input
runs before the Case's in an update was not traced.

A press the Case takes can also do nothing. `Sprite_Case::SetSize` (`4e2b90`)
does not fold the Case (size 2) while a pet of its slots is at its Door, in
states 13 to 16 (`+3d04`), for example the pet the game brings to the Door by
itself at the start while it waits behind the closed Door
([scene travel](scene-travel.md#scene-travel-go-to-1)). The fold button then goes down and
comes up as for a press the Case acts on, and the Case stays as it was. Whether
a pet was at the Door in the run above where the fold did nothing was not
recorded. The photo check folds the Case only once no pet of its slots is at the
Door, and repeats a fold the Case refused because one came to the Door.

## Door selection and opening

`native-door-selection.js` implements `4b79f0..4b7bf7`: two live Case-reference checks, case-insensitive Adoption Center exclusion when the Case is folded, recursive available-Door enumeration, shared-RNG selection and borrowed target return. In the Adoption Center, where the Toy Case is also present as a port addition, `NATIVE_ADMISSION_PRELUDE_PREDICATE` (`native-world-admission-prelude.js`) excludes the Toy Case's child Door (`Sprite_Case.field3dc4`), and the Case's Door and pet-slot buttons ignore clicks (`native-door-update.js`, `native-case-phases.js`). Shelter preview pets, walk-in strays and Rehome visiting pets therefore use only the Adoption Center's building Door (`Sprite_Adpt.field3d1c`) and can never enter or be dropped into the Toy Case. Early and exception cleanup clear vector storage only after a successful free; final normal cleanup preserves the original stored word. Native predicate-destructor failures execute base-reference cleanup before vector cleanup. Seven focused tests and complete-body/exception-table evidence cover these rules. The original test male cat Plan26 fixture exercises the selector and utility-point movement without semantic overrides.

Door opening (`4e7ce0..4e7e07`) preserves the film captured before state publication, reloads each later film after selecting its group name, captures the sound table before randomness, and reads each parent pointer once. Six focused tests include callback mutations and native failure cleanup. Full-body and original film-name pins pass; the combined opening, selection and existing entrance/exit-state suite passes40 tests.

## Door-entry plan and State13 connection

Plan26 EnterPetDoor (`559790..559c42`, descriptor `5bea88`) and State13 (`5075a0..507eec`, descriptor `5be158`) have complete source-backed bodies and default dispatch. The plan preserves the paired-pet WORD lookup, live matched registry reload, Door point calculations, action requests and manager phase transitions. Its inherited state request resets the native script stack before entering State13; the distance helper preserves wrapped DWORD products and unsigned square-root rounding.

State13 owns the actual Door snapshot, temporary predicate and retained Case/character references. It preserves the entry script packet, moving-door clipping, paired-pet handling, Door Host admission gate, source `-1` insertion index, Fudger changes and notification order. Normal reference retirement and native exception retirement remain distinct. Reused automatic spans retain the original vector/reference and predicate/sound overlap; host-contract failures retain diagnostic frames rather than pretending cleanup succeeded.

Ten focused Plan26 tests and thirteen State13 tests pass, with complete original body/EH/descriptor pins, the Door Host gate and all 32 breed bindings for the recovered inherited children. The original writable test male cat integration runs ten live updates, inserts Goal25 through the real GoalManager, and exercises Plan26 phase-boundary inputs 0, 1, 4, 5, 8, 11, 16 and 12. Phase8 enters State13 through the actual default state machine; Door selection, utility movement, script/action children and subsequent fixture disposal execute without semantic overrides. The final original-resource run passes with balanced automatic storage and the fixture's ownership/failure/retry checks. Explicit phase setup proves the connected children, not naturally timed completion of an arbitrary browser departure or paired-pet episode.

The next longer-play attempt again committed native Door departure and public readmission (ticks 419 and 427), then reached a locomotion target-speed dispatch boundary at tick 569 after 524 completed updates of the test male cat across two native actor owners. The original error did not identify the target class; diagnostics include its table and slot. Canonical Mouse, Door, Case, and Lair roots are verified to inherit `+0x27c -> 420b50`, the live binary64 load at `+3bd0`, and are admitted to that existing body. Twenty-five locomotion tests and nine original-source tests pass, including a constructed Mouse, signed zero, nonfinite values, and rejected copied identities. This is a source-backed dispatch extension; the specific previously rejected target awaits the next public run.

## Case kick and dog Case action selection

The two Case action branches reached during ordinary Snow Scene host updates
are implemented in `native-pet-state-locomotion.js`. The first,
`52684f..5269bd`, checks the pet's mapped ball against the Case's horizontally
inset bounds and original vertical bounds. It preserves the table captured
across ball mapping, requires an absolute heading greater than 75, and takes
the original 25-percent roll only after the action and species/scene gates.
Success selects action 62 and invokes Pet `+950`.

`native-pet-case-kick.js` implements the complete 851-byte `580560..5808b2`
body. It resets the action stack, adjusts the aim Fudger only in the original
heading bands, applies the Case impulse and selects its sound. An owning query
can then move one eligible Case child into the current Area, apply its random
impulse and mark it used. The six child-impulse draws retain their original
order. Actual intrusive references, the query vector and the 84-byte automatic
frame remain owned across resumable calls. Native exceptions follow the four
original cleanup states; vector retirement clears its pointer on exception,
while normal inline retirement leaves the original automatic pointer word.

The separate dog branch, `526a2d..526de3`, passes ball 10 directly, insets all
four bounds, and uses the original 60-percent threshold. Success constructs
Goal 57 at priority 99 with targets `(Case, Empty)` and parameters
`(464, 0, 0)`, then publishes it through the live GoalManager. The original
by-value references and goal token occupy the recovered argument and State 4
storage. A suspended insertion retains those owners; completion or a native
exception retires them without replaying the caller.

A focused port failure in this dog branch is corrected. The
earlier Case overlap/avoidance and later dog check use the same original
`ESP+44` reference (`5256e6`, `5257b8`, `526a2d`; port automatic storage +34).
The dog branch created a second JavaScript view of that address. Its native
self-pointer resolved to the earlier view, so the link helper treated it as
already linked and cleared the local target. The global Case stayed live;
the null-global watcher therefore had nothing to report. This is the same
projection-identity failure mechanism previously fixed in Editor placement
retries, at a separate call site.

The routine reserves one 16-byte +34 view and reuses it, with pointer
markings scoped to the native reference lifetime. No shared-memory behavior,
RNG draw, fallback or original action gate changes. The regression executes
both overlap and dog checks in one State 4 frame, which fails at the
`rect=virtual(r.fieldc,0x28)` line when the Case reference is reused, and publishes
Goal 57 with balanced references and automatic storage.
A worker session of 8,896 Snow Scene updates with the saved male cat (B+W Shorthair),
the saved male dog (Scottie) and a naturally visiting Sheepdog executes the
dog Case-read branch 34 times without
a null target. Real Case pickup/return, carrying, calling, Cheese placement
and petting precede a public Close with zero tracked owners. The run uses
public toy unlocking and ordinary RNG/time. This validates the reference
path during sustained play, not every Snow behavior or a performance target.
See [the regression and soak](../testing/goals-plans-and-states.md#locomotion-case-reference-reuse).

Component tests: `tests/petz/native-pet-case-kick.test.mjs` and
`tests/petz/native-pet-state-locomotion.test.mjs`;
`tests/petz/test_native_pet_case_kick.py` pins the complete helper, both selection
branches, Pet virtual slots and typed exception tables. They do not establish
complete locomotion or every autonomous
Case interaction.

## Bugs

- [Custom Case colors obscure pet icons](bugs/port/custom-case-colors-obscure-pet-icons.md)
- [Pet paging arrows stay blue on a custom Case background](bugs/port/case-paging-arrow-colors.md)
- [Case buttons overlap the custom skin frame](bugs/port/case-buttons-overlap-custom-skin-frame.md)
- [The Case takes a Hermit Crab it cannot show, and the game crashes](bugs/original/case-takes-a-hermit-crab-and-crashes.md) (original game): The Case accepts a Hermit Crab it cannot show, and pressing its row crashes the game.
- [Carrying Case destruction loses downloaded thumbnails](bugs/original/case-destruction-loses-its-thumbnails.md) (original game): The Case's destructor frees the thumbnail array but not the thumbnails.
- [A pet in front of the suitcase stops the slider drag](bugs/original/pet-in-front-of-the-case-stops-the-slider-drag.md) (original game): A pet in front of the Case claims the click and ends a slider drag.
- [A press on the Wild West pump handle also presses the Case behind it](bugs/original/pump-handle-press-also-presses-the-case.md) (original game): The pump handle does not claim the pointer, so a press also reaches the Case.
- [Toys held by the Case are destroyed](bugs/original/cleanup-destroys-toys-held-by-the-case.md) (original game): Cleanup deletes the toys resting on the Case without giving them a row.
- [Pet missing after Case admission and Temple travel](bugs/port/pet-missing-after-case-admission-and-temple-travel.md) (port): A check took a pet waiting at the closed Case Door as admitted; travel put it back in the Case.
- [A press on the name tag of a pet that was out stopped the game](bugs/port/case-name-tag-press-stopped-the-game.md) (port): The Case input called two world services that were never written.
