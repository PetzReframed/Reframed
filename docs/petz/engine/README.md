# Engine

[Documentation](../../README.md) | [Petz 5](../README.md)

The Petz 5 engine loads pets from disk, runs their scripts on each update, draws the scene and saves the roster. These pages trace those operations from the original executable to the browser port.

For related systems, see [pet behaviour](../pets/README.md), [rooms and toys](../world/README.md), [performance](../performance/README.md) and [native dialogs](../../interface/README.md).

| Page | Contents |
| --- | --- |
| [Primary action execution](action-execution.md) | Execution of a pet's primary script commands one update at a time: child queues, action boundaries, Fudger advancement, heading and geometry caches, alignment, contact cues, rectangle publication and positional prediction. |
| [Eyelids, eyes and irises](eyelids.md) | The original eyelid, circle and iris drawing, its materials, the normal-update eyelid slice and the easing and blink feedback, with the opt-in native renderer of the port. |
| [Host services](host-services.md) | Small services the original program expects from Windows and that the port supplies: the thread's last error, error-report diagnostics and audio position bookkeeping. |
| [Layered and secondary actions](layered-actions.md) | Stored-action preparation, the start and advancement of layered (secondary) scripts, their restarts, and how frame sequences and mixed frame programs are prepared and imported. |
| [Look targets, Fudgers and frame feedback](look-targets.md) | How scripts aim a pet's gaze and body: world-look commands, screen-target conversion, grouped Fudger targets, tracked-target refresh, secondary-frame composition and the rectangle and state queries they depend on. |
| [Native script playback](native-script-playback.md) | The original action and script machinery as traced from the tug behaviours: action setup and logical references, the state and stack readers, Fudger setup and ticks, frame lifecycle, layered command playback, action scheduling, gaze, spatial playback and sound playback. |
| [Pet construction and start-up](pet-construction.md) | How a pet actor is built from its saved file and breed resources: library preparation, seeds and breed selection, adult and juvenile loading, and the fields the constructors fill. Each original routine is paired with its counterpart in the port. |
| [Random number streams](randomness.md) | The original program's random sources and where each is consumed: the C runtime stream, the separate raw source for random frames, selector initialisation, and the reseeding done by the LNZ parser. The port reproduces the streams so that a seed gives the original choices. |
| [Raw frames and pose composition](raw-frames-and-pose-composition.md) | How the original program caches, modifies and sizes raw animation frames, composes added and head poses, keeps Cartesian caches, and how the port's live rendering connects to those caches. |
| [Rendering: balls, lines and colour](rendering-balls-lines-and-colour.md) | The original rules for admitting and ordering balls, drawing connecting lines and surfaces, palette aliases, paintballs, colour resolution, parent shading, outlines and whiskers. |
| [Rendering: size, rotation and anatomy](rendering-size-and-anatomy.md) | Frame sizing, actor rotations, breed scale profiles, age-dependent scales and anatomy, fatness, the extension and enlargement fields of a breed, added-ball attachment, Move offsets and Project Ball geometry. |
| [Rendering and anatomy](rendering.md) | How a pet is drawn: display conversion, the application palette, coat textures, and the experiments and adapters around ball drawing, frame presentation and clothing. Two further pages cover balls, lines and colour, and size and anatomy. |
| [Saving pets and the saved roster](saving.md) | How saved pets are admitted as actors, how a live pet is synchronised and written, the save-failure dialog, saving at shutdown with the daily history, and what the persistence checks on the real page established. |
| [SCP execution and animation](script-runtime.md) | The SCP script format, control flow, transitions, motion, sound requests, glue joins and cues. |
| [Native shell and actor updates](shell-and-actor-updates.md) | How the port composes the original Application, its shared actor world and the browser platform owners, and how one native update walks the actors. It also records main-window limits, plan and state re-entry depth and small guards found while running the real page. |
| [Shutdown and teardown](shutdown-and-teardown.md) | What the original program releases and in which order when a pet, an area or the whole game ends: state-machine resources, PetSprite teardown, shutdown settings, scene flags, media, static observers and process-lifetime tables. |
| [Game stops found by soak runs](soak-findings.md) | Failures that long unattended runs of the real page exposed, each with its cause in the port and the correction. The soak checks themselves are described in the testing pages. |
| [Native start-up sequence](startup.md) | The order in which the original program initialises its globals, state machine, managers and emotions, and the host bindings the port must supply before the first update. Pet construction has its own page. |
| [Drawing surfaces and the main backing port](surfaces.md) | Ownership of the native surface lookup and the initialisation of the main backing port that every actor draws into. |
| [Worker runtime and the pose drawing worker](worker-runtime.md) | The game can run in a Web Worker, and pet poses can be drawn by a separate worker. This page describes both: what moves between threads, what stays shared and the limits of each mode. |

