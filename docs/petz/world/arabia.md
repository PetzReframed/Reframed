# Arabia

[Documentation](../../README.md) | [World](README.md)

The Arabia room: its objects, host and the rules the port reproduces.

## Arabia

Live browser checkpoints omit only the `+c98` linked theme whose direct
parent is this Area, matching KillTemp `10001c30`. InitTemp `10001aa0` creates
a new theme on entry; persisting the old one produced duplicates after abrupt
refresh. Main/worker unforced sampled-theme checks pass with zero saved rows,
exactly one linked theme after re-entry and zero-owner Close. Carried/exported
and unrelated toys retain native eligibility. This port-only checkpoint repair
and its limits are recorded in [testing](../testing/rooms-beach-south-seas-and-arabia.md#arabia-and-south-seas-temporary-theme-refresh).

`Arabia.env` is the first travel scene in the bundle and the first scene with
a host character. Go To lists it after the Kitchen (catalog row from its
LoadInfo) and travels there and back with real input.

**Bundle and catalog.** Packet `arabia` (`native_arabia_resource_packet`, all
42 data resources, no executable bytes) is optional: a bundle prepared before
it loads without an Arabia row. The bundle also carries the seven host
garments the scene's LnZs name (`scene_host_clothing_ids`: Jones Shirt,
Pants, Hat and Knife, Sphinx Pants, Beard and Hat, each `... ArabHost.clo`).

**Construction (`10001110`).** `GetSprite` (`10002240`) allocates `0xcb4`
bytes; selectors 1 to 4 return the secondary XDownload (`4a54`). Tables:
root `45b8`, `+ae8` `45ac`, `+c18` `459c`, virtual base `458c`, vbtable `4720`
(`-4`, `0xca4`), reference head `+ca8`. Two XTSmartPtr links follow the
DownloadArea: the host at `+c6c` (table `4710`, pointer `+c78`) and the themed
toy at `+c98` (table `46fc`, pointer `+ca4`). Their unlink bodies are byte
copies of `406470` and their release a bare RET, so the port treats them as
the EXE's releasing links (`registerNativeModuleReleasingReferenceTable`).
The constructor also sets the mini-game flag `+9d8` (the Area's
MiniGameController is then made at entry), mini-game type `+ae0 = 4`, `+694`
and clears the four lid slots `+c88..+c94`.

**Area slots.** Own bodies: `+0` RunClicks `100016f0`, `+8` RunUpdate
`10001680`, `+1c` RealFillOnce `10001ce0` (`ret 8`: no first-visit toys),
`+30` RealInitArea `10001870`, `+78` RealGoToArea `100012e0`, `+7c`
RealExitArea `10001a60`, `+8c` InitTempAlpo `10001aa0`, `+90` KillTempAlpo
`10001c30`, `+cc` (false), `+e8` (true), `+f0` GetWorldBoundary `10001850`
(Area `4aeab0`, then the top raised by 1000, as the Adoption Center),
`+f4` SetAdjRegion `100017d0`, `+f8` SetHostCharacterInfo `100020f0`, `+138`
MakeHostCharacter `10001cf0` and `+13c` KillHostCharacter `10002180`. `+e4`
and the rest are inherited; `+120` is `Area::CheckForMiniGameStart`
(`4adb70`) and `+134` `CreateHostCharacter`.

- **RealInitArea:** DownloadArea `4b0060`, two ledges `[177,352,242,358]`
  (flags 0,0) and `[330,170,445,175]` (flags 1,1), then the host link and the
  made-this-visit flag `+c84` are cleared.
- **SetAdjRegion:** region `+d0` gets `[0,490,1024,768]` and
  `[153,436,628,490]`.
- **RealGoToArea:** four EXE `Sprite_StaticVaseLid` (`58b2b0`, with the
  module's root `474c`, sound member `473c` and head `472c`; the Host table
  stays EXE `5c53bc`), each `Init` (`58b410`: LoadInfo "Static VaseLids",
  `VaseLids.spr`, `Oberon::AddAlpo`, `MoveAlpoToHere`) with
  `GetNewSessionID(4000)` and the Area library, shown (`+2d8(1)`) and posed
  with `PlayAnim(i)` (`58b500`: groups `vase01lidpopanim`..`vase04lidpopanim`);
  then `Area::RealGoToArea` `4aefd0`. A lid draws (`58b570`) only while
  visible (`+3c60`); its class id is `0xd1`. The port registers the lids in
  the scene-prop registry the Kitchen's windows use (kind `vaselid`,
  `native-arabia-vase-lid.js`).
