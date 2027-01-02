# World

[Documentation](../../README.md) | [Petz 5](../README.md)

Each playscene has its own props, hosts and activities. These pages describe how rooms, mini-games, the Mouse and other sprites interact with pets, toys and the playscene Editor.

| Page | Contents |
| --- | --- |
| [Extended rooms](extended-rooms.md) | Artwork, coordinates and collision rules for widescreen rooms. |
| [Arabia](arabia.md) | The Arabia room: its objects, host and the rules the port reproduces. |
| [The Back Yard and AsianTemple](back-yard-and-asian-temple.md) | The Back Yard and AsianTemple rooms: their objects, day and night, weather and the behaviours the port reproduces. |
| [The Beach and South Seas](beach-and-south-seas.md) | The Beach and South Seas rooms: waves and what they deliver, the ship, temporary theme items and the hosts' gifts. |
| [The Case and the Door](case-and-door.md) | How the carrying Case and the pet Door select, accept and ignore presses, and the pet actions aimed at them. |
| [Fantasy Castle and the Haunted Mansion](fantasy-castle-and-haunted-mansion.md) | The Fantasy Castle and Haunted Mansion rooms: their objects, hosts, hourly gifts and species variants. |
| [Scene host characters](hosts.md) | The host character of each room: construction, gifts, the About Host dialog and the casts the original code makes on a host. |
| [The Kitchen and the Family Room](kitchen.md) | The Kitchen's cabinets and saved contents, containers and their child slots, and Family Room details. |
| [Mini-games](mini-games.md) | The rooms' mini-games (Scarab Crunch, Mr Knight, the Haunted Box, Mr Bonez and the obstacle course), their prizes and what happens with several pets out. |
| [The Mouse](mouse.md) | The Mouse that lives in the mousehole: its update, states, targets, contact with pets and what the original code asks of it when a pet holds or throws it. |
| [The Playpen](playpen.md) | Petz 4's empty room, brought back: its Go To row, its wallpapers, the Playpen Wallpaper group of General Options, the classic scroll bar and a stage the size of the page. |
| [The playscene Editor and custom playscenes](playscene-editor.md) | The original Editor as the port runs it: describing and saving a playscene, opening and leaving it, its objects, bitmaps and sounds, and playing in a custom playscene. |
| [Room contents and spawn inventory](room-contents.md) | What the original room code constructs in each room and what the port has checked. |
| [Restored rooms](restored-rooms.md) | The earlier game's rooms against Petz 5's, routine by routine: what is identical, what changed, the room data and prop art, and the profile each room needs, along with the earlier closets, Go To menu and transition scenes. |
| [Rooms in general](rooms.md) | What every room answers to the engine, footprints, and small room-wide matters that do not belong to one room. |
| [The Salon and the clothes closet](salon-and-clothes-closet.md) | The Salon room, its tools and shower, and the clothes closet: its list, wheel, search and how garments are put on a pet. |
| [Scene travel (Go To)](scene-travel.md) | How the game leaves one room and enters another: the Go To command, the teardown and construction order and the port's handling of room modules. |
| [Sprite bases: clocks, pillows and throwables](sprite-bases-clocks-pillows-and-throwables.md) | Traced engine bases `Sprite_Cloc`, `Sprite_Pill`, `Sprite_Stic`, `Sprite_Hoop`, `Sprite_Dirt`, `Sprite_Toss` and `Sprite_WCan`, with the routine addresses for each behaviour. |
| [Sprite bases: grooming, bottles, seeds, mugs and creatures](sprite-bases-grooming-garden-and-creatures.md) | Traced engine bases `Sprite_Brus`, `Sprite_Chew`, `Sprite_Spra`, `Sprite_Mist`, the seed base, `Sprite_HotC`, `Sprite_Crab` and `Sprite_Fthr`, with the routine addresses for each behaviour. |
| [Sprite bases: stools, balls, baskets, presents and food](sprite-bases-holders-and-food.md) | Traced engine bases `Sprite_Stol`, `Sprite_Ball`, `Sprite_Bask`, `Sprite_Pres`, `Sprite_Bowl`, `Sprite_Food`, `Sprite_Crum`, `Sprite_Milk` and `Sprite_Bone`, with the routine addresses for each behaviour. |
| [Sprite base: tug toys](sprite-tugs.md) | The traced engine base `Sprite_Tugs`: hold projection, the shared tugging update, two-point alignment, rotation toward the pet, the player's tug, and how a pet gathers, selects and acquires a toy to tug. |
| [Native sprite inventory](sprites.md) | An inventory of the sprite classes of the original Petz 5 installation, made by reading its files as bytes: what the generated tables contain, how to reproduce them and what the evidence does and does not show. The traced engine bases are on the pages listed in the folder index. |
| [Toy families](toy-families.md) | Toys that share one class, family by family, and the earlier-game toys the port restores, with what each family needs from the port. |
| [Pets and toys](toy-interactions.md) | What happens between a pet and a toy outside the toy's own class: holes, scratching posts, chew toys, carrying, nosing a toy away, swatting, the sled and toy modules that register behaviours. |
| [Toy classes in the port](toys-in-the-port.md) | The port's implementation of individual toy classes: bowls, treat boxes, food, mugs, spray bottles, feeding toys, the Auto-Rolling Ball, the Music Box, the garden toys and the plush toys. |
| [Toy modules](toys.md) | A native analysis of the original `.toy` modules: how a module is built, how toys are spawned at run time, garments, the reconstruction order, Cleanup slots, the toy soak and the limits of what was verified. |
| [Weather Effects](weather.md) | Room choices, rare thunderstorms and fog, Wild West sandstorms and how rain and snow particles sleep between showers. |