## Bugs

For defects across all Petz 5 systems, see the [original-game bug index](../original-game/README.md#bugs-of-the-original-game).

### Original

| Bug | Summary |
| --- | --- |
| [Empty SurfaceMap construction leaks its temporary buffers](bugs/original/empty-surfacemap-leaks-its-temporary-buffers.md) | A SurfaceMap built without inputs loses its temporary buffers. |
| [Sprite compression reads beyond the last source pixel](bugs/original/sprite-compression-reads-past-the-last-pixel.md) | The sprite encoder reads one DWORD past an exactly sized bitmap. |
| [Bitmap fills use pixel width as bit depth](bugs/original/bitmap-fills-use-width-as-bit-depth.md) | The surface fill derives the bit depth from the rectangle's width. |
| [Circle drawing loses row padding on some surface widths](bugs/original/circle-drawing-loses-row-padding.md) | Circle drawing drops row padding when converting a byte stride to whole pixels. |
| [Scaled bitmap rows disagree with their allocated stride](bugs/original/scaled-bitmap-rows-use-a-wrong-stride.md) | The scaler and the allocator disagree on the row stride of a scaled bitmap. |
| [XMemory line reading peeks past an unterminated final line](bugs/original/xmemory-line-reading-peeks-past-the-end.md) | Reading an unterminated last line looks one byte past the allocation. |
| [LnZ texture fixup reads past the loaded texture list](bugs/original/texture-fixup-reads-past-the-texture-list.md) | `LnZ::FixTextures` indexes the texture array without checking null or the loaded `[Texture List]` count. |
| [Close confirmation can decrement the modal counter twice](bugs/original/close-confirmation-decrements-the-modal-counter-twice.md) | A confirmed close of another window can leave the modal counter at -1 and input blocked. |
| [Daily history evicts snapshots without freeing their storage](bugs/original/daily-history-leaks-evicted-snapshots.md) | The daily history drops its oldest snapshot without freeing it. |
| [The clock fails after 2038-01-19](bugs/original/the-clock-fails-after-2038.md) | 32-bit time makes every launch and clock repaint fault after 2038-01-19. |
| [Paint selection repeatedly tests the last paint region](bugs/original/paint-selection-retests-the-last-region.md) | The paint-region search tests the last region again instead of the earlier ones. |
| [An endless pickup retry writes past a layered script buffer](bugs/original/pickup-retry-overruns-a-layered-script-buffer.md) | An endless pickup retry fills a layered script stack and writes past it. |
| [A saved age or fatness outside 0 to 100 shapes the pet without a limit](bugs/original/age-or-fatness-outside-0-to-100-shapes-the-pet.md) | An edited age or fatness outside 0 to 100 shapes the pet without a limit. |
| [A history sample in the future blocks that tag](bugs/original/future-history-sample-blocks-its-tag.md) | A history sample moved past the clock blocks new samples of its tag. |
| [Missing adult cat sounds](bugs/original/missing-cat-sounds.md) | Five breeds name missing or unreachable recordings. The port corrects the names, uses matching calls or looks up the named breed. |
| [Two dog breeds' sound lists name sounds that cannot be found](bugs/original/sound-list-rows-name-sounds-that-cannot-be-found.md) | Seven rows of the Dachshund's and the Jack Russell's sound lists are silent in the original. Reframed corrects their names. |

### Port

| Bug | Summary |
| --- | --- |
| [A byte from 128 in a pet's LnZ text stopped the port's parser](bugs/port/lnz-byte-from-128-stopped-the-parser.md) | The parser stopped at a byte from 128 in a pet's LnZ text. |
| [The window's Maximize box stopped the game](bugs/port/maximize-box-stopped-the-game.md) | WM_SIZE had no route to FixSpritesOffscreen. |
| [A maximized window was shown restored again after every Go To](bugs/port/maximized-window-shown-restored-after-go-to.md) | WM_WINDOWPOSCHANGED was never sent. |
| [A window resize after a sound's mixer was deleted stopped the game](bugs/port/resize-after-a-mixer-was-deleted-stopped-the-game.md) | XSoundPauseAll dereferenced a stale mixer word. |
| [PopScript on an unused slot stopped the game](bugs/port/popscript-on-an-unused-slot-stopped-the-game.md) | PopScript did not ignore slot -1 and inactive slots. |
| [Deep plan re-entry overflowed the JavaScript stack](bugs/port/deep-plan-re-entry-overflowed-the-stack.md) | Nested state re-entry overflowed the JavaScript stack. |
| [Green outlines on toys in Desktop mode](bugs/port/green-outlines-on-desktop-toys.md) | Partial sprite coverage at the edge of a toy. |
| [The palette used the browser's CSS system colors](bugs/port/palette-used-the-browsers-css-system-colors.md) | Chromium's CSS system colors made ten palette entries wrong. |
| [The game could not close after the Editor was used](bugs/port/close-after-editor-use-failed.md) | The Editor SurfaceMap's destructor route was missing. |
| [A sound name with a slash stopped the game](bugs/port/a-sound-name-with-a-slash-stopped-the-game.md) | The resource lookup threw for a name that no module can hold. |
| [A frame for a released canvas stopped the game](bugs/port/a-frame-for-a-released-canvas-stopped-the-game.md) | A canvas's handle release overtook its last frame on the way to the page. |
| [Taking patterned clothing from the closet could stop the game](bugs/port/partial-texture-tiles.md) | The last repeat of a pattern could extend past the texture row. |
| [Worn clothes lost transparency after a palette change](bugs/port/worn-palette-transparency.md) | Colour 253 became opaque on worn parts that used a different colour table. |
| [Custom palettes remapped outline colors through the stock color map](bugs/port/custom-palettes-remapped-outline-colors.md) | Custom palette draws left the stock 244-to-247 color map active and read slot 247 for outlines and pupils. |
| [A colour outside the colour table stopped the game](bugs/port/a-colour-outside-the-colour-table-stopped-the-game.md) | A colour outside 0 to 255 threw where the original reads the bytes beside its colour table. |
| [A pet that failed to load could stop startup](bugs/port/failed-breed-admission.md) | Roster admission tried to delete a partially constructed actor when a saved pet failed to initialise. |
| [Markings and whiskers could change in a pet preview](bugs/port/preview-markings-and-whiskers.md) | A pet preview could lose markings, recolour whiskers or fail to load on coats with saved changes. |
| [Custom texture surface dimensions shifted motifs off balls in previews](bugs/port/custom-texture-surface-dimensions.md) | Previews and tools hardcoded 256 by 256 texture tiles and shifted motifs on smaller declared surfaces. |
| [Zero-direction paintballs were omitted on pets, clothes and 3D toys](bugs/port/zero-direction-paintballs.md) | Authored `0, 0, 0` paintball directions became `NaN` offsets instead of drawing centered unprojected markings. |
