#!/usr/bin/env bash
set -euo pipefail

declare -A patterns selection whole
files=()
check_fixture() {
  local pattern=$1 file=$2
  if [[ -z ${patterns[$file]+seen} ]]; then
    files+=("$file")
    patterns[$file]=$pattern
    selection[$file]="(?:$pattern)"
  else
    patterns[$file]+=$'\n'"$pattern"
    selection[$file]+="|(?:$pattern)"
  fi
}

check_fixture 'a background resolves each changed palette' tests/oddballz/oddballz-playpen.test.mjs
check_fixture 'authored crate tab ignores a dark press' tests/oddballz/oddballz-food-filmstrip.test.mjs
check_fixture 'authored Magnet frames move and resize' tests/oddballz/oddballz-shelf-filmstrip-owners.test.mjs
check_fixture 'authored Pop Box stop cue' tests/oddballz/oddballz-frame-buffer.test.mjs
check_fixture 'authored hatch reload clears stale animation layers' tests/oddballz/oddballz-world-native-startup.test.mjs
check_fixture 'authored hatch reload discards player events' tests/oddballz/oddballz-world-native-startup.test.mjs
check_fixture 'authored hatch reload lets the incoming creature notice a loose Grub' tests/oddballz/oddballz-world-native-startup.test.mjs
check_fixture 'a free coat stroke can interrupt the walk to the funnel' tests/oddballz/oddballz-petting-input.test.mjs
check_fixture 'a loose Egg retires its temporary pickup rectangle before the next press' tests/oddballz/oddballz-sprite-rectangle-owner.test.mjs
check_fixture 'authored tray egg follows a player drag' tests/oddballz/oddballz-world-native-startup.test.mjs
check_fixture 'authored bundle opens through the playpen loader' tests/oddballz/oddballz-playpen.test.mjs
check_fixture 'mounted authored bundle paints the tray' tests/oddballz/oddballz-frame-buffer.test.mjs
check_fixture 'the authored packet hatches Alder' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture 'the authored Cat layer timer pauses in the egg and rearms on recall' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture 'an authored returning hatch accepts a coat stroke just after emergence' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture 'the held authored tray egg wobbles' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^the held authored tray egg incubates before its newborn can be lifted from the floor$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^first and returning retail hatches choose age-specific emergence actions before the independent flourish$' tests/oddballz/oddballz-hatch-fudgers.test.mjs
check_fixture '^a fresh double-click whistles after the authored egg grab timer expires$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture 'a loose egg returns through the open funnel' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture 'the authored LightSwitch restarts the darkness timer' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture 'an authored Flavorizer drag distinguishes a drop from a throw' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture 'an authored floor egg can be picked up and thrown' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture 'narrowing the authored playpen makes the loose egg pickable on the first resized update' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture 'releasing the other mouse button over an authored egg' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture 'an authored tray touch uses its press position' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture 'an authored two-finger recall releases at the funnel before a replacement tap' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^a fresh right press catches an authored creature falling into the funnel$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^Locopop approaches can share a target while one licker keeps the same copy through the handoff$' tests/oddballz/oddballz-food-reaction-globals.test.mjs
check_fixture '^two Locopop lickers keep separate physical copies when the preferred targets change$' tests/oddballz/oddballz-food-reaction-globals.test.mjs
check_fixture '^a hanging Cat leaves the released Locopop with its current licker$' tests/oddballz/oddballz-attacking.test.mjs
check_fixture '^a walker can follow an occupied Robo Pogo and mount a different free copy$' tests/oddballz/oddballz-walk-selector.test.mjs
check_fixture '^a walker can follow a ridden or held Seismo-Ball and mount a free copy$' tests/oddballz/oddballz-walk-selector.test.mjs
check_fixture '^a Fetch pickup follows the ridden Seismo-Ball until that copy is free$' tests/oddballz/oddballz-gathering-pickup.test.mjs
check_fixture '^one creature takes recurring bites from a shared Liqui-Food tube until it releases the tube$' tests/oddballz/oddballz-food-reaction-globals.test.mjs
check_fixture '^two creatures take recurring bites from their own Liqui-Food copies after a target change$' tests/oddballz/oddballz-food-reaction-globals.test.mjs
check_fixture '^both whole-tube swallow cues leave an occupied Liqui-Food copy with its feeder$' tests/oddballz/oddballz-food-reaction-globals.test.mjs
check_fixture '^Atomic Ball swallow cues leave the ball with its current carrier or stomach owner$' tests/oddballz/oddballz-eating-object.test.mjs
check_fixture '^each Cat swallows its attached Atomic Ball copy before a new lookup could choose the other ball$' tests/oddballz/oddballz-eating-object.test.mjs
check_fixture '^a Fetch pickup retries an occupied Atomic Ball and carries a separate copy$' tests/oddballz/oddballz-gathering-pickup.test.mjs
check_fixture '^the Atomic Ball fling pushes the carried copy after detaching it$' tests/oddballz/oddballz-gathering-return.test.mjs
check_fixture '^Fetch records and watches the returned Atomic Ball after the copy lookup changes$' tests/oddballz/oddballz-fetch.test.mjs
check_fixture 'an imported authored egg hatches at its saved age and grows on the next visit' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture 'authored hatch tutorials consistently follow' tests/oddballz/oddballz-text-tips.test.mjs
check_fixture 'a free coat stroke interrupts swallowed Gravitron play' tests/oddballz/oddballz-petting-input.test.mjs
check_fixture 'attacking uses the same free-hand coat gate across its phases' tests/oddballz/oddballz-petting-input.test.mjs
check_fixture 'a free coat stroke interrupts a bare-hand snag' tests/oddballz/oddballz-petting-input.test.mjs
check_fixture 'a free coat stroke interrupts a creature recovering its captured eye' tests/oddballz/oddballz-petting-input.test.mjs
check_fixture 'a presented Jar Grub delays coat input until all Grubs hide' tests/oddballz/oddballz-petting-input.test.mjs
check_fixture 'favorite Grub local 53 greets a presented Grub' tests/oddballz/oddballz-food-reaction-globals.test.mjs
check_fixture 'favorite Grub local 53 advances a hidden Grub' tests/oddballz/oddballz-food-reaction-globals.test.mjs
check_fixture 'the Cat notices its favorite Grub when it presents at the Jar' tests/oddballz/oddballz-food-owner.test.mjs
check_fixture '^food target poll ' tests/oddballz/oddballz-brain-selection.test.mjs
check_fixture '^local 54 keeps swatting a presented Grub and waits when the Grub returns inside the jar$' tests/oddballz/oddballz-playing.test.mjs
check_fixture '^local 55 resumes swatting a presented Grub and waits while it is hidden in the jar$' tests/oddballz/oddballz-playing.test.mjs
check_fixture '^an authored swat cue strikes the named LightSwitch and turns out the playpen lights$' tests/oddballz/oddballz-playing.test.mjs
check_fixture '^authored egg Brain banks overlay SDB and RDB rows independently and select their own response$' tests/oddballz/oddballz-brain-defaults-bundle.test.mjs
check_fixture 'a free coat stroke interrupts alignment to a loose Lollipop before the first lick' tests/oddballz/oddballz-petting-input.test.mjs
check_fixture '^a player-held Locopop aims toward the Cat on its own controllers when the Cat holds another$' tests/oddballz/oddballz-lollipop-geometry.test.mjs
check_fixture 'the periodic Cat layer timer schedules retail overlays' tests/oddballz/oddballz-cat-periodic.test.mjs
check_fixture 'the periodic Cat layer timer preserves an unread overlay' tests/oddballz/oddballz-cat-periodic.test.mjs
check_fixture 'the periodic Cat layer timer applies fullness, pose and Starter Kit gates' tests/oddballz/oddballz-cat-periodic.test.mjs

