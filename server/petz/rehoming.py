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
it. Only a claim still held can be accepted. Acceptance moves the pet out of
circulation, keeping a private copy for the configured period in case the game
cannot finish saving it. A visit that ends without acceptance returns the pet
to the list. Waiting pets have no expiry.

Layout under the private directory (never under a served root):
  available/<id>.<withdraw hash>.<last claim hash>.pet
  claimed/<id>.<withdraw hash>.<claim hash>.<expiry>.<hard cap>.pet
  adopted/<id>.<acceptance time in Unix seconds>.pet
  files/<id>/manifest.json and 0.bin, 1.bin, ... for pets with companion files
  portraits/<id>.mask for pets with a portrait mask
Only the pet moves. Its location determines whether the complete set is available.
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
import stat
import struct
import threading
import time

from server.petz.name_filter import MAX_FILE_STEM, load_name_filter
from server.petz.pet_file import HEADER, PetFileError, read_pet, sanitize, shared_texts
from server.shared.runtime_config import ENV_PATH, exact_origins, load_environment_values

ROOT = ENV_PATH.parent
KEYS = ('PETZ_REHOMING_ENABLED', 'PETZ_REHOMING_DIR', 'PETZ_REHOMING_MAX_PETS', 'PETZ_REHOMING_MAX_TOTAL_BYTES',
        'PETZ_REHOMING_MAX_PET_BYTES', 'PETZ_REHOMING_UPLOADS_PER_IP_DAY', 'PETZ_REHOMING_ADOPTIONS_PER_IP_DAY',
        'PETZ_REHOMING_ADOPTED_RETENTION_HOURS',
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
MAX_FILES = 64
MAX_FILE_BYTES = 32 * 1024 * 1024
MAX_MANIFEST_BYTES = 65536
FILE_TYPES = {'catz': ('.cat', 4 * 1024 * 1024), 'dogz': ('.dog', 4 * 1024 * 1024),
              'textures': ('.bmp', 54 + 1024 * 1024 * 3), 'palettes': ('.bmp', 8 * 1024 * 1024),
              'sounds': ('.pzsound', MAX_FILE_BYTES)}
CLAIM_SECONDS = 120
RENEW_SECONDS = 30
CLAIM_MARGIN = 1800
DAY = 86400
NO_CLAIM = '0' * 32
ID = re.compile(r'[0-9a-f]{24}')
AVAILABLE = re.compile(r'([0-9a-f]{24})\.([0-9a-f]{32})\.([0-9a-f]{32})\.pet')
CLAIMED = re.compile(r'([0-9a-f]{24})\.([0-9a-f]{32})\.([0-9a-f]{32})\.([0-9]{1,12})(?:\.([0-9]{1,12}))?\.pet')
ADOPTED = re.compile(r'([0-9a-f]{24})\.([0-9]{1,12})\.pet')
TOKEN = re.compile(r'[0-9a-f]{32}')


@dataclass(frozen=True)
class RehomingConfig:
    enabled: bool = False
    directory: Path = ROOT / 'local' / 'rehoming'
    max_pets: int = 300
    max_total_bytes: int = 80 * 1024 * 1024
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
    adopted_retention_hours: int = 72

    @property
    def max_plain_request_bytes(self):
        return 4 * ((self.max_pet_bytes + 2) // 3) + 1440 + 256

    @property
    def max_request_bytes(self):
        # The HTTP handler bounds the body before it can read the optional files.
        # Each file can have two padding bytes. The pet keeps its own smaller cap.
        size = min(MAX_FILE_BYTES, self.max_total_bytes) + 2 * MAX_FILES
        return self.max_plain_request_bytes + 4 * ((size + 2) // 3) + MAX_MANIFEST_BYTES


def load_rehoming_config(path=ENV_PATH, environ=None):
    values = load_environment_values(KEYS, path, environ)
    origins = exact_origins(values.get('PETZ_REHOMING_ALLOWED_ORIGINS', ''), 'PETZ_REHOMING_ALLOWED_ORIGINS')
    enabled = values.get('PETZ_REHOMING_ENABLED', 'false').lower()
    if enabled not in ('true', 'false'):
        raise ValueError('PETZ_REHOMING_ENABLED must be true or false')
    name_filter = values.get('PETZ_REHOMING_NAME_FILTER', 'true').lower()
    if name_filter not in ('true', 'false'):
        raise ValueError('PETZ_REHOMING_NAME_FILTER must be true or false')
    def words(key):
        value = values.get(key, '')
        return (ROOT / value).resolve() if value else None
    def integer(key, default, low, high=None):
        value = values.get(key, str(default))
        if not re.fullmatch(r'[0-9]{1,10}', value) or int(value) < low or (high is not None and int(value) > high):
            bounds = f'from {low} to {high}' if high is not None else f'of at least {low}'
            raise ValueError(f'{key} must be an integer {bounds}')
        return int(value)
    directory = Path(values.get('PETZ_REHOMING_DIR', 'local/rehoming'))
    if not directory.is_absolute():
        directory = ROOT / directory
    return RehomingConfig(enabled == 'true', directory.resolve(),
        # Older configurations allowed up to 10000. Keep serving their pets at the new ceiling.
        min(RehomingConfig.max_pets, integer('PETZ_REHOMING_MAX_PETS', RehomingConfig.max_pets, 1, 10000)),
        integer('PETZ_REHOMING_MAX_TOTAL_BYTES', RehomingConfig.max_total_bytes, 1048576, 1073741824),
        integer('PETZ_REHOMING_MAX_PET_BYTES', 262144, 65536, 1048576),
        integer('PETZ_REHOMING_UPLOADS_PER_IP_DAY', 3, 1, 100),
        integer('PETZ_REHOMING_ADOPTIONS_PER_IP_DAY', 5, 1, 100),
        integer('PETZ_REHOMING_VISIT_SECONDS', 60, 30, 1800),
        integer('PETZ_REHOMING_VISITS_PER_IP_DAY', 20, 1, 500), name_filter == 'true',
        words('PETZ_REHOMING_BLOCKED_WORDS_FILE'), words('PETZ_REHOMING_ALLOWED_WORDS_FILE'), origins,
        integer('PETZ_REHOMING_ADOPTED_RETENTION_HOURS', RehomingConfig.adopted_retention_hours, 1))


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


def _file_signature(folder, data):
    """Check the envelope only. The game's Local Files readers check resources before installation."""
    if folder in ('catz', 'dogz'):
        if len(data) < 512 or not data.startswith(b'MZ'):
            return False
        pe = struct.unpack_from('<I', data, 60)[0]
        return (64 <= pe <= len(data) - 120 and data[pe:pe+6] == b'PE\0\0\x4c\x01'
                and data[pe+24:pe+26] == b'\x0b\x01')
    if folder == 'sounds':
        return (len(data) >= 8 and data[:4] in (b'PZS1', b'PZS2')
                and 1 <= struct.unpack_from('<I', data, 4)[0] <= 1024)
    if len(data) < 54 or not data.startswith(b'BM'):
        return False
    start, header, width, height, planes, bits, compression = struct.unpack_from('<IIiiHHI', data, 10)
    colors = struct.unpack_from('<I', data, 46)[0]
    if header != 40 or planes != 1 or compression:
        return False
    if folder == 'palettes':
        return bits == 8 and colors in (0, 256) and 1078 <= start <= len(data)
    return (1 <= width <= 1024 and 1 <= height <= 1024 and bits in (8, 24)
            and (not colors or (bits == 8 and colors == 256)) and start == (1078 if bits == 8 else 54)
            and len(data) == start + ((width * bits + 31) // 32) * 4 * height)


def blocked_file_names(files, names):
    """The public filenames whose stems fail this deployment's word rules."""
    if names is not None:
        for row in files:
            if names.blocked(row['name'].rpartition('.')[0], file_stem=True):
                yield row['name']


def _check_file_names(files, header, breeds):
    """No uploaded name is ever a server path. The receiver will use each one as a single Local Files name."""
    breed = header[0x102:0x202].split(b'\0', 1)[0].decode('latin-1').lower()
    path = header[0x202:0x306].split(b'\0', 1)[0].decode('latin-1').lower()
    seen = set()
    for row in files:
        folder, name = row['folder'], row['name']
        base, _, ending = name.rpartition('.')
        identity = (folder, name.lower())
        if (not base or '.' + ending != FILE_TYPES[folder][0] or len(base) > MAX_FILE_STEM
                or base.startswith('.')
                or base != base.strip() or base.endswith('.') or base.lower().startswith('mod_')
                or re.search(r'[\\/:*?"<>|\x00-\x1f\x7f-\x9f\u0100-\U0010ffff]', base)
                or base.partition('.')[0].upper() in ('CON', 'PRN', 'AUX', 'NUL', 'CONIN$', 'CONOUT$')
                or re.fullmatch(r'(COM|LPT)[1-9¹²³]', base.partition('.')[0].upper())
                or identity in seen):
            raise RehomingRejected(422, 'invalid')
        if folder in ('catz', 'dogz', 'palettes') and (not base.isascii() or len(base) > 96):
            raise RehomingRejected(422, 'invalid')
        if folder in ('catz', 'dogz') and (path != f'\\resource\\{folder}\\{name.lower()}' or breed in ('pig', 'bunny')):
            raise RehomingRejected(422, 'invalid')
        if folder in ('sounds', 'palettes') and any(kind == folder for kind, _ in seen):
            raise RehomingRejected(422, 'invalid')
        seen.add(identity)
    if breed not in breeds and not any(kind in ('catz', 'dogz') for kind, _ in seen):
        raise RehomingRejected(422, 'invalid')


def read_companion_manifest(folder):
    """Read only bounded metadata, also used by the offline name check."""
    manifest = folder / 'manifest.json'
    info = manifest.lstat()
    if folder.is_symlink() or not stat.S_ISREG(info.st_mode) or info.st_size > MAX_MANIFEST_BYTES:
        raise ValueError('Invalid companion manifest')
    rows = json.loads(manifest.read_bytes())
    if not isinstance(rows, list) or not 1 <= len(rows) <= MAX_FILES:
        raise ValueError('Invalid companion count')
    remaining = MAX_FILE_BYTES
    for row in rows:
        if (not isinstance(row, dict) or set(row) != {'folder', 'name', 'bytes', 'sha256'}
                or not isinstance(row['folder'], str) or row['folder'] not in FILE_TYPES
                or not isinstance(row['name'], str) or len(row['name']) > 108
                or not isinstance(row['sha256'], str) or len(row['sha256']) != 64
                or type(row['bytes']) is not int or not 0 < row['bytes'] <= min(remaining, FILE_TYPES[row['folder']][1])):
            raise ValueError('Invalid companion entry')
        remaining -= row['bytes']
    return rows


def _decode_files(rows, limit):
    if not isinstance(rows, list) or len(rows) > MAX_FILES:
        raise RehomingRejected(400, 'Invalid companion files')
    files = []
    for row in rows:
        if (not isinstance(row, dict) or set(row) != {'folder', 'name', 'data'}
                or not all(isinstance(value, str) for value in row.values()) or row['folder'] not in FILE_TYPES
                or len(row['name']) > 108):
            raise RehomingRejected(400, 'Invalid companion file')
        folder = row['folder']
        cap = min(limit, FILE_TYPES[folder][1])
        if len(row['data']) > 4 * ((cap + 2) // 3):
            raise RehomingRejected(413, 'too-large')
        try:
            data = base64.b64decode(row['data'], validate=True)
        except (ValueError, binascii.Error) as error:
            raise RehomingRejected(400, 'Invalid companion file') from error
        if len(data) > cap:
            raise RehomingRejected(413, 'too-large')
        if not _file_signature(folder, data):
            raise RehomingRejected(422, 'invalid')
        limit -= len(data)
        files.append(({'folder': folder, 'name': row['name'], 'bytes': len(data),
                       'sha256': hashlib.sha256(data).hexdigest()}, data))
    return files


class RehomingStore:
    MAX_CLIENTS = 4096

    def __init__(self, config, *, served_roots=(), breeds=frozenset(), clock=time.time):
        self.config, self.clock, self.breeds = config, clock, frozenset(breeds)
        self._breed_names = {name.lower() for name in self.breeds}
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
        self._checked_files = {}

    # Daily allowances are in memory per process. Hold self._lock from checking
    # through recording a successful rename so another request cannot take the last place.
    def _allowance(self, kind, address):
        limit = {'upload': self.config.uploads_per_ip, 'visit': self.config.visits_per_ip, 'adoption': self.config.adoptions_per_ip}[kind]
        now, clients = self.clock(), self._clients[kind]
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
            rows = clients[address] = deque()
        if len(rows) >= limit:
            raise RehomingRejected(429, kind + '-limit')
        return rows

    @contextmanager
    def admission(self, kind, address):
        if not self.config.enabled:
            raise RehomingRejected(404, 'Rehoming is disabled')
        if not self._in_flight.acquire(blocking=False):
            raise RehomingRejected(503, 'The Adoption Center is busy; try later')
        try:
            # Every upload attempt uses an allowance; a visit once the claim succeeds.
            with self._lock:
                rows = self._allowance(kind, address)
                if kind == 'upload':
                    rows.append(self.clock())
            yield
        finally:
            self._in_flight.release()

    @contextmanager
    def _locked(self):
        # Cross-process lock, so several server processes may share the directory.
        for name in ('available', 'claimed', 'adopted', 'files', 'portraits'):
            folder = self.directory / name
            if name not in ('files', 'portraits'):
                folder.mkdir(parents=True, exist_ok=True, mode=0o700)
            # Expiry can remove companion files on any request. Do not follow
            # a redirected directory outside this store during cleanup.
            if folder.is_symlink() or folder.resolve() != folder:
                raise RehomingRejected(503, 'Rehomed pet storage is unavailable')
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
                    yield self._purge_adoptions()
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
                    yield self._purge_adoptions()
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

    def _purge_adoptions(self):
        """Remove expired recoveries under the store lock. Count any failed deletions against storage."""
        cutoff = int(self.clock()) - self.config.adopted_retention_hours * 3600
        kept = []
        for match, entry in self._scan('adopted', ADOPTED):
            if int(match[2]) <= cutoff:
                try:
                    os.unlink(entry.path)
                except OSError:
                    LOG.warning('Rehoming: could not remove expired adoption')
                else:
                    self._remove_extras(match[1])
                    continue
            kept.append((match, entry))
        return kept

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

    def _files(self, pet_id, header, *, claim=False):
        """Check the private manifest and each numbered file before offering a package.

        Reuse name checks only with the same breed path and manifest. Claims always
        check the exact bytes being returned. A partial directory is never a plain pet.
        """
        folder = self.directory / 'files' / pet_id
        if not folder.exists():
            _check_file_names([], header, self._breed_names)
            return []
        try:
            rows = read_companion_manifest(folder)
            source = (header[0x102:0x306], rows)
            prior, hidden, previous = self._checked_files.get(pet_id, (None, False, ()))
            if source != prior:
                _check_file_names(rows, header, self._breed_names)
                hidden = any(blocked_file_names(rows, self.names))
                previous = ()
                if pet_id not in self._checked_files and len(self._checked_files) >= self.config.max_pets:
                    self._checked_files.clear()
                self._checked_files[pet_id] = (source, hidden, previous)
                if hidden:
                    LOG.warning('Rehoming: stored pet %s is hidden by the name check', pet_id)
            if hidden:
                raise RehomingRejected(409 if claim else 404, 'adopted')
            files, checked = [], []
            for index, row in enumerate(rows):
                path = folder / f'{index}.bin'
                info = path.lstat()
                if not stat.S_ISREG(info.st_mode) or info.st_size != row['bytes']:
                    raise ValueError
                stamp = (info.st_ino, info.st_mtime_ns, info.st_ctime_ns)
                if claim or index >= len(previous) or stamp != previous[index]:
                    data = path.read_bytes()
                    if hashlib.sha256(data).hexdigest() != row['sha256'] or not _file_signature(row['folder'], data):
                        raise ValueError
                checked.append(stamp)
                item = {'folder': row['folder'], 'name': row['name']}
                if claim:
                    item['data'] = data
                else:
                    item['bytes'] = info.st_size
                    item['sha256'] = row['sha256']
                files.append(item)
            self._checked_files[pet_id] = (source, hidden, checked)
            return files
        except (OSError, ValueError, RecursionError) as error:
            raise RehomingRejected(422, 'invalid') from error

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
                try:
                    files = self._files(match[1], header)
                except RehomingRejected:
                    continue
                text = lambda start: header[start:header.index(b'\0', start)].decode('latin-1')
                pets.append({'id': match[1], 'name': text(2), 'breed': text(0x102),
                             'species': 'dog' if header[0x310] == 1 else 'cat', **({'files': True} if files else {})})
            return pets

    def _portrait_path(self, pet_id):
        return self.directory / 'portraits' / f'{pet_id}.mask'

    def _remove_extras(self, pet_id):
        # The pet rename/unlink commits the listing transition. An interrupted cleanup
        # can be completed under the same lock on the next upload.
        self._checked_files.pop(pet_id, None)
        try:
            self._portrait_path(pet_id).unlink(missing_ok=True)
            folder = self.directory / 'files' / pet_id
            if folder.is_dir() and not folder.is_symlink() and folder.resolve() == folder:
                for path in folder.iterdir():
                    if path.name == 'manifest.json' or re.fullmatch(r'[0-9]{1,2}\.bin', path.name):
                        path.unlink()
                folder.rmdir()
        except OSError:
            LOG.warning('Rehoming: could not remove companion files')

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
            files = self._files(pet_id, data)
        try:
            pet = read_pet(data)
        except PetFileError as error:
            raise RehomingRejected(422, 'invalid') from error
        return {**portrait, **({'files': files} if files else {}), 'id': pet_id, 'name': pet['name'], 'breed': pet['breed'], 'species': pet['species'], 'since': since,
                'facts': pet['facts'], 'picture': base64.b64encode(data[pet['picture']:]).decode('ascii')}

    def check_upload_body(self, data):
        # Only base64 strings can be large. Bound the number of JSON containers
        # and elements before the decoder can allocate millions of tiny objects.
        if len(data) > self.config.max_plain_request_bytes:
            if b'"files"' not in data or sum(data.count(c) for c in b'{[,') > MAX_MANIFEST_BYTES:
                raise RehomingRejected(413, 'too-large')

    def upload(self, payload):
        if (not isinstance(payload, dict) or set(payload) - {'pet', 'portraitMask', 'files'}
                or not isinstance(payload.get('pet'), str)):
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
            pet = read_pet(data, repairs=[])
            # The pet's own name is shown to strangers: refused when it fails the name check (the name is not logged).
            blocked = self._name_check() if self.names is not None else None
            if blocked is not None and any(map(blocked, shared_texts(data, pet)[:2])):
                LOG.info('Rehoming: an upload was refused by the name check')
                raise RehomingRejected(422, 'name-blocked')
            files = _decode_files(payload.get('files', []), min(MAX_FILE_BYTES, self.config.max_total_bytes))
            rows = [row for row, _ in files]
            _check_file_names(rows, data, self._breed_names)
            if any(blocked_file_names(rows, self.names)):
                raise RehomingRejected(422, 'name-blocked')
            clean = sanitize(data, blocked=blocked)
        except PetFileError as error:
            raise RehomingRejected(422, 'invalid') from error
        if len(clean) > self.config.max_pet_bytes:
            raise RehomingRejected(413, 'too-large')
        manifest = json.dumps(rows, separators=(',', ':')).encode('ascii') if files else b''
        added = len(clean) + len(mask) + len(manifest) + sum(len(raw) for _, raw in files)
        withdraw, pet_id = secrets.token_hex(16), secrets.token_hex(12)
        with self._locked() as adopted:
            self._expire()
            stored = self._scan('available', AVAILABLE) + self._scan('claimed', CLAIMED)
            pending = []
            for name in ('available', 'claimed'):
                with os.scandir(self.directory / name) as entries:
                    pending += [entry.stat(follow_symlinks=False).st_size for entry in entries if entry.name.startswith('.pending-')]
            # Recovery occupies storage but no active place in the Adoption Center.
            retained = stored + adopted
            total = sum(entry.stat(follow_symlinks=False).st_size for _, entry in retained) + sum(pending)
            retained_ids = {match[1] for match, _ in retained}
            if pet_id in retained_ids:
                raise RehomingRejected(503, 'Rehomed pet storage is unavailable')
            packages = self.directory / 'files'
            if packages.exists():
                for folder in packages.iterdir():
                    if not ID.fullmatch(folder.name) or folder.is_symlink() or not folder.is_dir() or folder.resolve() != folder:
                        raise RehomingRejected(503, 'Rehomed pet storage is unavailable')
                    if folder.name not in retained_ids:
                        self._remove_extras(folder.name)
                    if folder.exists():
                        total += sum(path.lstat().st_size for path in folder.iterdir())
            # Reclaim masks left by a process interrupted before publishing or after deleting its pet.
            portraits = self.directory / 'portraits'
            if portraits.exists():
                with os.scandir(portraits) as entries:
                    for entry in entries:
                        match = re.fullmatch(r'([0-9a-f]{24})\.mask', entry.name)
                        if match and entry.is_file(follow_symlinks=False):
                            if match[1] in retained_ids:
                                total += entry.stat(follow_symlinks=False).st_size
                            else:
                                os.unlink(entry.path)
            if len(stored) + len(pending) + 1 > self.config.max_pets or total + added > self.config.max_total_bytes:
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
                if files:
                    packages.mkdir(mode=0o700, exist_ok=True)
                    folder = packages / pet_id
                    folder.mkdir(mode=0o700)
                    for index, (_, raw) in enumerate(files):
                        with (folder / f'{index}.bin').open('xb') as stream:
                            stream.write(raw)
                    with (folder / 'manifest.json').open('xb') as stream:
                        stream.write(manifest)
                os.rename(staging, target)
            except BaseException:
                staging.unlink(missing_ok=True)
                self._remove_extras(pet_id)
                raise
        return {'id': pet_id, 'withdraw': withdraw, 'name': pet['name'], 'breed': pet['breed']}

    def claim(self, pet_id, address, *, files=False):
        """Start a visit: the pet leaves the list for this claim."""
        if not ID.fullmatch(pet_id):
            raise RehomingRejected(404, 'adopted')
        token = secrets.token_hex(16)
        with self._locked():
            # A player who cannot adopt today does not take a pet out for a visit either.
            self._allowance('adoption', address)
            visits = self._allowance('visit', address)
            self._expire()
            match, entry = self._find('available', AVAILABLE, pet_id)
            if match is None or self._hidden(pet_id, entry.path):
                raise RehomingRejected(409, 'adopted')
            # A client unaware of companion files must not take a pet whose
            # breed or appearance it cannot install. Check before the rename.
            data = Path(entry.path).read_bytes()
            if files != (self.directory / 'files' / pet_id).exists():
                raise RehomingRejected(409, 'files-changed')
            package = self._files(pet_id, data, claim=True)
            portrait = self._portrait_field(pet_id)
            now = int(self.clock())
            cap = now + self.config.visit_seconds + CLAIM_MARGIN
            target = self.directory / 'claimed' / f'{pet_id}.{match[2]}.{_hash(token)}.{min(now + CLAIM_SECONDS, cap)}.{cap}.pet'
            # One rename takes the pet; a second claim no longer finds it.
            os.rename(entry.path, target)
            visits.append(now)
        # Claim bytes were checked under the lock. Encoding a large package can
        # run while other players browse or claim a different pet.
        for item in package:
            item['data'] = base64.b64encode(item['data']).decode('ascii')
        # Handed over as this version stores pets, also a pet stored by an earlier one: no owner name or comments,
        # "unknown" adopters, no relative's name the name check refuses. A file that cannot be read goes as it is;
        # the adopting browser refuses it.
        try:
            data = sanitize(data, None, self._name_check() if self.names is not None else None)
        except PetFileError:
            pass
        return {**portrait, **({'files': package} if package else {}), 'claim': token, 'renew': RENEW_SECONDS, 'visitSeconds': self.config.visit_seconds,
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
        with self._locked():
            adoptions = self._allowance('adoption', address)
            match, entry = self._held(pet_id, claim)
            now = int(self.clock())
            os.rename(entry.path, self.directory / 'adopted' / f'{match[1]}.{now}.pet')
            adoptions.append(now)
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
            self._remove_extras(pet_id)
        return {'withdrawn': True}
