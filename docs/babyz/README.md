# Babyz Reframed

[Documentation](../README.md)

PF.Magic released Babyz in 1999. Reframed brings all seven rooms of the house to the browser and to Windows, macOS and Linux desktop apps, with single, twin and imported `.baby` adoptions, group play for up to three babies, voice controls, records and Baby Books.

Open **Babyz Reframed** from the [game chooser](https://reframed.petzonline.party/games/), download a [desktop installer](https://github.com/PetzReframed/Reframed/releases), or [build the stock house locally](assets.md). The hosted house opens on the same full-window loading screen as Petz Reframed and Oddballz Reframed, automatically loads the rooms while showing Babyz Reframed starting tips on the progress bar, and lets you swap the startup logo in **File > File Manager** under **Loading Screen**.

A new game opens an empty playable house without requiring a starter baby, and offers a one-time **Welcome Home** prompt to either **Create a Baby...** right away or **Explore House First**. Open **Babyz > Create a Baby...** at any time to design a single baby or twins in the live character creator (including an **Advanced** tab for adoption codes, seeds, development milestones, care, favorites, heterochromia and palette overrides), or use the **Babyz** menu directly to switch babies live in place, arrange **Play Together...**, visit **Grandma's House...** or **Rename Baby...** (and import saved `.baby` files through **File > File Manager...**). Press the house on the [corner bar](travel.md#the-button-bar) (or **Go To** on the [Petz Reframed Carrying Case](rooms.md#petz-reframed-carrying-case)) to change rooms. Hold a toy out to a baby or drag the baby to a new spot. **Help > Babyz Help...** suggests things to try in the current room and shows each baby's card with current wants, likes and skills to practice next.

## Menus and controls

| Menu | What you can do |
| --- | --- |
| File | Open **File Manager...**, **Picture Gallery...** or **Baby Book...**. Back up the whole family, rooms and books, or [restore one adoption](storage.md#restore) or the whole house from a ZIP. [Bring in toys and food](storage.md#bring-toys-from-an-original-room) from the original game’s room and cabinet files. [Download one adoption](storage.md#download-an-adoption) as a Reframed `.babyz.json` file or save a copy of an imported `.baby` with its current care. In the desktop app, choose **Exit** to save and close. |
| Options | Open [General Options...](options-and-menus.md#general-options), [Sound Options...](options-and-menus.md#sound-options), **Voice Commands...** (when the voice engine is available, including microphone **Practice...**), [Behavior Options...](options-and-menus.md#behavior-options), [Keybind Options...](options-and-menus.md#keybind-options) or [Online Options...](options-and-menus.md#online-options-help-dialogs-and-debug-options). Open [Debug Options...](options-and-menus.md#online-options-help-dialogs-and-debug-options) or run [Clean Up Toyz...](options-and-menus.md#clean-up-toyz) (with **Keep Items Hung On Walls** and **Keep Items On Ledges**). |
| Babyz | Quick-switch directly to any baby at home without reloading the page, open **Create a Baby...** (character creator studio with live rotatable multi-pose preview and **Advanced** tab for [adoption codes](storage.md#enter-a-code-in-the-stock-house)), or open **Play Together...**, **Grandma's House...** and **Rename Baby...**. |
| Tools | Open **Toy Case...** when the Petz Reframed Carrying Case is active. |
| Scene | Toggle [room-specific visitors and ambient sounds](options-and-menus.md#scene-menu) (**Disable Butterflies**, **Disable Bunny**, **Disable Outdoor Noises**, **Disable Leaking Faucet**, **Disable Refrigerator Hum**) or per-room **Turn Off Bubbles**. |
| Web | Open Reframed, GitHub, Discord or **Choose Another Game**. |
| Help | Open **Babyz Help...** for room tips and baby progress, **Report a Bug...**, **Welcome...**, **About...**, **Licence...**, **Babyz Guide**, or **Check for Updates** in the desktop app. |

Close a menu with Escape or click in the room. Open the [Baby Book](photos-and-baby-book.md) from the menu or with Ctrl+Z to view photos, edit captions, or import a bitmap or portrait from a `.baby` file.

## Desktop app

Babyz Reframed desktop builds are available for Windows x64, universal macOS and Debian/Ubuntu Linux (`Babyz-Reframed` installers on [GitHub Releases](https://github.com/PetzReframed/Reframed/releases), packaged by the [desktop workflow](../setup/ci.md#desktop-installers)).

- The desktop app serves the verified stock house on loopback (`127.0.0.1`) inside its own WebView profile and keeps saves, settings, Baby Books and photos in that profile.
- Use **File → Back Up** and **File → Restore** to move a household between a web browser and the desktop app ([storage and backups](storage.md)).
- The app adds **File → Exit** (which saves before closing), **Options → Online Options...**, **Help → Check for Updates**, and a **Restart** button on the bar when a downloaded update is ready.
- In **Babyz on the Web**, external links open in your default browser and the **Choose another game** link is hidden.

## Around the house

- **Playroom**: Throw the Rubber Star Ball, shake the Rattle, drive the Red Toy Car with the arrow keys (or touch arrows), play the Floor Piano and Drum, stack blocks from the Block Bucket, pop bubbles from the Bubble Machine, and explore 19 stock toys in the toy closet.
- **Nursery**: Put a tired baby into the crib to sleep, spin the mobile, hang and customize the Red Picture Frame (right-click to choose an uncompressed 8-bit BMP), and take any of the five picture books off the bookshelf to read together.
- **Kitchen**: Open the refrigerator, freezer, microwave and cabinets, run the sink faucets, arrange the letter magnets, seat babies in the high chairs, feed them with a Milk Bottle or Spoon, and warm snacks in the microwave.
- **Clothes Closet**: Dress babies from the clothes, socks, bottom and Misc closets, wash them in the bathtub, change dirty diapers at the changing table and diaper pail, and take the Thermometer, Medicine Bottle, Brush, Rag, Towel or Rubber Ducky from the medicine cabinet.
- **Family Room**: Play the fifteen built-in records (or [your own MIDI songs](songs.md#adding-your-own-records)) on the Record Player, seat babies on the couch, light the fireplace and hang the Cuckoo Clock.
- **Back Yard**: Ride the dinosaur slide, pour from the Watering Can, plant Tulip, Daisy and Rose seeds to grow flowers, and watch for visiting butterflies and the bunny.
- **Attic**: Sit or nap on the White and Blue Pillows, find extra frames, seeds and the bowl of flowers in the storage closet, and pack toys into the [travelling toy chest](rooms.md#the-travelling-toy-chest) (Frog, Hippo or red Chest) to carry them between rooms.
- **Care and illness**: Babies grow hungry and tired during play, need clean diapers, can catch colds or chicken pox, and take doses from the Medicine Dropper when sick ([illness and medicine](illness.md)).

## Pages

| Page | Contents |
| --- | --- |
| [Build the Babyz house](assets.md) | Converting, verifying and rebuilding the tracked Babyz assets, serving the stock house in the chooser and running rebuilt-house checks. |
| [Prepared room and house pages](prepared-pages.md) | Command-line tools for standalone room and house HTML files, private saved-baby builds, HTTP compression, page size and FLAC/WAV sound banks. |
| [Nursery resources, furnishings and toys](nursery.md) | Nursery inventory, filmstrips, crib toy host, first-entry placement, sound lists, prop behavior and ball/line/paint rasterization. |
| [Babyz rooms: contents, closets and interaction points](rooms.md) | Attic, Back Yard, Clothes Closet, Family Room and Playroom inventories, closets, travelling toy chests and saved room records. |
| [Kitchen furniture, food storage and high chairs](kitchen.md) | Kitchen doors, cabinets, food closet, microwave, sink, magnets, high chairs and food stains. |
| [Travel between the Babyz rooms](travel.md) | The corner button bar, House Navigation map, Carrying Case Go To, General Options, leaving and arriving, and Play Together across rooms. |
| [Menus, General Options and options windows](options-and-menus.md) | Menu bar shortcuts and groups, two-column General Options, 5-category Sound Options, Behavior Options, Keybind Options, per-room Scene toggles, Online Options, Debug Options, About and Licence. |
| [Baby poses, actions and saves](poses-and-saves.md) | Pickup, landing, saved appearance sections, toy preferences, goal attitudes and adoption codes. |
| [Inside a Babyz save](save-layout.md) | Binary layout of `.baby` files from header and care fields to appearance caches, word memory, development, illness and portraits. |
| [Baby action scheduling and autonomous play](autonomous-play.md) | Update timing, script queue, goal selection, vocalizations, poop, crying, tickling, bubbles, music and playmate interactions. |
| [Locomotion](locomotion.md) | Development stages, standing practice, crawling, obstacle dodging, turning, wants, play weights and walking toward toys. |
| [Feeding: high chairs, bottles, spoons and care fields](feeding.md) | High chairs, bottles, spoons, snacks, food fights, fullness/energy drift and care-field serialization. |
| [Sleep and the Nursery's crib](sleep.md) | Putting babies to bed, falling asleep and waking, sleeping in the hand or on the floor, leaving a baby in the crib and the Intercom. |
| [Illness and the chicken pox](illness.md) | Fever, sickness, chicken pox spots, long-absence recovery and medicine doses. |
| [Toys: the hand, the offer and the baby's play](toys.md) | Carrying toys, offers and reaches, toy catalog behavior across every closet and room, and Clean Up Toyz. |
| [Clothing](clothing.md) | Dressing and undressing, changing table, diaper pail, bathtub, bubble suit and saved outfits. |
| [The dolls' models](doll-models.md) | The six 3D doll models, version-14 skeleton and frame formats, comparison with Petz 5 and live browser drawing. |
| [The baby drawn live](live-drawing.md) | Live browser rendering of the baby, faces, irises, eyelids, lashes, expression layers, saved appearances and tears. |
| [Babyz browser storage, Back Up and Restore](storage.md) | Browser and desktop WebView storage keys, household rosters, code adoptions, ZIP backups, Restore checks and module loading. |
| [Voice recognition and the ViaVoice controls](voice-recognition.md) | Original ViaVoice integration, vocabulary lists, microphone button, Voice Rec menu, toy lessons, Say controls and Play Together addressing. |
| [Photos and the Baby Book](photos-and-baby-book.md) | Camera button, photo dialog, Picture Gallery, Baby Book window and File Manager imports and exports. |
| [Songs and the Record Player](songs.md) | Built-in CC0 MIDI arrangements, custom MIDI records, cabinet colors, Record Player controls and baby dance/listening reactions. |
| [Testing](testing/README.md) | Authored browser checks, rebuilt-house verification and local installation comparisons. |

Planned work and open investigations live on the [Reframed roadmap](https://github.com/orgs/PetzReframed/projects/1) and [Babyz issues](https://github.com/PetzReframed/Reframed/issues?q=is%3Aissue+is%3Aopen+Babyz+in%3Atitle).

## Bugs

### Original

| Bug | Summary |
| --- | --- |
| [A spoonful loses the flavor of its food](bugs/original/a-spoonful-loses-the-flavor-of-its-food.md) | The bite empties the spoon before it reads the flavor it gives the Food Blob, so every spoonful counts as flavor 13. |
| [A closed house carries out its last choice](bugs/original/a-closed-house-carries-out-its-last-choice.md) | A house closed before the count of a chosen room ran out moves the player there once it is opened again. |
| [A sleeping baby never takes its third sleep pose](bugs/original/a-sleeping-baby-never-takes-its-third-sleep-pose.md) | Both draws that choose the sleep of action 576 test a percentage below 0, so a baby never sleeps in that pose. |
| [An offered big noisy toy never starts the music goal](bugs/original/an-offered-big-noisy-toy-never-starts-the-music-goal.md) | The offer test reads a big toy's nice noisy adjective and drops the value, so it always picks goal 23 and never goal 22. |
| [A Floor Piano lifted by a key ignores the next press](bugs/original/a-floor-piano-lifted-by-a-key-ignores-the-next-press.md) | A press on its top edge plays the key under it and lifts it, and nothing stops the key, so after the drop the next press on that key plays nothing. |
| [The Beach Ball rolls through two of its eight rolling groups](bugs/original/the-beach-ball-rolls-through-two-of-its-eight-rolling-groups.md) | Its update raises the heading's quarter to at least 3 where its table points at the smaller of the two, so it only shows `UsedG` and `UsedH`, and nothing while it rolls straight left. |
| [A pillow from the closet stays on its hanging frame](bugs/original/a-pillow-from-the-closet-stays-on-its-hanging-frame.md) | A pillow taken out of the Attic's storage closet clears the byte its release needs for its dropped and resting frames, and nothing sets it again, so after the release it keeps the last frame it showed in the hand. |
| [A bouncing block rolls only left or right](bugs/original/a-bouncing-block-rolls-only-left-or-right.md) | A block's bounce tests its heading for four rolls, and its second test takes every heading the first leaves, so the forward and backward rolls never play. |
| [The Red Toy Car forgets its beep](bugs/original/the-red-toy-car-forgets-its-beep.md) | The car saves the beep it drew under one key and reads it back under another, so a car loaded again draws a new beep. |
| [Two Planted groups of the first variety are misnamed](bugs/original/two-planted-groups-of-the-first-variety-are-misnamed.md) | The table of a plant's resting groups names `PlantedDE` and `PlantedDF` where the seeds' filmstrips hold `PlantedAE` and `PlantedAF`, so a plant of the first variety at its two earliest stages asks for groups that do not exist. |
| [The photo limit warning names one photo too many](bugs/original/the-photo-limit-warning-names-one-photo-too-many.md) | Auto Save keeps 256 photos by default, and its warning says that no more than 257 can be saved. |
| [Insert Page and Move Page turn the book back to its cover](bugs/original/insert-page-and-move-page-turn-the-book-back-to-its-cover.md) | After inserting or moving a page, the Baby Book shows its cover instead of that page. |
| [An empty caption reads back an older caption](bugs/original/an-empty-caption-reads-back-an-older-caption.md) | A Baby Book page whose caption was emptied shows the caption that the same page of another book held when that book was opened before. |
| [The Red Sunglasses' sound list has the Black Sunglasses' name](bugs/original/the-red-sunglasses-sound-list-has-the-black-sunglasses-name.md) | The garment asks for `Sounds_Clot_GlassesSun_Red.txt`, but its module holds the list as `SOUNDS_CLOT_GLASSESSUN_BLACK`, so the game finds no sound list for it. |
| [A drama variable forgets its second oldest occurrence](bugs/original/a-drama-variable-forgets-its-second-oldest-occurrence.md) | Once its oldest frame is too old to count, a new occurrence overwrites the second oldest and keeps the old one, so the variable can count one occurrence too few. |
| [A new cry keeps the tears of the last one](bugs/original/a-new-cry-keeps-the-tears-of-the-last-one.md) | A cry that starts clears the tears' level and not their balls, so tears that were drying stay until the new cry's have welled up and dried. |
| [An idle baby crawls out of view before it turns back](bugs/original/an-idle-baby-crawls-out-of-view-before-it-turns-back.md) | The rule that turns a crawling baby back into the room acts only once at most 10 pixels of its rectangle are left in the room, and in two cases it lets the baby crawl on first. |
| [A glance at a toy does not end](bugs/original/a-glance-at-a-toy-does-not-end.md) | A baby that glances at a toy goes on looking at it after the glance is over, because the end takes the toy that it still follows for a new interest. |
| [A new emotion erases the one before it](bugs/original/a-new-emotion-erases-the-one-before-it.md) | A baby that cries or laughs for a moment does not go back to what it felt before, because the loop that should move the older emotions down the list never runs. |
| [Standing practice at stage six](bugs/original/standing-practice-at-stage-six.md) | A baby can keep balancing without reaching the fall that ends practice. The house lets another goal take over. |
| [The crawl meets fewer toys after a pillow or the Floor Piano](bugs/original/the-crawl-meets-fewer-toys-after-a-pillow-or-the-floor-piano.md) | The collisions cut the box of the paws to its lowest 25 rows for a pillow or the Floor Piano and keep the cut for every toy after it in the same update. The pages keep this. |
| [A butterfly at a shut window never leaves](bugs/original/a-butterfly-at-a-shut-window-never-leaves.md) | A butterfly that comes to a shut window never rests on its sill, and only a resting butterfly leaves, so it flutters outside the window for good, though its update ends its life there one time in ten. The pages keep this. |
| [The Flowers never call butterflies of their own](bugs/original/the-flowers-never-call-butterflies-of-their-own.md) | The bowl's update calls butterflies out of doors only below level 2, and its constructor sets level 2, which nothing lowers for the Flowers. |
| [The Flowers' bowl never shows its dropped, resting or used frames](bugs/original/the-flowers-bowl-never-shows-its-dropped-resting-or-used-frames.md) | The bowl's grab, release, rest and use name groups without a letter, which its filmstrip does not hold, so only its update's `GrabbedA` shows, in the hand, and the bowl keeps the frame it showed last wherever it lies. |
| [Quick presses on the fireplace switch queue the fire's frames without limit](bugs/original/quick-presses-on-the-fireplace-switch-queue-the-fires-frames-without-limit.md) | Every press adds the fire's lighting or going out after the frames it still has to show, so quick presses leave the fire lighting and going out after the last press, and nothing keeps the queue within its 256 entries. The pages keep the delay. |
| [The goal for the distant dog's barks never runs](bugs/original/the-goal-for-the-distant-dogs-barks-never-runs.md) | The Back Yard registers a goal for the dog that barks far away, but its filter answers no event and its action does nothing, so the barks turn a baby's head, and only the cry and the poop answer them. |
| [Confirming the General Options turns the area sounds off](bugs/original/confirming-the-general-options-turns-the-area-sounds-off.md) | The original dialog saves a missing checkbox as off. This silences the Back Yard, the Kitchen compressor and the taps. |
| [A dose of medicine never ends the suckle](bugs/original/a-dose-of-medicine-never-ends-the-suckle.md) | The suckle ends by itself only when the medicine reaches 100, and the one dose of a dropper, given only at 50 or less, leaves it at 75 at most, so the suckle plan fails after every dose. |
| [A spoken word could lose a syllable](bugs/original/silent-syllables.md) | Seven syllable names in the stock speech lists have no matching WAV in any of the five sound libraries. |
| [The medicine tip and the Kitchen's High Chair](bugs/original/the-medicine-tip-names-the-high-chair-where-no-dropper-comes.md) | Rules out the claim that the medicine tip names an unreachable room, while leaving live completion in the original game unverified. |

### Port

| Bug | Summary |
| --- | --- |
| [The room showed the system arrow instead of the Babyz hand](bugs/port/room-mouse-hand-cursor.md) | Keep the open Babyz hand cursor active across the room scene at rest and drive grip, petting and support hand frames through constructed stylesheets under hosted CSP. |
| [Rooms stopped advancing when all babies visited Grandma](bugs/port/empty-house-room-clock.md) | Keep the shared 30 ms room clock running when no baby is present so outdoor Back Yard visitors still arrive in an empty house. |
| [Carrying Case item previews overflowed cells, Go To used plain text rows and the menu bar button did not hide the bar](bugs/port/petz-carrying-case-thumbnails-goto-and-menubar.md) | Fit oversized Babyz item thumbnails proportionally inside each `ToyzA` shelf cell, draw owner-drawn Go To rows with `25 × 25` room thumbnails, and hide `#house-toolbar` cleanly when toggling the menu bar button. |
| [Record cabinet discs drew over the right frame and scroll arrows](bugs/port/record-cabinet-mask-layer.md) | Draw `RECORD_CLOSET_MASK` above the cabinet's stored discs and below the scroll button highlights, and ignore slot clicks through the mask and buttons. |
| [Camera and storage alert notices stayed on screen](bugs/port/camera-alert-banner-remained-on-screen.md) | Expire house alert banners after eight seconds and dismiss them when household status clears, when changing rooms or on Escape. |
| [The desktop app framed the house with web-page margins](bugs/port/desktop-window-web-margins.md) | Open the Babyz desktop window at `1024 × 790` and fit the menu bar and `4:3` room on `#202020` without web padding or card borders. |
| [Thrown balls slid along the top of the room and froze their spin after bouncing](bugs/port/thrown-balls-slid-along-the-room-edges.md) | Moving toys, High Chairs and Record Players travel within the room's world boundary, clear their bounce flag each update, scale light-toy throw speed, sample throws over a rolling 30 ms window, skip the floor ceiling while the Red Toy Car is airborne and isolate Surprise Box and Bathtub guests. |
| [Hexed Babyz saves dropped edited appearances and lacked custom texture loading](bugs/port/hexed-baby-saves-and-custom-textures.md) | Load full-age edited appearance caches, extended ball, polygon and paint sections, 16-bit and custom-tile BMP textures, and a Babyz Textures folder shared with Back Up and Image Maker. |
| [The Welcome window extended below the Babyz room](bugs/port/welcome-window-below-room.md) | Fit and center Welcome and classic house dialogs inside the visible room viewport on tall screens. |
| [House dialog buttons shifted on hover](bugs/port/dialog-buttons-shifted-on-hover.md) | Keep push button margins at zero on hover in house dialog action rows. |
| [Hidden pose SVG definitions left an empty bar below the room](bugs/port/empty-strip-below-room.md) | Take zero-size SVG definition blocks out of normal flow so the house ends flush with the room. |
| [The corner button bar stayed in its starting corner on hosted pages](bugs/port/hosted-corner-bar-drag.md) | Move the corner bar through CSSOM styles so the hosted content security policy allows all four corners. |
| [Changing playmates stopped a crying baby](bugs/port/group-crying-and-hiccups.md) | Continuing babies keep an active cry, tears, soothing, recent touches and hiccups when the group changes. |
| [Changing playmates moved babies off the couch, changing table, bath and pillows](bugs/port/group-seats-bath-and-bubble-suit.md) | Continuing babies keep an occupied couch cushion, changing table, bath or awake pillow sit, along with the bath's bubble suit in the Clothes Closet. |
| [Room restore could duplicate a moved Milk Bottle or a held utensil](bugs/port/moved-bottles-and-held-copies-on-restore.md) | Restore checks moved bottles and held or falling copies before importing room placements. |
| [An open Baby Book could overwrite newer pages and captions](bugs/port/open-book-edits.md) | The book checks for newer changes before saving a page or replacing an import. |
| [Removing a Baby Book page could erase a photo still in use](bugs/port/book-snapshot-deletion.md) | Shared photos remain in the gallery when a page changes. |
| [The Red Toy Car passed through utensils, food and records](bugs/port/car-food-record-collisions.md) | A collision can push a loose Spoon or stop the car at a jar or record. |
| [Babies overlooked loose feeding objects](bugs/port/loose-feeding-objects.md) | Babies can notice bottles, Spoons and containers and learn their names. |
| [Dragging outside the room could lose the baby](bugs/port/pickup-room-bounds.md) | A held baby follows the original room limits, including when the browser interrupts a drag. |
| [Restoring rooms could discard pending care](bugs/port/zip-pending-care.md) | A restore keeps pending changes for babies staying in the house. |
| [A backup could count playtime as time away](bugs/port/zip-visit-time.md) | Back Up dates the copies of babies in play at the time of the backup. |
| [Records returned to the cabinet on reload](bugs/port/records-on-reload.md) | Records stay where they were left, without starting music on their own. |
| [The crib glide used the wrong clock](bugs/port/crib-clock.md) | The glide follows the baby's updates across pickups and room changes. |
| [A download could lose new chicken pox spots](bugs/port/download-new-spots.md) | Downloads carry new spot patterns when the imported baby has matching stock appearance data and empty spot lists. |
| [The stock baby missed landings at a book or instrument](bugs/port/hidden-landing-point.md) | The stock form now keeps the invisible point used to line up with the toy. |
| [Flowers could not travel in the Toy Chest](bugs/port/flowers-could-not-travel.md) | Carry the bowl from the Attic to the Back Yard to attract butterflies. |
| [The Medicine Bottle could not travel](bugs/port/medicine-bottle-travel.md) | Use the Toy Chest to take medicine to another room and fill the dropper there. |
| [Newborns picked unfamiliar toys without investigating them](bugs/port/idle-play-and-toy-familiarity.md) | Babies notice new toys on the floor before choosing them in ordinary idle play. |
| [The Block Bucket and loose blocks stayed in the Playroom](bugs/port/block-bucket-travel.md) | Carry both in the Toy Chest and build towers in other rooms. |
| [Babies landed on top of each other at a picture book](bugs/port/shared-book-landing.md) | A new reader tries nearby seats if a playmate is already at the book. |
| [A download could miss new toys after a baby developed preferences](bugs/port/download-toy-preferences.md) | An imported baby can keep introductions alongside earlier likes and dislikes. |
| [Imported dolls could start outside the room](bugs/port/imported-dolls-could-start-outside-the-room.md) | The first pose stays within reach at the edges of the room. |
| [A correction during a lesson could make the baby cry](bugs/port/teaching-corrections-counted-as-scolding.md) | During a toy lesson, Yes and No correct pronunciation without a second reaction. |
| [The Record Player was fixed in the background](bugs/port/fixed-record-player.md) | Carry it in the Family Room with a song playing and the disc and needle still attached. |
| [Imported babies lost their painted markings](bugs/port/saved-paint.md) | Keep supported paint and all seventeen spots in drawing order. |
| [Tickles went unnoticed from the crib or couch](bugs/port/tickle-by-the-crib.md) | An awake baby can look and call without getting up. |
| [Take snacks to another room](bugs/port/snacks-in-the-chest.md) | The chest carries the box and jar. Snacks come out where the container is. |
| [Hair edits disappeared on import](bugs/port/saved-hair.md) | The house uses saved details for visible strands that match the baby's stock form. |
| [The Milk Bottle could not travel](bugs/port/milk-bottle-travel.md) | Take a bottle from the Kitchen or Nursery to feed a baby in another room. |
| [A toy lesson could scold another baby](bugs/port/toy-lesson-address.md) | The first baby to take a reply in a lesson listens for the next word. |
| [Distractions during standing practice](bugs/port/distractions-during-standing-practice.md) | Babies can call for help without interrupting the exercise with automatic chatter. |
| [A baby missed the player's voice during care](bugs/port/voices-during-care.md) | Praise, soothing words and corrections reach babies on the couch, changing table, slide and sleeping on the floor. |
| [Switching babies counted play as time away](bugs/port/switch-quiet-visit.md) | The house records the end of a visit for the selected baby and playmates. |
| [A downloaded baby could be missing the diaper worn on arrival](bugs/port/download-arrival-outfit.md) | Downloads use the outfit worn by the active baby or a visiting playmate. |
| [Food containers stayed in the Kitchen](bugs/port/food-container-travel.md) | Carry any of the six jars and bowls in the chest and refill a Spoon in another room. |
| [Saved colors disappeared on import](bugs/port/saved-colors.md) | Imported babies keep individual ball colors, painted group colors and upper eyelids. |
| [Pictures and clocks fell off clear walls](bugs/port/missing-wall-regions.md) | Frames and clocks can hang in all five rooms with original wall regions, including after a chest trip. |
| [Favorite toys ignored the baby's personality](bugs/port/a-babys-favorite-ignored-familiar-toys.md) | A baby can ask for a familiar favorite and be comforted by the same toy. |
| [A baby with a partial word list could miss a toy's name](bugs/port/partial-word-memory.md) | Babies can learn missing pronunciations from the objects they use. |
| [An imported baby could lose its stock appearance without a code](bugs/port/missing-adoption-form.md) | A matching pair of saved forms supplies a missing adoption code's appearance. |
| [A familiar toy went unnoticed](bugs/port/familiar-toy-glances.md) | Babies can respond to familiar toys before speaking and search for the one they want while crying. |
| [Changing playmates delayed the fifth minute](bugs/port/play-minute-on-switch.md) | Changing the group keeps the current minute running in the same tab. |
| [Changing rooms could delay a baby's next skill](bugs/port/time-out-on-arrival.md) | Time entering a room counts toward the fifth minute of play. |
| [Floor sitting always played the first script](bugs/port/floor-sitting-played-one-script.md) | Babbling, looking around and landing can lead to either sitting motion. |
| [A downloaded baby could forget a playmate](bugs/port/playmate-transfer.md) | Meetings and hits follow a baby between houses when the other baby has a unique identity. |
| [Play toys fell through the high chair tray](bugs/port/high-chair-play-toys.md) | Set toys on either tray and let the baby reach for the smaller ones. |
| [A second snack went unnoticed](bugs/port/another-bite-on-the-floor.md) | A baby on the floor can take a second bite from the hand while it is still eating. |
| [Toys fell through the Nursery crib](bugs/port/crib-play-toys.md) | Place a toy behind the bars, pick it back up or leave it there until next time. |
| [Babies stayed rigid while drinking](bugs/port/floor-suckle-torso.md) | Babies turn toward the hand holding a bottle or medicine dropper. Their arms and head follow the turn. |
| [Lifting a baby out of the bath left the water silent](bugs/port/lifting-a-baby-out-of-the-bath.md) | The water moves and makes a sound as the baby leaves the tub. |
| [Watching a toy in the hand](bugs/port/watching-a-toy-in-the-hand.md) | Babies can learn to recognize an unfamiliar toy while the player holds it near the floor. |
| [Babies reached past an offered toy](bugs/port/reach-arm.md) | A baby can turn its arm from the shoulder to meet a moving toy while looking toward the hand. |
| [Animation choices changed the next decision](bugs/port/script-choices.md) | Babies draw script variants from their own repeating tables. |
| [Picked flowers stayed in the Back Yard](bugs/port/picked-flowers-in-the-toy-chest.md) | The chest, tray and crib treated a picked flower as a loose seed. |
| [Bubbles left in another room stopped new bubbles](bugs/port/hidden-room-bubbles.md) | At most four bubbles wait in the room you leave, freeing space for bubbles in other rooms. |
| [A seated baby could not invite a playmate over](bugs/port/visiting-a-crib.md) | A visitor can approach an awake baby in the crib, on the couch or on the changing table. |
| [Kitchen shelves refused toys from the Toy Chest](bugs/port/visiting-toys-on-kitchen-shelves.md) | Store a visiting toy on a free shelf and take back the same copy. |
| [Babies overlooked feeding tools when choosing a gift](bugs/port/kitchen-gifts.md) | A loose Spoon or Milk Bottle can be gathered, offered or thrown to another baby. |
| [Meals changed an imported baby's shape incorrectly](bugs/port/saved-body-size.md) | Matching saved body adjustments apply to drawings, pickup areas and new portraits. |
| [Changing layouts hid moved toys](bugs/port/first-fill-toys-between-layouts.md) | Toys moved from a larger room keep their saved places in the smaller house. |
| [Tickling interrupted Drum and Floor Piano practice](bugs/port/tickling-an-instrumentalist.md) | A stroke over a musician's upper body leaves the instrument in play. A clapping baby can still be tickled. |
| [A house transfer marked its baby as unadopted](bugs/port/adoption-transfer-flag.md) | New single and twin transfers carry the adopted flag through the original header checksum. |
| [A learner missed a toy held by a playmate](bugs/port/learning-from-a-playmate.md) | Teach with an object another baby is holding without taking it away. |
| [A record in another room kept its slot empty](bugs/port/record-cabinet-travel.md) | Leave a song in another room and the Family Room cabinet offers a new copy. |
| [A book unpacked elsewhere kept the Nursery shelf empty](bugs/port/book-shelf-travel.md) | A book in the Toy Chest travels with you. Leave it in another room to take a second copy. |
| [Stroking a baby on the floor could not interrupt a nap](bugs/port/waking-a-baby-on-the-floor.md) | A stroke can tickle a baby awake on the floor. The crib still protects a sleeping baby. |
| [Tickling after helping a baby](bugs/port/tickling-after-helping-a-baby.md) | Let go after offering a toy, feeding a bite or helping a baby stand. You can tickle again after the next update. |
| [Unrelated taps could interrupt a solo](bugs/port/spaced-piano-taps.md) | The player can join a jam by tapping an instrument in quick succession. |
| [Repeating a word interrupted play just after a lesson](bugs/port/repeating-a-word-after-a-toy-lesson.md) | A baby that finds the toy gets three seconds to play before ordinary word practice can interrupt. |
| [The Kitchen shelves refused records and the player](bugs/port/records-in-cabinets.md) | A stored player stops playing and keeps its disc mounted. A loose record keeps its own colour and place. |
| [Putting a bottle away left a baby following it](bugs/port/drinking-and-refusal.md) | A baby now stops approaching a packed bottle and can still hear words when refusing medicine. |
| [Changing playmates could cost a baby another point of fullness](bugs/port/extra-care-step-on-switch.md) | Babies staying in play keep their next care update when the group or appearance changes. |
| [A baby missed a wanted toy in a playmate’s hand](bugs/port/wanted-toy-with-playmate.md) | A baby can spot the toy and try to pick it up if the playmate lets go. |
| [Crawling after a lift](bugs/port/crawling-after-a-lift.md) | After landing a baby can nudge toys, stop at furniture and react to a playmate’s throw. |
| [A book could go to another baby with the same name](bugs/port/numbered-import-book.md) | When you import a baby under a numbered name, File Manager asks before attaching the matching book. |
| [Listening during a sustained sound](bugs/port/listening-during-a-sustained-sound.md) | A baby practicing a word gets time to look back at the toy or reply between fresh sound cues. |
| [An imported baby appeared at the stock size](bugs/port/imported-body-scale.md) | Scale settings apply to the baby’s clothing, hit areas and new portraits. |
| [A baby looked past a bottle, a visitor or a playmate’s toy](bugs/port/looking-around-the-room.md) | A glance can lead to picking up a loose bottle or chasing a passing visitor. |
| [Imported babies turned past their saved limits](bugs/port/imported-head-movement.md) | The house uses the saved ranges for turns and nods. |
| [A baby ignored speech on a pillow](bugs/port/pillow-listening.md) | An awake baby can hear praise, Shh, No and words to practice during a sit. |
| [A toy slipped through a box](bugs/port/a-toy-slips-through-a-box.md) | Overlapping boxes, buckets and blocks get first refusal in drawing order. |
| [Changing playmates counted extra visits](bugs/port/extra-visit-on-switch.md) | Only new arrivals start a visit when the group changes. |
| [Crying for a playmate's toy](bugs/port/crying-for-a-playmates-toy.md) | A crying baby can follow a matching toy and settle after picking it up. |
| [Seeds and snacks in other boxes](bugs/port/seeds-and-snacks-in-other-boxes.md) | A box can return the same item on the next press, including after a reload. |
| [Flowers drawn over toys](bugs/port/flowers-drawn-over-toys.md) | Live plants sit behind loose toys until picked. |
| [Hidden details came back on import](bugs/port/imported-omissions.md) | The house honors supported visibility changes to a saved face and its hair. |
| [A baby brought toys to the player in silence](bugs/port/bringing-a-toy-to-the-hand.md) | A baby can say the toy’s name, look up or follow the hand before the drop. |
| [Restore could skip a usable copy of a damaged gallery photo](bugs/port/restore-damaged-gallery-photo.md) | Restore saves the readable copy under another number and links incoming pages and frames to it. |
| [The medicine cabinet took toys through the diaper pail](bugs/port/diaper-genie-cabinet-overlap.md) | The Rubber Ducky falls into the room when let go over the pail. A clean diaper can still reach its shelf. |
| [An unreadable selection could change the wrong baby and block downloads](bugs/port/unreadable-house-selection.md) | Switch to a healthy baby, bring one home or restore a backup from an unsaved preview. |
| [Tugging a bottle or Spoon from a baby](bugs/port/tugging-a-bottle-or-spoon.md) | A baby keeps the utensil until the player completes the tug. |
| [The house lost a saved face shape](bugs/port/imported-face-placement.md) | Keep the saved placement of the head, eyes and irises in poses and expressions. |
| [A closed book missed the chest beside the Nursery shelf](bugs/port/book-missed-chest.md) | Test the picture book or dirty diaper at the release point before fitting a loose item inside the room. |
| [A Baby Book could lose a BabyPix photo or show another picture](bugs/port/babypix-folder-import.md) | Match each page to the right folder even when two backups have the same name. |
| [A baby ignored the toy in a playmate’s hand during ordinary play](bugs/port/playing-with-a-playmates-toy.md) | Babies can approach favorite or familiar toys and play with them after release. |
| [Records disappeared behind room objects](bugs/port/records-behind-toys.md) | Sort the player with its disc and needle, and give every loose disc its own place. |
| [Portraits left out records, butterflies and food stains](bugs/port/photo-missing-records.md) | Include the visible room objects and account for their bounds in the photo. |
| [A baby sitting on a pillow could miss a playmate’s greeting](bugs/port/visits-on-a-pillow.md) | A visitor can approach an awake baby on the White or Blue Pillow. The seated baby can answer when the sit ends. |
| [Tapping a baby’s Drum started a tug](bugs/port/drum-tug.md) | Beat the head in place or press the body to take the Drum. |
| [A baby on a pillow missed gifts](bugs/port/gifts-on-a-pillow.md) | A named gift can end the sit and give the baby a chance to learn the toy's name before playing. |
| [Holding a Floor Piano key silenced the baby](bugs/port/floor-piano-duets.md) | A baby can strike a key while the player holds a note or slides between keys. |
| [Restore refused a download with a new picture](bugs/port/restore-new-portrait.md) | The house checks the retaken portrait before restoring the baby's care. The stored picture stays in place. |
| [A baby could abandon a word lesson for a new request](bugs/port/interrupted-word-practice.md) | A baby can finish responding to a word or No while an ordinary request or a due diaper waits. |
| [A baby could set off with both eyes shut](bugs/port/walking-with-shut-eyes.md) | An awake baby reopens both closed eyes on the way to a playmate. |
| [Taking a serving from a baby](bugs/port/taking-a-serving.md) | Hold onto a portion for ten updates to take it, put it on a Spoon or offer it to another baby. |
| [Restore skipped clothes a partial download could carry](bugs/port/restore-partial-wardrobe.md) | Available clothes return with the saved care while protected garment choices stay in the browser. |
| [A baby on a pillow could miss a nap, a cry or a dirty diaper](bugs/port/care-on-a-pillow.md) | Urgent care interrupts sitting. A less urgent nap waits behind it. |
| [The entry pose missed its first eyelid expression](bugs/port/entry-eyelids.md) | Each starting place uses the same eyelid request on its opening frame. |
| [Records fell through the crib and high chair trays](bugs/port/records-in-the-crib-and-on-the-tray.md) | A loose disc can stay inside the crib or on either tray as it moves. |
| [A visiting toy could block a room restore](bugs/port/room-restore-visitor.md) | A copy that moved to another room no longer hides the one at home. Importing the two rooms in either order keeps both. |
| [The Kitchen skipped loose food on Restore](bugs/port/kitchen-room-food.md) | Restoring loose utensils, jars and bowls keeps the food on the shelves. |
| [A baby could overlook a toy in a playmate's hand](bugs/port/noticing-a-playmates-toy.md) | A baby looking around can identify and approach the toy, then take it if the other baby lets go. |
| [Butterflies missed the hand and records](bugs/port/butterflies-missed-the-hand-and-records.md) | Butterflies can follow the hand or land on a loose record or Record Player. |
| [Records and the player skipped pillows](bugs/port/records-dropped-through-pillows.md) | A gentle drop presses the front pillow before a cabinet can take a loose record. |
| [A word lesson could skip a toy in hand](bugs/port/held-toys-in-word-lessons.md) | Name a doll from across the room or practice the word while the baby plays with it. |
| [A baby could wear a fresh diaper in the bath](bugs/port/dressing-in-the-bath.md) | Lifting a baby still in the tub takes the baby and leaves the bubble suit available. |
| [Waving a toy went unnoticed](bugs/port/waving-a-toy.md) | A baby can respond to a wave and take or swat the toy while it is still in the hand. |
| [A baby could miss the toy in your hand after asking for it](bugs/port/playing-with-a-toy-in-hand.md) | A baby can take a toy from you after a request or a word lesson. |
| [A new photo could leave a book or frame blank](bugs/port/gallery-replacement.md) | File Manager keeps linked, starred and renamed photos and gives a conflicting upload a numbered name. |
| [A baby left for Grandma without a smile or a pickup sound](bugs/port/grandma-pickup.md) | The trip starts with a pickup, including a clean diaper for a baby leaving the bath undressed. |
| [Bubbles passed through block towers](bugs/port/bubbles-and-blocks.md) | A bubble that touches the bottom row can knock out a support. |
| [A baby could overlook a bottle or food held across the room](bugs/port/teaching-with-food-in-hand.md) | A lesson can start before you bring the bottle or spoonful close enough to offer. |
| [Saved details moved with the wrong part of the baby](bugs/port/saved-attachment-turns.md) | A sleeve detail follows the reaching arm even when the baby looks away. |
| [Milk and medicine could not interrupt a pillow sit](bugs/port/medicine-and-milk-on-a-pillow.md) | An awake baby seated on either pillow can drink or refuse a dose and go back to sitting. |
| [Changing playmates could change a baby's favorite food](bugs/port/favorites-on-switch.md) | Only babies starting a visit get the initial request and favorite food draws. |
| [A short visit could leave the chicken pox spots unset](bugs/port/hidden-spots-on-entry.md) | The house prepares hidden spots on a second visit even before the first care update. |
| [A full or unavailable gallery could cost a baby photo](bugs/port/blocked-camera-save.md) | The camera can download the picture as a bitmap even if the gallery cannot keep it. |
| [A prepared house could lose newly learned words on Restore](bugs/port/prepared-word-download.md) | A verified copy carries new pronunciations, and restoring older prepared copies preserves browser additions. |
| [The bunny turned too quickly after facing away](bugs/port/bunny-half-turn.md) | Landing on either half turn clears the speed before the next frame. |
| [A camera portrait could lose its subject after travel](bugs/port/camera-after-travel.md) | The camera follows a visiting baby between rooms and verifies the baby's book again when saving. |
| [The bathtub could not move](bugs/port/moving-the-bathtub.md) | Move an empty tub with its floating toys. A baby in the tub keeps it in place. |
| [Restore skipped growing plants](bugs/port/loading-yard-plants.md) | Tulips, daisies and roses can resume growth in the Back Yard. |
| [A loose record could not teach the baby to say music](bugs/port/loose-record-lessons.md) | A lesson can follow a loose record taken out of the Toy Chest until the player puts it away or mounts it. |
| [A car hit missed the toy's own action](bugs/port/car-impact-effects.md) | The Red Toy Car can squeeze a toy or shake a rooted flower without pulling it out of the soil. |
| [The Baby Book could open with controls off the screen](bugs/port/baby-book-out-of-reach.md) | The whole book and photo chooser fit on a phone and respond to a turn of the screen. |
| [The microwave refused loose crackers and cookies](bugs/port/microwave-snacks.md) | Put a snack in the open microwave and take it out again to offer it warm. |
| [Previewing a different baby could rename the baby in play](bugs/port/roster-edit-target.md) | Rename a playmate separately while keeping the active baby's edits. |
| [A second microwave cycle hid the steam](bugs/port/reheating-food.md) | Restarting the microwave keeps the steam moving while the food stays hot. |
| [Babies missed the hand moving a record](bugs/port/noticing-records.md) | A baby can recognize another disc after discovering the first and can investigate the silent player separately. |
| [A book released beside the Nursery shelf opened on the floor](bugs/port/books-missed-shelf.md) | Return a book just beyond the shelf or put it in the open Toy Chest where the two overlap. |
| [An imported baby's accessories lost their fit](bugs/port/imported-accessory-fit.md) | Saved adjustments move and size worn accessories in the room, their pickup areas and new portraits. |
| [A pillow kept a baby out of a playmate's throw](bugs/port/pillow-throws.md) | A baby can choose a toy while seated or react to a hit on the pillow. |
| [A baby missed recovery when storage was blocked](bugs/port/offline-recovery.md) | A long absence now updates the prepared room and the downloadable copy together. |
| [Loose feeding toys could stay in midair](bugs/port/feeding-toys-stayed-in-the-air.md) | A bottle, spoon, jar or bowl drops again when its support moves away. |
| [A held toy widened the camera's search](bugs/port/camera-held-toy-crop.md) | A photo keeps the whole held toy while nearby objects must overlap the chosen baby or group. |
| [A newer bitmap could leave a blank page in the original game](bugs/port/extended-book-bitmaps.md) | The Baby Book ZIP uses compatible headers while individual downloads keep the original files. |
| [A clock or picture could hang through a record](bugs/port/records-did-not-block-wall.md) | Loose records and the Record Player keep a clock or picture from hanging through them in the current room. |
| [Putting a toy away left activities for that copy in the queue](bugs/port/chest-goals.md) | Each baby can give up a lesson, a discovery or another plan when the player puts that toy in the chest. |
| [Travelling feeding items were lost during room import](bugs/port/travelling-food-restore.md) | Restore keeps the bottles, Spoons, jars and bowls left in other rooms. |
| [Microphone practice could keep running after its window closed](bugs/port/microphone-practice-after-close.md) | Closing practice returns the microphone to the babies and ends its prompts. |
| [Milk Bottles fell through the bath](bugs/port/milk-bottles-in-the-bath.md) | A bottle can bob in either free place and travel with the tub. |
| [Crawling through a playmate](bugs/port/crawling-through-a-playmate.md) | A crawler stops at another baby and can go around to reach a toy. |
| [A Baby Book lost the names of missing photos](bugs/port/missing-book-photo-names.md) | Find a missing bitmap after an import without losing page order or captions. |
| [A fallen Cuckoo Clock came back hanging](bugs/port/fallen-clock-restore.md) | Restore the floor pose when the saved rectangle identifies it. |
| [A new picture frame could appear in the wrong room](bugs/port/frame-after-travel.md) | If the room changes during a save, keep the picture in the gallery and leave the new room alone. |
| [Clean Up missed the Record Player outside the Family Room](bugs/port/visiting-record-player-cleanup.md) | Cleaning a room returns a loose visiting player to its usual place and leaves packed players alone. |
| [Stroking ignored the baby’s personality](bugs/port/stroking-ignored-personality.md) | The baby’s saved trait and its changes determine how many matching strokes can prompt a look at the player. |
| [Calling a baby left in another room](bugs/port/absent-name-cue.md) | Only babies in the current room answer a name cue. |
| [A favorite Milk Bottle or Spoon could go unnoticed](bugs/port/favorite-feeding-toys.md) | Babies can ask for a favorite feeding toy even after a meal. |
| [Food offers ignored the baby’s preferences](bugs/port/food-offer-preferences.md) | Each baby considers the offered item and the player’s hand separately. |
| [The high chairs were fixed to the Kitchen](bugs/port/moving-high-chairs.md) | Drag either chair by its back to move the baby and tray together. |
| [A Baby Book could take a snapshot from a different ZIP](bugs/port/mixed-book-archives.md) | Files from separate archives keep their own pictures, even if the archives have identical names. |
| [A baby missed the chance to ask for a clean diaper](bugs/port/missing-diaper-request.md) | The baby can ask again if the first request goes unanswered. |
| [Retaking a picture lost the saved pose](bugs/port/saved-portrait-pose.md) | Retakes and the Babyz menu can keep a wink, the eye target and a supported portrait pose. |
| [The Toy Chest could hang in the air](bugs/port/toy-chest-in-the-air.md) | A closed chest falls with its contents when released. |
| [A baby gathering toys missed the one in the hand](bugs/port/collecting-a-toy-from-the-hand.md) | A baby with enough grasp skill can reach for a toy in the hand. |
| [A pattern turned despite a saved texture lock](bugs/port/fixed-textures.md) | The house respects the saved list of textures that stay still. |
| [Babbling made every baby sit the same way](bugs/port/babbling-pose.md) | A baby can keep the resting pose from a crawl or a visit while babbling. |
| [The Red Toy Car drove through furniture](bugs/port/car-through-furniture.md) | The car can hit either high chair and the bathtub after you move them. |
| [A missing bitmap hid saved details](bugs/port/missing-bitmap-fill.md) | A curl and its paint keep the saved color and position even when the bitmap is missing. |
| [Picking up a toy kept the browser cursor](bugs/port/a-toy-kept-the-browser-cursor.md) | The hand closes around the toy and opens when the player lets go or a baby takes it. |
| [A baby on a pillow could not ask for a pickup](bugs/port/pillow-requests.md) | An awake baby can reach out for a lift or spot a wanted ball and leave the pillow to play. |
| [Water reached a seated baby through the furniture](bugs/port/watering-seated-babies.md) | A high chair or tub catches the pour. A baby on the floor can still feel the stream. |
| [A baby on a pillow missed standing practice](bugs/port/standing-from-a-pillow.md) | A baby learning to stand can try from a pillow. |
| [A baby on a pillow missed the Record Player](bugs/port/record-player-on-a-pillow.md) | The start of a record can interrupt an awake sit and a baby can get up to dance. |
| [An individual room could lose its word list](bugs/port/voice-without-menu.md) | Say works even on a page without the house's Voice Rec menu. |
| [Fit Room could miss the first tap after a drag](bugs/port/first-tap-after-panning.md) | Move View handles the drag so the next tap reaches the toolbar. |
| [A word lesson could skip the baby's own Milk Bottle or Spoon](bugs/port/held-utensil-lesson.md) | The baby considers the one in hand alongside copies on the floor and in a playmate's hand. |
| [Changing the play group could restart care timers](bugs/port/play-together-care-clocks.md) | Each baby who stays in play keeps the time to the next care check and the time already spent hungry or in a dirty diaper. |
| [Babies waiting at home could miss a day of growth](bugs/port/household-launch-day.md) | Opening the house on a new day also ages the babies at home outside the play group. |
| [The Back Yard bunny repeated the same movements](bugs/port/bunny-script-choices.md) | Each visit uses its own sequence of animation choices for watching and hopping. |
| [Garments did not tip when the hand moved up or down](bugs/port/garment-swing.md) | A held hat can tilt while it swings from side to side. |
| [Changing the group could wake a baby in the crib](bugs/port/keeping-the-crib-on-group-changes.md) | Play Together keeps each settled baby in its own crib place and carries over the next check while the Nursery is out of view. |
| [The Back Yard bunny was missing its eyelids](bugs/port/bunny-eyelids.md) | The eyelids follow the eyes and respect the parts of the face in front of them. |
| [A baby gathering toys skipped a held Spoon or Milk Bottle](bugs/port/collecting-held-kitchen-tools.md) | A baby can take the tool before feeding begins. Releasing it or taking it up again ends that offer. |
| [Babies kept reacting to a stored Record Player](bugs/port/record-player-put-away-during-dance.md) | Putting the player away ends the current music activity. Checking for the end of a song uses the house clock. |
| [Returning to a sitting pose between quick offers](bugs/port/repeat-reach.md) | A baby can reach again straight from a low or crawling grip. |
| [Music skipped seated listeners and chose a busy dance partner](bugs/port/music-and-playmates.md) | A first note can introduce an awake baby on a ledge. A dancer waits for a successful throw to finish. |
| [Successful toy actions skipped the final reward](bugs/port/toy-delivery-reward.md) | Taking a toy to the hand or a playmate now consumes the original draw after the watch or gesture. |
| [The Red Toy Car needed a keyboard to drive](bugs/port/toy-car-touch-steering.md) | On a touch screen use the arrow controls while the car is out. |
| [The camera ignored a second finger](bugs/port/second-touch-camera.md) | Hold a toy or baby with one finger and take a photo with another. |
| [Crying and other responses ran on a shorter clock](bugs/port/house-clock-and-care.md) | Time spent in the hand or another room counts toward the next response. |
| [Imported babies lost their custom mouth](bugs/port/imported-mouth-polygons.md) | Solid saved faces follow the mouth in live play and portraits. |
| [A curl could disappear or stop a baby moving](bugs/port/attachment-radius.md) | An attachment can follow the size of another body part, including a hidden one. |
| [A baby forgot its last seat cry when the play group changed](bugs/port/seat-cries-after-group-change.md) | Changing playmates keeps the remaining time on a recent request to get out of a seat. |
| [Two imports could fill the last slot twice](bugs/port/import-limit-after-confirmation.md) | An import checks room in the household again after confirmation. |
| [File Manager could open a namesake after a restore](bugs/port/file-manager-starter-identity.md) | Reopen the list if another tab replaced the starter baby. |
| [Phones could miss a lift or a replay](bugs/port/touch-secondary-actions.md) | Use Right tap to lift a baby during standing practice or in the Clothes Closet, replay a record or choose a picture for a frame. |
| [A retake could leave the camera stuck](bugs/port/retake-auto-save.md) | A new shot keeps the Auto Save selection and closes the preview after a successful automatic save. |
| [A Medicine Bottle stayed silent when a baby played with it](bugs/port/medicine-bottle-foley.md) | A baby using the bottle or a hard enough hit on the floor plays its drop sound. |
| [Imported textures could lose their colors or hide paint](bugs/port/remapped-baby-textures.md) | Known bitmap names can use the saved full or partial palette remap on the body, hair and paint. |
| [A baby missed a chance to play with a toy in the hand](bugs/port/play-after-a-glance.md) | A baby can take or swat an offered toy after a glance. Feeding still reserves the Spoon or Milk Bottle. |
| [A restored toy could fall at the wrong speed](bugs/port/imported-toy-gravity.md) | Room imports keep the toy's gravity and floor height through a backup and another visit. |
| [A sob played without the nod](bugs/port/head-pitch-during-a-sob.md) | During a sob the baby aims its head with the change of voice. |
| [Downloading a baby could change the adoption date](bugs/port/adoption-clock.md) | Keep the starting dates separate from the last meal and last save. |
| [A toy behind a baby could take the press](bugs/port/overlapping-pickup.md) | Pick up the visible baby or reach a toy through a gap. |
| [The adoption certificate could show bare eye circles](bugs/port/adoption-eyes.md) | Draw the baby's pupils, irises and resting lids with the same shapes used in the room. |
| [A toy could float beside a high chair after reopening the Kitchen](bugs/port/high-chair-tray-on-reload.md) | Reposition a saved toy when its tray returns to its starting place. |
| [A rename could block restoring an earlier download](bugs/port/restore-previous-name.md) | Keep the current name and Baby Book when the file identifies only one baby. |
| [Changing the group let a baby try standing again too soon](bugs/port/lost-standing-wait.md) | Continuing babies keep the time since their last attempt and request for the player. |
| [Saved toys lost their individual comfort and softness](bugs/port/saved-toy-comfort.md) | A tired or crying baby now responds to the ratings carried by that copy of a toy. |
| [Babies could land on loose records and food containers](bugs/port/landing-on-music-and-food.md) | The landing search now considers loose discs, jars and bowls alongside the other toys. |
| [A baby could speak before its turn](bugs/port/voice-turn.md) | The voice runs before a new action can ask for a sound, in the hand and in the room. |
| [Play Together could reset a listener's reactions](bugs/port/group-listener.md) | A continuing baby remembers the wait after a lesson, the last loud sound and recent corrections. |
| [A crawling baby could pass through loose food and utensils](bugs/port/crawl-over-food.md) | Crawling can move a Spoon, Milk Bottle, jar or bowl. A loose record stays put and its player stops the baby. |
| [A blocked crawl could change the order of the wrong pair of babies](bugs/port/third-baby-overlap.md) | When two playmates are nearby, a stopped baby checks their actual overlap before deciding who appears in front. |
| [A new portrait could stop Restore from reading a download](bugs/port/retake-local-spots.md) | A retake shows only the spots the downloaded file can store. The house keeps the local pattern. |
| [A food splat stayed hidden after leaving the Kitchen](bugs/port/microwave-stain-after-travel.md) | When travel stops the microwave, a mark over its door becomes visible and washable. |
| [A baby on the floor could take a toy from a high chair](bugs/port/tray-toy-search.md) | Toys stay on the tray when a baby on the floor searches for something to play with, give or throw. |
| [Saving during entry could bring back an old diaper countdown](bugs/port/early-save-after-long-return.md) | After 181 whole minutes away, each returning baby's new timer is saved before the first care update. |
| [A press could lift the baby behind a playmate](bugs/port/overlapping-crib-drops.md) | A press where two babies settle into the crib picks the one drawn in front. |
| [A quick second pickup could skip the lift](bugs/port/interrupted-lift.md) | Release a baby above the floor and catch it again to see the lift change with its pose. |
| [A baby could miss a toy offered just after landing](bugs/port/offer-clock.md) | Babies sample the hand at the same time even when put down on different updates. |
| [A baby in a high chair could turn toward the Record Player](bugs/port/music-listeners.md) | High chairs keep their babies out of the room's music events. A listener on the floor follows the player when it moves. |
| [Babies could react to a song that never started](bugs/port/silent-record-start.md) | A record can be retried if playback is blocked. Babies wait for the music before they react. |
| [A baby forgot what it wanted when another baby joined](bugs/port/playmate-request.md) | Babies who stay in play keep their requests and the timing of recent choices. |
| [Imported babies used the stock iris pairs](bugs/port/imported-eye-pairs.md) | Edited pairs now control the irises and eyelids in the room and in new portraits. |
| [Back Up could fail in a tab left open across updates](bugs/port/long-running-backup.md) | The hosted house loads the ZIP tools on entry so an older tab can still back up a household. |
| [A curl without a texture number hid the hairstyle](bugs/port/add-ball-without-texture.md) | A saved curl or tuft can omit the texture number and still appear in play and portraits. |
| [The baby missed a distant Red Toy Car](bugs/port/red-car-glance.md) | A quiet Red Toy Car can catch a baby's eye from farther away than an ordinary toy. |
| [The Record Player and instruments drifted off the house clock](bugs/port/music-clock.md) | The next sound after a song starts and the time between piano notes or drum beats follow house updates. |
| [Babies repeated introductions when a playmate joined](bugs/port/repeated-introductions.md) | A group change keeps the time of the first meeting in this visit. |
| [A baby disappeared from the mirror in photos](bugs/port/mirror-mixed-photo.md) | Clothes Closet photos keep the baby, toy and hand in the same order as the reflection in the room. |
| [Changing rooms delayed a full baby's diaper countdown](bugs/port/diaper-entry-delay.md) | The first 2,520 updates include the brief wait at each door. |
| [A retake could prevent Restore after dressing a baby](bugs/port/overlapping-accessories.md) | Retakes draw overlapping garments in the same order the downloaded baby will wear them. |
| [Babies overlooked loose treats and cabinet toys repeated a size](bugs/port/small-gifts.md) | Cookies and crackers count as small gifts. New shelf copies can differ from the toys already in the room. |
| [An empty room could turn a baby around](bugs/port/live-pose-after-travel.md) | Room changes keep the drawing and click areas together. A glance updates even when the body stays still. |
| [A baby could miss a soft landing or a nearby bottle](bugs/port/landing-near-toys.md) | The Sponge and Towel can cushion a landing. Ordinary landings also notice loose feeding tools, food and records. |
| [Copies of a toy could lose the traits a baby compares](bugs/port/toy-play-traits.md) | New toys keep their own size, softness and play ratings when taken from a closet or restored from a room. |
| [Switching toy chests ignored the pointer](bugs/port/switch-chest-position.md) | A new chest picks a free slot at the pointer for each toy that fits. |
| [Changing playmates interrupted word practice](bugs/port/group-word-practice.md) | A continuing baby keeps the word it was trying to say and how often it has tried. |
| [A hidden eye could stop play when a baby cried](bugs/port/hidden-eye-tears.md) | Tears, the Blue Brush and the Thermometer follow each eye’s position even if its ball cannot be clicked. |
| [Changing playmates moved seated babies to the floor](bugs/port/group-kitchen-seats.md) | Babies who stay in the Kitchen keep their chairs and waiting time. The large Kitchen counts all babies at home. |
| [A tap during a baby’s note could play an extra key](bugs/port/piano-press-during-note.md) | Holding a different key sounds it on the next update. A quick tap adds no note to the count for playing together. |
| [The record cabinet did not show the song in the banner](bugs/port/record-label.md) | Point to an available record or hold it to see the song name. |
| [A dirty diaper could miss the pail without a mouse move](bugs/port/stationary-diaper.md) | The pail checks the diaper on pickup and accepts a gentle keyboard drop. |
| [A food splat could hide behind a baby](bugs/port/splat-depth.md) | A direct hit comes forward on contact, and a floor splat rises on the next update. |
| [Temporary changes to an imported baby's traits came back after reload](bugs/port/returning-attributes.md) | The house keeps the remaining adjustment for each baby across visits and transfers. |
| [An empty Spoon stayed straight near a baby on the floor](bugs/port/spoon-before-a-bite.md) | The Spoon aims at a mouth or a closer bowl even before a meal starts. |
| [Overlapping toys traded places on a return visit](bugs/port/equal-depth-on-return.md) | Toys at the same depth keep the order they had when you left the room. |
| [A Spoon or Medicine Dropper stopped turning in an empty room](bugs/port/aiming-without-a-baby.md) | The hand can aim a Spoon at a bowl or a Dropper at a bottle while a baby stays in the crib. |
| [Loose crackers and cookies disappeared on room import](bugs/port/loose-treats.md) | A snack outside its box or jar can return to the room where it was saved. |
| [Bubbles always covered a lifted baby](bugs/port/lifted-bubble-order.md) | Bubbles now sort individually against a held baby and the toy it carries. |
| [Two copies could inherit the same introduction](bugs/port/shared-introduction.md) | Babies distinguish meetings in this house when two imports have the same original identifier. |
| [Changing playmates woke a baby on the floor](bugs/port/floor-nap-playmates.md) | A baby that stays in the room can carry on sleeping in the same place. |
| [An interrupted camera press could block the room map](bugs/port/interrupted-travel-controls.md) | After switching windows or cancelling a touch, use the camera and Nav again without reloading. |
| [Food from an imported cabinet fell differently](bugs/port/cabinet-motion.md) | Each shelf keeps the saved landing height, gravity and bounce of its own bottle, Spoon, jar or bowl. |
| [A ball beside a baby on a pillow stayed still](bugs/port/pillow-toy-contact.md) | An awake baby can nudge and use a nearby toy. A nap leaves the toy alone. |
| [Lifting a baby during play could skip the correct pose](bugs/port/lifting-during-toy-play.md) | The lift follows the baby's pose when holding or putting down a toy or building with blocks. |
| [A block near a room edge could be one pixel out](bugs/port/block-at-the-room-edge.md) | The stacking check uses the center of the block as drawn, even if part of it is outside the room. |
| [A bowl or block tower could hide the wrong part of a baby](bugs/port/food-and-block-draw-order.md) | A baby plays behind a bowl or bucket and in front of the tower being built. |
| [A visit to Grandma could split up a group](bugs/port/grandma-playmates.md) | Playmates stay together when a baby leaves and join a returning visitor. |
| [Grandma could only visit with the selected baby](bugs/port/grandma-selection.md) | Choose a baby from everyone at home and confirm before sending them to visit. |
| [Babies missed a chance to name an offered toy](bugs/port/offer-speech.md) | A baby can say a toy's name, babble as it reaches, or ask for the next block. |
| [Space in the room could not take a photo](bugs/port/spacebar-camera.md) | Take a picture while holding a baby or toy without disturbing focused controls. |
| [Saved picture books disappeared outside the Nursery](bugs/port/books-outside-the-nursery.md) | The house reads each book’s saved page and placement in all seven rooms. |
| [The hand stayed stiff during a reach](bugs/port/reach-hand-layer.md) | Babies can flex their fingers while reaching for a toy and talking. |
| [Bringing a baby home played the ordinary room entrance](bugs/port/visitor-landing.md) | Visitors arrive from the left and greet the player as they settle. |
| [A baby missed a chance to answer a first gift](bugs/port/first-gift-word.md) | A playmate can learn a missing toy word when accepting a gift and reply before playing. |
| [Cabinet doors closed on reload](bugs/port/cabinet-door-state.md) | The Kitchen and Clothes Closet keep six door positions independently. |
| [Food splats and the Sponge ran slowly](bugs/port/slow-food-splats.md) | The Sponge can wipe away a mark on each room update. |
| [Food stains outside the Kitchen](bugs/port/food-stains-outside-the-kitchen.md) | A travelling Spoon can leave marks in another room. A Sponge wipes them away. |
| [Carrying a baby paused the wait between requests](bugs/port/request-waits-while-held.md) | Request waits continue in the hand. Answering a request starts the next wait. |
| [A crying baby finished a request in its ordinary voice](bugs/port/crying-voice.md) | A spoken request keeps the crying tone while the baby is upset. |
| [A raised toy escaped a baby's curiosity](bugs/port/high-toy-investigation.md) | An unfamiliar toy can be recognized on sight above the floor. |
| [An open tab could transfer a meeting to the wrong first baby](bugs/port/stale-starter-download.md) | After Restore replaces the first baby, downloads in another tab leave out memories of the old one. |
| [A baby with a dependent left new toy memories and spots behind](bugs/port/dependent-save-progress.md) | Downloads can add both to the first baby's records without changing the dependent or either portrait. |
| [A baby floated without hands during pickup](bugs/port/pickup-hands.md) | The two original hand sprites close around the baby and open on release. |
| [Dolls slipped in a baby's hands](bugs/port/dolls-slip-in-a-babys-hands.md) | The hidden grip now follows the baby's hand as both poses change. |
| [Different appearance records hid clothes and saved colors](bugs/port/different-appearance-caches.md) | Imported babies can keep a recognized outfit and binary colors even when the two appearance records differ. |
| [A baby sitting between activities never called to the player](bugs/port/pause-player-call.md) | A pause can give a sound, a first syllable or a word as speech develops. |
| [Standing practice waited too long after a pickup](bugs/port/standing-practice-clock.md) | The wait between attempts and the looks during help use the shell clock. |
| [Babies ignored the Record Player between dances](bugs/port/record-player-play.md) | A baby can investigate the player, remember it and bat it across the floor. |
| [The Medicine Dropper stayed upright](bugs/port/medicine-dropper-aim.md) | The tip follows the baby's mouth until the player pulls the dropper away. |
| [Babies in high chairs could not aim food at a playmate](bugs/port/high-chair-food-fight.md) | A thrown serving can reach a playmate or splatter on a Kitchen wall. |
| [Drawing an iris without a ring could stop a portrait](bugs/port/iris-without-a-ring.md) | An iris with no outline now uses just its fill colour. |
| [Babies disappeared on the way to Grandma's House](bugs/port/grandma-departure.md) | The hands carry the chosen baby away after the house saves the visit. |
| [A baby's Rattle kept its pickup angle](bugs/port/a-babys-rattle-kept-its-pickup-angle.md) | The Rattle follows the baby's wrist, and the player's hand can tilt it in depth. |
| [A raised hand could stop a crawl at the toy chest](bugs/port/raised-hand-at-the-chest.md) | When a hand lifts near the chest the foot on the same side takes its place in the collision check. |
| [A jam stopped in the middle of a score](bugs/port/jam-session-timing.md) | Babies playing together follow the shared score without the solo time limit. |
| [The petting hand was missing](bugs/port/the-petting-hand-was-missing.md) | The pointer turns with each stroke and plays one of four sounds. |
| [The slide skipped the baby's landing gestures](bugs/port/slide-landing.md) | A baby who slides down the dinosaur cheers on landing and stops looking around for the rest of the ride. |
| [The baby rode in front of the slide rail](bugs/port/slide-rail.md) | The dinosaur covers the rider during descent in the yard and in photos. |
| [Toy lessons asked for feedback too early](bugs/port/toy-lesson-feedback-timing.md) | Say now indicates when each baby can hear an answer and when to wait for another try. |
| [Full browser storage blocked downloads of the latest visit](bugs/port/storage-full-export.md) | Back Up and Download can save pending changes to a file when the browser cannot keep them. |
| [A baby waking on its tummy skipped a gesture and always crawled the same way](bugs/port/tummy-wake-up.md) | The baby can stretch and use either crawl after a nap on the floor or in the crib. |
| [A baby could land on a playmate or the Toy Chest](bugs/port/landing-clearance.md) | A release near the floor checks for a clear spot before the hand lets go. |
| [Babies missed feeding tools, flowers and butterflies](bugs/port/learning-care-tools-and-flowers.md) | Babies learn what a feeding tool is and can study rooted flowers and butterflies. |
| [A household with many adoptions could not back up](bugs/port/backup-care-record-limit.md) | Back Up and Restore now allow room for each baby's care, words, clothes and book within the same size limit. |
| [A tickled baby missed a chance to ask for a diaper change](bugs/port/diaper-tickle.md) | Tickling a dirty diaper can prompt a word or an early attempt to say it. |
| [One missing garment hid the rest of an imported outfit](bugs/port/missing-garment-hid-outfit.md) | Known clothes still appear. A download keeps the missing piece and can carry changes to independent garments. |
| [Taking food off the Spoon](bugs/port/taking-food-off-the-spoon.md) | Lift a serving by hand to feed a baby or fill another Spoon. |
| [A baby missed a name during a lesson](bugs/port/lesson-name.md) | Hearing another baby's name ends the current lesson. The learner can answer its own name without being scored. |
| [A baby sat down again on the way into a room](bugs/port/arriving-pose.md) | The baby's first stride starts from its previous pose without replaying a sitting transition. |
| [A car could pass through the edge of a block tower](bugs/port/car-block-contact.md) | A moving Red Toy Car can knock a tower over with its edge. |
| [Earlier scoldings and soothing lasted too long](bugs/port/soothing-and-discipline.md) | Corrections and comfort wear off while a baby is in the current room. |
| [A toy a baby accepted could reappear in the chest](bugs/port/chest-offer-save.md) | An accepted toy leaves its saved slot immediately, even when the baby is still holding it. |
| [Saved rooms lost toys brought in from elsewhere](bugs/port/toys-from-other-rooms.md) | A saved toy keeps its copies, position and sounds outside the room where it started. |
| [A baby could age twice after a backup made with full storage](bugs/port/backup-aged-baby-twice.md) | An imported baby keeps the day of the visit and its minutes of play together during a backup or retry. |
| [A baby ignored a playmate's hit](bugs/port/playmate-hit.md) | A toy or food thrown at a baby on the floor could bounce or splat without interrupting the baby. |
| [The Watering Can missed loose room toys](bugs/port/watering-can-room-toys.md) | The spout can pour over Spoons, meal containers, loose records and the Record Player. |
| [Saved rooms lost their food stains](bugs/port/saved-food-stains.md) | A house prepared with room records keeps settled splashes until they are wiped up. |
| [A baby could only catch a fever on loading](bugs/port/illness-in-play.md) | A baby can also get sick during play after a long time without food, a clean diaper or attention. |
| [Toys could jump across the room when the chest changed](bugs/port/chest-overflow-position.md) | Extra flat toys fall from their old pictures when an open chest shrinks. |
| [An imported baby could lose new skills on reload](bugs/port/imported-baby-lost-growth.md) | The browser and Back Up retain practice when the original file has no usable skill fields. |
| [A lesson ended when the baby saw the Spoon](bugs/port/offered-spoon-lesson.md) | Keep teaching a food word while holding out the same spoonful. |
| [Playing with a baby left the old contact time in the save](bugs/port/saved-play-time.md) | Compatible files keep the time a baby was tickled or noticed a toy in the player's hand. |
| [Kitchen cabinets refused a Rag or Medicine Bottle from another room](bugs/port/visiting-cabinet-toys.md) | Carry either item from the Clothes Closet to a free Kitchen shelf. |
| [An imported baby could forget word practice on reload](bugs/port/imported-word-practice.md) | Back Up keeps new words when the original word list cannot be edited safely. |
| [The Red Toy Car could hit a toy that went back in a cabinet](bugs/port/cancelled-cabinet-copy.md) | Cancelling a pickup clears the toy from the floor when it returns to the shelf. |
| [A baby could drink from a bottle but could not learn its name](bugs/port/offered-bottle-lesson.md) | Offer a Milk Bottle to teach a baby on the floor to say milk or bottle. |
| [A baby could hear a visitor's name but could not learn it](bugs/port/visitor-lessons.md) | Teach a baby to name a butterfly or a visiting bunny. |
| [An imported baby could miss the welcome home from Grandma](bugs/port/imported-baby-visits.md) | A baby with an unreadable visit counter now keeps a separate count in the house. |
| [Some toys moved more slowly than the baby](bugs/port/slow-toy-updates.md) | Books, dolls, magnets, picture frames, plants and plush toys now follow the room clock. |
| [Idle play ignored toy values](bugs/port/toy-choice-filters.md) | The baby checks each copy of a toy before choosing one for ordinary play. |
| [The Intercom and Block Bucket had incomplete play traits](bugs/port/missing-toy-traits.md) | New copies draw all six values that babies use to judge them and keep them through reloads. |
| [Tickling always used the same sitting pose](bugs/port/tickling-gestures.md) | A tickled baby's gestures depend on the sitting pose and how far the hand moved. |
| [Babies skipped ordinary play with a butterfly](bugs/port/ordinary-butterfly-play.md) | A baby can try to pick up or swat a butterfly. The visitor keeps flying. |
| [Restoring a baby could discard unsaved practice and clothes](bugs/port/restore-after-full-storage.md) | Restore keeps changes the file cannot hold or leaves the visit open for another attempt. |
| [A two-button release could leave the petting hand active](bugs/port/petting-with-two-buttons.md) | Releasing the left button ends a bare stroke even while another button is held. |
| [The original game ignored the name on a renamed download](bugs/port/renamed-download-kept-the-old-filename.md) | The Nursery uses the new name for the file and the saved baby. |
| [Unchecked picture references](bugs/port/unchecked-picture-references.md) | The house bar, food stains and live drawing now check picture references before using them. |
| [Restore could erase the spots of a baby with chicken pox](bugs/port/restoring-spots-without-slots.md) | Restoring an active illness without a saved spot list keeps that baby’s browser pattern. |
| [Babies could enter a room on top of one another](bugs/port/group-arrival-height.md) | Play Together uses a separate height for each baby on the way into a room. |
| [A playmate missed the microphone turning off](bugs/port/playmate-missed-mute.md) | A playmate in a crib or entering a room kept reacting to a loud sound after the microphone was muted. |
| [Playmates interrupted a bottle feed](bugs/port/drinking-playmate.md) | A baby drinking on the floor stays out of directed play until the bottle is released. |
| [Restoring rooms could lose part of a visit](bugs/port/restore-retained-visits.md) | A baby left in the house keeps its visit count and current diaper countdown. |
| [A long visit counted as time away on transfer](bugs/port/quiet-visit-counted-as-time-away.md) | A baby in play keeps its current energy and illness when downloaded and immediately imported. |
| [A backup could replace another house's first baby](bugs/port/backup-replaced-a-different-starter.md) | Restore asks before replacing a saved first baby with a different identity, even before export. |
| [A second baby gave up on the bottle](bugs/port/a-second-baby-gave-up-on-the-bottle.md) | Babies can take turns without a second offer. |
| [A baby kept babbling after choosing a toy](bugs/port/a-new-activity-waited-behind-babble.md) | New play and sleep requests can interrupt a babble. A loose toy can still wait for investigation. |
| [A numbered import lost its original filename format](bugs/port/numbered-import-filename.md) | A duplicate import could make a valid name too long for the original game. |
| [Approaching a moving instrument](bugs/port/approaching-a-moving-instrument.md) | A baby kept looking at the old location and could take a slow stride even when rested. |
| [Building at the side of a tower](bugs/port/building-at-the-side-of-a-tower.md) | The baby could land beside an outer column and lose track of its top. |
| [Spoon stays in the chest after a room change](bugs/port/spoon-clock-on-chest-pickup.md) | Taking a Spoon out could stop before the hand grabbed it. |
| [The Rattle went quiet in a baby’s hand](bugs/port/baby-held-rattle.md) | A baby can shake the Rattle after picking it up or taking it from the player. |
| [Practice ended without a chance to learn at stage six](bugs/port/stage-six-movement.md) | A balancing baby can now advance to stage 7 after a completed fall. |
| [Removing a garment behind another](bugs/port/removing-a-garment-behind-another.md) | After a turn, pressing two overlapping accessories could take off the one at the back. |
| [A press on a playmate reached the record behind it](bugs/port/playmate-press.md) | A guest in front of a record could lose the press to the record player. |
| [An incomplete Babyz card could replace the wrong part of the chooser](bugs/port/chooser-card-markers.md) | The server leaves the page unchanged when the card markers are missing, repeated or reversed. |
| [A house replacement could break the running game](bugs/port/house-replacement.md) | If a prepared file changes while the server is running, the browser can still load the version the server verified at startup. |
| [A rooms-only restore could switch babies](bugs/port/restore-active-baby.md) | Restoring room settings keeps the active baby when the backup contains no roster. |
| [A selected house baby could still look like the default baby](bugs/port/appearance-before-storage.md) | The house reads the baby's appearance and clothes before it starts drawing. |
| [A plain adoption stopped the renderer](bugs/port/empty-adoption-seed.md) | Choosing a look without an adoption code keeps the stock form's prepared positions. |
| [A lift made the baby forget its last cry](bugs/port/a-lift-made-the-baby-forget-its-last-cry.md) | Moving a baby between a seat, crib, bath and changing table keeps that baby's recent cry to get out. |
| [Restoring a baby lost a playmate’s progress](bugs/port/restore-playmate-progress.md) | A single-file restore now saves visiting babies before it replaces the selected baby. |
| [File Manager downloaded a playmate's previous outfit](bugs/port/playmate-download-outfit.md) | A visiting baby's download now includes the clothes worn in the room. |
| [A downloaded baby could arrive with a different name](bugs/port/native-download-name.md) | A native download keeps the original filename stem when it fits the game and Windows. |
| [Importing a baby lost its food and toy preferences](bugs/port/imported-preferences.md) | The house reads each baby's lists of favorites and dislikes and its own starting weight. |
| [An imported baby could use the wrong variation seed](bugs/port/saved-variation-seed.md) | An imported baby uses its saved variation when shown in its original appearance. |
| [Imported babies arrived without their saved outfit](bugs/port/stock-house-wardrobe.md) | The stock house now includes the catalog that matches saved clothes to their models. |
| [Changing a baby's name could leave the book behind](bugs/port/book-after-rename.md) | Renaming a baby moves its Baby Book and keeps the old pages if the save fails. |
| [Restore could lose a saved baby after a refused write](bugs/port/restore-refused-write.md) | Restore keeps the previous baby if the browser refuses to save the replacement. |
| [Restore could remove the Baby Book of a baby it kept](bugs/port/restore-retained-book.md) | Babies outside the backup keep their books, captions and page order. |
| [Restored photos were missing from Baby Books and frames](bugs/port/restore-numbered-photos.md) | Restore gives incoming photos new numbers when names collide and updates the links to them. |
| [A moving toy could overwrite its restored place](bugs/port/restored-toy-motion.md) | Leaving a room after Restore no longer saves a moving toy over its restored position. |
| [Copied picture frames fell off the wall](bugs/port/copied-picture-frames-fell-off-the-wall.md) | All three frame colors can hang on clear wall space, including copies from the camera and closet. |
| [An unresponsive bottle in the Nursery](bugs/port/nursery-bottle-without-feeding.md) | The Nursery offers a Milk Bottle only when the house includes the controls and animations for feeding. |
| [A record could keep playing outside the Family Room](bugs/port/record-on-exit.md) | Leaving the Family Room stops the record and rests the needle. |
| [A failed restore could leave photos in the gallery](bugs/port/partial-photo-restore.md) | A storage error during Restore cancels photo additions and restores the earlier records. |
| [A short return reset the diaper countdown](bugs/port/diaper-countdown-on-return.md) | A clean diaper keeps its countdown until the baby has been away for 181 whole minutes. |
| [Carrying a baby paused care](bugs/port/carrying-paused-care.md) | Illness, spots, age and the diaper countdown keep advancing in the hand and during the fall and landing. |
| [A crying baby refused the requested toy](bugs/port/a-crying-baby-refused-the-requested-toy.md) | A crying baby watches the toy it asked for and skips its refusal when offered that toy. |
| [The sink and refrigerator ran slowly](bugs/port/slow-kitchen-sounds.md) | The water animation and drip took too long. The refrigerator also waited too long between chances to start. |
| [The microwave took too long](bugs/port/slow-microwave.md) | Heating a meal took over ten seconds. The microwave, food and steam now advance together every 30 ms. |
| [The Back Yard ran slowly](bugs/port/slow-back-yard.md) | The bunny moved slowly and had too few chances to visit. The same delay stretched the waits between outdoor sounds. |
| [Butterflies moved slowly and visited too rarely](bugs/port/slow-butterflies.md) | An incorrect update interval stretched flight, visits and the time between signals to the baby. |
| [Sitting down slowed care](bugs/port/slow-seat-updates.md) | A couch, slide, pillow, book or instrument stretched the interval between care updates. |
| [Bath water slowed after a lift](bugs/port/slow-empty-tub.md) | The slosh, drip and bubbles now keep their pace after the baby leaves the water. |
| [An older tab could overwrite a saved baby](bugs/port/stale-baby-save.md) | A room checks for care changes made in another tab before saving. |
| [The record player accepted text as a needle frame](bugs/port/record-player-needle-frame.md) | Only numeric frame indices can select the needle image. |
| [The baby was drawn back to front](bugs/port/the-baby-was-drawn-back-to-front.md) | The room pose drew the deepest balls last, so the back of the head covered the face. |
| [A keyboard lift left the Floor Piano's keys playing](bugs/port/a-keyboard-lift-left-the-floor-pianos-keys-playing.md) | Enter or Space lifted the piano while a press played its keys, and the press went on playing them on the lifted piano. |
| [A baby lifted from its crib or high chair drew its next goal too early](bugs/port/a-baby-lifted-from-its-crib-or-high-chair-drew-its-next-goal-too-early.md) | The page drew the next goal in the landing's hand-off, where the original draws it in the next update. |
| [The Rubber Star Ball never showed its roll](bugs/port/the-rubber-star-ball-never-showed-its-roll.md) | A thrown or dropped ball slid across the floor showing its resting frame instead of rolling through its rolling frames. |
| [The Red Toy Car stayed in the air](bugs/port/the-red-toy-car-stayed-in-the-air.md) | The port missed the previous holder on release, so the car could not fall or slide and the Rattle spun too long. |
| [A spilled Red Toy Car stayed above the floor](bugs/port/a-spilled-red-toy-car-stayed-above-the-floor.md) | A smaller chest returned the car to the room without starting its fall. |
| [A toy from a closet kept the frame the room's toy showed](bugs/port/a-toy-from-a-closet-kept-the-frame-the-rooms-toy-showed.md) | A copy cloned the frame that the room's toy showed and kept it on top of its own frames, and a Rattle copy took the room's Rattle's roll as its resting roll. |
| [A closet button kept scrolling after a release outside its room](bugs/port/a-closet-button-kept-scrolling-after-a-release-outside-its-room.md) | A press on Up or Down that ended outside the room's scene left the button firing every eighth update until the closet reached its end. |
| [A baby carried away mid-landing stopped playing](bugs/port/a-baby-carried-away-mid-landing-stopped-playing.md) | A room change before a landing ended left that room's goals switched off, so the baby did nothing there until it was lifted again. |
| [Hidden rooms kept animating](bugs/port/hidden-rooms-kept-animating.md) | Toys moved, frames advanced and sound cues fired after the player left a room. |
| [The baby kept a separate voice in each room](bugs/port/the-baby-kept-a-separate-voice-in-each-room.md) | The house page kept the baby's sound history and its heard-word listeners once per room, so the baby forgot what it had said when it changed rooms. |
| [Play entry stopped the baby until it was lifted](bugs/port/play-entry-stopped-the-baby-until-it-was-lifted.md) | Replaying the entry after the baby had started its goals left it still on an entry frame until the next pickup. |
| [The baby and the 3D toys were drawn without the after-tilt](bugs/port/the-baby-and-the-3d-toys-were-drawn-without-the-after-tilt.md) | The pages turned the balls of the baby and the 3D toys without the tilt that the original gives every ball model by its turn, so their balls lay higher or lower than the original's. |
| [The baby showed the first frame of each action](bugs/port/the-baby-showed-the-first-frame-of-each-action.md) | On the floor each action's first frame, which the original reads only to line the baby up, was shown for one update. |
| [A baby turned back kept playing the action it was in](bugs/port/a-baby-turned-back-kept-playing-the-action-it-was-in.md) | A baby turned back into the Nursery showed up to five more frames of its action before it crawled back, where the original starts the crawl at once. |
| [Dragging a toy out of the food closet selected the room](bugs/port/dragging-a-toy-out-of-the-food-closet-selected-the-room.md) | The press that took a toy from the food closet also started a selection, so the browser painted its selection color over the room while the hand carried the toy. |
| [A toy carried with the mouse kept a focus ring](bugs/port/a-toy-carried-with-the-mouse-kept-a-focus-ring.md) | A press with the mouse focused a toy, and the browser framed it with its focus ring until the focus moved. |
| [The high chair's tray was drawn under the seated baby](bugs/port/the-high-chairs-tray-was-drawn-under-the-seated-baby.md) | The Kitchen drew the tray below the whole baby, where the original draws it after the seated baby's belly and before the rest of the baby. |
| [The baby's face never moved](bugs/port/the-babys-face-never-moved.md) | A baby drawn in the browser kept the mouth and the brows of its action's frames, so its mouth never opened for food and its chews and its voice moved nothing. |
| [The baby and the dolls were drawn without their outline](bugs/port/the-baby-and-the-dolls-were-drawn-without-their-outline.md) | The pages drew the baby and the dolls without the outline of one pixel that the original puts around their whole shape. |
| [A saved baby was drawn without its hair and never walked](bugs/port/a-saved-baby-was-drawn-without-its-hair-and-never-walked.md) | A baby prepared from a save was drawn without its hair, its freckles and its eye color, and it stayed where it sat, because the pages drew it from prepared pictures only. |
| [The baby's eyes never closed](bugs/port/the-babys-eyes-never-closed.md) | The pages drew the baby's eyes without lids, so it never blinked and slept, cried and yawned with round open eyes. |
| [Lifting the baby lost a bite](bugs/port/lifting-the-baby-lost-a-bite.md) | Picking the baby up while it chewed used up the spoonful or treat without feeding the baby. |
| [The baby forgot which food it was chewing](bugs/port/the-baby-forgot-which-food-it-was-chewing.md) | After a lift and a new offer, a baby could spit out the first bite without any food appearing. |
| [The irises showed past their eyes](bugs/port/the-irises-showed-past-their-eyes.md) | On the house page an iris showed past the edge of its eye and over a hand or hair before it. |
| [The tears grew with their level](bugs/port/the-tears-grew-with-their-level.md) | A crying baby's tears grew to large drops, and they lay over its picture only on the floor and only while it faced the player. |
| [Toys and the baby were drawn in a fixed order](bugs/port/toys-and-the-baby-were-drawn-in-a-fixed-order.md) | The baby covered every toy of the room, the one in the hand and those nearer to the player among them, and a toy from a closet covered the baby wherever it lay. |
| [A toy tossed from the ground knocked no block](bugs/port/a-toy-tossed-from-the-ground-knocked-no-block.md) | A toy thrown upward from the floor flew through a block structure without knocking a block, because the page took the toss for a toy falling in front of the sprites behind it. |
| [The plans' emotions never reached the baby](bugs/port/the-plans-emotions-never-reached-the-baby.md) | The poop, the reach for an offered toy and the reaction to clothes never showed the emotions their plans give, and the reaction to clothes skipped one of its draws. |
| [A toy held to the baby's face broke off its poop or its dance](bugs/port/a-toy-held-to-the-babys-face-broke-off-its-poop-or-its-dance.md) | The offer test went on while the active goal had priority 99, so a toy held before the baby's face could end its poop, its dance or its reaction to new clothes and start the reach. |
| [Babies mistook a new first baby for an old playmate](bugs/port/starter-inherited-meetings.md) | After a confirmed replacement, babies staying in the house no longer attribute an earlier meeting or hit to the new first baby. |
| [An adoption portrait with eyelashes could stop the certificate opening](bugs/port/adoption-portraits-with-eyelashes.md) | Choosing a baby with eyelashes could fail portrait drawing and leave the adoption certificate without a portrait. |
| [A backup could contain a baby too large to restore](bugs/port/backup-baby-size.md) | Back Up could write saves over 1 MiB into a ZIP that Restore then refused. |
| [Back Up could miss the latest care after a refused write](bugs/port/backup-unsaved-care.md) | When browser storage refused a write, Back Up exported older stored values and reported success. |
| [A Baby Book import could give two photos the same filename](bugs/port/book-photo-import.md) | Importing a book with both `Garden.bmp` and `Garden (2).bmp` when `Garden.bmp` existed could collide on the second filename. |
| [Reloading after leaving a baby in the crib opened the wrong room](bugs/port/crib-reload-room.md) | Leaving a baby in the Nursery crib and reloading in another room reopened the Nursery. |
| [Dolls turned too fast when picked up](bugs/port/doll-turn-speed.md) | Taking a doll from the Playroom closet turned its head too far on the first update. |
| [File Manager could not download a twin before the first visit](bugs/port/downloading-an-unplayed-twin.md) | Downloading the second adopted twin before visiting a room with them reported invalid development. |
| [A tap on a Rag or Towel brought from another room made no sound](bugs/port/first-tap-after-toy-travel.md) | A Rag or Towel carried to the Kitchen via the chest made no sound when tapped on a high chair tray until reload. |
| [Picking up the car ended a chase](bugs/port/picking-up-the-car-ended-a-chase.md) | Picking up the Red Toy Car while a baby followed it cleared the car from the baby's chase target. |
| [A toy could return to the chest after a rejected slot](bugs/port/rejected-chest-slot.md) | A toy that could not reclaim its saved chest slot reappeared in the room while its record still claimed the slot. |
| [A backup of rooms could erase a saved baby's belongings](bugs/port/restore-kept-belongings.md) | Restoring a rooms-only ZIP with a code adoption could keep a native save while erasing its clothes, words and care. |
| [A hanging frame could lose its photo on reload](bugs/port/room-before-camera.md) | Reloading a Nursery with a newly framed camera photo kept the frame position but reverted to the stock picture. |
