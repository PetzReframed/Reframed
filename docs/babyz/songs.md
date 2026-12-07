# Songs and the Record Player

The Family Room's Record Player plays the songs of the game's `Resource\Songz` folder, one coloured record for each song, and a baby who hears it may dance, sing or listen. This page traces how `Babyz.exe` lists the songs and colours their records, how the player plays them and how the baby hears them, then what the browser would need to play them. The songs need DirectX 6.1's DirectMusic and a sound card.

## The songs

The installation's `Resource\Songz` folder holds fifteen MIDI files: `Bingo.mid`, `Brahms.mid`, `Good Fellow.mid`, `London Bridge.mid`, `Mary Had.mid`, `Minuet G.mid`, `Old MacDonald.mid`, `Polly Wolly.mid`, `Pop Goes.mid`, `Rockabye.mid`, `Row Row.mid`, `Skip To.mid`, `Sonatina.mid`, `This Old Man.mid` and `Twinkle.mid`. It holds no instrument set: DirectMusic supplies the instruments.

`Oberon::InitOberon` (VA `0x5f1754`) builds the song table when the game starts (VA `0x5f2604–0x5f261a`):

- `FUN_0067436a` (VA `0x67436a–0x6749dc`) reads `Record Color Table Number of Entries`, `Record Color Table Song Names`, 128 bytes for each song, and `Record Color Table Colors`, 4 bytes for each, from the game's data file. It keeps every song whose file is still in `Resource\Songz`.
- `FUN_00674b7f` (VA `0x674b7f–0x675105`) then adds every `*.mid` file of `\Resource\Songz` whose name the table lacks (`FUN_006749dd`, VA `0x6749dd–0x674a3d`). Each new song gets the colour that the fewest songs of the table have, a random one among equally rare colours (`FUN_00674a3e`, VA `0x674a3e–0x674b7e`).

`Oberon::KillOberon` (VA `0x5f275b`) writes the table back with `FUN_00675106` when the game ends (VA `0x5f276a–0x5f2779`, `0x675106–0x67521f`). A song therefore keeps its colour each time the game starts again. Only MIDI files join the table this way.

The twenty colours are named by the suffixes `DB`, `LB`, `MB`, `Gy`, `DG`, `LG`, `MG`, `DO`, `LO`, `MO`, `P`, `DP`, `LP`, `MP`, `DR`, `MR`, `W`, `DY`, `LY` and `MY`, in that order (pointer table at VA `0x7a3930`). `Record.toy` holds a filmstrip of each colour and its `_AWAY` form. `Sprite_Record_X1::InitToyResources` (VA `0x63b018`) loads the one of the record's colour, `\Art\Sprites\Toyz\RECORD_X1\<colour>.flm`.

## The records and the cabinet

The Family Room's record cabinet holds one record for each song of the table (`SpriteRecordCloset::LoadToyzData`, VA `0x675cce`, [the closets](rooms.md#closets)). With the pointer over a record, the banner names its song without the file's extension, such as `Song: "Bingo"` (`SpriteRecordCloset::check_run_over_rect`, VA `0x675aaa`). A record out of the cabinet names its song the same way (`Sprite_Record_X1::update_banner_info`, VA `0x63aef5`).

