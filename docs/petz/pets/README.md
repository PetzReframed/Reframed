# Pets

[Documentation](../../README.md) | [Petz 5](../README.md)

These pages describe how pets choose what to do, respond to the player and each other, learn tricks and raise a litter. They also cover adoption and behaviour introduced by the port.

| Page | Contents |
| --- | --- |
| [Stock breed appearance](breed-appearance.md) | Corrected coat textures, markings and inheritance for the five additional cat breeds. |
| [Adoption](adoption.md) | The Adoption Center and the adoption workflow: preview pets, slot messages, clothed breeds, the breed list, name suggestions, the starter toy and the Happy Pet Certificate. |
| [Affinity Goals](affinity.md) | A port addition in Behavior Options: a goal for two buddies of each kind (dogs play chase, cats groom, pigs root, bunnies nap, horses groom withers), and the rules for same-sex pairs, pairs of two kinds, courtship in a family, relationships that change and courtship that lasts. The page also describes the original relationship system they change. |
| [Native behavior-trait values](behavior-traits.md) | Trait tables, needs-related reads, modifiers, associations, relationships and saved behaviour data. |
| [Breeding, birth and litters](breeding-and-litters.md) | Mating, pregnancy, birth and the family: sleep and nesting, the child copy, how offspring appearance and traits are mixed, the Hart, the birth announcement and the Nursery. |
| [Carrying, calling and hand-feeding](carrying-calling-feeding.md) | What the original program does when the player picks a pet up, calls it or feeds it from the hand, and how the port routes those inputs. |
| [Cats eat fish from bowls](cats-eat-fish.md) | An optional rule for hungry, very lively cats, the contained fish's return and the stored setting. |
| [Cats eat mice](cats-eat-mice.md) | An optional port addition, off by default, in which a cat that catches the Mouse eats it. The page states the rule, the original routines it attaches to and its limits. |
| [Cursor goals and reactions](cursor-goals.md) | Goals and plans that involve the player's cursor: cursor events, loneliness and affection, following, and the eye-contact plans. |
| [Goals and goal selection](goals.md) | How a pet chooses what to do: the goal-selection tables and filters, the veto of Behavior Options, the CatMoment state, and individual goals whose selection or execution needed separate work. |
| [Horses](horses.md) | Port addition adding `.horse` (`Horsez`): `[Species] 3`, dynamic Verlet mane/forelock/tail hair physics, equine animations and sounds, herbivore diet, the Horsez Behavior Options tab, `Mustang.horse`, coat variants and foal genetics. |
| [Learning, preferences and willingness](learning-and-preferences.md) | What a pet learns from play and how that feeds later choices: reinforcement and association strength, learned sprite preference, the tug candidate filter, willingness gates, relationship memory and food acceptance. |
| [Luring a mouse](lure-mouse.md) | How a cat comes to choose the lureMouse goal by itself: the searches that can offer it, its filter, the goals that compete with it, what the room needs and how long a typical wait is. |
| [More pets out](more-pets-out.md) | A port addition that lets more than two pets be out at once (`PETZ_MAX_PETS`): what the original two slots assume, what the port changes and how the interface shows it. |
| [Neglect, running away and growing up](neglect-and-growing-up.md) | The original neglect rules, the Petz Care Alert and running away, with the port's optional protection, the neglect cheats and growing up while the game is closed. |
| [Pets with each other](peers.md) | Social approach, peer reactions and associations, grooming, gifts, cat fights, flirting and the periodic relationship update between two pets. |
| [Pet states](pet-states.md) | Coverage of the original pet state machine: which states are dispatched, and the behaviour of individual states such as eating, tossing, nipping, being thrown or held, fetching and swatting. |
| [Petting and the cursor](petting-and-cursor.md) | The original petting system: the contact input boundary, cursor commands and their cleanup, the pulled pointer, petting through the shared world and spraying with the bottles. |
| [Pigs and bunnies](pigs-and-bunnies.md) | Port additions that make pigs and bunnies adoptable: where their resources come from, their appearance variants and the bunny coats. |
| [Plans](plans.md) | The original plans that carry out a goal, described plan by plan with the routine addresses, the states they push and the port's coverage. |
| [Trick training](trick-training.md) | How tricks are taught and performed: the trick bodies, the perform plans, how a training session starts and which routine inserts the training goal. |
| [Tug, pickup and swat plans](tug-plans.md) | How a tug script targets a sprite and steers the pet, what counts as completion of a step and of the plan, and the native tug, pickup and swat acquisition plans. |

## Bugs

