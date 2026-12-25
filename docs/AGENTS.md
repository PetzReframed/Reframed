# Documentation guidance

This folder documents Reframed, which rebuilds classic virtual pet games for the browser: Petz 5, Oddballz and Babyz.
The implementation is in the rest of this repository; mod catalog tooling is in the sibling `Reframed-Mods`.
Track planned work in [GitHub Projects](https://github.com/orgs/PetzReframed/projects/1) and bug investigations in [GitHub Issues](https://github.com/PetzReframed/Reframed/issues).
The rules of the repository's root `AGENTS.md` for a public repository and against machine paths apply to every line
here.

## Where a page goes

| Folder | Kind of page |
| --- | --- |
| `petz/engine/` | Petz 5: the native runtime core and rendering. |
| `petz/pets/` | Petz 5: pet behaviour and the port's additions to it. |
| `petz/world/` | Petz 5: rooms, hosts, mini-games, the Editor, sprites and toys. |
| `petz/formats/` | Petz 5: pet and breed files. |
| `petz/interface/` | Petz 5: its menus and windows, Petz Photo and pet pictures, Import From, pet storage, rehoming, Tools, Mods, touch. |
| `petz/performance/` | Petz 5: cost of an update, of drawing and of start-up; presentation; memory. |
| `petz/original-game/` | Quirks of the original Petz 5 that the port keeps, the PetzA review, and an index of every Petz 5 original-game bug page. |
| `petz/testing/` | What is verified in each Petz 5 area. |
| `babyz/` | Babyz: the seven-room house, character poses, care and saved babies; `babyz/testing/` for what is verified about it. |
| `oddballz/` | Oddballz: the playpen, creatures and toys; `oddballz/testing/` for what is verified about it. |
| `interface/` | Shared across the games: the page and its windows, the game chooser, File Manager, backup and restore, the Picture Gallery, the Music Box Jukebox. |
| `formats/` | Shared across the games: the asset tree, converted forms, JPEG XL pictures, the localization catalog. |
| `testing/` | How testing is organised (`README.md`), the test environment, and the checks shared across the games. |
| `project/` | Project overview, compatibility targets and architecture. |
| `setup/` | Running locally, environment names, deployment settings, Docker, CI, browser dependencies. |
| `research/` | Outside research as attributed written findings with verification limits. |
| `data/` | The project's own native analysis inventories. |

- One subject per page, named for the subject in lower case with hyphens, normally under about 1,500 lines. Split a
  page that outgrows this along its headings. A page starts with one `#` heading and two or three sentences that say
  what it covers.
- When adding, renaming or removing a page, update the folder's `README.md` index and the page list in this folder's
  `README.md`.
- Pages are split by game: `petz/` holds what only Petz 5 has, `oddballz/` what only Oddballz has, and `babyz/` what only Babyz has, organised by category where helpful. What the games share, and the project-wide pages, sit in top-level folders named for their subject. A page that mixes a game-specific part with a shared part is split along that line.
- Game knowledge and bugs are kept in separate files, so a reader finds how the game works without reading defect
  records. Each category folder keeps its bugs in two sub-folders: `bugs/original/` for defects of the original game
  and `bugs/port/` for defects of this port. One bug per file, named for the bug. The knowledge page of the subject
  ends with a `## Bugs` section that links its bug pages; the category's `README.md` lists them under a Bugs heading,
  and this folder's `README.md` links each category's Bugs heading instead of every bug page. Testing, research and
  data folders have no bug folders: a testing page describes the check and links the bug page of what it checks.
- Track reproduction and verification on the issue. Document a confirmed defect and its fix on the relevant subject page.
- Links are relative and must resolve, anchors included. A page links the code by its path from the page
  (`../../web/petz/app.js` from a page in `petz/world/`), not by a GitHub address, so the wiki build checks it. Text
  files use LF line endings.
- The wiki of this repository is generated from this folder by `.github/workflows/wiki.yml` (see `setup/wiki.md`), so
  pages are edited here and never in the wiki.

## What a page says

- Write durable descriptions of current behaviour, evidence and limits: the game rule, the original routine's
  address, the format, the design choice with its reason, what was verified and what was not.
- No run logs, no request or conversation history, no authorization notes, no per-change announcements, no report
  IDs, no machine paths (use the names in `setup/environment.md`), no personal names, user names or private host
  names. Describe a test pet by role, species and sex.
- No dates: not on a result ("as of ...", "measured on ..."), not on a fix, not on a request. A date belongs only to a
  fact about the original game or to a format change that tests refer to. The word "owner" never names a person.
- State a result once, in the page that owns the subject, with the test or check that established it and on what it
  ran; link to it from other pages. Replace a superseded result instead of appending the new one.
- Distinguish component tests, real gameplay, persistence, main-thread and worker coverage, and hosted deployment
  results. Do not expand a narrow passing test into a general completion claim. Local unit tests do not establish that
  an image built, a hosted workflow passed or a package was published.
- A bug page states one defect. An original-game bug page gives the defect, its evidence (the routine's address) and
  the port's fix or the reason the original behaviour is kept. A port bug page gives the failure, its cause, the fix
  and the check that verified it. A knowledge page describes the behaviour as the game means it and links its bug
  pages; it does not narrate defects.
- Keep acceptance criteria and outstanding work on their roadmap issues. Refer to the implementation and its evidence;
  do not restate intended work as done.
- Keep outside research as attributed written findings with verification limits. Do not add imported spreadsheets,
  their TSV exports or outside reference pictures. `data/` holds native analysis only and must not embed imported
  workbook values.

## Deployment facts

Deployment, the image, CI and asset handling are described in `setup/docker.md`, `setup/ci.md`,
`setup/deployment-settings.md` and `formats/asset-layout.md`; change them there. Two points decide what may be written
as fact: imported assets are byte-exact inputs (a passing Windows working copy does not prove what a Linux checkout
holds), and package read access and private Actions artifact access are separate permissions.