A record without a colour reads its song and colour from `RECORD <number>'s Song File` of the game's data file when it is loaded, the number being the record's session ID, field `0x3e10` (`AlpoSprite::GetSessionID`, VA `0x40f240–0x40f254`). A record whose song file is missing marks itself for deletion (`SetShouldIBeDeleted`, slot `+0x7c`). The modules' banner texts read "Put this Record on the Record Player to hear some music." and "Put a Record on the Record Player and watch your Babyz dance!". The voice lists of both name the concept `record`, with the words "music", "record", "record player" and the baby's own "moo koo" ([the words](voice-recognition.md#the-words)).

## The Record Player

The Family Room puts the Record Player in the room on every entry ([the prepared rooms' toys](rooms.md#toys)). `Sprite_Record_Player_X1::InitToyExtraCode` (VA `0x639d9b`) gives it toy type 47 (VA `0x639db2–0x639dbe`), and the record's own gives a record type 48 (VA `0x63bef8–0x63bf04`). The player holds its needle as a sprite of its own (`post_init_toy_host_stuff`, VA `0x639e6c`).

- **Putting a record on.** The player takes a song record dropped over its drop area while it holds none (`GetDropTest`, VA `0x6397cd`). `MoveAlpoInside` (VA `0x6398ef`) stops any song, keeps the record, marks it as on a player and starts playing.
- **A press.** A new press on the player while the hand is free, with a record on it that does not play, starts playing again (`RunClicks`, VA `0x639b72`).
- **Taking the record off** stops the music (`Sprite_Record_X1::RemInHostExtraCode`, VA `0x63b595`), and so does putting the player into another sprite (`on_move_into_alpo_sprite`, VA `0x639169`).

`Sprite_Record_Player_X1::start_playing` (VA `0x6392f8–0x639632`) plays the record's song:

- With the song's file in `Resource\Songz` (`Sprite_Record_X1::does_song_file_exist`, VA `0x63afb7`), the player plays its foley sound 5, `scratchyrecord01.wav` or `scratchyrecord02.wav` at random (`PlayFoleySound`, VA `0x639f7a`).
- A song whose name ends in `wav` plays through Windows' `PlaySoundA` with `SND_FILENAME`, `SND_LOOP`, `SND_ASYNC`, `SND_NODEFAULT` and `SND_NOWAIT`, so it repeats until it is stopped.
- Any other song goes to the game's DirectMusic engine, which loads it from `Resource\Songz` and plays it once (`DirectMusicEngine::load_music_file`, VA `0x452c9e`, `DirectMusicEngine::play`, VA `0x4527f9`).
- The needle shows its `Playing` group, and the player pushes event 17 to every character.
- Without the file, the record marks itself for deletion and leaves the player, and the player stops.

`stop_playing` (VA `0x639633`) puts the needle back in `RestingA` and stops the sound. `RunAlways` (VA `0x639707`) repeats the needle's `Playing` group while the player plays. `GetPlaying` (VA `0x639f25`) answers yes for a WAV song at all times and asks DirectMusic about a MIDI song, so the needle stops repeating its `Playing` group when a MIDI song ends, and a press plays the song again.

`DirectMusicEngine::play` mutes the song while General Options' Babyz Sounds On is cleared. When the synthesizer does not start, `DirectMusicEngine::initialize_synthesizer` (VA `0x452878`) shows warning 0x60, "DirectMusic did not initialize properly." with the DirectX error. The Readme says that an incomplete DirectX 6.1 gives the error "Could not create DMusic loader" when Babyz starts, and that DirectX 6.1 should then be installed again from the Babyz disc.

## What the baby hears

`BabyGoalReactToMusic::Filter` (VA `0x54c61d`), goal 27, answers event 17 or 13 from a sprite of toy type 47 (VA `0x54c782–0x54c808`) with priority 99 and value 500 (VA `0x54c9e8–0x54c9ee`). It does so only in a copy of the game that has been bought, while the baby is fit to do things (`BabySprite::AmIOKToDoStuff`, slot `+0x8c8`) and when the event's sprite does not have adjective 0 at 4 or 5. The Floor Piano and the Drum push the same events with themselves as the event's sprite ([the Floor Piano](toys.md#the-floor-piano), [the Drum](toys.md#the-drum)), so they do not start this goal.

The goal's plan, `BabyPlanDanceSingOrListen::Execute` (VA `0x56a592`), asks the player for its record and the record for its music style (`GetRecordOnPlayer` and `GetMusicStyle`, slot `+0x3f0` of each). `Sprite_Record_X1::GetMusicStyle` (VA `0x63bfcf–0x63c13b`) knows songs by their file names:

| Style | Songs |
| --- | --- |
| 1 | Itsy Bitsy, London Bridge, Mary Had, Minuet G, Old MacDonald, Pop Goes, Row Row, Good Fellow |
| 2 | Brahms, Hush, Rockabye, Twinkle |
| 0 | every other song |

`Itsy Bitsy.mid` and `Hush.mid` are not installed. The plan treats style 2, the lullabies, apart from the other two. In one of its steps it plays action 382 with the player, or action 663 for a baby named `Travolta` or a song whose file name starts with `disco` in any case (`BabySprite::PlayScript3`, slot `+0x814`, VA `0x56ab03–0x56ac78`).

## In the browser

The Family Room page draws the Record Player at rest and leaves out the cabinet's records ([what the prepared rooms leave out](rooms.md#what-the-prepared-rooms-leave-out)). Nothing plays a song, and the needle does not move.

A song needs no device besides the speakers, but a browser has no MIDI synthesizer of its own: the Web MIDI API passes MIDI to a device and plays nothing itself. Playing the songs therefore needs one of two things:

- A converted form made at import: each song rendered to audio with a synthesizer and an instrument set. The project gives every original format a converted form inside the game, which favours this way.
- A synthesizer in the page, which needs the same instrument set and plays the MIDI files as they are.

Both need an instrument set that the project may ship. The installation holds none, and the original's sound came from the instruments that DirectMusic supplies, so which set to use, and how close it sounds to the original, is open. Petz 5's Music Box plays the WAV songs of its own `Resource\Songz` through the shared Jukebox ([the Music Box Jukebox](../interface/music-box-jukebox.md)), and a rendered song could be played the same way.

## Checks

- With `BABYZ_GAME_DIR` set, [`test_installed_media.py`](../../tests/babyz/test_installed_media.py) checks the routines cited on this page through the executable's export table and the baby's, the player's and the record's vtables, compares the bytes of every range cited here and the strings that the cited instructions name, and reads the colour table. It checks that `Resource\Songz` holds the fifteen songs and nothing else, each a MIDI file, the record's twenty colour filmstrips and their `_AWAY` forms, the record's string 1002, the needle's filmstrip, the two scratch recordings, the banners, the voice lists of the record and the player, General Options' Babyz Sounds On box, the warning's text and the Readme's sentences on DirectX 6.1. Run it with `python -m unittest tests.babyz.test_installed_media`.
- Routines cited only by their start address were read in the decompiled reading aid. The comparison checks their addresses but does not decode them.
- No song was played in the running original game.

## Not established

- Where the game's data file keeps `Record Color Table` and `Song File` values. They are not in `baby.dat` or `Resource\Keys` as plain text.
- When the game writes a record's `Song File` value.
- Who pushes event 13 about the player, and what the flag at shell byte `0x2b` that the music goal tests means.
- The steps of `BabyPlanDanceSingOrListen` and what actions 382 and 663 show.
- How the game decides that it has been bought.
