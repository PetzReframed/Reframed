"""Game-only container server; connect an external reverse proxy for public HTTPS."""
from __future__ import annotations

import argparse
import functools
import gzip
import hashlib
import ipaddress
import json
import logging
from logging.handlers import RotatingFileHandler
from http.server import ThreadingHTTPServer
import sys
import time
import os
from pathlib import Path
import re
import signal
import socket
import threading
from urllib.parse import urlsplit

from deploy.compression import CompressionIndex, negotiate_encoding
from deploy.web_releases import ODDBALLZ_PREFIX, WebReleases, cached_house_asset, retain_house_assets
from server.petz.import_assets import load_project_assets
from server.petz.runtime_assets import load_runtime_assets
from server.shared.babyz_house import (ASSET_TYPES, HOUSE_MARKER, load_babyz_nursery, load_stock_house,
                                       referenced_assets, requested_part, stock_page_digest, with_babyz_card)
from server.shared.crash_reports import load_crash_report_config, warn_crash_report_storage
from server.shared.game_chooser import (BABYZ_PAGE, PETZ_PAGE, PETZ_REDIRECTS, retired_petz_mode, GAMES_PAGE, ODDBALLZ_BUNDLE,
                                        ODDBALLZ_PAGE, load_babyz_enabled, load_game_chooser, raw_babyz_enabled)
from server.shared.game_versions import compute_game_versions
from server.shared.server import (BABYZ_BUNDLE, CHANGELOG_GAMES, IMAGE_MAKER_PAGE, ODDBALLZ_HELP_PAGE, PETZ_PLAYER_PAGE,
                                  PUBLIC_PAGES, PetzHTTPServer, STATIC, WEB_ROOT, RESTORED_ROOM_PREFIX, handler_for,
                                  resolve_babyz_bundle_root)
from server.petz.voice_engine import KEPT_ROUTES, load_voice_engine_dir

# Only routes needed by the game, not the server-side research renderers. /api/crash-reports: the report settings a game
# that sends its reports here from elsewhere asks for (the desktop game, a page of another origin).
GAME_APIS = frozenset(('/api/health', '/api/version', '/api/runtime-config', '/api/native-help',
                       '/api/voice-engine', '/api/voice-vocabulary', '/api/rehoming/pets', '/api/rehoming/name-rules',
                       '/api/crash-reports', '/api/restored-family-room-art', '/api/petz/backyard-ants/model.json',
                       '/api/babyz/rabbit-runtime.json'))


def allowed_get(path):
    # CHANGELOG_GAMES: each game's combined changelog; the base handler answers Oddballz's only with the game chooser on.
    # A chooser page's address without its last slash: the base handler sends it to the page, only with the game chooser on.
    if (path == '/' or path in PETZ_REDIRECTS or path in GAME_APIS or path in CHANGELOG_GAMES
            or path + '/' in (GAMES_PAGE, ODDBALLZ_PAGE, PETZ_PLAYER_PAGE, IMAGE_MAKER_PAGE)):
        return True
    if path.startswith(RESTORED_ROOM_PREFIX):
        room, _, filename = path[len(RESTORED_ROOM_PREFIX):].partition('/')
        room = room.replace('%20', ' ')
        return bool(re.fullmatch(r'[A-Za-z][A-Za-z0-9 ]{0,63}', room)
                    and re.fullmatch(r'[A-Za-z0-9_-]{1,100}\.(?:jxl|json|spr|flh|srf|str|rcdata|txt|pzsf|wav)', filename))
    if path in STATIC:
        filename = str(STATIC[path][0]).replace('\\', '/')
        return not path.startswith('/tests/') and not filename.startswith('../') and (
            # GAMES_PAGE, ODDBALLZ_PAGE: the game chooser's pages, which the base handler answers only when it is on.
            path in PUBLIC_PAGES or not filename.endswith('.html'))
    return bool(re.fullmatch(r'/api/native-application/(?:manifest|sizes|[a-f0-9]{64})\.json|/api/native-application/[a-f0-9]{64}\.bin', path)
                or ODDBALLZ_BUNDLE.fullmatch(path)  # the Oddballz bundle, which the base handler answers only with the game chooser on
                or BABYZ_BUNDLE.fullmatch(path)  # the Babyz bundle, which the base handler answers only with the chooser and Babyz on
                or ODDBALLZ_HELP_PAGE.fullmatch(path)  # a page of Oddballz's Help, the same
                or re.fullmatch(r'/api/rehoming/pets/[0-9a-f]{24}/preview', path)  # one listed pet, beside the list (server/petz/rehoming.py preview)
                or re.fullmatch(r'/content/(?:help/)?[a-z0-9]+(?:-[a-z0-9]+)*\.md', path)
                or re.fullmatch(r'/content/images/[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*\.(?:png|jpe?g|gif|jxl)', path, re.I)
                or (path.startswith('/voice/') and '..' not in path and '\\' not in path))


