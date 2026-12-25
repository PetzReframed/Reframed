"""Build the GitHub wiki from the docs folder of this repository.

The wiki of this repository is a generated, one-way copy of the pages in docs/ (docs/setup/wiki.md). Every Markdown
page becomes a wiki page named after its path in the docs folder, every relative link becomes the name of a wiki page
or a link to the file or folder in this repository on GitHub, and code is left as written. Home, the sidebar and the
footer are generated. A link that resolves to nothing, an anchor that its page lacks and two pages with one name are
errors; then nothing is written.

    python3 .github/wiki/build_wiki.py --docs docs --out <new folder> --commit <sha>

Standard library only, so that the workflow runs it with the runner's own Python.
"""

import argparse
import html
import posixpath
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import quote, unquote

DOCS_REPO = "PetzReframed/Reframed"
BRANCH = "main"
# The sidebar has a section for the folder of each game, then one for the shared and project-wide folders.
GAME_SECTIONS = {"petz": "Petz 5", "oddballz": "Oddballz", "babyz": "Babyz"}
SHARED_SECTION = "Shared across games, and project-wide"

ABSOLUTE = re.compile(r"[A-Za-z][A-Za-z0-9+.-]*:|//")
FENCE = re.compile(r"(`{3,})[^`]*$|(~{3,})")
CLOSING_FENCE = re.compile(r" {0,3}(`{3,}|~{3,})[ \t]*$")
HEADING = re.compile(r"(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$")
RULE = re.compile(r"([-*_])[ \t]*(?:\1[ \t]*){2,}$")
LIST_ITEM = re.compile(r"([-+*]|(\d{1,9})[.)])([ \t]+|$)")
LIST_MARKERS = re.compile(r"(?:[ \t]*(?:[-+*]|\d{1,9}[.)])[ \t]+)*")
DEFINITION = re.compile(r"[ \t]*\[(?!\^)(?:[^\[\]\\\n]|\\.)+\]:[ \t]*\n?[ \t]*(?:<([^<>\n]*)>|([^\s<]\S*))(?!\S)")
ESCAPE_OR_TICKS = re.compile(r"\\.|`+", re.S)
SPACE = re.compile(r"[ \t]*(?:\n[ \t]*)?")
HTML_TAG = re.compile(r"<[A-Za-z][^<>]*>")
HTML_ANCHOR = re.compile(r"\s(?:id|name)\s*=\s*(?:\"([^\"]*)\"|'([^']*)')")


def list_files(docs):
    """The docs folder's path in its repository ("docs/", or "" at the root) and the repository's files by their paths.

    The files are the tracked ones and, in a working copy, new ones that Git does not ignore. In the workflow's fresh
    checkout these are the tracked files, also those its sparse checkout leaves out; locally the build also previews
    pages not yet added. A file of the docs folder counts only while it is on disk, since its page is read.
    """
    def git(*args):
        return subprocess.run(["git", "-C", str(docs), *args], check=True, capture_output=True).stdout.decode("utf-8")
    prefix = git("rev-parse", "--show-prefix").strip()
    listing = git("ls-files", "-z", "--cached", "--others", "--exclude-standard", "--full-name", "--", ":/")
    return prefix, sorted({path for path in listing.split("\0")
                           if path and not (path.startswith(prefix) and not Path(docs, path[len(prefix):]).is_file())})


def is_page(path):
    return path.endswith(".md") and posixpath.basename(path) != "AGENTS.md" and not path.startswith(".github/")


def page_name(path):
    """Wiki name of a page: Home for the root README, the folder path for a folder's README, else path and stem."""
    if path == "README.md":
        return "Home"
    folder, file = posixpath.split(path)
    words = re.split(r"[/_-]", folder if file == "README.md" else posixpath.join(folder, file[:-len(".md")]))
    words = [re.sub(r"[^A-Za-z0-9]", "", word) for word in words]
    return "-".join(word[0].upper() + word[1:] for word in words if word)


