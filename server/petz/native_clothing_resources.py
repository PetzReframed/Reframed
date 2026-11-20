"""Allowlisted imported clothing PE data for native browser module/resource hosts.

No DLL is loaded or executed. Packets include every selected-module CLZ/BMP and
every common-Rez BMP, so conditional/category texture rows cannot escape an
inferred single-variation dependency list. Original bytes remain unchanged;
XMemory's native rt path performs text conversion later.
"""

from __future__ import annotations

import base64
from hashlib import sha256
import json
from pathlib import Path
import re

from server.petz.assets import AssetError, AssetStore, PeFile, unpack
from server.petz.native_texture_resources import _encoded_resource
from server.petz.textures import indexed_bitmap

MAX_RESOURCE_BYTES = 4 * 1024 * 1024
MAX_TOTAL_BYTES = 16 * 1024 * 1024
MAX_MODULE_BYTES = 512 * 1024 * 1024
MAX_RESOURCES = 768
MAX_CLOTHING_MODULES = 4096
MAX_EXPORTS = 4096
MAX_EXPORT_NAME = 255


def _contained(assets: AssetStore, path: Path) -> Path:
    root = assets.resource_root.resolve()
    if path.is_symlink() or not path.resolve().is_relative_to(root):
        raise AssetError("Native clothing container escaped imported Resource root")
    return path


def _clothing_paths(assets: AssetStore) -> dict[str, Path]:
    directory = _contained(assets, assets.resource_root / "Clothes")
    result = {}
    for path in sorted(directory.glob("*.clo")):
        _contained(assets, path)
        if not path.is_file():
            raise AssetError("Native clothing inventory requires regular files")
        if (not re.fullmatch(r"[\x20-\x7e]{1,123}\.clo", path.name, re.IGNORECASE)
                or any(c in path.name for c in "\\/:")):
            raise AssetError("Native clothing filename must fit its ANSI module path")
        identity = "clothing-" + sha256(path.name.lower().encode("ascii")).hexdigest()[:16]
        if identity in result:
            raise AssetError("Duplicate native clothing module identity")
        result[identity] = path
        if len(result) > MAX_CLOTHING_MODULES:
            raise AssetError("Native clothing inventory exceeds module budget")
    return result


def _module(assets: AssetStore, path: Path) -> tuple[PeFile, dict]:
    _contained(assets, path)
    pe = assets.pe(path)
    if not 0 < len(pe.data) <= MAX_MODULE_BYTES:
        raise AssetError("Native clothing container exceeds byte limit")
    return pe, {"container": path.relative_to(assets.resource_root).as_posix(),
                "size": len(pe.data), "sha256": sha256(pe.data).hexdigest()}


def _exports(pe: PeFile) -> list[dict]:
    """Validate named PE32 exports as metadata, never executable callbacks.

    GetProcAddress uses exact names. Export aliases may share an ordinal/RVA,
    while duplicate or unsorted names, unmapped targets and forwarders fail
    explicitly. Forwarder resolution is not an invented module dependency.
    """
    header = unpack(pe.data, "<I", 60)[0]
    optional = header + 24
    rva, size = unpack(pe.data, "<II", optional + 96)
    if rva == size == 0:
        return []
    if not rva or size < 40:
        raise AssetError("Malformed native clothing PE export directory")
    directory = pe.rva_offset(rva, size)
    base, functions, names, function_rva, name_rva, ordinal_rva = unpack(pe.data, "<6I", directory + 16)
    if functions > MAX_EXPORTS or names > MAX_EXPORTS:
        raise AssetError("Native clothing export inventory exceeds budget")
    if names and not functions:
        raise AssetError("Native clothing named exports lack function slots")
    function_offset = pe.rva_offset(function_rva, functions * 4) if functions else 0
    name_offset = pe.rva_offset(name_rva, names * 4) if names else 0
    ordinal_offset = pe.rva_offset(ordinal_rva, names * 2) if names else 0

    def name_at(address):
        value = bytearray()
        for index in range(MAX_EXPORT_NAME + 1):
            byte = pe.data[pe.rva_offset(address + index, 1)]
            if byte == 0:
                if not value:
                    raise AssetError("Native clothing export name is empty")
                return value.decode("ascii")
            if not 33 <= byte <= 126:
                raise AssetError("Native clothing export name requires printable ASCII")
            value.append(byte)
        raise AssetError("Native clothing export name exceeds byte limit")

    result, previous = [], None
    for index in range(names):
        name = name_at(unpack(pe.data, "<I", name_offset + index * 4)[0])
        if previous is not None and name <= previous:
            raise AssetError("Duplicate or unsorted native clothing export name")
        previous = name
        ordinal_index = unpack(pe.data, "<H", ordinal_offset + index * 2)[0]
        if ordinal_index >= functions or base + ordinal_index > 0xffffffff:
            raise AssetError("Native clothing export ordinal outside function table")
        target = unpack(pe.data, "<I", function_offset + ordinal_index * 4)[0]
        if not target:
            raise AssetError("Native clothing named export has no target")
        if rva <= target < rva + size:
            raise AssetError("Native clothing forwarded exports require explicit dependency resolution")
        result.append({"name": name, "ordinal": base + ordinal_index, "rva": target,
                       "offset": pe.rva_offset(target, 1)})
    return result


