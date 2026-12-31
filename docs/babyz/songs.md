# Songs and the Record Player

[Documentation](../README.md) | [Babyz](README.md)

The Family Room's Record Player plays the songs of the game's `Resource\Songz` folder, one coloured record for each song, and a baby who hears it may dance, sing or listen. This page traces how `Babyz.exe` lists the songs and colours their records, how the record cabinet hands the records out, how the player plays them and how the baby hears them, then how the prepared Family Room renders the songs and plays them. The original's songs need DirectX 6.1's DirectMusic and a sound card.

## Reframed arrangements

The [15 MIDI files](../../resources/babyz/songs/) are new instrumental arrangements of public-domain tunes. The [CC0 1.0 dedication](../../resources/babyz/songs/LICENSE.txt) applies to the arrangements and their MIDI sequences. The original game's files and the GeneralUser GS instrument set have their own terms.

The Record Player identifies records by filename. Keeping the names preserves the colours saved for the cabinet and the baby's responses to particular songs. Each score has new accompaniment, dynamics and instrument parts. For example, the voices enter in turn in *Row, Row, Row Your Boat* and a short percussion accent marks the pop in *Pop Goes the Weasel*.

The references below identify the tunes and particular historical variants. The folk tunes vary between editions. The arrangements take liberties with keys, phrasing, repeats and endings.

