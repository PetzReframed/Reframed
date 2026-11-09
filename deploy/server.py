"""Game-only container server; connect an external reverse proxy for public HTTPS."""
from __future__ import annotations

import argparse
import hashlib
import ipaddress
import json
import logging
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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets-dir', type=Path, default=Path('/app/assets'))
    parser.add_argument('--bind', default='127.0.0.1')
    parser.add_argument('--port', type=int, default=8081)
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format='%(levelname)s %(message)s')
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
        parser.exit(1, f'Cannot start game backend: {error}\n')
    def stop(*_):
        threading.Thread(target=server.shutdown, daemon=True).start()
    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    logging.info('Game backend ready on %s:%s', args.bind, args.port)
    try:
        server.serve_forever()
    finally:
        server.server_close()


if __name__ == '__main__':
    main()
