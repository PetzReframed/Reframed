# The Salon and the clothes closet

[Documentation](../../README.md) | [World](README.md)

The Salon room, its tools and shower, and the clothes closet: its list, wheel, search and how garments are put on a pet.

## The Salon's clothes closet

In the Salon, the wardrobe on the right is the clothes closet. Its two yellow
arrows scroll the garment list (held down, they repeat every fourth update).
In the original a press on a garment puts a copy on the cursor; dropped on a
pet in the Salon it is put on, and clicking a worn garment in the Salon takes
it off. In the port the closet shows the bundle's 13 garments and its arrows
scroll them. Pressing one of the nine flat garments (the six sweaters and the
Jones and Sphinx shirt and pants) puts a new one on the cursor: drop it on a
pet to dress it, or back on the closet's shelves to throw it away; clicking a
worn garment takes it off and puts it back on the cursor. The hats, beard,
knife and bow (`Sprite_Clot_More`) work the same way; on the cursor or the
floor they are small 3D models. Clicking a breed's own bow (a Chinchilla
Persian's) in the Salon takes it off as a Pink Bow from the closet. Options >
Cleanup returns every garment lying in the room to the closet. See
[The clothes closet](#the-clothes-closet).

### Closet wheel, search and kinds (port additions)

The original closet scrolls only with its two yellow arrows and has no search.
The port adds a mouse wheel, a name search and a filter by kind of clothing. Unused, the closet is exactly as before: the same
garments in the same order, the same taking out and putting back, the same
saved settings.

**Scrolling and the mouse wheel.** With the pointer over the wardrobe's shelves
(the two arrows included), each wheel notch is one step of an arrow: down moves
one column (three garments) to later garments, as the right arrow does, and up
moves one column back. It also works while something is on the cursor. The
wheel is silent (the arrows' click, repeated for
every notch of a turned wheel, was too much); the arrows pressed with the mouse
keep their sound. The suitcase's wheel was silent already. Over the rest of
the room the wheel does nothing, and where a Case lies over the shelves the
wheel is the Case's.

The arrows and the wheel stop where the garments stop: at the first column and
at the column that shows the last garment in the last place, so the shelves
are full at both ends, and the arrow that can move nothing is not drawn. The
original went on for three bare columns at the left end and four at the right;
see [bug-fixes](bugs/original/clothes-closet-scrolls-into-empty-shelves.md).

**The search strip.** While the Salon is shown, a strip fills the top of the
wardrobe's opening, directly under its curved crown: a search field (magnifier,
text and a small ×) and, at its right, a list of kinds. It is always there; no
button opens or closes it. It is made to be part
of the wardrobe:

- Its place is taken from the wardrobe's own picture as the game draws it: it
  runs from the left post's inner edge to the right post's, flush against
  both, and from the first row under the crown 23 pixels down, over the
  cabinet's top rail, the shadow under it and the empty top of the highest
  shelf. It covers no post and no garment (the tallest garment of the top
  shelf, the Princess Hat, starts 9 pixels below it).
- It is drawn as a recess in the wood, in colours read from the same picture:
  its fill is the top rail's wood, its top and left edges the drawing's dark
  outline, its bottom and right edges the post's lit wood; the field and the
  list are sunk into it in the colour of the shadow under the rail, with the
  same dark and lit edges, and the text and the small pixel icons are a pale
  tint of the wood. When the room changes its picture (night, weather) the
  strip is read again and changes with it, and during a day and night fade it
  darkens with the picture, as the Case's search does.
- The field and the list are both 17 pixels high, 3 pixels in from the strip's
  edges on every side and 3 apart; the list is as wide as its longest kind
  needs and the field takes the rest.

Using it:

- Type: the shelves show only the garments whose name contains the text,
  ignoring case ("hat" leaves the hats). The name is the game's own name of the
  garment, which is also the name of its file.
- Choose a kind: the shelves show only that kind. The list holds "All clothes"
  and each kind the closet has a garment of.
- Both together apply ("red" with Shirts leaves the red shirts).
- The matching garments fill the shelves from the first column. The arrows and
  the wheel scroll through them only, one column a step, and stop when the last
  of them is in the last column. Pressing a shown garment takes out exactly
  that garment; dressing a pet, taking a garment off and dropping it back on
  the shelves work as always.
- When nothing matches, the shelves are empty and a line in the strip's colours
  in their middle says "No clothes match".
- The × empties the field. Escape empties the field, returns the list to "All
  clothes" and gives the keys back to the game. With nothing typed and "All
  clothes" chosen the closet is exactly where it was: its own scroll position
  never moves while a search or a kind is in use. Typing goes to the field only
  while it has the keyboard (click it, or Tab to it); a click in the room gives
  the keys back to the game and keeps the query. Leaving the Salon empties the
  field and the list. None of it is saved, and the closet's list, its order and
  the saved settings do not change.

**Kinds.** A garment's kind is where and how it is worn, read from the
garment's own data and not from its name. Every clothing file names the
clothing slot of the pet it uses (the game allows one garment a slot), and a
garment made of added balls also names the ball of the pet it hangs from. The
slot names are the game's working names and do not say what a garment is: the
Jones Knife uses the second hat slot but hangs from the hip, the sheriff's
badge uses the nose slot on the chest, the Sphinx Beard an earring slot on the
chin. So the port goes by the slot and that ball together:

