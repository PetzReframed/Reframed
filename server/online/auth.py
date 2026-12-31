"""Discord sign-in and process-local browser sessions for Petz Online."""

from base64 import urlsafe_b64encode
from dataclasses import dataclass
from hashlib import sha256
from http.client import HTTPException, HTTPSConnection
import json
import re
import secrets
import threading
from time import time
from unicodedata import normalize
from urllib.parse import parse_qs, urlencode

from server.shared.runtime_config import ENV_PATH, exact_origins, load_environment_values


SESSION_SECONDS = 7 * 86400
STATE_SECONDS = 600
SESSION = '__Host-petz-online'
PENDING = '__Host-petz-login'
FAILED = '/online/?login=failed'
ISSUER = 'https://discord.com'


@dataclass(frozen=True)
class Player:
    key: str
    name: str
    login_at: int


def _display_name(user):
    for field in ('global_name', 'username'):
        value = user.get(field)
        if isinstance(value, str):
            text = ' '.join(normalize('NFC', value).split())
            text = ''.join(c for c in text if c.isprintable() and c not in '<>&"\'').strip()
            if text:
                return text[:32].rstrip()
    return 'Player'


def _cookie(name, token='', seconds=0):
    return f'{name}={token}; Path=/; Max-Age={seconds}; Secure; HttpOnly; SameSite=Lax'


def _read(header, name):
    values = [part.strip().partition('=')[2] for part in (header or '').split(';')
              if part.strip().startswith(name + '=')]
    return values[0] if len(values) == 1 else None


def _discord(path, *, form=None, bearer=None):
    # Keep both requests on Discord's HTTPS connection. Never forward
    # credentials to a redirect target or include a response in an error.
    headers = {'User-Agent': 'DiscordBot (https://github.com/PetzReframed/Reframed, 1.0)'}
    if bearer:
        headers['Authorization'] = 'Bearer ' + bearer
    if form:
        headers['Content-Type'] = 'application/x-www-form-urlencoded'
    connection = HTTPSConnection('discord.com', timeout=8)
    try:
        connection.request('POST' if form else 'GET', path, urlencode(form) if form else None, headers)
        response = connection.getresponse()
        if response.status != 200:
            raise ValueError('Discord request failed')
        body = response.read(65537)
        if len(body) > 65536:
            raise ValueError('Discord response too large')
        result = json.loads(body)
        if not isinstance(result, dict):
            raise ValueError('Invalid Discord response')
        return result
    finally:
        connection.close()


class DiscordAuth:
    @classmethod
    def from_env(cls, on_login, *, path=ENV_PATH, environ=None):
        keys = ('PETZ_ONLINE_ORIGIN', 'DISCORD_CLIENT_ID', 'DISCORD_CLIENT_SECRET')
        values = load_environment_values(keys, path, environ)
        return cls(*(values.get(key, '').strip() for key in keys), on_login)

    def __init__(self, origin, client_id, client_secret, on_login):
        if origin:
            if not origin.startswith('https://') or ',' in origin:
                raise ValueError('PETZ_ONLINE_ORIGIN requires one HTTPS origin')
            origin, = exact_origins(origin.removesuffix('/'), 'PETZ_ONLINE_ORIGIN')
        self.origin = origin
        self.enabled = bool(origin and client_id and client_secret)
        self._callback = origin + '/api/online/callback'
        self._client_id = client_id
        self._secret = client_secret
        self._on_login = on_login
        self._lock = threading.Lock()
        self._pending = {}
        self._sessions = {}

    def purge(self):
        now = time()
        with self._lock:
            self._pending = {k: v for k, v in self._pending.items() if v[2] > now}
            self._sessions = {k: p for k, p in self._sessions.items() if p.login_at + SESSION_SECONDS > now}

    def begin(self):
        if not self.enabled:
            return FAILED, []
        state = secrets.token_urlsafe(32)
        browser = secrets.token_urlsafe(32)
        verifier = secrets.token_urlsafe(32)
        challenge = urlsafe_b64encode(sha256(verifier.encode()).digest()).decode().rstrip('=')
        with self._lock:
            # Bound anonymous attempts even when nobody returns from Discord.
            if len(self._pending) >= 2048:
                self._pending.pop(next(iter(self._pending)))
            self._pending[browser] = (state, verifier, time() + STATE_SECONDS)
        query = urlencode({'response_type': 'code', 'client_id': self._client_id, 'scope': 'identify',
                           'redirect_uri': self._callback, 'state': state, 'code_challenge': challenge,
                           'code_challenge_method': 'S256'})
        return ISSUER + '/oauth2/authorize?' + query, [_cookie(PENDING, browser, STATE_SECONDS)]

    def _identify(self, code, verifier):
        token = _discord('/api/oauth2/token', form={
            'client_id': self._client_id, 'client_secret': self._secret, 'grant_type': 'authorization_code',
            'code': code, 'redirect_uri': self._callback, 'code_verifier': verifier,
        })
        access = token.get('access_token')
        if (token.get('scope') != 'identify' or token.get('token_type') != 'Bearer'
                or not isinstance(access, str) or not re.fullmatch(r'[A-Za-z0-9._~+/-]+=*', access)):
            raise ValueError('Invalid Discord token response')
        user = _discord('/api/v10/users/@me', bearer=access)
        account = user.get('id')
        if not isinstance(account, str) or not re.fullmatch(r'[1-9][0-9]{0,19}', account) or int(account) >= 2**64:
            raise ValueError('Invalid Discord identity')
        # A display name can change and a client secret can rotate.
        key = sha256(f'discord:{self._client_id}:{account}'.encode()).hexdigest()
        return Player(key, _display_name(user), int(time()))

    def finish(self, query, cookie):
        clear = [_cookie(PENDING)]
        with self._lock:
            attempt = self._pending.pop(_read(cookie, PENDING), None)
        if not attempt or time() >= attempt[2]:
            return FAILED, clear
        state, verifier, _ = attempt
        try:
            fields = parse_qs(query, keep_blank_values=True, max_num_fields=12)
            code, = fields.get('code', ())
            if (not code or 'error' in fields or fields.get('state') != [state]
                    or fields.get('iss') != [ISSUER]):
                return FAILED, clear
            player = self._identify(code, verifier)
        except (ValueError, OSError, HTTPException):
            return FAILED, clear
        self._on_login(player)
        session = secrets.token_urlsafe(32)
        with self._lock:
            self._sessions.pop(_read(cookie, SESSION), None)
            self._sessions[session] = player
        return '/online/', [*clear, _cookie(SESSION, session, SESSION_SECONDS)]

    def player(self, cookie):
        session = _read(cookie, SESSION)
        with self._lock:
            player = self._sessions.get(session)
            if player and time() >= player.login_at + SESSION_SECONDS:
                del self._sessions[session]
                return None
            return player

    def logout(self, cookie):
        with self._lock:
            self._pending.pop(_read(cookie, PENDING), None)
            self._sessions.pop(_read(cookie, SESSION), None)
        return _cookie(SESSION)
