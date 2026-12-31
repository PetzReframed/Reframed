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


START_PAGE_STYLE = """
:root { color-scheme:light }
body { margin:0; padding:0; background:#f7f5ef; color:#000; font:12px Tahoma,sans-serif }
#babyz-start-host[data-mounting=true] { position:fixed; inset:0; z-index:9999; background:#f7f5ef }
#babyz-start-host > main { max-width:min(1056px, 100vw) !important; box-sizing:border-box; padding:16px !important; margin:0 auto !important }
#babyz-start-host [data-game-view] { overflow:hidden !important; position:relative;
  width:min(1024px, 100%, calc((100dvh - 32px) * var(--room-aspect, 1024 / 768))) !important;
  aspect-ratio:var(--room-aspect, 1024 / 768); margin:0 auto !important;
  border:0; box-sizing:border-box }
#babyz-start-host [data-game-view] > div:first-child { width:100% !important; height:calc(100% + 26px) !important }
#babyz-start-host :is(#house-toolbar, [data-idle-bar]) { position:absolute; left:0; top:0; right:0; z-index:10001;
  display:flex; align-items:stretch; height:22px; padding:0; box-sizing:border-box;
  background:ButtonFace; color:ButtonText; border:0;
  font:12px Tahoma,sans-serif; user-select:none }
#babyz-start-host :is(#house-toolbar, [data-idle-bar]) nav { display:flex; align-items:stretch; height:100%; min-width:0 }
#babyz-start-host :is(#house-toolbar, [data-idle-bar]) nav button { padding:2px 8px; margin:0; height:100%;
  background:ButtonFace; color:inherit; border:0; border-radius:8px; font:inherit;
  text-align:left; white-space:nowrap; cursor:pointer }
#babyz-start-host .house-menu { box-sizing:border-box; position:fixed; z-index:10002; margin:0; padding:2px; min-width:180px;
  max-width:calc(100vw - 8px); max-height:calc(100dvh - 30px); overflow:auto; flex-direction:column;
  background:ButtonFace; color:ButtonText; border:1px solid ButtonShadow; border-radius:0;
  font:12px Tahoma,sans-serif; box-shadow:2px 2px 3px #0005 }
#babyz-start-host .house-menu:is(:popover-open, [data-menu-open=true]) { display:flex }
#babyz-start-host .house-menu > button { margin:0; padding:2px 8px;
  background:ButtonFace; color:inherit; border:0; border-radius:8px; font:inherit;
  text-align:left; white-space:nowrap; cursor:pointer }
#babyz-start-host .house-menu > button[hidden], #babyz-start-host .house-menu > hr[hidden] { display:none }
#babyz-start-host :is(#house-toolbar nav, [data-idle-bar] nav, .house-menu) > button:disabled { opacity:.5; cursor:wait }
#babyz-start-host :is(#house-toolbar nav, [data-idle-bar] nav, .house-menu) > button:focus-visible {
  outline:3px solid #c99257; outline-offset:3px }
#babyz-start-host .house-menu > hr { align-self:stretch; width:auto; margin:3px 1px }
#babyz-start-host #babyz-photos { color-scheme:light; position:fixed; top:var(--bar-height, 22px); left:0; right:0; bottom:0; width:100%; height:calc(100% - var(--bar-height, 22px));
  max-width:none; max-height:none; margin:0; padding:.75rem; border:0; background:transparent;
  pointer-events:none; z-index:10000 }
#babyz-start-host #babyz-photos > p, #babyz-start-host #babyz-photos > button, #babyz-start-host #babyz-photos [data-browser-options] > * { pointer-events:auto }
@media (max-width:1055px) {
  html:not([data-reframed-desktop=true]) #babyz-start-host > main { padding:8px !important }
  html:not([data-reframed-desktop=true]) #babyz-start-host [data-game-view] {
    width:min(100%, calc((100dvh - 16px) * var(--room-aspect, 1024 / 768))) !important }
  html:not([data-reframed-desktop=true]) #babyz-start-host .house-menu > button { min-height:44px }
}
html[data-reframed-desktop=true], html[data-reframed-desktop=true] body {
  height:100dvh; overflow:hidden; background:#202020 }
html[data-reframed-desktop=true] #babyz-start-host,
html[data-reframed-desktop=true] #babyz-start-host[data-mounting=true] {
  position:fixed; inset:0; background:#202020 }
html[data-reframed-desktop=true] #babyz-start-host > main {
  position:fixed; inset:0; max-width:none !important; width:100% !important; height:100% !important;
  padding:0 !important; margin:0 !important; display:flex; align-items:center; justify-content:center;
  background:#202020 }
html[data-reframed-desktop=true] #babyz-start-host [data-game-view] {
  --desktop-room-width:min(100vw, calc((100dvh - 22px) * var(--room-w, 1024) / var(--room-h, 768)));
  width:var(--desktop-room-width) !important;
  height:calc(22px + var(--desktop-room-width) * var(--room-h, 768) / var(--room-w, 1024)) !important;
  aspect-ratio:auto !important; margin:0 !important }
html[data-reframed-desktop=true] #babyz-start-host [data-game-view] > div:nth-child(2) { top:22px !important }
"""


