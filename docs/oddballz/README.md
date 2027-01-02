# Oddballz

[Documentation](../README.md)

PF.Magic released Oddballz in 1996. Reframed rebuilds its playpen, creatures and toys from the original program and game files.

For test coverage, see the [testing overview](testing/README.md), [tests](testing/tests.md), [page checks](testing/page-and-chooser.md), [creature and playpen components](testing/components.md) and [play with several creatures](testing/several-creatures.md).

| Page | Contents |
| --- | --- |
| [Oddballz: scope and assets](scope-and-assets.md) | Port scope, assets from the original disk, downloadable eggs and how to import, verify and rebuild `resources/oddballz/`. |
| [Oddballz: formats and the bundle](formats-and-bundle.md) | Oddballz file formats, their relationship to Petz 5 formats and the bundle the browser loads. |
| [Oddballz: the page and its dialogs](page-and-dialogs.md) | Phone views, game selection, the Oddballz page, menus, dialogs, the Welcome page, Help, reports, Online Options and browser support. |
| [Oddballz: storage, Local Files and backups](storage.md) | Desktop egg profiles, File Manager (Songs, Egg Profiles, Palettes, Skinz and Toyz), backups, files for the original game and persistent storage. |
| [Oddballz: the playpen and the creature](playpen-and-creature-drawing.md) | How the game draws the playpen and its creatures, and how scripts animate them. |
| [Oddballz: hatching, hands and behaviour](creature-behaviour.md) | Hatching, hand interactions, creature responses from the original program, the creatures' food preferences, transformation coats and natural play. |
| [Oddballz: the camera and the Pop Box](camera-and-pop-box.md) | Camera and gallery features shared with Petz 5, the Photo window, postcards and the Pop Box panel. |
| [Oddballz: sound](sound.md) | The original sound model, a defect in its sound-start cache, and how the playpen loads sounds. |
| [Oddballz: several creatures out](several-creatures-out.md) | How the port runs several creatures in one playpen, including how they notice each other, OddLove, egg copies and duplicate Shelf toys and Pop Boxes. |
| [Oddballz: state of the work and verification limits](milestones-and-limits.md) | Implementation status by feature, the creature state table and the evidence for individual behaviours. |
| [Oddballz playpen cost](playpen-cost.md) | Browser timings for updates, drawing and painting with one to twenty creatures. The page measures the effects of caching texture pixels, counting bits directly, writing whole rows and copying four unchanged pixels at a time. |

## Bugs

### Original

| Bug | Summary |
| --- | --- |
| [A failed sound start writes past the sound cache](bugs/original/failed-sound-start-writes-past-the-cache.md) | A failed sample start writes the retirement flag past the cache. |
| [Added-ball groups can reuse stale poses](bugs/original/added-ball-groups-reuse-stale-poses.md) | The native pose-cache key omits group geometry. The port refreshes changed marker geometry and bounds together. |

### Port

| Bug | Summary |
| --- | --- |
| [Hardware mouse hand cursors could fall back to the system arrow](bugs/port/cursor-png-and-focus-recovery.md) | Encode monochrome `.cur` hand cursors as RGBA PNGs across the Oddballz stage and restore the resting hand after off-stage release or window refocus. |
| [A returning Honker's calendar response stopped the game](bugs/port/returning-honkers-calendar-response-stopped-the-game.md) | Response 238 to calendar event 169 stopped the game. |
| [Loose eyes headed for the Shelf](bugs/port/loose-eye-shelf-target.md) | A popped-out eye could head for the Shelf when it chose its Oddball. |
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
| [Idle's scan stopped the game when sprite type 33 answered nothing](bugs/port/idle-scan-stopped-when-type-33-answered-nothing.md) | During an idle scan, the game tried to read the holder of an empty response. |
| [Window reactions ignored coat strokes](bugs/port/window-reactions-ignored-coat-strokes.md) | The petting receiver skipped creatures in global state 20. |
| [A shared funnel could take a creature released on the floor](bugs/port/shared-funnel-took-a-creature-from-the-floor.md) | Another unit's return could carry a distant creature into the funnel. |
| [A swallowed Gravitron did not pull loose toys](bugs/port/swallowed-gravitron-did-not-pull-toys.md) | While the creature owned the Gravitron, the toy's field could not move loose playpen objects. |
| [General Options kept its portrait size after the viewport shrank](bugs/port/general-options-kept-portrait-size.md) | The Game Speed slider could fall below the phone screen. |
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
| [Desktop icons used a different frame from Petz](bugs/port/desktop-icon-frame.md) | Desktop shortcuts enlarged the unframed 32-pixel browser icon instead of using the yellow-framed icon. |
| [Fitted phone views need space above the funnel](bugs/port/fitted-phone-view-funnel-clearance.md) | Fitting the 375 by 300 minimum playpen placed the Shelf against the top edge without room for funnel returns. |