check_fixture '^an authored hatchling notices a waving hand and reacts when picked up and shaken$' tests/oddballz/oddballz-authored-hatching.test.mjs

check_fixture '^a sustained moving stroke tickles the authored hatchling and releases its coat$' tests/oddballz/oddballz-authored-hatching.test.mjs

check_fixture '^an authored whistle response starts the walk back to the Incubator and a coat stroke interrupts it$' tests/oddballz/oddballz-authored-hatching.test.mjs

check_fixture '^narrowing the playpen sends an idle authored hatchling back toward the visible floor$' tests/oddballz/oddballz-authored-hatching.test.mjs

check_fixture '^an authored hatchling jumps through a moved Incubator funnel without a sound table$' tests/oddballz/oddballz-authored-hatching.test.mjs

check_fixture '^the compact Incubator plays the refusal cue for an empty cell and when a second egg cannot come out$' tests/oddballz/oddballz-authored-hatching.test.mjs

check_fixture '^throwing the compact Shelf sends its throw event and leaves the moving tray egg selectable$' tests/oddballz/oddballz-authored-hatching.test.mjs

check_fixture '^a compact shelf throw can send the hatchling into its directed wall exploration$' tests/oddballz/oddballz-authored-hatching.test.mjs

check_fixture '^a whistled hatchling licks the nearby hand until the player moves it away$' tests/oddballz/oddballz-authored-hatching.test.mjs

