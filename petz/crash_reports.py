"""Opt-in, bounded storage for manually submitted game error reports."""
from collections import deque
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import datetime, timezone
import hashlib
import os
from pathlib import Path
import re
import secrets
import threading
import time

from petz.runtime_config import ENV_PATH, load_environment_values

ROOT = ENV_PATH.parent
KEYS = ('PETZ_CRASH_REPORTS_ENABLED', 'PETZ_CRASH_REPORTS_DIR',
        'PETZ_CRASH_REPORT_MAX_BYTES', 'PETZ_CRASH_REPORT_MAX_FILES',
        'PETZ_CRASH_REPORT_MAX_TOTAL_BYTES', 'PETZ_CRASH_REPORTS_PER_IP_10_MIN',
        'PETZ_CRASH_REPORTS_PER_MINUTE')


@dataclass(frozen=True)
class CrashReportConfig:
    enabled: bool = False
    directory: Path = ROOT / 'local' / 'crash-reports'
    max_bytes: int = 65536
    max_files: int = 256
    max_total_bytes: int = 16777216
    per_ip: int = 3
    per_minute: int = 20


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
    directory = Path(values.get('PETZ_CRASH_REPORTS_DIR', 'local/crash-reports'))
    if not directory.is_absolute():
        directory = ROOT / directory
    return CrashReportConfig(enabled == 'true', directory.resolve(),
        integer('PETZ_CRASH_REPORT_MAX_BYTES', 65536, 8192, 262144),
        integer('PETZ_CRASH_REPORT_MAX_FILES', 256, 1, 10000),
        integer('PETZ_CRASH_REPORT_MAX_TOTAL_BYTES', 16777216, 8192, 1073741824),
        integer('PETZ_CRASH_REPORTS_PER_IP_10_MIN', 3, 1, 20),
        integer('PETZ_CRASH_REPORTS_PER_MINUTE', 20, 1, 120))


class ReportRejected(Exception):
    def __init__(self, status, message):
        self.status = status
        super().__init__(message)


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

    def _capacity(self, length):
        count = total = 0
        with os.scandir(self.directory) as entries:
            for entry in entries:
                if entry.name == '.reports.lock':
                    continue
                if not entry.is_file(follow_symlinks=False):
                    raise ReportRejected(503, 'Crash report storage is unavailable')
                count += 1
                total += entry.stat(follow_symlinks=False).st_size
                if count >= self.config.max_files or total + length > self.config.max_total_bytes:
                    raise ReportRejected(507, 'Crash report storage is full')
        if length > self.config.max_total_bytes:
            raise ReportRejected(507, 'Crash report storage is full')

    def save(self, payload):
        if not self.config.enabled:
            raise ReportRejected(404, 'Crash reporting is disabled')
        if (not isinstance(payload, dict) or set(payload) != {'code', 'report'}
                or not isinstance(payload['code'], str) or not re.fullmatch(r'RF-[0-9A-F]{8}', payload['code'])
                or not isinstance(payload['report'], str)):
            raise ReportRejected(400, 'Expected a generated game error report')
        report = payload['report'].replace('\r\n', '\n')
        if (not report.startswith(f"Petz5Reframed error report\nCode: {payload['code']}\n")
                or any(ord(c) < 32 and c not in '\n\t' or ord(c) == 127 for c in report)):
            raise ReportRejected(400, 'Invalid game error report text')
        try:
            encoded = report.encode('utf-8')
        except UnicodeError as error:
            raise ReportRejected(400, 'Invalid game error report text') from error
        if len(encoded) > self.config.max_bytes:
            raise ReportRejected(413, 'Crash report is too large')
        digest = hashlib.sha256(encoded).digest()
        now = self.clock()
        with self._lock:
            self._duplicates = {key: value for key, value in self._duplicates.items() if value[0] > now - 600}
            if digest in self._duplicates:
                return self._duplicates[digest][1]
            stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S.%fZ')
            receipt = f"{stamp}-{payload['code']}-{secrets.token_hex(12)}"
            contents = encoded + f'\n\nServer receipt: {receipt}\nServer build: {self.build_id}\n'.encode()
            with self._directory_lock():
                self._capacity(len(contents))
                destination = self.directory / (receipt + '.log')
                # No user filename, overwrite, traversal or public download route.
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
            if len(self._duplicates) < 1200:
                self._duplicates[digest] = (now, receipt)
            return receipt
