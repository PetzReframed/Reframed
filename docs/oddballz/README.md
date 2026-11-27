# Oddballz

[Documentation](../README.md)

Oddballz (PF.Magic, 1996), the second game beside Petz 5, ported from the original program and files. The former page `oddballz.md` was split by subject into this folder; its section names are unchanged.

What is verified, check by check, is in the testing folder: [chooser and page](testing/page-and-chooser.md), [components](testing/components.md) and [several creatures](testing/several-creatures.md).

| Page | Contents |
| --- | --- |
| [Oddballz: scope and assets](scope-and-assets.md) | What the Oddballz port covers, the original disk and what is imported from it, the downloadable eggs, the `resources/oddballz/` tree, and how it is imported, verified and rebuilt. |
| [Oddballz: formats and the bundle](formats-and-bundle.md) | The file formats of Oddballz and how they relate to Petz 5's, and the bundle the page loads. |
| [Oddballz: the page and what it stores](page-and-storage.md) | The game chooser, the Oddballz page with its dialogs and Welcome page, Local Files, backup and restore, what is kept between visits and browser support. |
| [Oddballz: the playpen and the creature](playpen-and-creature-drawing.md) | The playpen drawn over the window, how the program draws a creature and how its scripts animate it. |
| [Oddballz: hatching, hands and behaviour](creature-behaviour.md) | Hatching, the hand, and how creatures respond: the individual responses that were read from the original program, transformation coats and natural play. |
| [Oddballz: the camera and the Pop Box](camera-and-pop-box.md) | What the camera and gallery share with Petz 5, the Photo window, postcards, and the Pop Box panel. |
| [Oddballz: sound](sound.md) | The original sound model, a defect in its sound-start cache, and how the playpen loads sounds. |
| [Oddballz: several creatures out](several-creatures-out.md) | A port addition that lets several creatures be out together: the units, the page, how creatures notice each other, OddLove and egg copies; and copies of the Shelf's toys, with several Pop Boxes. |
| [Oddballz: state of the work and verification limits](milestones-and-limits.md) | The state of each part of the port, the creature's state table, individual behaviours that were verified, and the limits of what was verified. |
| [Oddballz playpen cost](playpen-cost.md) | What an update, a drawing and a paint of the Oddballz playpen cost in the browser with one to twenty creatures out, and the exact changes that cut them: kept ready texture pixels, bit counts without strings, rows written at once and a paint that passes unchanged pixels four at a time. |

## Bugs

Defects of the original game and of this port in this area, one page each: `bugs/original/` and `bugs/port/`.

### Original

| Bug | Summary |
| --- | --- |
| [A failed sound start writes past the sound cache](bugs/original/failed-sound-start-writes-past-the-cache.md) | A failed sample start writes the retirement flag past the cache. |

### Port

