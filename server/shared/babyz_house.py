"""Only the stock house and the hashed files its entry page references can enter the game image."""
import hashlib
import re

HOUSE_MARKER = 'stock-house.sha256'
ASSET_TYPES = {'js': 'text/javascript', 'mjs': 'text/javascript', 'css': 'text/css',
               'png': 'image/png', 'wav': 'audio/wav', 'json': 'application/json', 'flac': 'audio/flac'}
ASSET_LIMIT = 32768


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
    if (marker.strip() != digest.encode('ascii') or b'id="babyz-stock-form"' not in page or
            b'id="babyz-saved-baby"' in page):
        raise ValueError('Expected the stock house from the Babyz asset build')
    return digest
