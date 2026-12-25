"""Tests of the wiki converter (build_wiki.py): page names, links, anchors, code, and the generated pages.

    python -I -m unittest discover -s .github/wiki -p "test_*.py"
"""

import contextlib
import io
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import build_wiki

ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / "docs"
COMMIT = "0123456789abcdef0123456789abcdef01234567"
BLOB = "https://github.com/PetzReframed/Reframed/blob/main/"
RAW = "https://github.com/PetzReframed/Reframed/raw/main/"
TREE_URL = "https://github.com/PetzReframed/Reframed/tree/main/"

# A small documentation tree; each test adds or replaces pages.
TREE = {
    "README.md": "# Docs\n\nRules are in [AGENTS.md](AGENTS.md).\n",
    "AGENTS.md": "# Rules\n",
    ".github/notes.md": "# Notes\n",
    "guide/README.md": "# The guide\n",
    "guide/topic-one.md": (
        "# Topic one\n\n## Set-up\n\n## Set-up\n\n<a id=\"by-hand\"></a>\n\n## `Sprite_Hole` and File > Local Files\n"),
    "guide/topic-(two).md": "# Topic two\n",
    "guide/topic three.md": "# Topic three\n",
    "data/table.tsv": "a\tb\n",
    "img/logo.png": "a stand-in for a picture\n",
}
HOME = f"# Docs\n\nRules are in [AGENTS.md]({BLOB}AGENTS.md).\n"

FORMS = """# Forms

[plain](topic-one.md) [titled](topic-one.md "Title") [single](topic-one.md 'Title') [paren](topic-one.md (Title))
[angle](<topic-one.md>) [angle titled](<topic-one.md> "Title") [spaces](<topic three.md>) [encoded](topic%20three.md)
[parentheses](topic-(two).md) [a link whose
text wraps](topic-one.md)
![image](../img/logo.png) ![image titled](../img/logo.png "Logo") [![image in a link](../img/logo.png)](topic-one.md)
[anchor](topic-one.md#set-up) [repeated heading](topic-one.md#set-up-1) [html anchor](topic-one.md#by-hand)
[heading with code](topic-one.md#sprite_hole-and-file--local-files) [own anchor](#forms)
[folder](./) [folder with slash](../guide/) [folder without slash](../guide) [home](../README.md) [root](../)
[file](../data/table.tsv) [file line](../data/table.tsv#L2) [rules](../AGENTS.md) [folder without an index](../data/)
[web](https://example.com/page.md) [mail](mailto:someone@example.com)

[definition]: topic-one.md "Title"
[definition in brackets]: <topic-one.md#set-up>
"""

FORMS_IN_THE_WIKI = f"""# Forms

[plain](Guide-Topic-One) [titled](Guide-Topic-One "Title") [single](Guide-Topic-One 'Title') [paren](Guide-Topic-One (Title))
[angle](<Guide-Topic-One>) [angle titled](<Guide-Topic-One> "Title") [spaces](<Guide-Topicthree>) [encoded](Guide-Topicthree)
[parentheses](Guide-Topic-Two) [a link whose
text wraps](Guide-Topic-One)
![image]({RAW}img/logo.png) ![image titled]({RAW}img/logo.png "Logo") [![image in a link]({RAW}img/logo.png)](Guide-Topic-One)
[anchor](Guide-Topic-One#set-up) [repeated heading](Guide-Topic-One#set-up-1) [html anchor](Guide-Topic-One#by-hand)
[heading with code](Guide-Topic-One#sprite_hole-and-file--local-files) [own anchor](#forms)
[folder](Guide) [folder with slash](Guide) [folder without slash](Guide) [home](Home) [root](Home)
[file]({BLOB}data/table.tsv) [file line]({BLOB}data/table.tsv#L2) [rules]({BLOB}AGENTS.md) [folder without an index]({TREE_URL}data)
[web](https://example.com/page.md) [mail](mailto:someone@example.com)

[definition]: Guide-Topic-One "Title"
[definition in brackets]: <Guide-Topic-One#set-up>
"""

CODE = """# Code

```text
[fenced](missing.md)
```

~~~
[tilde](missing.md)
~~~

    [indented](missing.md)

- An item whose text runs on
      with [a deeper continuation](topic-one.md).

- An item

      [code in an item](missing.md)

1. A numbered item

   ```
   [fence in an item](missing.md)
   ```

`[code](missing.md)` and ``[double `tick`](missing.md)`` and `a span that
wraps [inside](missing.md)` while [this](topic-one.md) is a link.
"""

BROKEN = """# Broken

[missing](nothing.md)
[outside](../../elsewhere/file.md)
[file as a folder](../data/table.tsv/)
[missing anchor](topic-one.md#nowhere)
[third repeat](topic-one.md#set-up-2)
[own missing anchor](#nowhere)
"""

