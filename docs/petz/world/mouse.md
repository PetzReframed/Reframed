# The Mouse

[Documentation](../../README.md) | [World](README.md)

The Mouse that lives in the mousehole: its update, states, targets, contact with pets and what the original code asks of it when a pet holds or throws it.

## Family Room mouse update

Mouse Host phases include input (`4cb680..4cb841`), inherited history,
and update (`4cb850..4cba6d`). Update preserves the Case bounds checks,
relative-order reference, hidden-mouse depth, four live trait updates, both
state machines, and inherited held-sprite positioning. The two temporary Case
references use their distinct original retirement sequences. The shared state
update (`48fd00..48fd0e`) captures its table between the two flag reads.

Six focused update regressions cover relative-order ownership, hidden depth,
grab-state dispatch, captured state reads, trait-storage replacement, and
native exception cleanup.
Eight existing idle-state tests and original body/slot evidence checks pass.
These checks do not establish all Mouse behaviors or sustained Family Room
play. Mouse physics (`4cb610..4cb631`) runs only in state 7 when the original
center-plus-100 floor test succeeds; ordinary states skip base physics.
Tests cover the exact boundary, mutable floor arguments, and nested native
exception cleanup. Non-null debugging sliders remain an explicit child boundary.

What an idle Mouse's update costs, and why no part of it is left out while the Mouse is off screen, is in
[the idle Mouse's update](../performance/update-cost-pets-and-dispatch.md#the-idle-mouses-update).

## Mouse ownership and trait changes

Mouse scalar deletion `4caee0/4caf10` retires its LnZ object, allocated state
machine, two utility sprites, five references, four traits, embedded state
machine and Character/Alpo resources before its displaced head and allocation.
The nine native unwind states distinguish body-owned objects from constructed
members. Six focused tests use real constructed owners, callback replacement,
trait failures and the slider-window path; three source checks pin complete
bodies, virtual slots, unwind metadata and imported window APIs.

The optional slider pointer shares the Mouse allocation at `+3d58`. Its
`4dcb70` destructor saves the original iconic-state value and normal placement,
destroys the live window and decrements the existing slider counter. The full
slider UI and non-null production slider path remain separate integration work.

Mouse idle Trait calls use the shared biorhythm implementation, including
increase `45b6a0` and decrease `45b6c0`. Both capture the current value before
the setter table, preserve DWORD arithmetic and use the original bounded
setter. Twenty-four combined Mouse idle/biorhythm tests cover these paths;
complete wrapper bytes are pinned by the biorhythm source checks.

## Mouse activity and proximity gates

Mouse activity `52de50` evaluates the live scene, mode, Shell, peer Mouse and
elapsed-time restrictions in original order. A prior rejection does not skip
the time sample or later gates. Scene receivers are captured once per virtual
call; subsequent gates reread the actor mode. The companion reference helper
`4cc220` returns the actual first or second Mouse reference. Five component
tests and complete original-body evidence cover these paths.

Port addition: Scene > Disable Cockroaches
([the Scene menu](../interface/scene-menu.md#disable-cockroaches)) sets the same gate for a
Cockroach that a room without cockroaches sets, after the original gates are
evaluated in their order. The two outer states that read Mouse Holes Closed
(slots `450` and `44c`) read the switch the same way for a Cockroach, so one
that is out turns back home. A Mouse is not affected.

Mouse proximity `52cb60` queries all eligible pets when given a null target,
preserves the two live cursor reads for cursor exclusion, and releases borrowed
candidate storage through the original exception states. Its `52ccd0` child
uses inherited relative points, signed DWORD squared-distance overflow,
original distance rounding and the live trait-derived integer threshold.
Six component tests include real Mouse geometry, complete candidate iteration,
cursor replacement, distance boundaries and native failure cleanup; original
body, interpolation and unwind-table checks provide source evidence.

The trait threshold `4caeb0` reads the captured trait row and compares its signed
value against 50. It shares the trait mapping module, whose tests also preserve
binary64 percentage mapping and truncation. These helpers support the extended
public-page gameplay scenario; broader Mouse state and interaction coverage
remains separate from their component verification.

## Mouse pet proximity and object collision

Mouse `+48c` (`52cdc0..52cfd8`) uses the original pet snapshot query, captured origin and live candidate reads. It preserves the strict initial trait threshold of 90, inclusive distance 200 and peer-trait threshold 20, low-byte virtual results, and two separate live trait-half checks. Squared distance wraps as a signed DWORD before square root and original rounding; an overflowing negative square therefore retains the original unordered-result behavior. Random selection precedes capture of the trait owner used for the final setter. Seven focused tests cover threshold boundaries, callback replacement, scratch aliases, normal resource balance and native exception cleanup. The vector's exception destructor clears its pointer after successful free; the inlined normal free does not.

Mouse `+4a8` (`52e200..52e471`) owns a reference-vector query and processes strict rectangle overlaps. State 2 insets the Mouse rectangle by 15; other states use 10. The body excludes the current target, held objects, adjective-8 values at least 100 and objects without a real Area attachment. It captures heading before the original distance and angle random calls, applies the recovered fixed-point translation, and conditionally invokes the object's use virtual. Five focused tests cover the inset boundary, low-byte gates, actual translation, target replacement and native versus host failure ownership. Complete original bodies, virtual-table entries and unwind children are pinned for both helpers. State-machine integration and longer public-page execution remain separate validation steps.

## Mouse target selection

Mouse target selection (`+49c`, `52d350..52dda9`) executes the original ordered adjective searches: `(7,0,7)`, `(12,1,2)`, `(2,0,16)`, then `(0,0,6)`, with the original species gates. It captures each query count, tests a random candidate before scanning, reloads vector entries after callbacks, and retains the random candidate through a real intrusive reference. The final fallback returns the actual Case or cursor. Borrowed candidate arrays and all three-column predicate owners are destroyed in source order; the final vector pointer is cleared only after successful free. Native exceptions unwind completed owners; host contract errors preserve their reached prefix.

Selection tests cover all four categories, real Mouse geometry, actual Case reference ownership, random and linear order, resource balance, and free-failure publication. The complete selection body and both local wrappers are pinned against the original executable. The predicate's constructor reuses the canonical heap receiver at the original predicate stack location, so reconstructed self-links compare correctly; a direct reconstruction regression and the predicate tests cover this.

Canonical Mouse dispatch reaches the inherited relative-point/horizon and Case-awareness bodies (`+318`, `+348`, `+34c`, `+350`, `+364`, `+368`), which use the recovered geometry and real Area/Case owners. Trait mapping `4cc2f0` preserves signed DWORD endpoint arithmetic, binary64 multiplication, and FTOL truncation; an independent x87 probe confirms the original 53-bit precision behavior, including the 29-percent and 58-percent truncation cases. Mouse idle composes these bodies with the separate activity and proximity helpers described above. The public persistence scenario reaches this selection in ordinary play; its results are in [long public persistence scenarios](../engine/saving.md#long-public-persistence-scenarios).

A pet's preferred target (`52fe20`) casts remembered identities to AlpoSprite;
MouseSprite (`5b7124`: MouseSprite, CharacterSprite, AlpoSprite) qualifies, so a
saved cat that remembers a Family Room Mouse keeps that target
(`tests/petz/native-personality-preferred-target.test.mjs`,
`test_native_personality_preferred_target.py`). In a Node run with the startup
Mice, the saved test male cat takes Goal 47 (`investigateSprite`) at 99 toward
a Mouse out of its hole; no catch was seen in 2,000 updates.

## Mouse active state

Embedded Mouse state 2 (`52b770`) follows the actual Utility target on entry,
update and leave. Entry resets its counters, transfers scene membership,
retains the current Case when applicable, clears contact references and selects
stored actions or the outer state transition. Cockroach entry preserves the
original banner row and updates all three live Mouse references.

Updates retain the original activity and proximity gates, counter-10 collision
call, shared random delays, trait reads, layered action selection and script
completion handling. The state is connected to the native Mouse state machine.
Ten focused tests cover these branches, original callback capture order,
Case-reference failure cleanup and the default Utility/Shell geometry path.
Complete original-body, child-slot and exception-table checks supplement them.
Mouse target-deletion notification also uses the recovered target selector;
a regression verifies real cursor fallback retention and temporary cleanup.

## Mouse navigation state

Embedded Mouse state 3 (`52be40..52c563`) selects the original ordinary,
food and host actions, builds a borrowed Pet candidate vector, combines
avoidance with target attraction, and updates the heading Fudger. It preserves
the captured heading when steering is zero, signed DWORD vector arithmetic,
the original trait thresholds and random-call order, target references,
arrival transitions and completion-time script/collision sequence.

The state uses recovered `+490` steering and `+498` arrival geometry, including
actual relative points, ball-9 focus geometry, fixed-point trigonometry and
strict overlap bounds. Twelve state tests and six geometry tests cover these
paths, callback capture order, native exception ownership and real Mouse
geometry. Complete original bodies, table slots, initialization constants and
unwind maps are pinned separately. The state is connected to the native Mouse
state machine.

## Mouse target interaction and waiting states

Embedded state 4 (`52c570..52ca0c`) tests proximity and arrival before handling
its target. It uses ball-10 geometry, expanded target bounds, the original
species/angle/adjective gates and retained target changes. Pickup requests,
cursor release, layered actions and trait-driven retries preserve native call
order. Trait 2 is captured before the shared random draw; the later Trait 3
chance uses the Mouse table captured before reading that trait.

State 5 (`52ca10..52cb02`) clears and restores gaze, selects the original
waiting actions and returns to navigation on proximity or completion. State 8
(`52cb10..52cb55`) observes the live contact after playback and either continues
action 33 or enters release state 7. All three bodies are connected to the
native state machine. Twelve focused tests cover geometry/resource capture,
target ownership, cursor release, trait/RNG capture and failure prefixes;
complete original bodies and child slots are pinned. Target-specific container
virtuals and complete pickup/carry behavior retain their separate integration
boundaries.

## Mouse contact and release

Embedded state 6 (`4cbde0..4cc0a0`) queues the contact's signed original ID,
adjusts the original trait and cursor state, and applies heading drift using
the RNG import captured at entry. Pet contacts use the original counter/random
threshold; cursor release checks live button state before changing state. While
contact continues, actual ball-15 geometry aligns the Mouse rectangle to the
live Shell coordinates in the original read and publication order.

State 7 (`4cc0b0..4cc1ff`) detaches the contact reference, queues opcode 62,
clears drift and uses support probe `+438` (`4cb640`) to choose continued action
or release animation. Script completion returns to the allocated outer state
machine when appropriate. Twelve focused tests cover captured RNG and trait
owners, real reference unlinking, native script storage, midpoint/support
geometry, Shell coordinate capture and native exception ownership. Complete
bodies, virtual slots and direct child calls are pinned. All eight embedded
Mouse state bodies are connected; this component coverage does not establish
all Mouse interactions through the public browser UI.

The inherited Mouse pickup body also executes the shared attachment pipeline:
actual traits, reciprocal references, retained BallState data, dirty regions and
transfer into its embedded Host. A constructed Mouse-to-Mouse regression covers
that composition and blocked embedded states, alongside original slot evidence.

The inherited ShiftSprite update (`+108`, `47f4a0..47f50d`) recognizes the
canonical Mouse root in the reconstructed callback dispatcher. A carried sprite
at `+330c`, with nonnegative `+3310`, uses the owner's original hold-point `+3c`
and the captured child's `+10c` placement callback. The held-region path keeps
the original captured tables and reloads `+32fc` after `+48` before forwarding
`+44`. Unknown or copied table identities are not admitted. Without this
dispatch a Mouse that carries a sprite stops the game at
`invokeNativeShiftSpriteUpdateVirtual`; the original Mouse
carry decisions and geometry are unchanged. Runtime regressions include a constructed
Mouse carrying another Mouse through actual `+108`, exact child positioning and
a nonempty held dirty-region merge. Original-source checks pin the Mouse
slots, complete 110-byte update and 23-byte placement wrapper, and captured/live
read order.

The same explicitly arranged carrying fixture also passes through the real
browser host/module-worker transport with isolated Application loading wrappers.
It produces child rectangle `[118,80,158,140]`, two held dirty-region rows and
zero automatic frames. A second fresh context removes only canonical Mouse
admission from the served module response and reproduces the missing
`invokeNativeShiftSpriteUpdateVirtual` error. This is a targeted constructed-worker regression;
natural carrying is evaluated separately below.

A separate public worker check enters Family Room through the real Go To menu
with an empty adopted roster and completes 1,801 further Application ticks
(66 to 1,867). The passive observer, installed before travel, records 18,211
Mouse phase-8 dispatches across five actors. Every before/after `+330c`
observation is null; no eligible carrying update is observed. The run ends
without browser or worker faults, automatic frames, paint owners or display
leases. This establishes the
bounded empty-roster session, not reproduction of the carrying branch.
The commands are in [testing](../testing/rooms-kitchen-and-family-room.md#mouse-carrying-and-sustained-family-room-checks).

## Native spatial playback on shared Mouse owners

Heap-backed stack playback dispatches the existing spatial command implementation directly. Original opcode `0x40000010` resolves the actual signed sprite selector and links the live target at ScriptSprite `+3358`; `0x4000000c` detaches that same reference, and `0x40000008` yields only after consuming its frame and blend operands. The constructor and shared reference dispatcher use one canonical `5aa8d0` identity, with original link, unlink, deleting destructor and release slots pinned. Unknown tables still stop after the original assignment prefix.

Five component tests use constructed Mouse and Cursor owners, real registry and stack storage, live intrusive links, and automatic-frame accounting. Related construction and input regressions and original command and table evidence accompany them. The opt-in original-resource main-runtime contact check completes actual Host input through State6, including swing/Fudger work, cursor and target references, ball15 alignment, and balanced automatic frames. Its recorded example changes trait 1 from 31 to 81 (entry increment 45 plus completion increment 5), with drift -4 and ball 15 at (165, 308). The playback observer delegates each original call once: entry enables Aim, then actual ACTIONDONE disables it again; the test does not assume that the entry flag remains unchanged after script execution. The public save and reload of that check is described in the next section. Diagnostic browser scans honor Oberon's actual `actorCount`, rather than dereferencing unused capacity entries.

## Main-runtime Mouse contact and persistent reload

The opt-in contact variant (`PETZ_APPLICATION_MOUSE_CONTACT=1`) moves the real page pointer away from the Case/lair, waits for a naturally eligible Mouse, then exercises controlled Shell input through the actual Host input dispatcher. It neither forces Mouse state nor substitutes script, pose or learning callbacks. The observed State6 entry changes trait 1 from 30 to 80 (45 plus the original completion increment 5), uses drift -3, aligns ball 15 to (778, 308), and owns the real holder/contact/cursor-target references. A delegating playback observer verifies entry Aim enable followed by original ACTIONDONE disable. Subsequent shared-world updates execute the inherited grabbed-position body and release normally.

That run records 167 completed updates of the test male cat across 168 world updates (application tick 202), then public Save, complete fresh-owner reload, independent editor validation, and exact same-profile page reload/readmission without reimport. Its 59,148-byte head is `5c1a3a4791e4da4bd9004def89851146427891fb896cf370bc9ff86659655158`; gameplay requests, errors, automatic frames and display leases are zero. This is an original-resource Host-input integration inside the public runtime, not a claim that the controlled Shell input was a public page click.

The reached defaults reuse original bodies: Mouse `+1a0` dispatches inherited Alpo grabbed placement, its hold/center children retain actual dirty/clip behavior, and cursor notifications read the existing Empty singleton (`4eace0`) before broadcasting `4cefd0(event,Empty,capturedCursor,0)`. Ten cursor tests include real persistent event insertion and reference retirement; eleven grabbed/hold tests include constructed Mouse geometry. Original bodies, slots and HTTP imports are pinned. Personality known-target learning reuses existing `530170` rather than duplicating it; canonical non-Pet queries share the verified type bodies. Seventeen personality tests include learning a constructed Mouse's class identity 300 into real relationship vectors, deduplicating another sighting and preserving unknown-table rejection. The application-update timing observer reported no samples on this production composition; no runtime timing claim is inferred from that absence.

## A thrown Mouse's physics slots

The Alpo update (`native-pet-update.js`) asks `+2bc` of every physical sprite
that nothing holds. In 573 of the 612 AlpoSprite classes `+2bc` is Alpo
DoPhysics `4a9400`, which runs the current Area's `+a4` and through it the
sprite's `+2c0`, DoDefaultPhysics `4a9ac0`. The Auto-Rolling Ball and Red Toy
Car modules call the same base. CharacterSprite, PetSprite, CatSprite, DogSprite
and the 32 breed classes keep the RET `405ce0`. MouseSprite (EXE `5b7124`) is
the only class with its own EXE `+2bc`: MouseSprite::DoPhysics `4cb610` runs
`4a9400` only in state 7 (`+3d04`, falling after a throw) and while `+438`
says the floor is more than 100 pixels below its draw point. So every other
class reaches DoDefaultPhysics on every physical update, and a missing slot
shows as soon as it is placed. The Mouse reaches it only when it is thrown.

DoDefaultPhysics `4a9ac0..4ac658` makes 49 virtual calls on sprites. The
receiver is asked for `+28`, `+2c`, `+34`, `+18c`, `+1b4`, `+1d4`, `+228` and
`+2a8`, and each collision candidate for `+18c`, `+27c` and `+30`. Area calls
(`+ac`, `+c0`, `+d8`, `+f0`) and the ledge reference destructor (`+8`) are the
rest. In all 612 classes `+28`, `+30`, `+34`, `+18c`, `+1b4`, `+1d4` GetDropped
`420740` (it asks `+21c`), `+21c` GetGrabbing `420960` and `+228` GetGrabRect
`420970` (the grab rectangle `+3bb0`, or `+28` when it is empty) are one body
each. `+2c` is SetDrawRect `4a8040` everywhere except CursorSprite (`4ba8c0`),
and `+27c` is GetSpeed `420b50` except the Flowers butterfly, the Surprise
bubble and the Red Toy Car. `+2a8` varies by class. Of the classes that can run
DoDefaultPhysics, only MouseSprite keeps `519180` (RET 8) there.

Pet locomotion independently queries its target's +27c speed. Its dispatcher
admits that query for the authenticated Family Room background,
foreground, weather and fire roots (6a14, 6d80, 66a0 and 70c4). Their original
module thunks all reach AlpoSprite::GetSpeed 420b50, reading the float64 at
+3bd0. This preserves the stored value rather than assuming scenery speed
is zero; other slots and unknown tables remain rejected. The missing
admission caused the reported target-speed failure on the Fire
background actor (6a14), distinct from the separate flame actor (70c4).
See [the regression scope](../testing/rooms-kitchen-and-family-room.md#family-room-scenery-speed-during-pet-locomotion).

The physics dispatcher (`native-alpo-physics.js`) answered `+28`, `+2c`, `+30`,
`+18c`, `+1b4`, `+27c` and `+2c0` for every table it accepts, and the Mouse's
own `+2bc`, `+34`, `+368` and `+438`. An earlier dispatcher sent `+1d4`, `+21c`
and `+228` on to the class routes. Only the starter, Family Room and
adoption-ball toys, picture frames, the Enchanted Box, the Case and the
Haunted Mansion props answered them. The Mouse, the Heart, the Door, utility
sprites, the Banner, the adoption sprite, footprints and the Family Room
scenery had no route (tested). By reading the dispatch, the Nursery and other
Kitchen props had none either. Physics
answers `+1d4`, `+21c` and `+228` itself for every table it accepts, and the
Mouse's `+2a8` (the landing event) as RET 8. Cloned tables still stop at the
unknown boundary.

Still unrouted in physics: `+34` and `+2a8` of the Heart, the Door, utility
sprites, the Banner, the adoption sprite and footprints. They are built
non-physical (`+3669` = 0) and the port never makes them physical. Physics asks
`+34` only of a sprite that is off screen and at rest, and `+2a8` only after a
landing.

Tests: `tests/petz/native-mouse-throw-original.test.mjs` uses a male cat the test
adopts in code, with the Family Room Mice. The player closes the open Case, which covers
the floor where the Mouse lands. The test waits for a Mouse out of its hole, then
presses on it, lifts it, flings it sideways and lets go, twice. The Mouse falls
in state 7 and lands. `tests/petz/native-alpo-physics-slots.test.mjs` checks the grab slots of every
EXE table physics accepts, a module toy and the Family Room scenery, the
Mouse's RET 8 landing event and the cloned-table boundary.
`tests/petz/test_native_alpo_physics_slots.py` pins the DoDefaultPhysics call
multiset, the bodies and the 612-class slot audit.
`tests/petz/check_browser_native_mouse_throw.py` is the real-pointer check on the
production page. It passes in both runtimes: the Mouse falls in state 7 for
about 12 updates, then lands.

## A Mouse a pet takes from the hand

- While the player holds a Mouse, its holder (`+3c38`) is the cursor and it
  stays in its Area. Every AlpoSprite::RunClicks (`4a7070`) also copies the
  holder into the last-holder reference (`+3c3c`, value `+3c48`).
- A pet can pounce on what the hand holds (Plan 83 `snagHangFromSprite`).
  CharacterSprite::IsSafeToAttachSprite (`4b6b10`) refuses a target the
  cursor holds except in State 33 (SnagPouncing). State 34 (SnagHanging,
  `4f75b0`) ends by taking the target with AttachSprite (`+394`, `4b6c90`,
  the same body for the pets, CharacterSprite and MouseSprite). For a Mouse,
  AttachSprite sets its second trait to 100 and puts it on the mouth ball
  (`+fc`). Only then does it move the Mouse into the pet's Host through
  `4cdf00`, so the Mouse is already drawn in the mouth while the scene change
  runs.
- Removing the Mouse from its Area calls its `+200`, and adding it to the
  pet's Host calls its `+1fc`. MouseSprite (`5b7124`) keeps AlpoSprite's
  RemInHostExtraCode `4a7ef0` and AddInHostExtraCode `4a7e70` there, as the
  pets do. With a holder (or a last holder) the two bodies post event 0 (or 1)
  to all pets (`4cefd0`), but only when the host is the Case's Host. Leaving
  an Area or entering a pet does nothing. A Mouse nobody has held has empty
  references, and both bodies return at once.

Evidence: `tests/petz/test_native_toy_scene_membership.py` pins both MouseSprite
slots (`test_breed_host_thunks_and_mouse_notifications`,
`test_held_alpo_generic_classes_keep_added_and_removed`) and both bodies.
`tests/petz/native-pet-takes-held-mouse.test.mjs` builds an Area, a Mouse held by
the cursor and a carrier, then runs the ported `+394`. It checks the move into
the carrier, that no event is posted outside the Case, and that event 0 is
posted when the host left is the Case's. The carrier is a constructed
MouseSprite, which has the same `+394` body as a pet.

Limits: the crash was not reproduced on the page, and a pet snagging a held
Mouse has not been observed there. The other classes behind the same boundary
(the Case, Lair, Hart, banner, cursor, footprints, weather and adoption
sprites, among others) were not checked for a reachable holder.

## A Mouse as the target of a pet's state

Found during an unrelated browser check (main runtime, Family
Room, two adopted pets loose, no player action involved): the game stopped with
"Native Pet action state requires invokeUnknownNativePetActionStateVirtual
(slot0x2a8, EXE:0x5b7124)". The stack runs from the pet state dispatch into the
action state's event 8.

- The action state (State 1, StateMetascript `504250`; State 12,
  StateSleepWalk `527cd0`, has the same body) plays the action's script and
  acts on the action's target (`+4b1c`) when the script cues an event. Event 6
  bats a target that is not a pet (`+4b2c +10` false): SetSpeed
  `rand2(5,20)`, SetAngle of the mirrored heading, then `+274(pet)` (State 12:
  only `+274(pet)`). Event 8 calls `+2a8(2,-1)`, then `+274(pet)` unless
  adjective 7 is 12. Event 9 calls `+2a8(8,-1)`. The reported call is event 8's
  `+2a8` on a Mouse.
- A Mouse becomes such a target when a pet investigates it. A cat takes Goal 47
  (`investigateSprite`) toward a Mouse out of its hole; its Plan 42 (and Plan 96
  `swatSprite`) request actions in State 1 on that target. Which action cued
  event 8 in the failed run is not known.
- MouseSprite (`5b7124`) keeps the AlpoSprite bodies at the slots a pet's
  states use on their target: `+c` GetIsChrz `4cfdb0` (true), `+10` `4b2670`
  (not a pet), `+18c` GetAdjValue `4206c0`, `+38` SetDrawPoint `4a80a0`, `+220`
  SetGrabbing `4a86e0`, `+274` SetUsed `4a88f0`, `+280` SetSpeed `420b60`,
  `+288` SetAngle `420b80` and `+298` SetVelocity `4a89e0`. Its `+2a8` is
  `519180`, the pets' PlayFoleySound, whose whole body is RET 8: a Mouse makes
  no Foley sound. The cursor, the Banner, the adoption Door, footprints, the
  Heart and the Lair keep AlpoSprite's PlayFoleySound `4a8ce0` there instead.
- On a Mouse, SetUsed finds no `UsedA` filmstrip (`+3c24` is empty). It calls
  SetGrabbing(0, pet), which clears the holder and leaves the pet pending
  (`+3c4c`), and at speed 30 or more it calls `+2a8(1,-1)` again (RET 8).
  SetSpeed and SetAngle store doubles at `+3bd0` and `+3bd8`.

The port routed these slots for pets, toys, garments, the Case and utility
sprites, but several pet states had no MouseSprite route and stopped at their
unknown-slot boundary. The audit read each state that calls a virtual on its
target or held sprite and compared the calls with MouseSprite's table:

| State (port module) | Calls on the target | Mouse |
|---|---|---|
| Action, States 1 and 12 (`native-pet-state-action.js`) | `+2a8`, `+274` (events 8 and 9; State 12 event 6) | routed (stopped before) |
| Action, State 1 event 6 | `+280`, `+288`, `+274` | routed (stopped before) |
| Action, events 8, 10 and 11 | `+18c` | routed (social objects list MouseSprite) |
| Action, events 6 and 18 on `+4b2c` | `+10` | routed (false: a Mouse is batted) |
| Action, exit | `+6c` on `+4acc` | unreachable: `+4acc` holds only the dug dirt |
| Pouncing, State 32 | `+274` | routed (bounce dock) |
| SnagPouncing, State 33 | none | — |
| SnagHanging, State 34 | `+18c(8)`, `+274` | routed |
| CatStalking, State 31 | `+18c(12)` | routed |
| BlendDock, State 18 (`native-pet-state-pickup.js`) | `+274` | routed (stopped before) |
| BlendDock, State 18 | `+18c(1)` | unreachable: only for a pet target |
| PickUpSprite, State 24 | `+18c(8)`, `+38`, `+c`, `+274` | routed (each stopped before) |
| DropSprite, State 25 | none | — |
| Toss catch, State 81 | `+274` | routed (stopped before) |
| playFetch catch, State 20 | `+274` | routed (stopped before) |
| playFetch drop, State 26 | `+298` on the held sprite | routed (stopped before) |
| LeanOnLedge, State 29 | `+274` | routed (stopped before) |
| Nip, State 77 | `+10` on the held sprite | routed |
| Swatting, State 62 | `+18c(0)`, `+260` | routed |
| Swatting, State 62 | `+298`, `+274`, `+2a8` | unreachable: the body stops unless adjective 0 is 6, and a Mouse's is 0 (MouseSprite::Init `4cb110` calls InitAlpoSprite `4a6e00` with type 0) |
| Cat fight response, State 83 | `+274` on a nearby object | unreachable: its candidates (`+384`) need adjective 0 = 6 |
| Basket states (dropped in basket 17, enter 39, in basket 40 to 42) | `+220`, `+248`, `+24c`, `+274` | unreachable: the target is a basket, and MouseSprite's basket tests are false |
| Eat, State 37 | `+18c`, `+250`, `+254`, `+25c` | unreachable: see below |
| Steal, State 57 | `+274` on the stolen sprite | routed (stopped before) |
| defendToy, Plan 20 (TugOfWarWithSprite1 `4f57b0`) | `+18c(5)` on the stolen sprite | routed (stopped before) |
| Tug, State 59, and the tug ends (States 56, 58, 60) | `+18c(5)`, `+38`, `+224` | routed (stopped before) |
| Tug, State 59 | `+f8`; State 58's `+110` | unreachable: only when adjective 5 is 100, and a Mouse's is −1 |

"Routed (stopped before)" rows reach the recovered bodies: SetUsed through
`native-toy-use.js` with SetGrabbing (`setNativeAlpoHolder`) and the RET 8
`+2a8`, SetSpeed and SetAngle through the pickup attachment, SetVelocity through
`setNativeAlpoVelocity`, GetAdjValue as a read, SetDrawPoint through
`native-alpo-draw-point.js`, AttachedToGrabbing `4a88b0` through
`native-toy-update-virtuals.js` (it serves every drawn frame actor), and
GetIsChrz as true.

**Eating a Mouse is unreachable in the original.** State 37 is entered only through Pet `+680`
(EatDrinkFromBowl1 `4f41c0`), which only Plan 24 calls. Only GoalEat::Execute
(`53c5f0`) chooses Plan 24, and only when Pet `+900` GetIsEatableSizeObject
(`57e500`, called at `53c79f`) holds: the target's adjective 2 is 5, or 31 with
its `+260`. MouseSprite::Init (`4cb110`) sets adjectives 0, 1, 8, 9, 10 and 36
only, so a Mouse keeps the constructor's −1 at adjective 2. GoalEat::Filter
(`53c040`) also refuses it as supplied food (adjective 12 at most 50,
`53c1ad`), and the automatic food search (`4fef80`) asks for adjective 12 of 50
or more. A pet that eats something it holds goes through PlanEatCapturedSprite
and StatePickUpSprite, where a Mouse's GetIsChrz clears the ingest flag.
With [Cats eat mice](../pets/cats-eat-mice.md#cats-eat-mice-port-addition-deliberate-deviation-off-by-default)
on, the eat goal's food tests accept a Mouse for a lively cat, which then eats
a Mouse it has caught through Plan 23, State 24 and State 36 (not State 37).

**Tugging over a Mouse is reachable two ways, and both are routed.** Neither
path tests the sprite's class; the filters refuse only adjective 0 of 4 or 5,
and a Mouse's is 0.
- The player tugs: a dog holding a sprite on its mouth ball (ball 3) enters
  State 59 when the player presses and holds on that sprite
  (HandleUserTugging `51e910`: the held sprite is not a pet, the pet's
  adjective 1 is not 0, its host is not physical, two trait rolls). A puppy
  carrying a Mouse is enough. State 59 then calls the Mouse's `+38` to keep it
  on the mouth, and when the tug breaks `+224` AttachedToGrabbing (the cursor
  takes it) and `+18c(5)`.
- Two dogs: GoalStealToy::Filter (`54dcb0`) lets a dog take what another pet
  holds (`+340`) while that pet's current goal is chewOnSprite (registry 15)
  or tugOnSprite (103). State 57 attaches it, calls its `+274(thief)` and posts
  event 42 to the victim. GoalDefendToy::Filter (`53b870`) answers event 42 for
  a dog; Plan 20 reads the stolen sprite's `+18c(5)` and enters State 59 against
  the thief. A Mouse held during a chew goal qualifies; this was read from the
  filters, not observed.

The cursor, the Banner, the adoption Door, footprints, the Heart and the Lair
hold Sprite_Util's bodies at every slot the action state calls on its target
(`+18c` `4206c0`, `+2ac` `4a9320`, `+274` `4a88f0`, `+2a8` PlayFoleySound
`4a8ce0`, `+220`, `+280`, `+288`; PlayFoleySound itself asks only `+2ac` and
`+18c`). The action state's utility-sprite branch admits these six EXE
tables, so events 6, 8 and 9 on them play the Alpo event sound and SetUsed as
for Sprite_Util. No action cueing these events on them has been seen. As for
Sprite_Util, SetUsed's own `+2a8` (at speed 30 or more) still stops at the
boundary.

Evidence: `tests/petz/test_native_pet_mouse_target_states.py` pins MouseSprite's
slots and the small bodies; `tests/petz/test_native_pet_state_action.py` pins the
event 8 call site. `tests/petz/native-pet-mouse-target-states.test.mjs` builds a
Mouse with the port's own construction and runs each state against it: the
action state's events 6, 8 and 9 (State 1) and event 6 (State 12), State 18,
State 24 (both branches), State 81, the State 20, 26 and 29 dispatch, the
steal (State 57), Plan 20's TugOfWarWithSprite1, the player's tug in State 59
and the State 59 and tug-end dispatch. A constructed Banner runs events 8 and 9
through the utility-sprite branch. Before the routes, every test stopped at its
boundary; the first stopped with the reported message. The Python test also
pins the eat gates (`53c79f`, `57e500`, `53c1ad`), the Mouse's initial
adjectives and the six classes' shared slots.

Limits: the failure was not reproduced on the page or in a Node run. A
4,000-update Node run with the saved test male cat and the Family Room Mice saw
Goal 47 toward a Mouse but no action-state event on it. The pickup, toss,
playFetch, steal and tug states were not seen with a Mouse; their reachability
is read from the plans and filters, not observed.

## Bugs

- [A thrown Mouse stopped the game](bugs/port/a-thrown-mouse-stopped-the-game.md) (port): A falling Mouse's physics slot had no route.
- [A pet taking a Mouse from the hand stopped the game](bugs/port/a-pet-taking-a-mouse-from-the-hand-stopped-the-game.md) (port): Scene membership did not run the Mouse's Removed and Added bodies.
- [A Mouse asked whether it is a cat stopped the game](bugs/port/a-mouse-asked-whether-it-is-a-cat-stopped-the-game.md) (port): The goal filters had no IsCat or IsDog answer for a MouseSprite.
- [Drawing a caught Mouse stopped the game](../pets/bugs/port/drawing-a-caught-mouse-stopped-the-game.md) (port): The +70 drawing router lacked the Mouse table.