## Bugs

For defects across all Petz 5 systems, see the [original-game bug index](../original-game/README.md#bugs-of-the-original-game).

### Original

| Bug | Summary |
| --- | --- |
| [Olives, popcorn and cotton candy can be taken only at the top of the box](bugs/original/treats-taken-only-at-the-top-of-the-box.md) | A press on the visible olives, popcorn or cotton candy lifts the box instead of taking a treat. |
| [Xmas Tree decorations lose recent changes during Cabinet retirement](bugs/original/xmas-tree-decorations-lost-on-cabinet-retirement.md) | A Tree retired by a Kitchen cabinet loses its recent decoration changes. |
| [Legacy Easter Basket shifts when restored](bugs/original/easter-basket-shifts-when-restored.md) | Every save and reload moves a resting Easter Basket one pixel right and ten down. |
| [Legacy Easter Basket descends when its Egg is taken](bugs/original/easter-basket-descends-when-its-egg-is-taken.md) | Each refill after its Egg is taken moves the Easter Basket nine pixels down. |
| [Saved toy ID collisions lose keyed state and nested contents](bugs/original/saved-toy-id-collision-loses-keyed-state.md) | A restored toy whose ID is taken reads its saved options and nested contents under its new ID. |
| [Leaving the Kitchen can discard a stored toy's nested contents](bugs/original/leaving-the-kitchen-discards-nested-contents.md) | A toy stored in a cabinet loses its nested contents, such as a Paint Can's Brush, when the Kitchen is left. |
| [Night Lights crash when a container owns them](bugs/original/night-lights-crash-in-a-container.md) | A Cat or Paw Night Light inside a Basket crashes the game through an unchecked cast. |
| [The Unicorn can enter a room without visible or clickable geometry](bugs/original/unicorn-enters-a-room-without-geometry.md) | The Unicorn can enter the Fantasy Castle with a zero-size rectangle, invisible and unclickable. |
| [Deleting a Stool after moving it to Crib leaks its boundaries](bugs/original/stool-deleted-from-the-crib-leaks-its-boundaries.md) | A Stool deleted after a move to the Crib leaks its two boundaries. |
| [Outer Salon clothing thumbnails are visible but cannot be picked up](bugs/original/outer-closet-thumbnails-cannot-be-picked-up.md) | The outer column's garments cannot be picked up at their visible centres. |
| [Returning an hourly Mansion gift to the Case leaves a freed pointer](bugs/original/hourly-mansion-gift-leaves-a-freed-pointer.md) | An hourly gift returned to the Case leaves a freed pointer in the room. |
| [A Yellow Flying Disk gift can be lost to a misspelled filename](bugs/original/yellow-flying-disk-lost-to-a-misspelled-name.md) | Prize and hourly lists name a "Yellow Flying Disc", so that toy is never made. |
| [An item in a Kitchen cabinet is drawn over the open door](bugs/original/cabinet-item-drawn-over-the-open-door.md) | An item stored beside a cabinet's open door is drawn over the door's edge. |
| [The Case takes a Hermit Crab it cannot show, and the game crashes](bugs/original/case-takes-a-hermit-crab-and-crashes.md) | The Case accepts a Hermit Crab it cannot show, and pressing its row crashes the game. |
| [A Surprise lid left out of its present can never be put away](bugs/original/surprise-lid-can-never-be-put-away.md) | A lid lifted out of its present is refused by the Case and stays in the room for good. |
| [A Bubble Maker taken out of its present can never be put away](bugs/original/bubble-maker-can-never-be-put-away.md) | A Bubble Maker dragged out of its present stays in the room for good. |
| [The Music Box ignores the second press of a double-click](bugs/original/music-box-ignores-a-double-click.md) | The second press of a double-click does not operate the Music Box's button. |
| [A loose Paint Brush is refused by the Toy Case](bugs/original/loose-paint-brush-refused-by-the-case.md) | A loose Paint Brush is caseable but refused by the Case's last admission test. |
| [Saving a playscene leaks its serialized copy](bugs/original/saving-a-playscene-leaks-its-copy.md) | Every save and every exit of the Editor loses a serialized buffer. |
| [The obstacle course leaks its ledges and its Gold Hoop](bugs/original/obstacle-course-leaks-ledges-and-gold-hoop.md) | The obstacle course removes its ledges and Gold Hoop without deleting them. |
| [Mr Bonez never shows the Yellow tile](bugs/original/mr-bonez-never-shows-the-yellow-tile.md) | Mr Bonez draws colours 0 to 4 only, so the Yellow tile never lights. |
| [Seed plants request animation groups missing from the original artwork](bugs/original/seed-plants-request-missing-animation-groups.md) | Seed plants ask for animation groups their artwork lacks, so those transitions are skipped. |
| [WatchSnowman rejects both coal and carrots](bugs/original/watchsnowman-rejects-coal-and-carrots.md) | The Snow Scene's WatchSnowman goal requires a target that is coal and carrot at once. |
| [WatchSnowman waits without a plan](bugs/original/watchsnowman-waits-without-a-plan.md) | After its approach the goal can be left with no plan and nothing that ends it. |
| [Kitchen windows leak their auxiliary handle filmstrips](bugs/original/kitchen-windows-leak-handle-filmstrips.md) | Kitchen windows and tap handles leak two handle filmstrips at every visit. |
| [Area backdrop allocations survive scene reload and destruction](bugs/original/area-backdrops-are-never-released.md) | A room's day, night and dusk backdrops are never released. |
| [Carrying Case destruction loses downloaded thumbnails](bugs/original/case-destruction-loses-its-thumbnails.md) | The Case's destructor frees the thumbnail array but not the thumbnails. |
| [Removing an absent ledge corrupts the room list](bugs/original/removing-an-absent-ledge-corrupts-the-list.md) | Removing a ledge that is not in the room damages the ledge list. |
| [The cat dancer wire can write past the screen buffer](bugs/original/cat-dancer-wire-writes-past-the-buffer.md) | The Cat Dancer's wire can write up to 4 bytes past the stage bitmap. |
| [The Red Toy Car's saved horn is never read back](bugs/original/red-toy-car-horn-never-read-back.md) | The Red Toy Car writes and reads its horn under different keys. |
| [Dogs do not dance to the Music Box](bugs/original/dogs-do-not-dance-to-the-music-box.md) | A dog's Music Box dance frames are in the Petz 3 format and fail to load. |
| [A Music Box keeps playing after its lid is shut or it is put away](bugs/original/music-box-keeps-playing-when-shut.md) | A Music Box can replay another box's cached song and never stop it. |
| [An Enchanted Box keeps playing its jingle after it is shut or put away](bugs/original/enchanted-box-keeps-playing-when-shut.md) | An Enchanted Box can replay another box's jingle and never stop it. |
| [The Editor's sound list leaks its selection buffer](bugs/original/editor-sound-list-leaks-its-selection.md) | Every click in an Editor sound list leaks its selection buffer. |
| [The Editor's "Double-Click a sound to play!" plays nothing](bugs/original/editor-double-click-plays-nothing.md) | A double-click on an Editor sound plays nothing. |
| [A press on the Case starts the mini-game behind it](bugs/original/press-on-the-case-starts-the-mini-game.md) | A press on the Case starts the mini-game whose rectangle lies behind it. |
| [Three toys have incorrect red and blue descriptors](bugs/original/three-toys-have-red-and-blue-swapped.md) | Three toys carry the red colour value for blue art or the reverse. |
| [Silver Hoop is described as yellow](bugs/original/silver-hoop-described-as-yellow.md) | The Silver Hoop carries the Gold Hoop's yellow colour value. |
| [Green Carpet is described as blue](bugs/original/green-carpet-described-as-blue.md) | The Green Carpet carries the Blue Carpet's colour value. |
| [Scratching posts lack sharpening properties and approach geometry](bugs/original/scratching-posts-lack-sharpening-properties.md) | The posts lack the sharpening property and an approach boundary. |
| [Wild West pump pushes passing pets down to its base](bugs/original/wild-west-pump-pushes-pets-down.md) | The floor map under the pump pulls a passing pet down by up to 174 pixels. |
| [Desert Tortoise leaves stale pixels when changing direction](bugs/original/desert-tortoise-leaves-stale-pixels.md) | A change of direction leaves pieces of the previous film on screen. |
| [Snow Scene selects an unrelated animation instead of sliding](bugs/original/snow-slide-plays-an-unrelated-animation.md) | RunAndSlide passes a generic action as a species action, so the pet does not slide. |
| [Choosing a playscene in the Editor loses its flying sprites' pictures](bugs/original/choosing-a-playscene-leaks-flying-sprite-pictures.md) | Choosing a playscene in the Editor leaks its flying sprites' pictures. |
| [Saving over a playscene empties the place of the game window](bugs/original/saving-over-a-playscene-empties-the-window-place.md) | Saving over a playscene leaves the game window's saved place empty. |
| [The clothes closet scrolls into empty shelves](bugs/original/clothes-closet-scrolls-into-empty-shelves.md) | The closet scrolls past its garments into bare shelves. |
| [The South Seas ship jumps back while it waits](bugs/original/south-seas-ship-jumps-back-while-it-waits.md) | The waiting ship restarts its turn from the first frame and jumps back. |
| [Arabia's host almost never brings a gem or a Scarab](bugs/original/arabia-host-almost-never-brings-a-gift.md) | Two 1-in-100 gates make the Arabia host's gem or Scarab practically never seen. |
| [A doubloon a host or a pet holds is drawn lying flat below it](bugs/original/held-doubloon-drawn-lying-flat.md) | A held doubloon plays its dropped animation and lies flat below its holder. |
| [Entry doubloons and host-gifted jewels are invisible](bugs/original/entry-doubloons-and-gifted-jewels-are-invisible.md) | Entry doubloons have no resting group and gifted jewels never step their film. |
| [The Beach Ball only rolls one way](bugs/original/beach-ball-only-rolls-one-way.md) | The direction clamp uses max, so the Beach Ball shows one rolling direction. |
| [The Parrot Plush never calms down](bugs/original/parrot-plush-never-calms-down.md) | The Parrot Plush never resets its match count and keeps squawking. |
| [A pet that lets go of a spray bottle sprays it](bugs/original/a-pet-that-lets-go-of-a-spray-bottle-sprays-it.md) | A bottle that a pet lets go of sprays, and the covered pets are punished. |
| [A pet in front of the suitcase stops the slider drag](bugs/original/pet-in-front-of-the-case-stops-the-slider-drag.md) | A pet in front of the Case claims the click and ends a slider drag. |
| [The Haunted Box counts ghosts that never finish](bugs/original/haunted-box-counts-ghosts-that-never-finish.md) | Ghosts deleted with their scene stay counted, so the boxes stop sending ghosts. |
| [South Seas never buries its treasure](bugs/original/south-seas-never-buries-its-treasure.md) | The dig test asks for region 0, which the South Seas never defines. |
| [Message bottles are placed by a height](bugs/original/message-bottles-are-placed-by-a-height.md) | A message bottle's y coordinate is a height, so it lands at the left edge. |
| [A press on the Wild West pump handle also presses the Case behind it](bugs/original/pump-handle-press-also-presses-the-case.md) | The pump handle does not claim the pointer, so a press also reaches the Case. |
| [Butterflies teach pets about themselves](bugs/original/butterflies-teach-pets-about-themselves.md) | The butterfly's learning loop targets each pet itself. |
| [Toys held by the Case are destroyed](bugs/original/cleanup-destroys-toys-held-by-the-case.md) | Cleanup deletes the toys resting on the Case without giving them a row. |
| [A hat off the pet always wears its dog version](bugs/original/hat-off-the-pet-shows-its-dog-version.md) | A loose More garment always shows its dog version. |
| [The shower sound can start three times at once](bugs/original/shower-sound-can-start-three-times.md) | The Salon shower can start its sound three times in one update. |
| [Catch smokes outlive their scarab](bugs/original/catch-smokes-outlive-their-scarab.md) | The last catch smokes stay in Arabia after Scarab Crunch ends. |
| [A late press changes your Mr Knight choice](bugs/original/late-press-changes-the-mr-knight-choice.md) | A press during the knight's reveal replaces the player's choice. |

### Port

| Bug | Summary |
| --- | --- |
| [Pet missing after Case admission and Temple travel](bugs/port/pet-missing-after-case-admission-and-temple-travel.md) | Travel sent the pet back into the Case because the admission check counted a pet still waiting at the closed door. |
| [A press on the name tag of a pet that was out stopped the game](bugs/port/case-name-tag-press-stopped-the-game.md) | The Case input called two world services that were never written. |
| [Go To out of the Nursery after a birth stopped the game](bugs/port/go-to-out-of-the-nursery-stopped-the-game.md) | The previous-scene global was not ported, so MovePetz stopped the game. |
| [A crab's first walk stopped the game](bugs/port/crabs-first-walk-stopped-the-game.md) | The crab compared its Match table by object identity instead of by address. |
| [The Beach props were missing from the drop-target routing](bugs/port/beach-props-missing-from-the-drop-target-routing.md) | The Beach clouds, plane and wave had no drop-target route. |
| [Dropping the Treasure Chest stopped the game](bugs/port/dropping-the-treasure-chest-stopped-the-game.md) | The ship's +1bc was not routed for the drop-target search. |
| [The widescreen ship jittered while leaving South Seas](bugs/port/widescreen-ship-departure-jitter.md) | Widescreen placement interpolated motion already contained in the changing native frames. |
| [Exiting a widescreen room tried to resize a destroyed window](bugs/port/widescreen-close-retired-window.md) | Widescreen disposal rebuilt the display after confirmed Exit had retired its window. |
| [A narrow window stopped the game every hour in the Haunted Mansion](bugs/port/narrow-window-stopped-the-haunted-mansion-every-hour.md) | The mansion props' +34 was not routed for AlpoSprite physics. |
| [A press on the Haunted Mansion's clock stopped the game](bugs/port/press-on-the-mansion-clock-stopped-the-game.md) | The mansion props' grab slots were not routed. |
| [Kitchen cabinet and window sounds used wrong output records](bugs/port/kitchen-sound-calls-used-wrong-records.md) | Two Kitchen sound calls got output records of the wrong place or size. |
| [A toy entering a container inside another container stopped the game](bugs/port/toy-in-a-nested-container-stopped-the-game.md) | The parent FixRects call was routed only for a few classes. |
| [Leaving the room while the Bird Feeder hangs stopped the game](bugs/port/leaving-the-room-while-the-feeder-hangs-stopped-the-game.md) | Area exit did not answer the slots it asks of the feeder's birds. |
| [Pets in the Editor stopped the game](bugs/port/pets-in-the-editor-stopped-the-game.md) | The Editor Area's slots for pets were not routed. |
| [A second placement attempt of a new Editor object failed](bugs/port/a-second-placement-attempt-failed.md) | Each placement attempt took a fresh view of the Case link. |
| [Leaving a scene with a held toy stopped the game](bugs/port/leaving-a-scene-with-a-held-toy-stopped-the-game.md) | Pet Area exit did not run DetachSprites. |
| [Close stopped on the first live Snow Globe flake](bugs/port/close-stopped-on-a-snow-globe-flake.md) | The flake's self-removal was treated as a bare return. |
| [Carrying the Cuckoo Clock stopped the game](bugs/port/carrying-the-cuckoo-clock-stopped-the-game.md) | The Cuckoo Clock's hold point and drop had no routes. |
| [The browser checkpoint could read a freed Desert Tortoise](bugs/port/checkpoint-could-read-a-freed-tortoise.md) | The Wild West's slot kept naming a destroyed Tortoise. |
| [The Surprise's lid and Bubble Maker kept stale rectangles](bugs/port/surprise-contents-kept-stale-rectangles.md) | The present's SetRects got the caller's 0 after a move. |
| [The first butterfly in the Back Yard stopped the game](bugs/port/first-butterfly-stopped-the-game.md) | The butterfly and flower checks went to a router without the Back Yard leaves. |
| [A butterfly at the end of its life was deleted at once](bugs/port/butterfly-deleted-at-once.md) | The butterfly read the Shell's screen rectangle as a number. |
| [A walking crab past the left screen edge stopped the game](bugs/port/crab-past-the-left-edge-stopped-the-game.md) | A reused frame slot kept its pointer type when the crab stored a negative point. |
| [Snow decorations lost their metadata on a refresh](bugs/port/snow-decorations-lost-their-metadata.md) | Decoration metadata was not kept across a refresh. |
| [Putting an item into a Kitchen cabinet stopped the game](bugs/port/putting-an-item-into-a-kitchen-cabinet-stopped-the-game.md) | The cabinet had no route for the GetMoreRoom of a present or a Paint Can. |
| [A toy put into the fridge by hand stopped the game](bugs/port/fridge-drop-sound-stopped-the-game.md) | The fridge's drop sound got a stand-in for its sound handle. |
| [A Paint Brush released over a Paint Can stopped the game](bugs/port/paint-brush-over-a-paint-can-stopped-the-game.md) | The shared toy route lacked the +150 slot. |
| [A Coal Bag taken back out of a cabinet stopped the game](bugs/port/coal-bag-out-of-a-cabinet-stopped-the-game.md) | The shared toy route lacked the cabinet's FixRects. |
| [Drawing recolored coal stopped the game](bugs/port/colored-coal-drawing-stopped-the-game.md) | Private recolored filmstrips did not expose the sprite pointer array required by drawing. |
| [Restoring colored coal stopped initialization](bugs/port/colored-coal-save-initialization.md) | The initialization dispatcher omitted the inherited dirty callback used after restoring a color. |
| [A thrown Mouse stopped the game](bugs/port/a-thrown-mouse-stopped-the-game.md) | A falling Mouse's physics slot had no route. |
| [A pet taking a Mouse from the hand stopped the game](bugs/port/a-pet-taking-a-mouse-from-the-hand-stopped-the-game.md) | Scene membership did not run the Mouse's Removed and Added bodies. |
| [A Mouse asked whether it is a cat stopped the game](bugs/port/a-mouse-asked-whether-it-is-a-cat-stopped-the-game.md) | The goal filters had no IsCat or IsDog answer for a MouseSprite. |
| [A Flowers toy outside the Family Room stopped the game](bugs/port/flowers-toy-outside-the-family-room-stopped-the-game.md) | The flower's room query and butterfly cast were answered for a few rooms only. |
| [The Vacuum failed on a mouse holding a floor toy](bugs/port/vacuum-failed-on-a-mouse-holding-a-toy.md) | Two routes for a mouse's Host and FixRects were missing. |
| [The Vacuum stopped the game when it reached a seed](bugs/port/vacuum-stopped-on-a-seed.md) | The toy update router had no route for the seeds' +6c. |
| [Dropping a Catnip Plant outdoors stopped the game](bugs/port/dropping-a-catnip-plant-outdoors-stopped-the-game.md) | The toy dispatcher had no route for the plant's speed. |
| [A picture frame's basket check stopped the game](bugs/port/picture-frame-basket-check-stopped-the-game.md) | The picture frames' +240 had no route. |
| [Pet calls on the Enchanted Box, Haunted Box and cursor stopped the game](bugs/port/pet-calls-on-the-boxes-and-the-cursor-stopped-the-game.md) | The boxes and the cursor lacked the shared Alpo bodies pets read. |
| [The exit door's sound stopped the game now and then](bugs/port/exit-door-sound-stopped-the-game.md) | A 16-byte record was reused for a 20-byte sound handle. |
| [A pet's footsteps in the Editor stopped the game](bugs/port/pet-footsteps-in-the-editor-stopped-the-game.md) | The Editor's footprint letters were missing. |
| [A toy dropped while the obstacle course runs stopped the game](bugs/port/toy-dropped-during-the-obstacle-course-stopped-the-game.md) | The obstacle course did not answer the drop tests. |
| [The Adoption Center's butterfly could stop the game](bugs/port/adoption-center-butterfly-could-stop-the-game.md) | The butterfly's cast asked for a missing host service. |
| [Restored Adopt Now lettering was white](bugs/port/restored-adoption-button-caption-color.md) | The translated caption did not retain the original yellow lettering. |
| [The Back Yard's arriving butterfly could stop the game](bugs/port/back-yard-butterfly-arrival-could-stop-the-game.md) | The butterfly's cast asked for a missing host service. |
| [Cleanup with a Mouse holding a toy stopped the game](bugs/port/cleanup-with-a-mouse-holding-a-toy-stopped-the-game.md) | The removed sprite's +1c and +20 were answered only for live tables. |
| [A Paint Brush dropped on an empty cabinet cell stopped the game](bugs/port/paint-brush-on-an-empty-cabinet-cell-stopped-the-game.md) | The toy update dispatcher lacked the Hosts' +68. |
| [A pet carrying the Haunted Box stopped the game](bugs/port/carrying-the-haunted-box-stopped-the-game.md) | Held-sprite drawing and tugging accepted only listed kinds. |
| [Bumping a Christmas toy stopped the game](bugs/port/bumping-a-christmas-toy-stopped-the-game.md) | The Christmas toys' +274 had no handler. |
| [Dropping a Christmas decoration stopped the game](bugs/port/christmas-decoration-drop-crash.md) | Tree ejection reached an unhandled inherited physics slot. |
| [A pet walking toward the Family Room scenery stopped the game](bugs/port/pet-walking-toward-family-room-scenery-stopped-the-game.md) | The locomotion dispatcher lacked the scenery's speed query. |
| [A Paint Brush put into a Wicker Basket stopped the game](bugs/port/paint-brush-into-a-wicker-basket-stopped-the-game.md) | The Basket's inherited +68 had no dispatch. |
| [Releasing a toy in a custom playscene stopped the game](bugs/port/releasing-a-toy-in-a-custom-playscene-stopped-the-game.md) | The custom room's event-sound slot was not routed. |
| [The Editor opening a playscene with missing pictures stopped the game](bugs/port/editor-opening-a-playscene-with-missing-pictures-stopped-the-game.md) | A synchronous task reached an asynchronous platform intent. |
| [A dog burying a toy on the Beach or in the Back Yard stopped the game](bugs/port/dog-burying-a-toy-outside-the-family-room-stopped-the-game.md) | The drop-target Host dispatch did not know the hole. |
| [A cat swatting the Bird Feeder stopped the game](bugs/port/swatting-the-bird-feeder-stopped-the-game.md) | The toy update dispatcher lacked +274 for four classes. |
| [A painted cat picking up the Paint Brush stopped the game](bugs/port/painted-cat-picking-up-the-paint-brush-stopped-the-game.md) | The toy update dispatcher lacked +68 and +18c for breed tables. |
| [A butterfly choosing the cursor, a hole or the Enchanted Box stopped the game](bugs/port/butterfly-choosing-the-cursor-a-hole-or-the-enchanted-box-stopped-the-game.md) | Butterfly targets lacked routes, and the hold point was misread. |
| [A toy asked whether it is a cat stopped the game](bugs/port/a-toy-asked-whether-it-is-a-cat-stopped-the-game.md) | The fight filter's IsCat question had no answer for toys. |
| [A Sled dropped on the Coal Bag stopped the game](bugs/port/sled-dropped-on-the-coal-bag-stopped-the-game.md) | The toy dispatcher answered only +150 of the drop-test bytes. |
| [A riding Sled jumped to the opposite screen edge on every move](bugs/port/riding-sled-jumped-to-the-opposite-edge.md) | The Sled read the Shell's screen rectangle by offsets. |
| [Circus machine background patches](bugs/port/circus-machine-background-patches.md) | Pump and dial frames carried old tent and floor pixels over the wider room painting. |
| [Saved Desktop scene stopped startup](bugs/port/saved-desktop-scene-stopped-startup.md) | Restoring Desktop as the last scene could stop initialization before the first frame. |
| [A pet playing with a plush toy stops the game](bugs/port/plush-pet-action-routing.md) | Missing cat and dog action routes in plush behavior stopped the runtime. |
| [Wild West weather selector rejected sandstorms](bugs/port/wild-west-weather-selector.md) | The Wild West weather selector rejected port sandstorms even though the room supports them. |
| [Fog clipped under room fixtures and drew behind pets and toys](bugs/port/fog-clipped-under-room-assets.md) | Outdoor fog shaded background rectangles before actors and clipped beneath unlisted room fixtures, toys and pets. |
| [Wild West sandstorms were too faint to notice](bugs/port/wild-west-sandstorm-too-faint.md) | Active Wild West sandstorms altered too few pixels and blended into the daytime street. |
| [Wild West sandstorms drew behind saloon doors, the pump, tumbleweeds and pets](bugs/port/sandstorm-behind-room-sprites.md) | Wild West sandstorms shaded background pixels before actors and tumbleweeds, leaving props and pets unshaded on top. |
| [Hidden lair anchors fell inside widescreen rooms](bugs/port/widescreen-hidden-lairs.md) | Invisible lair anchors placed beyond the Classic playfield fell inside wider rooms. |
| [Activity regions stayed inside the original room](bugs/port/extended-room-activity-regions-stayed-small.md) | Activities using native room regions stayed confined to the original room in widescreen. |
| [Pets walked out of view in cropped widescreen rooms](bugs/port/widescreen-pets-walked-out-of-view.md) | In restored outdoor widescreen rooms, pets walked out of view and stayed offscreen. |
| [Items fell from widescreen ledges after room travel](bugs/port/widescreen-ledge-items-fell-after-travel.md) | Items placed on added or extended Petz 4 ledges fell when revisiting the room. |
| [Visible joins in the wide Nursery](bugs/port/wide-nursery-visible-joins.md) | The widescreen Nursery mixed the original background with mismatched wallpaper grain and floor planks. |
| [The widescreen Nursery kept the Classic running area](bugs/port/wide-nursery-running-zone.md) | The Nursery showed a wider floor, but pets stayed within the original Classic centre. |
| [The widescreen Beach's left floor began at the umbrella's foot](bugs/port/widescreen-beach-left-floor.md) | The left extension of the restored Beach did not open its walkable sand past the umbrella foot. |
| [The floor ran up the walls in the widescreen Arabia room's added sides](bugs/port/widescreen-arabia-wall-floor.md) | Walkable floor geometry climbed up the added side walls in the widescreen restored Arabia room. |
| [The dishwasher's top was not a ledge in the widescreen restored Kitchen](bugs/port/widescreen-kitchen-dishwasher-top-no-ledge.md) | The dishwasher top across the old left edge lacked ledge support in the widescreen restored Kitchen. |
| [Ants disappeared when their entry target was picked up](bugs/port/back-yard-ants-disappear-during-entry.md) | Picking up the food attracting entering Back Yard ants made visible ants disappear immediately. |
| [Loading the Back Yard ant model stopped the game](bugs/port/back-yard-ant-loading-task.md) | Entering the Back Yard before its ant model loaded could stop the game with an unknown save intent. |
| [Long toy animations could stop playback](bugs/port/imported-toy-animation-queue.md) | Imported toys with animation sequences longer than 256 frames could stop playback. |
| [Taking a toy from the Toy Closet stopped the game](bugs/port/toy-closet-pickup-stops-runtime.md) | Taking a starter or ball-family toy from the restored Toy Closet hit an unhandled toy virtual. |
| [Mixed lighting during widescreen room changes](bugs/port/widescreen-room-transitions.md) | Changing time or weather could leave a dark rectangle in the middle of a sunlit widescreen room. |
| [Widescreen rooms stayed in Classic size after a server update](bugs/port/widescreen-rooms-after-server-update.md) | Entering a widescreen room or changing its lighting during a server restart could leave the room in Classic size until toggled off and back on. |
| [Texture bands around widescreen room frames](bugs/port/widescreen-texture-bands.md) | Restored widescreen rooms could show rectangular texture boundaries around the original frame. |
| [Darker carpet edges outlined the old frame in the widescreen Toy Closet](bugs/port/widescreen-toy-closet-frame-outline.md) | A thin darker line in the carpet outlined the original frame in the widescreen Toy Closet. |
| [A brighter last row and first lawn column outlined the old frame in the widescreen Back Yard](bugs/port/widescreen-back-yard-frame-outline.md) | A thin lighter line in the lawn outlined the original frame in the widescreen Back Yard. |
| [The widescreen Back Yard's fence dropped at the old right edge](bugs/port/widescreen-back-yard-fence-step.md) | The fence right of the original rectangle stood lower than the fence at the old right edge. |
| [The widescreen Back Yard's posts and gap lines ran in steps](bugs/port/widescreen-back-yard-stepped-fence-lines.md) | Fence posts and dark picket gap lines stepped downward in both widescreen Back Yard wings. |
| [The far tree and the cut leaves ended in pasted shapes at the widescreen Back Yard's old right edge](bugs/port/widescreen-back-yard-right-edge-ends.md) | The far tree behind the fence ended in a sharp pasted shape just right of the original edge. |
| [Sky showed between trees and picket tops in the widescreen Back Yard](bugs/port/widescreen-back-yard-sky-behind-picket-tops.md) | Thin strips of sky showed between the trees and picket tops on the far left. |
| [The first picket stepped at the widescreen Back Yard's old left edge](bugs/port/widescreen-back-yard-first-picket-step.md) | The picket split by the original left edge stood four rows higher on the left side. |
| [The big tree's crown changed tone at the widescreen Back Yard's old left edge](bugs/port/widescreen-back-yard-crown-tone.md) | The lower tree crown shifted tone vertically along the original left edge. |
| [The widescreen Back Yard's right wing repeated one picket top](bugs/port/widescreen-back-yard-repeated-picket-top.md) | All nine picket tops in the right wing repeated the same shape. |
| [The picket tops' outline had gaps in the widescreen Back Yard's wings](bugs/port/widescreen-back-yard-picket-top-outlines.md) | The dark outline along picket tops against the sky had gaps in both wings. |
| [A greyer last column outlined the old frame in the widescreen restored Kitchen](bugs/port/widescreen-kitchen-frame-outline.md) | A thin grey line ran down the floor and stove along the original right edge. |
| [The open fridge door ended at the old left edge in the widescreen restored Kitchen](bugs/port/widescreen-kitchen-fridge-door-cut.md) | The open fridge door cut off vertically along the original left edge. |
| [The open fridge kept its daytime colours at night in the widescreen restored Kitchen](bugs/port/widescreen-kitchen-fridge-daylight-at-night.md) | At night the open fridge appeared as a lighter daytime rectangle in the dark Kitchen. |
| [The open fridge door rose above the cabinet in the widescreen restored Kitchen](bugs/port/widescreen-kitchen-fridge-top-profile.md) | The open fridge door had a tall rounded cap rising above the fixed cabinet rim. |
| [Small corner joins in the widescreen restored Kitchen fridge](bugs/port/widescreen-kitchen-fridge-corner-joins.md) | The open fridge showed rough cap edges and a jagged notch along its upper rim. |
| [Daytime patches around the nighttime Kitchen taps](bugs/port/widescreen-kitchen-moving-fixture-lighting.md) | Moving tap handles, water and open windows kept daytime sprite colors in the nighttime Kitchen. |
| [Detached pixels beside the restored Kitchen's open tap handles](bugs/port/restored-kitchen-tap-handle-specks.md) | Open tap handles showed a detached gold pixel when the Kitchen window was also open. |
| [A darker strip of the last column marked the old right edge in the widescreen Beach](bugs/port/widescreen-beach-frame-outline.md) | A thin darker line marked the original right edge in the sunlit far dune. |
| [A darker first column outlined the old frame in the widescreen restored Gypsy Circus](bugs/port/widescreen-circus-frame-outline.md) | A thin darker line marked the original left edge down the tent and lit ground. |
| [Seams and repeated buildings in the widescreen Circus interior](bugs/port/widescreen-circus-interior-artwork.md) | Tent stripes, ground and buildings showed seams and repeats around the original Circus frame. |
| [The widescreen Gypsy Circus travel scene's sky was streaked and stepped at the old edges](bugs/port/widescreen-circus-travel-scene-sky.md) | The night sky showed vertical streaks and brightness steps at the original left and right edges. |
| [A band below the old frame in the widescreen Gypsy Circus travel scene](bugs/port/widescreen-circus-travel-scene-bottom-band.md) | A visible band ran along the bottom edge of the original Circus travel rectangle. |
| [Visible frame edges in the widescreen Gypsy Circus travel scene](bugs/port/widescreen-circus-travel-scene-frame-outline.md) | The original 1024 by 768 rectangle edges remained visible inside the wider Gypsy Circus travel view. |
| [A darker first column and last row outlined the old frame in the widescreen South Seas Island](bugs/port/widescreen-south-seas-frame-outline.md) | Thin darker lines marked the original left and bottom edges across the sea and sand. |
| [Clipped stones and a palm seam in the widescreen South Seas Island](bugs/port/widescreen-south-seas-clipped-rocks-and-palms.md) | Stones were clipped at the original side edges and palm foliage showed a straight break on the right. |
| [Water footprints appeared on dry sand in the wide South Seas room](bugs/port/wide-south-seas-water-steps.md) | Pets left water splashes on dry sand in the widescreen South Seas Island room. |
| [South Seas fell back to Classic when loading its wave](bugs/port/widescreen-south-seas-wave-resource-fallback.md) | Restored Petz 4 South Seas could stay at Classic size when widescreen was enabled. |
| [The original frame remained visible in the widescreen South Seas Island travel scene](bugs/port/widescreen-south-seas-travel-scene-frame-outline.md) | The original 1024 by 768 rectangle edges remained visible inside the wider South Seas ocean. |
| [A darker line in the sky marked the old right edge of the widescreen Snow Scene](bugs/port/widescreen-snow-scene-sky-line.md) | A short darker line appeared in the open sky along the original right edge. |
| [Seams and repeated terrain in the widescreen Snow room and intro](bugs/port/widescreen-snow-artwork.md) | The restored Petz 4 Snow room and travel intro showed seams and repeated terrain around the original frame. |
| [A darker last row and first column outlined the old frame in the widescreen Arabia room](bugs/port/widescreen-arabia-frame-outline.md) | Thin dark lines marked the original bottom and left edges in the restored Arabia floor. |
| [A darker last row and first column outlined the old frame in the widescreen Arabia travel scene](bugs/port/widescreen-arabia-travel-scene-frame-outline.md) | Thin dark lines marked the original bottom and left edges in the Arabia travel scene. |
| [Blue speck beside the widescreen Family Room curtain](bugs/port/widescreen-family-room-curtain-speck.md) | An isolated blue speck appeared on the wall beside the lower right corner of the curtain. |
| [Bright block beside the nighttime Family Room window latch](bugs/port/widescreen-family-room-night-window-glare.md) | The closed Family Room window showed a bright blue block beside its latch at night. |
| [Beach ambience starts at the old frame](bugs/port/beach-ambience-starts-at-old-frame.md) | Beach clouds and planes spawned at the original picture edge inside the expanded widescreen sky. |
| [Restored Beach ambience kept daytime colours at night](bugs/port/restored-beach-daytime-fixtures-at-night.md) | Moving clouds, planes and waves kept daytime colours against the nighttime restored Beach backdrop. |
| [Restored Wild West props kept daytime colours at night](bugs/port/restored-wild-west-daytime-props-at-night.md) | The Wild West pump, trough, saloon doors and wanted poster kept daytime palettes at night. |
| [Plan 24 had no docking route for the Wild West trough](bugs/port/wild-west-trough-drinking-dock.md) | Plan 24 lacked the mouth offset calculation for pets approaching the Wild West trough. |
| [Case buttons overlap the skin frame](bugs/port/case-buttons-overlap-custom-skin-frame.md) | The upright Carrying Case placed a 108-pixel toolbar over a narrower custom skin opening. |
| [Pet paging arrows stay blue on a custom Case background](bugs/port/case-paging-arrow-colors.md) | Changing only the Case background left the pet paging arrows light blue. |
| [Custom Case colors obscure pet icons](bugs/port/custom-case-colors-obscure-pet-icons.md) | Choosing black text turned the pet icons beside names into black silhouettes. |
| [Repeated rain and snow in the Petz 4 Family Room window](bugs/port/family-window-weather.md) | The Petz 5 weather strip spacing did not match the Petz 4 Family Room window rail. |
| [A weather change could leave the room dark on return](bugs/port/interrupted-weather-fade.md) | Interrupting a Weather Effects fade could leave the room backdrop dark on return. |
| [Unlit Menorah candles flickered](bugs/port/menorah-flicker.md) | Hiding the two brightest Menorah flame colors left stray yellow flickering dots. |
| [Turning on a Petz 4 Kitchen tap drew a second handle](bugs/port/restored-kitchen-tap-placement.md) | The open Petz 4 Kitchen tap drew alongside the closed handle already painted on the backdrop. |
| [Pets could appear between parts of the Wild West pump](bugs/port/restored-wild-west-pump-draw-order.md) | Walking pets could sort between the upper and lower parts of the Wild West pump. |
| [Wall decorations moved when changing room sizes](bugs/port/wall-items-on-room-switch.md) | Mounted wall items shifted onto curtains or wrong walls when switching between widescreen and Classic rooms. |
| [Leaving the widescreen Circus could stop the game](bugs/port/widescreen-circus-fixture-travel.md) | Leaving the widescreen Circus could stop the game while tearing down room fixtures. |
| [The Yarn Ball string was compressed or missing](bugs/port/yarn-string.md) | The Yarn Ball strand used byte offsets for horizontal motion on a 3-byte-per-pixel surface. |
| [Custom item templates and multi-record dispensers were refused on import](bugs/port/custom-item-templates-and-dispensers.md) | Multi-record dispenser clones, adjective-edited retail items and C++ SDK item modules failed template or closet checks. |
