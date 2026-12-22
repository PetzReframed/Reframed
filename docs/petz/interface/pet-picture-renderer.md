# The pet picture renderer

[Documentation](../../README.md) | [Interface](README.md)

The rehoming bot posts a waiting pet with pictures drawn outside the game: a still and up to nine animations of the
pet, standing as in its own portrait. They are drawn by the editor's preview from the pet's saved file and the game's
breed resources, in a service of their own. This page describes what is drawn and how, how the animations are chosen,
the limits, the folder the bot reads, the service and its image, and what the pictures leave out.

## Custom files

For a pet with attachments the drawing process reads the server's numbered
files and verifies their sizes and SHA-256 digests before use. A custom
breed supplies its resources alongside the game's animation library.
A shared palette can change the colours and a loose texture can supply a
missing coat bitmap. The preview supports indexed 8-bit textures up to
256 × 256 pixels. It ignores sounds.

## What is drawn

The picture tool reads Petz 3 and 4 saves through the [editor's working copy](../../../web/petz/browser-export-target.js)
and Petz 5 saves directly. It uses the saved Metabolism trait to turn the Fatness need into a body size.
The pet's two definitions (adult and juvenile), its age and its fatness come from its saved file
([`pet-save.js`](../../../web/petz/pet-save.js) `inspectPetAppearance`). Its breed's resources come from the game's
built bundle, read through the game's own loader ([`native-application-loader.js`](../../../web/petz/native-application-loader.js),
every file checked against the manifest's size and SHA-256) and made into the provider the game makes, the Bunny's with
its look textures. The common bitmap library supplies coat textures beyond the stock breed's list.
The model is the one [Tools > Basic Petz Editor](pet-editor.md#the-preview) draws
([`preview-model.js`](../../../web/petz/editor/preview-model.js) and
[`individual-model.js`](../../../web/petz/individual-model.js) `individualRenderer`), drawn in Node at the game's size
on a transparent background by a software canvas
([`canvas.mjs`](../../../tools/petz/pet_picture/canvas.mjs)): a nearest-neighbour copy of each ball's raster under a
translation, whiskers as one-pixel lines, and no shadow (the one fill of a frame, which a transparent background leaves
out).

Two options of the renderer exist for these pictures and change nothing in the editor:

- `furSeed`: the fur drawn from its own stream of the game's `rand` (MSVCRT's), started at that seed, so the same pet
  draws the same pixels on every run. The renderer uses seed 1.
- `headRotation`: the head turned about the neck by the native head rotation
  ([`native-live-head-rotation.js`](../../../web/petz/native-live-head-rotation.js)), after the body is built and before
  the actor's turn, as the game turns a pet's head.

For a chat the pictures are enlarged by the smallest whole factor that brings them to 320 pixels, at most 4, every
pixel a square, and all pictures of a set by the same factor. The still is a PNG; an animation is a GIF that loops, a
frame each 5/100 s (the game's 20 updates a second), with at most 255 colours beside its transparent one.

## The pose

A pet is posed as in the portrait the game takes of it (`PetSprite::CreateHeadShot`, `4d3620`, see
[pet pictures](petz-photo.md#pet-pictures-and-the-mother-and-newborn-picture)): standing on all four legs, the body
seen from three quarters and the head turned to the viewer. The pose is the adult definition's `[Head Shot]`, read as the
game reads it ([`native-lnz-loading.js`](../../../web/petz/native-lnz-loading.js) `loadHeadShot`): a frame of the
species' animations, the body's turn, pitch and roll (the actor rotation), the head's three angles, the eyelids'
heights and slants, and the eyes' target. A definition without one (the Bunny's) takes its skeleton's: the shipped
Calico's for the cat skeleton (cats and bunnies), the German Shepherd's for the dog skeleton (dogs and pigs). The still
is the frame the head shot names. In each animation the eyes close once in its middle, as the game blinks
([`eyelids.js`](../../../web/petz/eyelids.js)).

## The animations of a set

**Which clips.** A clip may follow the still when it suits a standing pet seen from three quarters. The rule
(`COMPATIBLE` in [`render.mjs`](../../../tools/petz/pet_picture/render.mjs)) reads measures of the species' raw frames
alone (`rankClips`, before any breed shapes them), in raw units, a quarter to three quarters of a pixel at the game's size:

| Measure | Rule | Why |
| --- | --- | --- |
| Standing | The first and the last frame stand on four legs: every paw within 10 of the ground line, the torso level and carried high. | A sitting or lying pet does not follow a standing still. |
| Start, end | At most 10 from the head shot's standing frame (the mean distance of a ball). | The first frame follows the still and the last leads back to the first without a jump. |
| Paws | At most 30. | Still, or stepping in place; a walk moves them by 100 and more. |
| Body | The torso's centre at most 45 from where it starts. | The pet stays in place. |
| Motion | The tail's, the head's or the body's at least 40. | Motion that shows. |
| Length | 16 to 80 frames, 0.8 to 4 seconds. | Shorter reads as a twitch (the cat skeleton's 427: six frames of the head alone); longer makes a slow loop and a large file. |

With these thresholds `node tools/petz/pet_picture/main.mjs rank` over a bundle built from this asset tree finds 50
compatible clips of the cat skeleton and 42 of the dog skeleton.

**In which order.** The skeleton's default clip comes first: 91 for the cat skeleton (a stretch: the head dips, the
eyes close and the tail sweeps back), 427 for the dog skeleton (a tail wag, the paws still). Then each time the clip
least like those already taken: a clip's motion is split into the shares of its tail, head, body and paws, and the next
clip is the one whose nearest taken clip is farthest from it by those shares (`nextInSet`). Two tail wags have nearly the
same shares, a tail wag and a look around very different ones.

**Which are kept.** Each clip is drawn posed by the head shot, and dropped when a frame touches the canvas's edge, covers
less than 0.9 of the pet's balls (a coat that draws nothing), draws more colours than a GIF holds, or reaches farther
than 1.5 times the still's width or height (a jump or a roll that leaves the frame). Every picture of a set shares one
framing: the box that holds the still and every kept animation, so that the pet stands in the same place when a viewer
steps through them ([`set.mjs`](../../../tools/petz/pet_picture/set.mjs)). The set ends at its size or when the
compatible clips run out.

## Limits

| Limit | Value | Over it |
| --- | --- | --- |
| Animations in a set | 9 (a Discord message takes 10 attachments) | The rest are not drawn. |
| A set's files together | 8 MiB | The last animations go first. |
| One posted file | 4 MiB and 1024 pixels a side | An animation is dropped; a still fails the pet (`limits`). The enlargement is lowered first to keep the side. |
| The pet's balls at the game's size | 512 × 512 pixels (`DRAW_LIMITS.maxSide`) | The drawing stops (`limits`). |
| Pixels composed in one frame | 2,000,000 (`DRAW_LIMITS.pixelBudget`, counted by the canvas's `drawImage`) | The drawing stops (`limits`). |
| A pet file | 1 MiB, the most the rehoming store can be set to keep (`PETZ_REHOMING_MAX_PET_BYTES`) | `pet-unreadable`. |
| A definition | The preview model's checks: 512 balls, 512 lines (the most the game keeps, see [the editor's limits](pet-editor.md#limits)), 512 paint marks, 64 coat tiles (a texture in one colour) | `draw-failed`. |
| A pet's drawing | One child process: a heap of 768 MiB and 60 s for the whole set | `memory`, `timeout`. |

Both drawing limits are well beyond what a pet of the game needs; they bound what a crafted file can hold the
renderer for. A coat texture the breed does not hold is left undrawn and the ball is drawn in its colour, as the game
draws a ball whose texture did not load ([`native-lnz-textures.js`](../../../web/petz/native-lnz-textures.js)
`reportNativeLnzTextureLoadFailure`); the editor refuses such a texture instead (`createPreviewModels`'
`missingTextures` mode, `"refuse"` by default, `"undrawn"` here), and `report.json` names it.

## What the bot reads

The renderer writes into one folder, `PICTURES_DIR`, and nothing else beside its cache folder. `<id>` is the pet's ID as
the rehoming store names its file ([`rehoming.py`](../../../server/petz/rehoming.py): `available/<id>.<hash>.<hash>.pet`
and `claimed/<id>.<hash>.<hash>.<times>.pet`), 24 lower-case hexadecimal digits, checked before it names any path.

- `PICTURES_DIR/<id>/` holds `still.png`, `anim-01.gif`, `anim-02.gif`... in the order of the post (two digits, from
  01, no gap), `report.json` and `set.json`. The pictures are drawn into a staging folder that is renamed into place,
  and `set.json` is written after it, under a temporary name in the same folder and then renamed: a folder with
  `set.json` is complete.
- `PICTURES_DIR/<id>.failed` when the renderer gave up on the pet: `{"version": 1, "reason": ..., "source": {"size",
  "mtimeMs"}, "bundle": ...}`, a reason code and no text of a player's. The bot then posts the pet's own picture.
- `PICTURES_DIR/.heartbeat`, written at the start of every pass and every `HEARTBEAT_SECONDS` (10) while the service
  runs, by the service's own process, so also while a child draws and between passes. The bot takes a heartbeat
  older than two minutes for a stopped renderer and no longer waits for its pictures.

The bot reads the folder as UID 10001, the user of the renderer's image. Whoever runs the service, it gives the folders
it makes mode 0755 and the files the bot reads mode 0644, set explicitly rather than left to the umask.

`set.json` (version 1) gives the still's file, size and bytes, then each animation's, in order. Every file of a set has
the same size. For example:

```json
{"version": 1,
 "still": {"file": "still.png", "width": 372, "height": 276, "bytes": 21345},
 "animations": [
  {"file": "anim-01.gif", "clip": 91, "frames": 44, "durationMs": 2200, "width": 372, "height": 276, "bytes": 512345}]}
```

The bot reads `set.json` only. `report.json` says how the set was made: the count of compatible clips, the framing and
its enlargement, each picture's coverage, each animation's colours and motion, why each other compatible clip was
dropped (`clipped`, `coverage`, `colours`, `bounds`, `side`, `error`, `file-bytes`, `budget`, or `cap` when the set was
full), the textures left undrawn, the bundle and the time the set took.

| Reason | When |
| --- | --- |
| `pet-unreadable` | The file is larger than 1 MiB, or not a pet file the port reads. |
| `breed-missing` | The bundle has no breed of the pet's breed name and species (a breed file of the player's own). |
| `bundle-format` | The bundle's manifest is of a format this renderer does not read. |
| `draw-failed` | The preview refused the pet's definitions, or the drawing failed. |
| `limits` | The still went beyond a limit above. |
| `timeout` | The child ran past its time. |
| `memory` | The child ran out of its heap. |
| `child-failed` | The child ended without an answer the service knows. |
| `output-invalid` | The child's pictures did not keep to `set.json`'s form and limits. |

A full set that times out or runs out of memory gets one retry with one animation on a later pass.
The failure record includes `single: true` if that attempt fails, so restarting the service does not repeat it.
A `draw-failed` record carries `drawVersion`. The service retries older drawing failures once when the
renderer revision advances. Unversioned drawings count as revision 1.
Other failures wait for the pet file to change (size or modification time), or for the bundle to change after
a format error. A pet waits without a failure while the bundle cannot be fetched, or when its
file went while it was drawn. A pet whose file has gone from both folders keeps its folder and its `.failed` for
`KEEP_SECONDS` (10 minutes), so that the bot can show the drawn still again when it takes the buttons off the pet's
message, and loses them on the first pass after. A pet is never removed on the pass that first misses it: the store
moves a pet between `available/` and `claimed/` by a rename, which one listing can miss. A pass removes at most
`REMOVALS_PER_PASS`, and only names of these forms.

## Bugs

- [Saved pet pictures could show the wrong body size or coat](bugs/port/saved-coat-preview.md)
- [Mixed-breed pets could lose their Rehome pictures](bugs/port/inherited-outline-stopped-rehome-pictures.md)
- [A waiting pet can stay on its saved portrait](bugs/port/rehoming-animation-retry.md)

## The service

`node tools/petz/pet_picture/main.mjs serve` ([`service.mjs`](../../../tools/petz/pet_picture/service.mjs)) lists the
store's two folders on an interval, read only, and draws pets without a complete set, one at a
time, each in a child process of its own ([`child.mjs`](../../../tools/petz/pet_picture/child.mjs)) with a heap cap and
a time limit for the whole set; the child is killed at that time. The child's environment holds `PATH` alone (and
`SystemRoot` on Windows), and it answers with one line of JSON. The service writes the heartbeat itself on a timer of
its own. SIGTERM or SIGINT ends the child in hand, removes its staging folder and ends the service.

| Variable | Option | Default | Meaning |
| --- | --- | --- | --- |
| `REHOMING_DIR` | `--rehoming` | none (`/rehoming` in the image) | The rehoming store's folder (the game server's `PETZ_REHOMING_DIR`), read only. |
| `PICTURES_DIR` | `--pictures` | none (`/pictures` in the image) | The folder the bot reads. |
| `CACHE_DIR` | `--cache` | `PICTURES_DIR/.cache` | The bundle's files and the clips' rankings. |
| `BUNDLE_URL` | `--bundle-url` | none | The bundle's address on a running game server, as `http://game:8081/api/native-application/`. `--bundle DIR` takes a built bundle's folder instead. |
| `INTERVAL_SECONDS` | `--interval` | 30 | Between passes. |
| `TIMEOUT_SECONDS` | `--timeout` | 60 | For one pet's whole set. |
| `HEAP_MB` | `--heap` | 768 | A child's heap (`--max-old-space-size`). |
| `QUEUE_SIZE` | `--queue` | 20 | Pets a pass takes up. |
| `REMOVALS_PER_PASS` | `--removals` | 100 | Folders and failures a pass removes. |
| `KEEP_SECONDS` | `--keep` | 600 | How long a pet's pictures stay after its file has gone. |
| `HEARTBEAT_SECONDS` | `--heartbeat` | 10 | Between heartbeats, 1 to 30. |
| `SET_SIZE` | `--set-size` | 9 | Animations in a set, 0 to 9. |
| `SET_BYTES` | `--set-bytes` | 8388608 | A set's files together. |
| `FILE_BYTES` | `--file-bytes` | 4194304 | One file, at most the default, which the bot takes. |
| `MAX_SIDE` | `--max-side` | 1024 | A file's side in pixels, at most the default. |

A missing setting stops the service with a sentence that names it; there is no default address. The bundle's
content-addressed files (`<sha256>.json`, `<sha256>.bin`) are fetched once and kept in the cache under their names,
each checked against its name's SHA-256 before it is kept and every time it is read; the manifest is fetched on every
pass. When the manifest changes, the cache loses the files it no longer names and the older rankings. A manifest of a
format this renderer does not read fails the waiting pets with `bundle-format`, without starting a child, and the
service keeps running; a bundle out of reach leaves them waiting.

The image is the Dockerfile's `pet-picture` target, published as the GHCR package
`ghcr.io/petzreframed/reframed-pet-picture` with the game image's tags; the rehoming bot's deployment runs it beside
the game container ([Docker](../../setup/docker.md#the-pet-picture-renderer)).

## What the pictures leave out

- Clothes: the saved pet's clothes are not drawn.
- The game's depth shading and its native draw order, which the editor leaves off too. The command-line tool can turn
  them on (`--shading`, `--depth-order`) to compare. Shading uses the pet's `[Z Shade Slope]`,
  then the species master's value if the pet has none, with zero as the default.
- A young pet's shape is the preview's approximation of the game's age anatomy (the
  [research inspector rendering](../engine/rendering-size-and-anatomy.md#research-inspector-rendering)).
- The shadow under the pet, the room and anything the pet holds.
- Whiskers are one-pixel lines, where a browser's canvas draws them smoothed.

## The command-line tool

[`main.mjs`](../../../tools/petz/pet_picture/main.mjs) draws pets given as files or folders into a folder it is given:
`rank` (each species' ranking and its compatible clips), `set` (each pet's set, as the service writes it, with
`measurements.json` beside it), `render` (the still and chosen clips), `sheet` (contact sheets of clips) and `survey`
(rank, sheet and render together). It reads a built bundle (`--bundle`, `PETZ_ASSETS_DIR`, else
`build/resources/petz/native-application`) or a game server's (`--bundle-url`, its files kept in `--cache`). Its options
are in the file's header.

## Checks

- [`tests/petz/pet-picture-render.test.mjs`](../../../tests/petz/pet-picture-render.test.mjs) (no original file): the
  software canvas, the GIF writer, a breed written in the test drawn on a transparent background with the same pixels
  for the same fur seed, a breed without a master definition, the game's draw order and shading passes, the head shot
  and the head turn, the ranking, the compatible rule, the set's order and budget, the framing, a missing texture left
  undrawn while the editor's mode refuses it, and the drawing limits.
- [`tests/petz/pet-picture-service.test.mjs`](../../../tests/petz/pet-picture-service.test.mjs) (no original file): the
  service with its child replaced by a script that answers as `child.mjs` does, in temporary folders: a set installed
  with `set.json` last, `.failed` and its reasons, the heartbeat from the service while a child draws and between
  passes, the modes under a umask of 077 (on a POSIX system), a child killed at its time, no new attempt until the file
  changes, a pet's pictures kept for the keep time after it left and then removed, IDs refused unless of the store's
  form, a bundle of an unknown format or out of reach, a game server's bundle by its address, the shutdown; the
  `set.json` form, its file names and each animation's keys; the bundle from a server with a fetch written in the test
  and its cache; the settings.
- [`tests/petz/pet-picture-original.test.mjs`](../../../tests/petz/pet-picture-original.test.mjs) (the asset tree and
  the project Python): pets built by role (the male cat, dog, pig and bunny, a female kitten and a male puppy) drawn in
  their head shots, every frame covering at least 0.9 of the pet's balls, the white bunny's coat, the built bundle
  drawing as the asset tree does, and a set of three animations for the male cat and the male dog.
- `game-container.yml` builds the image and, against the production image it checks, draws the sets of a male cat and
  a male dog built by role in the job, then checks both `set.json` files and their pictures; only then does a trusted
  run publish it ([CI](../../setup/ci.md#the-pet-picture-renderer-image)).

On a development machine, with a bundle built from this asset tree: the three asset-free suites
(`pet-editor-preview-model`, `pet-picture-render`, `pet-picture-service`) passed, 43 tests, and
`pet-picture-original` 11 of 11. The `set` command drew the six roles' sets: a still and nine animations each, 1.4 to
3.5 MB a pet, 28 s for the six, at most 360 MB resident, no animation dropped as clipped, under-covering, too colourful
or out of bounds. The service, run by hand over a store holding two built pets and a truncated pet file, drew both
sets (nine animations each, in 8.0 and 9.5 s), failed the truncated file with `pet-unreadable` and kept its
heartbeat; the rehoming bot's own reader (`drawn.load_set`) accepted both folders and reported the third pet as
failed. The image, the workflow's check and the publication have not run yet.
