# Fast weather

[Documentation](../../README.md) | [World](README.md)

Use **Scene → Weather Effects** to pick the current room's weather. **Natural Weather** lets the game choose. **Clear** keeps the sky clear. Each room remembers its selection and can follow the global Weather Effects setting or override it.

## Rare weather

In both room sets, the Adoption Center, Back Yard, Beach and South Seas Island can have thunderstorms or fog. The Snow Scene can have fog alongside its existing choices of rain and snow. These effects need an outdoor rain maker. They stay out of rooms that show precipitation through a window.

With Natural Weather selected, the [outdoor weather controller](../../../web/petz/native-rare-weather.js) makes one draw after every two minutes of clear play. Each available effect has a 5% chance. A thunderstorm lasts 30–50 seconds and fog lasts 45–65 seconds. Rain, snow, a manual choice or leaving the room restarts the wait. A manual effect lasts until the selection changes or weather is disabled.

- Thunderstorms use the original rain maker. The sky darkens and briefly brightens, followed by a [low rumble](../../../web/petz/browser-weather-thunder.js) through the Ambience volume control. A change of room or weather stops the sound. At the first light, [available pets](../../../web/petz/native-pet-discipline.js) with [Confidence](../pets/behavior-traits.md) below 50 startle. More confident pets use their camera flash reaction. The reaction works with the sound off and leaves sleeping, held or busy pets alone.
- Fog suspends precipitation. Mist drifts across the distance, with a cooler tint at night and a clearer floor near the player.

The [lighting pass](../../../web/petz/native-rare-weather-drawing.js) shades composed dirty rectangles as a front layer after room fixtures, ants, toys, pets and Case control hit-testing, splitting any overlapping regions so mist and storm glow never compound. An unshaded mirror of the composition surface lets [in-between motion and Ballz pose frames](../../../web/petz/browser-frame-motion.js) compose over clean pixels before applying the same front weather shader. The original room pictures stay unchanged. [Timing and rendering checks](../../../tests/petz/native-rare-weather.test.mjs) cover the draw interval, duration, thunder delay, front-layer coverage, smooth presentation phases, clipping and water colors.

## Weather in the Petz 4 room set