# The bundle manifest and its transfer sizes are read on every visit and change with every asset build.
REVALIDATED = ('/api/native-application/manifest.json', '/api/native-application/sizes.json')
# The voice files a browser keeps in its own store (KEPT_ROUTES: Vosk and the pronouncing dictionary, served from
# the voice folder) are sent from the prepared representations that folder has, and no-store: the browser's store
# is the copy. The optional Moonshine files stay plain and no-store: its own loader keeps the model in Cache Storage.


@functools.lru_cache(maxsize=16)
def small_gzip(raw):
    return gzip.compress(raw, 9, mtime=0)


def verify_bundle(root):
    """Readiness requires all content-addressed startup files, streamed and hashed."""
    manifest = root / 'native-application' / 'manifest.json'
    if manifest.stat().st_size > 1024 * 1024:
        raise ValueError('Application manifest is too large')
    value = json.loads(manifest.read_text(encoding='utf-8'))
    if not isinstance(value, dict) or value.get('format') not in ('petz-native-application-v1', 'petz-native-application-v2'):
        raise ValueError('Unsupported application bundle format')
    entries = value.get('entries')
    if not isinstance(entries, list) or not 1 <= len(entries) <= 256:
        raise ValueError('Application bundle requires resource entries')
    byte_table = value.get('bytes', {})
    if not isinstance(byte_table, dict):
        raise ValueError('Invalid application byte table')
    # v2 lists one byte file per module (`files`); v1 the parts of one table.
    listed = 'files' if value['format'].endswith('-v2') else 'parts'
    parts = byte_table.get(listed, [])
    if not isinstance(parts, list) or len(parts) > 4096 or (listed == 'files' and byte_table and 'files' not in byte_table):
        raise ValueError('Invalid application byte table')
    if any(not isinstance(part, dict) or type(part.get('size')) is not int for part in parts):
        raise ValueError('Invalid application byte table parts')
    if parts and sum(part['size'] for part in parts) != byte_table.get('size'):
        raise ValueError('Application byte table size mismatch')
    # A byte file that holds pictures travels only as its JPEG XL form (tools/petz/bundle_jxl.py), named in its row.
    for entry in [value['strings'], *entries, *(part.get('jxl', part) for part in parts)]:
        if not isinstance(entry, dict):
            raise ValueError('Invalid application resource descriptor')
        name, digest, size = entry.get('file'), entry.get('sha256'), entry.get('size')
        if (not isinstance(name, str) or not re.fullmatch(r'[a-f0-9]{64}\.(?:json|bin)', name)
                or digest != name.split('.')[0] or type(size) is not int or not 0 < size <= 256 * 1024 * 1024):
            raise ValueError('Invalid application resource descriptor')
        path = manifest.parent / name
        if path.is_symlink() or path.stat().st_size != size:
            raise ValueError(f'Application resource size mismatch: {name}')
        checksum = hashlib.sha256()
        with path.open('rb') as source:
            while block := source.read(1024 * 1024):
                checksum.update(block)
        if checksum.hexdigest() != digest:
            raise ValueError(f'Application resource checksum mismatch: {name}')
    if not (root / 'help' / 'petz5-help.json').is_file():
        raise ValueError('Imported game Help is missing')



# Keep each record bounded even when an exception or malformed request is large.
def safe_log_text(value, limit=4096):
    text = ''.join(c if c.isprintable() else '?' for c in str(value))
    return text.encode('utf-8', errors='replace')[:limit].decode('utf-8', errors='ignore')


class BoundedUTCFormatter(logging.Formatter):
    converter = time.gmtime

    def format(self, record):
        # ASCII escaping keeps rotation's character count equal to encoded bytes.
        text = safe_log_text(super().format(record))
        return text.encode('ascii', errors='backslashreplace').decode('ascii')[:4096]


