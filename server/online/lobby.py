"""Petz Online service for a single Docker process."""

import base64
import json
import logging
import os
from pathlib import Path
import secrets
import sqlite3
import subprocess
import threading
import time
from urllib.parse import urlsplit

from . import pets
from .auth import DiscordAuth, SESSION_SECONDS
from .room import HZ, Room, RoomError


ROOT = Path(__file__).resolve().parents[2]
WEB = ROOT / 'web' / 'online'
STATIC = {'index.html': 'text/html', 'styles.css': 'text/css',
          'online.js': 'text/javascript', 'props.js': 'text/javascript', 'upload.js': 'text/javascript'}
API = '/api/online/'
DEFAULT_TYPE = 'application/json'
LIMIT = 1024 ** 3


def _render(assets, upload=None):
    script = ROOT / 'tools' / 'petz' / 'online' / ('render.mjs' if upload else 'room.mjs')
    # The renderer reads data from stdin and local game modules. In particular,
    # it does not inherit the server's Discord secret or any Node startup flags.
    env = {k: os.environ[k] for k in ('PATH', 'SystemRoot') if k in os.environ}
    task = subprocess.run(['node', '--max-old-space-size=320', str(script), str(assets)],
                          input=json.dumps(upload, separators=(',', ':')).encode() if upload else b'',
                          capture_output=True, timeout=25, env=env)
    if task.returncode == 2 and upload:
        raise RoomError(422, 'Could not render the pet. Check the breed, palette and texture files.')
    task.check_returncode()
    image = base64.b64decode(json.loads(task.stdout)['png'], validate=True)
    if not image.startswith(b'\x89PNG\r\n\x1a\n') or len(image) > 4 * 1024 ** 2:
        raise ValueError('Invalid renderer output')
    return image


