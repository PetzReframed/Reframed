# Babyz rooms: contents, closets and interaction points

The six room modules beside the Nursery build their props, closets, ledges and first-fill toys from their own code and resources. This page inventories the Attic, Back Yard, Clothes Closet, Family Room and Playroom, describes what all room modules share, separates the installation's stock content from installed additions and describes how the prepared rooms draw these five. The Kitchen has its own page, [Kitchen furniture, food storage and high chairs](kitchen.md), and the Nursery is described in [Nursery resources, furnishings and toys](nursery.md).

## Inventory tool

Set `BABYZ_GAME_DIR` to the installation directory and run `python -m tools.babyz.room_inventory --room Kitchen` from the checkout, with any of `Attic`, `Back Yard`, `Clothes Closet`, `Family Room`, `Kitchen`, `Nursery` or `Playroom`. The [room inventory](../../tools/babyz/room_inventory.py) prints JSON with:

- every PE resource's type, name, language, file offset, length and SHA-256, the decoded backdrop and every filmstrip frame, as the Nursery inventory does. Add `--sounds` to resolve each `SOUNDS_*` list slot against the module's own WAVs and decode the WAVs.
- the module's default LoadInfo catalogue, its link time, its named routines, the room class's Host vtable slot by slot and its string literals, all read from the COFF symbol table the modules carry.
- the toys the module names (literals that match a file in `Resource/Toyz`), and the closet classes it constructs with each closet's parameters and the installed modules its catalogue test accepts.
- the room's saved records from `Resource/Keys`: the host file and the container files whose filmstrip the module names. Each saved toy is marked with whether the room module names it.

`python -m tools.babyz.room_inventory --content` lists every module of `Resource/Toyz`, `Resource/ToyChestz` and `Resource/Clothes` with its fingerprint, link time, catalogue and the room modules that name it, plus every host and container record and the saved closet names. The Nursery inventory shares the resource reader, sound list resolver and closet name reader with this tool, and its output is unchanged.

The [authored room test](../../tests/babyz/test_room_inventory.py) builds a Kitchen module with a COFF symbol table, an own routine, an import thunk, a Host vtable and string literals, plus toys with and without a catalogue and saved host and container records. It checks the host slots, the routine filter, the named toys, the closet catalogue test with a blocked toy and a clothing module, the saved-record matching and the reported errors. Run it with `python -m unittest tests.babyz.test_room_inventory`. With `BABYZ_GAME_DIR` set, the [installation comparison](../../tests/babyz/test_installed_rooms.py) pins the module fingerprints and decodes the instructions cited on this page and the Kitchen page: every first-fill point, the entry-time toys, the high chairs, the Kitchen Magnets, the ledges and the routines of `Babyz.exe` that read them, each closet's parameters in `Babyz.exe`, the host tables and the reference saved records. Run it with `python -m unittest tests.babyz.test_installed_rooms`. Neither check opens a browser.

## How a room module is built

Each room is an x86 DLL at `Resource/Area/<room>.env` with image base `0x10000000`. It exports `GetDLLVersion`, `GetFilmstrip`, `GetLoadInfo` and `GetSprite`. Its default LoadInfo catalogue (numeric RCDATA 1003) holds one record that names the room class:

| Module | Class | ID | Flags | Linked | SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `Attic.env` | `Area_Attic` | 5000 | 5 | 1999-11-03 | `2db1d4d1af0d482cc6e5fdffe873e5828ba84a6b8e23e4d2922ad166ef3a0bc5` |
| `Back Yard.env` | `Area_BackYard` | 5001 | 1 | 1999-11-03 | `7a06e2f96c5bda8cd2d64c560d36889d1c1aa66051e6d67b9fa0f00762aaaf66` |
| `Clothes Closet.env` | `Area_ClothesCloset` | 5002 | 5 | 1999-11-03 | `5a13a9c640f438336eda711d1192e3de84bc64b216de5db5434414d2ad2830f2` |
| `Family Room.env` | `Area_FamilyRoom` | 5003 | 5 | 1999-11-03 | `cb3f801ca5865cf0d869db9d63fee1bcc4126352b7c1b9bb5488a8bab93525f6` |
| `Kitchen.env` | `Area_Kitchen` | 5004 | 1 | 1999-11-03 | `6a36bfa5ea50655e94af899f1d61ff4c19157823b66e04264f5f52396463ee5c` |
| `Nursery.env` | `Area_Nursery` | 5005 | 5 | 1999-11-03 | `2a8f3952d6191f6e168be41c4515a9bcc5b565428634bed3b1d3f056b1ca01f5` |
| `Playroom.env` | `Area_Playroom` | 5006 | 5 | 1999-11-03 | `72d47b48bcdc8e5cd9b39c140977c075581767e4c934a633e867f11c0ac53771` |

Every module carries a 1024 × 768 backdrop bitmap named after the room without spaces (`BMP/BACKYARD`, `BMP/CLOTHESCLOSET`), a 25 × 25 icon, an SRF surface grid of 13,324 bytes, a `BEVENT_<ROOM>` banner text, a room sound list `SOUNDS_AREA_<ROOM>` and a string table block whose strings name the room. Back Yard's block holds `Back Yard`, `Back Yard` and `Backyard`. The saved host files are named with the first form, which is also the module's file name.

Each module also keeps a COFF symbol table that names every routine, vtable and string literal. In these builds the symbol values are RVAs: the four exports' table addresses equal those of the `_GetDLLVersion`, `_GetFilmstrip`, `_GetLoadInfo` and `_GetSprite` symbols, which the installation comparison checks for all six rooms. The routine names on this page come from that table.

The room sound lists start with the same 259 shared slots: 120 cat and 120 dog sounds under `Ptzfiles\cat` and `Ptzfiles\dog` and 19 baby sounds under `Ptzfiles\Baby\Shared`. Back Yard appends 36 outdoor recordings, the Kitchen 9 refrigerator and sink recordings, and the Playroom 13 bird recordings named `adpt_*.wav`. The Playroom module holds none of those 13 recordings. The window lists (`SOUNDS_AREA_<ROOM>_WINDOW`) have 22 slots: the opening sound four times, the closing sound three times, two `none.wav` rows and 13 bird recordings. The Clothes Closet's window list names `clcl_*` bird recordings that its module does not contain. The window foley selection reads rows 0–6 as documented for the Nursery windows in [Nursery resources, furnishings and toys](nursery.md).

