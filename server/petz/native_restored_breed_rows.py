"""Petz 4 resources restored to Petz 5's Pig and Bunny (owner-approved deviation).

Petz 5's Pig.dog and Bunny.cat carry Petz 4's pig and bunny content unchanged,
but three resources the Petz 5 code still reads were left out:
- RT_STRING block 69 (string 1100, the life stages "Newborn Infant Piglet
  Adult" and "Newborn Infant Baby-Bunny Adult") that the special-breed cache
  4d6950 loads for PetzText::GetText 4d7170;
- RT_BITMAP 1050 (0x41a) that the same cache loads with LoadAnIcon 4d6bf0 for
  PetzIcons::GetIcon 4d70a0;
- Bunny's BMP COTTONGREY, texture 2 of its [Texture List].
The importer copies only these rows, by exact SHA-256, from a read-only Petz 4
installation. Petz 4's COTTONWHITE is not copied: Petz 5 Rez.dll has its own,
with a different colour table. The breed modules themselves stay byte-identical;
the rows travel beside them as "restored" packet rows. Each animal's rows are a
file of their own, restored-breed-rows/<species>.json (in the asset tree
breeds/<species>/restored-rows.json).
"""
from __future__ import annotations

import base64
from hashlib import sha256
import json
from pathlib import Path

from server.petz.assets import AssetError, PeFile

# Petz 5 container -> the file of its rows among the game's files.
RESTORED_BREED_ROW_FILES = {
    "Dogz/Pig.dog": "restored-breed-rows/pigz.json",
    "Catz/Bunny.cat": "restored-breed-rows/bunnyz.json",
}
# Petz 5 container -> (Petz 4 container, Petz 4 module SHA-256, Petz 5 module SHA-256, rows).
# Each row: (type, name, language, size, SHA-256 of the resource bytes).
RESTORED_BREED_SOURCES = {
    "Dogz/Pig.dog": ("Dogz/Pig.dog", "be2d9981eb53bd46b1d655c55ca7d25859bba4ef3f54742646c62f70a3dc5cf8",
                     "be9ef0311d2a7bea351b88704f6e7d54b755f94a323e281e4751ae8589ccd6e8", (
        ("6", "69", "1033", 86, "ae90f7c527560afbc944bb9d2b0029144209cbc9e46a2b2825c195c5a201a048"),
        ("2", "1050", "1033", 1424, "c909f0fe6376c3a3b5bcd204a588b94143eb22245d3bff47f82d9c315d5993c5"))),
    "Catz/Bunny.cat": ("Catz/Bunny.cat", "759b40c7afeae7d930bc14458df85cd0fa6d64c2fbacadd0d570773527ba1d25",
                       "8b41c1f2082bd1412e63945f289c2eca797df7cdf7fcb602faab90c3efdb243a", (
        ("6", "69", "1033", 94, "82c74a1548daeab485ab2a2376f739966821787ac9d1eafd5c12e74ed8501607"),
        ("2", "1050", "1033", 1424, "c909f0fe6376c3a3b5bcd204a588b94143eb22245d3bff47f82d9c315d5993c5"),
        ("BMP", "COTTONGREY", "1033", 2100, "d0c23018f327a669dfe6c98b57eb741d0b3f3a825e7c71a53f5f43b8a1fec41b"))),
}


def extract_restored_breed_rows(petz4_dir: Path) -> dict[str, bytes]:
    """Read the pinned rows from a Petz 4 installation (read-only): {file: its bytes}, one file per animal."""
    files = {}
    for container, (source, module_sha, _petz5, pins) in RESTORED_BREED_SOURCES.items():
        path = Path(petz4_dir) / "Resource" / Path(*source.split("/"))
        pe, rows = PeFile(path), []
        if sha256(pe.data).hexdigest() != module_sha:
            raise AssetError(f"Unexpected Petz 4 module: {source}")
        for kind, name, language, size, digest in pins:
            found = [r for r in pe.resources if r.kind == kind and r.name.upper() == name]
            if len(found) != 1:
                raise AssetError(f"Petz 4 {source} has no single {kind}/{name}")
            data = pe.data[found[0].offset:found[0].offset + found[0].size]
            if found[0].language != language or len(data) != size or sha256(data).hexdigest() != digest:
                raise AssetError(f"Petz 4 {source} {kind}/{name} differs from its pin")
            rows.append({"container": container, "type": kind, "name": name, "language": language,
                         "size": size, "sha256": digest, "source": f"Petz 4 {source}",
                         "encoded": base64.b64encode(data).decode("ascii")})
        files[RESTORED_BREED_ROW_FILES[container]] = json.dumps({"version": 1, "rows": rows}, indent=1, sort_keys=True).encode("utf-8")
    return files


def decode_restored_breed_rows(key: str, data: bytes) -> list[dict]:
    """The rows of one animal's file (key: its name among the game's files), each checked against its pin."""
    try:
        saved = json.loads(data.decode("utf-8"))
    except (ValueError, UnicodeError) as exc:
        raise AssetError("Invalid restored breed rows file") from exc
    if not isinstance(saved, dict) or saved.get("version") != 1 or not isinstance(saved.get("rows"), list):
        raise AssetError("Unsupported restored breed rows file")
    expected = {(c, k, n, l, s, d) for c, (_, _, _, pins) in RESTORED_BREED_SOURCES.items()
                if RESTORED_BREED_ROW_FILES[c] == key for k, n, l, s, d in pins}
    seen = set()
    for row in saved["rows"]:
        if not isinstance(row, dict) or not isinstance(row.get("encoded"), str):
            raise AssetError("Invalid restored breed row")
        identity = (row.get("container"), row.get("type"), row.get("name"), row.get("language"), row.get("size"), row.get("sha256"))
        if identity not in expected or identity in seen:
            raise AssetError("Unpinned restored breed row")
        data = base64.b64decode(row["encoded"], validate=True)
        if len(data) != row["size"] or sha256(data).hexdigest() != row["sha256"]:
            raise AssetError("Restored breed row checksum mismatch")
        seen.add(identity)
    if seen != expected:
        raise AssetError("Incomplete restored breed rows file")
    return saved["rows"]


def restored_breed_rows(assets, container: str, module_sha256: str) -> list[dict]:
    """The restored rows for one installed breed module; empty without its file."""
    pin = RESTORED_BREED_SOURCES.get(container)
    if pin is None or pin[2] != module_sha256 or getattr(assets, "root", None) is None:
        return []
    path = (Path(assets.root) if isinstance(assets.root, str) else assets.root) / RESTORED_BREED_ROW_FILES[container]
    if not path.is_file():
        return []
    return [{key: row[key] for key in ("type", "name", "language", "size", "sha256", "encoded", "source")}
            for row in decode_restored_breed_rows(RESTORED_BREED_ROW_FILES[container], path.read_bytes())]