def scan(lines):
    """Find the text of a page outside code.

    Returns the chunks, [first, last] line ranges that are one inline context each (a paragraph, a heading or a table
    row), and the headings, {line: (level, text)}. Lines of fenced and indented code belong to no chunk. Indented code
    is told from the continuation lines of list items by following the open list items, as CommonMark does. Block
    quotes and setext headings are not followed: their lines count as paragraph text.
    """
    chunks, headings = [], {}
    items = []  # content columns of the open list items
    fence = None  # (character, length, column of the list item that holds it)
    paragraph = False  # an open paragraph takes the next line unless that line starts another block
    for number, line in enumerate(lines):
        text = line.expandtabs(4)
        content = text.lstrip(" ")
        indent = len(text) - len(content)
        if fence:
            char, length, column = fence
            if not content or indent >= column:
                closing = CLOSING_FENCE.match(text[column:])
                if closing and closing.group(1)[0] == char and len(closing.group(1)) >= length:
                    fence = None
                continue
            fence = None  # a line left of its list item ends the item and the code in it
        if not content:
            paragraph = False
            continue
        depth = 0
        while depth < len(items) and indent >= items[depth]:
            depth += 1
        column = items[depth - 1] if depth else 0
        start = item = None
        if indent - column <= 3:
            item = LIST_ITEM.match(content)
            if FENCE.match(content):
                start = "fence"
            elif HEADING.match(content):
                start = "heading"
            elif RULE.match(content):
                start = "rule"
            elif item and not (paragraph and (item.group(2) not in (None, "1") or not content[item.end():].strip())):
                start = "item"
            elif content.startswith("|"):
                start = "row"
        if paragraph and start is None:
            chunks[-1][1] = number
            continue
        del items[depth:]
        if start is None and indent - column >= 4:
            continue  # indented code
        if start == "fence":
            run = FENCE.match(content)
            run = run.group(1) or run.group(2)
            fence = (run[0], len(run), column)
            paragraph = False
            continue
        chunks.append([number, number])
        paragraph = start in (None, "row")
        if start == "heading":
            heading = HEADING.match(content)
            headings[number] = (len(heading.group(1)), heading.group(2) or "")
        elif start == "item":
            rest = content[item.end():]
            spaces = len(item.group(3))
            items.append(indent + len(item.group(1)) + (spaces if rest and spaces <= 4 else 1))
            paragraph = bool(rest.strip())
    return chunks, headings


def code_spans(text):
    """(start, end) of each code span of a piece of inline Markdown, which may run over several lines."""
    spans = []
    position = 0
    while True:
        run = ESCAPE_OR_TICKS.search(text, position)
        if not run:
            return spans
        position = run.end()
        if run.group()[0] == "`":
            closing = re.compile("(?<!`)" + run.group() + "(?!`)").search(text, position)
            if closing:
                spans.append((run.start(), closing.end()))
                position = closing.end()


def without_code(text):
    for start, end in reversed(code_spans(text)):
        text = text[:start] + " " * (end - start) + text[end:]
    return text


def plain_text(markdown):
    """Inline Markdown as a reader sees it: code keeps its content, links and emphasis their text, HTML tags go."""
    parts, last = [], 0
    for start, end in code_spans(markdown) + [(len(markdown), len(markdown))]:
        part = markdown[last:start]
        part = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", part)
        part = re.sub(r"\[([^\]]*)\](?:\([^)]*\)|\[[^\]]*\])", r"\1", part)
        part = re.sub(r"<[A-Za-z/!?][^<>]*>", "", part)
        part = re.sub(r"(?<![\\\w])[*_]+|(?<!\\)[*_]+(?!\w)", "", part)
        part = re.sub(r"\\([!-/:-@\[-`{-~])", r"\1", part)
        parts.append(html.unescape(part))
        code = markdown[start:end].strip("`").replace("\n", " ")
        parts.append(code[1:-1] if code[:1] == code[-1:] == " " and code.strip() else code)
        last = end
    return "".join(parts).strip()


def slug(heading):
    """GitHub's anchor of a heading: its text in lower case without punctuation, spaces as hyphens."""
    return re.sub(r"[^\w\- ]", "", plain_text(heading).lower()).replace(" ", "-")


def inline_destination(text, position):
    """(start, end, after) of the destination of an inline link whose "(" is at position, or None."""
    if not text.startswith("(", position):
        return None
    start = SPACE.match(text, position + 1).end()
    if text.startswith("<", start):
        end = start + 1
        while end < len(text) and text[end] not in "<>\n":
            end += 2 if text[end] == "\\" else 1
        if not text.startswith(">", end):
            return None
        start, after = start + 1, end + 1
    else:
        end, depth = start, 0
        while end < len(text) and text[end] > " " and (text[end] != ")" or depth):
            if text[end] == "\\":
                end += 1
            elif text[end] in "()":
                depth += 1 if text[end] == "(" else -1
            end += 1
        after = end
    position = SPACE.match(text, after).end()
    if after < position < len(text) and text[position] in "\"'(":
        close = ")" if text[position] == "(" else text[position]
        position += 1
        while position < len(text) and text[position] != close:
            position += 2 if text[position] == "\\" else 1
        position = SPACE.match(text, position + 1).end()
    return (start, end, position + 1) if text.startswith(")", position) else None


