# The GitHub wiki

[Documentation](../README.md) | [Set-up and deployment](README.md)

The wiki of this repository, `PetzReframed/Reframed`, is a generated, one-way copy of the pages in its `docs` folder
for readers. The folder stays the source: pages are edited there and never in the wiki, and each publication replaces
the whole wiki. This page describes how pages and links map to the wiki, what the workflow does, the one-time set-up
and how to run the converter locally. Commands on this page run from the repository's root.

## Pages and their names

A GitHub wiki is a Git repository of its own (`https://github.com/<owner>/<repo>.wiki.git`) without folders: a file's
name is the title of its page and its extension picks the renderer (`.md` is Markdown), `Home` is the start page, and
`_Sidebar.md` and `_Footer.md` are shown beside and below every page. Only the wiki's default branch is shown.

Every Markdown page of the docs folder becomes one wiki page, except `AGENTS.md`. The name comes from the page's path in
the folder, so it stays the same as long as the page does not move:

| Page in `docs/` | Wiki page |
| --- | --- |
| `README.md` | `Home` |
| `petz/world/README.md`, a folder index | `Petz-World` |
| `petz/world/scene-travel.md` | `Petz-World-Scene-Travel` |
| `petz/world/bugs/port/riding-sled-jumped-to-the-opposite-edge.md` | `Petz-World-Bugs-Port-Riding-Sled-Jumped-To-The-Opposite-Edge` |

The folders and the file name without `.md` (a folder's `README.md` adds nothing) are split at `/`, `-` and `_`. Each
word starts with a capital letter, the words are joined with `-`, and only letters, digits and hyphens remain. Two pages
that get one name, compared without regard to case, stop the build, which names both.

## Links

- A relative link to a page, or to a folder that has a `README.md` (with or without a trailing `/`), becomes the name
  of the wiki page with the link's anchor: `[Go To](../petz/world/scene-travel.md#scene-travel-go-to)` becomes
  `[Go To](Petz-World-Scene-Travel#scene-travel-go-to)`.
- A relative link to any other file or folder of the repository, such as the tables in `data/sprites/`, `AGENTS.md`
  or the game's code (`../../web/petz/`), becomes a link to it on GitHub,
  `https://github.com/PetzReframed/Reframed/blob/main/<path in the repository>`, with `tree` in place of `blob` for a
  folder and `raw` for a picture so that the wiki shows it.
- As on GitHub, a path that starts with `/` starts at the root of the repository.
- Absolute links (`https://`, `mailto:`) and links to an anchor of the same page (`#...`) stay as written.
- Inline links and pictures, with or without a title and in the `<...>` form, and reference definitions are rewritten.
  Fenced code, indented code and inline code are left as written. A link written in HTML (`<a href>`) is not
  rewritten, and block quotes and underlined (setext) headings are not recognised; the pages use Markdown links, `#`
  headings and no block quotes.
- Every anchor is checked against its target page: GitHub's heading anchors (the heading's text in lower case, without
  characters other than letters, digits, spaces, hyphens and underscores, spaces as hyphens, and `-1`, `-2` and so on
  for a repeated heading) and the page's HTML `id` and `name` anchors.

A link that resolves to nothing, an anchor that its page lacks and two pages with one name are errors: the build lists
each with its page and line, writes nothing and fails. Pages link the code by relative paths (`../../web/petz/app.js`
from a page in `docs/petz/`), so a pull request that moves or deletes a file that a page links fails the build until
the link follows it. A link out of the repository resolves to nothing.

## Generated pages

- `Home.md` is the root `README.md`.
- `_Sidebar.md` links Home, then has a **Petz 5** section, an **Oddballz** section, a **Babyz** section and a section
  for the shared and project-wide folders. Each lists the folder index pages two levels deep (`petz/README.md` with
  `petz/engine/README.md` and the other category indexes beneath it), with each index page's own `#` heading as the
  link text. Folders follow the order in which the headings of the root README's page list link their index pages; a
  folder that no heading links follows, by path. The section names are bold text, not headings, so that the sidebar
  adds no anchor that could shadow one of the page beside it.
- `_Footer.md` names the docs folder of this repository and the commit the pages come from, and says that edits made
  in the wiki are replaced at the next publication.

The output is deterministic: the same files give the same bytes, UTF-8 with LF line endings.

## The workflow

Pull requests that change `docs/`, `.github/wiki/` or `wiki.yml` (once ready for review), pushes to main and manual runs test the converter and validate every documentation page against the tracked repository paths with read-only access. When a pull request deletes or renames tracked files without touching documentation, [game-build.yml](../../.github/workflows/game-build.yml) runs the same link validation so removed code files cannot leave broken links. Changes confined to the converter, its unit tests and Markdown documentation run the wiki validation and skip the game build. A separate publication job runs after validation on the default branch when the repository is public and its wiki is enabled. It builds the same revision and pushes the generated pages to the repository’s own wiki using the automatic GitHub Actions token with contents write permission. The game server needs no configuration for this. [Workflow](../../.github/workflows/wiki.yml) · [Publisher](../../.github/wiki/publish.sh)

## One-time set-up

Enable Wikis in repository settings and restrict editing to collaborators. Create the first page in the Wiki tab to initialize its Git repository. Run **Actions → Wiki → Run workflow** on main, or let the next push publish. The generated pages replace the placeholder. Edit published content in the main repository’s docs folder.

## Running it locally

```sh
python -I -B -m unittest discover -s .github/wiki -p "test_*.py"
python -I .github/wiki/build_wiki.py --docs docs --out <new folder> --commit "$(git rev-parse HEAD)"
```

The tests build small trees of their own and, when run inside a checkout, the whole documentation, which must build
without an error. The build prints one line with the number of pages, rewritten links, file links and errors, and
lists each error with its page and line. `--out` must be a new or empty folder outside the checkout. A local build
reads the working tree, including new pages and files that Git does not track yet; the workflow's checkout holds only
the tracked files. `--docs-repo` and `--branch` set where file links point; the workflow passes its own repository and
default branch.

## What is verified

`python -I -B -m unittest discover -s .github/wiki -p "test_*.py"` tests the converter and validates every documentation page and anchor in `docs/` on pull requests and pushes to `main` via [`.github/workflows/wiki.yml`](../../.github/workflows/wiki.yml). Publication runs automatically on `main` whenever the repository wiki is enabled.
