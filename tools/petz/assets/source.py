"""The installation's tree (Resource/ modules and plain files, the packets, manifest.json: the files the runtime's
readers take, by their paths under source/) read from resources/petz/ in memory, with no copy on disk.

A file is made when it is first read: a module put together from its pe parts and its kinds' files, a plain file as
the tree holds it, a picture as the bitmap its .jxl rebuilds (Node, tools/petz/picture_jxl.mjs), a PCM sound as the .wav its
.flac rebuilds (Node, tools/petz/sound_flac.mjs), a packet by its recipe;
each is checked against its record as the build checks it. What was read stays in memory for the process.

store() gives a server.petz.assets.AssetStore over these files: its paths are SourcePath values, which answer the part of
pathlib.Path the store's readers use (/, name, glob, read_bytes, ...) and never name a file on disk.
"""

from __future__ import annotations

from fnmatch import fnmatchcase
import json
from pathlib import Path, PurePath, PurePosixPath
from types import SimpleNamespace

from tools.petz.assets import packets, pictures, sounds_flac
from tools.petz.assets.build import BuildError, digest, module_bytes, program_parts, read_file
from tools.petz.assets.kinds import kinds as registered_kinds
from tools.petz.assets.tree import GAME_ROOT

MANIFEST = "manifest.json"


class Source:
    def __init__(self, game: Path = GAME_ROOT):
        self.game = Path(game).resolve()
        self.index = json.loads((self.game / "index.json").read_text(encoding="utf-8"))
        self.modules = {row["target"].removeprefix("source/"): row for row in self.index["modules"] if row.get("target")}
        self.files = {row["target"].removeprefix("source/"): row for row in self.index["files"]
                      if row["target"].startswith("source/")}
        self.packets = packets.load()
        self._names = frozenset([*self.modules, *self.files, *self.packets, MANIFEST])
        self._folders = frozenset(parent.as_posix() for name in self._names for parent in PurePosixPath(name).parents
                                  if parent.name)
        self._registered = None
        self._program = None
        self._made: dict = {}

    def names(self) -> list:
        """Every file, by its path under source/."""
        return sorted(self._names)

    def has(self, name: str) -> bool:
        return name in self._names

    def folder(self, name: str) -> bool:
        return name in self._folders

    def _doc(self, tree: str) -> dict:
        return json.loads((self.game / tree / "module.json").read_text(encoding="utf-8"))

    def _kinds(self) -> list:
        if self._registered is None:
            self._registered = registered_kinds()
        return self._registered

    def _row(self, name: str) -> dict | None:
        """The file's row of manifest.json (None: the build lists no row for it)."""
        if name in self.modules:
            doc = self._doc(self.modules[name]["tree"])
            return {"size": doc["size"], "sha256": doc["sha256"], **doc["manifest"]} if "manifest" in doc else None
        if name in self.files:
            row = self.files[name]
            return {"size": row["size"], "sha256": row["sha256"], **row["manifest"]} if "manifest" in row else None
        data = self.read(name)
        return {"size": len(data), "sha256": digest(data), **self.index["packets"][name]}

    def _packet(self, name: str) -> bytes:
        if self._program is None:
            self._program = program_parts(self.game, self._doc("program"), self._kinds())
        resources, found = self._program
        plain = {row["tree"]: row for row in self.index["files"]}
        return packets.assemble(self.packets[name], lambda key: resources[key], lambda table: found[table],
                                lambda path: (self.game / plain[path].get("storedAt", path)).read_bytes())

    def read(self, name: str) -> bytes:
        if name in self._made:
            return self._made[name]
        if name in self.modules:
            row, doc = self.modules[name], self._doc(self.modules[name]["tree"])
            if doc["install"] != row["install"] or doc["sha256"] != row["sha256"]:
                raise BuildError(f"{row['tree']}: module.json and index.json disagree")
            data = module_bytes(self.game, row["tree"], doc, self._kinds())
        elif name in self.files:
            row = self.files[name]
            data = sounds_flac.plain(self.game, row)  # a picture as its bitmap, a sound as its .wav
            if len(data) != row["size"] or digest(data) != row["sha256"]:
                raise BuildError(f"{row['tree']} differs from its index record")
        elif name in self.packets:
            data = self._packet(name)
        elif name == MANIFEST:
            rows = {other: self._row(other) for other in self.names() if other != MANIFEST}
            manifest = {**self.index["sourceManifest"], "files": {key: row for key, row in rows.items() if row is not None}}
            data = json.dumps(manifest, indent=2, sort_keys=True).encode("utf-8")
        else:
            raise FileNotFoundError(f"source/{name} is not a file the asset tree makes")
        self._made[name] = data
        return data

    def warm(self, names) -> None:
        """Unpack the pictures and sounds of the named files at once, in a few Node processes, so that reading them
        finds their bitmaps and .wav files: for a reader of many files much faster than one decode run per file (about
        0.25 s of Node start each)."""
        table, items, sounds, program = pictures.palettes(self.game), [], [], self._program is not None
        heard = lambda tree, doc: [(read_file(self.game, tree, path, doc.get("shared", {})), sounds_flac.expand(record))
                                   for path, record in dict((row["file"], row["sound"]) for row in doc["entries"]
                                                            if "sound" in row).items()]
        held = lambda tree, doc: [(read_file(self.game, tree, path, doc.get("shared", {})), pictures.expand(record, table))
                                  for path, record in dict((row["file"], row["picture"]) for row in doc["entries"]
                                                           if "picture" in row).items()]
        for name in dict.fromkeys(names):
            if name in self._made:
                continue
            if name in self.modules:
                items += held(self.modules[name]["tree"], self._doc(self.modules[name]["tree"]))
                sounds += heard(self.modules[name]["tree"], self._doc(self.modules[name]["tree"]))
            elif name in self.files:
                row = self.files[name]
                if "sound" in row:
                    sounds.append(((self.game / row.get("storedAt", row["tree"])).read_bytes(), sounds_flac.expand(row["sound"])))
                if "picture" in row:
                    items.append(((self.game / row.get("storedAt", row["tree"])).read_bytes(), pictures.expand(row["picture"], table)))
                if pictures.restored_rows(row["tree"]):
                    items += [((self.game / item["file"]).read_bytes(), pictures.expand(item["picture"], table))
                              for item in row.get("pictures", ())]
            elif name in self.packets and not program:  # a packet's pictures are Petz 5.exe's (program/)
                items += held("program", self._doc("program"))
                program = True
        if items:
            pictures.unpack(items, strict=False)
        if sounds:
            sounds_flac.unpack(sounds, strict=False)