SIDEBAR_PAGES = {
    "README.md": "# Docs\n\n## All pages\n\n#### [World](petz/world/README.md)\n\n#### [Engine](petz/engine/README.md)\n\n"
                 "#### [Oddballz](oddballz/README.md)\n\n#### [Babyz Reframed](babyz/README.md)\n\n"
                 "#### [Setup](setup/README.md)\n\n#### [Interface](interface/README.md)\n",
    "petz/README.md": "# Petz 5\n",
    "petz/engine/README.md": "# Engine\n",
    "petz/world/README.md": "# World\n",
    "petz/world/rooms/README.md": "# Rooms\n",
    "petz/zoo/README.md": "# Zoo\n",
    "oddballz/README.md": "# Oddballz\n",
    "oddballz/testing/README.md": "# Testing\n",
    "babyz/README.md": "# Babyz Reframed\n",
    "babyz/testing/README.md": "# Testing\n",
    "interface/README.md": "# Interface\n",
    "setup/README.md": "# Set-up and deployment\n",
    "setup/wiki.md": "# The wiki\n",
    "data/sprites/README.md": "# Sprite_Tables [draft]\n",
}

SIDEBAR = """[Home](Home)

**Petz 5**

- [Petz 5](Petz)
  - [World](Petz-World)
  - [Engine](Petz-Engine)
  - [Zoo](Petz-Zoo)

**Oddballz**

- [Oddballz](Oddballz)
  - [Testing](Oddballz-Testing)

**Babyz**

- [Babyz Reframed](Babyz)
  - [Testing](Babyz-Testing)

**Shared across games, and project-wide**

- [Set-up and deployment](Setup)
- [Interface](Interface)
- [Sprite\\_Tables \\[draft\\]](Data-Sprites)
- [The guide](Guide)
"""


# A code repository with its docs folder; each test adds pages.
REPOSITORY = {
    "README.md": "# Code\n",
    "AGENTS.md": "# Code rules\n",
    "web/app.js": "app\n",
    "docs/README.md": "# Docs\n",
    "docs/AGENTS.md": "# Docs rules\n",
    "docs/guide/README.md": "# The guide\n",
}

INSIDE = """# Inside

[code](../../web/app.js#L1) [code folder](../../web/) [from the root](/web/app.js) [docs from the root](/docs/guide/)
[code readme](../../README.md) [repository](../../) [docs home](../README.md) [docs folder](../) [docs rules](../AGENTS.md)
"""

INSIDE_IN_THE_WIKI = f"""# Inside

[code]({BLOB}web/app.js#L1) [code folder]({TREE_URL}web) [from the root]({BLOB}web/app.js) [docs from the root](Guide)
[code readme]({BLOB}README.md) [repository]({TREE_URL}) [docs home](Home) [docs folder](Home) [docs rules]({BLOB}docs/AGENTS.md)
"""


def write_tree(folder, files):
    for path, text in files.items():
        Path(folder, path).parent.mkdir(parents=True, exist_ok=True)
        Path(folder, path).write_bytes(text.encode("utf-8"))


def build(pages):
    """The wiki of TREE with pages ({path: text}) added or replaced."""
    files = dict(TREE, **pages)
    with tempfile.TemporaryDirectory() as docs:
        write_tree(docs, files)
        return build_wiki.Wiki(docs, sorted(files), COMMIT)


def build_in_repository(pages):
    """The wiki of the docs folder of REPOSITORY with pages ({path in the repository: text}) added."""
    files = dict(REPOSITORY, **pages)
    with tempfile.TemporaryDirectory() as root:
        write_tree(root, files)
        return build_wiki.Wiki(Path(root, "docs"), sorted(files), COMMIT, prefix="docs/")


class NameTests(unittest.TestCase):
    def test_a_name_is_the_path_in_capitalised_words(self):
        cases = {
            "README.md": "Home",
            "petz/README.md": "Petz",
            "petz/original-game/README.md": "Petz-Original-Game",
            "petz/world/bugs/port/riding-sled_jumped.md": "Petz-World-Bugs-Port-Riding-Sled-Jumped",
            "oddballz/testing/tests.md": "Oddballz-Testing-Tests",
            "setup/c++-and.notes.md": "Setup-C-Andnotes",
        }
        for path, name in cases.items():
            with self.subTest(path=path):
                self.assertEqual(build_wiki.page_name(path), name)

    def test_agents_and_github_files_are_not_pages(self):
        self.assertEqual(sorted(build({}).output), ["Guide-Topic-One.md", "Guide-Topic-Two.md", "Guide-Topicthree.md",
                                                    "Guide.md", "Home.md", "_Footer.md", "_Sidebar.md"])

    def test_two_pages_with_one_name_fail_naming_both(self):
        wiki = build({"guide/a-b.md": "# A\n", "guide/a_b.md": "# B\n"})
        self.assertEqual(wiki.errors, ["guide/a-b.md and guide/a_b.md both become the wiki page Guide-A-B"])

    def test_names_that_differ_only_in_case_collide(self):
        wiki = build({"guide/macos.md": "# A\n", "guide/macOS.md": "# B\n"})
        self.assertEqual(wiki.errors, ["guide/macOS.md and guide/macos.md both become the wiki page Guide-Macos"])