| Bug | Summary |
| --- | --- |
| [A returning Honker's calendar response stopped the game](bugs/port/returning-honkers-calendar-response-stopped-the-game.md) | Response 238 to calendar event 169 stopped the game. |
| [A hatchling could overlook a loose Grub](bugs/port/hatchling-overlooked-loose-grub.md) | A previous visitor's food reaction could suppress the incoming creature's first loose-Grub check. |
| [Walking to the funnel blocked coat strokes](bugs/port/walking-to-funnel-blocked-coat-strokes.md) | The hand could stroke an emerging Oddball but could not interrupt its walk back to the Incubator. |
| [A hatchling missed hand waves and shaking](bugs/port/hatchling-missed-hand-waves-and-shaking.md) | In a playpen without Grub and eye sprites, a hatchling ignored a wave and a dangling creature ignored shaking. |
| [The walk back to the Incubator lacked a destination](bugs/port/compact-playpen-missing-walking-point.md) | A hatchling asked to walk to the funnel could stop a playpen that loaded the creature without the shelf toys. |
| [A narrower playpen stranded an idle hatchling](bugs/port/narrower-playpen-stranded-idle-hatchling.md) | An idle hatchling outside the new right edge continued playing its idle action instead of starting to walk back. |
| [Compact egg voices without Shelf recordings](bugs/port/compact-egg-only-whistles.md) | A playpen with egg voice data but no Shelf sound group could fail while initializing creature audio. |
| [Compact hatchlings skipped periodic fear](bugs/port/compact-hatchling-periodic-fear.md) | A compact playpen without Snow also disabled the creature’s independent calendar and slider reactions. |
| [Missing OddLove partner with no tip box](bugs/port/compact-missing-oddlove-tip.md) | A compact playpen could stop during the mature hatchling’s missing-partner reaction. |
| [Compact Incubator tab](bugs/port/compact-incubator-tab.md) | The compact Shelf could display tab artwork but kept the egg crate permanently open. |
| [Picking up an egg on the moving compact Shelf](bugs/port/compact-moving-egg-pickup.md) | Between paints, a click on the displayed egg could miss as the Incubator coasted past. |
| [Compact Shelf window-size button](bugs/port/compact-shelf-window-size.md) | The compact playpen ignored the full-screen button even with all four button frames available. |
| [Compact Shelf Help and Egg Info](bugs/port/compact-shelf-help-and-egg-info.md) | The two buttons could not open their installed pages in a compact playpen. |
| [Directed wall exploration stopped at idle](bugs/port/compact-playpen-missed-directed-wall-exploration.md) | A compact playpen accepted Brain response 204 but skipped the hatchling's wall action. |
| [A hatchling could not finish its jump through the moved funnel](bugs/port/compact-playpen-moved-funnel-return.md) | A compact playpen skipped Shelf dragging and assumed a sound table was available during the return jump. |
| [The compact Incubator gave no refusal sound](bugs/port/compact-incubator-refusal-sound.md) | Clicking an empty cell or trying to take one more egg at capacity stayed silent even when the playpen carried the recording. |
| [Loose eggs retained a temporary pickup rectangle](bugs/port/loose-egg-retained-pickup-rectangle.md) | A loose egg kept its temporary hit area after the playpen finished sampling the buttons. |
| [Two first returns could lose a naming prompt](bugs/port/simultaneous-first-returns-lost-a-naming-prompt.md) | Two eggs returning during one update could consume both first-visit flags and show only the last naming prompt. |
| [Idle's scan stopped the game when sprite type 33 answered nothing](bugs/port/idle-scan-stopped-when-type-33-answered-nothing.md) | The scan read the holder of an empty answer. |
| [Window reactions ignored coat strokes](bugs/port/window-reactions-ignored-coat-strokes.md) | The petting receiver skipped creatures in global state 20. |
| [A shared funnel could take a creature released on the floor](bugs/port/shared-funnel-took-a-creature-from-the-floor.md) | Another unit's return could carry a distant creature into the funnel. |
| [A swallowed Gravitron did not pull loose toys](bugs/port/swallowed-gravitron-did-not-pull-toys.md) | While the creature owned the Gravitron, the toy's field could not move loose playpen objects. |
| [How To Order was missing from Help when enabled](bugs/port/how-to-order-missing-from-help.md) | A second deployment policy hid the retail ordering command after the game enabled it. |
| [Spitting out a Gravitron could move the player’s toy](bugs/port/spitting-out-gravitron-moved-the-player-toy.md) | The spit cue could move another Gravitron and leave the swallowed toy hidden. |
| [Swallowed Gravitron play blocked coat strokes](bugs/port/swallowed-gravitron-blocked-coat-strokes.md) | The creature ignored a free hand touching exposed coat during swallowed Gravitron play. |
| [A bare-hand snag blocked coat strokes](bugs/port/bare-hand-snags-blocked-coat-strokes.md) | Pressing exposed coat while the creature held the bare hand could leave it hanging. |
| [Recovering a detached eye blocked coat strokes](bugs/port/eye-recovery-blocked-coat-strokes.md) | A free hand could not interrupt the creature while it held or restored a captured eye. |
| [Handling a released Slime Tube blocked coat strokes](bugs/port/released-slime-tube-blocked-coat-strokes.md) | The creature ignored a free hand while it took the released tube. |
| [Some attacking phases blocked coat strokes](bugs/port/attack-phase-gates-blocked-coat-strokes.md) | A per-phase filter skipped the shared attacking coat-contact rule. |
| [A presented Jar Grub could fail to delay coat input](bugs/port/presented-grub-missed-coat-gate.md) | The Cat used the wrong Food state to decide whether the Grub was hidden. |
| [A favorite Grub could miss its greeting](bugs/port/presented-favorite-grub-missed-greeting.md) | The creature could skip action 925 while its favorite Grub was visible at the Jar. |
| [The Cat could miss its favorite Grub at the Jar](bugs/port/presented-grub-missed-food-poll.md) | The food poll could skip a Grub while it was visible and presenting. |
| [Lining up with a dropped Locopop blocked coat strokes](bugs/port/dropped-locopop-alignment-blocked-coat-strokes.md) | An Oddball could ignore a stroke while it lined up for the first floor lick. |
| [Active Oddballz missed their periodic overlays](bugs/port/periodic-cat-animation-layer-missing.md) | The third animation layer skipped the original timer and its shared random draws. |
| [Hatching could retain reversed head tracking](bugs/port/egg-hatch-inherited-reversed-gaze.md) | The new creature could look away from its next target. |
| [Hatching could retain the previous walking target](bugs/port/egg-hatch-retained-walking-target.md) | The walking target and waypoint were carried into the next visit. |
| [A replacement touch could cancel a creature’s funnel release](bugs/port/quick-touch-regrab-cancelled-funnel-release.md) | A new second-finger press could arrive before the original two-sample release completed. |
| [A stationary touch could lift a creature through Help](bugs/port/stationary-touch-lift-through-help.md) | The hold timer could generate a playpen press after an article covered the finger. |
| [The hand could return to rest before the hatch response](bugs/port/cat-input-update-order.md) | The Cat’s hand, Brain, Gravitron and food updates ran in a different order. |
