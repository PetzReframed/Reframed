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
- `_Sidebar.md` links Home, then has a **Petz 5** section, an **Oddballz** section and a section for the shared and
  project-wide folders. Each lists the folder index pages two levels deep (`petz/README.md` with
  `petz/engine/README.md` and the other category indexes beneath it), with each index page's own `#` heading as the
  link text. Folders follow the order in which the headings of the root README's page list link their index pages; a
  folder that no heading links follows, by path. The section names are bold text, not headings, so that the sidebar
  adds no anchor that could shadow one of the page beside it.
- `_Footer.md` names the docs folder of this repository and the commit the pages come from, and says that edits made
  in the wiki are replaced at the next publication.

The output is deterministic: the same files give the same bytes, UTF-8 with LF line endings.

## The workflow

[wiki.yml](../../.github/workflows/wiki.yml) runs on a push to `main`, on every pull request and by hand. Its one job has
read-only access to this repository's contents and a ten-minute limit. It checks out the docs folder and the
converter without keeping the checkout's token (a sparse checkout: Git still lists the other files, so links to them
are checked), runs the converter's tests, and builds the wiki into the runner's temporary folder with
[build_wiki.py](../../.github/wiki/build_wiki.py). On the default branch, and never for a pull request, it then runs
[publish.sh](../../.github/wiki/publish.sh); only that step receives the `WIKI_TOKEN` secret and the `WIKI_ENABLED` and
`WIKI_REPOSITORY` variables. A newer run of the same branch cancels an older one, so the newest run publishes.

`publish.sh` prints a notice and stops unless `WIKI_ENABLED` is `true`, so the workflow stays idle until the wiki
exists; enabled without a token it fails. Otherwise it clones the wiki of `WIKI_REPOSITORY` (by default
`PetzReframed/Reframed`) at depth 1, replaces every file except `.git` with the built pages and, when something
changed, commits them as `github-actions[bot]` with the message `Publish docs <short commit>` and pushes to the
wiki's own default branch. When nothing changed it prints a notice and stops. Any failure fails the job. The token
reaches Git only as an HTTP header given to each command (`git -c http.https://github.com/.extraheader=...`), never in a
URL, in `.git/config` or in the output, and the runner masks the header in the log.

## One-time set-up

GitHub offers wikis of private repositories only on its paid plans, so on a free plan `Reframed` gets its wiki once it
is public. Until the steps below are done, the workflow builds and tests the pages on every push and publishes nothing.

1. In `Reframed`, under **Settings > General > Features**, turn on **Wikis** and tick **Restrict editing to
   collaborators only**.
2. On its **Wiki** tab, create one placeholder page with any text: a wiki's repository can be cloned only once its first
   page exists. The first publication replaces the page.
3. Create a token that can push to the wiki of `Reframed` ([the token](#the-token)).
4. In `Reframed`, under **Settings > Secrets and variables > Actions**, add the secret `WIKI_TOKEN` with the token
   and the variable `WIKI_ENABLED` with the value `true`. The variable `WIKI_REPOSITORY` is needed only to publish to
   the wiki of another repository.
5. Run the workflow by hand (**Actions > Wiki > Run workflow** on `main`). Its last step prints
   `Published docs <short commit> to the wiki of PetzReframed/Reframed (<branch>).` Open the wiki and follow a few
   links of Home, the sidebar and links with anchors.

Setting `WIKI_ENABLED` to anything but `true` pauses publication.

### The token

The job keeps read-only permissions, so its own `GITHUB_TOKEN` does not publish; the push uses a token of an account
with write access to `Reframed`. `publish.sh` sends it as the password of the user name
`x-access-token`, as `actions/checkout` sends any token. A classic personal access token with the `repo` scope
(`public_repo` once the repository is public) is the kind expected to reach a wiki. Whether a fine-grained personal
access token or a GitHub App token can push to a wiki was not checked; the first run by hand shows whether the chosen
token works, since a refused token fails the clone or the push. Give the token an expiry date and replace the secret
before it expires.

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

The converter's tests pass under Python 3.11 on Windows, and a local build of the docs folder wrote every page with no
error, changing no line of a page outside its link destinations. The workflow has not run on GitHub in this repository
and nothing has been published, because the wiki does not exist yet. Not verified: the workflow's run on GitHub,
including the listing of the files its sparse checkout leaves out; how GitHub renders the generated links, anchors,
sidebar and footer in a wiki; and which kinds of token can push to one.
