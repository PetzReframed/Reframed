"""Reassemble the stock modules and build a playable house without the installation."""

from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from tools.babyz.assets.source import read_stock, stock
from tools.babyz.assets.tree import BUILD, FORMAT, TREE, descriptors
from tools.babyz.baby_book import BOOK_BITMAPS
from tools.babyz.house_browser import write_house_page
from tools.babyz.program import BITMAPS, SCRIPT_COMMANDS
from tools.petz.assets import pictures, sounds_flac, tables
from tools.petz.assets.build import module_bytes, program_parts, write
from tools.petz.assets.extract import read_module
from tools.petz.assets.kinds import kinds


def check_row(row: dict, expected: dict) -> None:
    if any(row.get(key) != value for key, value in expected.items()):
        raise ValueError(f"Wrong Babyz source record for {expected['install']}")


def program_files(tree: Path, doc: dict, registered: list, original: bytes | None) -> dict:
    """Read all the program resources, then keep only the tables and bitmaps used by the house."""
    if doc["pe"] is not None:
        raise ValueError("Unexpected Babyz program sections")
    resources, decoded = program_parts(tree, doc, registered)
    commands = decoded["script commands"]
    if original is not None:
        module = read_module("program", doc["install"], original)
        if resources != {entry.key: entry.data for entry in module.entries} or (
                commands != descriptors(original)[tables.SCRIPT_COMMANDS][1]):
            raise ValueError("Babyz program resources differ from the installation")
    files = {SCRIPT_COMMANDS: commands}
    for number in BOOK_BITMAPS:
        bitmap, = [data for (kind, name, _), data in resources.items() if (kind, name) == (2, number)]
        files[f"{BITMAPS}/{number}.dib"] = bitmap
    return files


def reconstruct(tree: Path, output: Path | None = None, game_dir: Path | None = None) -> int:
    """Check every source, optionally writing the verified files or comparing an installation."""
    index = json.loads((tree / "index.json").read_text(encoding="utf-8"))
    if index["format"] != FORMAT:
        raise ValueError(f"Expected a Babyz asset tree in {tree}")
    rows = stock()
    sources = index["modules"] + index["files"]
    expected = {row["tree"]: row for row in rows}
    if len(sources) != len(rows) or {s["tree"] for s in sources} != expected.keys():
        raise ValueError("Babyz asset list differs from the stock file list")
    for row in sources:
        check_row(row, expected[row["tree"]])
    registered = kinds()
    try:
        pictures.warm(tree, index)
        sounds_flac.warm(tree, index)
        for row in index["modules"]:
            folder, name = row["tree"], row["install"]
            doc = json.loads((tree / folder / "module.json").read_text(encoding="utf-8"))
            check_row(doc, {key: row[key] for key in ("install", "size", "sha256")})
            original = read_stock(game_dir, row) if game_dir else None
            if folder == "program":
                files = program_files(tree, doc, registered, original)
                if output:
                    for path, data in files.items():
                        write(output / path, data)
            else:
                data = module_bytes(tree, folder, doc, registered)
                if original is not None and original != data:
                    raise ValueError(f"{name} differs from the installation")
                if output:
                    write(output / name, data)
        for row in index["files"]:
            data = (tree / row["tree"]).read_bytes()
            if len(data) != row["size"] or sha256(data).hexdigest() != row["sha256"]:
                raise ValueError(f"{row['tree']} differs from its recorded bytes")
            if game_dir and data != read_stock(game_dir, row):
                raise ValueError(f"{row['tree']} differs from the installation")
            if output:
                write(output / row["install"], data)
    finally:
        pictures.forget()
        sounds_flac.forget()
    return len(sources)


def build(tree: Path = TREE, out: Path = BUILD, *, bundle: bool = True) -> int:
    """Build in a clean directory so a stray installed toy or saved room cannot enter the house."""
    out.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=out.parent) as temp:
        stage = Path(temp) / "built"
        count = reconstruct(tree, stage / "source")
        if bundle:
            write_house_page(stage / "source", stage / "house", hosted=True, voice=True)
        marker = "babyz-build.json"
        files = sorted(p.relative_to(stage).as_posix() for p in stage.rglob("*") if p.is_file())
        record = {"format": FORMAT, "sources": count, "files": files}
        (stage / marker).write_bytes((json.dumps(record, indent=1) + "\n").encode())
        previous = Path(temp) / "previous"
        if out.exists():
            old = json.loads((out / marker).read_bytes()) if (out / marker).is_file() else {}
            known = set(old.get("files", [])) | {marker}
            if old.get("format") != FORMAT or any(
                    p.is_symlink() or p.is_file() and p.relative_to(out).as_posix() not in known
                    for p in out.rglob("*")):
                raise ValueError(f"Choose a new Babyz build directory: {out}")
            out.rename(previous)
        try:
            stage.rename(out)
        except OSError:
            if previous.exists():
                previous.rename(out)
            raise
    return count