def configure_logging(environ=None, stream=None):
    env = os.environ if environ is None else environ
    directory = env.get('PETZ_LOG_DIR', '').strip()
    def integer(name, default, low, high):
        raw = env.get(name, str(default))
        if not isinstance(raw, str) or not raw.isascii() or not raw.isdigit():
            raise ValueError(f'{name} must be an integer between {low} and {high}')
        value = int(raw)
        if not low <= value <= high:
            raise ValueError(f'{name} must be between {low} and {high}')
        return value
    maximum = integer('PETZ_LOG_MAX_BYTES', 5 * 1024 * 1024, 64 * 1024, 100 * 1024 * 1024)
    backups = integer('PETZ_LOG_BACKUP_COUNT', 5, 1, 20)
    console_requests = env.get('PETZ_LOG_CONSOLE_REQUESTS', 'false').lower()
    if console_requests not in ('true', 'false'):
        raise ValueError('PETZ_LOG_CONSOLE_REQUESTS must be true or false')
    formatter = BoundedUTCFormatter('%(asctime)sZ %(levelname)s %(message)s', '%Y-%m-%dT%H:%M:%S')
    handlers = [logging.StreamHandler(sys.stdout if stream is None else stream)]
    if console_requests == 'false':
        # Successful requests and 404s go only to the file log; other failures stay on the console.
        handlers[0].addFilter(lambda record: not getattr(record, 'petz_routine_request', False))
    try:
        if directory:
            path = Path(directory)
            path.mkdir(parents=True, exist_ok=True)
            handlers.append(RotatingFileHandler(path / 'server.log', mode='a', maxBytes=maximum,
                                               backupCount=backups, encoding='utf-8', delay=False))
        root = logging.getLogger()
        previous_level = root.level
        for handler in handlers:
            handler.setFormatter(formatter)
            root.addHandler(handler)
        root.setLevel(logging.INFO)
        return handlers, previous_level
    except BaseException:
        for handler in handlers:
            handler.close()
        raise


def close_logging(state):
    handlers, previous_level = state
    root = logging.getLogger()
    for handler in handlers:
        root.removeHandler(handler)
        handler.close()
    root.setLevel(previous_level)


def proxy_client(peer, headers, proxy_host, resolver=socket.getaddrinfo):
    """Only a configured internal proxy may supply the overwritten IP header."""
    if not proxy_host:
        return peer
    try:
        trusted = {row[4][0] for row in resolver(proxy_host, None, type=socket.SOCK_STREAM)}
    except OSError:
        return peer
    if peer not in trusted:
        return peer
    values = headers.get_all('X-Petz-Client-IP', [])
    if len(values) != 1:
        raise ValueError('Proxy requires one client address')
    return str(ipaddress.ip_address(values[0]))


def babyz_compression(directory):
    """The prepared gzip and brotli of the page and its text files, when the prepared directory has them in
    http-compression/ (tools/babyz/hosted_nursery.py writes them there); () without them. Damaged ones stop the start,
    as a damaged page does."""
    sidecars = directory.resolve(strict=True) / 'http-compression'
    if not (sidecars / 'http-compression.json').is_file():
        return ()
    return (CompressionIndex(directory, sidecars, 'babyz'),)


def babyz_bundle_compression(directory):
    if directory is None:
        return ()
    sidecars = Path(directory).resolve(strict=True) / 'http-compression'
    if not (sidecars / 'http-compression.json').is_file():
        return ()
    return (CompressionIndex(directory, sidecars, 'babyz-bundle'),)


def packaged_babyz_house(prepared, chooser, setting=None):
    """Offer the packaged stock house by default while allowing BABYZ_ENABLED=false to keep a two-game site."""
    if setting is None:
        return prepared.babyz_house_root if chooser and prepared is not None else None
    value = setting.strip().lower()
    if value not in ('true', 'false'):
        raise ValueError('BABYZ_ENABLED must be true or false')
    if not chooser or value == 'false':
        return None
    if prepared is None or prepared.babyz_house_root is None:
        raise ValueError('BABYZ_ENABLED needs an image built with the stock Babyz house')
    return prepared.babyz_house_root


