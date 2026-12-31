# Original game

[Documentation](../../README.md) | [Petz 5](../README.md)

Which quirks of the original Petz 5 does Reframed preserve? The notes cover those behaviours and PetzA features. The bug index below groups confirmed defects by the part of the game they affect.

| Page | Contents |
| --- | --- |
| [PetzA feature review](petza-features.md) | A review of PetzA's features from static evidence, overlaps with the port and candidates. |
| [Petz 5 quirks and hidden interactions](quirks.md) | Surprising behaviour of the original found by reading its code: hidden breeds, adoption, family, everyday behaviour, petting, spraying, carrying and trick training. |
| [Petz 5 quirks: rooms, interface and mini-games](quirks-world-and-interface.md) | Surprising behaviour of the original across rooms, scene travel, the garden, General Options, Cleanup, the Help menu, the Salon, adopted files, photos, voice commands and mini-games. |

## Bugs of the original game

Each report links the evidence for a defect in the original game. For bugs corrected in Reframed, it also covers the following.

- The original bug, its trigger and supporting evidence.
- The changed behavior and why it corrects the bug.
- The affected code and regression tests.
- Any effect on gameplay or original `.pet`, `.dog` and `.cat` compatibility.

For defects identified in the original code, the report gives the evidence and any known decision about preserving or changing the behaviour.

The separate Oddballz implementation records its confirmed
[sound-start cache defect](../../oddballz/bugs/original/failed-sound-start-writes-past-the-cache.md)
with its own source evidence and regression limits.

### Engine