class SourcePath:
    """A file or folder of a Source, by its path under source/ ("" is source/ itself)."""

    def __init__(self, source: Source, name: str = ""):
        self.source, self._name = source, name

    def __truediv__(self, other) -> "SourcePath":
        parts = [part for part in (*PurePosixPath(self._name).parts, *PurePosixPath(str(other).replace("\\", "/")).parts)]
        if any(part in ("..", "/") for part in parts):
            raise ValueError(f"{other!r} leaves the source tree")
        return SourcePath(self.source, "/".join(parts))

    def joinpath(self, *others) -> "SourcePath":
        path = self
        for other in others:
            path = path / other
        return path

    name = property(lambda self: PurePosixPath(self._name).name)
    stem = property(lambda self: PurePosixPath(self._name).stem)
    suffix = property(lambda self: PurePosixPath(self._name).suffix)
    parent = property(lambda self: SourcePath(self.source, PurePosixPath(self._name).parent.as_posix().lstrip(".")))

    def as_posix(self) -> str:
        return self._name

    def __str__(self) -> str:
        return f"source/{self._name}"

    def __repr__(self) -> str:
        return f"SourcePath({self._name!r})"

    def __eq__(self, other) -> bool:
        return isinstance(other, SourcePath) and (self.source, self._name) == (other.source, other._name)

    def __hash__(self) -> int:
        return hash((id(self.source), self._name))

    def __lt__(self, other) -> bool:  # as paths of this system sort (Windows: whatever the case), so lists keep their order
        return PurePath(self._name) < PurePath(other._name)

    def resolve(self) -> "SourcePath":
        return self

    def is_symlink(self) -> bool:
        return False

    def is_file(self) -> bool:
        return self.source.has(self._name)

    def is_dir(self) -> bool:
        return self._name == "" or self.source.folder(self._name)

    def exists(self) -> bool:
        return self.is_file() or self.is_dir()

    def is_relative_to(self, other) -> bool:
        return (isinstance(other, SourcePath) and other.source is self.source
                and PurePosixPath(self._name).is_relative_to(PurePosixPath(other._name)))

    def relative_to(self, other) -> PurePosixPath:
        if not self.is_relative_to(other):
            raise ValueError(f"{self} is not under {other}")
        return PurePosixPath(self._name).relative_to(PurePosixPath(other._name))

    def rglob(self, pattern: str) -> list:
        """Everything under this folder whose path ends with the pattern's parts, as pathlib's rglob ("*.toy",
        "Downloaded_Textures/*.bmp"), folders included, in the paths' order."""
        prefix, parts = (self._name + "/" if self._name else ""), pattern.split("/")
        found = [name for name in (*self.source._names, *self.source._folders)
                 if name.startswith(prefix) and name != self._name
                 and len(PurePosixPath(name[len(prefix):]).parts) >= len(parts)
                 and all(map(fnmatchcase, PurePosixPath(name).parts[-len(parts):], parts))]
        return sorted(SourcePath(self.source, name) for name in found)

    def iterdir(self) -> list:
        return [path for path in self.rglob("*") if path.parent == self]

    def glob(self, pattern: str) -> list:
        return [path for path in self.iterdir() if fnmatchcase(path.name, pattern)]

    def read_bytes(self) -> bytes:
        return self.source.read(self._name)

    def read_text(self, encoding: str = "utf-8") -> str:
        return self.read_bytes().decode(encoding)

    def stat(self) -> SimpleNamespace:
        return SimpleNamespace(st_size=len(self.read_bytes()))


def store(game: Path = GAME_ROOT):
    """A server.petz.assets.AssetStore whose files are the tree's, made in memory when read."""
    from server.petz.assets import AssetStore
    root = SourcePath(Source(game))
    AssetStore.pe.cache_clear()
    return AssetStore(root, command_file=root / "scp-commands.bin")


class _Nothing:
    """The game's files in a checkout without the tree: none."""
    _names = _folders = frozenset()

    def has(self, name: str) -> bool:
        return False

    folder = has

    def read(self, name: str) -> bytes:
        raise FileNotFoundError(f"source/{name}: the asset tree (resources/petz/) is not in this checkout")

    def warm(self, names) -> None:
        """Nothing to unpack."""


_SHARED: list = []


def game_file(name: str = "") -> SourcePath:
    """A file or folder of the game by its path under source/ ("Resource/Toyz/Ball.toy"; "" the whole tree), as the
    asset tree (resources/petz/) makes it, from one Source the process shares: for checks and tools that name the game's files
    by path. read_bytes() gives a file's bytes (pefile takes them as data=). Without the tree it names nothing:
    is_file() and exists() are False, so a check can skip."""
    if not _SHARED:
        _SHARED.append(Source(GAME_ROOT) if (GAME_ROOT / "index.json").is_file() else _Nothing())
    return SourcePath(_SHARED[0]) / name if name else SourcePath(_SHARED[0])