class LinkTests(unittest.TestCase):
    def test_every_link_form_is_rewritten(self):
        wiki = build({"guide/forms.md": FORMS})
        self.assertEqual(wiki.errors, [])
        self.assertEqual(wiki.output["Guide-Forms.md"], FORMS_IN_THE_WIKI)
        self.assertEqual((wiki.rewritten, wiki.file_links), (22, 8))

    def test_many_adjacent_replacements_preserve_unchanged_links_and_error_offsets(self):
        group = "[one](topic-one.md)[web](https://example.com)[two](topic-three.md)"
        page = "# Index\n\n" + group * 100 + "\n[next](missing.md) [again](topic-one.md)\n"
        wiki = build({"guide/index.md": page, "guide/topic-three.md": "# Three\n"})
        self.assertEqual(wiki.errors, ["guide/index.md:4: link 'missing.md' resolves to no page or file"])
        self.assertEqual(wiki.output["Guide-Index.md"],
                         page.replace("topic-one.md", "Guide-Topic-One").replace("topic-three.md", "Guide-Topic-Three"))

    def test_code_is_left_as_written(self):
        wiki = build({"guide/code.md": CODE})
        self.assertEqual(wiki.errors, [])
        self.assertEqual(wiki.output["Guide-Code.md"], CODE.replace("](topic-one.md)", "](Guide-Topic-One)"))
        self.assertEqual(wiki.rewritten, 2)

    def test_broken_links_and_anchors_are_errors_with_page_and_line(self):
        self.assertEqual(build({"guide/broken.md": BROKEN}).errors, [
            "guide/broken.md:3: link 'nothing.md' resolves to no page or file",
            "guide/broken.md:4: link '../../elsewhere/file.md' resolves to no page or file",
            "guide/broken.md:5: link '../data/table.tsv/' resolves to no page or file",
            "guide/broken.md:6: link 'topic-one.md#nowhere': guide/topic-one.md has no anchor #nowhere",
            "guide/broken.md:7: link 'topic-one.md#set-up-2': guide/topic-one.md has no anchor #set-up-2",
            "guide/broken.md:8: link '#nowhere': guide/broken.md has no anchor #nowhere",
        ])


class AnchorTests(unittest.TestCase):
    def test_anchors_follow_github_heading_slugs(self):
        cases = {
            "File > Local Files": "file--local-files",
            "[Engine](petz/engine/README.md)": "engine",
            "`Sprite_Hole` and MakeHoleHere": "sprite_hole-and-makeholehere",
            "Walret\N{RIGHT SINGLE QUOTATION MARK}s Lollipop": "walrets-lollipop",
            "Eat state 37 and toss states 79\N{EN DASH}81": "eat-state-37-and-toss-states-7981",
            "Bug reports (Help > Report a Bug...)": "bug-reports-help--report-a-bug",
            "_Emphasis_ and **strong** &amp; more": "emphasis-and-strong--more",
        }
        for heading, anchor in cases.items():
            with self.subTest(heading=heading):
                self.assertEqual(build_wiki.slug(heading), anchor)

    def test_repeated_headings_and_html_anchors(self):
        text = "# A\n\n## B\n\n## B\n\n### B\n\n<a id=\"c\"></a> <span name='d'>\n\n`<a id=\"e\">` is code\n"
        self.assertEqual(build_wiki.Page("page.md", text).anchors, {"a", "b", "b-1", "b-2", "c", "d"})


class GeneratedPageTests(unittest.TestCase):
    def test_home_is_the_root_readme(self):
        self.assertEqual(build({}).output["Home.md"], HOME)

    def test_the_sidebar_lists_the_folder_indexes_in_the_order_of_the_root_readme(self):
        wiki = build(SIDEBAR_PAGES)
        self.assertEqual(wiki.errors, [])
        self.assertEqual(wiki.output["_Sidebar.md"], SIDEBAR)

    def test_the_footer_names_the_source_and_the_commit(self):
        self.assertEqual(build({}).output["_Footer.md"], (
            "Generated from [Reframed](https://github.com/PetzReframed/Reframed) at commit `0123456`. "
            "Edit the pages there; edits made in this wiki are replaced at the next publication.\n"))

    def test_the_output_is_deterministic_and_has_lf_line_endings(self):
        pages = {"guide/forms.md": FORMS, "guide/crlf.md": "# CRLF\r\n\r\n[back](topic-one.md)\r\n"}
        first, second = build(pages), build(pages)
        self.assertEqual(first.output, second.output)
        self.assertEqual(first.output["Guide-Crlf.md"], "# CRLF\n\n[back](Guide-Topic-One)\n")
        self.assertFalse(any("\r" in text for text in first.output.values()))