def destinations(text):
    """(start, end, image) of each link destination of a chunk: its reference definitions, inline links and images."""
    found = []
    position = LIST_MARKERS.match(text).end()
    while True:
        definition = DEFINITION.match(text, position)
        if not definition:
            break
        group = 1 if definition.group(1) is not None else 2
        found.append((definition.start(group), definition.end(group), False))
        position = text.find("\n", definition.end()) + 1
        if not position:
            return found
    code = dict(code_spans(text))
    openers = []  # [image, active] for each "[" not closed yet
    while position < len(text):
        char = text[position]
        if position in code:
            position = code[position]
            continue
        if char == "\\":
            position += 2
            continue
        if char == "[":
            openers.append([text[position - 1:position] == "!", True])
        elif char == "]" and openers:
            image, active = openers.pop()
            link = inline_destination(text, position + 1) if active else None
            if link:
                found.append((link[0], link[1], image))
                if not image:  # a link holds no other link; an image may sit in one
                    for opener in openers:
                        opener[1] = opener[0]
                position = link[2]
                continue
        position += 1
    return found


class Page:
    """One Markdown page: its lines, its text outside code, its headings and anchors."""

    def __init__(self, path, text):
        self.path = path
        self.lines = text.split("\n")
        self.chunks, self.headings = scan(self.lines)
        self.title = next((plain_text(heading) for level, heading in self.headings.values() if level == 1), None)
        self.anchors, seen = set(), {}
        for _level, heading in self.headings.values():
            anchor = slug(heading)
            self.anchors.add(f"{anchor}-{seen[anchor]}" if anchor in seen else anchor)
            seen[anchor] = seen.get(anchor, 0) + 1
        for first, last in self.chunks:
            text = "\n".join(self.lines[first:last + 1])
            if "<" not in text:
                continue
            for tag in HTML_TAG.finditer(without_code(text)):
                for match in HTML_ANCHOR.finditer(tag.group()):
                    self.anchors.add(match.group(1) or match.group(2) or "")