The banner texts are tips. The Attic and Playroom repeat the Nursery's two tips about Petz breeds and icon colours. Back Yard suggests planting and watering seeds and walking the fence ledge or tree limb. The Clothes Closet explains dragging clothes onto the baby and removing them in the closet. The Family Room names the fireplace switch, Catz curling up and luring a mouse with cheese. The Kitchen invites clicking the cabinets and refrigerator doors to store toys and milk.

## Host table

The Area class's Host vtable (symbol `??_7Area_<Room>@@6BHost@@@`) has 77 slots in most rooms. Back Yard adds one and the Kitchen two. The tool takes the class from the module's catalogue record, because the Kitchen's right cabinet door, `Area_Right_Cabinet`, also has a Host vtable whose name starts with `Area_`. In `Babyz.exe` the `DownloadArea` table at VA `0x6c8d90` points six of these slots at one shared empty body (`0x42e920`). Among that body's exports, the Host, Area and DownloadArea methods are `InitArea`, `InitTempAlpo`, `KillTempAlpo`, `RealFillOnce`, `SetAdjRegion` and `correct_prop_offsets`. The modules' COFF names settle which slot is which, and the executable's callers agree. `Area::RealInitArea` (`0x686395`) calls slot `+0x58` before `load_contained_sprites`. `Area::RealGoToArea` (`0x687a8a`) calls `+0x11c` before it moves the case and `+0x48` after `Host::FixZOrder`. `Area::RealExitArea` (`0x687e4a`) calls `+0x120`. The room classes override these slots (module RVAs):

| Slot | Routine | Attic | Back Yard | Clothes Closet | Family Room | Kitchen | Playroom |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `+0x08` | `RunUpdate` | | `0x1420` | | | `0x4540` | |
| `+0x28` | `RealFillOnce` | `0x1500` | `0x2190` | `0x2430` | `0x2260` | `0x4eb0` | `0x1340` |
| `+0x40` | `GetIsIndoor` | | `0x1310` | | | | |
| `+0x48` | `correct_prop_offsets` | `0x1290` | `0x13e0` | `0x25a0` | `0x1b60` | `0x49b0` | `0x1290` |
| `+0x58` | `SetAdjRegion` | `0x1600` | `0x19e0` | `0x2970` | `0x2360` | `0x5310` | `0x14d0` |
| `+0xa4` | `GetHasCockroaches` | | | | | `0x44b0` | |
| `+0xa8` | `GetHasMice` | | `0x1320` | | `0x1970` | | |
| `+0xb0` | `GetWorldBoundary` | | `0x1d20` | | | | |
| `+0xb4` | `PatchDownloadedScripts` | | `0x24d0` | | | | |
| `+0xc4` | `AdjustClipping` | `0x1260` | `0x13b0` | `0x2570` | `0x1c60` | `0x4930` | `0x1260` |
| `+0xc8` | `RealInitArea` | `0x1300` | `0x1d40` | `0x26a0` | `0x1c90` | `0x4cb0` | |
| `+0x10c` | `RealGoToArea` | | | | | `0x6e80` | |
| `+0x110` | `RealExitArea` | | | | | `0x70d0` | |
| `+0x11c` | `InitTempAlpo` | `0x1640` | `0x22e0` | `0x2ae0` | `0x2510` | `0x55c0` | `0x1600` |
| `+0x120` | `KillTempAlpo` | `0x1b70` | `0x2490` | `0x2880` | `0x2ed0` | `0x6d00` | `0x1bc0` |
| `+0x134` | added slot | | `CreateBunnySprite` `0x23e0` | | | `AwfulSetDirtyHack` `0x7120` | |
| `+0x138` | added slot | | | | | `AdjustToyClipping` `0x6ed0` | |

Every other slot jumps through the import table to a `Babyz.exe` routine, and the COFF table names those thunks after the imported routine, for example `+0x34` as `DownloadArea::InitArea`. Back Yard's `GetIsIndoor` returns false. Its and the Family Room's `GetHasMice` return true, as does the Kitchen's `GetHasCockroaches`. Back Yard's `GetWorldBoundary` calls the shared routine and moves the top edge up by 1000. The `AdjustClipping` overrides of the Attic, Back Yard, Clothes Closet, Family Room and Playroom clear the shell offsets at `0x5d8` and `0x5dc` and call `correct_prop_offsets`, which passes the negated offsets to the room's props (Attic RVA `0x1290`). The Kitchen's override is described on its page.

## First fill

`Host::InitFillOnce` (`Babyz.exe` VA `0x5e3597`) formats the key `Host <name>'s OnceOnly` and, on the first visit, calls the room's `RealFillOnce` through slot `+0x28`. Each call passes a toy name, 0 and a room point to `Host::InitFillToyz` through slot `+0x1c` (VA `0x5e3709`), which resolves the toy under `Resource/Toyz` and centres it on the point. Every room takes its larger layout only when the shell rectangle is wider than 1000 and taller than 680 pixels, the same test as the Nursery. The installation comparison decodes the name push and the two point immediates of every row below.

| Room | Width > 1000 and height > 680 | Other sizes |
| --- | --- | --- |
| Attic (RVA `0x1500`) | Stuffed Man (793, 607), Brown Rag Doll (562, 458), Blue Pillow (641, 565), White Pillow (268, 616) | Brown Rag Doll (473, 448) |
| Back Yard (RVA `0x2190`) | Beach Ball (595, 606), Watering Can (933, 436), Tulip Seeds (822, 453), Rubber Duo Ball (486, 630) | Beach Ball (456, 340), Watering Can (694, 296), Tulip Seeds (605, 330), Rubber Duo Ball (561, 365) |
| Clothes Closet (RVA `0x2430`) | Blue Brush (705, 580), Rag (340, 626), Rubber Ducky (657, 619), Towel (735, 620) | Blue Brush (639, 391), Rag (601, 432), Rubber Ducky (575, 390) |
| Family Room (RVA `0x2260`) | Teddy Bear (225, 392), Tall Green Plant (939, 278), Cuckoo Clock (930, 48), Train (943, 513), Plane (870, 437) | Teddy Bear (225, 392) |
| Kitchen (RVA `0x4eb0`) | Cracker Box (848, 407), Pink Rag Doll (799, 536), Milk Bottle (387, 518), Yellow Flowers Plant (343, 190), five Kitchen Magnets | Cracker Box (287, 364), Milk Bottle (364, 383) |
| Playroom (RVA `0x1340`) | Rubber Star Ball (217, 600), Rattle (385, 640), Floor Piano (888, 517), Drum (705, 524), Firetruck (586, 615), Big Teddy Bear (800, 275) | Rubber Star Ball (215, 462), Rattle (553, 482), Drum (100, 407) |

