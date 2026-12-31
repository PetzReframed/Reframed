"""Convert the stock house into the named formats shared with Petz."""

from pathlib import Path
import json

from server.petz.scp import command_table
from tools.babyz.assets.source import REFRAMED, read_stock, stock
from tools.petz.assets import pictures, sounds_flac, tables
from tools.petz.assets.extract import Placer, put, read_module
from tools.petz.assets.kinds import _graphics, kinds

ROOT = Path(__file__).resolve().parents[3]
TREE = REFRAMED
BUILD = ROOT / "build/resources/babyz"
FORMAT = "babyz-game-index-v1"


def descriptors(data: bytes) -> dict:
    specs = command_table(data)
    start = specs[0].file_offset - 14
    raw = data[start:specs[-1].file_offset + 34]
    return {tables.SCRIPT_COMMANDS: (tables.script_commands_json(raw, "Babyz.exe"), raw, {"offset": start})}


def extract(game_dir: Path, out: Path = TREE) -> dict:
    pictures.encoder()
    sounds_flac.encoder()
    files = stock()
    modules = {}
    for row in files:
        if row.get("origin") == "reframed":
            continue
        data = read_stock(game_dir, row)
        if data[:2] == b"MZ":
            modules[row["tree"]] = read_module(row["tree"], row["install"], data)

    entries = [entry for module in modules.values() for entry in module.entries]
    registered = kinds()
    for kind in registered:
        if hasattr(kind, "prepare"):
            kind.prepare(entries)
    nursery = next(e for e in modules["rooms/Nursery"].entries if (e.type, e.name) == ("BMP", "NURSERY"))
    _graphics.set_game_palette(nursery.data)
    placer = Placer(out, registered)
    for row in files:
        tree, key = row["tree"], row["install"]
        if tree in modules:
            module = modules[tree]
            program = descriptors(module.data) if tree == "program" else None
            placer.module(tree, key, module.data, "installation", None, module, {}, program_data=program)
        else:
            placer.plain(tree, key, read_stock(game_dir, row), row.get("origin", "installation"), None)
    index = {"format": FORMAT, **placer.rows,
             "pictures": {"format": pictures.FORMAT, "palettes": dict(sorted(placer.palettes.items()))},
             "sounds": {"format": sounds_flac.FORMAT}}
    put(out / "index.json", (json.dumps(index, indent=1, ensure_ascii=False) + "\n").encode(), placer.written)
    return index
