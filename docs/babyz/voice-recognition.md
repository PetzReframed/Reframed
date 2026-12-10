# Voice recognition and the ViaVoice controls

With IBM ViaVoice installed, the player can talk to the baby through a microphone. This page traces what `Babyz.exe` needs for that, how the microphone button and the Voice Rec menu work, which words the game listens for and how a heard word reaches the baby. It ends with what the prepared pages do instead and what an on-screen equivalent would need.

## What the original needs

The game listens through IBM's speech engine and reaches it through the engine's programming interface, SMAPI. `Babyz.exe` imports 24 routines from `SMAPI.dll` by ordinal, and the export table of the installation's `Smapi.dll` names them: `SmOpen`, `SmClose`, `SmConnect`, `SmDisconnect`, `SmAddCallback`, `SmDispatch`, `SmSet`, `SmDefineVocab`, `SmUndefineVocab`, `SmEnableVocab`, `SmDisableVocab`, `SmGetVocWords`, `SmGetVocabName`, `SmGetFirmWords`, `SmMicOn`, `SmMicOff`, `SmRecognizeNextWord`, `SmHaltRecognizer`, `SmGetAudioLevel`, `SmGetEngineState`, `SmGetRc`, `SmGetRcName`, `SmGetRcDescription` and `SmReturnRcDescription`. It also imports `VtGeneratePronunciations` from `UVocab.dll`. The installation holds `Smapi.dll`, `UVocab.dll`, `vtcommon.dll` and `auddsx2.dll` beside the executable, the installer `ViaVoiceFamilyModel.exe` and an InstallShield setup in the `vvccr` folder. Its Readme says that voice recognition needs the ViaVoice Family Model, and that on a computer that already had ViaVoice, it works only once Babyz and ViaVoice are installed again from the Babyz disc. The Readme's system requirements name a 16-bit SoundBlaster-compatible sound card, and the player needs a microphone to speak.

`VoiceRec::OpenEngine` (VA `0x5067c5–0x506977`) opens the engine with `SmOpen` and registers the game's callbacks with `SmAddCallback`. `VoiceRec::ConnectToEngine` (VA `0x506978–0x506bc4`) connects with `SmConnect` as the user, enrollment and task `family22`, the Family Model's speaker. When the engine answers 0x5a to that, the game shows warning 0x55 and connects again with an empty user, enrollment and task, three strings of the executable that start zeroed and that no routine of the reading aid writes. When the connection fails, it shows warning 0x53 and greys the first three items of the Voice Rec menu (`EnableMenuItem` with `MF_BYPOSITION | MF_GRAYED`). Every later attempt shows that warning again without asking the engine. Once connected, it sets engine option 14 to 1 with `SmSet`.

`WarnErr::DoErrorMessage` (VA `0x508970`) shows warning *n* in a message box whose text is string `0x15df` + *n* of the executable's string table. The voice warnings are these:

| Warning | String | What it tells the player |
| --- | --- | --- |
| `0x4f` | 5678 | Babyz could not find IBM ViaVoice in the registry, so it may not be installed. |
| `0x51` | 5680 | The voice recognition engine is off, and the yellow microphone button turns it on. |
| `0x52` | 5681 | The microphone is off, and the yellow microphone button turns it on. |
| `0x53` | 5682 | Babyz could not find the ViaVoice software, so it may not be installed. |
| `0x55` | 5684 | Babyz could not find the ViaVoice Family Model. After installing Babyz the computer must be restarted, otherwise Babyz should be installed again or the help file's troubleshooting consulted. |
| `0x5b` | 5690 | Set the microphone up with Voice Rec > Setup before its first use, and see the help file's troubleshooting if it does not work. |
| `0x5c` | 5691 | There is a problem turning the microphone on, and the player should quit, start Babyz again and turn it on once more. |

## The microphone button