The Family Room places the Teddy Bear before its layout test. The Kitchen Magnets are described on the [Kitchen page](kitchen.md#first-fill).

Two rooms also place a toy on every entry while their own field is empty, so it is not part of the saved host record. The Clothes Closet's `InitTempAlpo` places the BathTub at (500, 600) in the larger layout and (402, 465) otherwise and keeps it at Area field `0xa5c` (RVA `0x2b06–0x2b87`). The Family Room's places the Record Player at (629, 490) or (445, 439) and keeps it at `0xa6c` (RVA `0x2533–0x263e`).

## Props built on entry

`InitTempAlpo` builds a room's props each time the room is entered, and `KillTempAlpo` deletes them on exit. Each prop is initialized through slot `+0x3c8` with `GetNewSessionID(1000)`, the room's library list and its filmstrip, and moved into the room with `Oberon::MoveAlpoToHere`. Two-state props (`Sprite_Bi_State_Alpo::Init`) also take a sound list and are bound to it with `XSound::XSoundInit`. Plain props (`Sprite_Dumb_Alpo::Init`) take only the filmstrip. Closets are initialized with `initialize_container` (slot `+0x3d0`), moved in with `MoveAlpoInside` and given buttons with `initialize_buttons` (slot `+0x3f4`). The RVAs below are the constructor calls.

| Room | Prop | Class | Filmstrip and sound list | Area field | RVA |
| --- | --- | --- | --- | --- | --- |
| Attic | Window | `Sprite_Window` | `Attic\Attic_Window.flm`, window list | `0xa50` | `0x1694` |
| Attic | Storage closet | `SpriteAtticStorageCloset` | from `Babyz.exe` | `g_attic_storage_closet` | `0x1a35` |
| Back Yard | Dino | `Sprite_Dumb_Alpo` | `Backyard\Backyard_Dino.flm` | `0xa50` | `0x2323` |
| Clothes Closet | Mirror (`EntireArea`) | `Mirror` | `ClothesCloset\ChangeRoom_Mirror.flm` | `0xa58` | `0x2bf4` |
| Clothes Closet | Diaper genie | `DiaperGenie` | `ClothesCloset\Changeroom_Diaper_Genie.flm`, window list | `0xa50` | `0x2ca7` |
| Clothes Closet | Medicine cabinet doors | `Medicine_Cabinet_Doors` | `ClothesCloset\ChangeRoom_MedCab.flm`, window list | `0xa54` | `0x3112` |
| Clothes Closet | Six closets | see [Closets](#closets) | from `Babyz.exe` | globals | `0x2df1–0x35ed` |
| Family Room | Record closet mask (`Mask`) | `Record_Closet_Mask` | `Familyroom\Record_Closet_Mask.flm` | `0xa5c` | `0x26a5` |
| Family Room | Window | `Sprite_Window` | `Familyroom\FamilyRoom_Wind.flm`, window list | `0xa50` | `0x2761` |
| Family Room | Fireplace switch (`Key`) | `Sprite_Bi_State_Alpo` | `Familyroom\FamilyRoom_Fireplace_Key.flm`, `none.txt` | `0xa54` | `0x2959` |
| Family Room | Fireplace (`Family Room Fireplace`) | `Sprite_Family_Room_Fireplace` | `Familyroom\FamilyRoom_Fire.flm` from group `FireNormal`, fire list | `0xa58` | `0x29fa` |
| Family Room | Record cabinet | `SpriteFamilyRoomRecordCabinet` | from `Babyz.exe` | `g_family_room_record_closet` | `0x2d6c` |
| Playroom | Window | `Sprite_Window` | `Playroom\Playroom_Wind.flm`, window list | `0xa50` | `0x1654` |
| Playroom | Static window (`Static_Wind`) | `Sprite_Dumb_Alpo` | `Playroom\Playroom_Static_Window.flm` | `0xa54` | `0x182f` |
| Playroom | Toy closet | `SpritePlayroomToyCloset` | from `Babyz.exe` | `g_playroom_toy_closet` | `0x1a60` |

**Windows.** Each `Sprite_Window` is a two-state prop with `Window_State0` and `Window_State1` frames, as in the Nursery. The frames lie at (374, 0)–(658, 239) in the Attic, (0, 0)–(125, 240) in the Family Room and (874, 0)–(1024, 250) in the Playroom. The Playroom's static window is a single `Static_Wind` frame at (0, 0)–(300, 240). The Attic, Family Room, Kitchen and Playroom modules also build `WindowFrameAndSill` records, the vector element their COFF tables name. The Attic's `InitTempAlpo` appends one to the vector at Area offset `0x238` and stores its index in the window at `0x4508` (RVAs `0x1721–0x18aa`). The records hold point lists whose meaning is not established.

**Fireplace switch.** The Family Room constructs its `Key` with the callback `Area_FamilyRoom::on_switch_changed` (RVA `0x1770`) and the Area as its context (RVA `0x2930–0x2959`). The callback pushes the fire's `FireOn` group and plays fire sounds when the switch turns on, and otherwise calls `Sprite_Family_Room_Fireplace::turn_fire_place_off` (RVA `0x1320`). The fire filmstrip has 48 frames at (542, 125)–(732, 240): `FireA`, 43 unnamed frames, `FireB`, `FireOn`, `FireOff` and `FireNormal`. The switch frame `Key_State1` lies at (448, 92)–(491, 129). No room module constructs a light switch.

**Record closet mask.** `Record_Closet_Mask::RunClicks` (RVA `0x1660`) reads `g_family_room_record_closet` before calling the shared click routine. The mask frame lies at (378, 0)–(401, 183), over the closet's right edge.

**Clothes Closet props.** The mirror frame lies at (936, 66)–(1006, 371). `DiaperGenie::GetDropTest` (RVA `0x16a0`) accepts a dropped sprite when its point lies inside the genie rectangle widened by 5 pixels on each side and extended 90 pixels down, the genie's host is an Area, the sprite's `is_diaper`, slot `+0x348`, answers true and its dirty flag, byte `0x45d8`, is set ([the dirty diaper](clothing.md#the-diaper)). `MoveAlpoInside` (RVA `0x1770`) then shows the `Closed` group. `RunClicks` (RVA `0x1ab0`) alternates the `Genie_State1` and `Closed` groups. The medicine cabinet doors carry `CabClosed`, `EntireArea` and `MedCab_State1` frames at (37, 249)–(290, 327). Their click routine (RVA `0x1e50`) reads both the medicine cabinet and the bottom clothes closet.

**Back Yard bunny.** Back Yard's `RunUpdate` (RVA `0x1420`) works on updates where the shell counter at offset `0x67c` is a multiple of 14. On multiples of 140, with no bunny present, it calls `CreateBunnySprite` with probability `(rand() >> 2) % 100 < 5` (RVA `0x144e–0x1482`). That routine loads `\Resource\Toyz\Bunny.toy` with `XDownload::DLLNew`, initializes it with `InitToy(true, null)`, moves it into the yard and keeps it at Area field `0xa98` (RVA `0x23e0`). The rest of `RunUpdate` plays the outdoor recordings at random. The module also defines a `GoalDistantDogBarking` class with the literals `backyard_distantDogBarking` and `DistantDog`. The Dino frame lies at (123, 184)–(342, 461).

The Family Room's `FAMILYROOM_SOFA` filmstrip (`PillowBack`, `PillowFront` and `PillowBoth` at (0, 266)–(280, 423)) is not named by any literal of the module, and its user is not established.

## Closets

Every closet derives from the shared closet class of `Babyz.exe`. Its constructor sets five values before calling `SpriteCloset::SpriteCloset` (VA `0x65fc81`): the category bit, slots per scroll step, visible steps, a clothing flag and the filmstrips. All closets use `\Art\Sprites\Case\Sounds_Case.txt`. Each room passes four arrays of slot left, top, right and bottom coordinates and the virtual-base flag 1, which is why every closet constructor removes 20 bytes of arguments.

`SpriteCloset::LoadToyzData` (VA `0x661a59`) walks the shared LoadInfo array and keeps an entry when its flags carry the category bit at closet offset `0x4584` and lack `0x1000000`. A clothing entry, one whose signed ID is above 14,999 (`LoadInfo::IsClothingSpec`, VA `0x5ebc23`), is kept only when the closet's byte at `0x4588` is set. The tests the Nursery page documents for the bookshelf (VA `0x661c8e–0x661d30`) are this test with the bookshelf's clothing flag clear. The tool's category modules apply the same test to the installed catalogues.

| Closet | Room | Constructor VA | Category bit (VA) | Slots per step × steps (VAs) | Clothing (VA) | Closet filmstrip | Category modules in the reference installation |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `SpriteNurseryBookShelf` | Nursery | `0x67fc38` | `0x10000` (`0x67fcc7`) | 1 × 7 (`0x67fcd5`, `0x67fcce`) | no (`0x67fcc3`) | `Nursery_Closet.flm` | 5 picture books |
| `SpriteAtticStorageCloset` | Attic | `0x67d7b8` | `0x40000` (`0x67d847`) | 3 × 3 (`0x67d855`, `0x67d84e`) | no (`0x67d843`) | `Attic_Closet.flm` | 11: pillows, picture frames, Cuckoo Clock, seeds, Watering Can, Flowers |
| `SpritePlayroomToyCloset` | Playroom | `0x67fff8` | `0x1000` (`0x680087`) | 3 × 4 (`0x680095`, `0x68008e`) | no (`0x680083`) | `Playroom_Closet.flm` | 19 toys |
| `SpriteKitchenFoodCloset` | Kitchen | `0x67f578` | `0x8000` (`0x67f607`) | 3 × 2 (`0x67f615`, `0x67f60e`) | no (`0x67f603`) | `Kitchen_Closet.flm` | 12, see the [Kitchen page](kitchen.md#food-closet-and-cabinets) |
| `SpriteFamilyRoomRecordCabinet` | Family Room | `0x67f218` | `0x20000` (`SpriteRecordCloset`, `0x6752af`) | 10 × 2 (`0x67f2a3`, `0x67f29c`) | no (`0x6752ab`) | `Family_Room_Closet.flm` | Record |
| `SpriteChangeroomClothesCloset` | Clothes Closet | `0x67deb8` | `0x2000` (`0x67df47`) | 1 × 4 (`0x67df55`, `0x67df4e`) | yes (`0x67df43`) | `Changeroom_ClothesClos.flm` | 27 clothes |
| `SpriteChangeroomBottomClothesCloset` | Clothes Closet | `0x67db38` | `0x100000` (`0x67dbc7`) | 1 × 4 (`0x67dbd5`, `0x67dbce`) | yes (`0x67dbc3`) | `Changeroom_ClothesClos_Bottom.flm` | 36 clothes |
| `SpriteChangeroomSocksCloset` | Clothes Closet | `0x67ee98` | `0x200000` (`0x67ef27`) | 1 × 4 (`0x67ef35`, `0x67ef2e`) | yes (`0x67ef23`) | `Changeroom_Socks_Closet.flm` | 13 pairs of socks |
| `SpriteChangeroomDiaperCloset` | Clothes Closet | `0x67e238` | `0x800000` (`0x67e2c7`) | 1 × 3 (`0x67e2d5`, `0x67e2ce`) | yes (`0x67e2c3`) | `Changeroom_DiaperClos.flm` | 8 diapers |
| `SpriteChangeRoomMedicineCabinet` | Clothes Closet | `0x67e788` | `0x4000` (`0x67e817`) | 1 × 3 (`0x67e825`, `0x67e81e`) | no (`0x67e813`) | `Changeroom_MedCab.flm` | 7: Blue Brush, Intercom, Medicine Bottle, Rag, Rubber Ducky, Thermometer, Towel |
| `SpriteChangeroomMiscCloset` | Clothes Closet | `0x67eb18` | `0x400000` (`0x67eba7`) | 3 × 5 (`0x67ebb5`, `0x67ebae`) | yes (`0x67eba3`) | `Changeroom_MiscClos.flm` | 33 clothes |

The installation comparison decodes every value of this table and the category counts. The Block (flags `0x1001083`) and the Medicine Dropper (`0x1004001`) carry a category bit and `0x1000000`, so the Playroom toy closet and the medicine cabinet leave them out. The record cabinet's constructor passes its 10 × 2 grid to `SpriteRecordCloset` (VA `0x675220`), which sets the bit and the flag. The bottom clothes and socks closet constructors push no buttons filmstrip. The medicine cabinet constructor also takes the `Medicine_Cabinet_Doors` prop. Six installed clothing modules, the three bubble hats and three bubble pants, carry no closet category bit.

The slot rectangles the rooms pass, as (left, top, right, bottom), are listed below in slot order. They fit inside each closet's `EntireArea` frame when taken relative to its top-left corner. `SpriteContainer::FixRects` adds that corner for the food closet and the record cabinet ([the food closet](kitchen.md#the-food-closet), [the records and the cabinet](songs.md#the-records-and-the-cabinet)). The installation comparison does not decode these arrays.

| Closet | Slot rectangles |
| --- | --- |
| Attic storage closet (frame (166, 147)–(321, 391)) | (12, 4, 58, 81), (59, 4, 104, 81), (105, 4, 149, 81), (14, 88, 60, 165), (61, 88, 106, 164), (107, 88, 151, 163), (17, 173, 62, 239), (63, 172, 107, 237), (108, 171, 152, 235) |
| Playroom toy closet (frame (411, 0)–(697, 352)) | columns 42–102, 102–162 and 162–222, rows (0, 0, 0)–(77, 77, 78), (88, 88, 88)–(170, 170, 170), (186, 183, 180)–(260, 257, 254) and (274, 271, 268)–(338, 335, 332) |
| Family Room record cabinet (frame (226, 0)–(402, 205)) | ten 11-pixel columns from x = 50 to 160, the first row with tops 10, 10, 11, 11, 14 … 14 and bottoms 85, 85, 86, 86, 89 … 89, the second with tops 96, 96, 97, 97, 98, 98, 99, 99, 100, 100 and bottoms 178 … 182 rising in the same pairs |
| Clothes closet (frame (259, 0)–(577, 127)) | (0, 14, 80, 133), (80, 13, 156, 132), (156, 13, 233, 132), (233, 13, 313, 132) |
| Bottom clothes closet (frame (261, 131)–(577, 286)) | (2, 0, 78, 127), (78, 0, 156, 127), (157, 0, 231, 127), (231, 0, 311, 127) |
| Socks closet (frame (264, 318)–(580, 354)) | (0, 0, 79, 35), (80, 0, 158, 35), (159, 0, 237, 35), (238, 0, 313, 35) |
| Medicine cabinet (frame (37, 249)–(290, 327)) | (34, 6, 91, 59), (91, 5, 148, 58), (148, 4, 205, 56) |
| Diaper closet (frame (50, 320)–(255, 383)) | (5, 5, 68, 58), (68, 4, 131, 57), (131, 3, 195, 56) |
| Misc closet (frame (600, 0)–(774, 354)) | lefts 0, 56 and 112 and rights 56, 112 and 168 in each of five rows with bottoms 74, 147, 217, 287 and 351 |

The misc closet's arrays are set at Clothes Closet RVAs `0x33a7–0x35a3`. Its top array holds each row's top four times (13, 83, 153, 223 and 293) where the grid has three slots per row. Read in slot order, slots 3, 6, 7, 9 and 10 take the top of the row above, so their rectangles span two rows. How the shared closet uses a slot's top edge is not established, so the visible effect is not either.

**Saved closet names.** The shared closet stores its saved module names under `Toy Closet's ListSize` and `Toy Closet's NameInfo` (see [Nursery resources, furnishings and toys](nursery.md#nursery-inventory)). In the reference installation the eleven saved names are exactly the modules that carry the Attic storage closet's category bit, which the installation comparison checks. Whether every closet shares the one key or the Attic's closet simply saved last is not established.

## Ledges and adjacency regions

`RealInitArea` calls `DownloadArea::RealInitArea` and then builds 64-byte `Ledge` objects. Each stores a rectangle (left, top, right, bottom) at `0x20` and three flag bytes at `0x3c–0x3e`, which `Babyz.exe` reads with `Ledge::GetLean`, `Ledge::GetPetsAllowed` and `Ledge::GetOccupied` (VA `0x412bb0`, `0x412bd0`, `0x412d10`). The third byte marks a ledge that a baby has taken and starts clear. A room builds two kinds of ledge:

- **Short ledges**, 20 pixels high, have the flags (1, 0, 0). The room appends them to the Area's ledge list at offset `0x784`, which `Area::GetLedgeList` (VA `0x6866e9`) reads (VA `0x68677b`).
- **Tall ledges** have the flags (0, 1, 0). The room appends them to the table and couch list at offset `0x790`, which `Area::GetTableCouchList` (VA `0x68695f`) reads (VA `0x6869aa`). It also gives each one a sit point at `0xc` and `0x10`, a turn at `0x14`, an action at `0x18` and a goal at `0x1c`. A baby that the hand lets go over a free tall ledge glides to its sit point while it plays the action and then takes the ledge's goal at priority 100, as [putting the baby to bed](sleep.md#putting-the-baby-to-bed) traces for the crib.

How the game uses the ledge list and the first two flags is not established. The Playroom has no `RealInitArea` override and no ledges. The Kitchen's three short ledges are listed under [room routines](kitchen.md#room-routines), and the Nursery's ledges under [putting the baby to bed](sleep.md#putting-the-baby-to-bed).

| Room | Short ledges, in the ledge list |
| --- | --- |
| Attic (RVA `0x1300`) | (158, 90, 313, 110), (433, 161, 580, 181), (818, 225, 867, 245) |
| Clothes Closet (RVA `0x26a0`) | (56, 203, 218, 223) |
| Family Room (RVA `0x1c90`) | (444, 246, 634, 266), (637, 254, 827, 274), (146, 266, 251, 286), (81, 279, 188, 299), (26, 300, 126, 320), (0, 323, 62, 343) |

| Room | Tall ledge, in the table and couch list | Sit point | Turn | Action | Goal |
| --- | --- | --- | --- | --- | --- |
| Back Yard (RVA `0x1d40`) | (150, 100, 325, 225) | (250, 220) | −26 | 20 | 33, `BabyGoalSlideDownSlide` |
| Clothes Closet (RVA `0x26a0`) | (0, 0, 265, 235), [the changing table](clothing.md#the-changing-table) | (80, 187) | 60 | 431 | 3, `BabyGoalChangingTable` |
| Family Room (RVA `0x1c90`) | (100, 120, 290, 300) | (195, 275) | −26 | 20 | 31, `BabyGoalSitOnCouch` |
| Family Room | (0, 135, 200, 315) | (105, 290) | −32 | 20 | 31, `BabyGoalSitOnCouch` |
| Family Room | (0, 170, 140, 350) | (50, 325) | −36 | 20 | 31, `BabyGoalSitOnCouch` |

A goal is the goal's index in the registry ([the registered goals](autonomous-play.md#the-registered-goals)).

`SetAdjRegion` appends rectangles to rows of the Area's region table, whose pointer is at offset `0x79c`. A row is 0x2c bytes, and `Area::SeeAdjRegion` (`0x686b8e`) outlines every rectangle of rows 0–32 on the screen. The rows each room fills are listed below. What each row means to the baby's planner is not established. The Petz 5 row meanings recorded for its playscene editor are not assumed.

| Room | Region rows (left, top, right, bottom) |
| --- | --- |
| Attic (RVA `0x1600`) | 11: (35, 467, 970, 728) |
| Back Yard (RVA `0x19e0`) | 2: (0, 464, 1023, 767), (0, 273, 113, 463), (423, 326, 790, 463), (938, 329, 1023, 463). 3: (355, 176, 533, 273), (534, 227, 834, 298), (927, 181, 1023, 302). 10: the three row 3 rectangles and (143, 297, 258, 371). 12: (0, 460, 1022, 762), (932, 324, 1022, 460), (796, 390, 932, 460), (411, 327, 796, 460), (0, 270, 119, 460), (119, 422, 210, 460) |
| Clothes Closet (RVA `0x2970`) | 10: (0, 0, 233, 145), (814, 0, 901, 327), (943, 80, 996, 344). 11: (22, 445, 996, 746), (291, 867, 341, 444). 3: (814, 0, 901, 327), (786, 0, 925, 154) |
| Family Room (RVA `0x2360`) | 3: (410, −100, 760, 102), (761, −100, 1023, 265), (857, 266, 1023, 366). 10: (417, 0, 1023, 89), (495, 90, 1023, 257), (857, 258, 1023, 366). 11: (0, 510, 1023, 767), (307, 385, 1023, 509), (200, 417, 306, 509) |
| Playroom (RVA `0x14d0`) | 11: (0, 376, 935, 767), (935, 408, 1023, 767). 10: (0, 0, 420, 336), (700, 0, 1023, 322). 3: (267, 0, 424, 313), (685, 0, 835, 308) |

The Clothes Closet's second row 11 rectangle (RVA `0x2a3a–0x2a6b`) has its top below its bottom, so a half-open containment test never matches it.

## Saved room records

The game writes each host's sprites to `Resource/Keys/Host <name>'s AlpoInfo.lkv` as 736-byte records. A record starts with the module path, then the toy name at offset 260, the signed session ID at `0x20c` and the draw rectangle at `0x210`, as the Nursery page describes. Containers write one record per slot to `C <filmstrip>'s Sprites.lkv` and leave empty slots zeroed. Toys stored in a container stay in Limbo, so `Host Limbo's AlpoInfo.lkv` repeats them.

In the reference installation every room's host file holds exactly that room's larger-layout first fill, and the Kitchen's adds its five magnets. Each saved rectangle is centred on its first-fill point within one pixel, except the Yellow Flowers Plant, whose rectangle ends at the point's y coordinate. The installation comparison checks both. The entry-time BathTub, Record Player and high chairs have no saved record. The Kitchen's container records are described on the [Kitchen page](kitchen.md#saved-records).

## Stock content and installed additions

The stock content of the reference installation comes from one localization build. Its 67 catalogued toy modules carry 77 default LoadInfo records whose IDs run contiguously from 10000 to 10076. The three toy chests carry IDs 20000–20002, the 123 clothing modules IDs 15000–15123 without 15041, and the rooms 5000–5006. Every toy, chest and room module and 122 clothing modules were linked on 1999-11-03 and carry a CodeView debug record from the same build tree, named after the module. The Amoeba Diaper, ID 15013, was linked on 1999-10-06 from another tree. The installation comparison checks the ID blocks.

`Resource/Toyz/petza.toy` is an installed addition. It has no default LoadInfo catalogue and no debug record, and it was linked years after the stock build. Its strings name `PetzApp` methods and an exception reporting library, which identify it as the PetzA plug-in rather than a toy. The Nursery's bookshelf inventory lists it among the modules without default LoadInfo.

The two executables are different builds. `Babyz.exe` was linked on 1999-10-06 and `Babyz_petzabackup.exe` on 1999-11-03, the day of the room, toy and chest modules, and their data sections differ in size. Which executable the original installer wrote, and whether the plug-in's installer replaced it, is not established. Every executable address on these pages refers to the fingerprinted `Babyz.exe`.

The room modules name 35 of the stock toys, which the content inventory reports per toy. The other stock toys enter a room through a closet category, a toy chest or the player. The reference installation's saved rooms add nothing beyond the stock first fill. Whether the ID gap at 15041 is an unused ID or a clothing item this installation lacks is not established.

## Prepared rooms

`python -m tools.babyz.room_preview --room <room>` draws the Attic, Back Yard, Clothes Closet, Family Room or Playroom as its first visit leaves it, as a PNG. `python -m tools.babyz.room_browser --room <room>` draws the same room in a page whose baby can be picked up and dropped, with the Back Up and Restore controls of the other pages. In the Playroom the hand also carries the Rubber Star Ball, the Rattle and the Drum, which it beats, and in the larger layout the Firetruck and the Floor Piano, whose keys it plays, as [Toys](toys.md#the-prepared-pages) describes. How to run them is in the [Babyz README](README.md#prepare-and-open-the-other-rooms). The [room preview](../../tools/babyz/room_preview.py) holds the rules below, and the [room page](../../tools/babyz/room_browser.py) draws the room with them. Both take the layers, the sort order and the layout test of the [prepared Kitchen](kitchen.md#the-prepared-kitchen), the 3D toys of the Nursery's renderer, and the baby, the page and the hosted writer of the Nursery's tools.

### Props at rest

Each room's `InitTempAlpo` builds its props in the order of [Props built on entry](#props-built-on-entry). On a first visit every switch, window and door is in state 0, and each prop draws as follows.

- `Sprite_Dumb_Alpo::Init` and `Sprite_Smart_Alpo_Prop::Init` jump to the frame that the prop's name or group argument names and take its bounds as the draw rectangle (VA `0x667b2f–0x667c01`, `0x676a0d–0x676a97`). `AlpoSprite::Draw` draws the current frame there (VA `0x649942`). The Back Yard's `Dino`, the Playroom's `Static_Wind`, the Family Room's `Mask` and the Clothes Closet's mirror, named `EntireArea`, are such props.
- A window in state 0 draws `Window_State0` at the bounds of `Window_State1`, as the [Kitchen's windows](kitchen.md#sink-and-windows) do.
- A closet without a door draws its `EntireArea` frame only when the fifteenth argument of the shared closet constructor is true. The constructor stores it at byte `0x4791`, which `SpriteCloset::Draw` tests for a closet without a door or with an open one (VA `0x65fd72`, `0x6626f0–0x662738`). The clothes closet and the bottom clothes closet pass true (VA `0x67df66`, `0x67dbe6`). The Attic storage closet, the Playroom toy closet and the socks, diaper and misc closets pass false (VA `0x67d866`, `0x6800a6`, `0x67ef46`, `0x67e2e6`, `0x67ebc9`). So does the record closet constructor (VA `0x6752c0`), and the record cabinet's `SpriteRecordCloset::Draw` (VA `0x676116`) draws only records.
- The medicine cabinet's constructor passes true and its doors (VA `0x67e836–0x67e83f`). While they are shut it draws `CabClosed` at its `EntireArea` corner, as the Kitchen's cabinets do, and the doors' own `Draw` returns at once (Clothes Closet RVA `0x1e40`).
- A closet's buttons are tri-state buttons. They start in state 0 and draw only in states 1 and 2 (VA `0x676f67`, `0x677c9d–0x677cc6`), so a first visit shows none.
- `DiaperGenie::Init` shows `Closed` unless the genie's saved state is 1, and its `Draw` draws the current frame in either state (Clothes Closet RVA `0x19d5–0x1a08`, `0x17f0`).
- The fireplace switch is a two-state prop, which draws nothing in state 0 (VA `0x659b41`).

| Room | Drawn props (draw rectangle) | Props that draw nothing at rest |
| --- | --- | --- |
| Attic | `Window_State0` (374, 0)–(658, 239) | storage closet |
| Back Yard | `Dino` (123, 184)–(342, 461) | |
| Clothes Closet | clothes closet `EntireArea` (259, 0)–(577, 127), bottom clothes closet `EntireArea` (261, 131)–(577, 286), medicine cabinet `CabClosed` (37, 249)–(265, 327), genie `Closed` (6, 314)–(48, 338), mirror `EntireArea` (936, 66)–(1006, 371) | socks, diaper and misc closets, medicine cabinet doors, closet buttons |
| Family Room | `Mask` (378, 0)–(401, 183), `Window_State0` (0, 0)–(125, 240), fire `FireNormal` (542, 125)–(732, 240) | fireplace switch, record cabinet |
| Playroom | `Static_Wind` (0, 0)–(300, 240), `Window_State0` (874, 0)–(1024, 250) | toy closet, closet buttons |

**The fire.** The Family Room initializes the fireplace in its `FireNormal` group (RVA `0x2a1d–0x2a3d`), a fireplace with logs and no flames. `Sprite_Family_Room_Fireplace::RunUpdate` pushes the burning groups `FireA` and `FireB` only while the fire is lit (RVA `0x140e–0x1416`). The constructor clears that flag and the switch's callback sets it when the switch turns on (RVA `0x11ed`, `0x17a7`). The module's `turn_fire_place_on` (RVA `0x1250`) has no caller in the module.

**The mirror.** `Mirror::Init` gives the mirror the Reflective adjective, index 38, at 100 and draws its `EntireArea` frame whole, index 253 included, into a mask port (Clothes Closet RVA `0x128e–0x1297`, `0x138c–0x13bb`). The frame's index 253 pixels are the glass, and the backdrop holds index 253 under the same pixels. `Mirror::Draw` draws the frame, keeps the strip 215 pixels to its left, (721, 66)–(791, 371), as its reflected rectangle and copies its own port into the glass, left to right flipped (RVA `0x1410–0x14f7`, `XDrawPort::XCopyBitsMask` VA `0x47a185–0x47a1cf`). After drawing the sprites, `Oberon::Run` copies the screen's strip into the port of every sprite whose Reflective adjective is 100 (VA `0x5f3347–0x5f33e5`, `AlpoSprite::GetReflectInfo` VA `0x411480`). The prepared Clothes Closet fills the glass with the strip as drawn before the mirror. In both layouts nothing drawn after the mirror reaches the strip or the mirror, so this is the copy the original keeps once the room is drawn. The first frame after entering shows the port's initial content instead, and that frame is not reproduced.

### Toys

As in the [prepared Kitchen](kitchen.md#the-prepared-kitchen), `Host::InitFillToyz` centres each toy on its point while it is in Limbo, and leaving Limbo an unheld toy shows its resting group. A toy whose module is missing is not created. The 2D toys show `RestingA` of the filmstrip that their module's string 1002 names, with three exceptions.

- **Cuckoo Clock.** `Sprite_Cloc`'s constructor clears the physical flag (VA `0x6977eb`). For a clock that is not physical, `InitToyExtraCode` pushes `HangingA` and gives the depth offset −40,000, and `RemInHostExtraCode` makes `HangingA` the resting group (VA `0x697ad8–0x697b46`, `0x69833d–0x6983a8`). The clock hangs at (899, 13)–(962, 84) and sorts after the props and before the toys.
- **Record Player.** The Family Room places it on every entry while its field is empty. The module builds `Babyz.exe`'s `Sprite_Record_Player_X1` (Record Player RVA `0x155b`), whose `RemInHostExtraCode` rests the player and, while it does not play, its needle in `RestingA` (VA `0x63a478`, `0x63a4bd–0x63a4fa`). The needle is a sprite held by the player (Record Player RVA `0x13ab–0x13cb`, `0x23dc–0x23ee`). The player's `Draw` draws itself, then puts the needle's top-right corner 54 pixels right of and 35 above the player's draw point, the truncated middle of its rectangle, and draws the needle there (VA `0x63a637–0x63a697`, `XSprite::GetDrawPoint` VA `0x42c6e0`).
- **BathTub.** The Clothes Closet places it on every entry while its field is empty. `Sprite_BathTub_X1::InitToyResources` loads the filmstrips of string 1002 with `_Back` and `_Front` added, with the front in `SloshSmall` (BathTub RVA `0x1a81`, `0x1b66`, `0x1bec–0x1c19`). `RemInHostExtraCode` makes `Back` the resting group (RVA `0x27fe–0x282e`), and `InitToyExtraCode` stops the slosh counter and clears the slosh state (RVA `0x18ee–0x18fe`). `Draw` draws the tub, the toys it holds, then the first `SloshSmall` frame with its top-left 15 pixels below the tub's (RVA `0x2f44`, `0x2f8c–0x2fb0`, `0x2fb0–0x308c`, `0x30fa–0x3144`).

The Rattle rests at roll −64 as in the Nursery, and the Playroom's page lets the hand carry it ([the Rattle](toys.md#the-rattle)). The Brown Rag Doll, Teddy Bear and Big Teddy Bear are dolls like the Nursery's two: their `InitToyExtraCode` pushes `dolly2`, `BrownTeddy` or `BigWhiteTeddy` and calls `InitDollLnzAndScp` through slot `+0x440` (toy module RVA `0x1129`, `0x113a` or `0x1130`). The shared renderer draws them from `LNZ/DOLLY2`, `LNZ/BROWNTEDDY` and `LNZ/BIGWHITETEDDY` in the resting pose of [Resting Panda Bear and Pink Rag Doll](nursery.md#resting-panda-bear-and-pink-rag-doll).

**Draw order.** The props have the depth offset −50,000, the toys 0 and the hanging clock −40,000, and `Host::FixZOrder` sorts by rectangle bottom plus offset, keeping creation order for equal keys, as in the Kitchen. The Floor Piano's own update gives it −40,000 while nothing holds it ([the Floor Piano](toys.md#the-floor-piano)). It overlaps no prop or toy at its first-fill place, so the room preview, which sorts it at 0, draws the same picture. The prepared rooms create the props in `InitTempAlpo`'s order, then `RealFillOnce`'s toys, then the toys `InitTempAlpo` places. Which of the two routines runs first on a first visit is not established. It decides only ties between toys, and no two toys of these rooms tie.

**Saved rooms.** The reference installation's saved rooms hold the larger first fill. The prepared Attic, Clothes Closet and Playroom draw every 2D toy at exactly its saved rectangle. The saved Back Yard and Family Room hold single points, and each drawn rectangle is centred on its point. The Rattle lies exactly at its saved rectangle, and the dolls lie within one pixel of their saved centres. As for the Nursery's dolls, the saved dolls are taller than the computed resting frame: the Brown Rag Doll by 1 pixel, the Teddy Bear by 5 and the Big Teddy Bear by 8. Why is not established.

**The baby and the layouts.** Each room binds Host slot `+0x78` to `DownloadArea::GetHorizonAt`, so the baby enters, as on the Kitchen page, over the room's own surface map: across the entry columns, x 487 to 537, the floor lies at 408 to 424 in the Attic, 304 in the Back Yard, 360 in the Clothes Closet, 368 in the Family Room and 336 or 344 in the Playroom. The page keeps the baby in its room ([Babyz browser storage](storage.md)), and its props and toys form one image, so only the baby moves, and in the Playroom the Rubber Star Ball, the Rattle, the Firetruck, the Floor Piano and the Drum, which the page draws apart from that image. By default the rooms take the larger layout of the backdrop's 1024 × 768 shell, and `--smaller-layout` takes the other first fill and entry points. These rooms' `AdjustClipping` overrides clear the shell offsets (see [Host table](#host-table)), so a smaller shell does not scroll them. The prepared page shows the whole room in both layouts.

The [authored room test](../../tests/babyz/test_room_scenes.py) builds the rooms' props, toys with decoy frames, a mirror glass and three dolls on the authored doll model. It checks the first fill against the decoded inventory, where each prop draws and in which order, the mirror's flipped strip on the composite and on the page's transparent layer, the hanging clock, the needle, the tub's front, the dolls' models and the page's baby placement, storage room and hosted resources. Run it with `python -m unittest tests.babyz.test_room_scenes`. With `BABYZ_GAME_DIR` set, the [installation comparison](../../tests/babyz/test_installed_room_scenes.py) pins the instructions, literals and vtable slots cited in this section and the fingerprints of the rooms and their toys. It checks each drawn prop's constructor, name and filmstrip, each toy's string 1002 and doll model, the drawn rectangles of both layouts, the reference saved rooms and the mirror's clear strip, and builds every room's PNG and hosted page from the installation. Run it with `python -m unittest tests.babyz.test_installed_room_scenes`. Neither check opens a browser.

### What the prepared rooms leave out

- **Every room.** The closets' contents, apart from the Family Room's records on a page prepared with the songs ([the prepared Family Room](songs.md#the-prepared-family-room)): each category module's `AwayA` frame in its slot and the `NewLabel` marks, which `SpriteCloset::Draw` draws after `EntireArea`. Their order, `SpriteCloset::toy_can_be_instantiated` and the slot geometry are not established (see [Closets](#closets)). The room sounds other than the baby's. Carrying the toys, apart from the Playroom's Rubber Star Ball, Rattle, Firetruck, Floor Piano and Drum ([Toys](toys.md#the-hand-and-a-toy)).
- **Attic.** The storage closet's eleven items.
- **Back Yard, Clothes Closet and Family Room.** Their tall ledges. A baby let go over one takes the ordinary drop ([pickup and landing](poses-and-saves.md#pickup-and-landing)).
- **Back Yard.** The bunny, which `RunUpdate` can create after the room is entered (see [Back Yard bunny](#props-built-on-entry)), and the outdoor recordings.
- **Clothes Closet.** The clothes, diapers, socks and medicine cabinet items of its closets. The reflection of the baby, which the page draws above the room, and of anything that moves.
- **Family Room.** The clock's face, which `Sprite_Cloc::DrawFace` draws from the time of day after the frame (VA `0x6983ae`), and the `TimeA` frame that the clock module's `Draw` adds from a counter at field `0x453c` (Cuckoo Clock RVA `0x1690–0x16c2`). Without `--songs`, the records of the record cabinet, which depend on the installed songs ([the prepared Family Room](songs.md#the-prepared-family-room)). The lit fire. The sofa filmstrip, whose user is not established.
- **Playroom.** The toy closet's nineteen toys.

## Travel

None of the room modules constructs a door, navigation or travel sprite, and none constructs the `Sprite_Door` or `DoorMatch` classes that `Babyz.exe` defines. The player moves between the rooms with the executable's button bar and the house picture it opens, and every room takes the routines that leave and enter it from the `DownloadArea` Host table, the Kitchen and the Nursery with steps of their own. [Travel between the Babyz rooms](travel.md) describes them, the baby's arrival and the house page that puts the prepared rooms together.

## Not established

- The baby-facing meaning of each adjacency region row, of the ledge list, of the first two ledge flags and of the `WindowFrameAndSill` records.
- What goals 31 and 33 do after a drop onto their ledges, and what a tall ledge's turn changes outside the crib.
- Whether the slot rectangles of the closets other than the food closet and the record cabinet are relative to the closet frame, how the shared closet uses each slot's top edge, and the visible effect of the misc closet's top array.
- Which closet saved the shared `Toy Closet's NameInfo` names and whether all closets share that key.
- The user of the Family Room's sofa filmstrip, and what `GoalDistantDogBarking` and Back Yard's `PatchDownloadedScripts` change.
- The schedule of Back Yard's ambient recordings beyond the bunny gate, and where the Clothes Closet's and Playroom's missing bird recordings come from.
- Which of the two installed executables is the stock one.
- The region rows and closet slot arrays were read with a research decoder. The installation comparison pins the module fingerprints but does not decode these values.
- For the prepared rooms: what they leave out, listed under [What the prepared rooms leave out](#what-the-prepared-rooms-leave-out), and why the saved dolls are taller than their computed resting frames.