| Kind | A garment whose rows are | Stock garments in the closet |
| --- | --- | --- |
| Hats and headwear | `Hat` or `Hat2` on the head ball (hats, caps, helmets, ears, manes, horns, antlers, the halo, the bow, the veil) | 64 |
| Glasses | `Glasses` (glasses, goggles, the Eye Patch) | 9 |
| Noses and beards | `NoseThing` on the head, nose or chin ball; an earring slot on the nose or chin ball (the two noses, the mustache, the three beards) | 6 |
| Shirts | `Shirt` (shirts, sweaters, vests) | 50 |
| Pants | `Pant`, `Pant_Long` | 39 |
| Socks and mittens | the four `Sock_` slots (socks on all four paws, mittens on the front two; a host's Cowboy Boots, on the hind two, are not on the shelves) | 17 |
| Accessories | `Hat`/`Hat2` or `NoseThing` hung elsewhere, any other earring slot, `Tail` (the Jones Knife, the Sheriff Badge, the two spurs) | 4 |
| Other | no known slot, or rows of two kinds | 0 |

Each of the closet's 189 garments lands in exactly one kind, as does each of
the 196 bundled clothing files (65, 9, 6, 51, 39, 19, 7 and 0; seven belong to
scene hosts and are not on the shelves: a hat, a shirt, the boots, a pair of
socks, the two epaulets and the sheriff's star). No stock garment needed a
table of exceptions: the slot and the ball place every one. A clothing file
added later is sorted by the same rule from its own text; with a hat or nose
slot hung from a ball the rule does not know as head, nose or chin it is an
accessory, and one that names no known slot is Other. The head, nose and chin
balls are the ones the stock garments use (dog 52, 55 and 51; cat 24, 37 and
7).

**Windows and phones.** Like the Case's search, the strip is part of the game
picture: every window, menu and panel is drawn over it and it cannot be
clicked while a game dialog is open. In a narrow window the picture is scaled
and the strip with it. In phone mode 23 pixels of the scaled picture are too
low to touch, and a taller strip inside the cabinet would cover its top shelf.
There the strip stands on the cabinet's top edge instead, over the cabinet's
whole width, 52 pixels high on the screen: inside its wood, the field with
16-pixel text and, 44 pixels wide, the list as its arrow alone (the list it
opens names the kinds), both 44 pixels high. The field's magnifier and × are
left out for room; Escape or deleting the text empties it. On a 390-pixel-wide
phone the cabinet, and so the strip, is 127 pixels wide, which leaves the field
about seven letters. In the magnified view the strip grows with the picture.

A deployment can leave out the field with `closet.search` and the list with
`closet.category`, hidden or disabled alike; `closet` covers both, and without
both there is no strip. The wheel has no key. See
[Deployment settings](../../setup/deployment-settings.md),
[the closet in the runtime](#the-clothes-closet) and the
[checks](../testing/interface-controls.md#clothes-closet-wheel-search-and-kinds).

## Salon wardrobe and Case

The outer clothing columns accept clicks on their visible thumbnail rectangles,
including the portions outside the original inventory rectangle. Clothing can be
taken immediately after entry without first using an arrow.

An enabled, unheld Case in the same room has priority at its current handle.
The wardrobe leaves that point to ordinary Case input instead of taking out
clothing, regardless of control-processing order. Other clothing and arrow
controls retain their existing behavior. Sorting and physics are unchanged;
the guard uses the Case's existing handle accessor.

[Browser checks](../testing/salon-and-clothing.md#salon-clothing-and-case-controls) cover all six outer
column centers and a settled open Case over the wardrobe, before and after
reload in both runtimes. Component regressions cover both processing orders,
handle boundaries and excluded Cases. The original outer-thumbnail defect is
recorded in [Outer Salon clothing thumbnails are visible but cannot be picked up](bugs/original/outer-closet-thumbnails-cannot-be-picked-up.md).

## The Salon

`Salon.env` is a travel scene: Go To lists it and the port travels there and
back with real input in both runtimes, with and without the Family Room's
pets (`+40` is `4cfdb0`, so `MovePetz` takes them along). It is the only
place in Petz 5 where the player dresses pets: its RealInitArea builds the
EXE clothes closet (see [The clothes closet](#the-clothes-closet)). No other
module or EXE code constructs `Sprite_CClo`; a scan of every `.env`, `.toy`,
`.clo`, `.cat` and `.dog` import table finds its constructor, `InitCClo` and
`g_CClo` imported by `Salon.env` alone.

**Bundle and catalog.** Packet `salon` (`native_salon_resource_packet`)
carries all 32 data resources of the module (14,058,418 bytes; each of the
three backdrops `SALON`, `SALONN` and `SALONR` is 2,359,352 bytes, so the
packet passes its own budgets). Three strips are named by no code in the
module or the EXE: `SALONBUBBLEBATH`, `SALONLEFTDOOR` and `SALONRIGHTDOOR`
(about 1.3 MB). They travel anyway, as the packet carries the module's whole
data closure. The packet is optional like the other scene packets.

**Construction (`100042c0`).** `GetSprite` (`100051e0`) allocates `0xca0`
bytes; selectors 1 to 4 return the secondary XDownload (`9504`). Tables: root
`90b4`, `+ae8` `90a8`, `+c18` `9098`, virtual base `9088`, vbtable `91ec`
(`-4`, `0xc90`), reference head `+c94`. It sets day and night `+694`, the
night backdrop `+6a9` and all four weather bytes `+9bc..+9bf`, clears the
sprite slots `+c6c..+c90`, clears `g_CClo` (`66ab98`) and sets the ledge index
`+664` to -1. There are no smart-pointer links and no mini-game.

**Area slots.** Own bodies: `+8` RunUpdate `10004e30`, `+1c` RealFillOnce
`10004d40`, `+30` RealInitArea `10004580`, `+78` RealGoToArea `10004ca0`,
`+7c` RealExitArea `100050e0`, `+8c` InitTempAlpo `10004740`, `+90`
KillTempAlpo `10004b70`, `+cc` true and `+f4` SetAdjRegion `10004c40`
(region `+d0` gets `[75,350,950,650]`). `+0` stays `Host::RunClicks`, `+f0`
stays `Area::GetWorldBoundary` (the module's misspelled `GetWorldBoundry`
`10004c80`, which would raise the top by 1000, is referenced by nothing) and
`+f8` stays `4ad580`. The table ends at `+134`: no host.

- **RealInitArea:** DownloadArea `4b0060`; a Ledge `[110,385,400,405]` (both
  flags set, module table `94f4`) appended to the ledge vector with its index
  in `+664` (the tub's rim); then the closet: `PetzNew(0x3d34)`, the EXE
  constructor `4e54a0`, the module's root `9218`, `+364c` `9208` and `+3d28`
  `91f8` tables (only their deleting destructors `10004710`, `10005800` and
  `10005810` differ from the EXE's), published in `g_CClo`, `InitCClo`
  (`GetNewSessionID(1000)`, the Area library) and moved inside the Area
  (`+14`). All Areas are initialized at startup, so the closet exists, and is
  registered, from the first frame.
- **InitTempAlpo:** the fill rectangle (Shell `+2ac`, top
  `max(bottom-250, horizon at the centre)`, deflated by 50), then the left and
  right windows (`Sprite_SalonDoor`, `Salon\SalonLeftWindow.spr` and
  `Salon\SalonRightWindow.spr`), Snow and Rain (`Sprite_Salon_Weather`, day
  flag from the day/night controller), the Sponge and the Towel through
  `InitFillToyz` at random points (x drawn first) and the cloud
  (`Sprite_DayToCloudy_Salon`, built inline). **KillTempAlpo** deletes
  `+c74`, `+c78` (never assigned), the windows, the weather, the Sponge, the
  Towel and the cloud, wherever they are (see
  [quirks](../original-game/quirks-world-and-interface.md#the-salon-throws-away-a-carried-sponge-or-towel)).
- **RealGoToArea:** `Area::RealGoToArea`, then a `Sprite_Shower` (a plain
  0x20-byte object, table `9080`) with its five parts; the session IDs are
  drawn in push order (tub 1000, handle 4000, bubbles 1000, suds 4000, head
  1000). **RealExitArea** deletes the parts and the shower, then DownloadArea
  `4b0d50`.
- **RealFillOnce(mode, explicit):** builds the fill rectangle, then for mode 0
  or 2 the Wood Cat Brush at a random point; the second argument is not read.
- **RunUpdate:** Shell `+1` is set to 1 (see
  [quirks](../original-game/quirks-world-and-interface.md#the-salon-sets-the-shell-flag-every-other-scene-clears)),
  `Area::RunUpdate`, then the Family Room's weather logic with the Salon's
  sprites (day and night, the cloud transition `+9c0`), the shower update and
  a pet scan whose result nothing reads.
- No first-visit help notice.

**Sprites** (`native-salon-props.js`, kinds `salonweather`, `salondoor`,
`saloncloudy`, `salontub`, `salonhandle`, `salonbubbles`, `salonsuds`,
`salonhead`). Each root `+188` answers `0xd1`; the strips use the module's
Petz 5Filmstrip subclass `7984/7960`.

- **Windows** (`Sprite_SalonDoor`, `0x3c74`): Init `100017d0` loads the strip
  through the library, jumps to `OpenA`, loads
  `Sounds_Area_Salon_Doors.txt` and reads `"<name> <id>'s Open"`; the
  destructor writes it back. A press inside the window (nothing held, no
  user grab or stop) opens or closes it: sound 0 (`KTCH_WINDOWOPEN`) and event
  `0x11`, or sound 1 (`KTCH_WINDOWCLOSE`) and event `0x12`. Its RunUpdate
  shows `OpenA` or `ClosedA`. The `SALON*DOOR` strips are never used. Its `+1e4`
  (`100016c0`) answers its open byte `+3c60`; a pet on the tub's ledge asks it
  of the sprites around it (routed in `native-goal-target-class-queries.js`).
- **Snow and Rain** (`Sprite_Salon_Weather`, `0x3c94`): Init `100012a0` loads
  `\Art\Sprites\Area\Salon\Salon<name>.spr` with the library argument itself
  (not the clone it keeps) and plays `<name>d` by day or `<name>n` by night.
  Its LoadInfo name is `ATWeather`, copied from AsianTemple. It draws and
  updates only while visible.
- **The cloud** (`Sprite_DayToCloudy_Salon`, `0x3c6c`): `DayToCloudy.spr`;
  its RunUpdate only refreshes the bounds of its current frame.
- **The shower** (`Sprite_Shower`): head, suds, bubbles, handle and tub
  front, from `\Art\Sprites\MiniGames\ShowerHead.spr`, `Suds.spr`,
  `Bubbles.spr`, `SalonShowerHandle.spr` and `BathTubFront.spr` (all in
  `Salon.env`). A press anywhere in the fixed box `[0,300)×[0,300)` turns
  the water on while it is off and settled (stage 0), or off while it runs
  (stage 4) (see
  [quirks](../original-game/quirks-world-and-interface.md#the-shower-answers-a-press-anywhere-in-the-corner)).
  Stage 1 plays `StartA` and `FoamA` with shower sound 2 (`ENVSALON_SHOWER`,
  up to three times on its first frame), stage 2 `CycleA` and `FoamB`, stage
  3 `EndA`, stage 4 a 10% `DripA` and a 10% `BubbleA` whenever each strip has
  played out, stage 5 `FoamC` back to stage 0. Stage 0 restarts
  `showerhandleoff` and `TubFrontStill` on every update. Group names are
  compared case-sensitively.
- **The tub front** keeps the Case's layer at construction and puts it back
  on deletion. Every update it lays itself and the Case by whatever alpo is
  last in the registry: on the tub ledge the tub goes to layer 150 and the
  Case to 250, otherwise the tub to 50 and the Case to 0 (10000 while the
  Case holds a sprite) (see
  [quirks](../original-game/quirks-world-and-interface.md#the-tub-front-moves-the-suitcase-for-whoever-is-last)).

**Port additions.** The Salon's deleting head (`10005860` -> `100043f0`,
destructor `10004430`) is routed in `native-area-head-deletion.js`: it deletes
Snow, Rain, the cloud, the shower (parts first), the Sponge and the Towel,
then `g_CClo`, which it clears. The Salon prop kinds are drop targets with
the AlpoSprite bodies, and Area exit routes the closet (which stays in the
Area across visits) through the AlpoSprite `+1b0`, `+10` and `+1c` bodies.

Evidence: `tests/petz/test_native_salon_area.py` pins the module and its resource
closure, 57 module bodies and 15 EXE closet bodies, the root table's own and
inherited slots and its end, the constructor's tables and fields, the ledge,
the region, the closet subclass against the EXE tables, the strings, the
shower groups and input box, and the three resources no code names.
`tests/petz/native-salon-area.test.mjs` covers construction, GetSprite, the slot
routing, the prop registry, the closet constructor and the deleting head.
`tests/petz/check_browser_native_scene_travel.py --scene Salon` drives the
production page (see [testing](../testing/rooms-general.md#scene-module-travel)).

The live browser checkpoint follows KillTemp `10004b70` for the exact
Sponge/Towel owners at `+c6c`/`+c70`. Both ordinary Brush-derived modules are
saveable, but native exit deletes those two references unconditionally, including
when another Host carries them. The checkpoint omits them without changing live
flags or ownership; unrelated brushes and the first-fill Wood Cat Brush remain
eligible. Previously abrupt refresh restored the old pair beside the new pair.
Both browser runtimes retain exactly the original Salon inventory, preserve
the Wood Cat Brush's ID/selector/37 properties/rectangle, and confirm zero-owner
Close with real Yes input. This port-only repair and its evidence are recorded
in [Salon inventory](room-contents.md#salon-exact-inventory).

**Sponge and Towel are built.** `native-salon-toys.js` preserves their own
properties and hold points; Towel Host `10001110` performs native pet overlap,
adopted-ID lookup and the complete `40ce00` color-restoration dependency.
The direct original-resource check creates a new portrait and verifies restored
appearance/portrait bytes through native framed readback, with balanced fresh
owners. A separate original-resource cat/dog pair check drives mouse Towel
contact through two default restorations and portrait/registry updates per run,
then 50 further ordinary updates. This does not claim autonomous pet use or
public-browser pet contact; commands and limits are in the room inventory.

The public [Salon inventory check](room-contents.md#salon-exact-inventory)
passes in both runtimes: 14 room-specific actors, twelve old temporary owners
retired and replaced on re-entry, persistent closet/one brush, and a full
mouse-driven shower on/off cycle. Remaining for the Salon:

- **The Wood Cat Brush is in the bundle** (a Family Room toy row,
  `Sprite_Brus_C1`). Its code is the Blue Dog Brush's byte for byte except
  one immediate: its InitToyExtraCode draws adjective 10 as `(rand>>2)%5 + 28`
  where the Blue Dog Brush adds 29. So it uses the same module tables over the
  EXE `Sprite_Brus` and the port builds it as the Blue Dog Brush with that one
  base changed (`tests/petz/test_native_wood_cat_brush.py`). The Salon's
  RealFillOnce puts it on the floor; brushing a pet with it has not been
  observed.
- Weather/cloud transitions, other mode fills, restored/player-added room
  contents and broader pet interactions remain separate acceptance gaps.

## The clothes closet

Reframed includes two input corrections: visible outer-cell thumbnail bounds
remain clickable beyond `ToysA`, and the same-room Case's current handle takes
priority over wardrobe controls. Ordinary Case input and shared scene ordering
remain intact. See [interface behavior](#salon-wardrobe-and-case) and
[both-runtime verification](../testing/salon-and-clothing.md#salon-clothing-and-case-controls).

`native-clothes-closet.js` ports the EXE `Sprite_CClo` (0x3d34 bytes, Host
`+3430`; constructor `4e54a0`, `InitCClo` `4e5930`, Host `+4` RunAlways
`4e5ae0`, Host `+0` RunClicks `4e5bf0`, Host `+8` RunUpdate `4e61c0`, root
`+1ac` FixRects `4e61e0`, `+1a4` GetDropTest `4e6420`, Host `+14`
MoveAlpoInside `4e6510`, `LoadClotData` `4e6670`, root `+74` Draw `4e6e00`,
`+188` `0xca`). Its kind in the scene prop registry is `salonclosetcase`.

- **Init:** LoadInfo "Salon" (mode 4), layer 0, adjectives
  `(6,9) (7,12) (8,100) (9,100) (10,100)`, the strip
  `\Art\Sprites\Area\Salon\ClosetButtons.spr` (`SizeA`), the Case's sound list
  `\Art\Sprites\Case\Sounds_Case.txt`, `AddAlpo`, `InitHost(0,0,0)` and
  FixRects.
- **Layout:** the closet itself is part of the Salon backdrop; the sprite
  draws only the garment thumbnails and the two scroll buttons (`ButtA`,
  `ButtB`). FixRects offsets the strip's `ToysA` rectangle by the draw rect,
  splits it into 15 cells, column-major, 5 columns of 3 (the cell width is
  `width/4+1`, so the outer columns centre on the rectangle's edges), and
  offsets both buttons.
- **The garment list (`LoadClotData`):** every catalog row with bit 2 of
  `+314` and an ID of 15000 or more (`LoadInfo::IsClothingSpec` `4c9130`),
  split by the saved `Clothes Closet's NameInfo` list: the first half of the
  listed ones, then the unlisted (marked new), then the rest. The list is
  saved back and never pruned. Each row's thumbnail is a type 3 download
  (`GetFilmstrip`, the garment's `_Away.spr`). The scroll starts in the
  middle. A change in `\Resource\Clothes` sets the refresh byte `+3cc8`
  (`41c010`), and RunAlways rebuilds the list.
- **Taking a garment:** a press in a cell with no cooldown loads the row's
  module as a type 2 download, casts it XDownload→ToySprite and gives it to the
  cursor (`InitToy(1,0)`, its banner events, `+220`, foley, the cursor's grab
  transition, into the closet's Host then the current Area). The cell cools
  down for 14 updates (CaseOpen01 when it reaches 1). The row stays: the
  closet is an endless supply.
- **Scrolling:** each button repeats every fourth update while held, left down
  to `2 - columns` (-3), right up to `rows/3 - 1`, with CaseButt01; scrolling
  clears every cooldown.
- **Port additions: wheel, search and kinds.** The held-arrow body is
  `step(actor, direction, times, silent)`; the arrows call it once every
  fourth update. The mouse wheel (`wheel`, run from RunClicks after the base
  input while a `WM_MOUSEWHEEL` delta is pending) calls it silently, once for
  each whole 120-unit notch while the pointer is inside `SizeA` (`+3ce0`),
  toward the user as the right arrow; partial notches stay
  (`nativeMouseWheelKept`) and a same-room Case whose rectangle holds the
  pointer keeps the delta. The Case's own wheel leaves a delta it does not
  take, so either input order works; the world update drops what nobody kept.
  The Case's wheel runs the slider body `4e4880`, which plays no sound. The
  search strip (`browser-clothes-closet-filter.js`,
  `world.nativeClothesClosetFilter`) is a view over the row indices: with text
  or a kind, drawing, the cell press and `step` read its rows, count and its
  own column (0 to `ceil(count / 3) - columns`), and `+3ccc`, the rows, the new
  marks, the thumbnails and the saved name list are never written. Closet
  input applies a new query at its next update, clears every cooldown and
  marks the closet dirty; `LoadClotData` tells the view to read the rows
  again; an update with no closet input, or a scene change, closes it.
  A row's kind is read once from its module, as `Clot::InitClot` (`4968d0`)
  finds the clothing text: `LoadLibraryA` of the row's path, string `0x3ea`,
  the `CLZ` resource of that name. In its `[Add Clothing]` section (else
  `[Flat Clothing]`) each row starts at a slot name of `ClothingInfo` `+4`'s
  table, and an added row's first number after `#2` (dog) and `#1` (cat) is
  the pet ball its added balls hang from (`428b20`); the slot and that ball
  give the kind (`clothesClosetRowKind`). The strip's place and colours come
  from the wardrobe as drawn: the wardrobe is part of the backdrop, so each
  closet input reads the renderer's background surface (`668e30` `+8`, else
  `+4`; 24-bit) at fixed offsets from `SizeA` for the post's wood, the rail's
  wood, the shadow under the rail and the outline; on the shadow's row it
  follows the pixels darker than 0.35 of the post's wood outward from the
  middle to the posts' inner edges, which are the strip's ends; on the rail's
  row it follows the wood outward from both ends of `SizeA` (at most 48
  pixels) to the first pixel half again as bright as the post's wood, the
  wall, for the cabinet's own ends (where the phone layout stands the bar).
  Edges not found keep `SizeA`'s ends; with no such surface the strip uses
  plain greys. The scroll ends are corrected: `step` keeps the column in 0 to
  `ceil(rows / 3) - columns` instead of the original `2 - columns` to
  `rows / 3 - 1`, `LoadClotData`'s start is kept inside them, and drawing
  leaves out the arrow that can move nothing
  ([bug-fixes](bugs/original/clothes-closet-scrolls-into-empty-shelves.md)).
  See
  [the interface](#closet-wheel-search-and-kinds-port-additions).
- **Putting a garment back:** releasing a garment over the inventory makes
  GetDropTest answer 2, and Host `+14` records the garment's ID in a list
  nothing reads, marks it for deletion and plays its foley.
- **Cleanup:** NukeClot (`4e6c20`) has a receiver while the Salon exists and
  hands every garment it finds to the closet's Host `+14`; a garment lying in
  the room is already marked for deletion by then (see
  [Options: Cleanup](../interface/options-windows.md#options-cleanup)).
- **The closet's own child calls.** Taking, the drop test and Host `+14` ask
  the garment (or any sprite dropped over the shelves) through the closet's
  own routing: the garment's class for a garment, the shared `+24`
  (`4b2670`), `+34` (`48d490`), `+144`, `+178` and `+210` (`4a8620`) bodies
  for the rest; a downloaded toy of a known class casts to itself.

**Garment rows.** All 187 stock `.clo` modules and the nine earlier-game
garments are files in `\Resource\Clothes`, so the catalog scan lists them.
Packet `garments` (`native_garment_resource_packet`, 7,692,742 bytes in 1,648
resources) carries all their data resources, with a legacy module's FLH/FLM
strips also as derived SPR. From `Petz 5 Rez.dll` it adds the `Clothes` model
every More garment loads (LNZ, SCP, BHD and BDT `CLOTHES`, 3,640 bytes). The
five loose `\Resource\Downloaded_Textures` bitmaps the Elf and Winter garments
name are files too. `native-garment-factory.js` answers
their `GetLoadInfo`, `GetFilmstrip` (the module's name table: selector 0 the
`Sprite_Clot_*` name, so the row's thumbnail is `<name>_Away.spr`) and
`GetDLLVersion`, and every module's `GetSprite`; the garment platform is listed before the clothing platform
and shares its registry modules. The closet lists 189 garments (63 columns
of 3): the seven host garments without a strip lack bit 2 of `+314`. `LoadClotData` starts with `JumpCutToCursor(-99)`, the system wait
cursor, which the browser cursor host shows as the `wait` cursor.

**The garment sprites** (`native-garment-sprite.js`). A `.clo` module's
`GetSprite` (`100012a0`) allocates the garment (`PetzNew(0x3c94)` for
`Sprite_Clot_Flat`), sets the vbtables (module `27b0`, `27a8`) and the
XSmartObject head at `+3c88`, runs the EXE constructor `496bb0` with flag 0
and stores the module tables: Clot `+0` `279c`, Host `+3450` `2768`, root
`+20` `2478`, member `+366c` `2468`, head `2458`. It returns the ToySprite at
`+0x20`, on which it runs `XDownload::InitDownload` (`4635d0`); selectors 1 to
4 build the 8-byte XDownload (`244c`).

- **The Clot base** (`+0`): `+4` the pet the garment went on, `+8` the dog's
  (species 2) and `+14` the cat's (species 1) `ClothingInfo*` vectors. The
  `.clz` texts say so themselves (`#2.A ; Dog`, `#1 ; Cat`). Its table (`5adc38`) adds
  `InitClot` (`4968d0`) at `+4` and `DropOnPet` (`496960`) at `+8`.
- **The constructor (`496bb0`):** both vectors (`463ff0(0)`), Clot's table
  `5ad8e4`, `ToySprite::ToySprite` (`4eb7d0`) on `+0x20`, the Flat tables
  (`5adc38`, root `5ad948`, Host `5ad914`, member `5ad904`, head `5ad8f4`),
  and the toy's `+365d` (caseable), `+3668` and `+366a` (saveable) cleared.
- **Own slots.** The Flat root differs from ToySprite's in `+0` (the deleting
  destructor), `+24` GetIsClot (`4cfdb0`, true), `+19c` RunClicksDropped
  (`496ef0`), `+204` GetHoldMagic (`496cc0`, 128,112), `+2a8`
  PlayFoleySound (`496f80`, AlpoSprite's `4a8ce0`) and `+2d8` InitToy
  (`496e40`). Each module adds its deleting destructor and InitToyExtraCode
  (`+2e4`, `10001110`); the Jones shirt and pants and the Sphinx pants also
  have their own GetHoldMagic (`100013d0`, 50,50). Every other slot is
  ToySprite's, which the port routes as the new Family Room toy kind `clot`.
- **InitToy (`496e40`):** `ToySprite::InitToy` (`4eb890`), adjectives 0 = 1
  and 21 = 15, the module's string `0x3ea` (the garment's name), then
  `InitClot(name, toy+3896, library)`: `"\Art\Sprites\Toyz\<name>\<name>.clz"`
  read by `ClothingInfo::InitFromFile` (`426070`) into `+8` for species 2 and
  into `+14` for species 1.
- **InitToyExtraCode (`10001110`):** with its first argument set, adjectives
  2 = 9, 6, 7 = 10, 8 = 35+r, 9 = 35+r, 10 = 40, 11 = 45+r, 19 = 55+r,
  23 = 90+r, 25 = 60+r, 26 = 20+r, 27 = 15+r and 35 = 15+r, each `r` a
  `(rand>>2)%11` with the table read before the draw. Adjective 6 is 5 for the
  Jones shirt, pants, knife and hat and the Sphinx hat, 2 for the others.
- **The deleting destructor** (`10001540` -> `100013f0`): the toy part back
  to ToySprite's tables, its Away strip deleted, `~AlpoSprite`; `~Clot`
  (`4967e0`) deletes every ClothingInfo in both vectors and frees them;
  `~XSmartObject`; bit 0 frees the allocation.

**`Sprite_Clot_More`** (the bundle's five More modules: the Jones and Sphinx
hats, the Sphinx beard, the Jones knife and the Pink Bow). The same Clot base
with a ToySprite3D at `+0x20`: a 3D toy drawn from its own Ballz, like the
Bone.

- **GetSprite** (`100012a0`): `PetzNew(0x3cd4)`, vbtables `2828` and `2820`,
  the XSmartObject head at `+3cc8`, the EXE constructor `496fa0`, then Clot
  `2814`, Host `+3450` `27e0`, root `+20` `24a8`, member `+366c` `2498` and
  head `2488`, and `InitDownload` on the toy; selectors 1 to 4 build the
  XDownload `247c`.
- **The constructor (`496fa0`):** both vectors, Clot's table, `ToySprite3D`
  (`4ebf50`: ToySprite's body inlined, then its own tables and its tail
  `+3c68 = +3c6c = -1`, `+3c74 = 1000`, `+3c78 = 12`, `+3c90 = 64`,
  `+3c8c = -64`, `+3ca4 = 1`, the rest zero), the More tables (`5adfe4`, root
  `5adcac`, Host `5adc78`, member `5adc68`, head `5adc58`) and `+365d`,
  `+3668`, `+366a` cleared.
- **Own slots:** the root differs from ToySprite3D's (`5bc1c8`) in `+0`,
  `+24` GetIsClot, `+19c` RunClicksDropped (`4972c0`), `+2a8` (`496f80`),
  `+2b0` GetFreeBallToAttachTo (`497350`, both balls 0) and `+2d8` InitToy
  (`4971c0`). Each module adds its deleting destructor and InitToyExtraCode
  (`10001110`, the Flat rows; adjective 6 is 5 for the Jones hat and knife
  and the Sphinx hat). The Pink Bow module alone also answers `+31c`
  (`100013d0`, 24) and `+328` (`100013e0`, its `+31c`): the bow's resting and
  initial X rotation. Every other slot is ToySprite3D's, which the port routes
  as the starter toys' (kind `clotmore`).
- **InitToy (`4971c0`):** Flat's sequence (ToySprite::InitToy, adjectives 0 and
  21, string `0x3ea`, InitClot), then `InitToyLnzAndScp` (`+318`) with
  `"Clothes"`, `0x3cd4` and no folder: the one-ball
  `\PtzFiles\Clothes\Clothes.lnz` model (colour 244) with its script and
  Ballz. If the dog's vector (`+8`) holds a ClothingInfo, `Clothing::AddTo`
  (`429330`) appends a copy of the first to the model's clothing
  (`+3c9c +3218`) with no Ballz, and `PutOnAll` (`428b80`) puts it on the
  model's Ballz (`+3080`). So a More garment in the room is the model wearing
  the garment's dog version; for this one-ball LnZ the added-ball attachment
  anchors the first added ball on ball 0 with no offset.
- **RunClicksDropped (`4972c0`):** Flat's, with ToySprite3D's release
  (`4ec7a0`) when `DropOnPet` fails.
- **The deleting destructor** (`10001410` through the Clot `+0`, module
  `10001440`): `~ToySprite3D` (`4ec0e0`: the model LnZ, then the ToySprite
  part), `~Clot`, `~XSmartObject` on `+3cc8`, bit 0 frees.

A More garment dropped on a pet is put on like a flat one: its ClothingInfo
is an `[Add Clothing]` row, so `AddTo` appends it to the added vector and the
added attachment (`4286b0`) inserts its balls.

**The interior actor.** Shared dispatchers often rebuild an actor from its
allocation (`createNativeActorStorage(heap, heap.owner(x))`). A garment's
actor is projected over its allocation's bytes from `+0x20`
(`createNativeInteriorActorStorage`): rebuilding from the allocation returns
it, its pointer is its own token (the allocation plus 0x20), `heap.bytes(actor)`
are its own bytes, and `nativeActorRecordViews(heap, actor)` gives views at
actor offsets where a body used the owner's. The Host cast in the shared
routing finds its Host at `+3450`. Ordinary actors are unchanged.

**Dressing** (`DropOnPet`, `native-clothing-slots.js`). Releasing a garment
runs its RunClicksDropped (`496ef0`): `DropOnPet` (`496960`) at the toy's
centre (`+34`); if it fails, ToySprite's release (`4ebb50`). `DropOnPet` acts
only while the current Area is `GetArea("Salon")`. It collects the Area's pets
(`41b990`, PetzMatch) and takes the first whose rectangle (`+28`) holds the
point; if the point is also inside the Case's rectangle, only a pet in front
of the Case (`+1b4(case, 1)`) qualifies. It passes the dog's vector (`+8`,
species `+4b64 +142c` = 2) or the cat's (`+14`) to
`Clothing::PutOnNearestEmptySlot` (`42a1c0`) on the pet's clothing
(`+4b64 +462c`). On success the pet's portrait is redrawn
(`CreateHeadShot`, `+474(0xf3)`) and Clot `+4` names the pet. The garment
then sends the pet event 15 (GoalClothed) with itself and the cursor, plays
foley 1 and deletes itself (`+6c(1)`).

`PutOnNearestEmptySlot` skips garments of a worn category and the type 17
combinations described in
[quirks](../original-game/quirks-world-and-interface.md#dressing-picks-the-nearest-garment-ball-in-3d-with-sticky-exclusions);
for the rest it measures `XBallz::HitTestDistance` (`457fd0`, BallState
`+31b8`) from the garment's first ball (ClothingInfo `+18`: `427e40` flat,
`428b20` added) to the drop point and keeps the nearest. While a type 5 or 6
garment has been seen and type 17 is worn it also skips balls 41 and 42 for
a cat and 36 and 12 for a dog (`+14` IsCat). The winner is added with
`Clothing::AddTo` (`429330`: its category's slot, which is empty here, a copy
appended, its textures appended to the root LnZ texture vector, bound to the
Ballz and attached), then `ClothesAddBallzChanged` (`454570`), and the pet's
rectangle is moved so its glue ball (`GetGlueBall(-1)`, `+322c`) stays where
it was (`GetBallOffset` `455140` on BallState `+3084`).

**Undressing** (the pet input phase `4d2860`, `4d2a38..4d2aef`). In the Salon
a press on a pet hit-tests its balls with the clothing margin (`457e30`, 10
pixels) and calls `Clothing::RemoveItemFromPet` (`42a650`) with that ball and
a zeroed ClothingSpec (`46d910`). For a flat garment (the ball's LnZ colour is
neither 19 nor 20, the clothing mask has it) it finds the last flat row with
a part on that ball, takes it off (`ClothingInfo::TakeOff` `426e20`: its
textures cleared, or the texture vector cut back when they are its tail, the
typed detach and the binding reset), copies its category, file and resource
into the spec, destroys and removes the row and runs
`FixupAfterClothingEvent` (`42a120`). The input phase then redraws the
portrait, loads the spec's file as a type 2 download (`463600`), casts it to
ToySprite, sends the pet event 16 with the new garment and the cursor, runs
its InitToy(1, 0), `SetHolder(cursor, 0)` (`+220`) and foley 0, and adds it to
the current Area (`4cdec0`).

A press on a ball of LnZ colour 19 or 20 (an added ball: a hat or bow) takes
the added branch (`42a80a`). From the last added row back, it takes the row
whose added balls hold the ball: the ball less the bound LnZ's own ball
count (`+8`) must lie in `[+10c, +10c + +104)`. The row comes off as `TakeOff`
would (its textures cleared, or the texture vector cut back to them when they
are its tail, `45b3a0` or `42b0b0`; the typed detach `+14` and the binding
reset `+4`), its category, file and resource go into the spec, and the row is
destroyed (`42ddb0`) and removed. Then `ClothesAddBallzChanged` and the
pet's rectangle moved by the glue ball's change (`42ae80`, `42c510`, `+2c`),
as `FixupAfterClothingEvent` does. The input phase then loads the spec's file
as for a flat garment, so a breed's own bow comes off as a new Pink Bow on the
cursor.

**Putting back and Cleanup.** A garment released over the shelves is handed
to the closet's Host `+14` (`4e6510`), which deletes it. Options > Cleanup
deletes a garment lying in the room through `CleanUpPlaypen`'s unsaveable
pass, before `NukeClot` (`4e6c20`) runs; `NukeClot`'s route to the same
`4e6510` body is built for any garment it still finds.

Port routing for these: the closet routes its own child virtuals (`+24`,
`+34`, `+144`, `+178`, `+210`, and the garment's), and casts a known toy
download to itself, as the other scene code does; the closet's Host is
routed for `4a7e00` (`+28`/`+2c`) in scene membership and its FixRects for a
garment it holds. The pet input phase's Salon services
(`queryPetUpdateAccessory` and the rest) default to the garment classes.

Evidence: `tests/petz/test_native_garment_sprite.py` and
`tests/petz/test_native_garment_modules.py` pin both constructors, the
Flat tables against ToySprite's and the More tables against ToySprite3D's,
every module's GetSprite stores and own slots (the Pink Bow's `+31c`
and `+328`), the More destructor's calls, each module's InitToyExtraCode rows,
both InitToy sequences, InitClot and its strings, DropOnPet, both
RunClicksDropped, GetHoldMagic (both), GetFreeBallToAttachTo, the `Clothes`
model's resources, the PutOnNearestEmptySlot switch and rounding constants,
ClothingInfo `+18`, both branches of RemoveItemFromPet, the undress sequence
of `4d2a38..4d2aef` and EventClothed. `tests/petz/test_native_salon_area.py` pins the window's `+1e4`.
`tests/petz/test_native_legacy_garments.py` pins the nine earlier-game garments.
`tests/petz/native-garment-sprite.test.mjs` covers construction of both classes,
the interior actor, the slots and InitToyExtraCode.
`tests/petz/check_browser_native_dressing.py` dresses the test male cat built for the run in a
sweater and a More garment in the Salon, saves and reloads, undresses both,
throws the garments back and runs Cleanup, and with `--bow` clicks the breed
bow off an adopted Chinchilla Persian, with real input
(see [testing](../testing/salon-and-clothing.md#dressing-in-the-salon)).

**EventClothed** (pet `+7ac`, `501210`). The pet's event 15 adds goal 18
(GoalClothed) at priority 99 with the event's two sprites (the garment and
the cursor) and `-1, -1, -1`; event 16 adds goal 57 at 99 with `0x17f, 1, -1`
(GoalToken `51a460`, GoalManager `+10`).

Saving and loading worn garments work (`42a000`, `429e00`). Not yet
observed: a More garment lying in the room being played with by a pet (its
ToySprite3D bodies are routed as the Bone's; the pet-carrying paths that list
the starter toy kinds by name do not include `clotmore` and stop explicitly).

### How a pet takes being dressed

Goal 18 (GoalClothed, Execute `53b290`) chooses the pet's reaction once, when
it starts. An infant (`+47c`) shows none. Every other pet plays metascript
Plan 53 with one of three unified actions:

- **380, it likes the garment**, when all of these hold: IFeelOKAbout
  (`+7f0`, `5203d0`) of the goal target, the garment, is true;
  IFeelFinickyAbout (`+7f4`, `5204d0`) is false; Finickiness (trait 9) is at
  most 75; and Patience (trait 6) is at least 10 or a 25% chance
  (`(rand() >> 2) % 100 < 25`) fails;
- **381, it does not**, with Kindness (trait 7) below 50;
- **382, it does not**, with Kindness 50 or more.

The traits are read through `+414`, with their modifiers. The 25% chance is
drawn only for a pet with Patience below 10. A pet with Finickiness at most 50
is never finicky about anything (`5204d0` returns false before any draw), and
a sprite the pet has no learned relationship with gives IFeelOKAbout the
neutral value 50, which refuses nothing (GetSpriteRelationship `5751e0`; see
[learning and preferences](../pets/learning-and-preferences.md#feeling-okay-relationship-field-zero-then-emotions)).
A pet with Patience of 10 or more and Finickiness of 50 or less therefore
likes every garment it has no learned relationship with. Above 75 Finickiness
it never likes one. Between 51 and 75, IFeelFinickyAbout draws its own chances.

What each action can play, from the species scripts (`SCP CAT` of
`Catz 5 Rez.dll`, `SCP DOG` of `Dogz 5 Rez.dll`; action tables `6527fc` and
`65335c`), every nested action followed to its sounds:

| Action | Cat script | Dog script | Sounds it can reach |
| --- | ---: | ---: | --- |
| 380 | 1553 | 1501 | Cat: purring, happy and playful meows, curious sounds, licking. Dog: happy and playful barks, happy panting, pleased sounds, licking. |
| 381 | 1552 | 1505 | Cat: angry meows, disgust, a whine, fur itching. Dog: angry barks, disgust, growls, whines and whimpers, fur itching. |
| 382 | 1555 | 1514 | Cat: sighs, whimpers, whines, yowls. Dog: sad sighs, whimpers, whines, howling yips. No angry sound in either. |

The sound names come from the sound lists of one cat breed and one dog breed;
a breed's own scripts, which can replace species actions, were not checked.
Each action picks among several variants at random, so one reaction plays only
some of these sounds. The animations were not examined.

## Bugs

- [Taking a toy from the Toy Closet stopped the game](bugs/port/toy-closet-pickup-stops-runtime.md) (port): The inventory dispatcher omitted the toy's grab-cursor getter.
- [Outer Salon clothing thumbnails are visible but cannot be picked up](bugs/original/outer-closet-thumbnails-cannot-be-picked-up.md) (original game): The outer column's garments cannot be picked up at their visible centres.
- [The clothes closet scrolls into empty shelves](bugs/original/clothes-closet-scrolls-into-empty-shelves.md) (original game): The closet scrolls past its garments into bare shelves.
- [A hat off the pet always wears its dog version](bugs/original/hat-off-the-pet-shows-its-dog-version.md) (original game): A loose More garment always shows its dog version.
- [The shower sound can start three times at once](bugs/original/shower-sound-can-start-three-times.md) (original game): The Salon shower can start its sound three times in one update.
