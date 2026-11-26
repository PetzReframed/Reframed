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
| [Idle's scan stopped the game when sprite type 33 answered nothing](bugs/port/idle-scan-stopped-when-type-33-answered-nothing.md) | The scan read the holder of an empty answer. |
