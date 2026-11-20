"""The Oddballz installer disk as a folder of files: its archives found by their signature, split volumes joined,
and every file it would install read into memory.

The folder is the owner's copy of the disk. It is only read (never written, nothing in it is run), its files are
untrusted bytes, and only regular files directly inside it are looked at.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from server.oddballz.installshield import Archive, ArchiveError, MAX_VOLUME, is_archive

ENVIRONMENT = "ODDBALLZ_DISK_DIR"
MAX_DISK_FILES = 256


class DiskError(ValueError):
    """The folder is not a readable Oddballz disk."""


@dataclass(frozen=True)
class Packed:
    """One archive of the disk: its name (the first volume's file name), its volumes' file names, the reader."""
    name: str
    volumes: tuple
    archive: Archive


@dataclass(frozen=True)
class Installed:
    """One file the disk holds: loose in its folder (archive None) or inside an archive."""
    archive: str | None
    path: str
    data: bytes


class Disk:
    def __init__(self, folder: Path):
        folder = Path(folder)
        if not folder.is_dir():
            raise DiskError(f"{folder} is not a folder; name the Oddballz disk with --disk-dir or {ENVIRONMENT}")
        paths = sorted((path for path in folder.iterdir() if path.is_file()), key=lambda path: path.name.upper())
        if not paths or len(paths) > MAX_DISK_FILES:
            raise DiskError(f"{folder} holds {len(paths)} files; an Oddballz disk has a few")
        self.files = {}
        for path in paths:
            if path.stat().st_size > MAX_VOLUME:
                raise DiskError(f"{path.name} is larger than this reader accepts")
            self.files[path.name] = path.read_bytes()
        groups: dict = {}
        for name, data in self.files.items():
            if is_archive(data):
                # A split archive's volumes share a name and differ in their extension (.1, .2, ...); byte 0x1F of the
                # header is the volume's number, 0 in an archive that is not split.
                groups.setdefault(name.rsplit(".", 1)[0].upper() if data[0x1F] else name.upper(), []).append(name)
        self.archives = []
        for names in groups.values():
            names.sort(key=lambda name: self.files[name][0x1F])
            try:
                self.archives.append(Packed(names[0], tuple(names), Archive([self.files[name] for name in names])))
            except ArchiveError as error:
                raise DiskError(f"{names[0]}: {error}") from error
        self.archives.sort(key=lambda packed: packed.name.upper())

    def loose(self) -> list:
        """The names of the disk's files that are not archive volumes."""
        volumes = {name for packed in self.archives for name in packed.volumes}
        return [name for name in self.files if name not in volumes]

    def installed(self):
        """Every file the disk holds, unpacked: the loose ones, then each archive's members in its own order."""
        for name in self.loose():
            yield Installed(None, name, self.files[name])
        for packed in self.archives:
            for member in packed.archive.members:
                try:
                    yield Installed(packed.name, member.path, packed.archive.read(member))
                except ArchiveError as error:
                    raise DiskError(f"{packed.name}: {error}") from error