Six restored playscenes use the weather supported by their Petz 5 counterparts. The five outdoor rooms draw falling particles over the current backdrop. In the Family Room, precipitation appears outside the window. Classic uses the original Petz 4 daytime picture. See [widescreen artwork and lighting](extended-rooms.md#artwork-and-lighting) for night and overcast backdrops.

| Restored room | Natural precipitation |
| --- | --- |
| Adoption Center, Back Yard, Snow Scene | Rain or snow |
| Beach, South Seas Island | Rain |
| Family Room | Rain or snow outside the window |

The Kitchen, the other restored rooms and all five travel scenes have no precipitation. Wild West also supports the sandstorms described below. In the Snow Scene, dragging across the ground to make snowballs works independently of falling snow. The original room modules and their props are compared in [Restored rooms](restored-rooms.md).

## Wild West sandstorms

Wild West has a horizontal dust storm in both room sets, in Classic and Widescreen.
Scene > Weather Effects follows General Options by default and offers Sandstorm
alongside the room's other supported weather. The choice
is saved for Wild West, and Clear suppresses natural storms. Rain and snow makers
are stopped while a storm is active.

Natural weather checks have a 25% chance of a storm after a randomized one-to-three
minute wait. A natural storm lasts 20–40 seconds. Each storm chooses wind from the
left or right. Leaving the room discards its transient storm, and disabling weather
clears it on the next game update. A saved forced Sandstorm choice starts a new
storm on returning to Wild West.

The [sandstorm controller](../../../web/petz/native-sandstorm.js) uses a room-wide drifting airborne sand veil,
16 broad wind-stretched dust gusts, a fixed pool of 640 interleaved sand grains, wind streaks and feathered sand
ribbons, and a local random stream seeded once at the start of a storm. Motion advances once
per original game tick. Rendering reads the current positions without advancing
randomness or the simulation. The pool does not grow with window size or elapsed
play time and creates no native actors, filmstrips or persistent full-screen image copies.
The drifting veil and gusts evaluate on a 32-pixel horizontal grid and blend through the
[WebAssembly fog-grid shader](../performance/wasm-kernels.md) (with a byte-identical JavaScript fallback),
followed by viewport-scaled sunlit sand and dark desert-grit particles and a nighttime desert palette after dark.
Storms spawn across the room width, fade in over one second (and fade out at the end of a natural storm), and
shade composed dirty rectangles as a front layer ([native-sandstorm-drawing.js](../../../web/petz/native-sandstorm-drawing.js))
after room fixtures, tumbleweeds, toys, pets and Case control hit-testing. When smooth presentation is active, an
unshaded composition mirror supplies clean pixels to [motion and Ballz pose frames](../../../web/petz/browser-frame-motion.js)
before applying the matching RGBA front sandstorm pass. Resizing uses the live room bounds.

### Tumbleweeds in a sandstorm

A storm also blows tumbleweeds through the room
([native-sandstorm-tumbleweeds.js](../../../web/petz/native-sandstorm-tumbleweeds.js)). The first one comes one to
three seconds after the storm starts, and another one every two to seven seconds, with at most three in the room at
once. Each enters from just past the upwind edge of the room, rolls downwind at 16 to 26 pixels per game update (up
to 30% slower between the storm's gusts), and bounces as it goes. It is removed once it has crossed the far edge, so it disappears into that
edge. When a storm ends on its own, the tumbleweeds already in the room roll out. Disabling weather, choosing other
weather and leaving the room remove them at once.

They are the game's own Tumbleweedz toy. The storm reads the toy's sprite as the toy does: its module from the toy
catalog, the sprite named by its string 1002 (`Ball_T2`) and that sprite's `RollingLeft` or `RollingRight` frames,
which are 8-bit frames drawn in the game palette. Each tumbleweed rolls along a row of the fill rectangle the Wild
West gives its own Tumbleweedz: from 50 pixels below the floor's top, but no higher than 200 pixels above the room's
bottom, down to 50 pixels above the bottom. The floor's top is taken at its lowest point across the room, since a
tumbleweed crosses all of it. Tumbleweeds are drawn among the actors by that row, as the Back Yard ants are, so a pet
nearer the front covers one and a pet farther back is covered. They take their random numbers from the storm's own
stream and create no native actors. Their ground contact is their motion anchor for the in-between frames, so the
changing crop of the rolling frames does not show as movement.

[Focused sandstorm checks](../../../tests/petz/native-sandstorm.test.mjs) cover the
fixed pool, both wind directions, update/draw separation, room-wide veil and sand contrast across Classic and
Widescreen daytime and nighttime palettes, WebAssembly SIMD/scalar/JavaScript byte parity, single-rectangle dirty
restoration, clipping, natural timing
and cleanup, and for tumbleweeds their entry and removal at the room's edges, the limit of three, their rows, their
order among actors, palette drawing, the motion anchor, their cleanup and the reading of a sprite sequence.
[Room-weather checks](../../../tests/petz/browser-cheat-room-weather.test.mjs)
cover scoped persistence, native maker shutdown and the Weather Effects gate.
These component checks do not establish browser visual acceptance. A manual browser check of a forced sandstorm in
the Classic and Widescreen Wild West showed tumbleweeds entering at the upwind edge, crossing the street and leaving at
the far edge, with no page errors over a minute of storm.

## Fast weather (port addition, deliberate deviation)

**Why.** The weather controller's particles are 80–90% of an outdoor update
with no pets (see the
[twentieth pass](../performance/update-cost-scenes-and-weather.md#why-the-outdoor-scenes-are-slow-the-weather-particles)):
the Back Yard, Snow Scene and Adoption Center hold 320 (256 rain `5bcc40`, 64
snow `5bcf94`), the Beach and South Seas 256 rain. Almost all of a visit they
are idle (`+3c74` and `+3c75` clear) and change nothing, yet every per-sprite
pass of every update runs them. A port deviation
removes that cost in all play sessions, including browsers with a saved `petz-port.weather-fast=false` preference. Weather Effects still controls whether weather appears.

**What reads a particle (original).**

| Reader | Address | What it does with an idle particle |
|---|---|---|
| Construction | `4f0140`/`4f03c0`/`4f0690`, makers' Init `4f0e70`/`4f13f0` (from `4f1980`, Area entry `4aefd0`) | LoadInfo "RainDrop"/"SnowFlake", one `GetNewSessionID(1000)`, `GetUniqueID` (`4ac930`), library clone, Filmstrip `MedRain.spr`/`Snow.spr`, actor registry, `+2e8` (`4f0390`, one `rand`), `AddToCurrentArea` (`4cdec0`). Weather Effects (`+4f8`) is not read. |
| Host input `+0` | `4a7070` | a temporary vector allocation; `+3667` is clear, so no click, grab or drop test. |
| Host history `+4` | `4a7500` | shifts its eight-entry rectangle history. |
| Host update `+8` | `4f02b0` | `AlpoSprite::RunUpdate` (`4a7670`: no holder, not physical); nothing else while `+3c75` is clear. Falling: `+2b8` percentChance(5) (one `rand`), on success one more `rand` (x ±1), SetDrawPoint `4a80a0`, at the bottom `+2e8` (`4f0390`, one `rand`), `+1f8` (`4a7f70`). |
| Makers | update `4f0bc0`, spawn `+2e0` (rain `4f1060`, snow `4f15e0`, one `rand` for six animations), start `+2d8`, stop `+2dc` | read `+3c74`/`+3c75` to find an idle particle; the controller (`4f1a70` choose, `4f1b80` update) reads `+4f8`. |
| Scene order | `4c1ce0` | a row (rectangle `+140`, offset `+3b6c`, dirty `+3b78`) in the overlap-limited bubble sort; an idle particle's rectangle is empty (0,0,0,0) or below the screen; stores `+3b74`, sorts its empty Host. |
| Ordinals | `4cda10` | stores its snapshot index `+3b94` (read by IsInFront `4a7940`). |
| Publication | `48e350`, `48f780`, Draw `4ac7e0`, AfterDraw `47e770` (`48d000`, `47e700`) | in a publish with a pending region: nothing drawn (empty or off-screen rectangle), regions retired (empty), ball state copied (only the counter `+4` changes, by one per publish). |
| Candidate queries | `4c0c90`, `4c13d0`, predicates `5a76e0`/`5a799c`/`5b1538`/`5b63e4` | never a pet, kind, character or basket; the all-sprites predicate `5a79b8` and adjective predicates do return it, so random candidate picks (for example `4b61e0`, `rand % count`) count it. |
| Physics collision collection | `4a9ac0` | reads its ordinal (`+1b4`), speed (`+27c`) and adjective 0 (always 4 or 5), links and unlinks a Case reference that never selects it, and goes on. |
| Mouse, cursor, sound, saves | — | none: no input flag, no sound, not a toy (not saved). |
| Exit | `4af3c0` → `4f1950` → makers `4f0d60`/`4f12e0` → `4f04f0`/`4f07c0` | destroyed with its maker; every entry builds new ones. |

In Petz 5, the Family Room, AsianTemple and the Salon draw their weather with their own props
(`Sprite_FR_Weather`, `Sprite_AT_Weather`, `Sprite_Salon_Weather`) from the controller's `+c`/`+d`;
they hold no particles. Day and night do not touch particles.

**What the port does (`native-weather-dormancy.js`).** An idle particle whose
state no longer changes is *parked*. It stays a full member of everything: its
Area's vector, its maker's vector, the actor registry, its IDs and resources.
So construction (heap, session IDs, `GetUniqueID`, the 320 `rand` draws of
`+2e8`), every scene query, candidate count and random pick, and every random
draw are unchanged. Only the passes that change nothing for it skip it:

- the three Host phases (`native-world-update.js`);
- frame collection (`native-world-frame-output.js` collect leaves it out of the
  drawn list, so no Draw or AfterDraw);
- scene order uses its fixed row and stores its index `+3b74` only when it
  changes; its empty Host is not sorted (`native-world-scene-order.js`);
- the ordinal snapshot is walked into a plain list and its `+3b94` stored only
  when it changes (`native-scene-membership.js`);
- physics collision collection leaves it out (`native-alpo-physics.js`, through
  an optional `skip` of `native-scene-candidate-query.js`);
- the four fixed predicates and the all-sprites predicate answer it from its
  byte `+1c8` without reading its record.

A particle parks after ten idle updates once it is at the fixed point of those
passes: no holder or held reference (`+3c38`, `+3c48`, `+3c58`), no input or
physics (`+3667`, `+3669`), history flags set and the ring full of its current
rectangle, available and clean (`+1c8`, `+3b78`, `+3b90`, `+3b88`), no child
Host, adjective 0 of 4 or 5, scene mode not 0 or 3, equal current and previous
rectangles, empty regions, ball states equal but for the counter with empty
reference lists, and a rectangle that is empty or off the screen. The maker
wakes a particle before it spawns it (`native-weather-spawning.js`), destruction
forgets it, and switching the option off wakes every parked particle. Waking
adds the AfterDraw counter steps it missed (one per publish with a pending
region), so its bytes are those of the original path.

**What differs.** Only the skipped temporary allocations (one in the input
phase, one in the nested Host sort, the snapshot vectors): later pointer tokens
are numbered differently. Frames, random draws (count and order), session IDs
and every other byte are the same.

**Verification.** `tests/petz/native-weather-dormancy-original.test.mjs`: the saved
test male cat in the Back Yard, 40 idle updates, the switch off and on again, a
toy thrown, a toy dropped and the Case lifted and dropped (70 updates), rain and
snow started through the controller bytes and makers (140 updates), stopped by
Weather Effects off (`+4f8`, 150 updates), Go To the Family Room and back (40
updates); off and on, every update's published-frame hash, random draw count and
hash of every random value match, and every live actor's bytes match at the end
with pointer tokens masked. Parked counts: 320 idle and with things in the air
(none wakes), falling ones awake (238 parked while it rained), fallen rain
parked again (308, the snow still falling), 0 in the Family Room, 320 after
re-entry. `tests/petz/native-outdoor-scenes-fast.test.mjs` ("airborne sprites in a
known Area"): 160 seeded twin runs against the reference copy with modes 0/3 (a
mutation that drops the ground offset fails it). Node scene bench, off against
on: Back Yard (143 frames, `8d164397`, 592 draws), Snow Scene (242,
`4c410035`, 792), Beach and Family Room identical per update, masked state
equal; with a toy thrown every 40 updates, identical per update to the code
before the fix, off and on. `tests/petz/check_browser_weather_fast.py` (both
runtimes): the optimization remains active after reload with a legacy disabled preference;
every idle particle parked in the Adoption Center, Back Yard, Beach, Snow Scene
and South Seas; and, with real mouse input, the Case lifted and dropped in the
Beach and a starter toy dropped and one thrown in the Adoption Center, with the
update rate after each release at least half the idle one. See
[the checks](../testing/performance-update-passes.md#fast-weather-checks).

**Results (browser, no pets).** These are the real served page, both runtimes,
two interleaved sessions per setting, with the machine at 100% load:

| Median update, ms | main, off | main, on | worker, off | worker, on |
|---|---|---|---|---|
| Family Room | 27 | 24 | 75 | 53 |
| Back Yard | 121 | 28 | 193 | 48 |
| Beach | 99 | 17 | 174 | 50 |
| Snow Scene | 164 | 30 | 241 | 108 |
| South Seas | 105 | 23 | 176 | 80 |
| Adoption Center | 83 | 15 | 141 | 63 |

With the switch on, the main runtime keeps 20 updates a second in every
outdoor room (5–11 with it off). The worker runtime's two sessions differ by up
to 4x under load (Snow Scene 174 and 41 ms with the switch on), its usual
scheduling noise.

**Remaining.** While it rains or snows, the falling particles (about 100 at a
time in heavy rain) are not parked. Since the
[falling rain and snow pass](../performance/update-cost-scenes-and-weather.md#falling-rain-and-snow)
their Host phases, AfterDraw and scene order take shorter exact paths, and the
outdoor rooms run at 7.7–15.7 updates a second during heavy forced rain and
snow (both runtimes, no pets; 4.2–7.0 before). That is still below 20.

## Bugs

- [Travel during a weather change could freeze the backdrop on return](bugs/port/interrupted-weather-fade.md)

- [Repeated rain and snow in the Petz 4 Family Room window](bugs/port/family-window-weather.md)

- [Wild West weather selector rejected sandstorms](bugs/port/wild-west-weather-selector.md)

- [Fog clipped under room fixtures and drew behind pets and toys](bugs/port/fog-clipped-under-room-assets.md)

- [Wild West sandstorms were too faint to notice](bugs/port/wild-west-sandstorm-too-faint.md)

- [Wild West sandstorms drew behind saloon doors, the pump, tumbleweeds and pets](bugs/port/sandstorm-behind-room-sprites.md)

- [A toy in the air slowed the weather rooms nearly to a stop](../performance/bugs/port/things-in-the-air-slowed-the-weather-rooms.md) (port): Scene order took its slow path while a toy was in the air.
