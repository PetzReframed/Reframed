"""Opt-in server storage for pets players give up for another player to adopt.

Port addition (Adoption Center, "Rehome a Pet"). A player may offer a pet they
return to the Adoption Center; another player adopts it from "Petz Looking for
a Home". Off by default. Every upload is read in full by server/petz/pet_file.py and
stored only after the previous owner's typed text is replaced.

The pet keeps its name, which strangers then see. With the name check on (the default,
server/petz/name_filter.py) an upload whose pet name fails it is refused ('name-blocked') and nothing
is stored; a relative's name or breed text in its family tree that fails is stored as "Unknown".
A stored pet that fails the check (stored before it existed, or before a word was added) is
kept but not listed, previewed or handed out; `python -m server.petz.name_filter` lists such pets.

Choosing a pet is a claim: the file moves to claimed/ under a random claim token
in one rename, so a second claim finds nothing. The pet then visits the
chooser's Adoption Center. While the visit lasts, the page renews the claim; a
claim not renewed for CLAIM_SECONDS, or older than the visit limit plus
CLAIM_MARGIN however often renewed, returns the pet to the list. When the player
adopts it, the game asks the server to accept the adoption before completing
it: only a claim that is still held is accepted, and accepting deletes the
file. So at most one game completes an adoption, and a pet whose visit ends any
other way (or whose page is gone) is listed again.

Layout under the private directory (never under a served root):
  available/<id>.<withdraw hash>.<last claim hash>.pet
  claimed/<id>.<withdraw hash>.<claim hash>.<expiry>.<hard cap>.pet
"""
from collections import deque
from contextlib import contextmanager
from dataclasses import dataclass
import base64
import binascii
import hashlib
import json
import logging
import os
from pathlib import Path
import re
import secrets
import threading
import time
from urllib.parse import urlsplit

from server.petz.name_filter import load_name_filter
from server.petz.pet_file import HEADER, PetFileError, read_pet, sanitize, shared_texts
from server.shared.runtime_config import ENV_PATH, load_environment_values

ROOT = ENV_PATH.parent
KEYS = ('PETZ_REHOMING_ENABLED', 'PETZ_REHOMING_DIR', 'PETZ_REHOMING_MAX_PETS', 'PETZ_REHOMING_MAX_TOTAL_BYTES',
        'PETZ_REHOMING_MAX_PET_BYTES', 'PETZ_REHOMING_UPLOADS_PER_IP_DAY', 'PETZ_REHOMING_ADOPTIONS_PER_IP_DAY',
        'PETZ_REHOMING_VISIT_SECONDS', 'PETZ_REHOMING_VISITS_PER_IP_DAY', 'PETZ_REHOMING_NAME_FILTER',
        'PETZ_REHOMING_BLOCKED_WORDS_FILE', 'PETZ_REHOMING_ALLOWED_WORDS_FILE', 'PETZ_REHOMING_ALLOWED_ORIGINS')
LOG = logging.getLogger('server.petz.rehoming')
# Name check work for one pet: each distinct text costs its length plus four for every character that is not a
# letter (those make the check slower). The largest family tree the reader accepts, with ordinary names, costs about
# half of this; a crafted one that would cost more is not read further and its remaining texts count as failing.
NAME_WORK = 16384
# A visiting pet's claim lives CLAIM_SECONDS past its last renewal (the page renews
# every RENEW_SECONDS) and never longer than the visit limit plus CLAIM_MARGIN,
# which covers a game paused or held in a dialog during the visit.
PORTRAIT_MASK_BYTES = 108 * 80 // 8
CLAIM_SECONDS = 120
RENEW_SECONDS = 30
CLAIM_MARGIN = 1800
DAY = 86400
NO_CLAIM = '0' * 32
ID = re.compile(r'[0-9a-f]{24}')
AVAILABLE = re.compile(r'([0-9a-f]{24})\.([0-9a-f]{32})\.([0-9a-f]{32})\.pet')
CLAIMED = re.compile(r'([0-9a-f]{24})\.([0-9a-f]{32})\.([0-9a-f]{32})\.([0-9]{1,12})(?:\.([0-9]{1,12}))?\.pet')
TOKEN = re.compile(r'[0-9a-f]{32}')


