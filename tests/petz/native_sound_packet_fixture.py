"""Read one canonical sound packet from an installation or its named asset rows."""

import base64
import json
import os
from hashlib import sha256
from pathlib import Path
import sys
from types import SimpleNamespace

from server.petz.assets import PeFile
from server.petz.native_sound_inventory import INVENTORY
from server.petz.native_sound_resources import native_sound_resource_packet
from tools.petz.assets.build import read_file
from tools.petz.assets.kinds.sounds import from_file
from tools.petz.assets.pe import _section_from_headers
from tools.petz.assets.tree import GAME_ROOT


def named_module(expected, indexed):
    install = "Resource/" + expected["container"]
    record = indexed[install]
    folder = record["tree"]
    doc = json.loads((GAME_ROOT / folder / "module.json").read_text(encoding="utf-8"))
    for source in (record, doc):
        if (source["install"], source["size"], source["sha256"]) != (install, expected["size"], expected["sha256"]):
            raise ValueError(f"Unexpected sound module identity: {install}")
    shared = doc.get("shared", {})
    pe = doc["pe"]
    headers = read_file(GAME_ROOT, folder, pe["headers"], shared)
    if sha256(headers).hexdigest() != pe["sha256"][pe["headers"]]:
        raise ValueError(f"Wrong PE headers: {install}")
    section, = (_section_from_headers(headers, i) for i, s in enumerate(pe["sections"]) if s.get("resources"))
    rows = {(r["type"], str(r["name"]), str(r["language"])): r for r in doc["entries"] if r["kind"] == "sounds"}
    resources = []
    for row in expected["resources"]:
        entry = rows[row["type"], row["name"], row["language"]]
        start = entry["rva"] - section.rva
        if (not 0 <= start <= section.size - entry["size"] or section.offset + start != row["offset"]
                or (entry["size"], entry["sha256"]) != (row["size"], row["sha256"])):
            raise ValueError(f"Wrong resource range or identity: {install} {row['name']}")
        name = entry["file"]
        source = read_file(GAME_ROOT, folder, name, shared)
        data = from_file({Path(name).suffix: source}, entry.get("note", {}))
        if len(data) != row["size"] or sha256(data).hexdigest() != row["sha256"]:
            raise ValueError(f"Wrong original sound bytes: {install} {row['name']}")
        resources.append({**row, "encoded": base64.b64encode(data).decode("ascii")})
    return {**expected, "resources": resources}


def packet(kind):
    installed = os.environ.get("PETZ_GAME_DIR")
    if installed and Path(installed).exists():
        source = SimpleNamespace(resource_root=Path(installed) / "Resource", pe=PeFile)
        return native_sound_resource_packet(source, kind)
    index = json.loads((GAME_ROOT / "index.json").read_text(encoding="utf-8"))
    indexed = {r["install"]: r for r in index["modules"]}
    return {"version": 1, "scope": "sound-playback-" + kind,
            "modules": [named_module(module, indexed) for module in INVENTORY[kind]]}


if __name__ == "__main__":
    print(json.dumps(packet(sys.argv[1]), separators=(",", ":")))