def _send(handler, status, body, media=DEFAULT_TYPE, *, cookies=(), redirect=None):
    if media == DEFAULT_TYPE:
        body = json.dumps(body, separators=(',', ':')).encode()
    handler.send_response(status)
    handler.send_header('Cache-Control', 'no-store')
    handler.send_header('Referrer-Policy', 'no-referrer')
    handler.send_header('X-Content-Type-Options', 'nosniff')
    handler.send_header('Cross-Origin-Resource-Policy', 'same-origin')
    handler.send_header('Content-Security-Policy', "default-src 'self'; object-src 'none'; "
                        "base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
    for cookie in cookies:
        handler.send_header('Set-Cookie', cookie)
    if redirect:
        handler.send_header('Location', redirect)
    handler.send_header('Content-Type', media)
    handler.send_header('Content-Length', str(len(body)))
    handler.end_headers()
    if handler.command != 'HEAD':
        handler.wfile.write(body)


def _body(handler, limit=512):
    headers = handler.headers
    if headers.get_content_type() != 'application/json':
        raise RoomError(415, 'Send a JSON request.')
    length = headers.get('Content-Length', '')
    if (len(headers.get_all('Content-Length', [])) != 1 or 'Transfer-Encoding' in headers
            or not length.isdecimal() or len(length) > 9 or int(length) > limit):
        raise RoomError(413, 'Missing or excessive request length.')
    raw = handler.rfile.read(int(length))
    if len(raw) != int(length):
        raise RoomError(400, 'Incomplete request.')
    if limit == pets.MAX_REQUEST_BYTES:
        pets.check_upload_body(raw)
    try:
        value = json.loads(raw)
    except (RecursionError, ValueError):
        raise RoomError(400, 'Invalid JSON.') from None
    if not isinstance(value, dict):
        raise RoomError(400, 'Expected a JSON object.')
    return value


class Lobby:
    def __init__(self, assets, data):
        self.assets = Path(assets).resolve()
        self.room = Room()
        self.auth = DiscordAuth.from_env(self._login)
        self._room = threading.Lock()
        self._storage = threading.Lock()
        self._background = threading.Lock()
        self._upload = threading.Lock()
        self._done = threading.Event()
        self.family = None
        self.backdrop = (self.assets / 'manifest.json').is_file()
        database = Path(data) / 'lobby.sqlite'
        self._worker = None
        # Disabling login must not suspend the expiry of existing uploads.
        if not self.auth.enabled and not database.is_file():
            return
        database.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        self.db = sqlite3.connect(database, check_same_thread=False)
        with self.db:
            self.db.execute('PRAGMA foreign_keys = ON')
            self.db.execute('PRAGMA secure_delete = ON')
            self.db.execute('CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, last_login INTEGER NOT NULL)')
            pets.init(self.db)
            self.db.execute('''CREATE TABLE IF NOT EXISTS avatars (
                player_id TEXT PRIMARY KEY REFERENCES pets(player_id) ON DELETE CASCADE,
                token TEXT UNIQUE NOT NULL, sprite BLOB NOT NULL, bytes INTEGER NOT NULL
            )''')
        self._purge()
        self._worker = threading.Thread(target=self._run, name='family-room', daemon=True)
        self._worker.start()

    def close(self):
        if self._worker is not None:
            self._done.set()
            self._worker.join()
            with self._storage:
                self.db.close()

    def _expire(self, now):
        keys = self.db.execute('DELETE FROM players WHERE last_login <= ? RETURNING id',
                               (now - SESSION_SECONDS,)).fetchall()
        if keys:
            with self._room:
                for key, in keys:
                    self.room.leave(key)

    def _purge(self):
        self.auth.purge()
        with self._storage, self.db:
            self._expire(int(time.time()))

    def _login(self, player):
        with self._storage, self.db:
            self._expire(player.login_at)
            self.db.execute('''INSERT INTO players VALUES (?, ?) ON CONFLICT(id) DO UPDATE
                               SET last_login = max(last_login, excluded.last_login)''', (player.key, player.login_at))

    def _run(self):
        deadline = time.monotonic()
        next_purge = deadline + 30
        while not self._done.is_set():
            now = time.monotonic()
            with self._room:
                self.room.step(now)
            if now >= next_purge:
                try:
                    self._purge()
                except sqlite3.Error:
                    logging.getLogger('petz').error('Petz Online could not purge expired data. Retrying.')
                next_purge = now + 30
            deadline = max(deadline + 1 / HZ, now) if self.auth.enabled else next_purge
            self._done.wait(max(0, deadline - time.monotonic()))

    def _save(self, handler, player, cookie):
        # Do not read many large requests into memory at once. Ordinary hand
        # updates continue on the room lock while a new pet is being rendered.
        if not self._upload.acquire(blocking=False):
            raise RoomError(429, 'Another pet is loading. Try again shortly.')
        try:
            with self._room:
                seat = self.room.seat(player.key)
            upload = pets.validate_upload(_body(handler, pets.MAX_REQUEST_BYTES))
            sprite = _render(self.assets, upload.bundle())
            size = len(upload.pet) + sum(len(data) for _, _, data in upload.files) + len(sprite)
            token = secrets.token_hex(16)
            with self._storage:
                if self.auth.player(cookie) != player:
                    raise RoomError(401, 'Sign in again.')
                with self._room:
                    if self.room.seat(player.key) is not seat:
                        raise RoomError(409, 'The room changed. Try uploading again.')
                with self.db:
                    used, = self.db.execute('SELECT coalesce(sum(bytes), 0) FROM avatars WHERE player_id != ?',
                                            (player.key,)).fetchone()
                    if used + size > LIMIT:
                        raise RoomError(507, 'The server has no room for more pets.')
                    info = pets.replace(self.db, player.key, upload)
                    self.db.execute('INSERT INTO avatars VALUES (?, ?, ?, ?)', (player.key, token, sprite, size))
                with self._room:
                    if self.room.seats.get(player.key) is seat:
                        self.room.bring(player.key, upload.name, token)
            return dict(saved=info)
        finally:
            self._upload.release()

    def _avatar(self, key, token):
        with self._storage:
            with self._room:
                self.room.seat(key)
                if not any(s.pet and s.pet.avatar == token for s in self.room.seats.values()):
                    raise RoomError(404, 'Pet has left the room.')
            row = self.db.execute('SELECT sprite FROM avatars WHERE token = ?', (token,)).fetchone()
            if not row:
                raise RoomError(404, 'Pet is unavailable.')
            return row[0]

    def _action(self, player, action, data):
        key = player.key
        if action == 'delete':
            if self._upload.locked():
                raise RoomError(409, 'Wait for the current upload to finish.')
            with self._storage:
                with self.db:
                    pets.delete(self.db, key)
                with self._room:
                    self.room.put_away(key)
            return dict(saved=None)
        if action == 'bring':
            with self._storage:
                row = self.db.execute('''SELECT pets.name, avatars.token FROM pets JOIN avatars USING(player_id)
                                         WHERE player_id = ?''', (key,)).fetchone()
                if not row:
                    raise RoomError(404, 'Upload a pet first.')
                with self._room:
                    self.room.bring(key, *row)
            return {}
        with self._room:
            if action == 'join':
                self.room.join(player, time.monotonic())
            elif action == 'input':
                self.room.input(key, data, time.monotonic())
            elif action == 'put-away':
                self.room.put_away(key)
                return {}
            elif action == 'leave':
                self.room.leave(key)
                return {}
            else:
                raise RoomError(404, 'Unknown action.')
            return self.room.snapshot(key)

    def _request(self, handler, parsed):
        path = parsed.path
        read = handler.command in ('GET', 'HEAD')
        if read and path == '/online':
            return _send(handler, 308, {}, redirect='/online/')
        if read and path.startswith('/online/'):
            name = path[len('/online/'):] or 'index.html'
            if name in STATIC:
                return _send(handler, 200, (WEB / name).read_bytes(), STATIC[name] + '; charset=utf-8')
            if name == 'family.png' and self.backdrop:
                with self._background:
                    if self.family is None:
                        self.family = _render(self.assets)
                return _send(handler, 200, self.family, 'image/png')
            raise RoomError(404, 'Page unavailable.')
        action = path.removeprefix(API)
        cookie = handler.headers.get('Cookie', '')
        player = self.auth.player(cookie)
        if read and action == 'session':
            with self._room:
                count = len(self.room.seats)
            saved = None
            if player:
                with self._storage:
                    saved = pets.describe(self.db, player.key)
            return _send(handler, 200, dict(enabled=self.auth.enabled, display=player and player.name,
                                             saved=saved, count=count, backdrop=self.backdrop))
        if not self.auth.enabled:
            raise RoomError(503, 'Discord login is unavailable on this server.')
        if handler.command == 'GET' and action in ('login', 'callback'):
            target, cookies = self.auth.begin() if action == 'login' else self.auth.finish(parsed.query, cookie)
            return _send(handler, 303, {}, cookies=cookies, redirect=target)
        if not player:
            raise RoomError(401, 'Please sign in with Discord.')
        if read and action.startswith('avatar/'):
            return _send(handler, 200, self._avatar(player.key, action[7:]), 'image/png')
        if handler.command != 'POST':
            raise RoomError(405, 'Use POST for room actions.')
        if handler.headers.get_all('Origin') != [self.auth.origin]:
            raise RoomError(403, 'Use the configured lobby address.')
        if action == 'upload':
            return _send(handler, 200, self._save(handler, player, cookie))
        data = _body(handler)
        if action == 'logout':
            self._action(player, 'leave', {})
            return _send(handler, 200, {}, cookies=[self.auth.logout(cookie)])
        return _send(handler, 200, self._action(player, action, data))

    def handle(self, handler):
        parsed = urlsplit(handler.path)
        if parsed.path != '/online' and not parsed.path.startswith(('/online/', API)):
            return False
        try:
            self._request(handler, parsed)
        except (RoomError, pets.UploadError) as error:
            handler.close_connection = True
            _send(handler, error.status, {'error': str(error)})
        except (BrokenPipeError, ConnectionResetError):
            handler.close_connection = True
        except (OSError, sqlite3.Error, subprocess.SubprocessError, ValueError, KeyError):
            handler.close_connection = True
            logging.getLogger('petz').error('Petz Online could not complete %s', handler.command)
            _send(handler, 503, {'error': 'The lobby could not complete this request. Please retry.'})
        return True