- **RealExitArea:** the lids are deleted (module `100013c0` -> EXE
  `58b3d0`), `KillHostCharacter` runs, then DownloadArea `4b0d50`.
- **InitTempAlpo:** one themed toy, `(rand>>2) % 5` (unsigned) of Olive Treat
  Dish, Blue Tasselled Pillow, Genie Lamp, Snake Basket and Nest Bed, loaded
  with `DLLNew(2, path, 0)` and cast to ToySprite into the `+c98` link; then
  `+2d8(1,0)`, a point drawn x first inside the shell rectangle below
  `max(bottom-250, horizon at its centre)` deflated by 50, `+38` and
  `MoveAlpoToHere`. **KillTempAlpo** deletes it (`+6c(1)`) only while the Area
  itself hosts it; a toy a pet carries stays with the pet.
- **RunUpdate:** clears Shell `+1`, runs `Area::RunUpdate`, then, while the
  mini-game is not running (`+9d4` set and its `+14` clear), on every
  twentieth tick past 50 with no host, calls `+138`. Then the street sounds
  (`100013f0`): on every twentieth tick a 25% draw, then a ladder: below 8 a
  sound `0xf7 + r%3`; otherwise rungs of two draws (`<6` and `<10` or `<1`)
  for `0x105 + r%4`, `0xfa + r%3`, `0xfd + r%5`, `0x102 + r%2` and
  `0x104 + r%2`, those with a `rand2(-100,100)` pan, all at volume 100.