check_fixture '^the compact Shelf opens Help and Egg Info for the egg outside its tray$' tests/oddballz/oddballz-authored-hatching.test.mjs

check_fixture '^the compact Shelf window button enters full screen and follows Escape while pressed$' tests/oddballz/oddballz-authored-hatching.test.mjs

check_fixture '^the compact Incubator tab hides its eggs and reopens for pickup$' tests/oddballz/oddballz-authored-hatching.test.mjs

check_fixture '^folding the compact Shelf hides its toys and restores the previous Incubator position$' tests/oddballz/oddballz-authored-hatching.test.mjs

check_fixture '^a mature hatchling reacts to its absent OddLove partner without a tip box$' tests/oddballz/oddballz-authored-hatching.test.mjs

check_fixture '^a whistled chase reaches its catch cue at the bare hand and a coat stroke interrupts it$' tests/oddballz/oddballz-authored-hatching.test.mjs

check_fixture '^a frightened compact hatchling folds into its floor egg and the player can throw and catch it$' tests/oddballz/oddballz-authored-hatching.test.mjs

check_fixture '^the compact hatchling sleeps at its scheduled bedtime and wakes for the next five-minute band$' tests/oddballz/oddballz-authored-hatching.test.mjs

# Run these complete source suites and enforce their named fixture requirements in the same process.
check_whole_file() {
  local file=$1
  [[ -n ${patterns[$file]+seen} ]] || { echo "No required cases registered for $file" >&2; return 1; }
  whole[$file]=1
}
check_whole_file tests/oddballz/oddballz-food-filmstrip.test.mjs
check_whole_file tests/oddballz/oddballz-food-reaction-globals.test.mjs
check_whole_file tests/oddballz/oddballz-attacking.test.mjs
# Every hatching case uses authored assets. Include future cases in the skip/TODO gate too.
check_fixture '.+' tests/oddballz/oddballz-authored-hatching.test.mjs
check_whole_file tests/oddballz/oddballz-authored-hatching.test.mjs
check_whole_file tests/oddballz/oddballz-hatch-fudgers.test.mjs
check_whole_file tests/oddballz/oddballz-cat-periodic.test.mjs
check_whole_file tests/oddballz/oddballz-sprite-rectangle-owner.test.mjs
check_whole_file tests/oddballz/oddballz-walk-selector.test.mjs

check_fixture '^a coat stroke rewards the whistled response and the hatchling remembers it after a funnel return$' tests/oddballz/oddballz-authored-hatching.test.mjs

check_fixture '^a hatchling with only its egg sound table plays both whistle recordings from pointer input$' tests/oddballz/oddballz-authored-hatching.test.mjs

check_fixture '^a newly registered compact egg calls from the tray and uses its pickup voice on each visit$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^a newly installed unvoiced egg is announced once on a returning compact visit$' tests/oddballz/oddballz-gaps-new-egg.test.mjs

