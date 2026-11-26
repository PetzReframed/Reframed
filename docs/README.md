# Reframed documentation

[Repository](../README.md)

Reframed rebuilds classic virtual pet games for modern browsers, each ported from its original program and files
without an emulator. It holds two games so far, Petz 5 and Oddballz (PF.Magic, 1996), which share one site, a game
chooser and the systems around the games: the page and its windows, Local Files, backups, photos and storage. More
games of the same family, such as PF.Magic's Babyz, may be added later, each with a folder of its own here. These
pages describe the architecture, the recovered systems of each original game with their evidence, the port's own
additions, how the project is tested and what remains to be done.

These pages are the `docs` folder of the game's repository. Unless a page says otherwise, commands run from the
repository's root, and a path such as `web/petz/...` is a path in the repository.

## Start here

1. [Project overview](project/project-overview.md): what the project is, its games and the compatibility target of
   each.
2. [Running the game and managing assets](setup/assets-and-running.md), with the
   [environment names](setup/environment.md) a local set-up uses.
3. [Architecture](project/architecture.md), then the index of the area you work on (table below).
4. [Implementation status](project/implementation-status.md) and the [completion plan](project/completion-plan.md):
   what works and what remains.
5. [Testing](testing/README.md): the kinds of test and what each establishes.
6. The [bugs of the original Petz 5](petz/original-game/README.md#bugs-of-the-original-game)
   and its [quirks](petz/original-game/quirks.md): each defect of the original game on a
   page of its own with what the port does about it, and what the port keeps.

## How the documentation is organised

The pages are split by game: `petz/` holds what only Petz 5 has and `oddballz/` what only Oddballz has, each by
category. What both games share, and the project-wide pages, are in top-level folders named for their subject. Each
category keeps its bugs in `bugs/original/` and `bugs/port/`, listed under the Bugs heading of its index.

### Petz 5

| Folder | Contents |
| --- | --- |
| [engine](petz/engine/README.md) | The native runtime core: shell, start-up, actors, scripts and actions, saving, shutdown, rendering. |
| [pets](petz/pets/README.md) | Pet behaviour: interaction, goals, plans, states, learning, peers, breeding, adoption, port additions. |
| [world](petz/world/README.md) | Rooms, hosts, mini-games, the playscene Editor, sprites and toys. |
| [formats](petz/formats/README.md) | Pet and breed files. |
| [interface](petz/interface/README.md) | Menus, options windows, the Help menu and Petz Profile, Petz Photo, the Intro pages, Import From, pet storage, rehoming, Tools and the pet editor, Mods, touch. |
| [performance](petz/performance/README.md) | Update cost, drawing cost, presentation, start-up time and memory. |
| [original-game](petz/original-game/README.md) | Quirks and hidden interactions, the PetzA feature review, and the index of every Petz 5 original-game bug page. |
| [testing](petz/testing/README.md) | What is verified in each Petz 5 area. |

### Oddballz

| Folder | Contents |
| --- | --- |
| [oddballz](oddballz/README.md) | The second game: assets, formats, page, playpen, creatures, several creatures out, tests. |
| [oddballz/testing](oddballz/testing/README.md) | What is verified about Oddballz. |

### Shared by both games, and project-wide

| Folder | Contents |
| --- | --- |
| [interface](interface/README.md) | The page around the game and its windows, the game chooser, Local Files, backup and restore, the Picture Gallery, the Music Box Jukebox. |
| [formats](formats/README.md) | The asset tree, converted formats, JPEG XL pictures, the localization catalog. |
| [testing](testing/README.md) | How testing is organised, the test environment, and the checks of what both games share. |
| [project](project/README.md) | Overview, architecture, implementation status, completion plan, reported bugs and plans. |
| [setup](setup/README.md) | Running locally, environment names, deployment settings, Docker, CI and browser dependencies. |
| [research](research/README.md) | Source catalog and outside findings with attribution and verification limits. |
| `data/sprites/` | The project's own native analysis inventory (`inventory.json` and three TSV tables), produced as described in [the sprite inventory](petz/world/sprites.md). |

A page is about one subject. A result is stated once, in the page that owns the subject, with the test or check that
established it; other pages link to it. Rules for editing these pages are in [AGENTS.md](AGENTS.md).

## Former page names

The documentation used to be one flat folder, and comments in the code may still name a page without its
folder. A page that moved whole kept its file name. A page that was split is now a folder index:

| Former name | Now |
| --- | --- |
| `testing.md` | [testing/README.md](testing/README.md) |
| `game-runtime.md` | [engine/README.md](petz/engine/README.md), with [pets](petz/pets/README.md), [world](petz/world/README.md), [performance](petz/performance/README.md) and [interface](interface/README.md) |
| `game-ui.md` | [interface/README.md](interface/README.md) |
| `oddballz.md` | [oddballz/README.md](oddballz/README.md) |
| `sprites.md` | [world/sprites.md](petz/world/sprites.md) and the `sprite-*` pages beside it |
| `rendering.md` | [engine/rendering.md](petz/engine/rendering.md) and the two `rendering-*` pages beside it |
| `toys.md` | [world/toys.md](petz/world/toys.md), [world/toy-families.md](petz/world/toy-families.md), [world/toys-in-the-port.md](petz/world/toys-in-the-port.md) |
| `file-storage.md` | [interface/file-storage.md](petz/interface/file-storage.md), [interface/backup-and-restore.md](interface/backup-and-restore.md), [interface/local-files.md](interface/local-files.md) |

Section names were not changed by the split, so a mention such as "`oddballz.md`, Noticing each other" is found by
searching the folder for the heading.

Later each bug got a page of its own, and the pages were split by game:

| Former name | Now |
| --- | --- |
| `original-game/bug-fixes.md` | one page per bug, listed in the [index of original-game bugs](petz/original-game/README.md#bugs-of-the-original-game) and under the Bugs heading of each area |
| `engine/`, `pets/`, `world/`, `performance/`, `original-game/` | the same page names under [petz/](petz/README.md) |
| a Petz 5 page of `interface/`, `formats/` or `testing/` | the same name under [petz/](petz/README.md) |
| `testing/oddballz-*.md`, `oddballz/tests.md`, `performance/oddballz-playpen.md` | [oddballz/testing/](oddballz/testing/README.md) (without the `oddballz-` prefix) and [oddballz/playpen-cost.md](oddballz/playpen-cost.md) |

## All pages

### Petz 5

#### [Engine](petz/engine/README.md)

| Page | Contents |
| --- | --- |
| [Primary action execution](petz/engine/action-execution.md) | Execution of a pet's primary script commands one update at a time: child queues, action boundaries, Fudger advancement, heading and geometry caches, alignment, contact cues, rectangle publication and positional prediction. |
| [Eyelids, eyes and irises](petz/engine/eyelids.md) | The original eyelid, circle and iris drawing, its materials, the normal-update eyelid slice and the easing and blink feedback, with the opt-in native renderer of the port. |
| [Host services](petz/engine/host-services.md) | Small services the original program expects from Windows and that the port supplies: the thread's last error, error-report diagnostics and audio position bookkeeping. |
| [Layered and secondary actions](petz/engine/layered-actions.md) | Stored-action preparation, the start and advancement of layered (secondary) scripts, their restarts, and how frame sequences and mixed frame programs are prepared and imported. |
| [Look targets, Fudgers and frame feedback](petz/engine/look-targets.md) | How scripts aim a pet's gaze and body: world-look commands, screen-target conversion, grouped Fudger targets, tracked-target refresh, secondary-frame composition and the rectangle and state queries they depend on. |
| [Native script playback](petz/engine/native-script-playback.md) | The original action and script machinery as traced from the tug behaviours: action setup and logical references, the state and stack readers, Fudger setup and ticks, frame lifecycle, layered command playback, action scheduling, gaze, spatial playback and sound playback. |
| [Pet construction and start-up](petz/engine/pet-construction.md) | How a pet actor is built from its saved file and breed resources: library preparation, seeds and breed selection, adult and juvenile loading, and the fields the constructors fill. Evidence is the original executable; the port's modules are named beside each routine. |
| [Random number streams](petz/engine/randomness.md) | The original program's random sources and where each is consumed: the C runtime stream, the separate raw source for random frames, selector initialisation, and the reseeding done by the LNZ parser. The port reproduces the streams so that a seed gives the original choices. |
| [Raw frames and pose composition](petz/engine/raw-frames-and-pose-composition.md) | How the original program caches, modifies and sizes raw animation frames, composes added and head poses, keeps Cartesian caches, and how the port's live rendering connects to those caches. |
| [Rendering: balls, lines and colour](petz/engine/rendering-balls-lines-and-colour.md) | The original rules for admitting and ordering balls, drawing connecting lines and surfaces, palette aliases, paintballs, colour resolution, parent shading, outlines and whiskers. |
| [Rendering: size, rotation and anatomy](petz/engine/rendering-size-and-anatomy.md) | Frame sizing, actor rotations, breed scale profiles, age-dependent scales and anatomy, fatness, the extension and enlargement fields of a breed, added-ball attachment, Move offsets and Project Ball geometry. |
| [Rendering and anatomy](petz/engine/rendering.md) | How a pet is drawn: display conversion, the application palette, coat textures, and the experiments and adapters around ball drawing, frame presentation and clothing. Two further pages cover balls, lines and colour, and size and anatomy. |
| [Saving pets and the saved roster](petz/engine/saving.md) | How saved pets are admitted as actors, how a live pet is synchronised and written, the save-failure dialog, saving at shutdown with the daily history, and what the persistence checks on the real page established. |
| [SCP execution and animation](petz/engine/script-runtime.md) | The SCP script format, control flow, transitions, motion, sound requests, glue joins and cues. |
| [Native shell and actor updates](petz/engine/shell-and-actor-updates.md) | How the port composes the original Application, its shared actor world and the browser platform owners, and how one native update walks the actors. It also records main-window limits, plan and state re-entry depth and small guards found while running the real page. |
| [Shutdown and teardown](petz/engine/shutdown-and-teardown.md) | What the original program releases and in which order when a pet, an area or the whole game ends: state-machine resources, PetSprite teardown, shutdown settings, scene flags, media, static observers and process-lifetime tables. |
| [Game stops found by soak runs](petz/engine/soak-findings.md) | Failures that long unattended runs of the real page exposed, each with its cause in the port and the correction. The soak checks themselves are described in the testing pages. |
| [Native start-up sequence](petz/engine/startup.md) | The order in which the original program initialises its globals, state machine, managers and emotions, and the host bindings the port must supply before the first update. Pet construction has its own page. |
| [Drawing surfaces and the main backing port](petz/engine/surfaces.md) | Ownership of the native surface lookup and the initialisation of the main backing port that every actor draws into. |
| [Worker runtime and the pose drawing worker](petz/engine/worker-runtime.md) | The game can run in a Web Worker, and pet poses can be drawn by a separate worker. This page describes both: what moves between threads, what stays shared and the limits of each mode. |
| [Bugs](petz/engine/README.md#bugs) | Defects of the original game and of this port in this area, one page each. |

#### [Pets](petz/pets/README.md)

| Page | Contents |
| --- | --- |
| [Adoption](petz/pets/adoption.md) | The Adoption Center and the adoption workflow: preview pets, slot messages, clothed breeds, the breed list, name suggestions, the starter toy and the Happy Pet Certificate. |
| [Native behavior-trait values](petz/pets/behavior-traits.md) | Trait tables, needs-related reads, modifiers, associations, relationships and saved behaviour data. |
| [Breeding, birth and litters](petz/pets/breeding-and-litters.md) | Mating, pregnancy, birth and the family: sleep and nesting, the child copy, how offspring appearance and traits are mixed, the Hart, the birth announcement and the Nursery. |
| [Carrying, calling and hand-feeding](petz/pets/carrying-calling-feeding.md) | What the original program does when the player picks a pet up, calls it or feeds it from the hand, and how the port routes those inputs. |
| [Cats eat mice](petz/pets/cats-eat-mice.md) | An optional port addition, off by default, in which a cat that catches the Mouse eats it. The page states the rule, the original routines it attaches to and its limits. |
| [Cursor goals and reactions](petz/pets/cursor-goals.md) | Goals and plans that involve the player's cursor: cursor events, loneliness and affection, following, and the eye-contact plans. |
| [Goals and goal selection](petz/pets/goals.md) | How a pet chooses what to do: the goal-selection tables and filters, the veto of Behavior Options, the CatMoment state, and individual goals whose selection or execution needed separate work. |
| [Learning, preferences and willingness](petz/pets/learning-and-preferences.md) | What a pet learns from play and how that feeds later choices: reinforcement and association strength, learned sprite preference, the tug candidate filter, willingness gates, relationship memory and food acceptance. |
| [More pets out](petz/pets/more-pets-out.md) | A port addition that lets more than two pets be out at once (`PETZ_MAX_PETS`): what the original two slots assume, what the port changes and how the interface shows it. |
| [Neglect, running away and growing up](petz/pets/neglect-and-growing-up.md) | The original neglect rules, the Petz Care Alert and running away, with the port's optional protection, the neglect cheats and growing up while the game is closed. |
| [Pets with each other](petz/pets/peers.md) | Social approach, peer reactions and associations, grooming, gifts, cat fights, flirting and the periodic relationship update between two pets. |
| [Pet states](petz/pets/pet-states.md) | Coverage of the original pet state machine: which states are dispatched, and the behaviour of individual states such as eating, tossing, nipping, being thrown or held, fetching and swatting. |
| [Petting and the cursor](petz/pets/petting-and-cursor.md) | The original petting system: the contact input boundary, cursor commands and their cleanup, the pulled pointer, petting through the shared world and spraying with the bottles. |
| [Pigs and bunnies](petz/pets/pigs-and-bunnies.md) | Port additions that make pigs and bunnies adoptable: where their resources come from, their appearance variants and the bunny coats. |
| [Plans](petz/pets/plans.md) | The original plans that carry out a goal, described plan by plan with the routine addresses, the states they push and the port's coverage. |
| [Trick training](petz/pets/trick-training.md) | How tricks are taught and performed: the trick bodies, the perform plans, how a training session starts and which routine inserts the training goal. |
| [Tug, pickup and swat plans](petz/pets/tug-plans.md) | How a tug script targets a sprite and steers the pet, what counts as completion of a step and of the plan, and the native tug, pickup and swat acquisition plans. |
| [Bugs](petz/pets/README.md#bugs) | Defects of the original game and of this port in this area, one page each. |

#### [World](petz/world/README.md)

| Page | Contents |
| --- | --- |
| [Arabia](petz/world/arabia.md) | The Arabia room: its objects, host and the rules the port reproduces. |
| [The Back Yard and AsianTemple](petz/world/back-yard-and-asian-temple.md) | The Back Yard and AsianTemple rooms: their objects, day and night, weather and the behaviours the port reproduces. |
| [The Beach and South Seas](petz/world/beach-and-south-seas.md) | The Beach and South Seas rooms: waves and what they deliver, the ship, temporary theme items and the hosts' gifts. |
| [The Case and the Door](petz/world/case-and-door.md) | How the carrying Case and the pet Door select, accept and ignore presses, and the pet actions aimed at them. |
| [Fantasy Castle and the Haunted Mansion](petz/world/fantasy-castle-and-haunted-mansion.md) | The Fantasy Castle and Haunted Mansion rooms: their objects, hosts, hourly gifts and species variants. |
| [Scene host characters](petz/world/hosts.md) | The host character of each room: construction, gifts, the About Host dialog and the casts the original code makes on a host. |
| [The Kitchen and the Family Room](petz/world/kitchen.md) | The Kitchen's cabinets and saved contents, containers and their child slots, and Family Room details. |
| [Mini-games](petz/world/mini-games.md) | The rooms' mini-games (Scarab Crunch, Mr Knight, the Haunted Box, Mr Bonez and the obstacle course), their prizes and what happens with several pets out. |
| [The Mouse](petz/world/mouse.md) | The Mouse that lives in the mousehole: its update, states, targets, contact with pets and what the original code asks of it when a pet holds or throws it. |
| [The playscene Editor and custom playscenes](petz/world/playscene-editor.md) | The original Editor as the port runs it: describing and saving a playscene, opening and leaving it, its objects, bitmaps and sounds, and playing in a custom playscene. |
| [Room contents and spawn inventory](petz/world/room-contents.md) | What the original room code constructs in each room and what the port has checked. |
| [Rooms in general](petz/world/rooms.md) | What every room answers to the engine, footprints, and small room-wide matters that do not belong to one room. |
| [The Salon and the clothes closet](petz/world/salon-and-clothes-closet.md) | The Salon room, its tools and shower, and the clothes closet: its list, wheel, search and how garments are put on a pet. |
| [Scene travel (Go To)](petz/world/scene-travel.md) | How the game leaves one room and enters another: the Go To command, the teardown and construction order and the port's handling of room modules. |
| [Sprite bases: clocks, pillows and throwables](petz/world/sprite-bases-clocks-pillows-and-throwables.md) | Traced engine bases `Sprite_Cloc`, `Sprite_Pill`, `Sprite_Stic`, `Sprite_Hoop`, `Sprite_Dirt`, `Sprite_Toss` and `Sprite_WCan`, with the routine addresses for each behaviour. |
| [Sprite bases: grooming, bottles, seeds, mugs and creatures](petz/world/sprite-bases-grooming-garden-and-creatures.md) | Traced engine bases `Sprite_Brus`, `Sprite_Chew`, `Sprite_Spra`, `Sprite_Mist`, the seed base, `Sprite_HotC`, `Sprite_Crab` and `Sprite_Fthr`, with the routine addresses for each behaviour. |
| [Sprite bases: stools, balls, baskets, presents and food](petz/world/sprite-bases-holders-and-food.md) | Traced engine bases `Sprite_Stol`, `Sprite_Ball`, `Sprite_Bask`, `Sprite_Pres`, `Sprite_Bowl`, `Sprite_Food`, `Sprite_Crum`, `Sprite_Milk` and `Sprite_Bone`, with the routine addresses for each behaviour. |
| [Sprite base: tug toys](petz/world/sprite-tugs.md) | The traced engine base `Sprite_Tugs`: hold projection, the shared tugging update, two-point alignment, rotation toward the pet, the player's tug, and how a pet gathers, selects and acquires a toy to tug. |
| [Native sprite inventory](petz/world/sprites.md) | An inventory of the sprite classes of the original Petz 5 installation, made by reading its files as bytes: what the generated tables contain, how to reproduce them and what the evidence does and does not show. The traced engine bases are on the pages listed in the folder index. |
| [Toy families](petz/world/toy-families.md) | Toys that share one class, family by family, and the earlier-game toys the port restores, with what each family needs from the port. |
| [Pets and toys](petz/world/toy-interactions.md) | What happens between a pet and a toy outside the toy's own class: holes, scratching posts, chew toys, carrying, nosing a toy away, swatting, the sled and toy modules that register behaviours. |
| [Toy classes in the port](petz/world/toys-in-the-port.md) | The port's implementation of individual toy classes: bowls, treat boxes, food, mugs, spray bottles, feeding toys, the Auto-Rolling Ball, the Music Box, the garden toys and the plush toys. |
| [Toy modules](petz/world/toys.md) | A native analysis of the original `.toy` modules: how a module is built, how toys are spawned at run time, garments, the reconstruction order, Cleanup slots, the toy soak and the limits of what was verified. |
| [Fast weather](petz/world/weather.md) | A port addition and deliberate deviation that shortens the original weather waits. The page gives the original timing and what the option changes. |
| [Bugs](petz/world/README.md#bugs) | Defects of the original game and of this port in this area, one page each. |

#### [Formats](petz/formats/README.md)

| Page | Contents |
| --- | --- |
| [Pet and breed files](petz/formats/save-formats.md) | The `.pet` and breed file structures, preserved fields, checksums and copy-only editing. |

#### [Interface](petz/interface/README.md)

| Page | Contents |
| --- | --- |
| [Browser pet storage](petz/interface/file-storage.md) | Where the game keeps pets, pictures, sounds, playscenes and breed files in the browser, and how saving works. |
| [The Help menu and Petz Profile](petz/interface/help-and-profile.md) | The Help menu's topics and windows, and the Petz Profile window and command. |
| [Menus and the pointer](petz/interface/menus.md) | The game's menus as the port shows them: the menu bar, popup menus and their keyboard, the native Go To and Options page menus, Select Skinz and the pointer. |
| [Mods catalog and resource packs](petz/interface/mods.md) | The Mods window, the browser installer, skin, music and room packs, and the catalog. |
| [Options windows](petz/interface/options-windows.md) | General Options, Screen Saver Options, Behavior Options, Keybind Options, the keyboard and Options > Cleanup. |
| [The pet editor (Tools > Editor)](petz/interface/pet-editor.md) | The editor that opens one of the player's pets or a template pet over the whole window while the game is saved and paused: the chooser, the swap and the way back, where the pet's bytes come from, and the editor's tools and limits. |
| [Petz Photo, postcards and pictures](petz/interface/petz-photo.md) | The Case camera and the Petz Photo dialog, postcards, and how pet pictures are rendered and stored. |
| [Rehoming and sharing between players](petz/interface/rehoming-and-sharing.md) | Rehoming a pet to another player, the suitcase of toys that travels with it, and sending a Vase of flowers to another room. |
| [The Tools menu and the Breed window](petz/interface/tools-menu.md) | The port's Tools menu and its Breed window, which makes kids of two pets at once through the game's own breeding routines. |
| [Touch input and phone layout](petz/interface/touch-and-phone.md) | How touch input is turned into the game's mouse input, and the layout used on a phone. |
| [File > Import From](petz/interface/import-from.md) | The original's import of pets from earlier Petz games and the port of ImportAnyPetz. |
| [Intro pages](petz/interface/intro-pages.md) | Petz 5's startup screens: the Welcome page, the gift page and How To Order, and how the port fills them. |
| [Bugs](petz/interface/README.md#bugs) | Defects of the original game and of this port in this area, one page each. |

#### [Performance](petz/performance/README.md)

| Page | Contents |
| --- | --- |
| [Ballz drawing cost](petz/performance/ballz-drawing.md) | What drawing a pet's balls, lines and textures costs and what was changed: storage spans, the drawing kernel, the bookkeeping around each primitive, pen rotations and literal runs, frame publication kernels and texture drawing glue; and why a pig family gets no in-between poses. |
| [Memory](petz/performance/memory.md) | What the game holds at start-up and how it is counted, the reductions (each mounted file held once, the start-up payload released, original resources sharing the filesystem's snapshots) with the collection checks behind them, and memory over long sessions. |
| [Native record access](petz/performance/native-records.md) | How the original program's records are read and written from JavaScript, what one access costs, and the exact changes to the generic heap and record layer: the pointer-slot test, the token lookup, DWORD-run eligibility, interior projections, registration and heap bytes read field by field; and how pointer tokens are numbered, which decides what an exact shortcut may skip. |
| [Simulation rate and smooth presentation](petz/performance/presentation.md) | Game logic runs at the original update rate; presentation is made smoother on top of it. The timer and its pacing, why frame publication stays inside the update, the frame presenter, translation and pose in-between frames, game speed, and the smaller savings in the presenters, the pose worker and the motion capture. |
| [Profiling and rejected optimisations](petz/performance/profiling.md) | Where the native Application spends an update, the two profiles of every room (before and after the first optimisation passes) with what the second one left, the reference measurements on a quiet machine, the optimisations that were tried and rejected with the reason for each, and the exact candidates that were designed and not built. |
| [Release build](petz/performance/release-build.md) | What the release build changes in the game's modules, the lockstep gate that proves the two copies equal, its measured effect (a gain in Node, none in Edge, so it is opt-in), and the call-site pass that was evaluated and not built. |
| [Start-up time](petz/performance/startup.md) | Where the time from Start to the first update goes and what was done about it: the phases of a start, the byte table and the decoding of the bundle, what a room needs before the game starts, the port's own overhead in native initialisation, and the smaller savings in the loaders. |
| [Update cost: the Case and refresh checkpoints](petz/performance/update-cost-case.md) | What drawing the Case and the idle refresh checkpoint cost in an update, what was changed in each with its measured effect, and the measurements that place both in the whole update: goal requests, pigs against bunnies, garbage collection and start-up. |
| [Update cost: record reads, the memory layer, pose geometry and the tick](petz/performance/update-cost-records-and-memory.md) | What an update cost before the drawing kernels and the exact changes to record field reads, the runtime memory layer, actor construction, pose geometry, the Ballz draw order and the per-tick world checkpoint, with the measured effect of each set of changes. |
| [Update cost: collection pauses, goal requests, the heap layer and worker sound](petz/performance/update-cost-longest-updates.md) | The causes of the longest updates and what was changed for each: garbage-collection pauses, goal requests, the memory and record layer, snapshot copies and Fudger stores, raw-frame rows, the Ballz line routines and sound starts in the worker runtime; and why the worker runtime is slower on a loaded machine. |
| [Update cost: poses, physics, scripts and sound](petz/performance/update-cost-pets-and-dispatch.md) | What the parts of a pet's update outside drawing cost and what was changed in each: the pose cache, Alpo physics, the pet frame update (PopScript), the idle Mouse's update, the glue between the recovered bodies, footsteps and footprints, sound playback, and the smaller savings in what a pet update builds. |
| [Update cost: scenes and weather](petz/performance/update-cost-scenes-and-weather.md) | Why the outdoor scenes update more slowly than the Family Room, what the weather particles cost, and the exact changes to the per-sprite passes, region add, the falling particles and the scene candidate walks, each with its measured effect and what is left. |
| [WebAssembly pixel kernels](petz/performance/wasm-kernels.md) | The pixel loops that run in WebAssembly (display conversion and motion compare): how the modules are built, loaded and replaced by JavaScript when they cannot run, the page policy they need, their measured effect, and what was evaluated and left in JavaScript. |
| [Bugs](petz/performance/README.md#bugs) | Defects of the original game and of this port in this area, one page each. |

#### [Original game](petz/original-game/README.md)

| Page | Contents |
| --- | --- |
| [PetzA feature review](petz/original-game/petza-features.md) | A review of PetzA's features from static evidence, overlaps with the port and candidates. |
| [Petz 5 quirks and hidden interactions](petz/original-game/quirks.md) | Surprising behaviour of the original found by reading its code: hidden breeds, breeding rules, dead code and odd details. |

#### [Testing](petz/testing/README.md)

| Page | Contents |
| --- | --- |
| [Adoption and pet file checks](petz/testing/adoption-and-pet-files.md) | Adoption, pet storage and autosave, legacy and foreign pet files, breed files, rehoming, neglect protection and the Lost and Found board. |
| [Breeding and family checks](petz/testing/breeding-and-family.md) | Mating, pregnancy, birth, the Nursery, offspring appearance and family storage. |
| [Cheat Options checks](petz/testing/cheats.md) | The Cheat Options window and each cheat: neglect, weather and lighting, hosts and room items. |
| [Earlier-game toy checks](petz/testing/earlier-game-toys.md) | Acceptance checks of the toys restored from earlier games, including the Christmas family. |
| [Goal, plan and state checks](petz/testing/goals-plans-and-states.md) | Component and page checks of individual goals, plans and pet states. |
| [Interface control checks](petz/testing/interface-controls.md) | Popup Escape, Case name search, the closet wheel, the trackbar wheel, Select Skinz, window sizes and keyboard shortcuts. |
| [Mini-game and host checks](petz/testing/mini-games-and-hosts.md) | The shared mini-game components, each mini-game, hosts and their options. |
| [Mobile layout checks](petz/testing/mobile-layout.md) | The phone layout of the game's dialogs and the port's windows, naming and saving on a phone, and audio activation. |
| [Music Box and Mods checks](petz/testing/music-box-and-mods.md) | The Music Box, its Jukebox panel, music packs and the Mods installer and window. |
| [Native component tests](petz/testing/native-components.md) | Component tests of the ported native code: start-up and ownership, saved-pet deserialisation, the world and audio fixtures, behaviour filters, the renderer and the script and original-resource suites. |
| [Options and window checks](petz/testing/options-and-windows.md) | Cleanup, General Options, Behavior Options, the Help menu, the Intro pages, dialog layout, Petz Profile and sound levels. |
| [Drawing performance checks](petz/testing/performance-drawing.md) | Pig drawing diagnostics, motion capture and worker buffers, the GPU drawing option and line-edge drawing. |
| [Checks of the update-cost passes](petz/testing/performance-update-passes.md) | The checks that accompany each update-cost pass and the release build. |
| [Performance checks](petz/testing/performance.md) | Checks and measurements behind the performance work: profiling, timing attribution, display hashes and the fast-path checks. |
| [Player and pet interaction checks](petz/testing/pet-interaction.md) | Petting, carrying, calling, hand-feeding, spraying, trick training and voice commands, as checked on the real page. |
| [Checks of pets together](petz/testing/pets-together.md) | Gifts, peer events, cat fights, many pets out and cats eating mice. |
| [Petz Photo and picture checks](petz/testing/petz-photo.md) | The Petz Photo dialog, the Case camera, picture formats, pet pictures and the Picture Gallery. |
| [Pig and bunny checks](petz/testing/pigs-and-bunnies.md) | Appearance, portraits, rooting and coats of the adoptable pigs and bunnies. |
| [Playscene Editor checks](petz/testing/playscene-editor.md) | The Editor's File menu, saving and overwriting playscenes, validation of pictures and playing in a custom playscene. |
| [Presentation and pose worker checks](petz/testing/presentation.md) | Checks of the pose drawing worker, the worker runtime, pose replicas, presentation buffers and their allocations. |
| [Resource lifetime checks](petz/testing/resource-lifetime.md) | Checks that resources, windows and pending loads are released or cancelled correctly at shutdown and when a load is superseded. |
| [Back Yard and AsianTemple checks](petz/testing/rooms-back-yard-and-asian-temple.md) | Butterflies, leaves, inventory, day and night and weather in the Back Yard and AsianTemple. |
| [Beach, South Seas and Arabia checks](petz/testing/rooms-beach-south-seas-and-arabia.md) | Waves and deliveries, temporary theme items, host gifts and baskets in the Beach, South Seas and Arabia. |
| [Fantasy Castle and Haunted Mansion checks](petz/testing/rooms-castle-and-haunted-mansion.md) | Inventory, restoration, species upgrades and hourly gifts in the Fantasy Castle and the Haunted Mansion. |
| [Circus and Wild West checks](petz/testing/rooms-circus-and-wild-west.md) | The Circus and Wild West rooms: components, staged acceptance, host gifts, the pump, the Desert Tortoise and the Prairie Dog. |
| [Room checks in general](petz/testing/rooms-general.md) | Scene travel, the More Scenes picker, scene props, room inventory and persistence, and the world boundary. |
| [Kitchen and Family Room checks](petz/testing/rooms-kitchen-and-family-room.md) | Kitchen cabinets and interactions, and Family Room behaviour. |
| [Snow Scene checks](petz/testing/rooms-snow-scene.md) | The Coal Bag, the Sled, backdrop decorations, inventory and the pets' snow behaviours. |
| [Salon and clothing checks](petz/testing/salon-and-clothing.md) | The Salon's tools, installation upgrades, weather, dressing and every closet garment. |
| [Soaks and long sessions](petz/testing/soaks-and-long-sessions.md) | Long unattended runs: the scene soak, the long-play soak, the toy soak, and memory over long sessions. |
| [Start-up and loading checks](petz/testing/startup-and-loading.md) | What is verified about starting the game: the production start-up route, the loading indicator, load on demand, bundle delivery, the capability check and resource-loading workers. |
| [Touch input checks](petz/testing/touch-input.md) | The touch input adapter, long press, phone mode, the emulated coarse pointer and touch driving. |
| [Toy family checks](petz/testing/toy-families.md) | Picture frames, scratching posts, pillows, flower seeds, paint colours, balloons, sending a Vase and other toy families. |
| [Toy checks](petz/testing/toys.md) | Checks of individual toy classes: bowls, treat boxes, food, mugs, garden toys, plush toys, the Night Light, the Paint Brush and runtime toy spawning. |

### Oddballz

#### [Oddballz](oddballz/README.md)

| Page | Contents |
| --- | --- |
| [Oddballz: scope and assets](oddballz/scope-and-assets.md) | What the Oddballz port covers, the original disk and what is imported from it, the downloadable eggs, the `resources/oddballz/` tree, and how it is imported, verified and rebuilt. |
| [Oddballz: formats and the bundle](oddballz/formats-and-bundle.md) | The file formats of Oddballz and how they relate to Petz 5's, and the bundle the page loads. |
| [Oddballz: the page and what it stores](oddballz/page-and-storage.md) | The game chooser, the Oddballz page with its dialogs and Welcome page, Local Files, backup and restore, what is kept between visits and browser support. |
| [Oddballz: the playpen and the creature](oddballz/playpen-and-creature-drawing.md) | The playpen drawn over the window, how the program draws a creature and how its scripts animate it. |
| [Oddballz: hatching, hands and behaviour](oddballz/creature-behaviour.md) | Hatching, the hand, and how creatures respond: the individual responses that were read from the original program, transformation coats and natural play. |
| [Oddballz: the camera and the Pop Box](oddballz/camera-and-pop-box.md) | What the camera and gallery share with Petz 5, the Photo window, postcards, and the Pop Box panel. |
| [Oddballz: sound](oddballz/sound.md) | The original sound model, a defect in its sound-start cache, and how the playpen loads sounds. |
| [Oddballz: several creatures out](oddballz/several-creatures-out.md) | A port addition that lets several creatures be out together: the units, the page, how creatures notice each other, OddLove and egg copies; and copies of the Shelf's toys, with several Pop Boxes. |
| [Oddballz: state of the work and verification limits](oddballz/milestones-and-limits.md) | The state of each part of the port, the creature's state table, individual behaviours that were verified, and the limits of what was verified. |
| [Oddballz playpen cost](oddballz/playpen-cost.md) | What an update, a drawing and a paint of the Oddballz playpen cost in the browser with one to twenty creatures out, and the exact changes that cut them: kept ready texture pixels, bit counts without strings, rows written at once and a paint that passes unchanged pixels four at a time. |
| [Bugs](oddballz/README.md#bugs) | Defects of the original game and of this port in this area, one page each. |

#### [Testing](oddballz/testing/README.md)

| Page | Contents |
| --- | --- |
| [Oddballz: component checks](oddballz/testing/components.md) | Component tests of the Oddballz creature, its controllers, food, sound and saved state. |
| [Oddballz: chooser and page checks](oddballz/testing/page-and-chooser.md) | The game chooser and the Oddballz page: unit tests and browser checks. |
| [Oddballz: several creatures checks](oddballz/testing/several-creatures.md) | Checks of several creatures out together: units, the page, noticing and egg copies. |
| [Oddballz: tests](oddballz/testing/tests.md) | The tests and checks of the Oddballz port and what each establishes. |

### Shared by both games

#### [Interface](interface/README.md)

| Page | Contents |
| --- | --- |
| [Backup and restore](interface/backup-and-restore.md) | The player backup: what it contains, how restore applies it, and the reminder window. |
| [File > Local Files](interface/local-files.md) | The Local Files window, which holds every file the player brings in or the game keeps. |
| [The Music Box Jukebox](interface/music-box-jukebox.md) | The port's Jukebox panel for the Music Box: its controls, track selection and limits. |
| [The page around the game and its windows](interface/page-and-windows.md) | The page that hosts the game, the port's own windows and how they share one look and behaviour, and how the game's dialogs are drawn. |
| [File > Picture Gallery](interface/picture-gallery.md) | The pictures a player keeps in this browser, as both games show them. |
| [Bugs](interface/README.md#bugs) | Defects of the original game and of this port in this area, one page each. |

#### [Formats](formats/README.md)

| Page | Contents |
| --- | --- |
| [Game assets as named files (`resources/petz/`)](formats/asset-layout.md) | The `resources/petz/` tree of named files and the build that makes the runtime's exact bytes from it. |
| [Converted formats: sprites, sounds and body animations](formats/converted-formats.md) | Sprites, PCM sounds and body animations as packages that rebuild their exact bytes. |
| [JPEG XL pictures](formats/jpeg-xl-pictures.md) | The project's picture format: a bitmap as a lossless JPEG XL picture and a recipe that rebuilds its exact bytes. |
| [Browser interface localization](formats/localization.md) | The English catalog of the browser interface, its lookup and validation, and what is not translated. |
| [Bugs](formats/README.md#bugs) | Defects of the original game and of this port in this area, one page each. |

#### [Testing](testing/README.md)

| Page | Contents |
| --- | --- |
| [Test environment](testing/environment.md) | How to run the tests: the Python and Node set-up, the browser launch guard, the WebAssembly build check, the cat-pair gate and known pitfalls of the harness. |
| [Backup and restore checks](testing/backup-and-restore.md) | The player backup and its restore, file transfers, the icons and the backup reminder. |
| [Crash and bug report checks](testing/crash-and-bug-reports.md) | Crash-report storage and upload, the crash window and Help > Report a Bug. |
| [Local Files checks](testing/local-files.md) | The Local Files window. |
| [Localization checks](testing/localization.md) | The English catalog, resource labels and the Language preference. |
| [Picture and converted format checks](testing/pictures-and-converted-formats.md) | JPEG XL picture packages, player pictures, shipped pictures, PNG handling and the converted forms of sounds and containers. |

### Project-wide

#### [Project](project/README.md)

| Page | Contents |
| --- | --- |
| [Reframed](project/project-overview.md) | What the project is, its games and the compatibility target of each, and how the work is organised. |
| [Architecture and deployment](project/architecture.md) | Code responsibilities, original resource formats and deployment boundaries. |
| [Implementation status](project/implementation-status.md) | What runs in each game and its limits, distinct from the compatibility target. |
| [Game completion plan](project/completion-plan.md) | Petz 5's full-game scope, remaining systems, integration order, permitted quality-of-life changes and completion criteria. |
| [Babyz integration plan](project/babyz.md) | Third-game milestones, reference assets, save compatibility and deployment gates. |
| [Reported bugs to fix](project/reported-bugs.md) | Open port failures and original-game reports, with evidence and remaining checks. |
| [Browser-owned pets and breed packages](project/browser-storage-plan.md) | Plan for browser-owned pets and breed packages: storage, migration and client-side parsing. |

#### [Set-up and deployment](setup/README.md)

| Page | Contents |
| --- | --- |
| [Running the game and managing assets](setup/assets-and-running.md) | Running the game locally, importing assets, manifests, bundle validation and portability. |
| [Environment names for local set-up](setup/environment.md) | The environment names that tell tools and tests where things outside the repository are. |
| [Deployment settings](setup/deployment-settings.md) | The `.env` settings of a deployment: game controls, start-up, crash reports, rehoming, intro pages, menus and the game chooser. |
| [Docker deployment](setup/docker.md) | The Docker image with prepared assets, the reverse proxy in front of it, health checks and persistence. |
| [Game builds and Mods validation](setup/ci.md) | The GitHub workflows: asset-free source checks, the container build and publication, Mods validation and announcements. |
| [Browser dependencies](setup/browser-dependencies.md) | Pinned browser libraries and build tools, their licences and refresh commands. |
| [The GitHub wiki](setup/wiki.md) | The wiki generated from these pages: page names, links, the publishing workflow, its one-time set-up and local runs. |

#### [Research](research/README.md)

| Page | Contents |
| --- | --- |
| [Reconstruction notes and references](research/reconstruction-notes.md) | Detailed reconstruction evidence and component implementation contracts. |
| [Source catalog](research/references.md) | Source catalog: outside research, revisions, attribution and reuse boundaries. |
| [Research notes from anatomy and behavior workbooks](research/spreadsheets.md) | Findings kept from community anatomy and behaviour workbooks, with their verification limits. |
| [Anatomy, palette and interview research notes](research/visual-notes.md) | Anatomy, palette and interview notes with native cross-checks. |