class Wiki:
    """The wiki pages built from the pages in the docs folder of a checkout, with the errors found on the way.

    files are the repository's files by their paths in it, and prefix is the docs folder's path there ("docs/", or ""
    when the docs folder is the repository's root). Pages and errors name a page by its path in the docs folder.
    """

    def __init__(self, docs, files, commit, docs_repo=DOCS_REPO, branch=BRANCH, prefix=""):
        self.files, self.folders, self.prefix = set(files), set(), prefix
        for path in files:
            folder = posixpath.dirname(path)
            while folder and folder not in self.folders:
                self.folders.add(folder)
                folder = posixpath.dirname(folder)
        self.docs_repo, self.branch = docs_repo, branch
        paths = sorted(path[len(prefix):] for path in files if path.startswith(prefix))
        self.pages = {path: Page(path, Path(docs, path).read_text(encoding="utf-8")) for path in paths if is_page(path)}
        self.names, self.errors, taken = {}, [], {}
        for path in self.pages:
            name = self.names[path] = page_name(path)
            if not name:
                self.errors.append(f"{path} gives no wiki page name")
            elif name.lower() in taken:
                self.errors.append(f"{taken[name.lower()]} and {path} both become the wiki page {name}")
            taken.setdefault(name.lower(), path)
        if "README.md" not in self.pages:
            self.errors.append("README.md, the source of Home, is missing")
        self.rewritten = self.file_links = 0
        self.heading_links = []  # pages that the headings of the root README link, in order
        self.output = {self.names[path] + ".md": self.convert(page) for path, page in self.pages.items()}
        self.output["_Sidebar.md"] = self.sidebar()
        folder = f"/tree/{branch}/{quote(prefix.rstrip('/'))}" if prefix else ""
        self.output["_Footer.md"] = (
            f"Generated from [{posixpath.join(docs_repo.split('/')[-1], prefix).rstrip('/')}]"
            f"(https://github.com/{docs_repo}{folder}) at commit `{commit[:7]}`. "
            "Edit the pages there; edits made in this wiki are replaced at the next publication.\n")

    def summary(self):
        return (f"{len(self.pages)} pages, {self.rewritten} links rewritten, {self.file_links} file links, "
                f"{len(self.errors)} errors")

    def convert(self, page):
        lines = list(page.lines)
        for first, last in page.chunks:
            text = "\n".join(lines[first:last + 1])
            if "[" not in text:
                continue
            pieces = []
            copied = 0
            for start, end, image in destinations(text):
                url = text[start:end]
                try:
                    new, target = self.resolve(page.path, url, image)
                except ValueError as error:
                    line = first + text.count("\n", 0, start) + 1
                    self.errors.append(f"{page.path}:{line}: {error}")
                    continue
                if target and page.path == "README.md" and first in page.headings:
                    self.heading_links.append(target)
                if new != url:
                    pieces.extend((text[copied:start], new))
                    copied = end
            if pieces:
                pieces.append(text[copied:])
                lines[first:last + 1] = "".join(pieces).split("\n")
        return "\n".join(lines)

    def resolve(self, source, url, image):
        """The wiki form of a link destination of page source, and the page that it leads to (None for others)."""
        if not url or ABSOLUTE.match(url):
            return url, None
        path, mark, fragment = url.partition("#")
        if not path:
            self.check_anchor(source, url, fragment)
            return url, None
        target = unquote(path)
        # The target's path in the repository; as on GitHub, a path that starts with "/" starts at its root.
        base = "" if target.startswith("/") else posixpath.dirname(self.prefix + source)
        target = posixpath.normpath(posixpath.join(base, target.lstrip("/")))
        target = "" if target == "." else target
        inside = f"{target}/".startswith(self.prefix)
        doc = f"{target}/"[len(self.prefix):-1] if inside else None  # its path in the docs folder
        page = None
        if doc in self.pages and not path.endswith("/"):
            page = doc
        elif inside and posixpath.join(doc, "README.md") in self.pages:
            page = posixpath.join(doc, "README.md")
        elif target in self.files and not path.endswith("/") or target == "" or target in self.folders:
            self.file_links += 1
            kind = "tree" if target not in self.files else "raw" if image else "blob"
            return f"https://github.com/{self.docs_repo}/{kind}/{self.branch}/{quote(target)}{mark}{fragment}", None
        if page is None:
            raise ValueError(f"link {url!r} resolves to no page or file")
        self.check_anchor(page, url, fragment)
        self.rewritten += 1
        return self.names[page] + mark + fragment, page

    def check_anchor(self, page, url, fragment):
        if fragment and unquote(fragment) not in self.pages[page].anchors:
            raise ValueError(f"link {url!r}: {page} has no anchor #{unquote(fragment)}")

    def sidebar(self):
        """Home, then the folder index pages two levels deep: each game's folder, then the other folders.

        Folders follow the order in which the headings of the root README link their index pages; the others follow
        by path. Sections are bold paragraphs, not headings, so that no anchor of the sidebar shadows one of a page.
        """
        rank = {}
        for path in self.heading_links:
            rank.setdefault(path, len(rank))
        indexes = sorted((path for path in self.pages if path.endswith("/README.md") and path.count("/") <= 2),
                         key=lambda path: (rank.get(path, len(rank)), path))
        sections = [(title, [path for path in indexes if path.split("/")[0] == folder])
                    for folder, title in GAME_SECTIONS.items()]
        sections.append((SHARED_SECTION, [path for path in indexes if path.split("/")[0] not in GAME_SECTIONS]))
        lines = ["[Home](Home)"]
        for title, entries in sections:
            if entries:
                lines += ["", f"**{title}**", ""]
            for path in entries:
                folder = posixpath.dirname(path)
                if posixpath.join(posixpath.dirname(folder), "README.md") in entries:
                    continue  # listed under its parent folder
                lines.append(self.sidebar_entry(path, ""))
                lines += [self.sidebar_entry(child, "  ") for child in entries
                          if posixpath.dirname(posixpath.dirname(child)) == folder]
        return "\n".join(lines) + "\n"

    def sidebar_entry(self, path, indent):
        title = re.sub(r"([][\\`*_<>])", r"\\\1", self.pages[path].title or self.names[path])
        return f"{indent}- [{title}]({self.names[path]})"


def main(argv=None):
    parser = argparse.ArgumentParser(description="Build the GitHub wiki pages from the docs folder of this repository.")
    parser.add_argument("--docs", required=True, type=Path, help="the docs folder of a checkout")
    parser.add_argument("--out", required=True, type=Path, help="a new or empty folder for the wiki pages")
    parser.add_argument("--commit", required=True, help="the commit the pages come from, named in the footer")
    parser.add_argument("--docs-repo", default=DOCS_REPO, help="this repository on GitHub, as owner/name")
    parser.add_argument("--branch", default=BRANCH, help="the branch that links to other files point to")
    args = parser.parse_args(argv)
    if args.out.exists() and any(args.out.iterdir()):
        parser.error(f"{args.out} is not empty")
    prefix, files = list_files(args.docs)
    wiki = Wiki(args.docs, files, args.commit, args.docs_repo, args.branch, prefix)
    for error in wiki.errors:
        print(error, file=sys.stderr)
    print(f"Wiki: {wiki.summary()}")
    if wiki.errors:
        return 1
    args.out.mkdir(parents=True, exist_ok=True)
    for name, text in sorted(wiki.output.items()):
        (args.out / name).write_bytes(text.encode("utf-8"))
    return 0


if __name__ == "__main__":
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(errors="backslashreplace")
    sys.exit(main())
