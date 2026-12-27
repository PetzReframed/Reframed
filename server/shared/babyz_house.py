"""Only the stock house and the hashed files its entry page references can enter the game image."""
import hashlib
from pathlib import Path
import re

HOUSE_MARKER = 'stock-house.sha256'
ASSET_TYPES = {'js': 'text/javascript', 'mjs': 'text/javascript', 'css': 'text/css',
               'png': 'image/png', 'wav': 'audio/wav', 'json': 'application/json', 'flac': 'audio/flac'}
ASSET_LIMIT = 32768
CHOOSER_OPENING = b'<!-- babyz-card -->'
CHOOSER_CLOSING = b'<!-- /babyz-card -->'
# Keep the chooser a plain link even before the language catalogue loads.
CHOOSER_CARD = (b'<li><a href="/babyz/" data-game="babyz"><span class="tile">'
                b'<img src="/babyz/icons/icon-192.png" alt="" width="96" height="96"></span>'
                b'<span class="card-heading"><span class="name" id="babyz-name">Babyz Reframed</span>'
                b'<span class="play"><span data-i18n="chooser.play">Play in browser</span>'
                b'<span aria-hidden="true">&#8599;</span></span></span></a>'
                b'<div class="downloads"><span id="babyz-download" data-i18n="chooser.download">Download</span>'
                b'<div class="platforms">'
                b'<a id="babyz-windows" aria-labelledby="babyz-download babyz-name babyz-windows" '
                b'href="https://github.com/PetzReframed/Reframed/releases/latest/download/Babyz-Reframed-windows-x64.exe">Windows</a>'
                b'<a id="babyz-macos" aria-labelledby="babyz-download babyz-name babyz-macos" '
                b'href="https://github.com/PetzReframed/Reframed/releases/latest/download/Babyz-Reframed-macos-universal.dmg">macOS</a>'
                b'<a id="babyz-linux" aria-labelledby="babyz-download babyz-name babyz-linux" '
                b'href="https://github.com/PetzReframed/Reframed/releases/latest/download/Babyz-Reframed-linux-x64.deb">Linux</a>'
                b'</div></div></li>')


def is_asset_name(name):
    return isinstance(name, str) and bool(re.fullmatch(r'[a-f0-9]{64}\.[a-z]+', name)) and name[65:] in ASSET_TYPES


def referenced_assets(page):
    names = set(re.findall(r'"\./assets/([^"]+)"', page.decode('utf-8')))
    if len(names) > ASSET_LIMIT:
        raise ValueError('Too many Babyz resources')
    for name in names:
        if not is_asset_name(name):
            raise ValueError(f'Invalid Nursery resource name: {name}')
    return names


def stock_page_digest(page, marker):
    digest = hashlib.sha256(page).hexdigest()
    stock = b'id="babyz-stock-form"' in page or b'data-babyz-stock-house="true"' in page
    if marker.strip() != digest.encode('ascii') or not stock or b'id="babyz-saved-baby"' in page:
        raise ValueError('Expected the stock house from the Babyz asset build')
    return digest


def load_babyz_nursery(directory):
    """Load only files referenced by the prepared Nursery or stock house page."""
    root = Path(directory).resolve(strict=True)
    index = root / 'index.html'
    if index.resolve(strict=True) != index:
        raise ValueError('Linked Nursery index')
    page = index.read_bytes()
    # Each route: the body, its media type, its ETag and the file, by which the server finds its prepared gzip and
    # brotli (babyz_compression).
    routes = {'/babyz/': (page, 'text/html; charset=utf-8', f'"{hashlib.sha256(page).hexdigest()}"', index)}
    for name in referenced_assets(page):
        path = root / 'assets' / name
        if path.resolve(strict=True) != path:
            raise ValueError(f'Linked Nursery resource: {name}')
        body = path.read_bytes()
        digest, extension = name.split('.')
        if hashlib.sha256(body).hexdigest() != digest:
            raise ValueError(f'Nursery resource hash mismatch: {name}')
        routes[f'/babyz/assets/{name}'] = (body, ASSET_TYPES[extension], f'"{digest}"', path)
    return routes


def load_stock_house(directory):
    """Only the stock build marks its finished page. Private Nursery and saved-baby pages stay separate."""
    root = Path(directory)
    routes = load_babyz_nursery(root)
    marker = root / HOUSE_MARKER
    if not marker.is_file() or marker.resolve() != root.resolve() / HOUSE_MARKER:
        raise ValueError('Expected the stock house from the Babyz asset build')
    stock_page_digest(routes['/babyz/'][0], marker.read_bytes())
    return routes


def requested_part(header, size):
    """The first and last byte a Range header asks for of a body of this size, or None for no header, several
    ranges or one that cannot be met. The whole body is then the answer, which a server may always give."""
    match = re.fullmatch(r'bytes=(\d*)-(\d*)', header or '')
    if not match or not (match[1] or match[2]):
        return None
    if not match[1]:
        start, end = max(0, size - int(match[2])), size - 1
    else:
        start, end = int(match[1]), min(int(match[2]), size - 1) if match[2] else size - 1
    return (start, end) if start <= end else None


def with_babyz_card(page):
    """Replace the Coming soon placeholder in /games/ with the playable Babyz Reframed link."""
    if page.count(CHOOSER_OPENING) != 1 or page.count(CHOOSER_CLOSING) != 1:
        return page
    before, _, rest = page.partition(CHOOSER_OPENING)
    _, end, after = rest.partition(CHOOSER_CLOSING)
    if not end:
        return page
    return before + CHOOSER_CARD + after