def production_handler(base, proxy_host='', compression=(), releases=None, help_packet=None, babyz_nursery=None,
                       babyz_house_dir=None, babyz_cache=None):
    if babyz_house_dir and babyz_nursery is not None:
        raise ValueError('Choose one Babyz directory, either the stock house or a prepared Nursery')
    discovered_babyz_bundle = None
    if babyz_house_dir and base.game_chooser:
        babyz_nursery = load_stock_house(babyz_house_dir)
        compression = (*compression, *babyz_compression(babyz_house_dir))
        if not getattr(base, 'explicit_babyz_bundle_root', False):
            discovered_babyz_bundle = resolve_babyz_bundle_root(babyz_house_dir)
            if discovered_babyz_bundle is not None and not any(index.kind == 'babyz-bundle' for index in compression):
                compression = (*compression, *babyz_bundle_compression(discovered_babyz_bundle))
        if babyz_cache is not None:
            current = {file.name: body for route, (body, _, _, file) in babyz_nursery.items() if route != '/babyz/'}
            previous = retain_house_assets(babyz_cache, babyz_nursery['/babyz/'][2].strip('"'), current)
            for name, file in previous.items():
                digest, suffix = name.split('.')
                babyz_nursery['/babyz/assets/' + name] = (None, ASSET_TYPES[suffix], f'"{digest}"', file)

    class Handler(base):
        # The SHA-256 of a response body that was verified when the server started (send_verified_file).
        prepared_etag = None
        if discovered_babyz_bundle is not None:
            served_babyz_bundle_root = discovered_babyz_bundle
        _production_version_lock = threading.Lock()
        _production_versions = None

        @classmethod
        def game_versions(cls):
            if releases is None and not babyz_nursery:
                return super().game_versions()
            if cls._production_versions is None:
                with cls._production_version_lock:
                    if cls._production_versions is None:
                        if releases is not None:
                            cls._production_versions = compute_game_versions(
                                getattr(base, 'served_web_root', WEB_ROOT),
                                releases=releases,
                                prepared_runtime=getattr(base, 'served_prepared_runtime', None),
                                chooser=bool(getattr(base, 'game_chooser', False)),
                                babyz_routes=babyz_nursery,
                            )
                        else:
                            versions = super().game_versions()
                            if babyz_nursery and '/babyz/' in babyz_nursery:
                                versions['babyz'] = babyz_nursery['/babyz/'][2].strip('"')[:20]
                            cls._production_versions = versions
            return dict(cls._production_versions)

        def entry_page(self, raw):
            page = super().entry_page(raw)
            if not babyz_house_dir or not self.game_chooser or urlsplit(self.path).path != GAMES_PAGE:
                return page
            return with_babyz_card(page)

        def is_voice_worker_response(self):
            return (super().is_voice_worker_response() or
                    bool(releases and releases.voice_worker(urlsplit(self.path).path)))

        def is_rehome_network_worker_response(self):
            selected = releases.resolve(self.path) if releases else None
            return (super().is_rehome_network_worker_response() or
                    bool(selected and selected[1] == 'browser-rehome-network-worker.js'
                         and selected[1] not in selected[0].entries.values()))

        def send_file(self, path, content_type):
            route = urlsplit(self.path).path
            # A bundle file or a kept voice file: served from the startup check of its representations.
            packet = re.fullmatch(r'/api/native-application/[a-f0-9]{64}\.(?:json|bin)', route) or ODDBALLZ_BUNDLE.fullmatch(route) or BABYZ_BUNDLE.fullmatch(route) or route.startswith(KEPT_ROUTES)
            eligible = (route in PUBLIC_PAGES or (route in STATIC and route.endswith(('.js', '.mjs', '.css', '.wasm')))
                        or (releases is not None and releases.resolve(route) is not None) or packet)
            if route == REVALIDATED[0]:
                return self.send_revalidated(path.read_bytes(), content_type)
            if not eligible:
                return super().send_file(path, content_type)
            if packet:
                return self.send_verified_file(path, content_type)
            raw = path.read_bytes()
            if route in PUBLIC_PAGES:
                return self.send_entry_page(path, raw)
            return self.send_prepared_file(path, raw, content_type)

        def send_backyard_ant_model(self, path, body):
            return self.send_prepared_file(path, body, 'application/json')

        def negotiate(self, path):
            index = next((index for index in compression if index.codings(path)), None)
            codings = index.codings(path) if index is not None else ()
            accepted = ','.join(self.headers.get_all('Accept-Encoding', []))
            return index, accepted, negotiate_encoding(accepted, 'gzip' in codings, 'br' in codings)

        def send_prepared_file(self, path, raw, content_type):
            index, accepted, encoding = self.negotiate(path)
            body = raw
            if encoding not in (None, 'identity'):
                body = index.encoded_body(path, raw, encoding)
                if body is None:
                    # These are not the bytes the representation was prepared from: only the raw file is true.
                    encoding, body = negotiate_encoding(accepted, False), raw
            if encoding is None:
                self.send_data(406, b'{"error":"No acceptable content encoding"}', 'application/json', vary='Accept-Encoding')
                return
            self.send_data(200, body, content_type,
                           content_encoding=None if encoding == 'identity' else encoding, vary='Accept-Encoding')

        def send_entry_page(self, path, raw):
            """index.html. Without PETZ_PUBLIC_URL it is the prepared file. With it the page sent carries the public
            address (server/shared/public_url.py), so it is no longer the bytes the offline representations were made from:
            gzip is then made here, once per content, and nothing of the release or its sidecars is rewritten."""
            page = self.entry_page(raw)
            if page == raw:
                return self.send_prepared_file(path, raw, 'text/html; charset=utf-8')
            self.send_revalidated(page, 'text/html; charset=utf-8')

        def send_verified_file(self, path, content_type, *, snapshot=None):
            """A file whose bytes and representations were hashed when the server started (the content-addressed
            bundle files, the help packet): served from that verification, without hashing it on every request."""
            index, accepted, encoding = self.negotiate(path)
            prepared = index.verified_body(path, encoding) if index is not None and encoding is not None else None
            if prepared is None:
                if snapshot is not None:
                    # The Babyz route table and ETags belong to the house loaded at startup. A replacement
                    # index can already name files the running server does not have.
                    if negotiate_encoding(accepted, False) is None:
                        return self.send_data(406, b'{"error":"No acceptable content encoding"}', 'application/json', vary='Accept-Encoding')
                    return self.send_data(200, snapshot, content_type, vary='Accept-Encoding')
                return self.send_prepared_file(path, path.read_bytes(), content_type)
            self.prepared_etag = '"' + prepared[1] + '"'
            try:
                self.send_data(200, prepared[0], content_type,
                               content_encoding=None if encoding == 'identity' else encoding, vary='Accept-Encoding')
            finally:
                self.prepared_etag = None

        def send_revalidated(self, raw, content_type):
            """A small answer every visit asks for: gzip when accepted (made once per content); response_cache
            lets the browser keep it and revalidate it by ETag, so an unchanged one costs a 304."""
            encoding = negotiate_encoding(','.join(self.headers.get_all('Accept-Encoding', [])), True)
            if encoding is None:
                self.send_data(406, b'{"error":"No acceptable content encoding"}', 'application/json', vary='Accept-Encoding')
                return
            self.send_data(200, small_gzip(raw) if encoding == 'gzip' else raw, content_type,
                           content_encoding=None if encoding == 'identity' else encoding, vary='Accept-Encoding')

        def send_sizes(self):
            """What each bundle file weighs on the wire for this request's Accept-Encoding. The manifest lists raw
            sizes only: the compressed ones exist after the sidecars were made, which are bound to the manifest."""
            index = next((index for index in compression if index.kind == 'bundle'), None)
            if index is None:
                self.send_json(404, {'error': 'Not found'})
                return
            accepted = ','.join(self.headers.get_all('Accept-Encoding', []))
            body = json.dumps({'format': 'petz-native-application-sizes-v1', 'coding': negotiate_encoding(accepted, True, True) or 'identity',
                               'files': index.transfer_sizes(accepted)}, separators=(',', ':'), sort_keys=True).encode('utf-8')
            self.send_revalidated(body, 'application/json')

        def response_cache(self, status, body, content_type):
            parsed = urlsplit(self.path)
            if babyz_nursery and self.command == 'GET' and status in (200, 206) and parsed.path in babyz_nursery:
                if parsed.path == BABYZ_PAGE:
                    etag = self.prepared_etag or (
                        babyz_nursery[BABYZ_PAGE][2] if body == babyz_nursery[BABYZ_PAGE][0]
                        else '"' + hashlib.sha256(body).hexdigest() + '"'
                    )
                    return 'no-cache', etag
                # A prepared representation has its own validator (send_verified_file).
                return 'public, max-age=31536000, immutable', self.prepared_etag or babyz_nursery[parsed.path][2]
            release_file = releases is not None and releases.resolve(parsed.path) is not None
            if self.command != 'GET' or status != 200 or not (allowed_get(parsed.path) or release_file):
                return 'no-store', None
            # <file>?nostore is a bundle file for a loader that keeps its own verified copy (CacheStorage): it
            # falls through to no-store below, so the browser's HTTP cache does not keep a second copy.
            if not parsed.query and (release_file or re.fullmatch(
                    r'/api/native-application/[a-f0-9]{64}\.(?:json|bin)|/api/(?:oddballz|babyz)/bundle/[a-f0-9]{64}\.bin', parsed.path)):
                return 'public, max-age=31536000, immutable', self.prepared_etag or '"' + hashlib.sha256(body).hexdigest() + '"'
            # The help packet changes only with the assets: kept by the browser, revalidated by its hash.
            if not parsed.query and (parsed.path in ('/api/native-help', '/api/oddballz/bundle/manifest.json',
                                                    '/api/babyz/bundle/manifest.json',
                                                    '/api/petz/backyard-ants/model.json') or parsed.path in REVALIDATED):
                return 'no-cache', self.prepared_etag or '"' + hashlib.sha256(body).hexdigest() + '"'
            # Stable engine URLs must revalidate across deployments. Hash the
            # actual response, including the materialized language catalog.
            if parsed.path in PUBLIC_PAGES or (parsed.path in STATIC and
                    parsed.path.endswith(('.js', '.mjs', '.css', '.wasm', '.ico', '.png', '.jxl'))):
                return 'no-cache', '"' + hashlib.sha256(body).hexdigest() + '"'
            return 'no-store', None

        def shared_cache(self, status):
            # A bundle file is named by its SHA-256, so a CDN or caching proxy may keep it for good even when the
            # browser is told no-store (<file>?nostore: the loader keeps its own verified copy). Without this
            # every first visit would fetch the whole bundle from this server.
            parsed = urlsplit(self.path)
            if self.command == 'GET' and status == 200 and parsed.query == 'nostore' and re.fullmatch(
                    r'/api/native-application/[a-f0-9]{64}\.(?:json|bin)', parsed.path):
                return 'public, max-age=31536000, immutable'
            return None

        def log_request(self, code='-', size='-'):
            # Never persist the request line, query string, headers or body.
            try:
                path = urlsplit(getattr(self, 'path', '')).path
            except ValueError:
                path = '<invalid>'
            if getattr(self, 'command', '') == 'GET' and path in ('/api/health', '/api/version') and str(code) == '200':
                return
            logging.getLogger('petz').info('HTTP %s %s %s %s',
                safe_log_text(getattr(self, 'command', ''), 32), safe_log_text(path, 512),
                safe_log_text(code, 16), safe_log_text(size, 16),
                extra={'petz_routine_request': str(code).isdigit() and (int(code) < 400 or int(code) == 404)})

        def log_message(self, format, *args):
            # Base parse/error diagnostics can contain arbitrary request bytes.
            logging.getLogger('petz').info('HTTP diagnostic')

        def do_GET(self):
            parsed = urlsplit(self.path)
            path = parsed.path
            if babyz_nursery:
                if path == '/api/babyz/rabbit-runtime.json':
                    if parsed.query:
                        self.send_json(400, {'error': 'Babyz rabbit runtime configuration does not accept query parameters'})
                        return
                    module = None
                    if releases is not None and 'babyzRabbit' in releases.current.entries:
                        module = f"/releases/{releases.current.identifier}/{releases.current.entries['babyzRabbit']}"
                    elif (getattr(base, 'served_web_root', WEB_ROOT) / 'petz' / 'babyz-rabbit-engine.js').is_file():
                        module = '/petz/babyz-rabbit-engine.js'
                    if module is None:
                        self.send_json(404, {'error': 'Not found'})
                        return
                    self.send_revalidated(
                        json.dumps({'module': module, 'assets': '/api/native-application/'}, separators=(',', ':')).encode('utf-8'),
                        'application/json',
                    )
                    return
                if path == BABYZ_PAGE[:-1]:
                    self.send_page_redirect(308, BABYZ_PAGE)
                    return
                if path in babyz_nursery:
                    body, content_type, _, file = babyz_nursery[path]
                    if path == BABYZ_PAGE:
                        page = self.entry_page(body)
                        if page != body:
                            self.send_revalidated(page, content_type)
                            return
                    # The page and its text files go as the bundle files do: brotli or gzip from the startup check
                    # of the prepared directory's http-compression/, else plain.
                    if body is None:
                        body = cached_house_asset(file)
                        if body is None:
                            self.send_json(404, {'error': 'Not found'})
                            return
                    elif any(index.codings(file) for index in compression):
                        self.send_verified_file(file, content_type, snapshot=body)
                        return
                    # Safari plays a song from an audio element only when the server answers its byte ranges.
                    part = requested_part(self.headers.get('Range'), len(body)) if content_type.startswith('audio/') else None
                    if part is None:
                        self.send_data(200, body, content_type)
                    else:
                        start, end = part
                        self.send_data(206, body[start:end + 1], content_type,
                                       content_range=f'bytes {start}-{end}/{len(body)}')
                    return
            if releases is not None:
                if path == PETZ_PAGE:
                    if retired_petz_mode(urlsplit(self.path).query):
                        self.send_json(404, {'error': 'Not found'})
                        return
                    self.send_entry_page(releases.index_path, releases.index)
                    return
                # Oddballz in the release, only with the game chooser on (as the base handler answers its source).
                if path == ODDBALLZ_PAGE and releases.oddballz_index is not None and self.game_chooser:
                    self.send_entry_page(releases.oddballz_index_path, releases.oddballz_index)
                    return
                selected = releases.resolve(path)
                if selected is not None and selected[1].startswith(ODDBALLZ_PREFIX) and not self.game_chooser:
                    self.send_json(404, {'error': 'Not found'})
                    return
                if selected is not None:
                    release, name = selected
                    try:
                        body, content_type = release.read(name)
                        self.send_prepared_file(release.root / name, body, content_type)
                    except (OSError, ValueError):
                        self.send_json(503, {'error': 'Published engine file is unavailable'})
                    return
            if not allowed_get(urlsplit(self.path).path):
                self.send_json(404, {'error': 'Not found'})
                return
            if path == REVALIDATED[1] and not urlsplit(self.path).query:
                self.send_sizes()
                return
            if path == '/api/native-help' and not urlsplit(self.path).query and help_packet is not None and help_packet.is_file():
                self.send_verified_file(help_packet, 'application/json')
                return
            super().do_GET()

        def do_POST(self):
            self.close_connection = True
            path = urlsplit(self.path).path
            if path != '/api/crash-reports' and not path.startswith('/api/rehoming/'):
                self.send_json(404, {'error': 'Not found'})
                return
            original = self.client_address
            try:
                self.client_address = (proxy_client(original[0], self.headers, proxy_host), original[1])
                super().do_POST()
            except ValueError:
                self.send_json(400, {'error': 'Invalid proxy client address'})
            finally:
                self.client_address = original
    return Handler