- **RunClicks:** `Host::RunClicks`, then `CheckForMiniGameStart` with the
  vase rectangle `[60,300,160,460]`. When it starts the game every lid is
  hidden; otherwise, while the controller is idle, any hidden lid is shown,
  posed again and its strip bounds (`439490`) dirtied. `4adb70` needs a fresh
  press (Shell `+2da` set, `+2db` clear) inside the rectangle with nothing
  held; with no pets it posts notice `0x20a9`, with more than one `0x20aa`
  (request 15, a MessageBox), and with exactly one it calls
  `MiniGameController::StartMiniGame` (`593400`), which makes the Scarab
  Crunch game (type 4, see [Scarab Crunch](mini-games.md#scarab-crunch-arabias-vases)).
  *Port addition:* the port starts the game with any number of pets and keeps
  only the no-pet notice (see
  [Mini-games with several pets](mini-games.md#mini-games-with-several-pets)); AsianTemple,
  the Fantasy Castle, the Haunted Mansion and the Wild West share `4adb70`.
  The Case's Go To buttons sit inside that
  rectangle at the Case's default place (see
  [quirks](bugs/original/press-on-the-case-starts-the-mini-game.md#the-case-sits-on-arabias-vases)).
  `4adb70` never tests which sprite is on top, so a press on the Case lying
  over the rectangle also tried the game; the port leaves such a press to the
  Case ([bug fix](bugs/original/press-on-the-case-starts-the-mini-game.md)).
- **First visit:** `Area::RunUpdate` raises the "Arabia Help" notice
  (`0x20b5`, "Click on the vase to play the mini-game.", request 16, `41b1d0`:
  a MessageBox with a one-space caption) once per data file, as for Wild
  West, Fantasy Castle, Haunted Mansion and AsianTemple. The port writes
  the option itself and queues the request; requests 15 and 16 run
  `DoMessageBox2` (`4791e0` -> `40a430`) as a browser MessageBox.

**Themed toys.** The Olive Treat Dish was already a Sprite_TBox module. The
Blue Tasselled Pillow is the Blue Pillow's Sprite_Pill with three
differences: `+200` (`100013e0`) goes straight to
`ToySprite::RemInHostExtraCode` (`4ebe10`, no Case take-out prefix), its
banner file is `\Art\Sprites\Toyz\Pill_R2\BEvent_Pill_S1.txt` and adjective
6 is 2. The Snake Basket (`Sprite_SnkB_X1`, `native-toy-snake-basket.js`, kind
`snkb` in the Family Room toy registry) is a ToySprite with InitToy `+2e4`
(`10001300`: adjectives 6..8 fixed, 9 and 10 drawn), SetUsed `+274`
(`10001490`: a RustleA/RustleB group, no `AlpoSprite::SetUsed`) and Host
RunUpdate (`100013e0`: after the strip plays out, a countdown at `+3c6c` leads
to "PopOut" and `PushEventToAllPetz(9)`); see
[quirks](../original-game/quirks-world-and-interface.md#only-the-flute-makes-the-snake-basket-pop-out): only a
held Flute arms that countdown. All five themed toys are built, so every entry to Arabia
completes.

**The Genie Lamp** (`Sprite_GLmp_X1`, `native-toy-genie-lamp.js`, kind `glmp`)
is a ToySprite module (GetSprite `10001b20`, `0x3c7c` bytes, constructor
`10001110`) with a rub countdown at `+3c68` (-1) and a rubbing flag at byte
`+3c6c`. Its own bodies:

- **InitToy `+2e4` (`100012e0`):** adjectives 6 = 4, 7 = 13, 8 = 100,
  9 = 50..60 and 10 = 50..54.
- **Host RunClicks `+0` (`10001820`):** `AlpoSprite::WasClicked` (`4ac810`,
  ported here: a fresh press inside `+28` with nothing held and no
  `s_UserStop` makes the lamp `s_UserStop` and sets Shell `+514` to 10). A
  click on the "HandleLoc" frame rectangle (moved onto the current frame by
  `MoveFrameRect` `435b30`) clears `s_UserStop` and runs
  `AlpoSprite::RunClicks`, so the lamp is picked up as usual. A click elsewhere
  starts rubbing: the flag is set, the cursor plays action 11 (`CursorSprite`
  `+2dc` `4ba970`) and the countdown becomes `5 + (rand>>2)%10`. While rubbing,
  the held button over the lamp repeats action 11 whenever the cursor queue is
  empty; leaving the lamp or releasing jump-cuts the cursor
  (`XCursor::JumpCutToCursor` `45f0f0`) and clears the countdown.
- **Host RunUpdate `+8` (`10001760`):** `AlpoSprite::RunUpdate`, then the
  countdown; when it reaches 0 a `(rand>>2)%5` draw picks the outcome (the same
  body as `TriggerRubbingEffect` `100016e0`): below 2 nothing; otherwise sound 0
  at volume 100 and then 2 `MagicNearbyToyz`, 3 `FloatCarpets`, 4
  `PushEventToAllPetz(9)`. The Host's `+1f8` runs last.
- **MagicNearbyToyz `+2ec` (`10001490`):** the Area's toys (ToyzMatch, through
  the module's XTSmartPtr list builder `10001f40`; flag `0x10` clears the list)
  closer than 200 (float `100037e4`; `10001d70` is `sqrt(dx*dx+dy*dy)`), lying in
  an Area and grabbable (`+214`) get `SetAngle` (atan2 of the offset, 0.0 when
  the centres coincide), `SetSpeed(5.0)`, `SetUsed(lamp)` and
  `SetMagicked(lamp)`. Every ported toy class keeps the shared `+214`, `+278`
  (a `RET 4`), `+280` and `+288` bodies.
- **FloatCarpets (`10001360`):** casts every sprite of the Area to
  `CFloatCarpet` and calls its `+0`. Only Blue Carpet.toy and Green Carpet.toy
  implement it and neither is ported, so the cast answers null.

The module's XTSmartPtr table (`37f8`) has a byte copy of `406470` at `+0` and
a `RET` at `+c`, so it is registered as a releasing link like Arabia's own.

**The Nest Bed** builds the EXE `Sprite_Bask` (`native-sprite-bask.js`, kind
`bask`). GetSprite (`10001440`) allocates `0x3c84` bytes and runs the
Sprite_Bask constructor (`4931e0`: ToySprite, its tables `5abcd0`, `+365d` and
the inner rectangle `+3c68..+3c74` cleared) before the module tables. The
module overrides only `+40` (`10001560`, centre the draw rectangle on a point),
`PlayFoleySound` `+2a8` (`10001360`: lifting plays 3 or 4, drops and slides the
surface sound then 0..2), `InitToyResources` `+2e0` (`10001110`: the fixed name
Bask_N1 and the same module filmstrip tables `2490`/`246c` as the pillow
modules) and `InitToy` `+2e4` (`100012e0`: adjectives 2 = 2, 6 = 9, 7 = 12,
8 = 100, 9 = 40, 10 = 30, 19 = 20, 26 = 20). The Sprite_Bask bodies ported:

- `Draw` (`493ac0`): the basket, each child through its `+70`, then, once the
  current group lies after "TakeOutA", the front lip (the frame one group
  length on, moved onto the current frame, colour key 253).
- `GetDropTest` (`493450`): 0 unless the target's centre or the cursor is in
  the inner rectangle and the basket lies in an Area; then 2 for a Baskable
  target (`+140`, `GetBaskable` `4205a0` = `+365c`) when `+1a8` agrees, else 1.
- `FixRects` (`493730`): carries the children along when the basket moved,
  sets the inner rectangle (55 below the top, 40 high; zero height inside
  another sprite), runs `SetRects` on toy children and dirties their
  rectangles, and sets the basket's own grab rectangle.
- `SetRects` (`4939c0`): keeps a toy 20 pixels inside the sides and the bottom
  band and gives each child the basket's bottom as its grab rectangle.
- `GetInBasketPoint`/`GetCenterLipPoint` (`4932c0`/`4932f0`): the centre 50 or
  35 lower. `+1a8`, `+240` and `+244` answer true; `GetCleanUpOrder` is 2.
- `InitToyHostStuff` (`4933e0`): `Host::InitHost(3, 0, 0)`.
- `PutStuffInShelf` (`493560`): children go to the Case if caseable, else into
  the current Area.
- `RemInHostExtraCode` (`4a07b0`): the same Case take-out prefix as the pillows.
- Host bodies: RunUpdate (`493400`, "GrabbedA" again while held),
  `MoveAlpoInside` (`493530`, `SetRects(child, 1)` then `4c1c60`), and
  `Add`/`RemAlpoExtraCode` (`4936d0`/`493700`: the basket's `+138` follows its
  children's before `4a7e00`).

The pet basket states (`StateEnterBasket`, the basket helpers and a carried
pet dropped into a basket, State 17) reach a real basket: `+248`, `+24c`,
`+220`, `+274` and the Host `+14` are routed for it. A pet lying in the Nest
Bed has not been observed yet.

**The gems** (Ruby, Diamond, Emerald, Sapphire, ScarabA, ScarabB) build the EXE
`Sprite_Shel` (`native-sprite-shel.js`, kind `shel`; constructor `4a2dc0` sets
`+365c`, `+365d`, `+365e`, `+3660` and `+366c` = 5 on a ToySprite; only the
destructor differs from ToySprite). Each module overrides `InitToy` (adjective
2 = `0x4a`, `0x1a` for the Diamond, `0x4c` for the scarabs; 6 = 2, 0, 3, 5 and 4
for Ruby, Diamond, Emerald, Sapphire and the scarabs; then 7 = 13, 8 = 15..25,
28 = 100, 9 = 15..25, 10 = 28..32 and, for the jewels, 26 = 15..25) and
`PlayFoleySound` (jewels `(rand>>2)%3`, plus one except the Diamond; scarabs
always 0). The jewels' Host RunUpdate (`100011e0`) pushes "HiLiteA" behind two
percent draws once the strip has played out and skips the Host's `+1f8`.

Test hook: `world.forceNativeArabiaThemedToy` (a toy name) makes InitTempAlpo
load that toy; the CRT draw is still made. Only the scene travel check sets
it (`--toy`).

Evidence for the themed toys: `tests/petz/test_native_genie_lamp.py`,
`tests/petz/test_native_sprite_bask.py` and `tests/petz/test_native_sprite_shel.py` pin
the bodies above; `tests/petz/native-toy-genie-lamp.test.mjs`,
`tests/petz/native-sprite-bask.test.mjs` and `tests/petz/native-sprite-shel.test.mjs`
cover them.

Evidence: `tests/petz/test_native_arabia_area.py` pins the module, its bodies,
slots, tables, rectangles, lids, toy and gem tables, sounds, mini-game rule
and host branches. `tests/petz/test_native_arabia_toys.py` pins the Tasselled
Pillow and Snake Basket. `tests/petz/native-arabia-area.test.mjs` covers
construction, GetSprite, the ledges, the slot routing, the street-sound ladder
and the host gates. `tests/petz/check_browser_native_scene_travel.py --scene Arabia
--with-pet --host` drives the production page (see
[testing](../testing/rooms-general.md#scene-module-travel)).

Remaining for Arabia: a pet lying in the Nest Bed, a rubbed Genie Lamp and the
gem branch (one host creation in 20 in the port, one in 10,000 in the original;
see [bug fixes](bugs/original/arabia-host-almost-never-brings-a-gift.md))
observed on the page. The travel check's
intermittent return-press timeout was the original's command replacement, not
a port fault (see
[quirks](bugs/original/press-on-the-case-starts-the-mini-game.md#go-to-on-the-vases-shows-the-notice-instead)).

## Bugs

- [A press on the Case starts the mini-game behind it](bugs/original/press-on-the-case-starts-the-mini-game.md) (original game): A press on the Case starts the mini-game whose rectangle lies behind it.
- [Arabia's host almost never brings a gem or a Scarab](bugs/original/arabia-host-almost-never-brings-a-gift.md) (original game): Two 1-in-100 gates make the Arabia host's gem or Scarab practically never seen.
- [Entry doubloons and host-gifted jewels are invisible](bugs/original/entry-doubloons-and-gifted-jewels-are-invisible.md) (original game): Entry doubloons have no resting group and gifted jewels never step their film.
