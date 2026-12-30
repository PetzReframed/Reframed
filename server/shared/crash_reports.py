"""Opt-in, bounded storage for manually submitted game error reports."""
from collections import deque
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import datetime, timezone
import base64
import binascii
import io
import shutil
import struct
import tempfile
import zipfile
import zlib
import hashlib
import logging
import os
from pathlib import Path
import re
import secrets
import threading
import time

from server.shared.runtime_config import ENV_PATH, exact_origins, load_environment_values

ROOT = ENV_PATH.parent
LOG = logging.getLogger('petz')
# The first line of each kind of report, by its code's prefix (web/shared/browser-error-report.js): a crash report (RF-),
# a bug report the player wrote in Help > Report a Bug... (BUG-) or the report of an error the game recovered from (ERR-,
# the crash window's calm form). Accept the report headers emitted by earlier releases as well.
REPORT_TITLES = {
    'RF': ('Petz Reframed error report', 'Petz 5 Reframed error report', 'Petz5Reframed error report'),
    'BUG': ('Petz Reframed bug report', 'Petz 5 Reframed bug report'),
    'ERR': ('Petz Reframed recovered error report', 'Petz 5 Reframed recovered error report'),
}
# Oddballz's (port addition): the same kinds and codes, a first line that names the game and, after the code, the line
# ODDBALLZ_REPORT_LINE, required here. The report bot posts a report from its third line on, so that line tells its
# readers the game; the stored file is named and closed as any other report's, so the bot reads it as it reads Petz 5's.
ODDBALLZ_REPORT_TITLES = {'RF': ('Oddballz Reframed error report',), 'BUG': ('Oddballz Reframed bug report',),
                          'ERR': ('Oddballz Reframed recovered error report',)}
ODDBALLZ_REPORT_LINE = 'Game: Oddballz'
BABYZ_REPORT_TITLES = {'RF': ('Babyz Reframed error report',), 'BUG': ('Babyz Reframed bug report',),
                       'ERR': ('Babyz Reframed recovered error report',)}
BABYZ_REPORT_LINE = 'Game: Babyz'
KEYS = ('PETZ_CRASH_REPORTS_ENABLED', 'PETZ_CRASH_REPORTS_DIR',
        'PETZ_CRASH_REPORT_MAX_BYTES', 'PETZ_CRASH_REPORT_MAX_FILES',
        'PETZ_CRASH_REPORT_MAX_TOTAL_BYTES', 'PETZ_CRASH_REPORTS_PER_IP_10_MIN',
        'PETZ_CRASH_REPORTS_PER_MINUTE', 'PETZ_CRASH_SCREENSHOT_ENABLED',
        'PETZ_CRASH_SCREENSHOT_MAX_BYTES', 'PETZ_CRASH_SAVED_DATA_ENABLED',
        'PETZ_CRASH_SAVED_DATA_MAX_BYTES', 'PETZ_CRASH_REPORTS_ALLOWED_ORIGINS')


