#!/usr/bin/env bash
test -s resources/oddballz/index.json
# Run independent Node selections even when an earlier one fails. Report all failures to the PR.
playpen_failures=0
run_playpen_tests() {
  if ! node --test "$@"; then
    printf '::error::Oddballz test selection failed: %s\n' "${REQUIRED_NODE_TEST:-$*}"
    playpen_failures=$((playpen_failures + 1))
  fi
}
stage_file=''
stage_patterns=()
flush_stage_tests() {
  if (( ${#stage_patterns[@]} == 0 )); then return 0; fi
  local IFS='|'
  local selection="${stage_patterns[*]}" required_each
  printf -v required_each '%s\n' "${stage_patterns[@]}"
  REQUIRED_NODE_TEST="$selection" REQUIRED_NODE_TEST_EACH="$required_each" run_playpen_tests --test-concurrency=1 \
    --test-reporter=tap --test-reporter-destination=stdout \
    --test-reporter=./tools/shared/required-node-test.mjs --test-reporter-destination=stderr \
    --test-name-pattern="$selection" "$stage_file"
  stage_patterns=()
}
required_stage_test() {
  local file="${3:-tests/oddballz/oddballz-world-native-startup.test.mjs}"
  if [[ "$stage_file" != "$file" || -n "${2:-}" ]]; then flush_stage_tests; fi
  stage_file="$file"
  if [[ -n "${2:-}" ]]; then
    # Broader selections already run several scenarios in one process.
    REQUIRED_NODE_TEST="$1" run_playpen_tests --test-concurrency=1 \
      --test-reporter=tap --test-reporter-destination=stdout \
      --test-reporter=./tools/shared/required-node-test.mjs --test-reporter-destination=stderr \
      --test-name-pattern="$2" "$file"
    return
  fi
  stage_patterns+=("$1")
  if (( ${#stage_patterns[@]} >= 8 )); then flush_stage_tests; fi
}
magnet_test='the retail Magnet draws its owned MAGN frames at their changing physical bounds'
REQUIRED_NODE_TEST="$magnet_test" run_playpen_tests --test-concurrency=1 --test-reporter=tap --test-reporter-destination=stdout --test-reporter=./tools/shared/required-node-test.mjs --test-reporter-destination=stderr --test-name-pattern="$magnet_test" tests/oddballz/oddballz-shelf-filmstrip-owners.test.mjs
test -f resources/oddballz/common/base/filmstrips/SHLF.flh
test -f resources/oddballz/sounds/retail/sounds/POP1.wav
run_playpen_tests --test-concurrency=1 tests/oddballz/oddballz-sound-package-bundle.test.mjs tests/oddballz/oddballz-sound-package-tree.test.mjs
run_playpen_tests tests/oddballz/oddballz-fetch.test.mjs tests/oddballz/oddballz-stage-pin-text.test.mjs
REQUIRED_NODE_TEST='leaving a walk keeps aiming' run_playpen_tests --test-concurrency=1 --test-reporter=tap --test-reporter-destination=stdout --test-reporter=./tools/shared/required-node-test.mjs --test-reporter-destination=stderr --test-name-pattern='leaving a walk keeps aiming|walking leave clears an unread frame|dangling enter consumes sound-stop RNG' tests/oddballz/oddballz-look-tracking.test.mjs tests/oddballz/oddballz-playing.test.mjs tests/oddballz/oddballz-dangling.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='Starter Kit (playing enters the chase receiver|chases a held Grub)|taking an egg uses the visible|publishing the open egg tray reads|stock Lips can select an attack on its Lollipop|Grub walking confirms two contacts|Utility waypoint with the (Fire|Lollipop|Seismo Ball|Slime Tube|(first|second|third) Grub)|Cat tick carries the held (first|second|third) Grub|shelf publication keeps the moving toy and crate bounds|held Slime Tube|hanging from the Slime tube|releasing the Slime Tube from a hanging Cat|Cat tick hangs from the (Fire|Flavorizer|Lollipop)|Cat tick snags held eye|a Cat snagging the bare hand|chasing the Seismo-Ball redirects stored owners|can finish greeting the|playing enters the chase receiver for a held Grub|Grub chase uses its first walking contact|blind eye recovery enters a chase walk|chasing the (left|right) eye|a missed eye catch|wrestling Food and Fire picks the native action|published tray art stays in slot order' tests/oddballz/oddballz-attacking.test.mjs tests/oddballz/oddballz-hands.test.mjs tests/oddballz/oddballz-shelf-contents.test.mjs tests/oddballz/oddballz-playing.test.mjs
required_stage_test 'Walret leaves the crate, hatches and responds to stage input: legacy funnel release' 'Walret leaves the crate, hatches and responds to stage input|incomplete Grub registration|legacy Walret accepts a moving coat stroke|legacy Walret promotes repeated strokes into tickling'
required_stage_test 'a floor-drop search lets stock Walret naturally choose to chase the whistling empty hand'
required_stage_test 'stock Walret accepts a coat stroke while the released Gravitron still pushes it'
required_stage_test 'a loose Gravitron gently pulls the Walret egg released from the retail tray'
required_stage_test 'retail hatching the Starter Kit Walret posts the demo egg warning on emergence'
required_stage_test 'hatching a second stock creature preserves' '' tests/oddballz/oddballz-units-shared-parts-stage.test.mjs
required_stage_test 'two stock eggs dropped into the same funnel' '' tests/oddballz/oddballz-units-shared-parts-stage.test.mjs
required_stage_test 'a stock creature released on the floor stays out' '' tests/oddballz/oddballz-units-shared-parts-stage.test.mjs
required_stage_test 'returning downloaded 102 over Skorch with the right button still down'
required_stage_test 'modern Walret hatches with five ticking Food owners and returns through the funnel after right pickup'
required_stage_test 'a replacement second finger waits for both right-up samples of stock Walret'
required_stage_test 'narrowing the public playpen makes the resting stock Seismo-Ball pickable on the first resized tick'
required_stage_test 'resize clamps eligible loose owners once and reports event 1 after the owner pass'
required_stage_test 'a loose stock Seismo-Ball pickup takes precedence over the tutorial hint due on the same tick'
required_stage_test 'stock Zott starts Gathering when the loose Pop Box finishes its Single'
required_stage_test 'stock Zott responds to a fast floor throw of the Transformer'
required_stage_test 'stock Walret gathers the loose Pop Box at its mouth and sets it down after a directed Gathering entry'
required_stage_test 'the playpen hand cannot take an attached stock Pop Box until the creature releases it'
required_stage_test 'dragging the Shelf interrupts stock Walret’s funnel return and leaves it available for pickup'
required_stage_test 'a whistle during stock Walret’s Fetch return plays the cue and leaves Brain event 15 unsent'
required_stage_test 'Walret saves real Slime Tube fullness at the funnel and starts its same-day return at native fullness 50'
required_stage_test 'stock Lips targets a fast-thrown Lollipop'
required_stage_test 'stock Lips pounces on a gently dropped Lollipop'
required_stage_test 'stock Lips accepts a coat stroke during its pounce on a loose Lollipop'
required_stage_test 'petting stock Walret interrupts the approach to a loose Lollipop before its first lick'
required_stage_test 'petting stock Walret interrupts its walk to a distant loose Lollipop'
required_stage_test 'stock Walret lines up with a Lollipop pulled away and released between updates'
required_stage_test 'stock Quadrapus pursues the Seismo-Ball'
required_stage_test 'stock Quadrapus accepts a free coat stroke while approaching'
required_stage_test 'stock Quadrapus throws its captured Fire on a directed eligible Snow launch response 182'
required_stage_test 'stock Quadrapus throws Fire when Snow from its paw grip hits it'
required_stage_test 'stock Lips catches and releases a loose Lollipop after an unforced floor offer'
required_stage_test 'a mouse click between nearby tray taps'
required_stage_test 'picking up Robo Pogo underneath its rider'
required_stage_test 'stock Walret lands on the Robo Pogo offered from its shelf slot'
required_stage_test 'two stock creatures take turns riding one Robo Pogo after player pickup and release' '' tests/oddballz/oddballz-toy-copies-stage.test.mjs
required_stage_test 'two stock creatures can ride separate Robo Pogo copies at once' '' tests/oddballz/oddballz-toy-copies-stage.test.mjs
required_stage_test 'two stock creatures take turns riding one Seismo-Ball after player pickup and release' '' tests/oddballz/oddballz-toy-copies-stage.test.mjs
required_stage_test 'two stock creatures can ride separate Seismo-Ball copies at once' '' tests/oddballz/oddballz-toy-copies-stage.test.mjs
required_stage_test 'stock Skorch reacts to a finger on its tail'
required_stage_test 'a fast Slime Tube throw after hatching stock Quadrapus'
required_stage_test 'stock Quadrapus hears a Flavorizer throw only above'
required_stage_test 'a free coat stroke interrupts the stock Quadrapus window reaction'
required_stage_test 'stock Walret finishes its delayed response when the player touches its coat during action 861'
required_stage_test 'Walret action 861 replays a learned event response'
required_stage_test 'Walret action 861 replays a pending group response'
required_stage_test 'a right-button flick of stock Walret keeps momentum'
required_stage_test 'a grown stock Quadrapus snags the held Seismo-Ball'
required_stage_test 'a grown stock Quadrapus flees behind the Shelf when the player offers Fire'
required_stage_test 'a grown stock Quadrapus switches from hanging on the Slime Tube'
required_stage_test 'a Space photograph interrupts stock Quadrapus hanging'
required_stage_test 'a floor whistle interrupts stock Quadrapus handling'
required_stage_test 'a coat stroke interrupts stock Quadrapus handling the released Slime Tube'
required_stage_test 'stock Honker chases the offered Slime Tube after its authored pickup response 197'
required_stage_test 'stock Walret chases the whistling empty hand after authored response 197'
required_stage_test 'a grown stock Quadrapus interrupts its Flavorizer snag'
required_stage_test 'stock Lips drops the captured Flavorizer'
required_stage_test 'sliding the still-pressed hand onto stock Lips releases the Flavorizer during wrestling'
required_stage_test 'stock Lips accepts a coat stroke after throwing the Flavorizer'
required_stage_test 'stock Lips can inspect a gently released Transformer'
required_stage_test 'a free coat stroke interrupts Walret inspecting the Transformer'
required_stage_test 'pressing the empty retail Flavorizer slot'
required_stage_test 'the retail Incubator plays the refusal WAV'
required_stage_test 'a touch starting on a second Incubator egg' 'second Incubator egg'
required_stage_test 'reselecting the displayed Flavorizer swatch'
required_stage_test 'a player catches the moving Walret egg with the other button'
required_stage_test 'stock Skorch follows a touchscreen double-tap whistle'
required_stage_test 'stock Skorch licks the whistling hand'
required_stage_test 'a grown stock Lips switches from pursuing the Locopop'
required_stage_test 'a grown stock Lips is frightened by a whistle'
required_stage_test 'a grown stock Dynaroo snags the whistling bare hand'
required_stage_test 'a coat stroke interrupts stock Dynaroo before its bare-hand snag attaches'
required_stage_test 'stock Jester chases the player'
required_stage_test 'stock Skorch greets the Locopop the player picks back up'
required_stage_test 'stock Dynaroo approaches and greets the Atomic Ball'
required_stage_test 'cancelling the first stock Walret drag drops its egg'
required_stage_test 'a hardware right click on the tray preserves the preceding finger drop of Walret on the floor'
required_stage_test 'dropping the stock Walret egg and tapping next tray between updates'
required_stage_test 'stock Lips saves the fear lost while its re-formed egg wobbles on the floor'
required_stage_test 'stock Walret walks to gather the floor Lollipop and feeds when offered'
required_stage_test 'stock Walret notices a loose Lollipop and feeds when offered'
required_stage_test 'stock Walret abandons its loose Lollipop approach after a high-mood response'
required_stage_test 'stock Walret chooses the loose Pop Box at the start of Gathering'
required_stage_test 'stock Walret releases the Lollipop when high mood interrupts Make a Mess'
required_stage_test 'stock Walret flings the loose Lollipop after a directed Make a Mess entry'
required_stage_test 'stock Walret interrupts floor feeding when its Lollipop is taken on the first lick'
required_stage_test 'stock Walret resumes feeding from the hand when its Lollipop is taken on the first lick'
required_stage_test 'stock Zott recovers its eye and selects the eye walk'
required_stage_test 'stock Zott drops its captured eye when poison response 296 interrupts the return'
required_stage_test 'a coat stroke interrupts stock Zott after it catches its loose eye'
required_stage_test 'a coat stroke interrupts stock Zott while its high-Seriousness pounce holds an eye'
required_stage_test 'the player returns a loose eye to stock Zott'
required_stage_test 'the player fires the Transformer at a loose eye ejected by stock Zott'
required_stage_test 'the player hits a loose eye ejected by stock Zott with Snow from the Fire toy'
required_stage_test 'stock Dynaroo accepts a coat stroke while still fluffed by a Snow shot'
required_stage_test 'Dynaroo retains its grown body after a cross-month absence'
required_stage_test 'stock Modvark grows during a visit and keeps its age on a same-day hatch'
required_stage_test 'retail Shelf draws its published eggs'
required_stage_test 'a Snow hit weakens Honker'
required_stage_test 'a gentle Liqui-Food drop rewards Honker'
required_stage_test 'a funnel switch from Honker to Modvark clears'
required_stage_test 'a stock Walret egg rebounds from the room wall'
required_stage_test 'holding the right button over opening stock Walret'
required_stage_test 'a nearby Liqui-Food drop rewards stock Skorch'
required_stage_test 'stock Honker follows the second held Jar Grub after its authored playing response with no chase'
required_stage_test 'stock Honker follows the second held Jar Grub after its authored playing response starts a chase'
required_stage_test 'stock Honker becomes tired at its authored half-hour sleeping time'
required_stage_test 'stock Quadrapus consults its original darkness response'
for interaction in 'stationary hand in a stock Dynaroo playpen' 'stationary hand in a stock Lips playpen' 'direct event 21 on stock Lips' 'stock Walret starts Fetch' 'stock Walret retrieves' 'carrying stock Walret into the funnel' 'a loose Walret egg drops beside the closed incubator' 'release onto the incubator edge' 'stock Lips paints its original split shell' 'newborn Walret follows its sliding shell' 'releasing the other mouse button over Honker' 'holding a charged Robo Pogo against stock Walret repeats contact' 'right pickup clears the gaze of stock Walret' 'stroking stock Walret during Fetch' 'the playpen window title follows' 'throwing the stock Seismo-Ball against the playpen wall' 'the retail Shelf Info button publishes' 'retail Shelf Quit cancels a drag-out' 'a fast phone tap opens the Shelf Info book' 'Egg Info follows the live Walret' 'Egg Info browsing from a hatched Walret' 'a stock Walret first return offers naming only' 'an unnamed stock Walret keeps its one-time naming prompt consumed'; do
  required_stage_test "$interaction"
done
run_playpen_tests --test-concurrency=1 --test-name-pattern='retail Walret learns its authored Grub Jar response|a hand-rewarded Lips trick|fresh Walret learns|a hungry idle Walret|the Slime tube leaves the shelf under the pointer|holding a Grub from the Jar near Walret|Walret funnel save survives fresh worlds|an imported Walret profile' tests/oddballz/oddballz-world-native-startup.test.mjs
run_playpen_tests --test-concurrency=1 tests/oddballz/oddballz-brain-defaults-bundle.test.mjs tests/oddballz/oddballz-curious.test.mjs tests/oddballz/oddballz-curious-actions.test.mjs tests/oddballz/oddballz-curious-response.test.mjs tests/oddballz/oddballz-lazy-response.test.mjs tests/oddballz/oddballz-flying.test.mjs tests/oddballz/oddballz-scary.test.mjs tests/oddballz/oddballz-gathering.test.mjs tests/oddballz/oddballz-gathering-pickup.test.mjs tests/oddballz/oddballz-gathering-return.test.mjs tests/oddballz/oddballz-eating-object.test.mjs tests/oddballz/oddballz-lick-and-idle-responses.test.mjs
for interaction in 'stock Walret becomes curious about the hand' 'direct Curious entry on stock Walret circles' 'direct Curious entry on stock Walret pokes' 'direct Curious entry on stock Walret plays the stare sequence' 'stock Walret handles Brain response 203' 'stock Walret handles Brain response 283' 'stock Modvark watches the picked-up Dropper' 'a one-finger coat stroke interrupts stock Modvark mid-flight' 'a returning happy stock Honker takes the directed event 169 response 238' 'stock Lips pounces on and holds the Flavorizer' 'stock Lips runs action 346 for the directed authored neutral flavor choice 210' 'stock Modvark pounces on a Jar Grub the hand lets go on the floor and throws it from its grip' 'stock Modvark chooses Eat Objects' 'stock Modvark chooses Make a Mess' 'stock Walret eats a loose Lollipop' 'stock Walret in Eat Everything swallows the loose Transformer' 'stock Walret completes eating a loose Seismo-Ball' 'directed Walret fold-back ejects two carried toys' 'shaking a dangling Walret releases the Seismo-Ball' 'stock Walret flings the gathered Dropper' 'stock Walret carries a loose Dropper' 'a coat stroke releases the Dropper' 'alone on first gathering decision 31' 'alone on first gathering decision 32'; do
  required_stage_test "$interaction"
done
run_playpen_tests --test-concurrency=1 --test-name-pattern='stock Modvark reacts to the player (folding|reopening) the Shelf|stock Grinnz reacts when the player lifts Fire|stock Grinnz reacts when the player handles the shelved Pop Box|stock Jester watches the Flavorizer|stock Skorch finishes its region-six touch animation|stock Skorch reacts when the player lifts Fire|stock Lips watches Fire and plays its fear reaction|stock Modvark reacts to the player shaking the empty hand|stock Honker reacts to a photograph taken with the shelf camera|stock Lips reacts to the shelf camera by looking toward the shutter|stock Lips responds to a player switching off the playpen light|stock Lips in a dark room with a loose Pop Box wakes and chooses|hatched Lips reaches its stock Grub Jar action from a directed attack arrival|stock Lips reacts when the player relights the playpen|stock Honker leaves begging and resumes idle activity|stock Honker selects its own Brain reaction when its returning hatch completes|stock Zott shows its own reaction when the player recalls its egg|stock Zott notices the absent Jester|stock Walret recognizes the installed Lips TAG|stock Norvil reacts to a returning hatch with its own authored action|stock Dynaroo eats a Jar Grub released by the hand|stock Dynaroo accepts a coat stroke once|stock Walret recovers a loose eye without the player carrying it back|stationary hand in a stock Honker playpen reaches the first full idle timer|stock Quadrapus reacts to returning the Robo Pogo|stock Skorch plays its Gravitron pickup reaction|stock Skorch follows the whistling hand|stock Jester interrupts its trick|stock Jester follows a withheld Jar Grub' tests/oddballz/oddballz-world-native-startup.test.mjs
for egg in JE PF NV SM DA GZ; do
  required_stage_test "$egg accepts a single-finger stroke"
done
for egg in QP AN DI AE; do
  required_stage_test "$egg retail funnel recall"
done
for egg in QP AN DI AE LP; do
  required_stage_test "$egg accepts its first held stroke and repeated tickling"
done
run_playpen_tests --test-concurrency=1 --test-name-pattern='full-width filmstrip bands|stock Shelf and Walret sheet bands|stock PLAIN background resolves|a background resolves each changed palette|a bitmap background: an index|a filmstrip: its frame table|opening a modern bundle|a stopped playpen drops queued bundle reads|picture downloads wait for verification slots|concurrent aliases of a playpen resource|the hand cursor catalogue keeps distinct IDs|the bundle: every file is checked|the optional Logo background|a chosen bitmap background under the shelf|a first start shows the eggs in their crate' tests/oddballz/oddballz-playpen.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='modern Walret promotes repeated moving contact|one moving finger pets Honker' tests/oddballz/oddballz-world-native-startup.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='withdrawing held Quadrapus from the open funnel|a hatched Quadrapus can act on its stock window-event response' tests/oddballz/oddballz-world-native-startup.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='Quadrapus retains its grown body|returning Quadrapus writes its visit date|returning a named Walret egg unhatched on the next day|a stock egg recalled after midnight|fresh stock playpen applies the opening-day hunger decision|continuing Walret checkpoints|Select Tunes previews the authored Pop Box WAV|Cleanup Playpen (shelves|takes)|retail Walret survives spaced mouse input|stock Lips keeps its hatched age|tray saves retry|page departure saves the active hatched creature|two-finger funnel return lets the next tray slot' tests/oddballz/oddballz-world-native-startup.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='the playpen step|File Exit and its original mnemonics|Options menu mnemonics|left and right arrows switch|an unreadable imported Pop Box song|hiding the playpen saves|a failed hatch date write reports the error' tests/oddballz/oddballz-shell.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='stroking stock Walret plays the authored vocal pose|a second touch resumes stock Walret petting|resuming petting with directed nonzero tilt|a second finger picks up stock Zott during an active coat stroke' tests/oddballz/oddballz-world-native-startup.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='right-grabbing outside stock Walret|a right pickup interrupts stock Walret while it is rolling' tests/oddballz/oddballz-world-native-startup.test.mjs
run_playpen_tests --test-concurrency=1 tests/oddballz/oddballz-egg-info-page.test.mjs tests/oddballz/oddballz-sound-owner-stop.test.mjs tests/oddballz/oddballz-portrait-roster.test.mjs tests/oddballz/oddballz-original-portrait.test.mjs tests/oddballz/oddballz-photo-page.test.mjs tests/oddballz/oddballz-photo-gallery-data.test.mjs
run_playpen_tests tests/oddballz/oddballz-shelf-help-brain.test.mjs tests/oddballz/oddballz-shelf-popup.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='retail Lips Atomic Ball burst|retail Dynaroo swallowing a Lollipop|retail Dynaroo swallowing the Dropper|retail Grinnz reopening the Shelf grows|compound resize distinguishes|Atomic Ball.*drives both authored shape banks' tests/oddballz/oddballz-base-response.test.mjs tests/oddballz/oddballz-emotion-expiry.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='retail Lips camera response 172|camouflage uses the raw pattern' tests/oddballz/oddballz-base-response.test.mjs tests/oddballz/oddballz-draw.test.mjs
run_playpen_tests --test-name-pattern='retail Popup Help reads' tests/oddballz/oddballz-text-tips.test.mjs
python -m unittest tests.oddballz.test_oddballz_food_bundle.FoodBundleTests.test_popup_help_exports_the_shared_egg_block_and_three_program_blocks_for_both_playpens tests.oddballz.test_oddballz_food_bundle.FoodBundleTests.test_stage_contents_exports_grub_jar_action_21_waves tests.oddballz.test_oddballz_food_bundle.FoodBundleTests.test_retail_hatching_recognizes_the_installed_starter_walret_without_its_retail_companion
run_playpen_tests --test-concurrency=1 --test-name-pattern='Spacebar photographs the loose egg|camera stages top-down indexed colours through the same Petz photo writer|older hatch bundles photograph a loose egg with the authored Shelf button' tests/oddballz/oddballz-shelf-camera.test.mjs
run_playpen_tests --test-name-pattern='Help command 108 reads the original WinHelp index|original Help disk identity|retail Help illustrations|Egg Info lazily authenticates|the selected egg introduction reads the requested STB row|secondary timer reads the selected Walret STB' tests/oddballz/oddballz-text-tips.test.mjs
# The source job runs the complete suite with authored resources. Require both original FLH comparisons here.
required_stage_test '^crate tab ignores a dark press and releases without changing the crate while the funnel is open$' '' tests/oddballz/oddballz-food-filmstrip.test.mjs
required_stage_test '^Slime Food flavor covers the authored Grabbed, GrabLoop, Dropped and five PlayLoop sequences$' '' tests/oddballz/oddballz-food-filmstrip.test.mjs
run_playpen_tests --test-concurrency=1 tests/oddballz/oddballz-slime-food.test.mjs tests/oddballz/oddballz-singing.test.mjs tests/oddballz/oddballz-affection.test.mjs tests/oddballz/oddballz-brain-selection.test.mjs tests/oddballz/oddballz-playing.test.mjs
required_stage_test 'retail Pop Box shelf drop plays the selected stock WAV' 'stock Walret explores|stock Walret pursues the cursor|BigMetalBall leaves the stock Shelf|Walret starts playing with BigMetalBall|Walret rides the registered BigMetalBall|releasing a held BigMetalBall beside stock Walret|dropping the held Seismo-Ball directly onto stock Walret|holding an ejected stock Walret eye|touch takes a stock egg from the tray|returning by keyboard cannot take stock Walret|dismissing File over stock Walret|a first touch drag starting in stock Walret|a quick tap just inside the stock Walret tray slot|a touch starting in the stock tray gap|crossing the stock Shelf tab|a shelf Gravitron attracts|stock Walret reacts to the Gravitron|captured Gravitron is swallowed by stock Walret|Toy Options previews change the flying Transformer beam|Toy Options Valence changes a thrown Atomic Ball|stock Zott approaches the shelved Atomic Ball|retail Pop Box shelf drop plays the selected stock WAV|a loose Robo Pogo charged|Walret mounts Robo Pogo|retail Lollipop leaves the shelf|stock Grinnz responds when the player pulls the Lollipop away|the stock Grub Jar runs out and offers the returned Grub again|stock Walret responds to picking up its Lollipop|stock Walret lets go of its Lollipop|retail Walret feeds from the offered Lollipop|retail Robo Pogo follows|stock Walret reacts to the Flavorizer painting its body|retail Dropper paints hatched Walret|retail shelf arrows select a patterned Dropper|retail VIEW picker draws six swatches|modern Honker hatches from slot one|retail Walret finishes the poison swatch reaction'
run_playpen_tests --test-concurrency=1 --test-name-pattern='stock (Zott|Lips) startles when the dropped Pop Box|stock Lips notices a Jar Grub|stock Modvark responds to a swallowed Jar Grub|stock Quadrapus sees a loose Grub disappear|stock 102 plays action 996|sustained Magnet push completes Walret|stock Walret item reaction completes into|stock Walret item reaction turns from the Magnet|a playpen double-click reaches hatched Walret' tests/oddballz/oddballz-world-native-startup.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='stock RDB pointer hatch|selected species Brain starts|world Brain restores only|gathering memory belongs|the hidden Cat and each selected creature start' tests/oddballz/oddballz-world-native-startup.test.mjs
for egg in Norvil Snowbo 102 Skorch Jester; do
  required_stage_test "installed $egg hatches"
done
required_stage_test 'installed Jester sings an original voice sample'
required_stage_test 'stock Zott refuses the offered Liqui-Food tube carrying its original poison flavor'
required_stage_test 'stock Norvil eats Liqui-Food of its favorite flavor'
required_stage_test 'a grown stock Lips eats Liqui-Food of its allergic flavor'
required_stage_test 'a Transformer beam charges the loose stock Robo Pogo on a direct hit'
required_stage_test 'installed mature Snowbo recognizes its own breed'
required_stage_test 'installed Jester hears the loose Pop Box song' 'stock Grinnz restores its coat|returning enlarged stock Grinnz|downloaded Grinnz hatches from tray two|switching Walret and Jester|turning the tray selects Grinnz|installed Jester hears the loose Pop Box song'
for pair in 'JE and GZ' 'SM and NV' 'DA and PF'; do
  required_stage_test "downloaded $pair retain separate funnel saves in fresh playpens"
done
run_playpen_tests --test-concurrency=1 --test-name-pattern='Grinnz and Honker can each be named' tests/oddballz/oddballz-world-native-startup.test.mjs
REQUIRED_NODE_TEST='a free coat stroke rewards Jester' run_playpen_tests --test-concurrency=1 --test-reporter=tap --test-reporter-destination=stdout --test-reporter=./tools/shared/required-node-test.mjs --test-reporter-destination=stderr --test-name-pattern='hatched Walret plays its stock stalking prelude|stock Walret reacts to the charged Robo Pogo|two ordinary Fire releases hit stock Walret|Snow-frozen stock Walret|a free coat stroke rewards Jester|a free coat stroke interrupts a mouth carry|a free coat stroke releases a physical toy from the attacking|the five object-collection activities admit a free coat stroke|GS38 coat contact pushes the creature|a frozen Cat only accepts a left-hand thaw|a held toy blocks the frozen right press|a frozen stock COW form' tests/oddballz/oddballz-world-native-startup.test.mjs tests/oddballz/oddballz-petting-input.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='a one-finger coat stroke interrupts frightened stock Lips|a frightened stock Lips plays its Scary action|a frightened stock Lips walks to the funnel|a frightened stock Lips chooses to fold back|stock Walret emergence aligns a tilted first pose|stock Walret keeps its post-script angles|a stock Walret folding back into its egg realigns|a previously frightened Jester flees|a fearful floor release can enter fleeing|right pickup stops the active Wave|recalling a named Walret from the Incubator|a held stock Honker egg wobbles|right pickup of hatched Walret shows the authored funnel hint|double-clicking the playpen whistles' tests/oddballz/oddballz-world-native-startup.test.mjs tests/oddballz/oddballz-post-dangling.test.mjs tests/oddballz/oddballz-dangling.test.mjs
required_stage_test 'Spacebar previews and saves a naturally hatched stock Walret as the displayed JPEG XL' 'a stock Walret floor egg|stock Walret egg pickup|fresh stock Walret laughs|a physical Egg|retail first hatch plays the egg-local PCM|a gently released Transformer can send stock Lips|a free coat stroke interrupts stock Lips stalking|stock Lips knocks its favorite Transformer|stock Lips catches the loose Transformer|a coat stroke releases the Transformer during stock Lips wrestling|the shelf camera previews and saves|Spacebar previews and saves a naturally hatched stock Walret as the displayed JPEG XL|offering the Slime tube lets stock Walret|picking up the playing Pop Box interrupts stock Walret|dropping the stock Seismo-Ball fires a second visible Snow shot|stock Walret blink receiver closes|stock Walret painted blink receiver|holding the stock Atomic Ball over a hatched Walret|stock Honker keeps the swallowed Atomic Ball when touched|stock Honker spits out the offered Atomic Ball|stock Honker eats the Atomic Ball after the player offers it on the floor|a coat stroke interrupts stock Honker before it swallows|a coat stroke after swallowing keeps the offered Atomic Ball|stock Walret changes shape when its loose Atomic Ball bursts|stock Zott responds to the loose Atomic Ball bursting|a loose Atomic Ball bursts after the player carries stock Lips|stock Lips camouflages its coat|stock Lips reacts to Get Oddballz Info|a shelf photograph prompts a hatched stock|stock Zott reacts to its poison Flavorizer swatch|stock Lips reacts to its favorite Flavorizer swatch|stock Zott returns to idle when a Transformer shot selects response 204|stock Zott reacts when the player returns the Gravitron|stock Quadrapus at the hunger threshold|stock Quadrapus approaches, pounces on and holds Fire|stock Quadrapus throws Fire when the Snow launch reaction|direct eye responses|stock Modvark grooms after the player paints its coat with a neutral Flavorizer swatch|stock Modvark walks to the shelved Pop Box|a free coat stroke interrupts Modvark while it swats a loose Pop Box|stock Modvark continues swatting a loose Pop Box|stock Modvark knocks its favorite Lollipop|dropping the Fire toy by hand hits|reacts to flavor five after hatching|a held region 5 stroke lets stock Walret|retail flavor arrows select the Dropper|Everything restores the ready Grubs|stock Honker notices its missing Jar Grub|stock Skorch snubs Fire when the player lifts it again'
run_playpen_tests --test-concurrency=1 --test-name-pattern='pressing the retail shelf Help button|right-clicking the retail Shelf camera displays Popup Help|two-finger shelf help starting|retail Shelf handle|retail Shelf tab cancels|retail crate tab closes|retail egg tray arrows wrap|retail egg tray profile reopens|saved Grinnz tray becomes an empty spare|suspending a playpen before visibilitychange|stock Grinnz approaches the thrown Shelf|a swatted Shelf slides|the playpen Shelf receives|a settled playpen' tests/oddballz/oddballz-world-native-startup.test.mjs tests/oddballz/oddballz-hands.test.mjs
run_playpen_tests --test-concurrency=1 tests/oddballz/oddballz-big-metal-ball.test.mjs tests/oddballz/oddballz-metal-ball-contacts.test.mjs tests/oddballz/oddballz-sprayed.test.mjs tests/oddballz/oddballz-magnet.test.mjs tests/oddballz/oddballz-magnet-cat.test.mjs
required_stage_test 'the tree: each of the thirteen creatures grows' '' tests/oddballz/oddballz-gaps-growth-ladder.test.mjs
required_stage_test 'the tree: the favourite, poison and allergic flavour of each of the thirteen creatures' '' tests/oddballz/oddballz-food-preferences.test.mjs
required_stage_test 'the tree: flavours 1 to 16 are the palette ramps' '' tests/oddballz/oddballz-food-preferences.test.mjs
required_stage_test '^original egg INI maps the shipped resource labels and decodes the ANSI name$' '' tests/oddballz/oddballz-egg-profile-retail-labels.test.mjs
run_playpen_tests --test-concurrency=1 tests/oddballz/oddballz-toy-options-page.test.mjs tests/oddballz/oddballz-atomic-ball.test.mjs tests/oddballz/oddballz-stage-contents.test.mjs tests/oddballz/oddballz-pop-box.test.mjs tests/oddballz/oddballz-pop-box-library.test.mjs tests/oddballz/oddballz-robo-pogo.test.mjs tests/oddballz/oddballz-dropper.test.mjs tests/oddballz/oddballz-flavor-picker.test.mjs tests/oddballz/oddballz-lollipop-approach.test.mjs tests/oddballz/oddballz-lollipop-geometry.test.mjs tests/oddballz/oddballz-tongue-draw.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='attachment paints the filmstrip|attachment draws at its own rectangle|an attached Pop Box' tests/oddballz/oddballz-food-drawing.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='retail Egg Info poses use the adult|advertised Jester loads only|retail Egg Info introductory cards|retail Startup Screens resolve the authored page order|creature lines convert each stored x87 length|the tree: HAIR10|paint preview|Flavorizer catalogue|checks a bounded group of animation hashes|hatching consumes the startup clock seed|hatching decodes the shared MASTER text|two installed eggs can resolve the same texture basename|102 and Skorch load both authored parents|Jester loads the selected original header' tests/oddballz/oddballz-raster.test.mjs tests/oddballz/oddballz-egg-sources.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='overlapping background selections|Playpen Background retries a failed save|implicit Playpen Background retry preserves|late failed Playpen Background submission|Playpen Background can keep a missing preference|slow Playpen Background requests|retail Playpen Background previews stock bitmaps|Flavorizer sounds share|a damaged Magnet cue is reported|the four installed Pop Box tunes load together|Shelf toy WAV reads overlap|individually available Shelf sounds share a startup read group|mounted playpen samples its startup seed|mounted playpen offers an explicit retail recovery|mounted older playpen names|full playpen roster needs|playpen draws while milestone status|Walret paw sounds|Play Sound Effects gates the stock Shelf Wave|Shelf tab plays|turning the egg tray plays|Robo Pogo loads all seven|Pop Box stop cue|Pop Box plays installed|two nearby secondary taps|a resting third finger cannot keep a carried creature|an interrupted or moved secondary tap|hiding the playpen clears its touch claim|canceling the pen that owns the stage grip|canceling a hardware mouse releases its stage grip|desktop window move|Shift paint follows|a modal mouseup releases the stage-owned button|modeless Oddballz Help isolates|controls in the photo preview and Toy Options|opening the naming dialog after a two-finger release|packed stage colours|touch-only startup keeps the native hand state|mounted native-scale hand|a playpen frame or resize failure|an idle stage updates its public tick|mounted playpen (reuses one ImageData|remaps a held touch|uploads the changed shelf pixel)' tests/oddballz/oddballz-frame-buffer.test.mjs tests/oddballz/oddballz-cursor-sprite.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='chasing the Gravitron redirects stored owners|chasing (Fire|the Flavorizer|the Slime Tube|the Lollipop)|a successful chase catch detaches the empty hand|Pop Box|moving navigation search samples its gaze rectangle|approach search follows the moving hand|navigation search leave resets head cock|holding the (Fire|Atomic Ball) consumes|holding Fire plays|holding the (Lollipop|Seismo Ball)|dispatches held (Lollipop|Seismo Ball)|carries the held (Fire|Lollipop|Seismo Ball)|carrying the Fire retains|Snow slows the Atomic Ball' tests/oddballz/oddballz-attacking.test.mjs tests/oddballz/oddballz-target-action-setup.test.mjs tests/oddballz/oddballz-snow-collision.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='shared creature recordings start four|all thirteen original egg tables play|all thirteen selected Cat tables resolve Scary roars|stock Gravitron Cat sounds|stock held Lollipop contact|stock Grub jar action 21|stock dangling eye action 21|freezing plays the original Wave|tray voice scheduling|tray registration clears|Grinnz tray slot 218' tests/oddballz/oddballz-cat-sound.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='Lollipop eating|Lollipop begging|suckling|held Lollipop cue|a winning Lollipop pickup or regrab|a mature Cat declines|Robo Pogo hit 139|Fire events 140 and 142|the alternate toy approach sends each physical target|Slime Food response 194|Slime Food shelf pickup and distant drop|stopping the Pop Box only interrupts local 79|stock Zott Transformer event 63 can clear|stock Lips light event 161|stock Skorch Fire event 140 finishes the interrupted action|camera event 9 samples|Robo Pogo response 198|LightSwitch response (226|227|228)|Walret Robo Pogo response 183' tests/oddballz/oddballz-food-reaction-globals.test.mjs tests/oddballz/oddballz-event-toy-targets.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='stock Quadrapus hunger response 202|Cat startup hunger consumes|stock Pop Box song response 251|shipped egg event rows reference each recovered action-only response|action-only response dispatch preserves gaze and sliders|response 231 tracks its source|retail Lips Shelf Info response 243|missing OddLove response 244 accepts resistance equality|both Lips Pop Box spring responses|returning hatch response 230 selects the edition-specific action|stock Zott Pop Box response 182|Lollipop pickup response 192 adjusts|Lollipop response 196 interrupts|Pop Box pickup response 197|Dropper favorite and poison|negative reinforcement|Seismo-Ball hit response 92|ejected eye walking holds its original ball point|walking eyes publish the left and right Ballz points|a loose eye disappears through its return animation|releasing either dangling eye inside the upper Cat margin|stock eye return requests the absent EY_SND cue|window events clear the current script' tests/oddballz/oddballz-event-toy-targets.test.mjs tests/oddballz/oddballz-cat-sliders.test.mjs tests/oddballz/oddballz-emotion-expiry.test.mjs tests/oddballz/oddballz-food-owner.test.mjs
run_playpen_tests --test-concurrency=1 --test-name-pattern='retail Slime paints|stock Particle displays each directional Quark|a ray scatters a free Egg, Atomic Ball|released Snow overlapping the Atomic Ball|Transformer contact opens a closed Pop Box|released Snow resets the Pop Box' tests/oddballz/oddballz-playpen-grub-jar.test.mjs
flush_stage_tests
# The bundle the tree writes (python -m tools.oddballz.assets bundle), read by the page's code. Without the tree or a
# Python these tests skip, as in the source job, so here none of them may skip.
ODDBALLZ_TEST_PYTHON="${ODDBALLZ_TEST_PYTHON:-$(command -v python)}" REQUIRED_NODE_TEST="the tree's bundle" REQUIRED_NODE_TEST_NO_SKIPS=1 \
  run_playpen_tests --test-concurrency=1 \
  --test-reporter=tap --test-reporter-destination=stdout \
  --test-reporter=./tools/shared/required-node-test.mjs --test-reporter-destination=stderr \
  --test-name-pattern="the tree's bundle" tests/oddballz/oddballz-playpen.test.mjs
if (( playpen_failures )); then
  printf '%d Oddballz test selections failed.\n' "$playpen_failures"
  return 1
fi
