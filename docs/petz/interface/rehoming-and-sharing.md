# Rehoming and sharing between players

[Documentation](../../README.md) | [Interface](README.md)

Rehoming a pet to another player, the suitcase of toys that travels with it, and sending a Vase of flowers to another room.

## Rehoming a pet

Discord listings show breed, gender, age group, spay or neuter status, and when the pet began waiting. The birth or adoption date comes from the pet's own family record when available. Discord displays dates in the reader's time zone. When a pet leaves, the bot keeps the recorded details in the original announcement.

The original `.pet` stores a 24-bit portrait with a navy background. Rehoming previews and newly posted Discord pictures use the captured foreground mask when available, preserving navy markings on the pet. Without a mask, every pixel matching the original navy backdrop (RGB 0, 0, 128) becomes transparent, including enclosed gaps. Existing Discord attachments retain the image uploaded with the announcement.

Larger pictures of a waiting pet, a still of it standing as in its portrait and up to nine animations, are drawn from its file outside the game by [the pet picture renderer](pet-picture-renderer.md), which reads this store's folder and writes them into a folder of its own for the bot. A pet the renderer gives up on is marked with a reason code, so that the bot can post the pet's own picture instead.

The Adoption Center has a small rehoming button at the left end of the Go
To row of its right-hand button panel (a port addition; Petz 5 has none). It shows
a white house with a pink heart. Go To is narrower by the button's 30 pixels and
keeps its own press, sound, label and popup; both buttons are composed from the
original Go To art, so each keeps the panel's bevelled edges, and the new button
has the same pressed look and Go To's sound. It is drawn by the Adoption Center
itself, as part of the game picture, so windows and menus cover it; being part of
the picture it has no tooltip and no accessible name of its own, and the dialog it
opens says what it is for.

The button is the one way into both uses of rehoming: giving a pet back, and
adopting a pet another player gave up. When the deployment offers both, pressing it
opens **Rehome or Adopt a Pet**, a small classic dialog over the game: "What would
you like to do?", **Rehome one of my Petz...**, **Adopt a pet looking for a
home...** and **Cancel**. The first choice that can be taken has the focus and Enter
activates it; Escape, Cancel and the close button go back to the game. A choice
opens its dialog in place of the question, so Cancel there goes back to the game
too. A use the deployment offers that cannot be taken now stays in the dialog,
disabled, with the reason under it (and as its accessible description): "Not
available right now." when the deployment disabled it, and for adopting "Another
pet is already visiting. Adopt it or send it back through the door first." while a
visitor is out; the focus then starts on the other choice. When only one use is
offered there is no question and the button opens that use's dialog at once: this
is the case in a default deployment, where rehoming between players is off and the
button opens the return dialog as it always did. When neither use can be taken the
button is drawn greyed and does nothing; when both are hidden there is no button.