def write_hosted_nursery(page: str, output: Path, *, start_page: bool = False) -> None:
    """Accept the Nursery renderer's markup and publish it to a fresh directory. With start_page, keep index.html as
    a lightweight Petz/Oddballz-style start screen and serve the full house markup and scripts as a hashed JSON payload."""
    if output.exists():
        raise FileExistsError(f"Nursery output already exists: {output}")
    with TemporaryDirectory(dir=output.parent) as temp:
        stage = Path(temp) / "site"
        assets = stage / "assets"
        assets.mkdir(parents=True)
        created = set()

        def asset(content, extension):
            filename = f"{sha256(content).hexdigest()}.{extension}"
            target = assets / filename
            if not target.exists():
                target.write_bytes(content)
            url = f"./assets/{filename}"
            created.add(url)
            return url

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
        stock = 'id="babyz-stock-form"' in page and 'id="babyz-saved-baby"' not in page
        saved_baby = 'id="babyz-saved-baby"' in page
        if not start_page:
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
        else:
            start_module = modules.get(NAMESPACE + 'babyz/start-page.mjs')
            if not start_module:
                raise ValueError('Start page requires babyz/start-page.mjs in the page import map')
            head_parts, body_parts, raw_styles, classic_scripts, module_scripts = [], [], [], [], []
            seen_style = False
            for kind, body in fragments:
                if kind == 'importmap':
                    maps.pop(0)
                    continue
                if kind in ('js', 'mjs'):
                    url = asset(_renamed(body, modules).encode(), kind)
                    (classic_scripts if kind == 'js' else module_scripts).append(url)
                    continue
                body = re.sub(r'"data:(image/png|audio/wav|audio/flac);base64,([A-Za-z0-9+/=]+)"', media, body)
                body = re.sub(r' style="([^"]+)"', placement, body)
                if kind == 'css':
                    seen_style = True
                    raw_styles.append(body)
                elif not seen_style:
                    head_parts.append(body)
                else:
                    body_parts.append(body)
            style_urls = []
            for css_body in raw_styles:
                rules = [css_body, *(f'[data-nursery-style="{i}"] {{ {rule} }}'
                                     for rule, i in placements.items())]
                style_urls.append(asset("\n".join(rules).encode(), "css"))
            head_html = "".join(head_parts)
            payload_html = re.sub(r'\s*</html>\s*$', '', "".join(body_parts), flags=re.I)
            payload_bytes = json.dumps({
                "format": "babyz-house-payload-v1",
                "styles": style_urls,
                "html": payload_html,
                "scripts": [
                    *({"type": "classic", "src": url} for url in classic_scripts),
                    *({"type": "module", "src": url} for url in module_scripts),
                ],
            }, separators=(",", ":")).encode("utf-8")
            payload_url = asset(payload_bytes, "json")
            start_css = asset(START_PAGE_STYLE.encode("utf-8"), "css")
            start_loader = asset(f'import "./{start_module.removeprefix("./assets/")}";'.encode("utf-8"), "mjs")
            size_match = re.search(r'id="house-controls"[^>]*data-size="(\d+,\d+)"', payload_html)
            room_size = size_match[1] if size_match else "1024,768"
            first_match = re.search(r'data-house-first="([0-9a-f]{64})"', payload_html)
            first_attr = f' data-house-first="{first_match[1]}"' if first_match else ""
            palette_match = re.search(r'id="babyz-photo-palette"[^>]*data-palette="([^"]+)"', payload_html)
            palette_attr = f' data-palette="{palette_match[1]}"' if palette_match else ""
            icon_match = re.search(r'<link rel="apple-touch-icon" href="(\./assets/[0-9a-f]{64}\.png)"', head_html)
            icon_attr = f' data-icon="{icon_match[1]}"' if icon_match else ""
            stock_attr = ' data-babyz-stock-house="true"' if stock else ""
            bundle_match = re.search(r'id="baby-live"[^>]*data-babyz-bundle="([^"]+)"', payload_html)
            bundle_attr = f' data-babyz-bundle="{bundle_match[1]}"' if bundle_match else ""
            saved_marker = '<span id="babyz-saved-baby" hidden></span>' if saved_baby else ""
            backup_preload = ""
            if stock and (backup := modules.get(NAMESPACE + 'babyz/backup.mjs')):
                backup_preload = f'<script async type="module" src="{backup}"></script>\n'
            shell = (
                f'{head_html}<link rel="stylesheet" href="{start_css}">\n'
                f'<div id="babyz-start" data-payload="{payload_url}" data-payload-bytes="{len(payload_bytes)}" '
                f'data-room-size="{room_size}"{icon_attr}{first_attr}{palette_attr}{stock_attr}{bundle_attr}>{saved_marker}</div>\n'
                f'<script type="application/json" data-page-modules>{json.dumps(sorted(created))}</script>\n'
                f'{backup_preload}<script type="module" src="{start_loader}"></script>\n'
                '</html>\n'
            )
            (stage / "index.html").write_text(shell, encoding="utf-8")
        # The page's and its text files' gzip and brotli, which the production server sends (deploy/server.py
        # babyz_compression). Made beside the page, which the tool keeps apart from what it compresses, then moved into
        # it; the server serves only the files the page names, never this folder. Brotli needs Node.js.
        sidecars = Path(temp) / "http-compression"
        prepare(stage, sidecars, "babyz", brotli="node" if shutil.which("node") else None)
        sidecars.rename(stage / "http-compression")
        stage.rename(output)
