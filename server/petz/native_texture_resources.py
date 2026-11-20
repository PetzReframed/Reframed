"""Bounded original BMP/LNZ resources for the browser's synchronous XLoad host."""

from __future__ import annotations

import base64
from hashlib import sha256
import re

from server.petz.assets import AssetError, AssetStore
from server.petz.textures import MissingTextureError, indexed_bitmap, texture_list
from server.petz.native_petz4_breed_resources import petz4_restored_rows
from server.petz.native_bunny_sounds import bunny_sound_rows

MAX_RESOURCE_BYTES = 4 * 1024 * 1024
MAX_TOTAL_BYTES = 16 * 1024 * 1024
MAX_MODULE_BYTES = 512 * 1024 * 1024
MAX_RESOURCES = 768
BUNNY_LOOK_TEXTURES = frozenset({"TERRYPINK", "BUNNYBROWN2", "BUNNYTAN", "BUNNYGREY"})


def _encoded_resource(pe, resource, *, max_resource_bytes: int | None = None) -> dict:
    if max_resource_bytes is None:
        max_resource_bytes = MAX_RESOURCE_BYTES
    if (not isinstance(resource.name, str) or not re.fullmatch(r"[\x20-\x7e]{1,123}", resource.name)
            or any(c in resource.name for c in "\\/")):
        raise AssetError("Native texture resource name must fit its ANSI path buffer")
    if (type(resource.offset) is not int or type(resource.size) is not int
            or resource.offset < 0 or not 0 < resource.size <= max_resource_bytes
            or resource.offset + resource.size > len(pe.data)):
        raise AssetError("Native texture resource is outside container or byte bounds")
    if (not isinstance(resource.language, str) or not re.fullmatch(r"[0-9]{1,5}", resource.language)
            or int(resource.language) > 65535):
        raise AssetError("Native texture resource requires a numeric language")
    data = pe.data[resource.offset:resource.offset + resource.size]
    return {"type": resource.kind, "name": resource.name, "language": resource.language,
            "offset": resource.offset, "size": resource.size, "sha256": sha256(data).hexdigest(),
            "encoded": base64.b64encode(data).decode("ascii")}


def native_texture_resource_packet(assets: AssetStore, breed_id: str, *, allow_missing: bool = False) -> dict:
    """Read only allowlisted breed/species/common imported containers, never PNGs.

    Modules retain native search order and independent resource identities.
    Locale selection is deliberately unsupported: duplicate case-insensitive
    type/name identities in a module fail instead of choosing a language.
    """
    if not isinstance(breed_id, str) or breed_id not in assets.breeds:
        raise AssetError("Unknown breed")
    species, breed_path = assets.breeds[breed_id]
    if species not in ("cat", "dog"):
        raise AssetError("Unsupported native texture species")
    _, sections = assets.breed_definition(breed_id)
    definitions = texture_list(sections.get("texture list", []))
    names = {name for name, _ in definitions}
    if any(not re.fullmatch(r"[\x20-\x7e]{1,123}", name) or any(c in name for c in "\\/")
           for name in names):
        raise AssetError("Native texture name must fit its ANSI path buffer")
    paths = (breed_path, assets.resource_root / f"{'Catz' if species == 'cat' else 'Dogz'} 5 Rez.dll",
             assets.resource_root / "Petz 5 Rez.dll")
    modules, found, total, count = [], set(), 0, 0
    root = assets.resource_root.resolve()
    for path in paths:
        resolved = path.resolve()
        if not resolved.is_relative_to(root):
            raise AssetError("Native texture container escaped imported Resource root")
        container = resolved.relative_to(root).as_posix()
        pe = assets.pe(path)
        if not 0 < len(pe.data) <= MAX_MODULE_BYTES:
            raise AssetError("Native texture container exceeds byte limit")
        resources, identities = [], set()
        for resource in pe.resources:
            if resource.kind != "BMP" or resource.name.upper() not in names:
                continue
            encoded = _encoded_resource(pe, resource)
            identity = resource.name.upper()
            if identity in identities:
                raise AssetError("Duplicate native texture resource identity (language selection unsupported)")
            identities.add(identity)
            total += resource.size
            count += 1
            if total > MAX_TOTAL_BYTES or count > MAX_RESOURCES:
                raise AssetError("Native texture packet exceeds resource budget")
            data = pe.data[resource.offset:resource.offset + resource.size]
            indexed_bitmap(data)
            resources.append(encoded)
            found.add(identity)
        modules.append({"container": container, "size": len(pe.data),
                        "sha256": sha256(pe.data).hexdigest(), "resources": resources})
    # Owner-approved restoration: Petz 4's Bunny COTTONGREY travels beside the
    # unchanged module (native_petz4_breed_resources.py); absent without the bundle.
    restored = [row for row in petz4_restored_rows(assets, modules[0]["container"], modules[0]["sha256"])
                if row["type"] == "BMP" and row["name"].upper() in names and row["name"].upper() not in found]
    for row in restored:
        indexed_bitmap(base64.b64decode(row["encoded"]))
        found.add(row["name"].upper())
    missing = names - found
    if missing and not allow_missing:
        raise MissingTextureError(f"Native textures have no matching imported BMP resource: {', '.join(sorted(missing))}")
    return {"version": 1, "scope": "breed-texture-list", "breedId": breed_id, "species": species,
            "textures": [{"index": index, "name": name, "type": "BMP", "mode": mode}
                         for index, (name, mode) in enumerate(definitions)],
            "modules": modules, **({"restored": restored} if restored else {})}


