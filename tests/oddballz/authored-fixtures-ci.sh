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
check_fixture 'authored tray egg follows a player drag' tests/oddballz/oddballz-world-native-startup.test.mjs
check_fixture 'authored bundle opens through the playpen loader' tests/oddballz/oddballz-playpen.test.mjs
check_fixture 'mounted authored bundle paints the tray' tests/oddballz/oddballz-frame-buffer.test.mjs
check_fixture 'authored hatch tutorials consistently follow' tests/oddballz/oddballz-text-tips.test.mjs
check_fixture 'a free coat stroke interrupts swallowed Gravitron play' tests/oddballz/oddballz-petting-input.test.mjs
check_fixture 'attacking uses the same free-hand coat gate across its phases' tests/oddballz/oddballz-petting-input.test.mjs
check_fixture 'a free coat stroke interrupts a bare-hand snag' tests/oddballz/oddballz-petting-input.test.mjs
check_fixture 'a free coat stroke interrupts a creature recovering its captured eye' tests/oddballz/oddballz-petting-input.test.mjs
check_fixture 'a presented Jar Grub delays coat input until all Grubs hide' tests/oddballz/oddballz-petting-input.test.mjs
check_fixture 'the Cat notices its favorite Grub when it presents at the Jar' tests/oddballz/oddballz-food-owner.test.mjs
check_fixture '^food target poll ' tests/oddballz/oddballz-brain-selection.test.mjs
check_fixture '^local 54 keeps swatting a presented Grub and waits when the Grub returns inside the jar$' tests/oddballz/oddballz-playing.test.mjs
check_fixture '^local 55 resumes swatting a presented Grub and waits while it is hidden in the jar$' tests/oddballz/oddballz-playing.test.mjs
check_fixture '^an authored swat cue strikes the named LightSwitch and turns out the playpen lights$' tests/oddballz/oddballz-playing.test.mjs
check_fixture '^authored egg Brain banks overlay SDB and RDB rows independently and select their own response$' tests/oddballz/oddballz-brain-defaults-bundle.test.mjs
check_fixture 'a free coat stroke interrupts alignment to a loose Lollipop before the first lick' tests/oddballz/oddballz-petting-input.test.mjs


















# Run these complete source suites and enforce their named fixture requirements in the same process.
check_whole_file() {
  local file=$1
  [[ -n ${patterns[$file]+seen} ]] || { echo "No required cases registered for $file" >&2; return 1; }
  whole[$file]=1
}
check_whole_file tests/oddballz/oddballz-food-filmstrip.test.mjs




check_fixture '^right double-clicking the shelved compact Seismo-Ball opens its settings and saves the jump strength$' tests/oddballz/oddballz-toy-options-page.test.mjs
check_fixture '^pausing the second Pop Box leaves the creature singing to the first until its own tune stops$' tests/oddballz/oddballz-emotion-expiry.test.mjs
check_fixture '^a creature picks a free copy while another rides, feeds or licks, and can take the first after release$' tests/oddballz/oddballz-toy-copies.test.mjs
check_fixture '^a press on overlapping coats rewards only the front creature until the hand releases$' tests/oddballz/oddballz-petting-input.test.mjs
check_fixture '^the shared Incubator stays open until both the released Grub and the returning egg land$' tests/oddballz/oddballz-food-owner.test.mjs
check_fixture '^the retail Incubator cannot hand out one egg twice between Shelf draws$' tests/oddballz/oddballz-hands.test.mjs
check_fixture '^a loose egg uses the released mouse button for throw speed even when the other button took it$' tests/oddballz/oddballz-hands.test.mjs
check_fixture 'a gentle Liqui-Food drop rewards the creature whose feeding area reaches the tube' tests/oddballz/oddballz-slime-food.test.mjs
check_fixture 'the Atomic Ball completes its orbit around an eligible creature past a nearer excluded one' tests/oddballz/oddballz-atomic-ball.test.mjs
check_fixture 'releasing a Jar Grub rewards an eligible hatchling beside a closer creature in an excluded state' tests/oddballz/oddballz-food-owner.test.mjs
check_fixture 'a returning egg keeps the shared funnel open without taking a Grub released across the room' tests/oddballz/oddballz-food-owner.test.mjs
check_fixture 'a held egg keeps its reopened funnel when a Grub finishes recovering on the floor' tests/oddballz/oddballz-food-owner.test.mjs
check_fixture 'a player who returns to the playpen while Egg Info loads keeps the Space camera shortcut' tests/oddballz/oddballz-egg-info-page.test.mjs
check_fixture 'Egg Info shows each egg' tests/oddballz/oddballz-egg-info-page.test.mjs
failed=0
for file in "${files[@]}"; do
  filter=()
  if [[ -z ${whole[$file]+seen} ]]; then
    filter=(--test-name-pattern="${selection[$file]}")
  fi
  REQUIRED_NODE_TEST="${selection[$file]}" REQUIRED_NODE_TEST_EACH="${patterns[$file]}" REQUIRED_NODE_TEST_NO_SKIPS=1 \
    node --test "${filter[@]}" \
    --test-reporter=tap --test-reporter-destination=stdout \
    --test-reporter=./tools/shared/required-node-test.mjs --test-reporter-destination=stderr "$file" || failed=1
done
exit "$failed"
