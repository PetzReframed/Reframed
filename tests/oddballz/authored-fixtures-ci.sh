#!/usr/bin/env bash
set -euo pipefail

check_fixture() {
  REQUIRED_NODE_TEST="$1" node --test --test-name-pattern="$1" \
    --test-reporter=tap --test-reporter-destination=stdout \
    --test-reporter=./tools/shared/required-node-test.mjs --test-reporter-destination=stderr "$2"
}

check_fixture 'a background resolves each changed palette' tests/oddballz/oddballz-playpen.test.mjs
check_fixture 'authored crate tab ignores a dark press' tests/oddballz/oddballz-food-filmstrip.test.mjs
check_fixture 'authored Magnet frames move and resize' tests/oddballz/oddballz-shelf-filmstrip-owners.test.mjs
check_fixture 'authored Pop Box stop cue' tests/oddballz/oddballz-frame-buffer.test.mjs
check_fixture 'authored hatch reload clears stale animation layers' tests/oddballz/oddballz-world-native-startup.test.mjs
check_fixture 'authored hatch reload discards player events' tests/oddballz/oddballz-world-native-startup.test.mjs
check_fixture 'authored tray egg follows a player drag' tests/oddballz/oddballz-world-native-startup.test.mjs
check_fixture 'authored bundle opens through the playpen loader' tests/oddballz/oddballz-playpen.test.mjs
check_fixture 'mounted authored bundle paints the tray' tests/oddballz/oddballz-frame-buffer.test.mjs
check_fixture 'the authored packet hatches Alder' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture 'the authored Cat layer timer pauses in the egg and rearms on recall' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture 'an authored returning hatch accepts a coat stroke just after emergence' tests/oddballz/oddballz-authored-hatching.test.mjs
check_fixture 'the held authored tray egg wobbles' tests/oddballz/oddballz-authored-hatching.test.mjs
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
REQUIRED_NODE_TEST_NO_SKIPS=1 \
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