def voice_compression(voice_dir):
    """The prepared representations of the kept voice files, when the voice folder has them in http-compression/
    (tools/shared/prepare_http_compression.py --kind voice); None without them. The folder is filled by hand on the
    server, so one that is missing, half copied or unreadable never stops the start: the files then go as they are."""
    if voice_dir is None:
        return None
    try:
        if not (voice_dir / 'http-compression' / 'http-compression.json').is_file():
            return None
        return CompressionIndex(voice_dir, voice_dir / 'http-compression', 'voice')
    except (OSError, ValueError) as error:
        logging.warning('Voice engine files are served uncompressed: %s', safe_log_text(error, 512))
        return None


class GameServer(PetzHTTPServer):
    max_request_threads = 16
    request_queue_size = 32
    admission_timeout = 10

    def __init__(self, *args, **kwargs):
        self._admission_stopping = threading.Event()
        super().__init__(*args, **kwargs)

    def process_request(self, request, client_address):
        # Wait in the single accept thread, not in additional worker threads.
        # Other connections stay in the bounded kernel backlog. A burst can
        # reuse a finishing worker instead of being reset immediately.
        deadline = time.monotonic() + self.admission_timeout
        acquired = False
        while not self._admission_stopping.is_set():
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                break
            if self._request_slots.acquire(timeout=min(.05, remaining)):
                acquired = True
                break
        if not acquired or self._admission_stopping.is_set():
            if acquired:
                self._request_slots.release()
            self.shutdown_request(request)
            return
        try:
            request.settimeout(10)
            # Admission already owns the slot; the inherited worker finally
            # releases it. Do not run PetzHTTPServer's immediate-reject gate.
            ThreadingHTTPServer.process_request(self, request, client_address)
        except BaseException:
            self._request_slots.release()
            raise

    def shutdown(self):
        self._admission_stopping.set()
        super().shutdown()

    def server_close(self):
        self._admission_stopping.set()
        super().server_close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets-dir', type=Path, default=Path('/app/assets'))
    parser.add_argument('--engine-compression-dir', type=Path, help='Verified offline engine gzip directory')
    parser.add_argument('--asset-compression-dir', type=Path, help='Verified offline application packet gzip/brotli directory (its help/ folder: the help packet)')
    parser.add_argument('--web-release-dir', type=Path, help='Validated versioned browser build')
    parser.add_argument('--babyz-house-dir', type=Path, default=os.environ.get('BABYZ_HOUSE_DIR') or None,
                        help='Offer the rebuilt stock Babyz house through the game chooser')
    parser.add_argument('--babyz-nursery-dir', type=Path, default=os.environ.get('BABYZ_NURSERY_DIR') or None,
                        help='Opt in to /babyz/ with a prepared Nursery directory')
    parser.add_argument('--release-cache-dir', type=Path, help='Persistent directory retaining up to three browser releases')
    parser.add_argument('--bind', default='127.0.0.1')
    parser.add_argument('--port', type=int, default=8081)
    args = parser.parse_args()
    try:
        log_state = configure_logging()
    except (OSError, ValueError) as error:
        parser.exit(1, f'Cannot configure game logging: {error}\n')
    try:
        prepared = None
        if (args.assets_dir / 'runtime-manifest.json').is_file():
            prepared = load_runtime_assets(args.assets_dir)
            if prepared.backyard_ant_model is None:
                raise ValueError('Prepared runtime requires the Back Yard ant model packet')
            store = None
        else:
            store = load_project_assets(args.assets_dir)
            verify_bundle(args.assets_dir)
        if args.release_cache_dir is not None and args.web_release_dir is None:
            raise ValueError('Release retention requires a versioned browser build')
        releases = WebReleases(args.web_release_dir, args.release_cache_dir) if args.web_release_dir is not None else None
        for name in ('native-wasm-kernels.wasm', 'native-wasm-kernels-scalar.wasm'):
            if (WEB_ROOT / 'petz' / name).read_bytes()[:8] != b'\x00asm\x01\x00\x00\x00':
                raise ValueError(f'Invalid WebAssembly kernel: {name}')
        compression = []
        if args.engine_compression_dir is not None:
            compression.append(CompressionIndex(args.web_release_dir or WEB_ROOT, args.engine_compression_dir, 'engine'))
        if args.asset_compression_dir is not None:
            compression.append(CompressionIndex(args.assets_dir / 'native-application', args.asset_compression_dir, 'bundle'))
            if (args.asset_compression_dir / 'help' / 'http-compression.json').is_file():
                compression.append(CompressionIndex(args.assets_dir / 'help', args.asset_compression_dir / 'help', 'help'))
            ant_sidecars = args.asset_compression_dir / 'backyard-ants'
            if (ant_sidecars / 'http-compression.json').is_file():
                compression.append(CompressionIndex(args.assets_dir / 'backyard-ants', ant_sidecars, 'ant-model'))
            oddballz_sidecars = args.asset_compression_dir / 'oddballz'
            if oddballz_sidecars.exists() and load_game_chooser():
                compression.append(CompressionIndex(args.assets_dir / 'oddballz/bundle', oddballz_sidecars, 'oddballz'))
            babyz_bundle_sidecars = args.asset_compression_dir / 'babyz-bundle'
            if babyz_bundle_sidecars.exists() and load_game_chooser() and load_babyz_enabled():
                compression.append(CompressionIndex(args.assets_dir / 'babyz/bundle', babyz_bundle_sidecars, 'babyz-bundle'))
        raw_babyz = raw_babyz_enabled()
        mounted_babyz = bool(args.babyz_house_dir or args.babyz_nursery_dir)
        packaged = None if raw_babyz is None and mounted_babyz else packaged_babyz_house(prepared, load_game_chooser(), raw_babyz)
        if packaged:
            if mounted_babyz:
                raise ValueError('Choose BABYZ_ENABLED or a mounted Babyz directory')
            if args.asset_compression_dir:
                compression.append(CompressionIndex(packaged, args.asset_compression_dir / 'babyz', 'babyz'))
        if args.babyz_nursery_dir:
            compression.extend(babyz_compression(args.babyz_nursery_dir))
        voice_dir = load_voice_engine_dir() or (None if prepared is not None else args.assets_dir / 'voice')
        voice_index = voice_compression(voice_dir)
        if voice_index is not None:
            compression.append(voice_index)
        if prepared is not None:
            base = handler_for(None, prepared_runtime=prepared, kept_voice_root=voice_dir)
        else:
            base = handler_for(store, args.assets_dir / 'audio', args.assets_dir / 'textures',
                               font_packet_path=args.assets_dir / 'native-fonts.json',
                               voice_root=args.assets_dir / 'voice', kept_voice_root=voice_dir)
        server = GameServer((args.bind, args.port), production_handler(base, os.environ.get('PETZ_TRUSTED_PROXY_HOST', ''), compression=compression, releases=releases,
                                                                    help_packet=args.assets_dir / 'help' / 'petz5-help.json',
                                                                    babyz_house_dir=packaged or args.babyz_house_dir,
                                                                    babyz_cache=(args.release_cache_dir / 'babyz'
                                                                                 if packaged and args.release_cache_dir else None),
                                                                    babyz_nursery=load_babyz_nursery(args.babyz_nursery_dir) if args.babyz_nursery_dir else None))
    except (OSError, ValueError, KeyError, TypeError) as error:
        logging.error('Cannot start game backend: %s', error)
        close_logging(log_state)
        parser.exit(1, f'Cannot start game backend: {error}\n')
    def stop(*_):
        threading.Thread(target=server.shutdown, daemon=True).start()
    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    warn_crash_report_storage(load_crash_report_config())
    logging.info('Game backend ready on %s:%s', args.bind, args.port)
    try:
        server.serve_forever()
    finally:
        try:
            server.server_close()
        finally:
            close_logging(log_state)


if __name__ == '__main__':
    main()
