# Reframed documentation

These guides cover playing, hosting, and developing Reframed. The game notes cover how the original games work, which behaviors the ports reproduce, and where they differ. For downloads and the official game site, see the [project README](../README.md).

## Start here

- To run the games on your computer, start with [local setup](setup/assets-and-running.md). For a public server, use the [Docker guide](setup/docker.md).
- For questions about an animal, baby, toy, or room, browse the [Petz Reframed](petz/README.md), [Oddballz](oddballz/README.md), or [Babyz](babyz/README.md) notes.
- For saves, pictures, and other features the games share, see the [interface guides](interface/README.md).
- If you're investigating an original Petz behavior, check the [known quirks](petz/original-game/quirks.md), [rooms and interface quirks](petz/original-game/quirks-world-and-interface.md), and [original-game bugs](petz/original-game/README.md#bugs-of-the-original-game).
- Contributors can start with the [architecture overview](project/architecture.md), [testing guide](testing/README.md), and [roadmap](https://github.com/orgs/PetzReframed/projects/1).

Commands in these guides run from the root of the repository.

## All pages

### [Petz Reframed Online](online/README.md)

- [Discord sign-in](online/discord.md)
- [Uploading a pet and custom files](online/pets.md)
- [Windows launcher](online/desktop.md)

### Petz Reframed

#### [Engine](petz/engine/README.md)

- [Primary action execution](petz/engine/action-execution.md)
- [Eyelids, eyes and irises](petz/engine/eyelids.md)
- [Host services](petz/engine/host-services.md)
- [Layered and secondary actions](petz/engine/layered-actions.md)
- [Look targets, Fudgers and frame feedback](petz/engine/look-targets.md)
- [Native script playback](petz/engine/native-script-playback.md)
- [Pet construction and start-up](petz/engine/pet-construction.md)
- [Random number streams](petz/engine/randomness.md)
- [Raw frames and pose composition](petz/engine/raw-frames-and-pose-composition.md)
- [Rendering: balls, lines and colour](petz/engine/rendering-balls-lines-and-colour.md)
- [Rendering: size, rotation and anatomy](petz/engine/rendering-size-and-anatomy.md)
- [Rendering and anatomy](petz/engine/rendering.md)
- [Saving pets and the saved roster](petz/engine/saving.md)
- [SCP execution and animation](petz/engine/script-runtime.md)
- [Native shell and actor updates](petz/engine/shell-and-actor-updates.md)
- [Shutdown and teardown](petz/engine/shutdown-and-teardown.md)
- [Game stops found by soak runs](petz/engine/soak-findings.md)
- [Native start-up sequence](petz/engine/startup.md)
- [Drawing surfaces and the main backing port](petz/engine/surfaces.md)
- [Worker runtime and the pose drawing worker](petz/engine/worker-runtime.md)
- [Bugs](petz/engine/README.md#bugs)

#### [Pets](petz/pets/README.md)

- [Stock breed appearance](petz/pets/breed-appearance.md)
- [Adoption](petz/pets/adoption.md)
- [Affinity Goals](petz/pets/affinity.md)
- [Native behavior-trait values](petz/pets/behavior-traits.md)
- [Breeding, birth and litters](petz/pets/breeding-and-litters.md)
- [Carrying, calling and hand-feeding](petz/pets/carrying-calling-feeding.md)
- [Cats eat fish from bowls](petz/pets/cats-eat-fish.md)
- [Cats eat mice](petz/pets/cats-eat-mice.md)
- [Cursor goals and reactions](petz/pets/cursor-goals.md)
- [Goals and goal selection](petz/pets/goals.md)
- [Learning, preferences and willingness](petz/pets/learning-and-preferences.md)
- [Luring a mouse](petz/pets/lure-mouse.md)
- [More pets out](petz/pets/more-pets-out.md)
- [Neglect, running away and growing up](petz/pets/neglect-and-growing-up.md)
- [Pets with each other](petz/pets/peers.md)
- [Pet states](petz/pets/pet-states.md)
- [Petting and the cursor](petz/pets/petting-and-cursor.md)
- [Pigs and bunnies](petz/pets/pigs-and-bunnies.md)
- [Plans](petz/pets/plans.md)
- [Trick training](petz/pets/trick-training.md)
- [Tug, pickup and swat plans](petz/pets/tug-plans.md)
- [Bugs](petz/pets/README.md#bugs)

#### [World](petz/world/README.md)

- [Arabia](petz/world/arabia.md)
- [The Back Yard and AsianTemple](petz/world/back-yard-and-asian-temple.md)
- [The Beach and South Seas](petz/world/beach-and-south-seas.md)
- [The Case and the Door](petz/world/case-and-door.md)
- [Extended rooms](petz/world/extended-rooms.md)
- [Fantasy Castle and the Haunted Mansion](petz/world/fantasy-castle-and-haunted-mansion.md)
- [Scene host characters](petz/world/hosts.md)
- [The Kitchen and the Family Room](petz/world/kitchen.md)
- [Mini-games](petz/world/mini-games.md)
- [The Mouse](petz/world/mouse.md)
- [The Playpen](petz/world/playpen.md)
- [The playscene Editor and custom playscenes](petz/world/playscene-editor.md)
- [Room contents and spawn inventory](petz/world/room-contents.md)
- [Restored rooms](petz/world/restored-rooms.md)
- [Rooms in general](petz/world/rooms.md)
- [The Salon and the clothes closet](petz/world/salon-and-clothes-closet.md)
- [Scene travel (Go To)](petz/world/scene-travel.md)
- [Sprite bases: clocks, pillows and throwables](petz/world/sprite-bases-clocks-pillows-and-throwables.md)
- [Sprite bases: grooming, bottles, seeds, mugs and creatures](petz/world/sprite-bases-grooming-garden-and-creatures.md)
- [Sprite bases: stools, balls, baskets, presents and food](petz/world/sprite-bases-holders-and-food.md)
- [Sprite base: tug toys](petz/world/sprite-tugs.md)
- [Native sprite inventory](petz/world/sprites.md)
- [Toy families](petz/world/toy-families.md)
- [Pets and toys](petz/world/toy-interactions.md)
- [Toy classes in the port](petz/world/toys-in-the-port.md)
- [Toy modules](petz/world/toys.md)
- [Weather Effects](petz/world/weather.md)
- [Bugs](petz/world/README.md#bugs)

#### [Formats](petz/formats/README.md)

- [Pet and breed files](petz/formats/save-formats.md)

#### [Interface](petz/interface/README.md)

- [AI Asset Editor](petz/interface/asset-editor.md)
- [Browser storage design](petz/interface/browser-storage-design.md)
- [Browser pet storage](petz/interface/file-storage.md)
- [The Help menu and Petz Profile](petz/interface/help-and-profile.md)
- [Menus and the pointer](petz/interface/menus.md)
- [Mods catalog and resource packs](petz/interface/mods.md)
- [Options windows](petz/interface/options-windows.md)
- [The pet editor (Tools > Basic Petz Editor)](petz/interface/pet-editor.md)
- [Image Maker](petz/interface/petz-image.md)
- [Petz Photo, postcards and pictures](petz/interface/petz-photo.md)
- [Petz Player for websites](petz/interface/petz-player.md)
- [The pet picture renderer](petz/interface/pet-picture-renderer.md)
- [Rehoming and sharing between players](petz/interface/rehoming-and-sharing.md)
- [The Scene menu](petz/interface/scene-menu.md)
- [The Tools menu and the Breed window](petz/interface/tools-menu.md)
- [Touch input and phone layout](petz/interface/touch-and-phone.md)
- [File > Import From](petz/interface/import-from.md)
- [Intro pages](petz/interface/intro-pages.md)
- [Bugs](petz/interface/README.md#bugs)

#### [Performance](petz/performance/README.md)

- [Ballz drawing cost](petz/performance/ballz-drawing.md)
- [Crowded-room update-cost experiments](petz/performance/crowded-room-experiments.md)
- [Helper-thread pet drawing](petz/performance/helper-thread-drawing.md)
- [Memory](petz/performance/memory.md)
- [Native record access](petz/performance/native-records.md)
- [Simulation rate and smooth presentation](petz/performance/presentation.md)
- [Profiling and rejected optimisations](petz/performance/profiling.md)
- [Release build](petz/performance/release-build.md)
- [Start-up time](petz/performance/startup.md)
- [Update cost: the Case and refresh checkpoints](petz/performance/update-cost-case.md)
- [Update cost: record reads, the memory layer, pose geometry and the tick](petz/performance/update-cost-records-and-memory.md)
- [Update cost: collection pauses, goal requests, the heap layer and worker sound](petz/performance/update-cost-longest-updates.md)
- [Update cost: poses, physics, scripts and sound](petz/performance/update-cost-pets-and-dispatch.md)
- [Update cost: scenes and weather](petz/performance/update-cost-scenes-and-weather.md)
- [WebAssembly pixel kernels](petz/performance/wasm-kernels.md)
- [Bugs](petz/performance/README.md#bugs)

#### [Original game](petz/original-game/README.md)

- [PetzA feature review](petz/original-game/petza-features.md)
- [Petz 5 quirks and hidden interactions](petz/original-game/quirks.md)
- [Petz 5 quirks: rooms, interface and mini-games](petz/original-game/quirks-world-and-interface.md)

#### [Testing](petz/testing/README.md)

- [Adoption and pet file checks](petz/testing/adoption-and-pet-files.md)
- [Breeding and family checks](petz/testing/breeding-and-family.md)
- [Cheat Options checks](petz/testing/cheats.md)
- [Earlier-game toy checks](petz/testing/earlier-game-toys.md)
- [Goal, plan and state checks](petz/testing/goals-plans-and-states.md)
- [Interface control checks](petz/testing/interface-controls.md)
- [Mini-game and host checks](petz/testing/mini-games-and-hosts.md)
- [Mobile layout checks](petz/testing/mobile-layout.md)
- [Music Box and Mods checks](petz/testing/music-box-and-mods.md)
- [Native component tests](petz/testing/native-components.md)
- [Options and window checks](petz/testing/options-and-windows.md)
- [Drawing performance checks](petz/testing/performance-drawing.md)
- [Checks of the update-cost passes](petz/testing/performance-update-passes.md)
- [Performance checks](petz/testing/performance.md)
- [Player and pet interaction checks](petz/testing/pet-interaction.md)
- [Checks of pets together](petz/testing/pets-together.md)
- [Petz Photo and picture checks](petz/testing/petz-photo.md)
- [Pig and bunny checks](petz/testing/pigs-and-bunnies.md)
- [Playscene Editor checks](petz/testing/playscene-editor.md)
- [Presentation and pose worker checks](petz/testing/presentation.md)
- [Resource lifetime checks](petz/testing/resource-lifetime.md)
- [Back Yard and AsianTemple checks](petz/testing/rooms-back-yard-and-asian-temple.md)
- [Beach, South Seas and Arabia checks](petz/testing/rooms-beach-south-seas-and-arabia.md)
- [Fantasy Castle and Haunted Mansion checks](petz/testing/rooms-castle-and-haunted-mansion.md)
- [Circus and Wild West checks](petz/testing/rooms-circus-and-wild-west.md)
- [Room checks in general](petz/testing/rooms-general.md)
- [Kitchen and Family Room checks](petz/testing/rooms-kitchen-and-family-room.md)
- [Playpen checks](petz/testing/rooms-playpen.md)
- [Snow Scene checks](petz/testing/rooms-snow-scene.md)
- [Salon and clothing checks](petz/testing/salon-and-clothing.md)
- [Soaks and long sessions](petz/testing/soaks-and-long-sessions.md)
- [Start-up and loading checks](petz/testing/startup-and-loading.md)
- [Touch input checks](petz/testing/touch-input.md)
- [Toy family checks](petz/testing/toy-families.md)
- [Toy checks](petz/testing/toys.md)

### Oddballz

#### [Oddballz](oddballz/README.md)

- [Oddballz: scope and assets](oddballz/scope-and-assets.md)
- [Oddballz: formats and the bundle](oddballz/formats-and-bundle.md)
- [Oddballz: the page and dialogs](oddballz/page-and-dialogs.md)
- [Oddballz: storage, backups and File Manager](oddballz/storage.md)
- [Oddballz: the playpen and the creature](oddballz/playpen-and-creature-drawing.md)
- [Oddballz: hatching, hands and behaviour](oddballz/creature-behaviour.md)
- [Oddballz: the camera and the Pop Box](oddballz/camera-and-pop-box.md)
- [Oddballz: sound](oddballz/sound.md)
- [Oddballz: several creatures out](oddballz/several-creatures-out.md)
- [Oddballz: state of the work and verification limits](oddballz/milestones-and-limits.md)
- [Oddballz playpen cost](oddballz/playpen-cost.md)
- [Bugs](oddballz/README.md#bugs)

#### [Testing](oddballz/testing/README.md)

- [Oddballz: component checks](oddballz/testing/components.md)
- [Oddballz: chooser and page checks](oddballz/testing/page-and-chooser.md)
- [Oddballz: several creatures checks](oddballz/testing/several-creatures.md)
- [Oddballz: tests](oddballz/testing/tests.md)

### Babyz

#### [Babyz Reframed](babyz/README.md)

- [Build the Babyz house](babyz/assets.md)
- [Action scheduling and autonomous play](babyz/autonomous-play.md)
- [Clothing](babyz/clothing.md)
- [The dolls' models](babyz/doll-models.md)
- [Feeding: high chairs, bottles, spoons and care fields](babyz/feeding.md)
- [Illness and the chicken pox](babyz/illness.md)
- [Kitchen furniture, food storage and high chairs](babyz/kitchen.md)
- [The baby drawn live](babyz/live-drawing.md)
- [Locomotion, sitting, climbing and door travel](babyz/locomotion.md)
- [Nursery furnishings and interactions](babyz/nursery.md)
- [Photos and the Baby Book](babyz/photos-and-baby-book.md)
- [Poses and saves](babyz/poses-and-saves.md)
- [Prepared Babyz pages and bundled media](babyz/prepared-pages.md)
- [Room contents, closets and interaction points](babyz/rooms.md)
- [Save layout and `.baby` file fields](babyz/save-layout.md)
- [Sleep and the Nursery's crib](babyz/sleep.md)
- [Songs and the Record Player](babyz/songs.md)
- [Browser storage, Back Up and Restore](babyz/storage.md)
- [Toys: the hand, the offer and the baby's play](babyz/toys.md)
- [Travel between the rooms](babyz/travel.md)
- [Voice recognition and the ViaVoice controls](babyz/voice-recognition.md)
- [Bugs](babyz/README.md#bugs)

#### [Testing](babyz/testing/README.md)

- [Authored browser checks](babyz/testing/authored-browser-checks.md)

### Shared across games

#### [Interface](interface/README.md)

- [Backup and restore](interface/backup-and-restore.md)
- [File > File Manager](interface/local-files.md)
- [The Music Box Jukebox](interface/music-box-jukebox.md)
- [The page around the game and its windows](interface/page-and-windows.md)
- [File > Picture Gallery](interface/picture-gallery.md)
- [Bugs](interface/README.md#bugs)

#### [Formats](formats/README.md)

- [Game assets as named files (`resources/petz/`)](formats/asset-layout.md)
- [Converted formats: sprites, sounds and body animations](formats/converted-formats.md)
- [JPEG XL pictures](formats/jpeg-xl-pictures.md)
- [Browser interface localization](formats/localization.md)
- [Bugs](formats/README.md#bugs)

#### [Testing](testing/README.md)

- [Test environment](testing/environment.md)
- [Backup and restore checks](testing/backup-and-restore.md)
- [Crash and bug report checks](testing/crash-and-bug-reports.md)
- [Fixture migration](testing/fixture-migration.md)
- [Game chooser checks](testing/game-chooser.md)
- [Local Files checks](testing/local-files.md)
- [Localization checks](testing/localization.md)
- [Picture and converted format checks](testing/pictures-and-converted-formats.md)

### Project-wide

#### [Project](project/README.md)

- [Reframed](project/project-overview.md)
- [Architecture and deployment](project/architecture.md)
- [Development roadmap](https://github.com/orgs/PetzReframed/projects/1)
- [Bugs and feature requests](https://github.com/PetzReframed/Reframed/issues)

#### [Set-up and deployment](setup/README.md)

- [Running the game and managing assets](setup/assets-and-running.md)
- [Environment names for local set-up](setup/environment.md)
- [Deployment settings](setup/deployment-settings.md)
- [Deployment menus and routes](setup/deployment-menus-and-routes.md)
- [Docker deployment](setup/docker.md)
- [Game builds and Mods validation](setup/ci.md)
- [Browser dependencies](setup/browser-dependencies.md)
- [The GitHub wiki](setup/wiki.md)
- [Bugs](setup/README.md#bugs)

#### [Research](research/README.md)

- [Reconstruction notes and references](research/reconstruction-notes.md)
- [Source catalog](research/references.md)
- [Research notes from anatomy and behavior workbooks](research/spreadsheets.md)
- [Anatomy, palette and interview research notes](research/visual-notes.md)
