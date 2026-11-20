"""Mods deployment settings (port addition, off by default).

The game server holds no packs and proxies nothing: installation is the browser's. These settings only tell
the page whether Options > Mods... exists, which generated catalog it may read, which origins it may fetch
from (added to the Content-Security-Policy connect-src), whether a local package may be imported, and
ceilings that tighten the installer's own limits.
"""
import re
from dataclasses import dataclass
from urllib.parse import urlsplit

from server.shared.runtime_config import ENV_PATH, load_environment_values

KEYS = ('PETZ_MODS_ENABLED', 'PETZ_MODS_CATALOG_URL', 'PETZ_MODS_ALLOWED_ORIGINS', 'PETZ_MODS_ALLOW_LOCAL_IMPORT',
        'PETZ_MODS_MAX_DOWNLOAD_BYTES', 'PETZ_MODS_MAX_EXPANDED_BYTES', 'PETZ_MODS_MAX_FILES', 'PETZ_MODS_BREEDS_ENABLED')
MIB = 1024 * 1024
# The browser installer's own ceilings (web/petz/browser-mod-pack.js); a deployment can only go lower.
MAX_DOWNLOAD_BYTES, MAX_EXPANDED_BYTES, MAX_FILES, MAX_ORIGINS = 129 * MIB, 128 * MIB, 64, 16
ORIGIN = re.compile(r'(https)://([a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?)(?::([0-9]{1,5}))?|(http)://(127\.0\.0\.1|localhost)(?::([0-9]{1,5}))?')


@dataclass(frozen=True)
class ModsConfig:
    enabled: bool = False
    catalog_url: str | None = None
    allowed_origins: tuple = ()
    local_import: bool = False
    max_download_bytes: int = 64 * MIB
    max_expanded_bytes: int = 64 * MIB
    max_files: int = MAX_FILES
    allow_breed_packs: bool = False

    def public(self):
        """What /api/runtime-config gives the page; absent when the feature is off."""
        return {'enabled': True, 'catalogUrl': self.catalog_url, 'allowedOrigins': list(self.allowed_origins),
                'localImport': self.local_import, 'allowBreedPacks': self.allow_breed_packs, 'maxDownloadBytes': self.max_download_bytes,
                'maxExpandedBytes': self.max_expanded_bytes, 'maxFiles': self.max_files}

    def connect_sources(self):
        """Origins the page and its workers may fetch from, besides the game's own."""
        return self.allowed_origins if self.enabled else ()


def origin(text):
    match = ORIGIN.fullmatch(text)
    port = match and (match.group(3) or match.group(6))
    if not match or (port is not None and not 0 < int(port) < 65536):
        raise ValueError('PETZ_MODS_ALLOWED_ORIGINS: expected https://host[:port] (http only for 127.0.0.1 or localhost), got ' + repr(text))
    return text


def load_mods_config(path=ENV_PATH, environ=None):
    values = load_environment_values(KEYS, path, environ)
    def boolean(key):
        value = values.get(key, 'false').lower()
        if value not in ('true', 'false'):
            raise ValueError(f'{key} must be true or false')
        return value == 'true'
    def integer(key, default, low, high):
        value = values.get(key, str(default))
        if not re.fullmatch(r'[0-9]{1,10}', value) or not low <= int(value) <= high:
            raise ValueError(f'{key} must be an integer from {low} to {high}')
        return int(value)
    origins = tuple(dict.fromkeys(origin(x.strip()) for x in values.get('PETZ_MODS_ALLOWED_ORIGINS', '').split(',') if x.strip()))
    if len(origins) > MAX_ORIGINS:
        raise ValueError(f'PETZ_MODS_ALLOWED_ORIGINS: at most {MAX_ORIGINS} origins')
    catalog = values.get('PETZ_MODS_CATALOG_URL', '').strip() or None
    if catalog is not None:
        parts = urlsplit(catalog)
        own = catalog.startswith('/') and not catalog.startswith('//') and not parts.scheme and not parts.netloc
        if (len(catalog) > 2048 or parts.query or parts.fragment or '@' in parts.netloc or not parts.path.endswith('.json')
                or re.search(r'[\x00-\x20"\'<>\\;,]', catalog)
                or not own and f'{parts.scheme}://{parts.netloc}' not in origins):
            raise ValueError('PETZ_MODS_CATALOG_URL must be a /path or an address on a PETZ_MODS_ALLOWED_ORIGINS origin, ending in .json')
    return ModsConfig(boolean('PETZ_MODS_ENABLED'), catalog, origins, boolean('PETZ_MODS_ALLOW_LOCAL_IMPORT'),
        integer('PETZ_MODS_MAX_DOWNLOAD_BYTES', 64 * MIB, 65536, MAX_DOWNLOAD_BYTES),
        integer('PETZ_MODS_MAX_EXPANDED_BYTES', 64 * MIB, 65536, MAX_EXPANDED_BYTES),
        integer('PETZ_MODS_MAX_FILES', MAX_FILES, 1, MAX_FILES),
        allow_breed_packs=boolean('PETZ_MODS_BREEDS_ENABLED'))
