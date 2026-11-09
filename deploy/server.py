"""Game-only container server; connect an external reverse proxy for public HTTPS."""
from __future__ import annotations

import argparse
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

from petz.import_assets import load_project_assets
from petz.server import PetzHTTPServer, STATIC, WEB_ROOT, handler_for

# Only routes needed by the game, not the server-side research renderers.
GAME_APIS = frozenset(('/api/health', '/api/runtime-config', '/api/native-help',
                       '/api/voice-engine', '/api/voice-vocabulary'))


def allowed_get(path):
    if path in GAME_APIS:
        return True
    if path in STATIC:
        filename = str(STATIC[path][0]).replace('\\', '/')
        return not path.startswith('/tests/') and not filename.startswith('../') and (
            path == '/' or not filename.endswith('.html'))
    return bool(re.fullmatch(r'/api/native-application/(?:manifest|[a-f0-9]{64})\.json|/api/native-application/[a-f0-9]{64}\.bin', path)
                or re.fullmatch(r'/content/[a-z0-9]+(?:-[a-z0-9]+)*\.md', path)
                or re.fullmatch(r'/content/images/[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*\.(?:png|jpe?g|gif)', path, re.I)
                or (path.startswith('/voice/') and '..' not in path and '\\' not in path))


def verify_bundle(root):
    """Readiness requires all content-addressed startup files, streamed and hashed."""
    manifest = root / 'native-application' / 'manifest.json'
    if manifest.stat().st_size > 1024 * 1024:
        raise ValueError('Application manifest is too large')
    value = json.loads(manifest.read_text(encoding='utf-8'))
    if not isinstance(value, dict) or value.get('format') != 'petz-native-application-v1':
        raise ValueError('Unsupported application bundle format')
    entries = value.get('entries')
    if not isinstance(entries, list) or not 1 <= len(entries) <= 256:
        raise ValueError('Application bundle requires resource entries')
    byte_table = value.get('bytes', {})
    if not isinstance(byte_table, dict):
        raise ValueError('Invalid application byte table')
    parts = byte_table.get('parts', [])
    if not isinstance(parts, list) or len(parts) > 256:
        raise ValueError('Invalid application byte table')
    if any(not isinstance(part, dict) or type(part.get('size')) is not int for part in parts):
        raise ValueError('Invalid application byte table parts')
    if parts and sum(part['size'] for part in parts) != byte_table.get('size'):
        raise ValueError('Application byte table size mismatch')
    for entry in [value['strings'], *entries, *parts]:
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
    formatter = BoundedUTCFormatter('%(asctime)sZ %(levelname)s %(message)s', '%Y-%m-%dT%H:%M:%S')
    handlers = [logging.StreamHandler(sys.stdout if stream is None else stream)]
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


def production_handler(base, proxy_host=''):
    class Handler(base):
        def log_request(self, code='-', size='-'):
            # Never persist the request line, query string, headers or body.
            try:
                path = urlsplit(getattr(self, 'path', '')).path
            except ValueError:
                path = '<invalid>'
            logging.getLogger('petz').info('HTTP %s %s %s %s',
                safe_log_text(getattr(self, 'command', ''), 32), safe_log_text(path, 512),
                safe_log_text(code, 16), safe_log_text(size, 16))

        def log_message(self, format, *args):
            # Base parse/error diagnostics can contain arbitrary request bytes.
            logging.getLogger('petz').info('HTTP diagnostic')

        def do_GET(self):
            if not allowed_get(urlsplit(self.path).path):
                self.send_json(404, {'error': 'Not found'})
                return
            super().do_GET()

        def do_POST(self):
            self.close_connection = True
            if urlsplit(self.path).path != '/api/crash-reports':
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
    parser.add_argument('--bind', default='127.0.0.1')
    parser.add_argument('--port', type=int, default=8081)
    args = parser.parse_args()
    try:
        log_state = configure_logging()
    except (OSError, ValueError) as error:
        parser.exit(1, f'Cannot configure game logging: {error}\n')
    try:
        store = load_project_assets(args.assets_dir)
        verify_bundle(args.assets_dir)
        for name in ('native-wasm-kernels.wasm', 'native-wasm-kernels-scalar.wasm'):
            if (WEB_ROOT / name).read_bytes()[:8] != b'\x00asm\x01\x00\x00\x00':
                raise ValueError(f'Invalid WebAssembly kernel: {name}')
        base = handler_for(store, args.assets_dir / 'audio', args.assets_dir / 'textures',
                           font_packet_path=args.assets_dir / 'native-fonts.json',
                           voice_root=args.assets_dir / 'voice')
        server = GameServer((args.bind, args.port), production_handler(base, os.environ.get('PETZ_TRUSTED_PROXY_HOST', '')))
    except (OSError, ValueError, KeyError, TypeError) as error:
        logging.error('Cannot start game backend: %s', error)
        close_logging(log_state)
        parser.exit(1, f'Cannot start game backend: {error}\n')
    def stop(*_):
        threading.Thread(target=server.shutdown, daemon=True).start()
    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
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