def native_bunny_look_resources(assets: AssetStore) -> dict:
    """The Petz 5 Rez.dll textures of Bunny's three extra looks (web/petz/native-bunny-looks.js).

    BN.lnz names none of them, so the Bunny packet leaves them out. They travel
    in their own small packet, used only with the pigs and bunnies switch on.
    """
    pe = assets.pe(assets.resource_root / "Petz 5 Rez.dll")
    rows = [_encoded_resource(pe, r) for r in pe.resources if r.kind == "BMP" and r.name.upper() in BUNNY_LOOK_TEXTURES]
    if {row["name"].upper() for row in rows} != BUNNY_LOOK_TEXTURES:
        raise AssetError("Petz 5 Rez.dll lacks a Bunny look texture")
    return {"version": 1, "container": "Petz 5 Rez.dll", "resources": rows}


def _lnz_resource_name(path: str) -> str:
    # 442300 takes the last backslash component and the last dot extension.
    # These are virtual resource names, never filesystem paths.
    if (not re.fullmatch(r"[\x20-\x7e]{1,259}", path) or "/" in path or ":" in path
            or any(part in (".", "..") for part in path.split("\\"))):
        raise AssetError("Unsupported native LnZ resource reference")
    name = path.rsplit("\\", 1)[-1]
    if (not name.lower().endswith(".lnz") or not 1 <= len(name[:-4]) <= 123):
        raise AssetError("Unsupported native LnZ resource reference")
    return name[:-4].upper()