@dataclass(frozen=True)
class RehomingConfig:
    enabled: bool = False
    directory: Path = ROOT / 'local' / 'rehoming'
    max_pets: int = 100
    max_total_bytes: int = 33554432
    max_pet_bytes: int = 262144
    uploads_per_ip: int = 3
    adoptions_per_ip: int = 5
    visit_seconds: int = 60
    visits_per_ip: int = 20
    # The name check of shared pets (server/petz/name_filter.py) and the deployment's two optional word files.
    name_filter: bool = True
    blocked_words: Path | None = None
    allowed_words: Path | None = None
    allowed_origins: tuple[str, ...] = ()

    @property
    def max_request_bytes(self):
        return 4 * ((self.max_pet_bytes + 2) // 3) + 1440 + 256


def load_rehoming_config(path=ENV_PATH, environ=None):
    values = load_environment_values(KEYS, path, environ)
    origins = []
    for item in values.get('PETZ_REHOMING_ALLOWED_ORIGINS', '').split(','):
        item = item.strip()
        if not item:
            continue
        match = re.fullmatch(r'https?://(?:[A-Za-z0-9.-]+|\[[0-9A-Fa-f:.]+\])(?::[0-9]{1,5})?', item)
        if not match:
            raise ValueError('PETZ_REHOMING_ALLOWED_ORIGINS requires exact HTTP(S) origins')
        parsed = urlsplit(item)
        port = parsed.port
        if port == 0:
            raise ValueError('Invalid port in PETZ_REHOMING_ALLOWED_ORIGINS')
        host = parsed.hostname
        if ':' in host:
            host = '[' + host + ']'
        default_port = 443 if parsed.scheme == 'https' else 80
        origins.append(f'{parsed.scheme}://{host}' + (f':{port}' if port and port != default_port else ''))
    enabled = values.get('PETZ_REHOMING_ENABLED', 'false').lower()
    if enabled not in ('true', 'false'):
        raise ValueError('PETZ_REHOMING_ENABLED must be true or false')
    name_filter = values.get('PETZ_REHOMING_NAME_FILTER', 'true').lower()
    if name_filter not in ('true', 'false'):
        raise ValueError('PETZ_REHOMING_NAME_FILTER must be true or false')
    def words(key):
        value = values.get(key, '')
        return (ROOT / value).resolve() if value else None
    def integer(key, default, low, high):
        value = values.get(key, str(default))
        if not re.fullmatch(r'[0-9]{1,10}', value) or not low <= int(value) <= high:
            raise ValueError(f'{key} must be an integer from {low} to {high}')
        return int(value)
    directory = Path(values.get('PETZ_REHOMING_DIR', 'local/rehoming'))
    if not directory.is_absolute():
        directory = ROOT / directory
    return RehomingConfig(enabled == 'true', directory.resolve(),
        integer('PETZ_REHOMING_MAX_PETS', 100, 1, 10000),
        integer('PETZ_REHOMING_MAX_TOTAL_BYTES', 33554432, 1048576, 1073741824),
        integer('PETZ_REHOMING_MAX_PET_BYTES', 262144, 65536, 1048576),
        integer('PETZ_REHOMING_UPLOADS_PER_IP_DAY', 3, 1, 100),
        integer('PETZ_REHOMING_ADOPTIONS_PER_IP_DAY', 5, 1, 100),
        integer('PETZ_REHOMING_VISIT_SECONDS', 60, 30, 1800),
        integer('PETZ_REHOMING_VISITS_PER_IP_DAY', 20, 1, 500), name_filter == 'true',
        words('PETZ_REHOMING_BLOCKED_WORDS_FILE'), words('PETZ_REHOMING_ALLOWED_WORDS_FILE'), tuple(dict.fromkeys(origins)))


def load_breeds(web_root):
    """The breed names the game offers (web/content/pet-names/en/*.json)."""
    breeds = set()
    for path in sorted(Path(web_root, 'content', 'pet-names', 'en').glob('*.json')):
        breed = json.loads(path.read_text(encoding='utf-8')).get('breed')
        if isinstance(breed, str) and breed:
            breeds.add(breed)
    return frozenset(breeds)


class RehomingRejected(Exception):
    def __init__(self, status, message):
        self.status = status
        super().__init__(message)


def _hash(token):
    return hashlib.sha256(token.encode()).hexdigest()[:32]


class RehomingStore:
    MAX_CLIENTS = 4096

    def __init__(self, config, *, served_roots=(), breeds=frozenset(), clock=time.time):
        self.config, self.clock, self.breeds = config, clock, frozenset(breeds)
        self.directory = config.directory.resolve()
        if config.enabled:
            if any(self.directory.is_relative_to(Path(root).resolve()) for root in served_roots):
                raise ValueError('Rehomed pets must be stored outside served asset and web directories')
            if not self.breeds:
                raise ValueError('Rehoming requires the breed list (web/content/pet-names/en)')
        self._lock = threading.Lock()
        self._in_flight = threading.BoundedSemaphore(2)
        self._clients = {'upload': {}, 'visit': {}, 'adoption': {}}
        # The name check; a missing or malformed word file stops the start. Verdicts of stored pets, by id.
        self.names = load_name_filter(config.blocked_words, config.allowed_words) if config.enabled and config.name_filter else None
        self._verdicts = {}

    # Per-client daily allowances: in memory, per process, like crash reports.
    def _allowance(self, kind, address, take):
        limit = {'upload': self.config.uploads_per_ip, 'visit': self.config.visits_per_ip, 'adoption': self.config.adoptions_per_ip}[kind]
        now, clients = self.clock(), self._clients[kind]
        with self._lock:
            for key in list(clients):
                rows = clients[key]
                while rows and rows[0] <= now - DAY:
                    rows.popleft()
                if not rows:
                    del clients[key]
            rows = clients.get(address)
            if rows is None:
                if len(clients) >= self.MAX_CLIENTS:
                    raise RehomingRejected(503, 'The Adoption Center is busy; try later')
                rows = deque()
            if len(rows) >= limit:
                raise RehomingRejected(429, kind + '-limit')
            if take:
                rows.append(now)
                clients[address] = rows

    @contextmanager
    def admission(self, kind, address):
        if not self.config.enabled:
            raise RehomingRejected(404, 'Rehoming is disabled')
        if not self._in_flight.acquire(blocking=False):
            raise RehomingRejected(503, 'The Adoption Center is busy; try later')
        try:
            # Every upload attempt uses an allowance; a visit once the claim succeeds.
            self._allowance(kind, address, kind == 'upload')
            yield
        finally:
            self._in_flight.release()

    @contextmanager
    def _locked(self):
        # Cross-process lock, so several server processes may share the directory.
        for name in ('available', 'claimed'):
            (self.directory / name).mkdir(parents=True, exist_ok=True, mode=0o700)
        with self._lock, (self.directory / '.rehoming.lock').open('a+b') as lock:
            if lock.tell() == 0:
                lock.write(b'\0')
                lock.flush()
            lock.seek(0)
            if os.name == 'nt':
                import msvcrt
                try:
                    msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
                except OSError as error:
                    raise RehomingRejected(503, 'The Adoption Center is busy; try later') from error
                try:
                    yield
                finally:
                    lock.seek(0)
                    msvcrt.locking(lock.fileno(), msvcrt.LK_UNLCK, 1)
            else:
                import fcntl
                try:
                    fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
                except BlockingIOError as error:
                    raise RehomingRejected(503, 'The Adoption Center is busy; try later') from error
                try:
                    yield
                finally:
                    fcntl.flock(lock.fileno(), fcntl.LOCK_UN)

    def _scan(self, name, pattern):
        rows = []
        with os.scandir(self.directory / name) as entries:
            for entry in entries:
                match = pattern.fullmatch(entry.name)
                if match and entry.is_file(follow_symlinks=False):
                    rows.append((match, entry))
                elif not entry.name.startswith('.pending-'):
                    raise RehomingRejected(503, 'Rehomed pet storage is unavailable')
        return rows

    def _expire(self):
        now = int(self.clock())
        for match, entry in self._scan('claimed', CLAIMED):
            if int(match[4]) <= now or int(match[5] or match[4]) <= now:
                pet, withdraw, claim = match[1], match[2], match[3]
                os.rename(entry.path, self.directory / 'available' / f'{pet}.{withdraw}.{claim}.pet')

    def _find(self, name, pattern, pet):
        return next(((match, entry) for match, entry in self._scan(name, pattern) if match[1] == pet), (None, None))

    def _header(self, path):
        with open(path, 'rb') as stream:
            return stream.read(HEADER)

    def name_rules(self):
        """The rules of the name check, for the page's own check before an upload."""
        if not self.config.enabled or self.names is None:
            raise RehomingRejected(404, 'The name check is off')
        return self.names.rules()

    def _name_check(self):
        """blocked(text) for the texts of one pet (its own name first), within NAME_WORK."""
        seen, work = {}, [NAME_WORK]
        def blocked(text):
            if text not in seen:
                work[0] -= len(text) + 4 * sum(1 for character in text if not ('a' <= character.lower() <= 'z'))
                seen[text] = work[0] < 0 or self.names.blocked(text)
            return seen[text]
        return blocked

    def _hidden(self, pet_id, path):
        """Whether a stored pet fails the name check (read once per pet; the file is kept). Call with the lock held."""
        if self.names is None:
            return False
        verdict = self._verdicts.get(pet_id)
        if verdict is None:
            try:
                with open(path, 'rb') as stream:
                    data = stream.read(self.config.max_pet_bytes + 1)
                verdict = any(map(self._name_check(), shared_texts(data, read_pet(data))))
            except PetFileError:
                verdict = False  # not a readable pet: preview and the adopting browser refuse it
            if len(self._verdicts) >= self.config.max_pets:
                self._verdicts.clear()
            self._verdicts[pet_id] = verdict
            if verdict:
                LOG.warning('Rehoming: stored pet %s is hidden by the name check', pet_id)
        return verdict

    def list(self):
        if not self.config.enabled:
            raise RehomingRejected(404, 'Rehoming is disabled')
        with self._locked():
            self._expire()
            rows = sorted(self._scan('available', AVAILABLE), key=lambda row: (row[1].stat().st_mtime_ns, row[0][1]))
            pets = []
            for match, entry in rows:
                if self._hidden(match[1], entry.path):
                    continue
                header = self._header(entry.path)
                text = lambda start: header[start:header.index(b'\0', start)].decode('latin-1')
                pets.append({'id': match[1], 'name': text(2), 'breed': text(0x102),
                             'species': 'dog' if header[0x310] == 1 else 'cat'})
            return pets

    def _portrait_path(self, pet_id):
        return self.directory / 'portraits' / f'{pet_id}.mask'

    def _remove_portrait(self, pet_id):
        # The pet rename/unlink commits the listing transition. A mask can be reclaimed on the next upload.
        try:
            self._portrait_path(pet_id).unlink(missing_ok=True)
        except OSError:
            LOG.warning('Rehoming: could not remove a portrait mask')

    def _portrait_field(self, pet_id):
        try:
            with self._portrait_path(pet_id).open('rb') as stream:
                mask = stream.read(PORTRAIT_MASK_BYTES + 1)
        except FileNotFoundError:
            return {}
        return {'portraitMask': base64.b64encode(mask).decode('ascii')} if len(mask) == PORTRAIT_MASK_BYTES else {}

    def preview(self, pet_id):
        """What a player may see of a listed pet before meeting it: the facts the strict reader finds in its
        stored (sanitized) file, how long it has been listed, and its picture block (marker, size, DIB) for the
        browser's own picture reader. The file itself is handed over only by a claim."""
        if not self.config.enabled:
            raise RehomingRejected(404, 'Rehoming is disabled')
        if not ID.fullmatch(pet_id):
            raise RehomingRejected(404, 'adopted')
        with self._locked():
            self._expire()
            match, entry = self._find('available', AVAILABLE, pet_id)
            if match is None or self._hidden(pet_id, entry.path):
                raise RehomingRejected(404, 'adopted')
            portrait = self._portrait_field(pet_id)
            since = int(entry.stat(follow_symlinks=False).st_mtime)
            with open(entry.path, 'rb') as stream:
                data = stream.read(self.config.max_pet_bytes + 1)
        try:
            pet = read_pet(data, self.breeds)
        except PetFileError as error:
            raise RehomingRejected(422, 'invalid') from error
        return {**portrait, 'id': pet_id, 'name': pet['name'], 'breed': pet['breed'], 'species': pet['species'], 'since': since,
                'facts': pet['facts'], 'picture': base64.b64encode(data[pet['picture']:]).decode('ascii')}

    def upload(self, payload):
        if not isinstance(payload, dict) or set(payload) not in ({'pet'}, {'pet', 'portraitMask'}) or not isinstance(payload['pet'], str):
            raise RehomingRejected(400, 'Expected a pet file')
        mask = b''
        if 'portraitMask' in payload:
            encoded = payload['portraitMask']
            if not isinstance(encoded, str) or len(encoded) != 1440:
                raise RehomingRejected(400, 'Invalid portrait mask')
            try:
                mask = base64.b64decode(encoded, validate=True)
            except (ValueError, binascii.Error) as error:
                raise RehomingRejected(400, 'Invalid portrait mask') from error
            if len(mask) != PORTRAIT_MASK_BYTES:
                raise RehomingRejected(400, 'Invalid portrait mask')
        if len(payload['pet']) > 4 * ((self.config.max_pet_bytes + 2) // 3):
            raise RehomingRejected(413, 'too-large')
        try:
            data = base64.b64decode(payload['pet'], validate=True)
        except (ValueError, binascii.Error) as error:
            raise RehomingRejected(400, 'Expected a pet file') from error
        if len(data) > self.config.max_pet_bytes:
            raise RehomingRejected(413, 'too-large')
        try:
            # Read as sanitize() reads it: what it repairs in the stored copy is not a reason to refuse the offer.
            pet = read_pet(data, self.breeds, [])
            # The pet's own name is shown to strangers: refused when it fails the name check (the name is not logged).
            blocked = self._name_check() if self.names is not None else None
            if blocked is not None and any(map(blocked, shared_texts(data, pet)[:2])):
                LOG.info('Rehoming: an upload was refused by the name check')
                raise RehomingRejected(422, 'name-blocked')
            clean = sanitize(data, self.breeds, blocked)
        except PetFileError as error:
            raise RehomingRejected(422, 'invalid') from error
        if len(clean) > self.config.max_pet_bytes:
            raise RehomingRejected(413, 'too-large')
        withdraw, pet_id = secrets.token_hex(16), secrets.token_hex(12)
        with self._locked():
            self._expire()
            stored = self._scan('available', AVAILABLE) + self._scan('claimed', CLAIMED)
            pending = []
            for name in ('available', 'claimed'):
                with os.scandir(self.directory / name) as entries:
                    pending += [entry.stat(follow_symlinks=False).st_size for entry in entries if entry.name.startswith('.pending-')]
            total = sum(entry.stat(follow_symlinks=False).st_size for _, entry in stored) + sum(pending)
            # Reclaim masks left by a process interrupted before publishing or after deleting its pet.
            portraits = self.directory / 'portraits'
            if portraits.exists():
                listed_ids = {match[1] for match, _ in stored}
                with os.scandir(portraits) as entries:
                    for entry in entries:
                        match = re.fullmatch(r'([0-9a-f]{24})\.mask', entry.name)
                        if match and entry.is_file(follow_symlinks=False):
                            if match[1] in listed_ids:
                                total += entry.stat(follow_symlinks=False).st_size
                            else:
                                os.unlink(entry.path)
            if len(stored) + len(pending) + 1 > self.config.max_pets or total + len(clean) + len(mask) > self.config.max_total_bytes:
                raise RehomingRejected(507, 'full')
            # The same pet (its saved GUID) offered twice, for example from a restored backup.
            if any(self._header(entry.path)[0x320:HEADER] == clean[0x320:HEADER] for _, entry in stored):
                raise RehomingRejected(409, 'duplicate')
            staging = self.directory / 'available' / f'.pending-{pet_id}'
            target = self.directory / 'available' / f'{pet_id}.{_hash(withdraw)}.{NO_CLAIM}.pet'
            fd = os.open(staging, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            try:
                with os.fdopen(fd, 'wb') as stream:
                    stream.write(clean)
                if mask:
                    portraits.mkdir(mode=0o700, exist_ok=True)
                    with self._portrait_path(pet_id).open('xb') as stream:
                        stream.write(mask)
                os.rename(staging, target)
            except BaseException:
                staging.unlink(missing_ok=True)
                self._remove_portrait(pet_id)
                raise
        return {'id': pet_id, 'withdraw': withdraw, 'name': pet['name'], 'breed': pet['breed']}

    def claim(self, pet_id, address):
        """Start a visit: the pet leaves the list for this claim."""
        if not ID.fullmatch(pet_id):
            raise RehomingRejected(404, 'adopted')
        # A player who cannot adopt today does not take a pet out for a visit either.
        self._allowance('adoption', address, False)
        token, now = secrets.token_hex(16), int(self.clock())
        with self._locked():
            self._expire()
            match, entry = self._find('available', AVAILABLE, pet_id)
            if match is None or self._hidden(pet_id, entry.path):
                raise RehomingRejected(409, 'adopted')
            cap = now + self.config.visit_seconds + CLAIM_MARGIN
            target = self.directory / 'claimed' / f'{pet_id}.{match[2]}.{_hash(token)}.{min(now + CLAIM_SECONDS, cap)}.{cap}.pet'
            # One rename takes the pet; a second claim no longer finds it.
            os.rename(entry.path, target)
            data = target.read_bytes()
            portrait = self._portrait_field(pet_id)
        # Handed over as this version stores pets, also a pet stored by an earlier one: no owner name or comments,
        # "unknown" adopters, no relative's name the name check refuses. A file that cannot be read goes as it is;
        # the adopting browser refuses it.
        try:
            data = sanitize(data, None, self._name_check() if self.names is not None else None)
        except PetFileError:
            pass
        self._allowance('visit', address, True)
        return {**portrait, 'claim': token, 'renew': RENEW_SECONDS, 'visitSeconds': self.config.visit_seconds,
                'pet': base64.b64encode(data).decode('ascii')}

    def _token(self, payload, key):
        if not isinstance(payload, dict) or set(payload) != {key} or not isinstance(payload[key], str) or not TOKEN.fullmatch(payload[key]):
            raise RehomingRejected(400, 'Expected a rehoming token')
        return _hash(payload[key])

    def _held(self, pet_id, claim):
        """The claimed file of this claim, if the claim is still held (not expired)."""
        self._expire()
        match, entry = self._find('claimed', CLAIMED, pet_id)
        if match is None or not secrets.compare_digest(match[3], claim):
            raise RehomingRejected(409, 'adopted')
        return match, entry

    def renew(self, pet_id, payload):
        """The visit goes on: the claim lasts CLAIM_SECONDS more, up to its hard cap."""
        claim, now = self._token(payload, 'claim'), int(self.clock())
        with self._locked():
            match, entry = self._held(pet_id, claim)
            cap = int(match[5] or match[4])
            os.rename(entry.path, self.directory / 'claimed' / f'{pet_id}.{match[2]}.{match[3]}.{min(now + CLAIM_SECONDS, cap)}.{cap}.pet')
        return {'renewed': True, 'seconds': min(CLAIM_SECONDS, cap - now)}

    def adopted(self, pet_id, payload, address):
        """The adopting game asks before it completes the adoption: accepted only for a claim still held."""
        claim = self._token(payload, 'claim')
        self._allowance('adoption', address, False)
        with self._locked():
            match, entry = self._held(pet_id, claim)
            os.unlink(entry.path)
            self._remove_portrait(pet_id)
        self._allowance('adoption', address, True)
        return {'adopted': True}

    def release(self, pet_id, payload):
        """The visit ended without an adoption: the pet goes back to the list."""
        claim = self._token(payload, 'claim')
        with self._locked():
            match, entry = self._find('claimed', CLAIMED, pet_id)
            if match is None or not secrets.compare_digest(match[3], claim):
                raise RehomingRejected(409, 'unknown-claim')
            os.rename(entry.path, self.directory / 'available' / f'{pet_id}.{match[2]}.{match[3]}.pet')
        return {'released': True}

    def withdraw(self, pet_id, payload):
        """The uploader's game could not give the pet up after all: remove it before anyone claims it."""
        withdraw = self._token(payload, 'withdraw')
        with self._locked():
            match, entry = self._find('available', AVAILABLE, pet_id)
            if match is None or not secrets.compare_digest(match[2], withdraw):
                raise RehomingRejected(409, 'adopted')
            os.unlink(entry.path)
            self._remove_portrait(pet_id)
        return {'withdrawn': True}