For defects across all Petz 5 systems, see the [original-game bug index](../original-game/README.md#bugs-of-the-original-game).

### Original

| Bug | Summary |
| --- | --- |
| [Stock cat coats use inconsistent texture and inheritance definitions](bugs/original/stock-cat-coat-definitions.md) | Some original cat breeds have coat definitions that disagree with their visible markings or inheritance roles. |
| [Releasing a pet shifts its body before choosing the landing](bugs/original/release-shifts-the-body-before-the-landing.md) | State9's release branch skips the scruff alignment, so a released pet can take a longer landing. |
| [Grounded releases can select an airborne landing sequence](bugs/original/grounded-release-selects-an-airborne-landing.md) | State10 measures nearness to the ground from the screen bottom, not from the floor. |
| [Manually edited odd eyes lose their pair during inheritance](bugs/original/odd-eyes-lose-their-pair-in-inheritance.md) | Inheritance copies one iris colour to both eyes, so edited odd eyes are not inherited as a pair. |
| [A litter that becomes due in the room goes to an empty Nursery](bugs/original/litter-due-in-a-room-goes-to-an-empty-nursery.md) | A litter that falls due while the mother is out leads to an empty Nursery. |
| [A grown litter called in another room goes to an empty Nursery](bugs/original/grown-litter-called-in-another-room-goes-to-an-empty-nursery.md) | Calling a parent out in another room when its young have grown up still switches to an empty Nursery. |
| [Automatic nesting and put-to-bed searches use an empty candidate list](bugs/original/nesting-and-put-to-bed-search-an-empty-list.md) | The nesting and put-to-bed filters pass an empty candidate list, so automatic searches fail. |
| [Forgetting a sprite corrupts association indexes](bugs/original/forgetting-a-sprite-corrupts-association-indexes.md) | Moving a departed peer's associations to the anonymous key corrupts the index list. |
| [Child creation discards an allocated ancestry copy](bugs/original/child-creation-leaks-an-ancestry-copy.md) | Every new child leaks a discarded 52-byte ancestry copy. |
| [Pregnant PetzInfo teardown leaks unborn appearance owners](bugs/original/pregnant-pet-teardown-leaks-unborn-appearances.md) | Destroying a pregnant pet's record leaks the unborn offspring appearances. |
| [Birth abandons the copied pregnancy owners](bugs/original/birth-abandons-the-pregnancy-owners.md) | After a birth the pregnancy's genome, ancestry and appearances stay allocated. |
| [Plan 24 sorts the pet behind the bowl before it docks](bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md) | Plan 24 draws the pet behind the bowl before it docks, so the bowl's physics shoves the bowl. |
| [Healthy Treats cannot start trick training](bugs/original/healthy-treats-cannot-start-trick-training.md) | No Healthy treat passes the training predicate, although the tips promise tricks for them. |
| [A sex byte other than 0 or 1 pairs with both sexes](bugs/original/sex-byte-other-than-0-or-1-pairs-with-both-sexes.md) | A sex byte other than 0 or 1 courts and mates with both sexes. |
| [Sunbathing ignores which rectangle it picked](bugs/original/sunbathing-ignores-the-rectangle-it-picked.md) | Plan 95 overwrites the random rectangle index it drew. |
| [Throwing a pet reads garbage first](bugs/original/throwing-a-pet-reads-garbage-first.md) | State 65 reads an uninitialized floor point before its first script. |
| [The announcement button disappears for good](bugs/original/announcement-button-disappears-for-good.md) | The Hart's announcement button stays hidden after the first announcement. |
| [A newborn's two sex flags can differ until reload](bugs/original/newborn-sex-flags-differ-until-reload.md) | A second sex draw changes PetzInfo but not the ancestry. |
| [The pet name is filtered only while typing](bugs/original/pet-name-filtered-only-while-typing.md) | A pasted pet name bypasses the filter of file-name characters. |
| [Pick A Pet pauses the breed folders](bugs/original/pick-a-pet-leaves-the-breed-folders-paused.md) | Closing Pick A Pet without a choice leaves the breed folder watchers paused (inferred). |
| [The distant dog script is missing](bugs/original/distant-dog-script-is-missing.md) | The distant-barking goal loads a script no shipped file contains. |
| [A catch beside the Case can miss the toy](bugs/original/a-catch-beside-the-case-can-miss-the-toy.md) | Beside the Case, the attach routine's Case rule refuses many catches of the toss game. |
| [Petting a newborn without its mother in the room crashes the game](bugs/original/petting-a-newborn-without-a-mother-crashes.md) | ILoveYouMom dereferences a null mother pointer when no room pet matches +4902. |

### Port

| Bug | Summary |
| --- | --- |
| [A fighting pet disappeared](bugs/port/a-fighting-pet-disappeared.md) | Combat moved one pet into its partner without setting its drawing attachment. |
| [Social goals ignored the partner relationship requirement](bugs/port/social-goals-ignored-the-partner-relationship.md) | The minimum relationship type was read from the wrong word, so nearly any pair could flirt. The port now reads the correct word. |
| [Earning the Happy Pet Certificate stopped the game](bugs/port/earning-the-certificate-stopped-the-game.md) | Before the dialog was ported, earning the certificate stopped the game. |
| [Releasing a pet into a basket stopped the game](bugs/port/releasing-a-pet-into-a-basket-stopped-the-game.md) | The dropped states did not route SetDrawPoint, which basket types 2 and 3 call. |
| [Opening the Family Room window with a pet out stopped the game](bugs/port/opening-the-family-room-window-stopped-the-game.md) | The pet event dispatch answered GetLove only for a few classes. |
| [A catch attachment stopped the game at an unimplemented hook](bugs/port/pickup-attachment-stopped-at-an-unimplemented-hook.md) | The attachment test asked an unimplemented hook for a pet target's state. |
| [A thrown pet with the Case in its room stopped the game](bugs/port/thrown-pet-near-the-case-stopped-the-game.md) | The Case z-sort did not route +21c for a pet in state 65. |
| [Two dogs playing catch stopped the game](bugs/port/two-dogs-playing-catch-stopped-the-game.md) | The toss, nip and catch-attachment states read a pet's state machine through a slot that holds its table, and the catch had no +274 route for balls and starter toys. The port corrects both errors. |
| [Petting a pet in the Adoption Center stopped the game](bugs/port/petting-in-the-adoption-center-stopped-the-game.md) | The petting cast had no answer for the Adoption Center's Area. |
| [Petting a pet in a basket stopped the game](bugs/port/petting-a-pet-in-a-basket-stopped-the-game.md) | The petting cast had no route for a pet whose Host is a toy's. |
| [A dog swapping its toy for a stick or a bone stopped the game](bugs/port/dog-swapping-a-toy-stopped-the-game.md) | Plan 97's router had no route for the old toy's deletion. |
| [The first world update after a conception stopped the game](bugs/port/first-update-after-a-conception-stopped-the-game.md) | The Hart Host had no world-update route, so a conception stopped the game. |
| [Dropping a pet stopped the game at bounce docking](bugs/port/dropping-a-pet-stopped-at-bounce-docking.md) | StateDropped's +954 had no route, so dropping a pet stopped the game. |
| [Calling a pet never fired](bugs/port/calling-a-pet-never-fired.md) | The Shell projection lacked the double-click byte, so a call never fired. |
| [Releasing a cat over a ledge or a basket stopped the game](bugs/port/release-over-a-ledge-or-basket-stopped-the-game.md) | States 49 and 17 were not ported, so such a release stopped the game. |
| [Baskets built from their modules were never found](bugs/port/baskets-built-from-modules-were-never-found.md) | Module-built baskets answered the basket query false. |
| [Every breed used the base eye-target body](bugs/port/every-breed-used-the-base-eye-target-body.md) | The base EyesNormal body was used for breeds that override it. |
| [The first fearful spray stopped the game](bugs/port/first-fearful-spray-stopped-the-game.md) | The fear and shame emotions and Pet +370 had no port. |
| [Petting a newborn stopped the game](bugs/port/petting-a-newborn-stopped-the-game.md) | The port treated ILoveYouMom at Pet +988 as a sound. |
| [A pig's emotion update stopped the game](bugs/port/pig-emotion-update-stopped-the-game.md) | The pig's emotion update had a frame of 0xf4 bytes instead of 0xf8. |
| [A due litter with the Hart still in the room stopped the game](bugs/port/hart-at-the-area-exit-stopped-the-game.md) | The Area exit did not treat the Hart like the other plain actors. |
| [The basket goal's filter stopped the game on a mouse](bugs/port/basket-goal-filter-stopped-on-a-mouse.md) | The goal target-class queries had no answer for a MouseSprite. |
| [A sleepy pet stopped the game in locomotion state 4](bugs/port/sleepy-pet-stopped-the-locomotion-state.md) | Locomotion state 4 lacked its asleep branch. |
| [A pig or bunny mother with a saved litter stopped the game after a restart](bugs/port/saved-pig-or-bunny-litter-stopped-the-game.md) | A saved kit's descriptor path named a breed file that had moved. |
| [Locomotion state 4 stopped at an unported branch](bugs/port/locomotion-state-4-stopped-at-an-unported-branch.md) | State 4's action-20 branch for a timid pet was not ported. |
| [A dog looking for something to bury stopped the game](bugs/port/dog-looking-for-something-to-bury-stopped-the-game.md) | FindBuryToy was not ported. |
| [A dog given an event with a target stopped the game in the bury filter](bugs/port/watered-dog-stopped-the-game-in-the-bury-filter.md) | The bury filter sent two slots to a router that does not answer them. |
| [A cat's lureMouse goal outside the Family Room stopped the game](bugs/port/lure-mouse-goal-outside-the-family-room-stopped-the-game.md) | The lure-mouse helpers knew only a few rooms. |
| [A mother changing area with her newborn stopped the game](bugs/port/mother-changing-area-with-her-newborn-stopped-the-game.md) | CarryBaby's attachment slots and the carry goal were not routed. |
| [A dog's wantAttention plan stopped the game](bugs/port/want-attention-plan-stopped-the-game.md) | Plan 107 wantAttention was not routed. |
| [A dog's custom locomotion stopped the game](bugs/port/dog-custom-locomotion-stopped-the-game.md) | Dogs' custom locomotion and its three slots were missing. |
| [Long stroking stopped the game](bugs/port/long-stroking-stopped-the-game.md) | CanGoToSleepAfterPetting was missing. |
| [Two pet slots of watchObject and StalkAttackSprite stopped the game](bugs/port/watch-object-and-stalk-attack-slots-stopped-the-game.md) | Pet +364 and +710 had no routes. |
| [A fault inside GoalToken destroyed its argument references twice](bugs/port/goal-token-arguments-were-destroyed-twice.md) | Callers destroyed GoalToken's argument references again after a fault. |
| [The distant dog's bark stopped the game in the Back Yard](bugs/port/distant-dog-bark-stopped-the-game.md) | The bark filter's MapTraitToRange went down unrouted chains. |
| [A cold pet stopped the game](bugs/port/a-cold-pet-stopped-the-game.md) | ActCold's MapTraitToRange went down unrouted chains. |
| [A stronger goal over an Enchanted Box goal stopped the game](bugs/port/stronger-goal-over-an-enchanted-box-goal-stopped-the-game.md) | The box's goal descriptors hid the bytes AddGoal reads. |
| [A pet picking up at the Enchanted Box or Haunted Box stopped the game](bugs/port/picking-up-at-the-enchanted-or-haunted-box-stopped-the-game.md) | The pickup states had no route for the two box classes. |
| [Catching a fetched toy stopped the game](bugs/port/catching-a-fetched-toy-stopped-the-game.md) | State 20 had no route for a ball's or Flying Disk's +274. |
| [A cat catching the Mouse while pouncing stopped the game](bugs/port/cat-catching-the-mouse-while-pouncing-stopped-the-game.md) | The bounce-dock router lacked the Mouse table. |
| [Drawing a caught Mouse stopped the game](bugs/port/drawing-a-caught-mouse-stopped-the-game.md) | The +70 drawing router lacked the Mouse table. |
| [A biorhythm event in the Adoption Center stopped the game](bugs/port/biorhythm-event-in-the-adoption-center-stopped-the-game.md) | The biorhythm router lacked +790. |
| [State 10 skipped the final cat landing roll](bugs/port/state-10-skipped-the-final-cat-landing-roll.md) | An else-if skipped the original fallthrough. |
| [A pig nosing the Enchanted Box stopped the game](bugs/port/a-pig-nosing-the-enchanted-box-stopped-the-game.md) | The action-state dispatcher lacked the boxes' speed and angle. |
| [A failed dance frame load raised an error instead of failing quietly](bugs/port/failed-dance-frame-load-raised-an-error.md) | The half-built frame node's library went to the XMemory destructor. |
| [Deleting a newborn its mother carried stopped the game](bugs/port/deleting-a-carried-newborn-stopped-the-game.md) | A pet in its destructor was sent to its breed module. The port now calls the shared routines from the original executable. |
| [A family file with an empty child slot stopped the start](bugs/port/a-family-file-with-an-empty-child-slot-stopped-the-start.md) | A litter restored in part left fewer saved children than its count, and the reader took the tail for a child. |
| [Pet icons crossed the button edge](bugs/port/adoption-button-icons.md) | Adoption Center pet icons carried a built-in inset that pushed them past the button edge. |
| [Imported bunnies and pigs could fail to come out of the Case](bugs/port/imported-breed-path.md) | Imported bunnies and pigs could appear in the Case and then report a missing breed file on selection. |
| [An interaction between pets could stop the game](bugs/port/peer-action-reset.md) | State 1 stopped at animation event 18 during a peer interaction. |
| [Phone certificates and the heart announcement could be cut off](bugs/port/phone-certificates.md) | The enlarged Adoption Pledge and heart announcement could clip inside the phone scrolling panel. |
| [Approaching the Tug Toy stopped the game](bugs/port/tug-toy-mouth-distance.md) | Measuring mouth distance to the Tug Toy hit an unrouted native path. |