| Record | Tune and source |
| --- | --- |
| `Bingo.mid` | The Derbyshire tune in [Gomme, *The Traditional Games of England, Scotland, and Ireland*, vol. I, p. 29](https://www.gutenberg.org/cache/epub/41727/pg41727-images.html#GameI_48) |
| `Brahms.mid` | Brahms, *Wiegenlied*, Op. 49 No. 4, [first edition, p. 11](https://brahmsinstitut.de/Archiv/web/bihl_digital/jb_erstdrucke/op_049_s_011.jpg) |
| `Good Fellow.mid` | *For He's a Jolly Good Fellow* combines the [Malbrough tune in Grove](https://en.wikisource.org/wiki/A_Dictionary_of_Music_and_Musicians/Malbrough) with the [Remick folio, no. 26, p. 14](https://s9.imslp.org/files/imglnks/usimg/a/a5/IMSLP729142-PMLP1160522-remickfolioofmov00newy.pdf#page=16) |
| `London Bridge.mid` | [Bancroft, *Games for the Playground, Home, School and Gymnasium*, p. 278](https://www.gutenberg.org/files/25660/25660-h/25660-h.htm#Page_278) |
| `Mary Had.mid` | *Mary Had a Little Lamb* uses the familiar *Merrily We Roll Along* refrain from [*Good-Night, Ladies*, no. 38](https://commons.wikimedia.org/wiki/File:38_Good-Night,_Ladies.png) |
| `Minuet G.mid` | Beethoven, [Minuet in G, WoO 10 No. 2, Breitkopf & Härtel, p. 106](https://ks15.imslp.org/files/imglnks/usimg/6/63/IMSLP58214-PMLP30934-Beethoven_Werke_Breitkopf_Serie_18_No_194_WoO_10.pdf#page=2) |
| `Old MacDonald.mid` | *Old MacDonald Had a Farm*, a folk variant of [*Ohio* in Nettleingham, *Tommy's Tunes*, no. 89](https://urresearch.rochester.edu/fileDownloadForInstitutionalItem.action?itemFileId=65495&itemId=19700#page=84) |
| `Polly Wolly.mid` | *Polly Wolly Doodle* from the [*Northwestern University Song Book*, p. 93](https://archive.org/details/northwesternuniv00robe/page/93/mode/1up) |
| `Pop Goes.mid` | *Pop Goes the Weasel*, [J. W. Porter edition, Library of Congress](https://tile.loc.gov/storage-services/public/music/mussm2-sm1853-220280/mussm2-sm1853-220280.pdf) |
| `Rockabye.mid` | The lullaby chorus of [Effie I. Canning, *Rock-a-Bye Baby*, p. 4](https://levysheetmusic.mse.jhu.edu/sites/default/files/collection-images/106-143-002.jpg) |
| `Row Row.mid` | [*Row, Row, Row Your Boat*, no. 28 in *I Hear America Singing*](https://commons.wikimedia.org/wiki/File:28_Row_Row_Row_Your_Boat.png) |
| `Skip To.mid` | *Skip to My Lou*, [Wolford, *The Play-Party in Indiana*, p. 89](https://archive.org/details/playpartyinindia00wolfiala/page/89/mode/1up) |
| `Sonatina.mid` | Moderato, [Sonatina in G, Anh. 5 No. 1, Breitkopf & Härtel, p. 183](https://ks15.imslp.org/files/imglnks/usimg/e/ee/IMSLP51816-PMLP96125-Beethoven_Werke_Breitkopf_Serie_16_No_160_Zwei_Leichte_Sonaten_No_1_in_G.pdf#page=1), attributed to Beethoven |
| `This Old Man.mid` | [Baring-Gould and Sharp, *English Folk-Songs for Schools*, no. 46, p. 94](https://archive.org/details/englishfolksongs00bari/page/94/mode/1up) |
| `Twinkle.mid` | *Twinkle, Twinkle, Little Star* uses the traditional *Ah, vous dirai-je maman* tune heard in the [theme of Mozart's variations, K. 265](https://www.bach-cantatas.com/Uni/Mozart_12_Variations_K.265.pdf#page=1) |

## Adding your own records

Open **File → File Manager → Records** and upload a `.mid` or `.midi` file. The new disc appears in the Family Room cabinet right away. Drag it onto the Record Player. To try the [standing dance](autonomous-play.md), use a song whose name begins with `disco`. A baby who decides to dance can use the special moves.

Download a copy or delete the song in the same folder. Deleting it also removes the disc from the room and stops it if it is playing. The [household backup](storage.md#restore) includes the files. Restoring a backup keeps the personal songs already here. If a different song uses the same name, restore stops before it replaces the library. Give each song its own name, distinct from the fifteen built-in records.

The [library](../../web/babyz/record-library.mjs) holds up to 32 personal records and 512 KiB in total. Each song can use up to 128 KiB and last up to five minutes. The [reader](../../web/babyz/record-score.mjs) accepts format 0 and 1 MIDI with ticks per beat. It limits each score to 32 tracks, 32,768 events, 8,192 notes, 128 note starts per second and 64 simultaneous notes. All fifteen original scores and the fifteen Reframed arrangements pass these limits.

The [browser player](../../web/babyz/record-audio.mjs) synthesizes the notes with simple instrument and percussion sounds. The music mute setting applies. A baby reacts to a personal song once its audio starts. If the browser blocks playback for five seconds, right-click the player to try again. Instrument sounds can differ from DirectMusic. The built-in records still use their prepared recordings.

## The songs

The installation's `Resource\Songz` folder holds fifteen MIDI files: `Bingo.mid`, `Brahms.mid`, `Good Fellow.mid`, `London Bridge.mid`, `Mary Had.mid`, `Minuet G.mid`, `Old MacDonald.mid`, `Polly Wolly.mid`, `Pop Goes.mid`, `Rockabye.mid`, `Row Row.mid`, `Skip To.mid`, `Sonatina.mid`, `This Old Man.mid` and `Twinkle.mid`. It holds no instrument set: DirectMusic supplies the instruments.

`Oberon::InitOberon` (VA `0x5f1754`) builds the song table when the game starts (VA `0x5f2604–0x5f261a`):

- `FUN_0067436a` (VA `0x67436a–0x6749dc`) reads `Record Color Table Number of Entries`, `Record Color Table Song Names`, 128 bytes for each song, and `Record Color Table Colors`, 4 bytes for each, from the game's data file. It keeps every song whose file is still in `Resource\Songz`.
- `FUN_00674b7f` (VA `0x674b7f–0x675105`) then adds every `*.mid` file of `\Resource\Songz` whose name the table lacks (`FUN_006749dd`, VA `0x6749dd–0x674a3d`). Each new song gets the colour that the fewest songs of the table have, a random one among equally rare colours (`FUN_00674a3e`, VA `0x674a3e–0x674b7e`).

`Oberon::KillOberon` (VA `0x5f275b`) writes the table back with `FUN_00675106` when the game ends (VA `0x5f276a–0x5f2779`, `0x675106–0x67521f`). A song therefore keeps its colour each time the game starts again. Only MIDI files join the table this way.

The twenty colours are named by the suffixes `DB`, `LB`, `MB`, `Gy`, `DG`, `LG`, `MG`, `DO`, `LO`, `MO`, `P`, `DP`, `LP`, `MP`, `DR`, `MR`, `W`, `DY`, `LY` and `MY`, in that order (pointer table at VA `0x7a3930`). `Record.toy` holds a filmstrip of each colour and its `_AWAY` form. `Sprite_Record_X1::InitToyResources` (VA `0x63b018`) loads the one of the record's colour, `\Art\Sprites\Toyz\RECORD_X1\<colour>.flm`.

## The records and the cabinet

The Family Room's record cabinet holds one record for each song of the table (`SpriteRecordCloset::LoadToyzData`, VA `0x675cce`, [the closets](rooms.md#closets)). With the pointer over a record, the banner names its song without the file's extension, such as `Song: "Bingo"` (`SpriteRecordCloset::check_run_over_rect`, VA `0x675aaa`). A record out of the cabinet names its song the same way (`Sprite_Record_X1::update_banner_info`, VA `0x63aef5`).

**The slots.** The cabinet's constructor passes ten slots to a scroll step and two steps shown to `SpriteRecordCloset` (VA `0x675220`), so its twenty slots are two rows of ten, slot 10 × row + column. Slot `n` shows the song of table entry `n` plus ten times the scroll step, and with the fifteen installed songs `LoadToyzData` starts at step 0, so the songs fill the first row and the first five slots of the second. The slots are the rectangles the Family Room passes ([the closets](rooms.md#closets)), which `SpriteContainer::FixRects` (VA `0x6650ae`), the cabinet's slot `+0x268`, adds to the top-left of the cabinet's `EntireArea` frame, as for the refrigerator ([the refrigerator](kitchen.md#the-refrigerator)).

**Drawing.** `SpriteRecordCloset::Draw` (VA `0x676116`) draws a slot's record while the slot's count is 0, the song's file exists and `SpriteCloset::toy_can_be_instantiated` (VA `0x6605f7`) allows it. That routine leaves out a toy whose LoadInfo flags carry `0x20` while the room's host list holds a sprite of the same module with the same name, and the cabinet passes the song's file name as that name. `Record.toy`'s flags are `0x200a3`, which carry `0x20` and the cabinet's category bit `0x20000`, so a slot stays empty while its song's record is in that host list. The record is drawn as the frame of `RECORD_X1_AWAY` that its colour names. `Draw` puts the frame's middle on the slot's middle across, both halved toward zero, and its bottom 7, 8 or 10 pixels above the slot's bottom, the value of a ten-entry table at VA `0x6dfbe8`, 7, 8 and then 10, read at the slot's number divided by the two steps shown (VA `0x67639e–0x6763cb`).

**Taking a record.** With a free hand and a press that is new in this update inside a slot whose count is 0, `SpriteRecordCloset::RunClicks` (VA `0x675366`) asks the same two tests (VA `0x675562–0x6755b5`). It then makes a new record of the slot's song and colour, gives it to the hand, plays its pickup and sets the slot's count to 14 (VA `0x675757–0x675766`), and it marks the slot's place for drawing with the same table (VA `0x67594d–0x67595b`). As for the food closet, `SpriteCloset::RunAlways` (VA `0x660cd4`) lowers each count once an update and plays slot 1 of the closets' sound list, `CaseOpen01.wav`, when a count is 1 (VA `0x660e24–0x660e3e`, [the food closet](kitchen.md#the-food-closet)).

**In the hand.** The new record shows `GrabbedS` (`Sprite_Record_X1::RunClicksGrabbed`, VA `0x63bb2e`, `0x63bbb1–0x63bbc7`). Its `GetHoldMagic` gives (300, 300) (VA `0x598b90–0x598ba0`), the point of its frame that `AlpoSprite::GetHoldPoint` (VA `0x642140`) puts at the hand.

**A release.** The drop tests run only for a gentle release, as for the Kitchen's toys ([the refrigerator](kitchen.md#the-refrigerator)).

- Over the Record Player while it holds no record, the player takes the record and plays its song ([the Record Player](#the-record-player)).
- Over the cabinet, `SpriteCloset::GetDropTest` (VA `0x6618b3`) takes the record back and `SpriteCloset::MoveAlpoInside` (VA `0x6615c1`) removes it, and its slot draws it again.
- Anywhere else the record stays in the room and falls. It shows `DroppedS` and then `RestingS` (`Sprite_Record_X1::RunClicksDropped`, VA `0x63b93d`, `0x63b9af–0x63b9c5`, `0x63ba79–0x63ba8f`). The default physics moves it with the friction of 50 and the bounce of 10 that its `InitToyExtraCode` gives it, adjectives 10 and 26 (VA `0x63bf52–0x63bf5e`, `0x63bf9a–0x63bfa6`).

**Sounds.** A record's `InitToyExtraCode` sets its flavor, adjective 7, to 8 (VA `0x63bf1c–0x63bf28`), and its `PlayFoleySound` (VA `0x63bfb2`) hands every sound to `AlpoSprite::PlayFoleySound` (VA `0x643791`). A record therefore sounds like the other plastic toys: a pickup is one of global slots 42 to 44 and a drop one of slots 29 to 31 ([the Floor Piano](toys.md#the-floor-piano)). A contact with the floor, foley type 4, plays the same three recordings for flavor 8 (VA `0x643933–0x64395d`). `Record.toy` also holds a sound list of its own, `SOUNDS_RECORD_X1`, with seven names from `b2.wav` to `b8.wav`, `b6.wav` twice, and one recording, `RECORD_DROP`. None of the traced routines plays them.

A record without a colour reads its song and colour from `RECORD <number>'s Song File` of the game's data file when it is loaded, the number being the record's session ID, field `0x3e10` (`AlpoSprite::GetSessionID`, VA `0x40f240–0x40f254`). A record whose song file is missing marks itself for deletion (`SetShouldIBeDeleted`, slot `+0x7c`). The modules' banner texts read "Put this Record on the Record Player to hear some music." and "Put a Record on the Record Player and watch your Babyz dance!". The voice lists of both name the concept `record`, with the words "music", "record", "record player" and the baby's own "moo koo" ([the words](voice-recognition.md#the-words)).

## The Record Player

The Family Room puts the Record Player in the room on every entry ([the prepared rooms' toys](rooms.md#toys)). `Sprite_Record_Player_X1::InitToyExtraCode` (VA `0x639d9b`) gives it toy type 47 (VA `0x639db2–0x639dbe`), and the record's own gives a record type 48 (VA `0x63bef8–0x63bf04`). The player holds its needle as a sprite of its own (`post_init_toy_host_stuff`, VA `0x639e6c`).

**Moving the player.** The Family Room keeps the player at field `0xa6c` when it places it ([room entry](rooms.md#toys)). The player inherits the movable setting from `AlpoSprite` (VA `0x63f0f5`, `GetGrabable` at `0x40fe40`). Its constructor clears the save flag at `+0x3de0` (VA `0x638d08`). After checking the right button, `RunClicks` calls the usual toy controls (VA `0x639d92`). The hand grips point (300, 310) of the frame (`GetHoldMagic`, VA `0x554cf0`). Like a record, the player has plastic foley, friction 50 and bounce 10 (VA `0x639dd6`, `0x639e0c`, `0x639e54`).

The body shows `GrabbedA` in the hand, then ten frames of `DroppedA` and finally `RestingA` (`RunClicksGrabbed`, VA `0x639fd9`, and `RunClicksDropped`, VA `0x63a129`). If music is playing, both routines skip the needle's matching groups (VA `0x63a08f`, `0x63a22c`). The song continues. `FixRects` copies the body's current rectangle to field `0x4538` (VA `0x639a65`), where `GetDropTest` checks the centre of a released record (VA `0x6397e2`).

**Travel.** Both the record and the player set the chest flag at `+0x3dcd` (VA `0x63adb9` and `0x638cf4`). A [chest](rooms.md#the-travelling-toy-chest) accepts either through `GetCaseable`. The player has its own Host (`InitToyHostStuff`, VA `0x639191`). Putting a record on the player marks the disc as mounted and moves it into that Host (VA `0x6399ef–0x639a12`). Putting the player into the chest moves the player itself (VA `0x6821fe`). The hand calls its `on_move_into_alpo_sprite` hook (VA `0x640ad7–0x640afc`, `0x639169`), which stops playback. The disc stays with the player. Taking a disc off the player clears its mounted flag and stops the music (VA `0x63b5db`, `0x63b6f6`).

The cabinet checks the current area's host list with flags 2 (VA `0x660667`, `0x66068d–0x6606a4`). The walk descends into initialized child hosts (VA `0x5e3c42`, `0x5e3cf4–0x5e3d2d`), including the player and even a closed chest. A record left in another room falls outside that search.

The [Kitchen cabinets](kitchen.md#the-left-and-middle-cabinets) accept both items. Each passes `GetCaseable` and has an `AwayA` strip at `+0x4524`. The player loads `RECORD_PLAYER_X1_AWAY` in `ToySprite::InitToyResources` (VA `0x6791ac`). The disc loads its own colour's strip in `Sprite_Record_X1::InitToyResources` (VA `0x63b018`). The cabinet checks for a character inside the toy through `GetContainsChrz` at slot `+0x2f4`. A mounted disc can stay on the player.

- **Putting a record on.** The player takes a song record dropped over its drop area while it holds none (`GetDropTest`, VA `0x6397cd`). `MoveAlpoInside` (VA `0x6398ef`) stops any song, keeps the record, marks it as on a player and starts playing.
- **A right press.** A right press on the player that is new in this update, with the hand free, the player standing in a room and a record on it that does not play, starts playing again (`RunClicks`, VA `0x639b72`, `0x639b9b–0x639d01`).
- **Taking the record off** stops the music (`Sprite_Record_X1::RemInHostExtraCode`, VA `0x63b595`), and so does putting the player into another sprite (`on_move_into_alpo_sprite`, VA `0x639169`).

`PetzApp::DoWM_RBUTTONDOWN` (VA `0x50db01`) sets byte `0x21` of the application (VA `0x50db55–0x50db58`). Each update `PetzApp::PrepareDrawFrame` (VA `0x50ae26`) moves shell bytes `0x5ec` to `0x5f4` up one place (VA `0x50ae79–0x50ae90`) and copies byte `0x21` to `0x5ec` (VA `0x50af52–0x50af5e`). Shell byte `0x5ec` set and `0x5ed` clear is therefore a right press that is new in this update, as `0x5f6` and `0x5f7` are for the left button ([the refrigerator](kitchen.md#the-refrigerator)).

`Sprite_Record_Player_X1::start_playing` (VA `0x6392f8–0x639632`) plays the record's song:

- With the song's file in `Resource\Songz` (`Sprite_Record_X1::does_song_file_exist`, VA `0x63afb7`), the player plays its foley sound 5, `scratchyrecord01.wav` or `scratchyrecord02.wav` at random (`PlayFoleySound`, VA `0x639f7a`).
- A song whose name ends in `wav` plays through Windows' `PlaySoundA` with `SND_FILENAME`, `SND_LOOP`, `SND_ASYNC`, `SND_NODEFAULT` and `SND_NOWAIT`, so it repeats until it is stopped.
- Any other song goes to the game's DirectMusic engine, which loads it from `Resource\Songz` and plays it once (`DirectMusicEngine::load_music_file`, VA `0x452c9e`, `DirectMusicEngine::play`, VA `0x4527f9`).
- The needle shows its `Playing` group, and the player pushes event 17 to every character.
- Without the file, the record marks itself for deletion and leaves the player, and the player stops.

`stop_playing` (VA `0x639633`) puts the needle back in `RestingA` and stops the sound. `RunAlways` (VA `0x639707`) repeats the needle's `Playing` group while the player plays. `GetPlaying` (VA `0x639f25`) answers yes for a WAV song at all times and asks DirectMusic about a MIDI song, so the needle stops repeating its `Playing` group when a MIDI song ends, and a right press plays the song again. While the player plays, its `RunUpdate` (VA `0x639af3`) pushes event 13 about itself to every character each time the shell counter at `0x67c` is a multiple of 98 (VA `0x639b14–0x639b4e`).

**The record on the player.** Byte `0x4528` of a record marks it as on a player. There it shows `Resting` where it would show `GrabbedS` (VA `0x63b781–0x63b797`, `0x63bbb1–0x63bbc7`), and `RemInHostExtraCode` clears the byte when the record leaves a host of type 47 (VA `0x63b5db–0x63b5ea`). The record's `RunUpdate` (VA `0x63b3b3`) pushes `Play` each time the group ends while the byte is set, whether or not the song still plays (VA `0x63b4ca–0x63b56e`), and shows the record's banner only while it is not on a player. The player's `Draw` (VA `0x63a510`) puts the record's draw point 25 pixels left of and 17 above its own (VA `0x63a534–0x63a599`) and then draws the needle ([the prepared rooms' toys](rooms.md#toys)).

`DirectMusicEngine::play` mutes the song while General Options' Babyz Sounds On is cleared. When the synthesizer does not start, `DirectMusicEngine::initialize_synthesizer` (VA `0x452878`) shows warning 0x60, "DirectMusic did not initialize properly." with the DirectX error. The Readme says that an incomplete DirectX 6.1 gives the error "Could not create DMusic loader" when Babyz starts, and that DirectX 6.1 should then be installed again from the Babyz disc.

## What the baby hears

`BabyGoalReactToMusic::Filter` (VA `0x54c61d`), goal 27, answers event 17 or 13 from a sprite of toy type 47 (VA `0x54c782–0x54c808`) with priority 99 and value 500 (VA `0x54c9e8–0x54c9ee`): the Record Player pushes event 17 when it starts a song and event 13 while it plays. The goal answers only in a copy of the game that has been bought, while the baby is fit to do things (`BabySprite::AmIOKToDoStuff`, slot `+0x8c8`) and when the event's sprite does not have adjective 0 at 4 or 5. The Floor Piano and the Drum push the same events with themselves as the event's sprite ([the Floor Piano](toys.md#the-floor-piano), [the Drum](toys.md#the-drum)), so they do not start this goal.

The events reach the goal through `BabySprite::HandleEvents`. After the look that turns the baby's head toward the player, event 17 about a sprite of toy type 47 deletes all the baby's goals through `EventMusic` while the active goal's priority lies below 100 and the baby is awake. Event 13 deletes none. Then the goal manager searches context 0 with the event and the player. There goal 27 weighs 500 and `BabyGoalPlayWithSprite`, goal 23, answers the player at priority 25 with the weight of the baby's attitudes, so the draw nearly always takes goal 27. [Reacting to music](autonomous-play.md#reacting-to-music) gives the addresses, the other filters and the plan's steps.

The goal's plan, `BabyPlanDanceSingOrListen::Execute` (VA `0x56a592`), asks the player for its record and the record for its music style (`GetRecordOnPlayer` and `GetMusicStyle`, slot `+0x3f0` of each). `Sprite_Record_X1::GetMusicStyle` (VA `0x63bfcf–0x63c13b`) knows songs by their file names:

| Style | Songs |
| --- | --- |
| 1 | Itsy Bitsy, London Bridge, Mary Had, Minuet G, Old MacDonald, Pop Goes, Row Row, Good Fellow |
| 2 | Brahms, Hush, Rockabye, Twinkle |
| 0 | every other song |

`Itsy Bitsy.mid` and `Hush.mid` are not installed. The plan treats style 2, the lullabies, apart from the other two. In one of its steps it plays action 382 with the player, or action 663 for a baby named `Travolta` or a song whose file name starts with `disco` in any case (`BabySprite::PlayScript3`, slot `+0x814`, VA `0x56ab03–0x56ac78`).

The plan walks the baby to the player. A baby that does not cry dances to a song of style 0 or 1. A crying baby listens, and so does every baby to a lullaby, which can also make it sleepy. While it dances or listens it sings now and then, and more often while it sings along to a song of style 1. Once the song has ended it watches the player ([reacting to music](autonomous-play.md#reacting-to-music)).

## Rendering the songs

The [stock house build](assets.md#try-the-house) renders all fifteen Reframed arrangements with [instruments generated in memory](../../tools/babyz/record_instruments.mjs). The melodic instruments use a short loop tuned to A3, with different harmonics and volume envelopes for each instrument family. The percussion uses short, unlooped strikes. The house build ignores private SoundFont settings. The browser plays the finished recordings.

[`render_songs.mjs`](../../tools/babyz/render_songs.mjs) renders the Reframed scores with [spessasynth_core](https://www.npmjs.com/package/spessasynth_core/v/4.4.16) 4.4.16. For a private render you can also use the [GeneralUser GS](https://github.com/mrbumpy409/GeneralUser-GS) v2.0.3 instrument set by S. Christian Collins. It writes `<song>.flac` for each `<song>.mid`, 16-bit stereo at 22,050 Hz, with the project's own FLAC encoder (`encodeBrowserFlac` in [`browser-sound-flac.js`](../../web/shared/browser-sound-flac.js)). A render starts at the file's start, as the original's playback does, so any silence before the first note stays, and it ends two seconds after the file's last event, for the last notes' release and the reverb.

To prepare a separate page, run `npm ci --ignore-scripts`, render into a fresh folder and point the page at the songs. For GeneralUser GS, omit `--builtin` and set `BABYZ_SOUNDFONT` to the [pinned file](../setup/browser-dependencies.md#build-tools-development-only).

```sh
node tools/babyz/render_songs.mjs local/reframed-songs --builtin
python -m tools.babyz.house_browser house.html --voice --songs local/reframed-songs
```

The renderer always starts with the Reframed scores, even if `BABYZ_GAME_DIR` is set. To render a private collection instead, pass `--game-dir "<installation>"` to the renderer. It reads the MIDI files in that installation's `Resource/Songz`. Keep those renders in a separate private folder and use the same game directory to prepare the house.

## The prepared Family Room

Add `--songs <folder>`, the folder the songs were rendered into, to the room tool's Family Room or to the house tool ([preparing the rooms](prepared-pages.md#prepare-and-open-the-other-rooms)). [`record_player.py`](../../tools/babyz/record_player.py) reads the cabinet's slots, the record, player and needle frames, the sounds and the songs from the installation, and [`records.mjs`](../../web/babyz/records.mjs) plays them in the browser at the pages' nominal 30 ms update. The cabinet counts its slots and scrolls with its Up and Down buttons, (380, 65)–(399, 103), and with the mouse wheel through the [shared closet module](../../web/babyz/closet.mjs), as every category closet does ([the closets](rooms.md#the-closets)). A recessed search strip in the cabinet's bottom sill filters both stock and custom MIDI songs by name without changing their saved colours or scroll position. With the fifteen installed songs its limit is 1, so the buttons light and press but do not move it. Without `--songs` the page draws the cabinet without its records and the Record Player at rest ([what the prepared rooms leave out](rooms.md#what-the-prepared-rooms-leave-out)).

- **The cabinet.** Each slot shows its song's record in the frame and the place that `SpriteRecordCloset::Draw` gives it, with the banner as the slot's tooltip. The page keeps the song table, each song's file and colour in the cabinet's order, under `babyz:Family Room:record-colors` ([Babyz browser storage](storage.md#what-the-browser-keeps)). A kept song keeps its colour, a song no longer installed leaves the table, and a new one takes the rarest colour, a random one among ties, as `FUN_00674a3e` picks it. The songs are listed in name order without regard to case, where the original takes the order in which Windows lists the folder.
- **Taking a record.** A press on a slot puts a new record of its song in the hand, `GrabbedS` with its point (300, 300) under the pointer, and plays a plastic pickup. After 14 updates the cabinet plays `CaseOpen01.wav`. The slot stays empty while any copy of that song is in the Family Room, on its player or in the travelling chest.
- **Getting another copy.** Unpack a disc or the loaded player in another room and leave it there. Back in the Family Room you can take another disc of the same colour and song. You can bring the copies together again. Each keeps its own place.
- **Playing a song.** Released gently over the Record Player while it holds no record, the record goes on. The player plays one of its two scratch recordings and the song from its start, the record shows `Resting` for an update and then spins through `Play`, and the needle repeats its `Playing` group while the song plays. Once the song has ended the needle keeps the group's last frame and the record keeps spinning. A right press on the player plays the song again once it has ended. On a touch screen use Right tap to replay the song. If the browser blocks a song, the same action retries it. As the song starts the player sends event 17 about itself to every character, and while it plays event 13 on every 98th house update. A standalone room without a house clock counts from the song's start. A baby free to look turns its head toward the player's draw point, the middle of its rectangle ([the distant dog](rooms.md#the-outdoor-recordings)). On the house page a hidden room sends no event 13.
- **The baby.** On a page that draws the baby's walk live and holds the dance, metascript 382, the house page among them, the baby answers the player's events as the original does. Event 17 deletes the goals of an awake baby whose active goal lies below priority 100, and the search that follows gives it goal 27 at nearly every draw. The baby walks to the player, dances or listens, sings now and then, and watches the player once the song has ended ([reacting to music](autonomous-play.md#reacting-to-music)). A baby in its crib, the tub or on the changing table keeps the goal of priority 100 it has there, and goal 27 waits behind it. A baby in a high chair receives no room music events. A page without the walk only turns the baby's head toward the player.
- **Moving the player.** Drag the edge of the player to move it, even while a song plays. The player falls and bounces like a record. The disc centre stays 25 pixels left of and 17 above the player's centre. The needle's top right stays 54 pixels right of and 35 above that centre. Drops, right-clicks and the baby's music events use the player's current position. If you leave the player in the Family Room, reloading the house returns it to its starting point with its record.
- **Taking music to another room.** Release the player gently over the [Toy Chest](rooms.md#the-travelling-toy-chest). The music stops. A player with a record on it uses one slot. Each loose record takes its own slot. In the next room, open the chest and take the player out. Pickup, drop and scratch sounds follow the toys. Babies in the room hear the player's music events. The disc spins silently until you right-click the player or lift the disc and put it back on. A cancelled pickup returns the item to its slot. The cabinet stays in the Family Room.
- **Taking it off.** A press on the record on the player takes it into the hand, stops the song and rests the needle.
- **Showing a record.** Take a disc from the cabinet and put it on the floor near a baby. The baby can [investigate](autonomous-play.md#investigating-an-unfamiliar-toy) the disc and recognize another record, even one with a different song. Moving the silent player can introduce it separately.
- **Teaching music.** [Name a loose record](voice-recognition.md#teaching-with-a-toy) in your hand or on the floor. After the lesson a baby can swat a disc across the floor. A swat leaves a disc in your hand.
- **Putting it back or down.** Release a disc gently over the record cabinet to put that copy away. A record left on the floor shows `DroppedS` and then `RestingS` and falls from where the hand let it go, with the hand's move since the previous update, by the default physics that the [movable toy module](../../web/babyz/intercom.mjs) runs for it (`bindToyMotion`). A gentle release plays a plastic drop, and so does each contact with the floor. The hand can catch a falling record. Cancelling a drag returns the record to its previous place. A falling record continues its fall. A record lifted from the player restarts its song only if it was playing when lifted.
- **Kitchen shelves.** Release a disc or player gently over an empty shelf in an open cabinet. The music stops and the player keeps its disc. Take it out and right-click to play again. If an occupied or inaccessible shelf cannot take the item on reload, it reappears in the Kitchen where you released it.
- **Crib and trays.** Carry a disc in the Toy Chest and lower it gently into the [Nursery crib](nursery.md#toys-in-the-crib) or onto a [high chair tray](kitchen.md#high-chairs). A disc sits behind the crib bars or moves with the tray when a baby hits it. Pick it up and put it on the player to start the song. The house remembers its place through room changes and backups. **Clean Up Toyz** leaves it there.
- **Pillows.** Lower a record or the player gently onto a [White or Blue Pillow](toys.md#the-white-and-blue-pillow). The pillow squashes and sounds before the toy drops. A song already playing continues.
- **Hanging a clock or picture.** Leave room above a loose disc or the player. If the [Cuckoo Clock](toys.md#the-cuckoo-clock) or picture frame would overlap either toy, it falls. On a loaded player only the body counts. A disc in the cabinet, in the Toy Chest or in another room leaves the wall clear.
- **Coming back.** The browser remembers the mounted record, loose records, chest slots, Kitchen shelves and the player's place outside the Family Room under [`babyz:Family Room:records`](storage.md#what-the-browser-keeps). A backup made while a toy is in the hand keeps its previous place. On release from the chest the browser stores the destination immediately, then updates the position when the toy settles. If a chest slot is unavailable on reload, a loose record returns to the cabinet and a player stays in the room with any mounted record.
- **Cleaning up.** [Clean Up Toyz](toys.md#clean-up-toyz) puts away the loose discs in the active room. In the Family Room the player stays where you left it and the song continues. In another room, cleaning up a loose player stops the music and puts away the mounted record. Find the empty player back in its starting place in the Family Room. A player in the Toy Chest or a Kitchen cabinet stays packed with its record.
- **Banners and drawing.** Point to an available slot or hold a record to see the song in the [house banner](travel.md). It stays for 28 updates after you move away or release the record. A record on the floor has its song as its tooltip. A record in the hand or on the player has no tooltip. The player and each loose record follow the [room's drawing order](rooms.md#the-draw-order-on-the-pages), including after a trip in the chest. Where two records overlap, the one in front takes the press. Drag the player by its edge to bring the body, mounted record and needle forward together. Grab the mounted record itself to lift it off.
- **Pages.** A page opened from disk holds every song as a data URL, so it grows by the size of the rendered songs. A hosted page stores each song as a `.flac` file named by its SHA-256, which the browser fetches when the song first plays, and the production server serves it as `audio/flac`. It answers a request for one byte range of a song with that part, which Safari requires before an audio element plays. This was not tried in Safari. Leaving the room where the player stands stops the music and rests the needle. The record stays on the player. Right-click the player on return to hear the song from the start. `Area::RealExitArea` calls the sprite sound hook at `0x687fd9`. The Record Player's hook at `0x63917e` calls `stop_playing`.

What the page leaves out:

- The baby's reaction on a page without the walk, the Family Room's own page among them, and the parts of the reaction that [reacting to music](autonomous-play.md#reacting-to-music) lists.

## Checks

- With `BABYZ_GAME_DIR` set, [`test_installed_media.py`](../../tests/babyz/test_installed_media.py) checks the routines cited on this page through the executable's export table and the baby's, the player's, the record's and the cabinet's vtables, compares the bytes of every range cited here, the lift table among them, and the calls and strings that the cited instructions name, and reads the colour table. It checks that `Resource\Songz` holds the fifteen songs and nothing else, each a MIDI file, the record's twenty colour filmstrips and their `_AWAY` forms, the record's string 1002, LoadInfo record, sound list and recording, the player and needle filmstrips, the chest pictures for the player and every record colour, the two scratch recordings, slot 1 of the closets' sound list, the banners, the voice lists of the record and the player, General Options' Babyz Sounds On box, the warning's text and the Readme's sentences on DirectX 6.1. Run it with `python -m unittest tests.babyz.test_installed_media`.
- [`test_installed_closets.py`](../../tests/babyz/test_installed_closets.py) checks the cabinet's Up and Down buttons with the other closets' ([the closets](rooms.md#the-closets)).
- Routines cited only by their start address were read in the decompiled reading aid. The comparison checks their addresses but does not decode them.
- [`test_record_player.py`](../../tests/babyz/test_record_player.py) builds an authored record module, Record Player, Family Room and three songs. It checks the banners, the scroll step, the scroll limit, the slots, the order of the songs, the data and the drawing the page gets, the refusal of colour filmstrips that do not match, the removal of the whole player from the background, the page and the hosted page with their `.flac` files, and that only the Family Room takes `--songs`. Run it with `python -m unittest tests.babyz.test_record_player`.
- [`records.test.mjs`](../../tests/babyz/records.test.mjs) runs `records.mjs` on a document model of the page: the colour pick and the song table, the kept colours, restored positions when the song order changes, silent replay setup, taking a record, its fall with its rebound, contacts and a catch in the air, putting it on the player with its scratch, song and needle, the right press, taking it off, a busy player, a fast release that throws it, a cancelled drag, the presses it leaves to a held or carried toy, the context menu over the player and the player's events 17 and 13 with the player as their sprite, which a hidden room and an ended song do not send, and the music style of each song. The movement cases check the grip, silent needle, drop target, cancellation and the position of both attachments and the music events as the player falls. The travel cases use the house chest, two rooms with separate babies and settings backups to check packing, cancellation, collisions with other toys, replay and reload. Only the baby in the room with the player receives music events. Run it with `node --test tests/babyz/records.test.mjs`.
- The checks of the baby's reaction are listed with [reacting to music](autonomous-play.md#reacting-to-music).
- [`render-songs.test.mjs`](../../tests/babyz/render-songs.test.mjs) checks the 16-bit samples, the order of the songs, the sentence without `BABYZ_SOUNDFONT` and the refusal of another instrument set. It generates a one-note song, renders it with the built-in instruments and checks the decoded FLAC against both PCM channels. Run it with `node --test tests/babyz/render-songs.test.mjs`.
- [`test_hosted_nursery.py`](../../tests/babyz/test_hosted_nursery.py) checks that a hosted page stores a record's song as a `.flac` file named by its SHA-256, and the server test [`deploy/test_server.py`](../../deploy/test_server.py) that the production server serves it as `audio/flac`. Run them with `python -m unittest tests.babyz.test_hosted_nursery deploy.test_server`.
- The [house browser check](../../tests/babyz/check_built_house.py) looks for fifteen distinct FLAC files, puts a record on the player, waits for the audio clock to advance, changes rooms, replays it and lifts it to check that playback stops. It does not compare the sound with the original game.

## Not established

- Where the game's data file keeps `Record Color Table` and `Song File` values. They are not in `baby.dat` or `Resource\Keys` as plain text.
- When the game writes a record's `Song File` value and whether reopening the original game restores a disc to the turntable.
- What the flag at shell byte `0x2b` that the music goal tests means.
- How the timing of the standing dance compares with the running original.
- How the game decides that it has been bought.
- Which sound, if any, a record makes when it goes on the player.
- Which routine, if any, plays `Record.toy`'s own sound list and its `RECORD_DROP` recording.
- How close a rendered song sounds to the original's DirectMusic playback.

## Bugs

- [Record cabinet discs drew over the right frame and scroll arrows](bugs/port/record-cabinet-mask-layer.md)
- [The record cabinet did not show the song in the banner](bugs/port/record-label.md)
- [The Record Player and instruments drifted off the house clock](bugs/port/music-clock.md)
- [Babies could react to a song that never started](bugs/port/silent-record-start.md)
- [A baby in a high chair could turn toward the Record Player](bugs/port/music-listeners.md)
- [A record could keep playing outside the Family Room](bugs/port/record-on-exit.md)
- [Clean Up Toyz left the Record Player in another room](bugs/port/visiting-record-player-cleanup.md)
- [Records returned to the cabinet after a reload](bugs/port/records-on-reload.md)
- [A record in another room kept its slot empty](bugs/port/record-cabinet-travel.md)
- [The Kitchen shelves refused records and the player](bugs/port/records-in-cabinets.md)
- [Records fell through the crib and high chair trays](bugs/port/records-in-the-crib-and-on-the-tray.md)
- [Records and the player skipped pillows](bugs/port/records-dropped-through-pillows.md)
- [A clock or picture could hang through a record](bugs/port/records-did-not-block-wall.md)
- [A record or player could reclaim a rejected chest slot](bugs/port/rejected-chest-slot.md)
- [Babies ignored the Record Player between dances](bugs/port/record-player-play.md)
- [Babies missed the hand moving a record](bugs/port/noticing-records.md)
- [A loose record could not teach the baby to say music](bugs/port/loose-record-lessons.md)
- [The Record Player was fixed in the background](bugs/port/fixed-record-player.md)
- [Records disappeared behind toys while being dragged](bugs/port/records-behind-toys.md)
- [The record player accepted text as a needle frame](bugs/port/record-player-needle-frame.md)