@dataclass(frozen=True)
class CrashReportConfig:
    enabled: bool = False
    directory: Path = ROOT / 'local' / 'crash-reports'
    max_bytes: int = 65536
    max_files: int = 256
    max_total_bytes: int = 16777216
    per_ip: int = 3
    per_minute: int = 20
    screenshot_enabled: bool = True
    saved_data_enabled: bool = True
    max_screenshot_bytes: int = 2097152
    max_saved_data_bytes: int = 8388608
    # Game pages of other origins that may read this server's report settings and send it reports (CORS), as
    # PETZ_REHOMING_ALLOWED_ORIGINS does for Rehome. Empty: browsers send reports from this server's own page only.
    allowed_origins: tuple = ()

    @property
    def max_request_bytes(self):
        # UTF-8 report limit is separate from JSON escaping/base64 transport.
        return (6 * self.max_bytes + 1024
                + (4 * ((self.max_screenshot_bytes + 2) // 3) if self.screenshot_enabled else 0)
                + (4 * ((self.max_saved_data_bytes + 2) // 3) if self.saved_data_enabled else 0))


def load_crash_report_config(path=ENV_PATH, environ=None):
    values = load_environment_values(KEYS, path, environ)
    enabled = values.get('PETZ_CRASH_REPORTS_ENABLED', 'false').lower()
    if enabled not in ('true', 'false'):
        raise ValueError('PETZ_CRASH_REPORTS_ENABLED must be true or false')
    def integer(key, default, low, high):
        value = values.get(key, str(default))
        if not re.fullmatch(r'[0-9]{1,10}', value) or not low <= int(value) <= high:
            raise ValueError(f'{key} must be an integer from {low} to {high}')
        return int(value)
    def boolean(key):
        value = values.get(key, 'true').lower()
        if value not in ('true', 'false'):
            raise ValueError(f'{key} must be true or false')
        return value == 'true'
    directory = Path(values.get('PETZ_CRASH_REPORTS_DIR', 'local/crash-reports'))
    if not directory.is_absolute():
        directory = ROOT / directory
    return CrashReportConfig(enabled == 'true', directory.resolve(),
        integer('PETZ_CRASH_REPORT_MAX_BYTES', 65536, 8192, 262144),
        integer('PETZ_CRASH_REPORT_MAX_FILES', 256, 1, 10000),
        integer('PETZ_CRASH_REPORT_MAX_TOTAL_BYTES', 16777216, 8192, 1073741824),
        integer('PETZ_CRASH_REPORTS_PER_IP_10_MIN', 3, 1, 20),
        integer('PETZ_CRASH_REPORTS_PER_MINUTE', 20, 1, 120),
        boolean('PETZ_CRASH_SCREENSHOT_ENABLED'), boolean('PETZ_CRASH_SAVED_DATA_ENABLED'),
        integer('PETZ_CRASH_SCREENSHOT_MAX_BYTES', 2097152, 1024, 8388608),
        integer('PETZ_CRASH_SAVED_DATA_MAX_BYTES', 8388608, 1024, 33554432),
        exact_origins(values.get('PETZ_CRASH_REPORTS_ALLOWED_ORIGINS', ''), 'PETZ_CRASH_REPORTS_ALLOWED_ORIGINS'))


class ReportRejected(Exception):
    # reason: what in the report folder refused the report, for the server log (never sent to the browser).
    def __init__(self, status, message, reason=None):
        self.status, self.reason = status, reason
        super().__init__(message)


def crash_report_storage_problem(config):
    """What a start finds wrong with the folder of enabled reporting, or None. Nothing is created or changed."""
    if not config.enabled:
        return None
    directory = config.directory
    try:
        if not directory.exists():
            return 'it does not exist (the first report will try to create it)'
        if not directory.is_dir():
            return 'it is not a directory'
        if not os.access(directory, os.R_OK | os.W_OK | os.X_OK):
            return 'this process may not write to it'
    except OSError as error:
        return error.strerror or type(error).__name__
    return None


def warn_crash_report_storage(config):
    """One warning at a start whose reports could not be stored as the folder is now. The start goes on."""
    problem = crash_report_storage_problem(config)
    if problem:
        LOG.warning('Crash report folder %s: %s', config.directory, problem)
    return problem


def validate_crash_report_json(data: bytes) -> None:
    """Bound containers before decoding the UTF-8 browser upload envelope.

    The report-only envelope has one object; attachments add one object and
    at most two fields (five fields total). JSON syntax, escaped/duplicate keys
    and decoded value validation remain the decoder/store's responsibility.
    This scan does not allocate strings or containers proportional to fields.
    """
    start = 3 if data.startswith(b'\xef\xbb\xbf') else 0
    while start < len(data) and data[start] in b' \t\r\n':
        start += 1
    if start == len(data) or data[start] != 123:  # UTF-8 object, not UTF-16/32.
        raise ValueError('Crash report requires a UTF-8 JSON object')
    quoted = escaped = False
    openings = depth = fields = 0
    for index in range(start, len(data)):
        char = data[index]
        if quoted:
            if escaped:
                escaped = False
            elif char == 92:
                escaped = True
            elif char == 34:
                quoted = False
            continue
        if char == 34:
            quoted = True
        elif char == 123:
            openings += 1
            depth += 1
            if openings > 2 or depth > 2:
                raise ValueError('Crash report JSON object budget exceeded')
        elif char == 125:
            depth -= 1
            if depth < 0:
                raise ValueError('Invalid crash report JSON object nesting')
        elif char in (91, 93):
            raise ValueError('Crash report JSON arrays are not supported')
        elif char == 58:
            fields += 1
            if fields > 5:
                raise ValueError('Crash report JSON field budget exceeded')
        elif char < 32 and char not in (9, 10, 13):
            raise ValueError('Crash report requires UTF-8 JSON')


def _png(data):
    if not data.startswith(b'\x89PNG\r\n\x1a\n'):
        raise ValueError('PNG signature')
    offset, chunks, image = 8, 0, False
    while offset + 12 <= len(data):
        length, kind = struct.unpack_from('>I4s', data, offset)
        end = offset + 12 + length
        if end > len(data) or chunks >= 4096:
            raise ValueError('PNG chunk bounds')
        body = data[offset + 8:end - 4]
        if zlib.crc32(kind + body) & 0xffffffff != struct.unpack_from('>I', data, end - 4)[0]:
            raise ValueError('PNG checksum')
        if chunks == 0:
            if kind != b'IHDR' or length != 13:
                raise ValueError('PNG header')
            width, height, depth, color, compression, filtering, interlace = struct.unpack('>IIBBBBB', body)
            depths = {0: (1, 2, 4, 8, 16), 2: (8, 16), 3: (1, 2, 4, 8), 4: (8, 16), 6: (8, 16)}
            if (not 0 < width <= 8192 or not 0 < height <= 8192 or width * height > 16777216
                    or depth not in depths.get(color, ()) or compression or filtering or interlace not in (0, 1)):
                raise ValueError('PNG dimensions or format')
        elif kind == b'IHDR':
            raise ValueError('Duplicate PNG header')
        if kind == b'IDAT':
            image = True
        if kind == b'IEND':
            if length or not image or end != len(data):
                raise ValueError('PNG end')
            return
        chunks += 1
        offset = end
    raise ValueError('Incomplete PNG')


def _zip(data):
    # Inspect only bounded directory/header metadata. Never decompress or extract.
    end = data.rfind(b'PK\x05\x06', max(0, len(data) - 65557))
    if end < 0 or end + 22 > len(data) or not data.startswith((b'PK\x03\x04', b'PK\x05\x06')):
        raise ValueError('ZIP signature')
    disk, directory_disk, count_disk, count, size, offset, comment = struct.unpack_from('<4H2IH', data, end + 4)
    if (disk or directory_disk or count != count_disk or count > 2048
            or size > 2097152 or offset + size != end or end + 22 + comment != len(data)):
        raise ValueError('ZIP directory bounds')
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        rows = archive.infolist()
        if len(rows) != count or sum(row.file_size for row in rows) > 67108864:
            raise ValueError('ZIP expanded budget')
        names = set()
        for row in rows:
            parts = row.filename.replace('\\', '/').split('/')
            if (row.filename in names or not row.filename or row.filename.startswith(('/', '\\'))
                    or '..' in parts or ':' in row.filename or '\x00' in row.orig_filename
                    or row.flag_bits & 1 or row.extract_version > 20 or row.compress_type not in (0, 8)
                    or row.file_size > 67108864 or row.header_offset < 0 or row.header_offset + 30 > offset):
                raise ValueError('ZIP entry')
            names.add(row.filename)
            if data[row.header_offset:row.header_offset + 4] != b'PK\x03\x04':
                raise ValueError('ZIP local header')
            name_length, extra_length = struct.unpack_from('<HH', data, row.header_offset + 26)
            if row.header_offset + 30 + name_length + extra_length + row.compress_size > offset:
                raise ValueError('ZIP entry bounds')


def _attachments(payload, config):
    if not isinstance(payload, dict) or set(payload) - {'screenshot', 'savedData'}:
        raise ReportRejected(400, 'Invalid crash report attachments')
    result = {}
    for key, enabled, limit, suffix, validate in (
            ('screenshot', config.screenshot_enabled, config.max_screenshot_bytes, '.png', _png),
            ('savedData', config.saved_data_enabled, config.max_saved_data_bytes, '.zip', _zip)):
        if key not in payload:
            continue
        if not enabled:
            raise ReportRejected(400, 'This crash report attachment is disabled')
        value = payload[key]
        if not isinstance(value, str):
            raise ReportRejected(400, 'Invalid crash report attachment encoding')
        if len(value) > 4 * ((limit + 2) // 3):
            raise ReportRejected(413, 'Crash report attachment is too large')
        try:
            decoded = base64.b64decode(value, validate=True)
            if len(decoded) > limit:
                raise ReportRejected(413, 'Crash report attachment is too large')
            validate(decoded)
        except (ValueError, binascii.Error, struct.error, zipfile.BadZipFile, NotImplementedError) as error:
            raise ReportRejected(400, 'Invalid crash report attachment') from error
        result[suffix] = decoded
    return result


def report_build_id(web_root):
    """Hash served code once at server startup; no git metadata or paths exposed."""
    digest = hashlib.sha256()
    for path in sorted(Path(web_root).rglob('*')):
        if path.is_file() and path.suffix in ('.js', '.wasm'):
            digest.update(path.relative_to(web_root).as_posix().encode())
            with path.open('rb') as stream:
                for block in iter(lambda: stream.read(1048576), b''):
                    digest.update(block)
    for path in (Path(__file__), Path(__file__).with_name('server.py')):
        digest.update(path.read_bytes())
    return digest.hexdigest()[:20]


class CrashReportStore:
    # Two body readers/writers; at most 2048 recent direct peer identities.
    MAX_CLIENTS = 2048

    def __init__(self, config, *, served_roots=(), clock=time.monotonic, build_id='unknown'):
        self.config, self.clock, self.build_id = config, clock, build_id
        self.directory = config.directory.resolve()
        if config.enabled and any(self.directory.is_relative_to(Path(root).resolve()) for root in served_roots):
            raise ValueError('Crash reports must be stored outside served asset and web directories')
        self._lock = threading.Lock()
        self._in_flight = threading.BoundedSemaphore(2)
        self._clients = {}
        self._global = deque()
        self._duplicates = {}

    @contextmanager
    def admission(self, address):
        if not self.config.enabled:
            raise ReportRejected(404, 'Crash reporting is disabled')
        if not self._in_flight.acquire(blocking=False):
            raise ReportRejected(503, 'Crash reporting is busy; try later')
        try:
            now = self.clock()
            with self._lock:
                while self._global and self._global[0] <= now - 60:
                    self._global.popleft()
                if len(self._global) >= self.config.per_minute:
                    raise ReportRejected(429, 'Crash report rate limit reached; try later')
                for key in list(self._clients):
                    rows = self._clients[key]
                    while rows and rows[0] <= now - 600:
                        rows.popleft()
                    if not rows:
                        del self._clients[key]
                rows = self._clients.get(address)
                if rows is None:
                    if len(self._clients) >= self.MAX_CLIENTS:
                        raise ReportRejected(503, 'Crash reporting is busy; try later')
                    rows = self._clients[address] = deque()
                if len(rows) >= self.config.per_ip:
                    raise ReportRejected(429, 'Crash report rate limit reached; try later')
                # Invalid submissions consume their allowance too.
                rows.append(now)
                self._global.append(now)
            yield
        finally:
            self._in_flight.release()

    @contextmanager
    def _directory_lock(self):
        # Cross-process quota checks protect a shared report directory too.
        self.directory.mkdir(parents=True, exist_ok=True, mode=0o700)
        with (self.directory / '.reports.lock').open('a+b') as lock:
            if lock.tell() == 0:
                lock.write(b'\0')
                lock.flush()
            lock.seek(0)
            if os.name == 'nt':
                import msvcrt
                try:
                    msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
                except OSError as error:
                    raise ReportRejected(503, 'Crash reporting is busy; try later') from error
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
                    raise ReportRejected(503, 'Crash reporting is busy; try later') from error
                try:
                    yield
                finally:
                    fcntl.flock(lock.fileno(), fcntl.LOCK_UN)

    def _capacity(self, length, files=1):
        count = total = 0
        with os.scandir(self.directory) as entries:
            for entry in entries:
                if entry.name == '.reports.lock':
                    continue
                if entry.is_file(follow_symlinks=False):
                    count += 1
                    total += entry.stat(follow_symlinks=False).st_size
                elif entry.is_dir(follow_symlinks=False) and re.fullmatch(
                        r'(?:\.pending-)?\d{8}T\d{6}\.\d{6}Z-(?:RF|BUG|ERR)-[0-9A-F]{8}-[0-9a-f]{24}(?:-[a-z0-9_]+)?', entry.name):
                    # Include interrupted staging leftovers, never follow links.
                    with os.scandir(entry.path) as children:
                        for child in children:
                            if not child.is_file(follow_symlinks=False):
                                raise ReportRejected(503, 'Crash report storage is unavailable',
                                                     f'unexpected entry {ascii(entry.name[:100])}/{ascii(child.name[:100])}')
                            count += 1
                            total += child.stat(follow_symlinks=False).st_size
                else:
                    raise ReportRejected(503, 'Crash report storage is unavailable', f'unexpected entry {ascii(entry.name[:100])}')
        if count + files > self.config.max_files or total + length > self.config.max_total_bytes:
            raise ReportRejected(507, 'Crash report storage is full')

    @contextmanager
    def _storage(self):
        # A report the folder refused leaves one warning: the folder and why, never the report or who sent it.
        try:
            with self._directory_lock():
                yield
        except ReportRejected as error:
            if error.reason:
                LOG.warning('Crash report not stored in %s: %s', self.directory, error.reason)
            raise
        except OSError as error:
            try:
                blocked = self.directory.exists() and not self.directory.is_dir()
            except OSError:
                blocked = False
            LOG.warning('Crash report not stored in %s: %s', self.directory,
                        'not a directory' if blocked else error.strerror or type(error).__name__)
            raise

    @staticmethod
    def _write(destination, contents):
        fd = os.open(destination, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        stream = None
        try:
            stream = os.fdopen(fd, 'wb')
            with stream:
                stream.write(contents)
        except BaseException:
            if stream is None:
                os.close(fd)
            destination.unlink(missing_ok=True)
            raise

    def save(self, payload):
        if not self.config.enabled:
            raise ReportRejected(404, 'Crash reporting is disabled')
        if (not isinstance(payload, dict) or not {'code', 'report'} <= set(payload)
                or set(payload) - {'code', 'report', 'attachments'}
                or not isinstance(payload['code'], str) or not re.fullmatch(r'(?:RF|BUG|ERR)-[0-9A-F]{8}', payload['code'])
                or not isinstance(payload['report'], str)):
            raise ReportRejected(400, 'Expected a generated game error report')
        report = payload['report'].replace('\r\n', '\n')
        prefix = payload['code'].split('-')[0]
        heads = ([f"{title}\nCode: {payload['code']}\n" for title in REPORT_TITLES[prefix]]
                 + [f"{title}\nCode: {payload['code']}\n{ODDBALLZ_REPORT_LINE}\n" for title in ODDBALLZ_REPORT_TITLES[prefix]]
                 + [f"{title}\nCode: {payload['code']}\n{BABYZ_REPORT_LINE}\n" for title in BABYZ_REPORT_TITLES[prefix]])
        if (not any(report.startswith(head) for head in heads)
                or any(ord(c) < 32 and c not in '\n\t' or ord(c) == 127 for c in report)):
            raise ReportRejected(400, 'Invalid game error report text')
        try:
            encoded = report.encode('utf-8')
        except UnicodeError as error:
            raise ReportRejected(400, 'Invalid game error report text') from error
        if len(encoded) > self.config.max_bytes:
            raise ReportRejected(413, 'Crash report is too large')
        attachments = _attachments(payload.get('attachments', {}), self.config)
        identity = hashlib.sha256(encoded)
        for suffix, data in sorted(attachments.items()):
            identity.update(suffix.encode() + struct.pack('<Q', len(data)) + data)
        digest = identity.digest()
        now = self.clock()
        with self._lock:
            self._duplicates = {key: value for key, value in self._duplicates.items() if value[0] > now - 600}
            if digest in self._duplicates:
                return self._duplicates[digest][1]
            stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S.%fZ')
            receipt = f"{stamp}-{payload['code']}-{secrets.token_hex(12)}"
            contents = encoded + f'\n\nServer receipt: {receipt}\nServer build: {self.build_id}\n'.encode()
            with self._storage():
                self._capacity(len(contents) + sum(map(len, attachments.values())), 1 + len(attachments))
                if not attachments:
                    self._write(self.directory / (receipt + '.log'), contents)
                else:
                    destination = self.directory / receipt
                    if destination.exists() or destination.is_symlink():
                        raise FileExistsError(destination)
                    staging = Path(tempfile.mkdtemp(prefix='.pending-' + receipt + '-', dir=self.directory))
                    try:
                        for suffix, data in {'.log': contents, **attachments}.items():
                            self._write(staging / (receipt + suffix), data)
                        # Publish the complete bundle in one same-filesystem rename.
                        staging.rename(destination)
                    except BaseException:
                        try:
                            shutil.rmtree(staging)
                        except OSError:
                            pass  # Leftover staging bytes still count against quota.
                        raise
            if len(self._duplicates) < 1200:
                self._duplicates[digest] = (now, receipt)
            return receipt