**Rehome one of my Petz...** opens **Return a Pet to the Adoption Center**, a classic
dialog over the game listing every adopted pet as "Name the Breed", with the pet of
the row the player is on shown beside the list (see
[The pet beside the list](#the-pet-beside-the-list)). The rules are the Petz
Profile's **Return**: a pet that is out (in a room or in a Case slot, which also
covers a pet carried to the Adoption Center with Go To) is listed greyed with "out:
put Name away in the Case first"; a dependent newborn and a mother caring for one
are greyed too. Adopt Now puts the pets that were out away, as does putting a pet
back in the Case. Choosing a pet and **Return Pet...** opens a confirmation in the
style of the adoption pledge: the pet's saved picture in the same frame with
"Name the Breed" under it, as beside the list, "Name the Breed will go back
to the Adoption Center", "This cannot be undone: you will not be able to get Name
back" and whether another player may adopt it. **No, keep Name** (the focused
button) goes back to the list; **Yes, return Name** returns the pet: it leaves the
roster and the Case is re-indexed as after the Profile's Return, and its file is
deleted from this browser (the Profile's Return moves it to Returned Petz instead).

When the deployment allows rehoming between players (`PETZ_REHOMING_ENABLED`, off
by default, see [Deployment settings](../../setup/deployment-settings.md#rehoming-between-players)),
the dialog also has a **Let another player adopt this pet** box. It opens as the player
left it in their last confirmed return (unticked the first time; kept per browser, see
[Browser pet storage](file-storage.md)); a box hidden or disabled by the deployment opens
unticked and does not change the remembered choice. With it
ticked, the pet's file is sent to the server first; only when the server has stored
it does the game return the pet. If the server refuses it (file too large or not a
pet file the game wrote, a name that cannot be shared, storage full, the same pet
already waiting, the day's offers used up, server unreachable), the dialog says why
and the pet stays. If the game
cannot return the pet after the server stored it, the offer is withdrawn.

Shared pets can wait indefinitely for a new home. The Adoption Center has room for
up to 300 shared pets, including pets out for a visit. A server can set a lower
limit. When the center is full, you keep your pet. Try again when space is
available. An adopted pet frees a place immediately. Its shared files still
count toward the server's storage limit during the configured recovery period.

**What travels with a shared pet.** The pet itself: its looks, genes, age,
personality, history, family tree and saved picture. The pet visits under its current
name, and the adopting player can keep it or choose another name. What the previous owner typed about
themselves does not travel. The copy the server stores has no owner name, an empty
Petz Profile comment and no saved comment rows, and as the adopter of the pet and of
every relative in its Family Tree the word "unknown", which is what the game itself
writes for an owner who never entered a name; neither list shows an owner. The names
of the pet's relatives in the Family Tree travel as they were typed, except one the
name check below refuses, which is stored as "Unknown".

**A hand-edited pet.** A pet file changed with a hex editor can hold values the game
reads but never writes; the player's own game accepts them
([Local Files](../../interface/local-files.md#file--file-manager)), and such a pet can be offered like
any other. The copy the server stores is repaired, with nothing said in the dialog: a sex
or spayed byte that is neither 0 nor 1 becomes 1 (the game reads each as "not zero"); a
saved trait outside 0 to 100 becomes 0 or 100, whichever is nearer; in the two LnZ texts
a vertical tab or form feed becomes a space and any other byte the game does not write a
question mark, so each text keeps its length, its lines and the way each row is read (a
texture whose file name held such a byte is no longer found). Both checksums are
recomputed (`sanitize` in `server/petz/pet_file.py`). The player's own file is not
changed. What is stored always passes the strict reading, which the adopting browser and
game repeat; a file damaged in any other way is refused as before.

**Custom files for a hexed pet.** Before confirming a shared return, check the
file list. Only offer files you have permission to redistribute. The files go
to the selected Rehome server and other players can keep copies. File names and
the contents of the files themselves can identify their creator. A private
return sends nothing.

Rehome looks for the pet's own custom breed, loose textures named by its two
saved coat definitions, a palette and a sound folder. A sound folder travels
as one `.pzsound` file with its clips and any sound list. Files come from
File Manager. The rest of a folder stays private. A breed with its own name
and ID can travel. A replacement for a built-in breed can't be installed this
way. The server accepts up to 64 files totaling 32 MiB alongside the pet,
subject to its remaining space and the limits for each file type.

Choose **Review Files...** to see the names, types and sizes. **Cancel**
returns to the list without claiming the pet. **Install and Meet** requests
the files, checks them with File Manager and loads them before the visit.
An identical installed file can be reused. A conflicting or disabled file
blocks the visit. The game keeps existing choices for resident pets.
Files stay in File Manager even if the visit ends without an adoption or the
game cannot load a newly installed file. Other pets may use them too.

**Your Name when adopting a shared pet.** Adopt Now's naming dialog offers as **Your
Name** what it offers this player for any adoption: the name they entered last
(the game keeps it, "Last User Name Entered"), or "unknown" until they have entered
one. It is never text from the pet's file: the game empties the owner text of a
visiting pet's record before the pet comes out of the door, because the original
naming code would otherwise offer a pet's own owner text first, and OK would then also
make that text the player's remembered name. The field is editable as usual. On OK and
the pledge the pet is recorded as any adopted pet is: the name entered is its owner
(the Petz Profile's **Owner** line), its adopter in the Family Tree and the player's
remembered name. In the Family Tree the adopted pet's own entry shows the new owner;
its relatives show "unknown" as their adopter. The side panel beside the lists has no
owner line, and taking a runaway back from the Lost and Found board asks for no name.
A player whose game already remembers a wrong name (from a pet met before this was
so) corrects it by typing their name once in that field, or in Rename.

**Names that cannot be shared.** Because the name is shown to strangers, a pet whose
name contains a blocked word cannot be shared (`PETZ_REHOMING_NAME_FILTER`, on by
default with rehoming, see
[Deployment settings](../../setup/deployment-settings.md#name-check-of-shared-pets)). With such a
pet chosen and the box ticked, the dialog says under the box, in red, "Another player
cannot adopt Name: the name contains a word that is not allowed in the name of a
shared pet. Rename the pet first (Petz Profile > Rename), or clear the check box to
return Name without sharing." and **Return Pet...** is disabled until the box is
cleared or another pet is chosen. Nothing has been sent at that point. The check sees
through capitals, accents, digits and symbols used as letters ("sh1t", "@ss"),
repeated letters, letters typed apart ("s h i t") and words glued together, and lets
through innocent names that only contain such letters (Cassie, Shitake, Cockapoo,
Pussycat, Scunthorpe). A pet returned without sharing is never checked. The server
makes the same check when a pet is offered and decides: if the page could not make
its own check and the server refuses the pet, the confirmation says "This pet's name
contains a word that is not allowed in the name of a shared pet, so it was not offered
to other players. Nothing was changed. Rename the pet first (Petz Profile > Rename),
or return it without sharing." and the pet stays; that attempt counts as one of the
day's offers. After **Rename** in the pet's Petz Profile the pet can be shared under
its new name. While the message shows, the dialog is two lines taller.

With rehoming enabled, **Adopt a pet looking for a home...** opens **Petz Looking for
a Home**: a list of the pets other players gave up, "Name the Breed" (pets of a breed
this game does not have are hidden unless the offer includes custom files), again with the pet of the row the player is on beside it. Pick A Pet's breed
menu is the original's, with no row for these pets. **Meet This Pet**
claims the pet on the server, checks its file in the browser with the same rules the
server uses, and the chosen pet comes out of the Adoption Center's door into the first
free adoption slot, as a pet picked by breed does.
When both slots hold a pet the dialog says "Both adoption places are taken. Send one
of those petz back through the door first." and lists nothing. It is made the way the game
makes that adoption pet (`4ddfe0`), except that the game's own pet-file loader reads its
LoadInfo and PetzInfo from the file and they are bound to the new actor as the Case binds
a roster pet when it takes one out; it gets a fresh adoption id as every adoption pet
does. A short notice says how long it visits (`PETZ_REHOMING_VISIT_SECONDS`, one minute by
default). While it is out it behaves as any adoption pet: pet it, play with it, give it
toys.

- **Adopt:** Adopt Now opens the naming dialog with the visitor's current name and the
  player's remembered owner name. The player can keep or edit either field before the
  pledge. Two pets can meet under the same name. When adopting, choose a name that
  differs from every pet already in the roster, ignoring case. Before the game registers and saves the pet,
  the server must confirm that the visit is still yours. If the visit has ended,
  check the list again. The visitor's adoption sound plays after the game saves
  the pet. The adopted pet keeps its age,
  history and family; Adopt Now records the new owner, adopter and adoption date as for
  any adoption (its Age 12 for new pets is not applied). `PETZ_MAX_PETS` and every other
  adoption rule are unchanged.
- **Trouble saving:** If the pet appears in your Case, try **File > Save Petz**
  before closing. If the game stops during adoption, write down the pet reference
  in the error window. Check the Case and File Manager for the name you chose.
  If the pet is missing, contact the server operator promptly with the reference
  and approximate time. The server keeps the original shared files privately for
  [a limited time](../../setup/deployment-settings.md#recovering-an-adopted-pet).
  The sharing confirmation shows the duration when the game and the Adoption
  Center use the same web server. For a custom server or the desktop game,
  check with the server operator.
  A public adoption announcement cannot verify that your browser finished saving.
- **Send back:** drop it by the door, as any pet: it goes in, and it is listed for others
  again at once.
- **A locked door:** the lock on the door (Want Door Locked) keeps pets from leaving: a pet
  dropped there, or heading out, bounces back (State 13). It does not hold a visitor: the
  visitor goes back in through a locked door, and it comes out through one as any adoption
  pet does. The lock itself is not changed and stays the player's.
- **Time up:** the visit counts game time, so a paused game or an open game dialog
  (including the naming dialog and pledge while adopting) stops the clock. At the limit
  the pet gets the game's own "go out through the door" goal (Goal 25 EnterPetDoor at
  priority 99, as a pet leaving on its own), walks back in and is listed again, with a
  short notice.
- **Leaving:** going to another room, closing the game or the page, or adopting a different
  slot pet with Adopt Now, removes the visitor as the game removes any adoption pet then;
  the claim is released (or expires on the server if the page is gone).
- One visitor at a time. A pet picked by breed can be in the other slot meanwhile, as two
  adoption pets always can; Pick A Pet on the visitor's own slot gives the game's usual
  "occupied" message. While a visitor is out, the button's question shows the adopting
  choice disabled, with the reason.

### The pet beside the list

Both lists show the pet of the row the player is on (a click, a tap or the arrow
keys) in a panel to the right of the list, laid out as the top of the Petz Profile:
the pet's saved 108×80 picture in the profile's frame (a black line three pixels off
the picture, 116×88 in all) with "Name the Breed" under it, and
under **Petz Info:** a sunken white box with the profile's lines about the pet:
**Breed** (or "unknown/mixed" for a pet that is not a purebred), **Gender**,
**Adopted** or **Born** with the date, **Age** (the profile's age word, such as
Kitten or Cat), **Spayed** or **Neutered**, and for a female **Pregnant**, unless the
profile shows no such line for that pet. Before a row is shown the frame is empty and
the box says "Choose a pet to see it here."

The words are the game's own. The game fills the Petz Profile's Petz Info text (the
profile's template and its strings for each value, `4140d0`) exactly as the profile
does and hands the page the lines about the pet itself, so nothing is worded twice
and a pet reads the same here as in its profile. What the two lists differ in is
where the facts come from:

- **One of the player's pets** is read from the game: its facts from its PetzInfo,
  as the profile reads them, and its picture from its saved file, which is the
  picture the profile shows. A row that cannot be chosen (the pet is out, is a
  dependent newborn, or is caring for one) still shows its pet, with the reason under
  the box; nothing is chosen and **Return Pet...** stays disabled.
- **A listed pet** is read from the server's preview of it
  (`GET /api/rehoming/pets/<id>/preview`): the facts the server's strict reader found
  in the stored file, the day it was listed, and the file's picture block. For shared files it also gives a list of
  names, categories and sizes. The files arrive only after confirmation. The game checks the shape of every fact before wording it, and
  the page adds **Waiting since** with the listing date. The picture is decoded in
  the browser by the same reader as the confirmation's, which accepts exactly one
  108×80 24-bit picture of at most the size the file validator allows; anything else
  gives the empty frame, with the pet's lines still shown and the pet still free to
  be met, since what the game receives at a meeting is the stored file the validator
  accepted, not the preview. The file itself still reaches a browser only through a
  claim.

Left out, in both lists: **Owner** (the previous owner's name is not passed on; the
server empties it), the profile's comment, **MatchStatus**, the Happy Pet Certificate
and the mini-game results, which describe the former owner's play and not the pet.

A pet is asked for when its row is first shown and kept while the dialog is open. A
listed pet is asked for only once the player has rested on its row for a moment, so
running down the list with the arrow keys asks for the pet the player stops on and
not for each one passed; a preview that fails shows the reason in the box, leaves the
pet choosable, and is asked for again the next time its row is shown. The list itself
is built from the listing alone, whatever its length.

The two list dialogs are 620 pixels wide and keep one size whatever is shown: every
part of the panel has a fixed height, a long name is cut with an ellipsis (the full
text is its tooltip), and lines that do not fit scroll inside the box. On phones the
dialogs follow the other port panels (at most 480 pixels wide, readable text, 44-pixel
rows and buttons, the body scrolling above the buttons, which stay in view): on a
screen up to 640 pixels wide the panel goes under the list, on a wider one, such as a
phone held sideways, it stays beside it.

Deployment keys: `adoption.rehome` (returning a pet), `adoption.rehome.share` (the
check box) and `adoption.looking_for_home` (adopting a listed pet, which exists only
with rehoming enabled); `adoption` covers all three. The button is drawn while either
use is shown (with both hidden Go To is whole) and is greyed and does nothing while
neither can be taken; a use that is shown but disabled is the disabled choice of the
question. So with returning hidden and rehoming enabled the button is still there,
for adopting only.
Checks: [Rehoming between players](../testing/adoption-and-pet-files.md#rehoming-between-players).

## Suitcase toys

Loose Red, Green and Blue Balloons can be dragged into the Case to remove them
from the room. They do not add a Case inventory row: retrieve another balloon
from the Balloon Cart. A balloon still attached to its pump is not put away;
picking up an inflated balloon first releases that attachment normally.

Drag the suitcase by its handle to move it around the room, then release it
to put it down. The Kitchen workflow is covered by real browser input tests
in both runtimes.

In the game, open the suitcase to its inventory and press a toy row. The toy
appears on the cursor; move it and release it to put it in the room. To put a toy away, carry it back over the open inventory and release it.
A toy the suitcase has not held before gets its own row, and the list is kept
in the browser's game settings. Rows for unsupported toy modules do nothing when pressed; the supported
families are listed in [Toy modules](../world/toys.md). The Water Spray Bottle comes out like other built toys, and
releasing it to a pet's right sprays the pet; this has been checked in the
saved-world observation, not yet on the browser page. See
[Suitcase toy inventory](#suitcase-toy-inventory).

With the inventory open, the mouse wheel over its cells or over the slider
scrolls the toys one column a notch: down moves to later toys, up to earlier
ones, and the slider knob follows. It stops at the same first and last columns
a slider drag reaches. It also works while a toy is on the cursor. The wheel
makes no sound (the slider it moves has none; the clothes closet's wheel is
silent too). Over the rest of the room the wheel does nothing. The page does not scroll while the
pointer is over the game (Ctrl+wheel there does not zoom the page). The
original game has no wheel input; this is a port addition. See
[Suitcase toy inventory](#suitcase-toy-inventory).

The open inventory has a small magnifier button, a port addition (the original
has no search). It is drawn like the suitcase's own Go To and Pick a Pet
buttons and sits in line with the Go To row, in the suitcase's yellow right
margin beside the shelves (the left column has no room under Pick a Pet: the
adoption door picture starts right below it). It appears only while the
inventory is open and the suitcase is in the scene: going to another scene
(Go To, Adopt Now, the Editor, a custom scene) or losing the suitcase hides it
and empties its field. Making the suitcase smaller with its size button hides
it in the same frame that shows the smaller suitcase (it used to stay in the
air for one update, several frames at 60 FPS, because the size button runs
after the search's own input in that update). It moves with the suitcase in every frame shown while
the suitcase is dragged, in-between frames included. Click it and a search
field, in the same blue style with a magnifier and a small ×, opens just above
the suitcase (above its handle), as wide as the shelves and in line with them,
with the keyboard; when the suitcase is too near the top of the game area the
field opens just below it instead. The field never covers the suitcase. Type:
the inventory then shows only the toys whose name contains the text, ignoring
case (for example "ball" leaves the balls). Pressing a shown toy takes out
exactly that toy, the slider and the mouse wheel scroll through the shown toys
only, and a toy put back while the field has text is added to the list as usual
(it is shown only if its name matches). While the field has the keyboard, keys
go to the field and not to the game. Escape, the × or the magnifier button
again empties and hides the field and gives the keys back to the game; a field
with text stays (and keeps filtering) when you click elsewhere, and an emptied
field hides when you click elsewhere. The field is emptied and hidden every
time the inventory closes and is never saved; the suitcase's list, its order
and the saved settings do not change. A deployment can hide the button with the
`case.search` key, hidden or disabled alike (see
[Deployment settings](../../setup/deployment-settings.md)).

The button is part of the suitcase's own picture, as its Go To and Pick a Pet
buttons are: a toy or pet in front of the suitcase covers it wherever it is
drawn over it, in every frame shown, and a click on the covered part goes to
that toy or pet, not to the button. The menu button below it works the same way (see
[Menus](menus.md#menus)).

The button and its field are part of the game picture. Every window, menu and
panel shown over the game (General Options and the other game dialogs, message
boxes, the Petz Profile and Family Tree, the menu bar's menus, the game's
popup menus, Help and the port's settings panels) is drawn over them, and
while a game dialog or message box is open the button cannot be clicked, as
the rest of the game cannot. When the game darkens its picture (the room's
day and night fade, for example while the Certificate of Birth is shown after
a litter is born in the Nursery), the button and the field darken with it, by
the same amount and in the same frames (see
[Birth announcement](../pets/breeding-and-litters.md#birth-announcement-and-public-family-storage)).

## Sending a Vase of flowers to another room

Port addition (Petz 5 has no such action). A Marble
Vase that holds at least one flower can be sent, with its flowers, to another
room, so flowers grown in the Back Yard can stand anywhere.

- **The action.** Right-click the Vase, or one of the flowers in it, while it
  stands in the room. On a phone, press Lift / right-click on the touch bar and
  then touch the Vase (see [Touch gameplay input](touch-and-phone.md#touch-gameplay-input)). The
  left press still picks the Vase up as before. In the original a right press on
  a Vase does nothing, so nothing was taken away. Nothing happens for an empty
  Vase (an empty one comes out of the Case in any room), for a Vase the player
  or a pet is holding, for a Vase inside the Case or another container, or when
  the right press lands on a pet (that press lifts the pet).
- **The room list.** **Send the Vase to Another Room** opens over the game, a
  classic window like the rehoming dialogs: a list box of rooms, **Send** and
  **Cancel**. Choose a room and press Send, double-click the room, or press
  Enter on it; Escape, Cancel and the close box change nothing. The press or
  touch that opened the list cannot choose a room or send, even when it ends
  over the list. The game keeps running behind the list.
- **The rooms.** The list follows **Go To** for the selected room set.
  Home rooms come first, then travel rooms, then playscenes saved in the
  Editor. Petz 4 leaves out the Salon, Asian Temple, Fantasy Castle and
  Haunted Mansion. Switching back to Petz 5 restores those destinations
  as they become available. The current room is left out.
  The Adoption Center, the Editor and the Nursery are not offered. Any scene
  Go To gains appears by itself: a playscene saved in the Editor, or another
  scene module a deployment ships. The list reads the scenes themselves, not
  the popup's rows, so it is not limited by the popup's More rows, and it
  scrolls.
- **Sending.** The Vase and its flowers leave the room at once and a notice
  says where they went. They are then in the chosen room: on the floor below
  the horizon, at a random place of the area where the game puts a room's
  first toys, chosen clear of the Case where the Case stands at that moment.
  They stay there through Go To, Close game and a reload, like any toy left in a
  room, and can be picked up, carried and sent on from there. If the Vase was
  picked up, emptied or put away while the list was open, the list says so and
  nothing changes.
- **Flowers.** A picked flower does not wilt in the original, so the flowers
  in a sent Vase stay as they are.
- **Phones.** The list follows the phone layout of the other port panels:
  16-pixel text, 44-pixel rooms and buttons, inside the screen upright and
  sideways, with the list scrolling.
- **Deployments.** `vase.send` (container `vase`), hidden or disabled alike,
  turns the action off: the right press does nothing, as in the original. Rooms
  a deployment hides or disables in Go To (`goto.<label>`,
  `goto.custom_scenes`) are not offered here either (see
  [Deployment settings](../../setup/deployment-settings.md)).

How the move works is in [Marble Vase](../world/toys.md#marble-vase); checks:
[Sending a Vase to another room](../testing/toy-families.md#sending-a-vase-to-another-room).

## Suitcase toy inventory

The player can take built toys and food out of the open suitcase and put them
back, through the original Case code.

- **Taking a toy out.** Pressing a Case row (Input `4e17a0`, inventory part
  `4e1952..4e1ae7`) loads the row's module through `DownloadInfo::Load`
  (`463600`, type 2) and casts it XDownload→ToySprite, then ToySprite→Sprite_Seed.
  Every built toy class derives from ToySprite; only the seed boxes' seeds
  (selector 1) are Sprite_Seeds, and a seed taken out this way loses its
  "still a seed" byte (`4e1a21`; see
  [the quirk](../original-game/quirks.md#a-seed-put-in-the-case-comes-back-as-a-cut-flower)). The toy then runs `+2d8` (InitToy `4eb890`)
  and `+220` with the cursor, so it arrives in the room on the cursor. It also
  runs its module `+2a8(0,-1)`. The row cools down for 14 updates.
- **Putting a toy back.** Releasing a held toy over the open inventory makes
  Case `+1a4` answer 2. Alpo input (`4a7451..4a746f`) then calls Case Host
  `+14` (`4e2560`). This records the toy's ID and marks the toy for removal. A
  toy that has no row yet is appended and saved in the `Case ListSize` and
  `Case NameInfo` options. Releasing over the Case outside the inventory just
  leaves the toy resting there.
- **Toys inside the Case.** Each one is drawn through ToySprite `+2cc`
  (`4ebbe0`, `native-toy-case-placement.js`). It shows its `AwayA` frame plus
  the row offset, centred in its inventory cell, bottom-aligned to the cell
  point and clamped to the cell's left and right edges (`+2d0`, `4ebc20`).
  A taken-out toy is briefly a Case child (Oberon `4cdf00` with its cell
  index, then `4cdec0`), so its own `+2cc` runs too. The Hermit Crab has no
  away strip, and the original faults there; the port keeps it out of the Case
  and leaves an older save's crab unplaced (see
  [The Case takes a Hermit Crab it cannot show, and the game crashes](../world/bugs/original/case-takes-a-hermit-crab-and-crashes.md)).
- **Scrolling.** While the slider knob (button 7, `+3ce4`) is held and the
  cursor is within 60 pixels of it, Case input calls `4e4880`. Inside the
  `ToyzA` track, that centres the knob on the cursor and sets the scroll row
  `+3de4 = (x − start) × +3e40 / (end − start)`. A pet in front of the Case
  that passes under the cursor releases the knob (see
  [the quirk](../world/bugs/original/pet-in-front-of-the-case-stops-the-slider-drag.md)).
- **The mouse wheel (port addition).** Petz 5 has no wheel input: `403590`
  sends every message above `0x206` except `0x30f`, `0x311` and
  `0x85e..0x862` to DefWindowProcA (`403662`). The page posts WM_MOUSEWHEEL
  (`0x20a`) for the wheel over the game client
  (`browser-application-client-input.js`; Chromium's `wheelDeltaY`, otherwise
  100 pixels or 3 lines a notch) and calls `preventDefault`, so the page does
  not scroll. In the worker runtime the page cancels the wheel itself and
  posts it in order without waiting for the worker
  (`browser-remote-objects.js`), as it does pointer movement. The window
  procedure adds the signed delta to a port-only total and goes on to
  DefWindowProc. Case input (`4e17a0`), right after the base input and before
  the held-toy and captured-sprite return, takes the total. With the
  inventory open (`+3c60 == 1`) and the pointer (Shell `+2f8`/`+2fc`) in the
  cell rectangle `+3de8` or in the knob's rows of the track
  (`start < x < end`, knob `+3ce4` top to bottom), each whole 120 moves the
  scroll row `+3de4` one step, forward for the wheel turned towards the user.
  The row stays within the rows a drag reaches
  (`(x − start) × +3e40 / (end − start)` for `start < x < end`); a centred
  start row a drag cannot give (fewer than six toys) moves only towards them.
  The step runs `4e4880` with x at the middle of the track span that maps to
  the new row, so the knob position, `+3de4`, `+3e44` and the dirty
  rectangles are those a drag to that row leaves. A part notch (touchpads) is
  kept while the pointer stays there; elsewhere, or with the Case closed, the
  total is dropped. With a Family Room catalog of 133 rows (`+3e40 = 43`) the
  first and last rows are 0 and 42.
- **Name search (port addition).** `web/petz/browser-case-search.js` shows a
  magnifier button while the inventory is open (Case `+3c60` = 1) and hides it,
  and empties and hides its search field, when the inventory closes. It exists
  only while an open Case runs input. A scene change closes it (the
  world update's scene switch, `transitionOrPauseTask`, calls `close()` before
  the old scene's exit), and so does the end of any world update in which no
  open Case ran input (the Case was destroyed or the scene has none; checked
  next to the wheel-delta drop in `native-world-update.js`). It shows again only
  when an open Case runs input. The button is placed from the grid
  `+3de8`/`+3dec`/`+3df0` in the camera row (24 pixels high),
  4 pixels right of the grid, 22 pixels wide, in the Case's yellow
  right margin (the left column has 4 pixels between Pick a Pet `+3c84` and the
  door picture). The field covers none of the Case:
  it spans the shelves (from 2 pixels left of the grid to 3 pixels left of its
  right edge) and sits 2 pixels above the Case's bounds (`+144`, the handle
  included), or 2 pixels below them (`+14c`) when the Case is too near the top
  of the game area. Placement follows the Case as presented: each Case drawing (`4e40e0`) of a moved Case
  hands the grid and bounds to the page as an overlay record that goes with
  the frame holding that drawing. On the main thread the page presenter places
  the button in the animation frame that shows that frame; from the worker the
  record travels with the frame's bitmap, and each in-between frame moves it
  with the Case's sliding layer (x + round(dx × (1 − phase)), the same offset
  `composeBrowserFrameMotion` gives the Case's pixels). A Case that snaps
  (a jump, or a pet pose in front of it) moves the button at once.
  Motion capture adds the native surface origin (+c/+10) before clipping the
  actor rectangle to bitmap bounds; publication then applies the display blit
  offset. Anchors remain in world coordinates. Worker bitmap
  delivery rejects older asynchronous completions after a newer frame has
  arrived, keeping pixels and search records in order while preserving pending
  style changes. The full-panel browser checks are described in
  [Testing](../../testing/README.md). The Case search controls use
  the drawn Case buttons' colours (fill `0b609e`, a 1-pixel
  `58c2f3` top and left edge, white glyphs with a `0d2f3f` shadow). The
  button's picture is part of the Case's: each Case drawing paints it after
  everything the Case draws, and its page button, which draws nothing, takes
  the pointer only where the frame shows that picture, so a sprite drawn after
  the Case covers it and takes the press there
  (`web/petz/browser-case-controls.js`). The field's
  input event only records the text; Case input
  (`4e17a0`, before the wheel) applies it at its next update and redraws the
  Case through `+4c`, so the text reaches the game in order with other input.
  With text, `view()` returns the matching row indices (LoadInfo `+102`, the
  toy's catalog name, contains the text ignoring case) with their own count,
  scroll row, range and knob position. Case drawing (`4e40e0` cells and the
  knob), the cell press (`4e1952..4e1ae7`), the slider (`4e4880`) and the wheel
  read those instead of `+3dcc`, `+3de4`, `+3e40` and `+3e44`, and map a
  visible position to its real row, so a pressed cell always loads the row it
  shows. The filtered range lets the slider reach the last matching column:
  ceil(matches / `+3dfc`) − visible columns + 1, at least 1. The Case's rows
  (`+3dc8`, `+3dd4`), their order, the Case's own scroll row, range and knob,
  and the `Case ListSize`/`Case NameInfo` options are never changed by the
  filter. A row appended while filtered (Case Host `+14`, the cheat) goes to
  the end of the real list as before and joins the view only when it matches.
  With an empty field `view()` is null and every path runs its original body
  unchanged.
- **Wheel delta lifetime (port addition).** The WM_MOUSEWHEEL delta kept for
  Case input is dropped at the end of each world update unless Case input kept
  a partial notch over the open inventory, so a wheel turned where no Case runs
  (for example in the Adoption Center) never scrolls the inventory later.

The Enchanted and Haunted Boxes come out of the Case and go back like any
toy. Case input (`4e1a5b`) casts the loaded XDownload to ToySprite (a box's
XDownload is its ToySprite, `native-enchanted-box-factory.js`), then calls
the box's `+2d8` InitToy `4eb890`, `+220` SetHolder `4a86e0` and `+2a8`
PlayFoleySound `4a8ce0`, imported by both modules. The Case Host's add
(`native-case-host-add.js`) plays the box's `+2a8` too. The Enchanted Box's
RunClicks (`100021f0`) takes no input for its first 15 updates (`+3ccc`); a
box let go during them is released by the world update (`+220(0, 0)`). The
Enchanted Box's own `+198` (`10002090`: `+2a4` PlaySoundIndex 2 at volume
100, then RunClicksGrabbed "GrabbedA") and `+19c` (`100020d0`:
RunClicksDropped with SpinA/DropA and SpinA/RestA, then the draw point 5
lower) are in `native-toy-update-virtuals.js`; the Haunted Box's are in
`native-haunted-box.js`. `tests/petz/native-case-enchanted-box-original.test.mjs`
drags each box from the Family Room into the open inventory, takes it out of
its new row and drops it in the room.

Starter, ball and Family Room toy modules all import the same EXE bodies for
the slots this path reaches. The holder, velocity, IsPet/IsToy, frame point,
Grabbed, light-frame hold, adjective and Case-child bodies are listed in
`tests/petz/test_native_case_inventory.py`. The port routes ball and starter toys
through the existing Family Room toy bodies for those slots. Ball pickup and
release (`4ebad0`/`4ebb50`) and each module's own `+2a8` sound body are
included. A player can therefore now hold and drop balls in the Family Room
as well. Bone, Stick, Milk Bottle and Tug Toy import EdibleSprite's own pickup
and release (`4ec6b0`/`4ec7a0`) instead; see
[EdibleSprite pickup and release](../world/toys-in-the-port.md#ediblesprite-pickup-and-release).
They can be picked up, carried, dropped, thrown and put back into the Case.

The Auto-Rolling Ball module now travels in the starter-toy packet, whose
platform is listed before the Case thumbnails, so its row builds a real ball
(see [the Auto-Rolling Ball in the port](../world/toys-in-the-port.md#the-auto-rolling-ball-in-the-port)).
The Daisy and Tulip Seeds modules now travel with the Family Room toy
resources, so their default rows build a seed box holding one seed (see
[The garden toys in the port](../world/toys-in-the-port.md#the-garden-toys-in-the-port)). The Music Box
module now travels with the Family Room toy resources, so its default row
builds a real box (see [the Music Box in the port](../world/toys-in-the-port.md#the-music-box-in-the-port)). The
Water Spray Bottle module now travels with the Family Room toy resources,
whose platform is listed before the Case thumbnails, so its row builds the
bottle; the saved-world spraying observation presses it. Tennis Ball and Jingle Ball can be placed. So can any built toy,
including bowls and treat boxes, once it has been put into the Case.

State24 pickup (`4fcc20..4fcef1`) has an executable implementation with live
status/event checks, target geometry, attachment and goal-phase progression.
The ingest child remains explicit where unrecovered. Emotion5 (`535860..5358fd`)
uses the original lifetime thresholds, goal removal, paired target queries and
conditional request. Goal96 (`54dc30..54dc60`) selects Plan92 and preserves its
original status transitions. Mouse Area exit (`4cc3a0..4cc41f`) resets the script
stack, drawing layer, gaze and three Fudger aim targets before removing scene
membership and advancing the outer state machine. These bodies have focused
state/order tests and original executable byte pins.

The four Adoption Center starter toys dispatch their inherited collision
methods to shared Alpo physics. Original module import thunks establish those
methods for Yarn Ball, Rubber Star Ball, Milk Bottle and Bone. Adoption Area
physics uses the recovered floor, bounce and ledge operations. Its boundary
method (`Adoption Center.env` RVA `31e0`) calls the shared boundary method and
extends only the upper edge by 1,000 units. Constructor-owned table identity,
forwarding arguments and the expanded bounds have regression coverage.

`native-pet-state-inactive.js` supplies the Case-present continuation of
StateInactive (`505320..505fff`). It selects a real entrance Door through the
recursive adjective predicate, waits for occupied entrances, retains peer
references, applies Door clipping, queues the original entrance script and
follows later Door movement. Shared trait/RNG decisions distinguish entering
and leaving; script events open the Door and request states 15 or 16. Ten
focused regressions cover these branches, live reference cleanup, strict
probability thresholds and native failures. The complete original body and its
virtual dispatch targets are pinned. A missing actor named by a dependent ID
remains an explicit boundary at the original null-dereference path; no stand-in
peer or successful transition is supplied.

`native-application-activation.js` implements Application activation
(`404450..4045b6`) through the native message dispatcher. Focus changes issue
the original device commands, update the live shell flag, mute or restore
DirectSound buffer volume when configured, reset the cursor queue, and consume
pending warning flags before opening their dialogs. Muting preserves playback
and pause state. Regressions cover the distinct device and shell activation
predicates, live callback mutations, warning storage and failure prefixes;
source checks pin the complete activation and volume-control bodies.

`native-pet-state-enter-door.js` implements StateEnterPetDoor 16
(`506bd0..5074fb`). It selects the live Door, copies the original 144-DWORD
Banner message, chooses an entrance action using shared personality/RNG state,
applies actor and dependent clipping, transfers scene membership, attaches a
dependent pet, inserts peer events and resumes goal processing. Exit clears
the corresponding reference and clipping state. Thirteen focused tests cover
entry gates, action thresholds, clipping, movement, dependent attachment,
notification, completion and failure cleanup. Source checks pin the complete
state and GoalManager enable/status bodies. The inherited missing-dependent
null-dereference path remains an explicit diagnostic boundary.

A mother who comes out with a newborn (`+4900`, the id of her dependant) looks
at every pet in the room (`506e54..506e95`): when one of them also has a
dependant and is not herself, the state calls WarningMessageWithShutoff
(`401b40`) with type 0x3a, title 0x15a7 ("Program Performance Warning"),
prolog 0x15a8 and the shut-off byte DlgGlobals `+171`: "Playing with two
Mothers with dependent children at the same time may cause poor performance on
your computer. If the Petz seem to be moving too slowly, try putting one
away." The state runs inside DoWM_TIMER, so the warning stores its texts and
queues shell request 7, as the Case's occupied-slot message does; the state
uses the ported WarnErr (`native-warning-message.js`). Two unit tests reach
the call with no host service of that name, with the warning on, shut off and
with no second mother; the source check pins the call and its arguments.

## Saved portrait transparency

When a browser has the captured headshot coverage, the rehoming upload includes an optional `portraitMask`. This is 1,080 bytes encoded as base64. Each bit describes one pixel of the 108 by 80 DIB, starting with the low bit of the first byte at the top left and continuing across row boundaries. A set bit keeps the pixel opaque. The native save supplies all RGB values.

The server stores the mask in `portraits/<listing ID>.mask` before publishing the sanitized pet. Preview and claim return the same field. Renewing or releasing a claim retains it. Withdrawal or expiry of the recovery copy removes it. The next upload reclaims any mask orphaned by an interrupted publication or deletion. The Discord rehoming bot reads this optional file beside the listing folders. For an older listing without coverage, both consumers clear every exact navy pixel.

The coordinator verified four focused fixtures for browser rendering, player-backup round trips, server claim/release and bot PNG output. The fixtures use generated pets and local storage adapters. Browser-to-server visits and Discord delivery with a newly captured mask have not had an end-to-end check. Browsers without portrait storage still return and adopt pets using the saved DIB.

## Bugs

- [The Vase offered Petz 5 rooms while playing in Petz 4 rooms](bugs/port/vase-destinations-room-set.md)
- [A shared pet could disappear while being adopted](bugs/port/shared-pet-lost-during-adoption.md)
- [A rehomed pet could arrive with a different sex](bugs/port/rehomed-pet-sex-changed.md)
- [The Case search button and field stayed over the Adoption Center](bugs/port/case-search-controls-stayed-over-the-adoption-center.md) (port): The search controls were not closed with the Case.
- [The Case search button trailed the dragged Case](bugs/port/case-search-button-trailed-the-dragged-case.md) (port): The search button was not placed with the Case's frame.
- [The port's Case buttons were drawn over toys and pets in front of the Case](bugs/port/case-buttons-drawn-over-toys-and-pets.md) (port): The magnifier and the gear were page elements over the whole game picture.
- [Part of the Case panel was drawn outside its sliding layer](../performance/bugs/port/case-panel-drawn-outside-its-sliding-layer.md) (port): Motion capture clipped without the native surface origin.
