# The dolls' models

[Documentation](../README.md) | [Babyz](README.md)

The Panda Bear, the Pink Rag Doll, the Big Teddy Bear and three more dolls are 3D toys that `Babyz.exe` draws from balls, lines and paint, as it draws the baby. This page traces where the original keeps their models, in which formats, and which routines load and draw them, then compares them with the baby's model and with Petz 5's. It ends with how the port draws a resting doll live in the browser, with the ball rasterizers it shares with Petz 5.

## The six dolls

Six modules of `Resource\Toyz` import `Sprite_Doll::InitDollLnzAndScp` (VA `0x69c732`), and their dolls play as [the dolls](toys.md#the-dolls) traces. Each module's `InitToyExtraCode` (module VA `0x10001120`) pushes `0x45cc` and the name of the doll's appearance, kept at module VA `0x10007304` (`0x10001124–0x10001129`). It then calls slot `+0x440` of the module's main table, which jumps to `InitDollLnzAndScp` through the module's import table. `0x45cc` is the size of the doll object, which the module allocates with `PetzNew(0x45cc)`, as Petz 5's toys pass their own size ([the Auto-Rolling Ball](../petz/world/sprites.md#traced-example-auto-rolling-ball)). Before the call, five modules store the doll's word concept at field `0x3e08` (`0x10001130`), which `AlpoSprite::GetWordConceptIndex` (VA `0x40f570`) answers when the baby compares a sprite with a heard word ([what a heard word does](voice-recognition.md#what-a-heard-word-does)).

| Module | Appearance | Word concept |
| --- | --- | --- |
| `Panda Bear.toy` | `Panda` | 91, `pandaBear` |
| `Pink Rag Doll.toy` | `dolly` | 93, `dollName1` |
| `Brown Rag Doll.toy` | `dolly2` | 94, `dollName2` |
| `Clown Doll.toy` | `clown` | 92, `clownDoll` |
| `Teddy Bear.toy` | `BrownTeddy` | 89, `teddyBear` |
| `Big Teddy Bear.toy` | `BigWhiteTeddy` | none |

The Big Teddy Bear's main table is at module VA `0x1000264c` and its call at `0x10001130`. The other modules' tables are at `0x10002644` and their calls at `0x1000113a`. The Clown Doll allocates its doll at `0x10001397`, the others at `0x10001357`. The modules hold filmstrips, sounds, texts, strings and their LoadInfo catalogue, and no part of a model.

## Loading a doll

`InitDollLnzAndScp` sets adjective 5 to 100 (`AlpoSprite::SetAdjValue`, slot `+0x23c`) and builds three paths with `sprintf` (VA `0x69c7b0–0x69c8e7`):

- `\PtzFiles\doll\<appearance>.lnz`, the appearance, the one part named after the doll.
- `\PtzFiles\doll\`, the folder of the skeleton.
- `\PtzFiles\doll\doll.scp`, the script.

It allocates a `Linez` of `0x31450` bytes, keeps it at field `0x4560` and loads the appearance into it (`Linez::LoadLinezFile`, VA `0x4bbee5`). It passes the folder, the `Linez`, the name `doll`, the object size and mode 2 to `ScriptSprite::InitScriptSprite` (VA `0x4d0a59`), then loads the script (`ScriptSprite::LoadScripts`, VA `0x4d2d56`). It limits the three rotation fudgers to −128 through 128 (`Fudger::SetLowerLim` and `SetUpperLim`, VA `0x69c8ec–0x69c9a4`) and copies two scales of the appearance, `Linez` offsets `0x22fd4` and `0x22fd8`, to offsets `0x14` and `0x3c` of the ball state at field `0x387c` (VA `0x69c9a9–0x69ca21`). After the resting rotation ([orientation](nursery.md#resting-panda-bear-and-pink-rag-doll)) it copies the ball state to the previous one at field `0x371c` and pops the first frame (`BallState::operator=` and `ScriptSprite::PopScript`, VA `0x69ca82–0x69caa5`).

`InitScriptSprite` allocates the sprite's ball model, an `XBallz` of `0xd990` bytes, stores it at field `0x3718` and loads it with `XBallz::InitBallz` (VA `0x4d0a77–0x4d0a9e`, `0x4d0abc–0x4d0ac4`, `0x4d0b5b–0x4d0b61`, `0x4d0be2–0x4d0bfd`). It keeps the mode at field `0x33f4`, and mode 2 sets fields `0x33e4` to 1000, `0x33e8` to 1, `0x33ec` to 0 and byte `0x33f0` to 1 (VA `0x4d0c02–0x4d0c5c`). The overload with four arguments, which it calls last, keeps the object size at field `0x3a44` (VA `0x4d0cc2–0x4d0cd5`, `0x4d0d15–0x4d0d1b`).

`XBallz::InitBallz` (VA `0x48402c`) keeps the appearance, the folder and the name (`XBallzData::InitBallzData`, VA `0x482c21`). It reads the skeleton's header and runs `FirstTimeBallMods` (`XBallzDataBase::DoInitBallz`, VA `0x483224`, through `LoadBallzHeader`, VA `0x482e1a`), then sets up the frame cache, the added balls and the textures (`SetupBallzCache`, `InitAddedBallz` and `LoadTextures`).

`XBallzData::_LoadData` (VA `0x4812a3`) joins the folder, the name and a suffix with `%s%s%s` and loads the path with `XMemory::XLoadFromFile` (VA `0x47de64`) in mode `rb`. The header's suffix is `.bhd` (`XBallzData::_LoadBallzHeader`, VA `0x4813c6–0x4813e7`), and a group's is its number and `.bdt` (`XBallzData::GetRawFramePtr`, VA `0x481f0e–0x481f51`). Every doll therefore reads `\PtzFiles\doll\doll.bhd` and `\PtzFiles\doll\doll0.bdt` to `doll20.bdt`. `XLoadFromFile` looks for a path as a file and as a resource of the loaded modules whose type is the path's extension and whose name is the file's name without it (`XMemory::XFindNamedResource`, VA `0x47e465`, `0x47e47b–0x47e496`, through `FindResourceA`). The installation holds no `PtzFiles` folder, and `BabyzRez.dll` holds every part as such a resource: `LNZ/PANDA`, `LNZ/DOLLY`, `LNZ/DOLLY2`, `LNZ/CLOWN`, `LNZ/BROWNTEDDY` and `LNZ/BIGWHITETEDDY`, `BHD/DOLL`, `BDT/DOLL0` to `BDT/DOLL20` and `SCP/DOLL`.

`XBallzData::ModifyRawBallzData` (VA `0x47fe60`) changes each loaded frame by the appearance's species. Species 0 moves and projects balls ([moves and projections](nursery.md#resting-panda-bear-and-pink-rag-doll)), and species 1, 2 and 3 run `CatzModifyRawBallzData`, `DogzModifyRawBallzData` and `BabyModifyRawBallzData` (VA `0x47fe91–0x47fea7`, jump table at `0x47ff2c`, `0x47fefe–0x47ff21`). No doll declares `[Species]`, so the dolls keep species 0.

`ToySprite3D::InitToyLnzAndScp` (VA `0x67a820`), which loads the other 3D toys such as the Milk Bottle and the Rattle, takes the same steps. It names the folder by its third argument or else by the toy's name (VA `0x67a8b6–0x67a8ca`) and passes the toy's own name to `InitScriptSprite` (VA `0x67a9eb–0x67aa0f`). The dolls' routine differs in the names alone: the six dolls share the folder, the skeleton and the script, all named `doll`.

## The formats

### The skeleton

`BHD/DOLL` is the header of the skeleton that the six dolls share. `_LoadBallzHeader` (VA `0x4812ee`) requires version 14 (VA `0x4814c6–0x4814d0`), fewer than 500 groups (`0x48154e–0x48155e`), a header of `0xd70` bytes (`0x4815d5–0x4815e8`) and a frame header of 14 bytes (`0x481660–0x481672`). It keeps the values at offsets 6, `0xc`, 8, `0x1b6` and `0x10` at fields `0x150`, `0x154`, `0x158`, `0x15c` and `0x160` (`0x4816e8–0x481741`), clears the groups' slots from `0x5a0` (`0x481770`), reads the groups' ends from `0x1b8` (`0x4819bb`) and fills a table with 9998 for every frame (`0x481c14`).

| Offset | Holds | `BHD/DOLL` | `BHD/BABY` |
| --- | --- | --- | --- |
| 0 | Header size, where the frame table starts | `0xd70` | `0xd70` |
| 2 | Frame header size | 14 | 14 |
| 4 | Version | 14 | 14 |
| 6 | Balls | 18 | 120 |
| 8 | A dword kept at field `0x158` | 0 | 0 |
| `0xc` | Frames | 575 | 7,444 |
| `0x10` | A dword kept at field `0x160` | 0 | 0 |
| `0x26` | 200 base ball sizes, 0 after the last ball | 18 sizes | 120 sizes |
| `0x1b6` | Groups | 21 | 422 |
| `0x1b8` | 500 cumulative group ends, 0 after the last group | 21 ends | 422 ends |
| `0x5a0` | 500 slots for the loaded groups | 0 | 0 |
| `0xd70` | Each frame's offset in its group's file | 575 offsets | 7,444 offsets |

The doll's groups end at frames 1, 22, 38, 58, 89, 110, 141, 172, 203, 234, 265, 296, 327, 358, 389, 420, 451, 482, 513, 544 and 575. [First-entry toy placement](nursery.md#first-entry-toy-placement) describes how `GetRawFramePtr` finds a frame through the table at `0xd70`.

### The frames

`BDT/DOLL<n>` holds the frames of group n. `GetRawFramePtr` (VA `0x481cf2`) requires version 14 and, at offset 6, the 41 bytes of `PFM_[V1.0] (c) 1999 PF.Magic Inc. Babyz.` with its closing zero (VA `0x4821e0–0x4821ed`, `0x48226d–0x482287`). Each file stores its length at offset 0 and holds exactly its group's frames, from byte 47, one every 196 bytes: a frame header of 14 bytes, 10 bytes for each of the 18 balls and a count of 0 size changes ([the frame records](nursery.md#first-entry-toy-placement)).

### The script

`SCP/DOLL` is a `PFM_[V2.001]` script of 7 states with start state 1, 25 actions and 28 scripts. It holds frame numbers between `startPos`, `sequence2` and `endPos`, and no other command ([the poses](toys.md#the-dolls)). In `Babyz.exe`'s table of 103 commands these are opcodes `0x40000000`, `0x40000036` and `0x40000066`.

### The appearances

Each appearance is an LNZ text of `BabyzRez.dll` that declares 18 balls in `[Num Ballz]`. Its sections and their rows:

| Section | `PANDA` | `DOLLY`, `DOLLY2` | `CLOWN` | `BROWNTEDDY` | `BIGWHITETEDDY` |
| --- | --- | --- | --- | --- | --- |
| `[Num Ballz]` | 1 | 1 | 1 | 1 | 1 |
| `[Default Scales]` | 2 | 2 | 2 | 2 | 2 |
| `[Texture List]` | 2 | 5 | 4 | 2 | 2 |
| `[Ballz Info]` | 18 | 18 | 18 | 18 | 18 |
| `[Add Ball]` | 1 | 23 | 17 | 1 | none |
| `[Project Ball]` | none | 7 | 5 | none | none |
| `[Move]` | 3 | 5 | 5 | 3 | 4 |
| `[Omissions]` | 2 | 3 | 3 | 2 | 1 |
| `[Linez]` | 10 | 14 | 16 | 10 | 9 |
| `[Paint Ballz]` | 12 | 2 | 3 | 9 | 9 |

Their textures are nine 8-bit bitmaps of `BabyzRez.dll`, named under `\art\Autobuild\`: `COTTONWHITE`, `POLKACLOWN`, `PLAIDRED`, `TERRYPINK`, `BLACKNOISE`, `COTTONRED`, `PLAIDBLUE`, `TERRYBROWN` and `TEDDY1`. No doll declares `[Species]`, `[Key Balls]`, `[Polygons]` or `[Eyelash Info]`. The library also holds `PIGGY`, `SANTA` and `WITCH`, three more appearances of 18 balls that no file of the installation names. The port restores all three to the Playroom toy closet through [`restored_toys.py`](../../tools/babyz/restored_toys.py), sharing the `DOLL` skeleton, `SCP/DOLL` script and Teddy Bear sound bank, normalizing `PIGGY`'s hidden grip ball 18 from its trailing `[Add Ball]` section and rendering `WITCH`'s outlined eye paint balls in both [`ball_raster.py`](../../tools/babyz/ball_raster.py) and [`ball-model-drawing.mjs`](../../web/babyz/ball-model-drawing.mjs).

## Drawing a doll

`ToySprite3D::Draw` (VA `0x67d47b`) draws a doll through `ScriptSprite::Draw` (VA `0x4dc00b`, called at `0x67d495`). That routine hands the drawing port, the rectangle and the ball state at field `0x387c` to `XBallz::DisplayBallzFrame` (VA `0x48c419`) of the ball model at field `0x3718` (`0x4dc014–0x4dc035`). [Drawing balls, lines and paint](nursery.md#drawing-balls-lines-and-paint) traces its rules. It also calls `XBallz::DrawAllPolygons` (VA `0x48bdeb`, at `0x48db58`), which draws the faces of `[Polygons]`, and `XBallz::DrawEyelashes` (VA `0x48fa56`, at `0x48dd4d`, `0x48ddfa`, `0x48de6e` and `0x48dedc`). `BallState::operator=` (VA `0x480962`) copies a ball state as `0x160` bytes (`0x480977–0x480984`).

The colours are the game palette's. `XAbstractDraw::CreatePetzPalette` (VA `0x47ee80`) loads `\Art\palette.bmp`, which `Babyz.exe` holds as its own `BMP/PALETTE`, and copies the 1,024 bytes after the bitmap's 54-byte header into the colour table of `XAbstractDraw::theirIdealBitmap` (VA `0x7be918`, at its offset `0x28`). When that load fails it loads `\Art\pal.out` (VA `0x47ef30–0x47ef99`). The palette's 256 colours are those of the seven room backdrops. `XTexture::CreateRemap` (VA `0x4fc0d7`) takes the shades of a recoloured texture from the table at `0x789364`, the first of two tables of 100 bytes ([textures](nursery.md#textures)).

## The baby's model

The baby is drawn by the same classes from the same kinds of parts in `BabyzRez.dll`: the skeleton `BHD/BABY` of 120 balls and 7,444 frames in 422 groups, `BDT/BABY0` to `BDT/BABY421`, the script `SCP/BABY` and the baby's appearances ([baby poses and saves](poses-and-saves.md)). It uses what the dolls do not. 19 of the library's 44 appearances declare `[Polygons]` and 8 declare `[Eyelash Info]`. `BABYMASTER` declares species 3, whose frames `BabyModifyRawBallzData` changes, and `BUNNY` is the only other appearance with `[Species]`, at 0. `SCP/BABY`, of 72 states, 698 actions and 947 scripts, uses four commands that Petz 5's table lacks: `lookAtUserEarCock0`, `lookForward0`, `playVocalAction2` and `playLayeredVocalAction3`.

## Compared with Petz 5

Petz 5 draws its 3D toys and its pets with the same classes, and loads a 3D toy in the same steps. Its `ToySprite3D::InitToyLnzAndScp` (`0x4ec320`, ported in [`native-edible-toy-initialization.js`](../../web/petz/native-edible-toy-initialization.js)) sets adjective 5 to 100, builds the same three paths, loads a `Linez`, calls `InitScriptSprite` with mode 2, limits the rotation fudgers to −128 through 128, copies its `[Default Scales]` pair to offsets `0x14` and `0x3c` of the ball state and copies the ball state before the first pop. The formats and the objects differ:

| | Babyz | Petz 5 |
| --- | --- | --- |
| Skeleton header | Version 14, `0xd70` bytes, 200 ball sizes, groups at `0x1b6` | Version 15, `0xc66` bytes, 67 ball sizes, groups at `0xac` |
| Frame files | Version 14, `PFM_[V1.0] (c) 1999 PF.Magic Inc. Babyz.`, frames from byte 47 | Version 15, `PFM_[V4.015] (c) 1999 The Learning Company Properties, Inc. (Hi Mom, indeed!)`, frames from byte 84 |
| Frame record | A 14-byte header, 10 bytes for each ball, then the size changes | The same |
| Script commands | 103: `sequence2` is `0x40000036` and `endPos` `0x40000066` | 100: `sequence2` is `0x40000033`, `endPos` `0x40000063`, and `0x40000036` is `setBlendOffset3` |
| Appearance sections | Every section the dolls use, and `[Polygons]` and `[Eyelash Info]` | Every section the dolls use |
| Textured ball colours | 10 through 229 ([textures](nursery.md#textures)) | 10 through 149 ([texture colour rules](../petz/engine/rendering.md#recovered-texture-color-rules)) |
| Palette | `Babyz.exe`'s `BMP/PALETTE` | `Petz 5.exe`'s `BMP/PALETTE`, with 39 of the same 256 colours |
| Texture shade tables | 200 bytes at `0x789364` | The same bytes ([program tables](../formats/asset-layout.md#program-tables)) |
| Textures | Nine bitmaps of `BabyzRez.dll` | `Petz 5 Rez.dll` holds `COTTONWHITE` and `TERRYPINK` with the same bytes |
| `Linez` and `XBallz` | `0x31450` and `0xd990` bytes | `0x1e274` and `0xb220` bytes |
| Ball model and ball state | Fields `0x3718` and `0x387c`, a state copied as `0x160` bytes | Fields `0x3080` and `0x31b8`, a state copied as `0x134` bytes |
| Ball size array | 645 entries (`XBallzData::InitBallSize`, VA `0x4824e1`) | 512 entries |
| Drawing | `DisplayBallzFrame` also draws faces and eyelashes | No such routines |

`Babyz.exe` is compiled without optimisation and keeps `this` and the arguments in stack slots, so its routines are longer than Petz 5's for the same work, and their lengths do not compare.

## In the browser

The Nursery's preview draws the resting dolls into a picture prepared with the page, with the game's pixel rules in the Python ball rasterizer ([resting Panda Bear and Pink Rag Doll](nursery.md#resting-panda-bear-and-pink-rag-doll)). The Playroom also carries [the dolls](toys.md#the-dolls) in the hand. The port also draws a resting doll live in the browser, with the ball rasterizers that Petz 5 draws with, which `web/shared` holds for both games, and the playable Nursery shows its dolls so ([on the Nursery page](#on-the-nursery-page)).

### Which renderer a page can load

The port draws Petz 5's ball models along two paths. The game itself draws through Petz 5's `DisplayBallzFrame`, ported in [`native-ballz-drawing.js`](../../web/petz/native-ballz-drawing.js) over the emulated game's memory. It cannot draw a doll as it is:

- **Formats.** Its skeleton reader ([`native-ballz-header.js`](../../web/petz/native-ballz-header.js)) requires version 15 and a header of `0xc66` bytes, and its frame readers ([`raw-frame-directory.js`](../../web/petz/raw-frame-directory.js) and [`native-raw-frame-cache.js`](../../web/petz/native-raw-frame-cache.js)) require version 15 and Petz 5's text. The server's readers `animation_directory` and `animation_frames` ([`assets.py`](../../server/petz/assets.py)) require version 15, and its conversion of version 14 ([`ballz_version_conversion.py`](../../server/petz/ballz_version_conversion.py)) takes Petz 3's header of `0xc66` bytes and text `PFM_[V3.014] (c) 1997 PF.Magic Inc. (Hi Mom!)`. Each of them refuses the dolls' files.
- **Script.** The script reader ([`scp.py`](../../server/petz/scp.py)) with Petz 5's commands stops at the first `endPos`, `0x40000066`, an opcode that Petz 5's table lacks.
- **Objects.** The renderer reads Petz 5's `XBallz`, `Linez` and ball state at Petz 5's offsets, and the port's 3D toy keeps them at Petz 5's fields `0x3080`, `0x3c9c` and `0x31b8` ([`native-edible-toy-initialization.js`](../../web/petz/native-edible-toy-initialization.js)).
- **Colours.** It draws with Petz 5's palette ([native application palette](../petz/engine/rendering.md#native-application-palette)) and textures ball colours 10 through 149 only. `DOLLY`, `DOLLY2` and `CLOWN` texture balls of colour 227.
- **Modules.** `native-ballz-drawing.js` imports the world's frame drawing ([`native-world-frame-actor-drawing.js`](../../web/petz/native-world-frame-actor-drawing.js)), which imports the Family Room's lair and the Kitchen's prop phases, and through those the pets' update and the frame update. Its imports reach more than 1,200 modules, nearly all of `web/petz`, and most of them import one another in cycles. A prepared Babyz page carries its modules inside the page, and its hosted form names each module by its content and refuses modules that import one another in a cycle ([how a prepared page loads the modules](storage.md#how-a-prepared-page-loads-the-modules)).

What already matches: the frame record, the appearance sections that the dolls use, species 0's moves and projections, the loading steps, the texture shade tables and the way the palette is loaded. The Babyz tools already read the version-14 skeleton and frames ([`base_pose.py`](../../tools/babyz/base_pose.py)).

Drawing a doll along that path would need:

- Converted forms of the doll's parts, made at import as for every original format: the skeleton and frames in a form the renderer reads, the script's opcodes, the textures and Babyz's palette. Petz 5's header holds 67 ball sizes, enough for a doll's 18 but not for the baby's 120, and a frame in Petz 5's form starts 37 bytes later in its file.
- Babyz's palette and texture colour range on a Babyz page in place of Petz 5's.
- A doll object in the layout the renderer reads, built by the port's 3D toy initializer from the converted parts, with the shared name `doll` for the skeleton and the script.
- The renderer and the modules it draws with in `web/shared`, without the world's frame drawing, so that a page can load the renderer alone.
- A Babyz page that loads those modules as served files rather than inside the page.
- Petz 5's drawing rules compared with Babyz's for the routines that a doll reaches.

The pet previews, the pet editor and the pet picture renderer draw a pet along the other path, without the emulated world, through [`individual-model.js`](../../web/petz/individual-model.js) and [`texture-body.js`](../../web/petz/texture-body.js). These pose a pet with modules that rebuild Petz 5's pose routines for a pet's own data, such as the `native-live-` modules, and those serve no doll either. The rasterizers they draw with import nothing of Petz 5's world. They follow the original's pixel rules for a ball with its outline, fuzz and texture ([native ball fills, fur and coat sampling](../petz/engine/rendering.md#native-ball-fills-fur-and-coat-sampling)), for a tapered line between two balls and a paint ball clipped to its ball, and for a texture's turn by a ball's frame angles, a paint ball's place and the order of the balls and the lines. The Python ball rasterizer follows the same rules for Babyz ([drawing balls, lines and paint](nursery.md#drawing-balls-lines-and-paint)). Read side by side, the two agree for the balls, lines and paint of the stock dolls, and [not established](#not-established) lists where they part.

The port draws the dolls along this second path, the smallest that keeps the game's pixel rules. Its rasterizers moved from `web/petz` to `web/shared`, and Petz 5 imports them from there unchanged:

| Module | What it does |
| --- | --- |
| [`ball-surface.js`](../../web/shared/ball-surface.js) | A ball's circle rows, fuzz tables, outline modes and texture |
| [`line-surface.js`](../../web/shared/line-surface.js) | A tapered line with its outline modes, fuzz and inherited texture, a quadrilateral filled as a line is, which Babyz draws its faces with, and the fuzz tables of a drawing port |
| [`paintball-geometry.js`](../../web/shared/paintball-geometry.js) | A paint ball's place and size on its ball |
| [`texture-orientation.js`](../../web/shared/texture-orientation.js) | A point turned by the sprite's rotation, and a ball's texture angles |
| [`texture-placement.js`](../../web/shared/texture-placement.js) | A texture's window inside its tile |
| [`renderer.js`](../../web/shared/renderer.js) | The depth order of the balls and the place of each line among them, and the research inspectors' renderer |

Two helpers that these modules imported from Petz 5's game modules moved with them: the C runtime's `rand()`, which fills the fuzz tables, in [`native-random.js`](../../web/shared/native-random.js), and an angle normalisation and a signed rounding in [`native-arithmetic.js`](../../web/shared/native-arithmetic.js). The Petz 5 modules that held them export them again, so their other importers do not change. None of these modules imports anything of `web/petz`, and none imports another in a cycle, so a prepared page could carry them as it carries its storage modules ([how a prepared page loads the modules](storage.md#how-a-prepared-page-loads-the-modules)).

### The converted doll

Original formats are read only at preparation. [`doll_model.py`](../../tools/babyz/doll_model.py) converts a doll at its resting action into the form that the shared modules read, from the same report as the prepared pictures ([`milk_materials.py`](../../tools/babyz/milk_materials.py)):

- **The frame.** Each base and added ball's position in the resting frame after `ModifyRawBallzData`'s moves and projections and the added balls' attachment, with its frame angles, the signed bytes 6, 7 and 8 of its record. An added ball takes its parent's angles. An added ball of an inactive group has no position, as `GetCartesianCoordinates` parks it (VA `0x487a00–0x487a1f`).
- **The model's fields.** Each ball's diameter, colour, outline mode and colour, fuzz and texture, and whether it is shown. Each line's balls, colours, widths, outline mode and fuzz. Each paint ball's ball, size, direction, projection, colour, fuzz and texture. With them come the two scales, the resting roll, the after-tilt's base and facer ball as `actorTilt`, −1 for no facer ([the after-tilt](live-drawing.md#the-after-tilt)), and the values of `[Draw Small Balls]` and `[Draw Linez Before Ballz]`. The field `outline` says whether the model's whole shape takes an outline, which a doll's does ([the outline around the baby](live-drawing.md#the-outline-around-the-baby)).
- **The textures and the palette.** Each texture that a ball or a paint ball shows, once for each ball colour that shows it, with the palette index that each pixel value takes on that colour, or none where the texture is transparent. Babyz's recolouring ([textures](nursery.md#textures)) therefore happens at preparation. The palette is the room backdrop's 256 colours, as for the prepared pictures.

The converter leaves out a line of another outline mode than −1, 0 and 1, which draws nothing. It refuses what the shared modules do not draw: a texture tile other than 256 by 256 pixels, a ball outline mode below −2, and a paint ball with an outline or a size above 100 percent.

### The live drawing

[`ball-model-drawing.mjs`](../../web/babyz/ball-model-drawing.mjs) draws a converted doll with the shared modules, and the baby's frame in the same form ([the baby drawn live](live-drawing.md)). It answers the frame rectangle about the model origin and the pixels, transparent where nothing is drawn. It takes the steps of `GetCartesianCoordinates` and `DisplayBallzFrame` (VA `0x48c419`) that the prepared pictures take:

- Each position is scaled by the point scale, turned by the resting roll and then by the after-tilt, −13 for a resting doll, and kept as a signed short. Each ball gets half its diameter at the ball scale, at least 1 for a small ball when `[Draw Small Balls]` asks for it, clamped to 0–64 (VA `0x488dec–0x488e72`). The frame rectangle spans the shown balls and 5 more pixels on each side.
- The balls are ordered by decreasing depth, equal depths in ball order, by Petz 5's ordering at threshold 0, the threshold of a draw that resets the order ([stateful native ball ordering](../petz/engine/rendering-balls-lines-and-colour.md#stateful-native-ball-ordering-probes)). Babyz sorts a model's first drawing at that threshold ([the order's threshold](live-drawing.md#the-orders-threshold)). Each line comes before the first of its balls or after the last, by `[Draw Linez Before Ballz]`, in reverse `[Linez]` order.
- Each shown ball with a positive half-width is drawn, then its paint balls inside its circle, from its last `[Paint Ballz]` row to its first (VA `0x48b8a0–0x48b8f6`, `0x48d9eb–0x48da50`). A line of colour −1 or −2 takes the colour and texture of its first or second ball.
- A textured ball's texture angles come from its frame angles, the roll and the after-tilt (`SetBallTextureInfo`, VA `0x48b33a`), and a paint ball's texture moves with its textured parent's (VA `0x48bb79–0x48bbd4`).
- The fuzz tables come from `rand()` seeded with 1, as for the prepared pictures. The game seeds it from the system timer ([fuzz](nursery.md#drawing-balls-lines-and-paint)).
- A model whose `outline` is set then takes the outline of one pixel in colour 244 on the outermost pixels of its whole shape, as a doll's prepared picture does ([the outline around the baby](live-drawing.md#the-outline-around-the-baby)).

### The trade-off

The prepared page shares one set of DOLL action sequences, including the transitions to and from hands. The house shares this set across its rooms. Python applies each model's moves and projections to the base balls of every pose used. The page stores their packed coordinates and angles once per model and frame. It shares the palette and the action sequences across the models.

On first use, [the live drawing](../../web/babyz/live-models.mjs) unpacks the pose and places each added ball in file order. Several Clown Doll parts attach to earlier additions. Each inherits the parent's angles and adds the rotated offset to the parent's new position. The drawing applies the current turn and roll, centers the picture on its bounds and reports the new position of ball 6 as the player's grip. The cache holds the unturned records so the same pose can face a different way on every update.

The five dolls a baby can lift also have a hidden grip. Their first added ball, number 18, attaches to ball 2 at (−20, 0, 0). Each appearance lists it in `[Omissions]`. The [renderer](../../web/babyz/ball-model-drawing.mjs) returns its projected point from the same pass that draws the pose. The point contributes no pixels or hit area. [The doll controller and the hand](toys.md#the-dolls) use it to keep the doll attached while either pose changes. The Big Teddy Bear has no such point and its size of 100 already rules out pickup by a baby.

The live drawing does not draw:

- The eyelashes of `[Eyelash Info]` (`DrawEyelashes`, VA `0x48fa56`), which no doll declares and for which Petz 5 has no routine ([compared with Petz 5](#compared-with-petz-5)). They are drawn for a baby whose appearance has them ([the lashes](live-drawing.md#the-lashes)), and so are the faces of `[Polygons]`, which no doll declares either ([faces](live-drawing.md#faces)).
- Depth shading, which no stock model enables ([depth shading](nursery.md#depth-shading)).

### On the Nursery page

You can pick up the Pink Rag Doll and, in the larger room, the Panda Bear. A saved Nursery can contain any of the six dolls. [The room preparer](../../tools/babyz/nursery_browser.py) gives each copy a position, a unique id and a model name in `data-doll`. The [house](../../tools/babyz/house_browser.py) collects those names across the rooms. The page stores the models and the shared palette in one JSON block, `#movable-dolls`. The [controller](../../web/babyz/doll.mjs) asks the [live renderer](../../web/babyz/live-models.mjs) for each new frame, including its hit rectangle and the position of ball 6 for the [hand](toys.md#the-dolls). A Nursery script containing only resting action 4 keeps the earlier single-frame view, with its models in `#live-dolls`. The drawing becomes SVG in the form of the prepared shapes, a path of one-pixel runs for each colour ([the markup](live-drawing.md#on-the-pages)), so the camera copies a doll as before. Until the modules have run, the dolls are not shown. The converter refuses a doll that the live drawing cannot draw, and the page's preparation stops with it. All six stock dolls convert.

On the 1024 by 768 Nursery the two dolls' prepared shapes would take 43,331 bytes, the Panda Bear's 10,182 and the Pink Rag Doll's 33,149, and the two resting models take about 35 KB with the palette once. These sizes cover a single pose without the outline. The full script adds the packed poses used in motion. The modules come with the baby's live frames ([the size of the pages](live-drawing.md#the-size-of-the-pages)). The preview, where the player does not play, draws the dolls into its picture as before.

## Checks

- With `BABYZ_GAME_DIR` set, [`test_installed_media.py`](../../tests/babyz/test_installed_media.py) checks that exactly the six doll modules import `InitDollLnzAndScp`, and in each of them the pushed size and appearance, the stored concept, the call of slot `+0x440` through the module's import table, the allocation through `PetzNew` and that the module holds no model part. It compares the bytes of every range of `Babyz.exe` cited on this page, the routines through the export table, their calls and the strings that the cited instructions push. It reads the doll skeleton's header, its 21 frame files and its script, the six appearances' sections and textures, the three appearances that no file names, the baby's skeleton header, script and frame files, and the library's `[Polygons]`, `[Eyelash Info]` and `[Species]`. It compares the executable's command table and shade tables with Petz 5's tracked tables ([program tables](../formats/asset-layout.md#program-tables)) and its palette with the room backdrops, and checks that the server's readers refuse the doll skeleton and frames and that the script reader with Petz 5's commands refuses `SCP/DOLL`. Run it with `python -m unittest tests.babyz.test_installed_media`.
- The Petz 5 side was read from `Petz 5.exe`, `Petz 5 Rez.dll` and the port's code: the 39 shared colours, the two textures with the same bytes, the object and record sizes, the texture colour range and the browser readers' checks. The test does not repeat these, since it compares only with a Babyz installation.
- The search for `PIGGY`, `SANTA` and `WITCH` read every file of the reference installation as ASCII and UTF-16 whole words and found them only in `BabyzRez.dll`. The test checks the three appearances, not the search.
- [`doll-drawing.test.mjs`](../../tests/babyz/doll-drawing.test.mjs) draws authored converted dolls with the live module: the circle rows and the frame rectangle of a plain ball, the depth order and a tie, a hidden ball and an added ball of an inactive group, a line under and over its balls, a paint ball in front of its ball and one behind it, a textured ball and a fully transparent texture, and the roll. Run it with `node --test tests/babyz/doll-drawing.test.mjs`.
- [`test_doll_drawing.py`](../../tests/babyz/test_doll_drawing.py) converts the authored doll of the Nursery's checks ([resting Panda Bear and Pink Rag Doll](nursery.md#resting-panda-bear-and-pink-rag-doll)), draws it with the live module in Node and compares its frame rectangle and the colour of every pixel with the prepared picture of the same frame. Run it with `python -m unittest tests.babyz.test_doll_drawing`.
- With `BABYZ_GAME_DIR` set, [`test_installed_doll_drawing.py`](../../tests/babyz/test_installed_doll_drawing.py) makes the same comparison for each of the installation's six dolls at frame 297, in the Nursery's palette. It also draws every distinct Playroom transition frame at a signed turn and checks the six resting records against the Nursery conversions. Run it with `python -m unittest tests.babyz.test_installed_doll_drawing`.
- [`test_nursery_props.py`](../../tests/babyz/test_nursery_props.py) checks that the playable Nursery leaves its authored dolls to the live drawing: each doll's element with its name and no shapes, the models with their palette, and the module once. [`live-models.test.mjs`](../../tests/babyz/live-models.test.mjs) checks that the module draws a doll into its element. Run them with `python -m unittest tests.babyz.test_nursery_props` and `node --test tests/babyz/live-models.test.mjs`. No browser check shows the live dolls.
- The Petz 5 rasterizers moved to `web/shared` keep their own checks, which import them from there, among them [`native-filled-circle.test.mjs`](../../tests/petz/native-filled-circle.test.mjs), [`native-surface-line.test.mjs`](../../tests/petz/native-surface-line.test.mjs) and [`native-clipped-circle.test.mjs`](../../tests/petz/native-clipped-circle.test.mjs).
- [`test_restored_toys.py`](../../tests/babyz/test_restored_toys.py) and [`test_installed_restored_toys.py`](../../tests/babyz/test_installed_restored_toys.py) check the restored doll normalizations, outlined paint balls and playable models for Piggy, Santa Doll and Witch Doll.
- Routines cited only by their start address were read in the decompiled reading aid or in disassembly. The live drawing is compared with the prepared pictures, and nothing on this page was compared with the running original game.

## Not established

- What the nine words at offset `0x14` of the skeleton header hold, what the dwords that `_LoadBallzHeader` keeps at fields `0x158` and `0x160` are for, and what reads its table of 9998.
- What the object size at field `0x3a44` and the mode-2 fields `0x33e4` to `0x33f0` of `InitScriptSprite` control, and what `FirstTimeBallMods` changes.
- Whether `Linez` offsets `0x22fd4` and `0x22fd8` hold `[Default Scales]`, as Petz 5's `0x118fc` and `0x11900` do.
- Why `BabyzRez.dll` holds `PIGGY`, `SANTA` and `WITCH`.
- Which word concept the Big Teddy Bear answers. Its module stores none, though its voice list names `teddyBear` ([the words](voice-recognition.md#the-words)).
- What `DrawAllPolygons` and `DrawEyelashes` draw for a model that declares neither `[Polygons]` nor `[Eyelash Info]`.
- Whether Petz 5's drawing rules, besides the texture colours, draw a doll's balls, lines and paint as Babyz's do. The two `DisplayBallzFrame` routines were compared by their calls, not rule by rule. The live drawing follows the rules that the port reconstructed for Petz 5, and the prepared pictures those traced in `Babyz.exe`.
- For most of the cases where the shared rasterizers and the prepared pictures part, which of the two follows the original. Read from their resources, none of the five dolls examined here (excluding the Clown Doll) reaches these cases:
  - A fuzzy line takes its row shifts from the `rand()` stream after the circle tables in the shared modules, and from one seed for each fuzz level in the prepared pictures. No line of the five dolls has fuzz.
  - A transparent texture pixel is drawn black by a shared line or paint ball and left out by the prepared pictures. No texture of the five dolls holds the transparent index 253.
  - A textured line wider or taller than its tile stops the shared line module with an error. The original draws nothing (VA `0x4a75b3–0x4a7649`), as the prepared pictures do.
  - A texture whose height does not divide 256 repeats from another row in the two. The textures of the five dolls are 32 or 64 pixels high.
  - For a ball whose turned Z axis has a negative depth and no vertical part, the shared texture angles can answer 0 where the prepared pictures answer half a turn. No textured ball of the five dolls is turned so in frame 297.
  - A paint ball's parent size comes from the parent's rectangle after its fuzz cap in the shared modules and before it in the prepared pictures, which differ only for half-widths above 60. The largest half-width of the five dolls is 42, the Big Teddy Bear's.
  - The two normalise a paint ball's direction in a different order of floating-point steps, which could move a paint ball by a pixel only at an exact half.

## Bugs

### Port

- [Dolls slipped in a baby's hands](bugs/port/dolls-slip-in-a-babys-hands.md)
- [Dolls turned too fast when picked up](bugs/port/doll-turn-speed.md)