A press on the bar's microphone button plays slot 0 of the bar's sound list at volume 100, as the House Navigation button does ([the button bar](travel.md#the-button-bar)), in `Sprite_BBar_X1::on_mic_button_pressed` (VA `0x652c4f–0x652d33`). While the engine is not connected, the press first connects (`ConnectToEngine(true)`) and builds the dictionary (`CustomDictionary::ConstructDictionary`, VA `0x44b3dc`). When the connection fails, the press shows warning 0x53 as well, through `WarnErr::WarningMessageWithShutoff`, a warning the player can turn off, and does nothing more. Otherwise, unless the dictionary answered −99, it defines the adopted babies' names as words (`VoiceRec::DefinePetNameVocabulary`). With the engine connected, the press keeps the opposite of the microphone's present state under `VoiceRecMicState` in the game's data file.

The press does not switch the microphone itself. `PetModule::DoDrawFrame` calls `PetModule::HandleVoiceRec`, runs `Oberon::Run` and then forgets the last recognized word (VA `0x6117a4–0x6117bf`). `HandleVoiceRec` (VA `0x611a74–0x611c78`) follows the kept state while the engine is connected and no dialog of the game is open (shell field `0x800` is 0):

- With the state on and the microphone off, the update shows warning 0x5b, which the player can turn off, and the next update turns the microphone on (`VoiceRec::TurnMicOn`, VA `0x50731b`). In the game's first five updates the reminder is left out, so a microphone left on comes back on when the game starts. When the microphone stays off, warning 0x5c follows.
- With the state off and the microphone on, the update turns the microphone off (`VoiceRec::TurnMicOff`, VA `0x5074b0`).

`TurnMicOn` turns the engine's microphone on with `SmMicOn`, sets engine option 12 to 1 with `SmSet` (VA `0x50739d–0x5073a3`), asks for the next word with `SmRecognizeNextWord`, marks the microphone on, keeps `VoiceRecMicState` and updates the Voice Rec menu. `TurnMicOff` turns the engine's microphone off with `SmMicOff` and sets option 12 to 0 (VA `0x507514–0x50751a`).

While the microphone is on and the button is neither lit by the pointer nor pressed, `draw_button_bar` draws the button's lit frame, `Mic_TL_L` or the frame of the bar's other corners, so the button stays lit (VA `0x656f6b–0x656fbc`, the frame's name `Mic_%s_L` at VA `0x657045`). `VoiceRec::RealMicLevelCB` (VA `0x5077b7`) reads the input level with `SmGetAudioLevel`, keeps it and rounds a scaled copy to a meter step, which `Sprite_BBar_X1::set_mike_level` (VA `0x651463–0x6514bf`) stores before it redraws the bar. Steps 1 to 8 draw `Vert_1` to `Vert_8` on a bar of orientation 1 or 3 and `Horz_1` to `Horz_8` on the others (VA `0x65729b–0x6572c9` and the eight cases of the table at VA `0x657fe1`).

## The Voice Rec menu

The menu bar's Voice Rec menu (menu 120) holds three items, which `PetzApp::DoWM_COMMAND` (VA `0x50bfe5`) dispatches:

| Item | Command | What it does |
| --- | --- | --- |
| ViaVoice Setup Microphone... | 20063 | `PetzApp::DoVoiceRec` asks for confirmation in a `Voice Rec Setup` box, turns the microphone off, disconnects and runs `smart.exe` from the engine's program folder. |
| ViaVoice Recognition Options... | 20065 | `DoVoiceRec` asks for confirmation in a `Voice Rec Options` box, turns the microphone off, disconnects and runs `rundll32.exe shell32.dll,Control_RunDLL setnote.cpl,@0,2`. |
| Voice Recognition Practice... | 20067 | `DoVoiceRecPracticeDialog` opens the practice dialog. |

`PetzApp::DoVoiceRec` (VA `0x50ca65–0x50cd5c`) finds the engine's program folder in the `Bin` value of `HKEY_LOCAL_MACHINE\Software\IBM\VoiceType\Engine\Directories`. Without the key or the value it shows warning 0x4f and greys the menu's first three items.

`DoVoiceRecPracticeDialog` (VA `0x51d329–0x51d433`) shows warning 0x51 while the engine is not connected and warning 0x52 while the microphone is off. Otherwise it opens dialog 242, `Voice Recognition Practice Mode`, which asks the player to speak a word (`Try speaking the word:`) and has the buttons `Try another word` and `Done`. `VoiceRec::RealRecoWordCB` (VA `0x507d74`) passes each recognized word to `UpdateVoiceRecPracticeDialog` (VA `0x51d135`).

## The words

`CustomDictionary::ConstructDictionary` reads the game's vocabulary from `\Art\AutoBuild\voicerec_global.txt`, which is `TXT/VOICEREC_GLOBAL` in `BabyzRez.dll`, and the toys' lists from `%s%s\voicerec_%s%s` under `\Art\Sprites\Toyz\`. Each installed toy module that has a list carries it as a `TXT` resource named `VOICEREC_` and the toy's art folder, string 1002 of the module, such as `VOICEREC_RECORD_X1`. The files share one format, stated in the global file's own comments: an entry names a concept tag, then a list of baby-talk strings and a list of strings to recognize, each list in double quotes and ended by an empty string. A concept may have several entries.

**Reading a list.** `ConstructDictionary` reads the global list, then each toy's, through `XMemory::XLoadFromFile` (VA `0x47de64`) in mode `rt`. A toy's path ends in `.txt`, such as `\Art\Sprites\Toyz\RECORD_X1\voicerec_RECORD_X1.txt` for the Record, and a toy without a list is skipped. Read from its resource in that mode, a list loses every carriage return (`XMemory::XReallyLoadFromResource`, VA `0x47e17b`). `CustomDictionary::ParseDictionaryConceptTokenFile` (VA `0x44c04b`) takes the list one token at a time from a reader at VA `0x44be3f`. Spaces, tabs, commas and line ends separate tokens, a semicolon starts a comment that runs to the end of its line, a token in double quotes runs to its closing quote, a tab or a line end, and `""` is an empty token. An entry's tag must be one of the names of `WordConceptIndex2String` exactly (`String2WordConceptIndex`, VA `0x44d975`). Each baby-talk string is split at its spaces into syllables, and each syllable must be one of the 22 that `BabyTalkPhoneme2String` (VA `0x44cef2`) names: ba, bee, boo, da, dee, doo, ga, gee, goo, ka, kee, koo, ma, mee, moo, na, nee, no, pa, pee, poo and ta (`String2BabyTalkPhoneme`, VA `0x44d01b`). A token that is not a tag where a tag should stand ends the list, and so does a syllable outside the 22, which drops the entry it is in. Every baby-talk string of the installed lists is made of these syllables.

An entry of a concept that the dictionary already holds, from the same list or an earlier one, becomes one more entry of that concept, unless one of its strings to recognize is already the concept's. Then nothing of the entry is kept. A kept entry's baby-talk strings stop at the first one that the concept already has. So of the lists that repeat one another, the three balls', the Record's and the Record Player's, and the Firetruck's, the Plane's and the Train's, only the one read first adds words.

The global vocabulary, 185 lines, gives these concepts their recognized words:

| Concept | Recognized words |
| --- | --- |
| `userName` | mama, mom, ma, mommy, dada, dad, da, daddy |
| `grandma` | none, the baby says "ga ma" |
| `positiveFeedback` | yes, yeah, good, hi, hello, hey, hi there |
| `negativeFeedback` | no, bad, stop, stop it |
| `shhh` | shh |
| `poop` | poo poo, poo, poop, doo doo, doo |
| `baby`, `babble1`, `babble2`, `accident`, `scare` | baby, goo goo, ga ga, boo boo, boo |
| the picture books' concepts and the colours | apple, egg, circle, oval, square, star, triangle, one to five, the letters a to e, blue, green, pink, red, yellow |

Thirty-eight toy modules carry a list of their own. A toy names its concept, such as `ball` for the three balls, `drum`, `piano` with both "piano" and "keyboard", `milkBottle` with "bottle", "milk" and "milk bottle", and `record` with "music", "record" and "record player". Each toy's list also recognizes the baby's own word for the toy, such as "ba" for a ball. The Plane and the Train share the Firetruck's `truck` entry.

`CustomDictionary::WordConceptIndex2String` (VA `0x44d069`) numbers the concepts: 0 is `generalSound`, 1 `myName`, 2 `otherName`, 3 `positiveFeedback`, 4 `negativeFeedback`, 7 `shhh`, and the picture books' concepts and the colours run from 9 to 30. 31 to 38 are `userName`, `grandma`, `poop`, `baby`, `babble1`, `babble2`, `accident` and `scare`, 39 to 87 are reserved `futureInstinct` concepts, and the toys' concepts run from 88, `ball`, to 116, `veggie`.

## What a heard word does

`VoiceRec::RealRecoWordCB` keeps the index of the recognized word: its index in the vocabulary, 1000 plus the index of an adopted baby's name, or 10000 plus an index of an extra vocabulary, and −2 for a phrase it did not recognize. On the next frame `HandleVoiceRec` pushes event 43 to every character when a word was recognized. Without a word, while the kept input level is above 2, it pushes event 42 at most once every 28 updates.

`BabySprite::HandleVoiceRecognition` (VA `0x599b04–0x599c75`) walks the baby's heard phrases at field `0x5468` from the newest. It removes a phrase heard 20 seconds ago or more (`GetSecondsSinceFrame`, slot `+0x44c`) unless it is one of the first three. Each other phrase it has not handled yet, outside a custom listening context (`InCustomListeningContext`, slot `+0x7b4`), counts as handled. A word index below 10000 also gives a concept through `CustomDictionary::GetConceptForVoiceRecWordIndex` (VA `0x44e3cd`), which the baby keeps at field `0x5474` and passes to `ReactToVoiceInterpretation` (slot `+0x7a0`). When it handles no phrase and the baby's byte `0x51de` is set, it passes −2.

`BabySprite::ReactToVoiceInterpretation` (VA `0x599c76`) reacts to the concept. Negative feedback can add goal 28, `BabyGoalReactToNo` (VA `0x59a1df–0x59a1eb`). A concept above 30 counts only when the dictionary knows it (`CustomDictionary::GetConcept`, VA `0x44e369`, called at VA `0x599da0–0x599dc3`). It can add goal 36, `BabyGoalTeachingConversation`, with the concept's baby-talk word (VA `0x59a630–0x59a63c`). The goal is about the sprite at the baby's field `0x5430` when that sprite's concept (`AlpoSprite::GetWordConceptIndex`, slot `+0x240`) is the word's, and otherwise about the sprite that `BabySprite::GenericFindDesktopConceptMatch` finds for the concept (slot `+0x9e8`, VA `0x59a464–0x59a4bc`). Without that goal, the concept can add goal 29, `BabyGoalReactToSound` (VA `0x59a889–0x59a895`). Positive feedback, shhh, a general sound, another baby's name and an unrecognized phrase call reactions of the baby's own. Their effects, the teaching routines `ReactToVoiceInterpretationForTeaching` (VA `0x59ab8d`) and `ReactToUserTeaching` (VA `0x59b002`), and the goals' plans were not traced.

## In the browser

The prepared pages draw the bar without its microphone button, open no Voice Rec menu and listen to nothing ([what the house page leaves out](travel.md#what-the-house-page-leaves-out)). The baby on the pages plays none of the goals a word adds.

An on-screen equivalent of the microphone would let the player choose a word from the vocabulary, the global entries, the names of the adopted babies and the toys' words, and hand its index to the same path as a recognized word. It is not practical yet: without goals 28, 29 and 36 and the baby's own reactions, a chosen word would change nothing that the player sees. Speech recognition in the browser would need the Web Speech API, which not every browser offers and which may send the player's voice to a service outside the page. The game's own warnings and the Voice Rec menu's tools name the original engine and have no meaning without it.

## Checks

- With `BABYZ_GAME_DIR` set, [`test_installed_media.py`](../../tests/babyz/test_installed_media.py) pins the fingerprints of `Babyz.exe`, `BabyzRez.dll` and the engine files named on this page, the `vvccr` setup and the Readme's sentences given here. It checks the cited routines through the executable's export table and the baby's vtable, the token reader at VA `0x44be3f` through the parser's calls to it, compares the bytes of every range cited on this page and the strings that the cited instructions name, and checks that the second connection's names lie in the part of the executable's data that starts zeroed. It checks the `SMAPI.dll` imports and the calls through them against `Smapi.dll`'s export names, the Voice Rec menu, the practice dialog, the warnings' texts by their numbers, and the `Mic`, `Vert` and `Horz` frames of `BBAR_X1` with the meter's eight cases. For the words it reads the concept names from the jump table of `WordConceptIndex2String`, every concept and recognized word of `TXT/VOICEREC_GLOBAL`, the names and concepts of the 38 toy lists, the whole lists of the toys named here, and the names of the 22 syllables, of which every baby-talk string of these lists is made. Run it with `python -m unittest tests.babyz.test_installed_media`.
- Routines cited only by their start address were read in the decompiled reading aid. The comparison checks their addresses but does not decode them.
- Nothing on this page was compared with the running original game, and no microphone was used.

## Not established

- What the engine's answer 0x5a means and what engine options 12 and 14 set.
- How events 42 and 43 reach the baby's heard phrases, and the plans and visible effects of goals 28, 29 and 36.
- The conditions on the baby's current goal and on the positions that `ReactToVoiceInterpretation` checks before it adds goal 29 or 36, what the sprite at field `0x5430` is and how `GenericFindDesktopConceptMatch` chooses its sprite.
- The reactions to positive feedback, shhh, a general sound, another baby's name and an unrecognized phrase.
- What the extra vocabulary of indexes from 10000 holds and when the game enables it.
- What bit `0x80` at offset `0x314` of an entry of the game's list of downloaded toys means. `ConstructDictionary` reads a toy's list only when it is set.