def native_clothing_catalog(assets: AssetStore) -> dict:
    """Stable IDs from the imported Clothes directory, never caller paths."""
    clothes = []
    for identity, path in _clothing_paths(assets).items():
        _, metadata = _module(assets, path)
        clothes.append({"id": identity, "name": path.stem, **metadata})
    return {"version": 1, "scope": "clothing-catalog", "clothes": clothes}


def native_clothing_resource_packet(assets: AssetStore, clothing_id: str) -> dict:
    """Selected clothing plus shared common Rez in original lookup order.

    The server receives an AssetStore validated by load_project_assets (or the
    explicit original-game inspection mode). No untrusted path is resolved.
    Duplicate type/name identities, including language alternatives, fail rather
    than choosing an unproved locale. Missing texture names remain native misses.
    """
    if not isinstance(clothing_id, str) or not re.fullmatch(r"clothing-[0-9a-f]{16}", clothing_id):
        raise AssetError("Unknown clothing")
    paths = _clothing_paths(assets)
    if clothing_id not in paths:
        raise AssetError("Unknown clothing")
    modules, total, count = [], 0, 0
    for index, path in enumerate((paths[clothing_id], assets.resource_root / "Petz 5 Rez.dll")):
        pe, metadata = _module(assets, path)
        metadata["exports"] = _exports(pe)
        metadata["exportsSha256"] = sha256(json.dumps(metadata["exports"], separators=(",", ":"),
                                                     ensure_ascii=True).encode("utf-8")).hexdigest()
        resources, identities = [], set()
        for resource in pe.resources:
            if resource.kind != "BMP" and not (index == 0 and resource.kind == "CLZ"):
                continue
            if type(resource.size) is not int or not 0 < resource.size <= MAX_RESOURCE_BYTES:
                raise AssetError("Native clothing resource exceeds byte limit")
            encoded = _encoded_resource(pe, resource)
            identity = (resource.kind, resource.name.upper())
            if identity in identities:
                raise AssetError("Duplicate native clothing resource identity (language selection unsupported)")
            identities.add(identity)
            total += resource.size
            count += 1
            if total > MAX_TOTAL_BYTES or count > MAX_RESOURCES:
                raise AssetError("Native clothing packet exceeds resource budget")
            if resource.kind == "BMP":
                indexed_bitmap(pe.data[resource.offset:resource.offset + resource.size])
            resources.append(encoded)
        if index == 0 and not any(resource["type"] == "CLZ" for resource in resources):
            raise AssetError("Clothing module has no original CLZ resources")
        modules.append({**metadata, "resources": resources})
    loose_textures = []
    directory = _contained(assets, assets.resource_root / "Downloaded_Textures")
    names = set()
    for path in sorted(directory.glob("*")):
        _contained(assets, path)
        if path.suffix.lower() != ".bmp":
            continue
        if (not path.is_file() or not re.fullmatch(r"[\x20-\x7e]{1,119}\.bmp", path.name, re.IGNORECASE)
                or any(c in path.name for c in "\\/:")):
            raise AssetError("Invalid loose clothing texture filename")
        if path.name.upper() in names:
            raise AssetError("Duplicate loose clothing texture filename")
        names.add(path.name.upper())
        if not 0 < path.stat().st_size <= MAX_RESOURCE_BYTES:
            raise AssetError("Loose clothing texture exceeds byte limit")
        payload = path.read_bytes()
        total += len(payload)
        count += 1
        if not 0 < len(payload) <= MAX_RESOURCE_BYTES or total > MAX_TOTAL_BYTES or count > MAX_RESOURCES:
            raise AssetError("Native clothing packet exceeds resource budget")
        indexed_bitmap(payload)
        loose_textures.append({"name": path.name, "container": "Downloaded_Textures/" + path.name,
                               "size": len(payload), "sha256": sha256(payload).hexdigest(),
                               "encoded": base64.b64encode(payload).decode("ascii")})
    return {"version": 1, "scope": "clothing-resources", "clothingId": clothing_id,
            "modules": modules, "looseTextures": loose_textures}