check_fixture '^taking a compact egg out of the tray and putting it back plays both physical recordings$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^compact Shelf paint arrows show the selected color and tell the hatchling its favorite and poison flavors$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^turning back from an empty compact tray allows pickup only after the egg has been painted$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^the compact light switch darkens the Shelf and tells the hatchling when the player quickly turns it back on$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^a compact hatchling shows its own introduction and follow-up tip on the playpen$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^a compact hatchling keeps playing when the player changes the background and the next visit restores that tile$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^the compact Flavorizer viewer opens its six swatches and lets the player pick the hatchling favorite$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^the player can paint a compact hatchling with its favorite flavor and return the dropper to the Shelf$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^dropping the compact Seismo-Ball next to a hatchling reports the impact and leaves the ball on the floor$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^right double-clicking the shelved compact Seismo-Ball opens its settings and saves the jump strength$' tests/oddballz/oddballz-toy-options-page.test.mjs
check_fixture '^a held compact Gravitron pulls the Seismo-Ball across the floor and can return to its slot$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^taking the compact Robo Pogo winds it up for a hopping run on the playpen floor$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^dropping the compact Pop Box plays the selected tune and returning it resets the box$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^taking the compact Locopop from the Shelf draws its model at the hand and leaves it on the floor$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^the compact Flavorizer paints the Locopop and Restore Original Colors resets its model and Shelf picture$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^Cleanup returns loose compact toys to the Shelf while a Sno-Blaster shot finishes its flight$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^dropping compact Liqui-Food beside the hatchling offers food and the tube can return to the Shelf$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^the compact Shelf camera and Space photograph the hatchling with the installed shutter recording$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^Auto-feed opens the compact Liqui-Food dispenser for the hatchling while the hand stays away$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^dropping the compact Transformer sends a visible ray across the playpen and plays its impact$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^a compact Transformer ray changes the hatched creature to the model selected by its Farminator switches$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^dropping the compact Sno-Blaster launches its Snow model across the playpen$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^throwing the compact Atomic Ball against a wall flashes its Quark and plays the impact recording$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^throwing the compact Seismo-Ball sounds the drop and the rebound from the wall$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^offering a compact Locopop lets the hatchling lick it in the hand and keep it after release$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^the compact Pop Box plays its closing recording when a second short tune ends with the head out$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^dropping the compact Seismo-Ball fires the loose Sno-Blaster again after the first shot clears$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^aiming the compact Transformer at a hopping Robo Pogo starts its angry hop$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^two compact Transformer shots open the Pop Box and start a new tune before Snow retracts its head$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^a compact Transformer shot launches a resting Atomic Ball and flashes its Quark at the contact$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^holding right on the compact Shelf shows Help and the selected egg name$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^pressing the compact Flavorizer slot shows its on-screen instructions after hatching$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^a compact Sno-Blaster hit weakens the hatchling’s last whistle response without a tip box$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^photographing a compact hatchling can camouflage its coat with the current playpen pattern$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^pulling the compact Locopop away after a lick lets a hatchling without a voice table react$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^a right press thaws a compact Snow-frozen hatchling without picking it up$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^a compact Snow-frozen hatchling thaws at its deadline without a creature voice table$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^Gravitron swallow cues leave the magnet with its current carrier or stomach owner$' tests/oddballz/oddballz-eating-object.test.mjs
check_fixture '^each Cat swallows its attached Gravitron copy before a new lookup could choose the other magnet$' tests/oddballz/oddballz-eating-object.test.mjs
check_fixture '^a Fetch pickup retries an occupied Gravitron and carries a separate copy$' tests/oddballz/oddballz-gathering-pickup.test.mjs
check_fixture '^one loose Gravitron pulls both creatures and both loose Seismo-Balls in the same update$' tests/oddballz/oddballz-magnet.test.mjs
check_fixture '^pausing the second Pop Box leaves the creature singing to the first until its own tune stops$' tests/oddballz/oddballz-emotion-expiry.test.mjs
check_fixture '^a creature picks a free copy while another rides, feeds or licks, and can take the first after release$' tests/oddballz/oddballz-toy-copies.test.mjs
check_fixture '^a throw cue and an interrupted wrestle leave a reclaimed Gravitron and its spare at rest$' tests/oddballz/oddballz-attacking.test.mjs
check_fixture '^clicking the compact Pop Box opens its controls, plays the chosen recording and closes them on return$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^the compact Shelf gives a second Seismo-Ball after its wait and offers the returned copy again$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^two compact Sno-Blasters fire separate Snow shots while the first is still flying$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^Snow hits on two creatures trigger the repeated spray reaction only for the one struck twice$' tests/oddballz/oddballz-units-shared-parts.test.mjs
check_fixture '^a press on overlapping coats rewards only the front creature until the hand releases$' tests/oddballz/oddballz-petting-input.test.mjs
check_fixture '^picking up a creature leaves the other creature’s Grub in its mouth$' tests/oddballz/oddballz-dangling.test.mjs
check_fixture '^a second creature cannot bite a Grub another creature caught before its eating cue$' tests/oddballz/oddballz-attacking.test.mjs
check_fixture '^the shared Incubator stays open until both the released Grub and the returning egg land$' tests/oddballz/oddballz-food-owner.test.mjs
check_fixture '^moving the compact Shelf interrupts an egg return and the right hand can recover that egg$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^the retail Incubator cannot hand out one egg twice between Shelf draws$' tests/oddballz/oddballz-hands.test.mjs
check_fixture '^compact Shelf help follows the Light Switch between its lit and dark positions$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^moving the compact Shelf in darkness moves its Help button with it$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^the compact Liqui-Food dispenser stays open while its tube is out and a spare is offered$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^a floor Flavorizer can be picked up over a loose eye when Grubs and hints are absent$' tests/oddballz/oddballz-dropper.test.mjs
check_fixture '^a compact Transformer shot throws a loose eye without registering absent Grubs$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^the compact Gravitron counts a loose eye once toward critical mass even when toys are missing$' tests/oddballz/oddballz-magnet.test.mjs
check_fixture '^a compact Seismo-Ball bounces a loose eye without crushing it or activating absent toys$' tests/oddballz/oddballz-metal-ball-contacts.test.mjs
check_fixture '^a compact hatchling with a swallowed Gravitron attracts the real ball and leaves its loose eye alone$' tests/oddballz/oddballz-magnet-cat.test.mjs
check_fixture '^a loose egg uses the released mouse button for throw speed even when the other button took it$' tests/oddballz/oddballz-hands.test.mjs
check_fixture '^a compact floor egg returns to its own slot after the player turns to another tray$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^the open Flavorizer takes a wheel turn over its scaled palette while the rest of the canvas can scroll$' tests/oddballz/oddballz-flavor-picker-wheel.test.mjs
check_fixture '^confirming Cleanup with a compact toy still held returns it and frees the hand for the next pickup$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '.+' tests/oddballz/oddballz-flavor-picker-wheel.test.mjs
check_whole_file tests/oddballz/oddballz-flavor-picker-wheel.test.mjs
check_fixture 'a quick two-finger tap reaches its anchored target when the first finger lifts first' tests/oddballz/oddballz-page-input.test.mjs
check_fixture 'a completed Toy Options double tap keeps its target when the anchor moves before the next update' tests/oddballz/oddballz-page-input.test.mjs
check_fixture 'a two-finger pickup after rotation uses the toy now under the stationary first finger' tests/oddballz/oddballz-page-input.test.mjs
check_fixture 'a hardware mouse taking over a sampled touch drag' tests/oddballz/oddballz-page-input.test.mjs
check_fixture 'hardware hover between updates preserves a completed loose egg tap' tests/oddballz/oddballz-page-input.test.mjs
check_fixture 'the game timer remaps a held pointer after a position-only canvas reflow' tests/oddballz/oddballz-page-input.test.mjs
check_whole_file tests/oddballz/oddballz-page-input.test.mjs
check_fixture 'a stationary hold after layout changes lifts only a creature still within reach' tests/oddballz/oddballz-touch-hold-lift.test.mjs
check_fixture 'an eye attached to a creature stays with it until release even when two loose eyes would exchange' tests/oddballz/oddballz-units.test.mjs
check_fixture 'a charged Robo Pogo touches the larger creature even when a smaller creature is nearer its centre' tests/oddballz/oddballz-robo-pogo.test.mjs
check_fixture 'a gentle Liqui-Food drop rewards the creature whose feeding area reaches the tube' tests/oddballz/oddballz-slime-food.test.mjs
check_fixture 'a held compact Locopop offers a lick past a busy creature and stays with its current licker' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture 'the Atomic Ball completes its orbit around an eligible creature past a nearer excluded one' tests/oddballz/oddballz-atomic-ball.test.mjs
check_fixture 'releasing a Jar Grub rewards an eligible hatchling beside a closer creature in an excluded state' tests/oddballz/oddballz-food-owner.test.mjs
check_fixture 'a returning egg keeps the shared funnel open without taking a Grub released across the room' tests/oddballz/oddballz-food-owner.test.mjs
check_fixture 'a returning egg closes the shared funnel while another creature recovers from an interrupted return' tests/oddballz/oddballz-funnel-return.test.mjs
check_whole_file tests/oddballz/oddballz-funnel-return.test.mjs
check_fixture 'a held egg keeps its reopened funnel when a Grub finishes recovering on the floor' tests/oddballz/oddballz-food-owner.test.mjs
check_fixture 'a player who returns to the playpen while Egg Info loads keeps the Space camera shortcut' tests/oddballz/oddballz-egg-info-page.test.mjs
check_fixture 'Egg Info shows each egg' tests/oddballz/oddballz-egg-info-page.test.mjs
check_fixture 'a thrown compact egg rebounds from the wall and can be caught with the other button and returned to its slot' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture 'sliding a finger into the compact Incubator before its first update leaves the egg in its slot' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture '^a mouse click between nearby compact tray taps lets the next touch pick up the egg$' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture 'a finger crossing the edge of a loose compact egg picks it up only when the touch began on it' tests/oddballz/oddballz-authored-hatching.test.mjs
for file in "${files[@]}"; do
  filter=()
  if [[ -z ${whole[$file]+seen} ]]; then
    filter=(--test-name-pattern="${selection[$file]}")
  fi
  REQUIRED_NODE_TEST="${selection[$file]}" REQUIRED_NODE_TEST_EACH="${patterns[$file]}" REQUIRED_NODE_TEST_NO_SKIPS=1 \
    node --test "${filter[@]}" \
    --test-reporter=tap --test-reporter-destination=stdout \
    --test-reporter=./tools/shared/required-node-test.mjs --test-reporter-destination=stderr "$file"
done
