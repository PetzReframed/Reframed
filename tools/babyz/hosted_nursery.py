"""Materialize the generated Nursery HTML and its resources for a static HTTP mount."""

from base64 import b64decode
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path, PurePosixPath
import re
import shutil
from tempfile import TemporaryDirectory

from tools.babyz.page_modules import NAMESPACE
from tools.shared.prepare_http_compression import prepare


class _InlineAssets(HTMLParser):
    """Locate the authored inline assets, preserving all surrounding HTML verbatim."""

    def __init__(self, page):
        super().__init__(convert_charrefs=False)
        self.page = page
        self.lines = [0, *(match.end() for match in re.finditer("\n", page))]
        self.active = None
        self.blocks = []

    def source_offset(self):
        line, column = self.getpos()
        return self.lines[line - 1] + column

    def handle_starttag(self, tag, attrs):
        if tag == 'script' and (not attrs or attrs == [('type', 'module')]):
            kind = 'mjs' if attrs else 'js'
        elif tag == 'script' and attrs == [('type', 'importmap')]:
            kind = 'importmap'
        elif tag == 'style' and not attrs:
            kind = 'css'
        else:
            return
        start = self.source_offset()
        self.active = (tag, kind, start, start + len(self.get_starttag_text()))

    def handle_endtag(self, tag):
        if self.active and self.active[0] == tag:
            _, kind, start, content = self.active
            close = self.source_offset()
            self.blocks.append((start, self.page.index('>', close) + 1, kind, self.page[content:close]))
            self.active = None

    def fragments(self):
        self.feed(self.page)
        self.close()
        offset = 0
        for start, end, kind, body in self.blocks:
            yield 'html', self.page[offset:start]
            yield kind, body
            offset = end
        yield 'html', self.page[offset:]


def _module_names(files):
    """A pattern for the quoted bare names of the files' modules, or None without modules."""
    names = sorted(files, key=len, reverse=True)
    return re.compile("(['\"])(" + "|".join(map(re.escape, names)) + r")\1") if names else None


def _renamed(text, files):
    """The text with each quoted bare name replaced by its module's file, a sibling in the assets folder."""
    pattern = _module_names(files)
    if pattern is None:
        return text
    return pattern.sub(lambda match: match[1] + './' + files[match[2]].removeprefix('./assets/') + match[1], text)


def _page_modules(imports, asset):
    """Write an import map's data-URL modules as content-hashed files (page_modules.py), each one's imports of the
    others renamed to their files first. Answers each bare name's file as the page links it."""
    sources = {}
    for name, url in imports.items():
        match = re.fullmatch(r'data:(text/javascript|application/json);base64,([A-Za-z0-9+/=]*)', url)
        extension = PurePosixPath(name).suffix.removeprefix('.')
        if not match or extension not in ('js', 'mjs', 'json') or (match[1] == 'application/json') != (extension == 'json'):
            raise ValueError(f'Unsupported page module: {name}')
        sources[name] = (extension, b64decode(match[2], validate=True).decode('utf-8'))
    pattern = _module_names(sources)
    files = {}
    # A file's name is its content's hash, so a module is written once every module it names has its file.
    while len(files) < len(sources):
        ready = [name for name, (extension, text) in sources.items() if name not in files and
                 (extension == 'json' or all(match[2] in files for match in pattern.finditer(text)))]
        if not ready:
            raise ValueError('The page modules import one another in a cycle')
        for name in ready:
            extension, text = sources[name]
            files[name] = asset((text if extension == 'json' else _renamed(text, files)).encode('utf-8'), extension)
    return files


def write_hosted_nursery(page: str, output: Path) -> None:
    """Accept the Nursery renderer's markup and publish it to a fresh directory."""
    if output.exists():
        raise FileExistsError(f"Nursery output already exists: {output}")
    with TemporaryDirectory(dir=output.parent) as temp:
        stage = Path(temp) / "site"
        assets = stage / "assets"
        assets.mkdir(parents=True)

        def asset(content, extension):
            filename = f"{sha256(content).hexdigest()}.{extension}"
            target = assets / filename
            if not target.exists():
                target.write_bytes(content)
            return f"./assets/{filename}"

        # The renderer emits quoted image src values, JSON strings for its audio bank and the Family Room's songs as
        # quoted attribute values, which a page fetches only when it plays one.
        def media(match):
            mime, encoded = match.groups()
            url = asset(b64decode(encoded, validate=True), {"image/png": "png", "audio/wav": "wav"}.get(mime, "flac"))
            return f'"{url}"'

        placements = {}

        def placement(match):
            rule = match[1]
            index = placements.setdefault(rule, len(placements))
            return f' data-nursery-style="{index}"'

        fragments = list(_InlineAssets(page).fragments())
        # The content security policy refuses an inline import map and data-URL scripts, so the map's modules become
        # files and the page's inline modules name those files instead.
        maps = [_page_modules(json.loads(body)['imports'], asset) for kind, body in fragments if kind == 'importmap']
        modules = {name: file for files in maps for name, file in files.items()}
        stock = 'id="babyz-stock-form"' in page
        parts = []
        styles = []
        for kind, body in fragments:
            if kind == 'importmap':
                # The production mount serves only the files the page names (deploy/server.py load_babyz_nursery).
                files = maps.pop(0)
                parts.append(f'<script type="application/json" data-page-modules>{json.dumps(sorted(files.values()))}</script>')
                # An open house can outlive its release on the server. Load Back Up and its imports in this
                # tab before the first click, independently of the modules that start the game.
                if stock and (backup := files.get(NAMESPACE + 'babyz/backup.mjs')):
                    parts.append(f'<script async type="module" src="{backup}"></script>')
                continue
            if kind in ('js', 'mjs'):
                url = asset(_renamed(body, modules).encode(), kind)
                module = ' type="module"' if kind == 'mjs' else ''
                parts.append(f'<script{module} src="{url}"></script>')
                continue
            body = re.sub(r'"data:(image/png|audio/wav|audio/flac);base64,([A-Za-z0-9+/=]+)"', media, body)
            body = re.sub(r' style="([^"]+)"', placement, body)
            if kind == 'css':
                styles.append(len(parts))
            parts.append(body)

        for index in styles:
            rules = [parts[index], *(f'[data-nursery-style="{i}"] {{ {rule} }}'
                                     for rule, i in placements.items())]
            url = asset("\n".join(rules).encode(), "css")
            parts[index] = f'<link rel="stylesheet" href="{url}">'
        (stage / "index.html").write_text("".join(parts), encoding="utf-8")
        # The page's and its text files' gzip and brotli, which the production server sends (deploy/server.py
        # babyz_compression). Made beside the page, which the tool keeps apart from what it compresses, then moved into
        # it; the server serves only the files the page names, never this folder. Brotli needs Node.js.
        sidecars = Path(temp) / "http-compression"
        prepare(stage, sidecars, "babyz", brotli="node" if shutil.which("node") else None)
        sidecars.rename(stage / "http-compression")
        stage.rename(output)
