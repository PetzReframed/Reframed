"""The downloadable Oddballz eggs as a folder of ".esp" files: each one a Microsoft cabinet (server/oddballz/cabinet.py) that
holds one egg, <NAME>.ODD and <NAME>.ODX, the same egg format as the disk's, and espinfo.inf, a line that names the
package.

The folder is only read (never written, nothing in it is run), its files are untrusted bytes, and only regular files
directly inside it are looked at. Every one of them must be a cabinet named *.esp.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import re

from server.oddballz.cabinet import MAX_CABINET, Cabinet, CabinetError

ENVIRONMENT = "ODDBALLZ_ESP_DIR"
SUFFIX = ".esp"
INFO = "espinfo.inf"
MAX_PACKAGES = 256
MAX_UNPACKED = 512 << 20  # unpacked bytes of all the folder's cabinets, held at once


class DownloadsError(ValueError):
    """The folder is not a readable set of downloadable eggs."""


@dataclass(frozen=True)
class Package:
    """One .esp file: its name in the folder, the cabinet, and its files unpacked ({path: bytes}, cabinet order)."""
    name: str
    cabinet: Cabinet
    files: dict


class Downloads:
    def __init__(self, folder: Path):
        folder = Path(folder)
        if not folder.is_dir():
            raise DownloadsError(f"{folder} is not a folder; name the downloadable eggs with --esp-dir or {ENVIRONMENT}")
        paths = sorted((path for path in folder.iterdir() if path.is_file()), key=lambda path: path.name.upper())
        if not paths or len(paths) > MAX_PACKAGES:
            raise DownloadsError(f"{folder} holds {len(paths)} files; a folder of downloadable eggs holds a few .esp files")
        self.files, self.packages, unpacked = {}, [], 0
        for path in paths:
            if path.suffix.lower() != SUFFIX:
                raise DownloadsError(f"{path.name} is not a downloadable egg ({SUFFIX})")
            if path.stat().st_size > MAX_CABINET:
                raise DownloadsError(f"{path.name} is larger than this reader accepts")
            self.files[path.name] = data = path.read_bytes()
            try:
                cabinet = Cabinet(data)
                unpacked += cabinet.unpacked
                if unpacked > MAX_UNPACKED:
                    raise CabinetError("the folder's cabinets unpack to more than this reader accepts")
                self.packages.append(Package(path.name, cabinet, cabinet.files()))
            except CabinetError as error:
                raise DownloadsError(f"{path.name}: {error}") from error


def info(data: bytes) -> dict:
    """espinfo.inf: one CR LF line of three quoted fields separated by commas: the package's format and version
    ("ESPFILE|@|1.01"), a title and a credit. {"format", "version", "title", "credit"}."""
    found = re.fullmatch(rb'"([A-Z]+)\|@\|([0-9.]+)","([^"\r\n]*)","([^"\r\n]*)"\r\n', data)
    if found is None:
        raise DownloadsError(f"{INFO} is not one line of three quoted fields")
    return {"format": found[1].decode("ascii"), "version": found[2].decode("ascii"),
            "title": found[3].decode("cp1252"), "credit": found[4].decode("cp1252")}
