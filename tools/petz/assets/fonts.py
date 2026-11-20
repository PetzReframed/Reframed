"""The port's converted font packets as one readable file per font, joined back byte for byte.

assets/native-application-fonts.json, native-fonts.json and native-splash-fonts.json are not game resources:
server.petz.native_font_resources makes them on Windows by rendering bytes 0-255 of every font the game requests with GDI,
and writes json.dumps(packet, separators=(",", ":")). The smaller packets hold exact copies of fonts of the
application packet, with the same shared tables. split stores each font once, as "<face> <request>.json" named after
the face and size the game asks for ("MS Sans Serif size 1 bold", "SmallFonts splash -9", "System (stock 13)"), plus
"shared tables.json" (the packets' other keys; "fonts": null marks where the list goes) and "packets.json" (each
packet's fonts, in order). join rebuilds every packet exactly. take replaces the tree's fonts with newly converted
packets (python -m tools.petz.assets fonts --packets DIR).
"""

from __future__ import annotations

import json
from pathlib import Path

STYLES = {0: "", 1: " bold", 2: " italic", 3: " bold italic"}


def _label(font: dict) -> str:
    if "dialogFontSource" in font:
        return f"{font['dialogFont']['face']} (dialog {font['dialogFontSource']['dialog']})"
    if "stock" in font:
        return f"{font['requestedFace']} (stock {font['stock']})"
    request = f"splash {font['requestedHeight']}" if font.get("splash") else f"size {font['size']}"
    return f"{font['requestedFace']} {request}{STYLES.get(font['style'], ' style ' + str(font['style']))}"


def _compact(value) -> str:
    return json.dumps(value, separators=(",", ":"))


def _dump_font(font: dict) -> bytes:
    """One key per line and one glyph per line."""
    rows = []
    for key, value in font.items():
        if key == "glyphs":
            rows.append('  "glyphs": [\n' + ",\n".join("    " + _compact(glyph) for glyph in value) + "\n  ]")
        else:
            rows.append(f"  {json.dumps(key)}: {_compact(value)}")
    return ("{\n" + ",\n".join(rows) + "\n}\n").encode("utf-8")


def split(packets: dict) -> dict:
    """{packet file name: bytes} -> {path relative to fonts/: bytes}."""
    parsed = {name: json.loads(data) for name, data in packets.items()}
    shared = None
    files, labels, order = {}, {}, {}
    for name, packet in parsed.items():
        if _compact(packet).encode("utf-8") != packets[name]:
            raise ValueError(f"{name} is not the compact JSON the font converter writes")
        tables = {key: (None if key == "fonts" else value) for key, value in packet.items()}
        if shared is None:
            shared = tables
        elif list(tables.items()) != list(shared.items()):
            raise ValueError(f"{name} does not share the other packets' tables")
        order[name] = []
        for font in packet["fonts"]:
            path = _label(font) + ".json"
            text = _dump_font(font)
            if labels.setdefault(path, text) != text:
                raise ValueError(f"two different fonts would both be {path!r}")
            files[path] = text
            order[name].append(path)
    files["shared tables.json"] = (json.dumps(shared) + "\n").encode("utf-8")
    files["packets.json"] = (json.dumps(order, indent=1) + "\n").encode("utf-8")
    return files


def join(files: dict) -> dict:
    """{path relative to fonts/: bytes} -> {packet file name: bytes}, the exact inverse of split."""
    shared = json.loads(files["shared tables.json"])
    packets = {}
    for name, paths in json.loads(files["packets.json"]).items():
        packet = dict(shared)
        packet["fonts"] = [json.loads(files[path]) for path in paths]
        packets[name] = _compact(packet).encode("utf-8")
    return packets


def take(source: Path, game: Path) -> list:
    """Newly converted packets (the three files server.petz.native_font_resources wrote into `source`) become the tree's
    fonts: fonts/ is written again from them (a font file no packet names any more is removed) and index.json,
    index.md and README.md record the new packets. Returns the tree files that changed."""
    from tools.petz.assets.extract import digest, put
    from tools.petz.assets.index import write_index
    from tools.petz.assets.kinds import kinds
    from tools.petz.assets.tree import FONTS
    packets = {name: (Path(source) / name).read_bytes() for name in FONTS}
    files = split(packets)
    if join(files) != packets:
        raise ValueError("the font packets do not come back from their split files")
    game = Path(game)
    index = json.loads((game / "index.json").read_text(encoding="utf-8"))
    payloads = {f"fonts/{path}": data for path, data in files.items()}
    removed = [f"fonts/{path}" for path in index["fonts"]["files"] if path not in files]
    index["fonts"] = {"files": sorted(files), "packets": [{"target": name, "size": len(data), "sha256": digest(data)}
                                                         for name, data in packets.items()]}
    payloads.update(write_index(index, kinds()))
    changed = [name for name, data in payloads.items()
               if not (game / name).is_file() or (game / name).read_bytes() != data]
    for name in changed:
        put(game / name, payloads[name], set())
    for name in removed:
        (game / name).unlink()
    return sorted(changed + removed)