def _lnz_inventory(data: bytes) -> tuple[bool, list[tuple[str, str]]]:
    """Prove only static include/juvenile dependencies; never regenerate text."""
    if not data or any(byte not in (9, 10, 13) and not 32 <= byte < 127 for byte in data):
        raise AssetError("Native LnZ requires bounded ASCII text without NUL")
    section, references, adult, directives = "", [], False, False
    for line in data.replace(b"\r", b"").decode("ascii").split("\n"):
        line = line.lstrip(" \t\v\f")
        if line.startswith((";", "//")):
            continue
        if line.startswith("["):
            if "]" not in line:
                raise AssetError("Native LnZ has an unterminated header")
            section = line[:line.index("]") + 1]
            adult |= section == "[Ballz Info]"
            if section in ("[Default Linez File]", "[Little one]") and directives:
                raise AssetError("Native LnZ dependency after random directives is unprovable")
        elif not line:
            section = ""
        elif line.startswith("#"):
            directives = True
            if section in ("[Default Linez File]", "[Little one]"):
                raise AssetError("Native LnZ conditional dependency is unprovable")
        elif section in ("[Default Linez File]", "[Little one]"):
            if any(kind == section for kind, _ in references):
                raise AssetError("Native LnZ requires a single static dependency per header")
            if section == "[Little one]":
                comment = re.search(r";|//", line)
                if comment:
                    line = line[:comment.start()].rstrip(" \t")
            references.append((section, _lnz_resource_name(line)))
    return adult, references


def native_lnz_resource_packet(assets: AssetStore, breed_id: str, *, startup: bool = False) -> dict:
    """Original breed LNZs and their static closure, alongside unchanged BMPs.

    Only the selected breed, species Rez and common Rez are eligible. Unsupported
    dependencies fail instead of searching disk or borrowing another breed.
    """
    packet = native_texture_resource_packet(assets, breed_id, allow_missing=startup)
    modules = packet["modules"]
    inventories = []
    for module in modules:
        path = assets.resource_root.joinpath(*module["container"].split("/"))
        pe = assets.pe(path)
        inventory = {}
        for resource in pe.resources:
            if resource.kind == "LNZ":
                name = resource.name.upper()
                if name in inventory:
                    raise AssetError("Duplicate native LnZ resource identity (language selection unsupported)")
                inventory[name] = resource
        inventories.append((pe, inventory))
    pending = [(0, name) for name in inventories[0][1]]
    if not pending:
        raise AssetError("Breed has no original LnZ resources")
    selected, dependencies, adults = {}, {}, []
    total = sum(resource["size"] for module in modules for resource in module["resources"])
    count = sum(len(module["resources"]) for module in modules)
    while pending:
        index, name = pending.pop(0)
        identity = (index, name)
        if identity in selected:
            continue
        pe, inventory = inventories[index]
        resource = inventory[name]
        encoded = _encoded_resource(pe, resource)
        total += resource.size
        count += 1
        if (total > MAX_TOTAL_BYTES or count > MAX_RESOURCES
                or len(modules[index]["resources"]) >= 256):
            raise AssetError("Native LnZ packet exceeds resource budget")
        adult, references = _lnz_inventory(pe.data[resource.offset:resource.offset + resource.size])
        if index == 0 and adult:
            adults.append(resource.name)
        selected[identity] = encoded
        dependencies[identity] = []
        modules[index]["resources"].append(encoded)
        for kind, target in references:
            owner = next((i for i, (_, resources) in enumerate(inventories) if target in resources), None)
            if owner is None:
                raise AssetError(f"Native LnZ dependency has no allowlisted imported resource: {target}")
            pending.append((owner, target))
            if kind == "[Default Linez File]":
                dependencies[identity].append((owner, target))
    for identity in dependencies:
        chain = set()
        while dependencies[identity]:
            if identity in chain:
                raise AssetError("Native LnZ default linez dependency cycle")
            chain.add(identity)
            identity = dependencies[identity][0]
    if not adults or (not startup and len(adults) != 1):
        raise AssetError("Native LnZ requires one unambiguous breed Ballz Info entry")
    packet.update(scope="breed-lnz-resources", lnz={"entry": adults[0] + ".lnz" if len(adults) == 1 else None})
    if startup:
        # RAW_PD is a second adult used by Genome, not an alternative to discard.
        # Native startup supplies the path; transport does not choose among them.
        packet["lnz"]["entries"] = [name + ".lnz" for name in adults]
    return packet