class CommandTests(unittest.TestCase):
    def run_main(self, files, out):
        stdout, stderr = io.StringIO(), io.StringIO()
        with tempfile.TemporaryDirectory() as docs:
            write_tree(docs, files)
            with mock.patch.object(build_wiki, "list_files", lambda _docs: ("", sorted(files))), \
                    contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(stderr):
                code = build_wiki.main(["--docs", docs, "--out", str(out), "--commit", COMMIT])
        return code, stdout.getvalue(), stderr.getvalue()

    def test_the_pages_are_written_with_a_summary(self):
        with tempfile.TemporaryDirectory() as parent:
            out = Path(parent, "wiki")
            code, stdout, stderr = self.run_main(TREE, out)
            self.assertEqual((code, stdout, stderr),
                             (0, "Wiki: 5 pages, 0 links rewritten, 1 file links, 0 errors\n", ""))
            self.assertEqual(sorted(path.name for path in out.iterdir()), sorted(build({}).output))
            self.assertEqual(Path(out, "Home.md").read_bytes(), HOME.encode())

    def test_errors_fail_the_build_and_nothing_is_written(self):
        with tempfile.TemporaryDirectory() as parent:
            out = Path(parent, "wiki")
            files = dict(TREE, **{"guide/broken.md": "# Broken\n\n[missing](nothing.md)\n"})
            code, stdout, stderr = self.run_main(files, out)
            self.assertEqual((code, stdout), (1, "Wiki: 6 pages, 0 links rewritten, 1 file links, 1 errors\n"))
            self.assertEqual(stderr, "guide/broken.md:3: link 'nothing.md' resolves to no page or file\n")
            self.assertFalse(out.exists())

    def test_a_folder_that_is_not_empty_is_refused(self):
        with tempfile.TemporaryDirectory() as out:
            Path(out, "old.md").write_bytes(b"old\n")
            with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as stop:
                build_wiki.main(["--docs", out, "--out", out, "--commit", COMMIT])
            self.assertEqual(stop.exception.code, 2)


class RepositoryTests(unittest.TestCase):
    """The docs folder inside a code repository, as in this one: pages link the code."""

    def test_pages_are_named_by_their_path_in_the_docs_folder(self):
        wiki = build_in_repository({"docs/guide/inside.md": INSIDE})
        self.assertEqual(wiki.errors, [])
        self.assertEqual(sorted(wiki.output), ["Guide-Inside.md", "Guide.md", "Home.md", "_Footer.md", "_Sidebar.md"])

    def test_links_out_of_the_docs_folder_lead_to_the_repository_on_github(self):
        wiki = build_in_repository({"docs/guide/inside.md": INSIDE})
        self.assertEqual(wiki.output["Guide-Inside.md"], INSIDE_IN_THE_WIKI)
        self.assertEqual((wiki.rewritten, wiki.file_links), (3, 6))

    def test_links_to_nothing_in_the_repository_or_out_of_it_are_errors(self):
        wiki = build_in_repository({"docs/guide/out.md": "# Out\n\n[missing code](../../web/missing.js)\n"
                                                         "[out of the repository](../../../file.md)\n"})
        self.assertEqual(wiki.errors, [
            "guide/out.md:3: link '../../web/missing.js' resolves to no page or file",
            "guide/out.md:4: link '../../../file.md' resolves to no page or file",
        ])

    def test_the_footer_names_the_docs_folder(self):
        self.assertEqual(build_in_repository({}).output["_Footer.md"], (
            "Generated from [Reframed/docs](https://github.com/PetzReframed/Reframed/tree/main/docs) at commit "
            "`0123456`. Edit the pages there; edits made in this wiki are replaced at the next publication.\n"))


@unittest.skipUnless((DOCS / "README.md").is_file() and (ROOT / ".git").exists(), "needs a checkout of the repository")
class DocumentationTests(unittest.TestCase):
    def test_the_documentation_builds_without_errors(self):
        prefix, files = build_wiki.list_files(DOCS)
        self.assertEqual(prefix, "docs/")
        wiki = build_wiki.Wiki(DOCS, files, COMMIT, prefix=prefix)
        self.assertEqual(wiki.errors, [])
        self.assertIn("Home.md", wiki.output)
        self.assertGreater(wiki.rewritten, 0)


if __name__ == "__main__":
    unittest.main()