| Bug | Summary |
| --- | --- |
| [Empty SurfaceMap construction leaks its temporary buffers](../engine/bugs/original/empty-surfacemap-leaks-its-temporary-buffers.md) | A SurfaceMap built without inputs loses its temporary buffers. |
| [Sprite compression reads beyond the last source pixel](../engine/bugs/original/sprite-compression-reads-past-the-last-pixel.md) | The sprite encoder reads one DWORD past an exactly sized bitmap. |
| [Bitmap fills use pixel width as bit depth](../engine/bugs/original/bitmap-fills-use-width-as-bit-depth.md) | The surface fill derives the bit depth from the rectangle's width. |
| [Circle drawing loses row padding on some surface widths](../engine/bugs/original/circle-drawing-loses-row-padding.md) | Circle drawing drops row padding when converting a byte stride to whole pixels. |
| [Scaled bitmap rows disagree with their allocated stride](../engine/bugs/original/scaled-bitmap-rows-use-a-wrong-stride.md) | The scaler and the allocator disagree on the row stride of a scaled bitmap. |
| [XMemory line reading peeks past an unterminated final line](../engine/bugs/original/xmemory-line-reading-peeks-past-the-end.md) | Reading an unterminated last line looks one byte past the allocation. |
| [LnZ texture fixup reads past the loaded texture list](../engine/bugs/original/texture-fixup-reads-past-the-texture-list.md) | `LnZ::FixTextures` indexes the texture array without checking null or the loaded `[Texture List]` count. |
| [Close confirmation can decrement the modal counter twice](../engine/bugs/original/close-confirmation-decrements-the-modal-counter-twice.md) | A confirmed close of another window can leave the modal counter at -1 and input blocked. |
| [Daily history evicts snapshots without freeing their storage](../engine/bugs/original/daily-history-leaks-evicted-snapshots.md) | The daily history drops its oldest snapshot without freeing it. |
| [The clock fails after 2038-01-19](../engine/bugs/original/the-clock-fails-after-2038.md) | 32-bit time makes every launch and clock repaint fault after 2038-01-19. |
| [Paint selection repeatedly tests the last paint region](../engine/bugs/original/paint-selection-retests-the-last-region.md) | The paint-region search tests the last region again instead of the earlier ones. |
| [An endless pickup retry writes past a layered script buffer](../engine/bugs/original/pickup-retry-overruns-a-layered-script-buffer.md) | An endless pickup retry fills a layered script stack and writes past it. |
| [A saved age or fatness outside 0 to 100 shapes the pet without a limit](../engine/bugs/original/age-or-fatness-outside-0-to-100-shapes-the-pet.md) | An edited age or fatness outside 0 to 100 shapes the pet without a limit. |
| [A history sample in the future blocks that tag](../engine/bugs/original/future-history-sample-blocks-its-tag.md) | A history sample moved past the clock blocks new samples of its tag. |
| [Missing adult cat sounds](../engine/bugs/original/missing-cat-sounds.md) | Five breeds name missing or unreachable recordings. The port corrects the names, uses matching calls or looks up the named breed. |
| [Two dog breeds' sound lists name sounds that cannot be found](../engine/bugs/original/sound-list-rows-name-sounds-that-cannot-be-found.md) | Seven rows of the Dachshund's and the Jack Russell's sound lists are silent in the original. Reframed corrects their names. |

### Interface

| Bug | Summary |
| --- | --- |
| [Closing Petz Photo leaks its camera icon bitmap](../interface/bugs/original/petz-photo-leaks-its-camera-icon.md) | Every Petz Photo dialog leaks its camera icon bitmap. |
| [Go To menus and More Scenes lists leak icon bitmaps](../interface/bugs/original/go-to-menus-leak-icon-bitmaps.md) | The Go To menus and the More Scenes list lose their scene icon bitmaps in four paths. |
| [Paired pet portraits skip the first image column and leave stale pixels](../interface/bugs/original/paired-portraits-skip-a-column-and-leave-stale-pixels.md) | Combining two portraits skips the first image column and leaves stale pixels. |
| [Every toy word made a pet fetch a shell (Petz 4 voice commands)](../interface/bugs/original/every-toy-word-fetches-a-shell.md) | Petz 4 answers every toy word with a search for a shell. |
| [One loud sound made Petz 4 pets react to "a sound" forever](../interface/bugs/original/one-loud-sound-is-heard-forever.md) | After one unrecognized sound, Petz 4 pets react to "a sound" on every update. |
| [Import From > Petz II crashes when a file cannot be opened](../interface/bugs/original/import-from-petz-ii-crashes-on-a-file-it-cannot-open.md) | The Petz II importer reads through a null file when a file cannot be opened. |
| [The next Postcards dialog uses a deleted picture](../interface/bugs/original/postcards-dialog-uses-a-deleted-picture.md) | The next Postcards dialog converts the deleted picture of the last one. |
| [A wide photo is drawn outside the postcard](../interface/bugs/original/wide-photo-drawn-outside-the-postcard.md) | A wide photo can be moved outside the postcard, and the original writes outside the bitmap. |
| [Weather Effects preference is restored at startup](../interface/bugs/original/weather-effects-resets-at-startup.md) | The saved Weather Effects option is never read back at start-up. |
| [Compressed Time resumes after switching late in the hour](../interface/bugs/original/compressed-time-stops-when-switched-late-in-the-hour.md) | A switch to Compressed Time late in the hour sets a deadline the minute never reaches. |
| [About Area leaks its icon bitmap on every paint](../interface/bugs/original/about-area-leaks-its-icon.md) | Every paint of About Area leaks its icon bitmap. |
| [A right-click menu leaves the right button "down"](../interface/bugs/original/right-click-menu-leaves-the-button-down.md) | The right button stays recorded as held after a right-click menu. |

### Pets

| Bug | Summary |
| --- | --- |
| [Stock cat coats use inconsistent texture and inheritance definitions](../pets/bugs/original/stock-cat-coat-definitions.md) | Some original cat breeds have coat definitions that disagree with their visible markings or inheritance roles. |
| [Releasing a pet shifts its body before choosing the landing](../pets/bugs/original/release-shifts-the-body-before-the-landing.md) | State9's release branch skips the scruff alignment, so a released pet can take a longer landing. |
| [Grounded releases can select an airborne landing sequence](../pets/bugs/original/grounded-release-selects-an-airborne-landing.md) | State10 measures nearness to the ground from the screen bottom, not from the floor. |
| [Manually edited odd eyes lose their pair during inheritance](../pets/bugs/original/odd-eyes-lose-their-pair-in-inheritance.md) | Inheritance copies one iris colour to both eyes, so edited odd eyes are not inherited as a pair. |
| [A litter that becomes due in the room goes to an empty Nursery](../pets/bugs/original/litter-due-in-a-room-goes-to-an-empty-nursery.md) | A litter that falls due while the mother is out leads to an empty Nursery. |
| [A grown litter called in another room goes to an empty Nursery](../pets/bugs/original/grown-litter-called-in-another-room-goes-to-an-empty-nursery.md) | Calling a parent out in another room when its young have grown up still switches to an empty Nursery. |
| [Automatic nesting and put-to-bed searches use an empty candidate list](../pets/bugs/original/nesting-and-put-to-bed-search-an-empty-list.md) | The nesting and put-to-bed filters pass an empty candidate list, so automatic searches fail. |
| [Forgetting a sprite corrupts association indexes](../pets/bugs/original/forgetting-a-sprite-corrupts-association-indexes.md) | Moving a departed peer's associations to the anonymous key corrupts the index list. |
| [Child creation discards an allocated ancestry copy](../pets/bugs/original/child-creation-leaks-an-ancestry-copy.md) | Every new child leaks a discarded 52-byte ancestry copy. |
| [Pregnant PetzInfo teardown leaks unborn appearance owners](../pets/bugs/original/pregnant-pet-teardown-leaks-unborn-appearances.md) | Destroying a pregnant pet's record leaks the unborn offspring appearances. |
| [Birth abandons the copied pregnancy owners](../pets/bugs/original/birth-abandons-the-pregnancy-owners.md) | After a birth the pregnancy's genome, ancestry and appearances stay allocated. |
| [Plan 24 sorts the pet behind the bowl before it docks](../pets/bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md) | Plan 24 draws the pet behind the bowl before it docks, so the bowl's physics shoves the bowl. |
| [Healthy Treats cannot start trick training](../pets/bugs/original/healthy-treats-cannot-start-trick-training.md) | No Healthy treat passes the training predicate, although the tips promise tricks for them. |
| [A sex byte other than 0 or 1 pairs with both sexes](../pets/bugs/original/sex-byte-other-than-0-or-1-pairs-with-both-sexes.md) | A sex byte other than 0 or 1 courts and mates with both sexes. |
| [Sunbathing ignores which rectangle it picked](../pets/bugs/original/sunbathing-ignores-the-rectangle-it-picked.md) | Plan 95 overwrites the random rectangle index it drew. |
| [Throwing a pet reads garbage first](../pets/bugs/original/throwing-a-pet-reads-garbage-first.md) | State 65 reads an uninitialized floor point before its first script. |
| [The announcement button disappears for good](../pets/bugs/original/announcement-button-disappears-for-good.md) | The Hart's announcement button stays hidden after the first announcement. |
| [A newborn's two sex flags can differ until reload](../pets/bugs/original/newborn-sex-flags-differ-until-reload.md) | A second sex draw changes PetzInfo but not the ancestry. |
| [The pet name is filtered only while typing](../pets/bugs/original/pet-name-filtered-only-while-typing.md) | A pasted pet name bypasses the filter of file-name characters. |
| [Pick A Pet pauses the breed folders](../pets/bugs/original/pick-a-pet-leaves-the-breed-folders-paused.md) | Closing Pick A Pet without a choice leaves the breed folder watchers paused (inferred). |
| [The distant dog script is missing](../pets/bugs/original/distant-dog-script-is-missing.md) | The distant-barking goal loads a script no shipped file contains. |
| [A catch beside the Case can miss the toy](../pets/bugs/original/a-catch-beside-the-case-can-miss-the-toy.md) | Beside the Case, the attach routine's Case rule refuses many catches of the toss game. |
| [Petting a newborn without its mother in the room crashes the game](../pets/bugs/original/petting-a-newborn-without-a-mother-crashes.md) | ILoveYouMom dereferences a null mother pointer when no room pet matches +4902. |

### World

| Bug | Summary |
| --- | --- |
| [Olives, popcorn and cotton candy can be taken only at the top of the box](../world/bugs/original/treats-taken-only-at-the-top-of-the-box.md) | A press on the visible olives, popcorn or cotton candy lifts the box instead of taking a treat. |
| [Xmas Tree decorations lose recent changes during Cabinet retirement](../world/bugs/original/xmas-tree-decorations-lost-on-cabinet-retirement.md) | A Tree retired by a Kitchen cabinet loses its recent decoration changes. |
| [Legacy Easter Basket shifts when restored](../world/bugs/original/easter-basket-shifts-when-restored.md) | Every save and reload moves a resting Easter Basket one pixel right and ten down. |
| [Legacy Easter Basket descends when its Egg is taken](../world/bugs/original/easter-basket-descends-when-its-egg-is-taken.md) | Each refill after its Egg is taken moves the Easter Basket nine pixels down. |
| [Saved toy ID collisions lose keyed state and nested contents](../world/bugs/original/saved-toy-id-collision-loses-keyed-state.md) | A restored toy whose ID is taken reads its saved options and nested contents under its new ID. |
| [Leaving the Kitchen can discard a stored toy's nested contents](../world/bugs/original/leaving-the-kitchen-discards-nested-contents.md) | A toy stored in a cabinet loses its nested contents, such as a Paint Can's Brush, when the Kitchen is left. |
| [Night Lights crash when a container owns them](../world/bugs/original/night-lights-crash-in-a-container.md) | A Cat or Paw Night Light inside a Basket crashes the game through an unchecked cast. |
| [The Unicorn can enter a room without visible or clickable geometry](../world/bugs/original/unicorn-enters-a-room-without-geometry.md) | The Unicorn can enter the Fantasy Castle with a zero-size rectangle, invisible and unclickable. |
| [Deleting a Stool after moving it to Crib leaks its boundaries](../world/bugs/original/stool-deleted-from-the-crib-leaks-its-boundaries.md) | A Stool deleted after a move to the Crib leaks its two boundaries. |
| [Outer Salon clothing thumbnails are visible but cannot be picked up](../world/bugs/original/outer-closet-thumbnails-cannot-be-picked-up.md) | The outer column's garments cannot be picked up at their visible centres. |
| [Returning an hourly Mansion gift to the Case leaves a freed pointer](../world/bugs/original/hourly-mansion-gift-leaves-a-freed-pointer.md) | An hourly gift returned to the Case leaves a freed pointer in the room. |
| [A Yellow Flying Disk gift can be lost to a misspelled filename](../world/bugs/original/yellow-flying-disk-lost-to-a-misspelled-name.md) | Prize and hourly lists name a "Yellow Flying Disc", so that toy is never made. |
| [An item in a Kitchen cabinet is drawn over the open door](../world/bugs/original/cabinet-item-drawn-over-the-open-door.md) | An item stored beside a cabinet's open door is drawn over the door's edge. |
| [The Case takes a Hermit Crab it cannot show, and the game crashes](../world/bugs/original/case-takes-a-hermit-crab-and-crashes.md) | The Case accepts a Hermit Crab it cannot show, and pressing its row crashes the game. |
| [A Surprise lid left out of its present can never be put away](../world/bugs/original/surprise-lid-can-never-be-put-away.md) | A lid lifted out of its present is refused by the Case and stays in the room for good. |
| [A Bubble Maker taken out of its present can never be put away](../world/bugs/original/bubble-maker-can-never-be-put-away.md) | A Bubble Maker dragged out of its present stays in the room for good. |
| [The Music Box ignores the second press of a double-click](../world/bugs/original/music-box-ignores-a-double-click.md) | The second press of a double-click does not operate the Music Box's button. |
| [A loose Paint Brush is refused by the Toy Case](../world/bugs/original/loose-paint-brush-refused-by-the-case.md) | A loose Paint Brush is caseable but refused by the Case's last admission test. |
| [Saving a playscene leaks its serialized copy](../world/bugs/original/saving-a-playscene-leaks-its-copy.md) | Every save and every exit of the Editor loses a serialized buffer. |
| [The obstacle course leaks its ledges and its Gold Hoop](../world/bugs/original/obstacle-course-leaks-ledges-and-gold-hoop.md) | The obstacle course removes its ledges and Gold Hoop without deleting them. |
| [Mr Bonez never shows the Yellow tile](../world/bugs/original/mr-bonez-never-shows-the-yellow-tile.md) | Mr Bonez draws colours 0 to 4 only, so the Yellow tile never lights. |
| [Seed plants request animation groups missing from the original artwork](../world/bugs/original/seed-plants-request-missing-animation-groups.md) | Seed plants ask for animation groups their artwork lacks, so those transitions are skipped. |
| [WatchSnowman rejects both coal and carrots](../world/bugs/original/watchsnowman-rejects-coal-and-carrots.md) | The Snow Scene's WatchSnowman goal requires a target that is coal and carrot at once. |
| [WatchSnowman waits without a plan](../world/bugs/original/watchsnowman-waits-without-a-plan.md) | After its approach the goal can be left with no plan and nothing that ends it. |
| [Kitchen windows leak their auxiliary handle filmstrips](../world/bugs/original/kitchen-windows-leak-handle-filmstrips.md) | Kitchen windows and tap handles leak two handle filmstrips at every visit. |
| [Area backdrop allocations survive scene reload and destruction](../world/bugs/original/area-backdrops-are-never-released.md) | A room's day, night and dusk backdrops are never released. |
| [Carrying Case destruction loses downloaded thumbnails](../world/bugs/original/case-destruction-loses-its-thumbnails.md) | The Case's destructor frees the thumbnail array but not the thumbnails. |
| [Removing an absent ledge corrupts the room list](../world/bugs/original/removing-an-absent-ledge-corrupts-the-list.md) | Removing a ledge that is not in the room damages the ledge list. |
| [The cat dancer wire can write past the screen buffer](../world/bugs/original/cat-dancer-wire-writes-past-the-buffer.md) | The Cat Dancer's wire can write up to 4 bytes past the stage bitmap. |
| [The Red Toy Car's saved horn is never read back](../world/bugs/original/red-toy-car-horn-never-read-back.md) | The Red Toy Car writes and reads its horn under different keys. |
| [Dogs do not dance to the Music Box](../world/bugs/original/dogs-do-not-dance-to-the-music-box.md) | A dog's Music Box dance frames are in the Petz 3 format and fail to load. |
| [A Music Box keeps playing after its lid is shut or it is put away](../world/bugs/original/music-box-keeps-playing-when-shut.md) | A Music Box can replay another box's cached song and never stop it. |
| [An Enchanted Box keeps playing its jingle after it is shut or put away](../world/bugs/original/enchanted-box-keeps-playing-when-shut.md) | An Enchanted Box can replay another box's jingle and never stop it. |
| [The Editor's sound list leaks its selection buffer](../world/bugs/original/editor-sound-list-leaks-its-selection.md) | Every click in an Editor sound list leaks its selection buffer. |
| [The Editor's "Double-Click a sound to play!" plays nothing](../world/bugs/original/editor-double-click-plays-nothing.md) | A double-click on an Editor sound plays nothing. |
| [A press on the Case starts the mini-game behind it](../world/bugs/original/press-on-the-case-starts-the-mini-game.md) | A press on the Case starts the mini-game whose rectangle lies behind it. |
| [Three toys have incorrect red and blue descriptors](../world/bugs/original/three-toys-have-red-and-blue-swapped.md) | Three toys carry the red colour value for blue art or the reverse. |
| [Silver Hoop is described as yellow](../world/bugs/original/silver-hoop-described-as-yellow.md) | The Silver Hoop carries the Gold Hoop's yellow colour value. |
| [Green Carpet is described as blue](../world/bugs/original/green-carpet-described-as-blue.md) | The Green Carpet carries the Blue Carpet's colour value. |
| [Scratching posts lack sharpening properties and approach geometry](../world/bugs/original/scratching-posts-lack-sharpening-properties.md) | The posts lack the sharpening property and an approach boundary. |
| [Wild West pump pushes passing pets down to its base](../world/bugs/original/wild-west-pump-pushes-pets-down.md) | The floor map under the pump pulls a passing pet down by up to 174 pixels. |
| [Desert Tortoise leaves stale pixels when changing direction](../world/bugs/original/desert-tortoise-leaves-stale-pixels.md) | A change of direction leaves pieces of the previous film on screen. |
| [Snow Scene selects an unrelated animation instead of sliding](../world/bugs/original/snow-slide-plays-an-unrelated-animation.md) | RunAndSlide passes a generic action as a species action, so the pet does not slide. |
| [Choosing a playscene in the Editor loses its flying sprites' pictures](../world/bugs/original/choosing-a-playscene-leaks-flying-sprite-pictures.md) | Choosing a playscene in the Editor leaks its flying sprites' pictures. |
| [Saving over a playscene empties the place of the game window](../world/bugs/original/saving-over-a-playscene-empties-the-window-place.md) | Saving over a playscene leaves the game window's saved place empty. |
| [The clothes closet scrolls into empty shelves](../world/bugs/original/clothes-closet-scrolls-into-empty-shelves.md) | The closet scrolls past its garments into bare shelves. |
| [The South Seas ship jumps back while it waits](../world/bugs/original/south-seas-ship-jumps-back-while-it-waits.md) | The waiting ship restarts its turn from the first frame and jumps back. |
| [Arabia's host almost never brings a gem or a Scarab](../world/bugs/original/arabia-host-almost-never-brings-a-gift.md) | Two 1-in-100 gates make the Arabia host's gem or Scarab practically never seen. |
| [A doubloon a host or a pet holds is drawn lying flat below it](../world/bugs/original/held-doubloon-drawn-lying-flat.md) | A held doubloon plays its dropped animation and lies flat below its holder. |
| [Entry doubloons and host-gifted jewels are invisible](../world/bugs/original/entry-doubloons-and-gifted-jewels-are-invisible.md) | Entry doubloons have no resting group and gifted jewels never step their film. |
| [The Beach Ball only rolls one way](../world/bugs/original/beach-ball-only-rolls-one-way.md) | The direction clamp uses max, so the Beach Ball shows one rolling direction. |
| [The Parrot Plush never calms down](../world/bugs/original/parrot-plush-never-calms-down.md) | The Parrot Plush never resets its match count and keeps squawking. |
| [A pet that lets go of a spray bottle sprays it](../world/bugs/original/a-pet-that-lets-go-of-a-spray-bottle-sprays-it.md) | A bottle that a pet lets go of sprays, and the covered pets are punished. |
| [A pet in front of the suitcase stops the slider drag](../world/bugs/original/pet-in-front-of-the-case-stops-the-slider-drag.md) | A pet in front of the Case claims the click and ends a slider drag. |
| [The Haunted Box counts ghosts that never finish](../world/bugs/original/haunted-box-counts-ghosts-that-never-finish.md) | Ghosts deleted with their scene stay counted, so the boxes stop sending ghosts. |
| [South Seas never buries its treasure](../world/bugs/original/south-seas-never-buries-its-treasure.md) | The dig test asks for region 0, which the South Seas never defines. |
| [Message bottles are placed by a height](../world/bugs/original/message-bottles-are-placed-by-a-height.md) | A message bottle's y coordinate is a height, so it lands at the left edge. |
| [A press on the Wild West pump handle also presses the Case behind it](../world/bugs/original/pump-handle-press-also-presses-the-case.md) | The pump handle does not claim the pointer, so a press also reaches the Case. |
| [Butterflies teach pets about themselves](../world/bugs/original/butterflies-teach-pets-about-themselves.md) | The butterfly's learning loop targets each pet itself. |
| [Toys held by the Case are destroyed](../world/bugs/original/cleanup-destroys-toys-held-by-the-case.md) | Cleanup deletes the toys resting on the Case without giving them a row. |
| [A hat off the pet always wears its dog version](../world/bugs/original/hat-off-the-pet-shows-its-dog-version.md) | A loose More garment always shows its dog version. |
| [The shower sound can start three times at once](../world/bugs/original/shower-sound-can-start-three-times.md) | The Salon shower can start its sound three times in one update. |
| [Catch smokes outlive their scarab](../world/bugs/original/catch-smokes-outlive-their-scarab.md) | The last catch smokes stay in Arabia after Scarab Crunch ends. |
| [A late press changes your Mr Knight choice](../world/bugs/original/late-press-changes-the-mr-knight-choice.md) | A press during the knight's reveal replaces the player's choice. |