def native_startup_resource_packet(assets: AssetStore, breed_id: str) -> dict:
    """LnZ/BMP plus original startup resources and inert breed-module evidence.

    The module bytes are hashed by the browser's reconstructed breed dispatcher;
    no original machine code is executed. BHD/BDT/SCP/TXT retain their original
    owners and search order, including the common utility resources.
    Breed-only RT_STRING block63 and RCDATA1003 are copied for463880.
    Breed-owned BMP rows include original adoption thumbnails and variant rows.
    Breed-owned WAV rows preserve voice resources used by native sound lists.
    Species LOGO BMP is retained for the original shell module validation.
    Breed-owned SPR rows supply Bunny/Pig adoption and case icons; common SPR
    scene assets are outside this startup packet and its unchanged byte budget.
    """
    packet = native_lnz_resource_packet(assets, breed_id, startup=True)
    total = sum(r["size"] for m in packet["modules"] for r in m["resources"])
    count = sum(len(m["resources"]) for m in packet["modules"])
    root = assets.resource_root.resolve()
    for index, module in enumerate(packet["modules"]):
        path = root.joinpath(*module["container"].split("/")).resolve()
        if not path.is_relative_to(root):
            raise AssetError("Native startup container escaped imported Resource root")
        pe = assets.pe(path)
        if len(pe.data) != module["size"] or sha256(pe.data).hexdigest() != module["sha256"]:
            raise AssetError("Native startup module changed during acquisition")
        if index == 0:
            if len(pe.data) > MAX_RESOURCE_BYTES:
                raise AssetError("Native startup breed module exceeds byte limit")
            total += len(pe.data)
            packet["breedModule"] = {"encoded": base64.b64encode(pe.data).decode("ascii")}
        identities = set()
        present = {(r["type"], r["name"].upper()) for r in module["resources"]}
        for resource in pe.resources:
            descriptor = index == 0 and (resource.kind, resource.name) in (("6", "63"), ("10", "1003"))
            breed_sprite = index == 0 and resource.kind in ("SPR", "BMP", "WAV")
            species_logo = index == 1 and resource.kind == "BMP" and resource.name.upper() == "LOGO"
            if resource.kind not in ("BHD", "BDT", "SCP", "TXT") and not descriptor and not breed_sprite and not species_logo:
                continue
            encoded = _encoded_resource(pe, resource)
            identity = (resource.kind, resource.name.upper())
            if identity in identities:
                raise AssetError("Duplicate native startup resource identity (language selection unsupported)")
            identities.add(identity)
            if identity in present:
                continue
            total += resource.size
            count += 1
            if (total > MAX_TOTAL_BYTES or count > MAX_RESOURCES
                    or len(module["resources"]) >= MAX_RESOURCES):
                raise AssetError("Native startup packet exceeds resource budget")
            module["resources"].append(encoded)
    # The Petz 4 life-stage strings and icon the special-breed cache 4d6950 reads.
    restored = packet.get("restored", []) + [row for row in petz4_restored_rows(
        assets, packet["modules"][0]["container"], packet["modules"][0]["sha256"]) if row["type"] in ("6", "2")]
    if restored:
        packet["restored"] = restored
    total += sum(row["size"] for row in restored if row["type"] in ("6", "2"))
    # Port addition (native_bunny_sounds.py): Bunny's own rabbit recordings, beside the unchanged module.
    port = bunny_sound_rows(assets, packet["modules"][0]["container"], packet["modules"][0]["sha256"])
    if port:
        packet["port"] = port
    total += sum(row["size"] for row in port)
    if total > MAX_TOTAL_BYTES:
        raise AssetError("Native startup packet exceeds resource budget")
    species_name = packet["species"].upper()
    species_resources = {(r["type"], r["name"].upper()) for r in packet["modules"][1]["resources"]}
    if not {("BHD", species_name), ("SCP", species_name)} <= species_resources:
        raise AssetError("Native startup requires original species BHD and SCP resources")
    packet["scope"] = "breed-startup-resources"
    return packet
