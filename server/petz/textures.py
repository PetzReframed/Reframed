"""Indexed coat textures and native palette remapping, not surface projection."""

from __future__ import annotations

import base64
from functools import lru_cache
from hashlib import sha256
import json
import logging
from pathlib import Path, PureWindowsPath
import re
import struct
import threading
import zlib

from server.petz.assets import AssetError, AssetStore, PeFile, bitmap, palette, unpack
from server.petz.audio import AUDIO_ROOT, atomic_write

TEXTURE_ROOT = AUDIO_ROOT.parent / "textures"
TEXTURE_VERSION = 1
MAX_PIXELS = 1024 * 1024
EXE_SHA256 = "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
LOG = logging.getLogger("petz")


class MissingTextureError(AssetError):
    """A declared original texture has no resource; do not invent a replacement."""


def extract_remap(executable: Path) -> bytes:
    pe = PeFile(executable)
    if sha256(pe.data).hexdigest() != EXE_SHA256:
        raise AssetError("Texture remap extraction is only verified for the supplied Petz 5 executable revision")
    offset = pe.rva_offset(0x244d28, 200)
    tables = pe.data[offset:offset + 200]
    if len(tables) != 200 or any(value > 9 for value in tables):
        raise AssetError("Invalid native texture shade tables")
    return tables


def texture_list(rows: list[str]) -> list[tuple[str, int]]:
    result = []
    if len(rows) > 256:
        raise AssetError("Texture list exceeds 256 entries")
    for row in rows:
        match = re.fullmatch(r"(\S+\.bmp)\s+(-?\d+)", row, re.IGNORECASE)
        if match is None:
            raise AssetError(f"Unsupported Texture List row: {row}")
        name, mode = PureWindowsPath(match[1]).stem.upper(), int(match[2])
        if not 0 <= mode < 150 or 2 <= mode < 10:
            raise AssetError(f"Unsupported texture remap mode: {mode}")
        result.append((name, mode))
    return result


def indexed_bitmap(data: bytes) -> tuple[int, int, bytes, list[str]]:
    image = bitmap(data)
    width, height = unpack(image, "<ii", 18)
    planes, bits, compression = unpack(image, "<HHI", 26)
    if (planes != 1 or bits != 8 or compression != 0 or width <= 0 or height == 0
            or width * abs(height) > MAX_PIXELS or unpack(image, "<I", 14)[0] != 40):
        raise AssetError("Texture requires a bounded, uncompressed 8-bit Windows bitmap")
    colors = palette(image)
    start = unpack(image, "<I", 10)[0]
    stride = (width + 3) & ~3
    if start < 54 + len(colors) * 4 or start + stride * abs(height) > len(image):
        raise AssetError("Texture bitmap pixels are truncated or overlap the palette")
    rows = range(abs(height) - 1, -1, -1) if height > 0 else range(abs(height))
    pixels = b"".join(image[start + y * stride:start + y * stride + width] for y in rows)
    if any(value >= len(colors) for value in pixels):
        raise AssetError("Texture pixel index exceeds its palette")
    return width, abs(height), pixels, colors


def remap_pixels(pixels: bytes, mode: int, ball_color: int, tables: bytes) -> bytes:
    if (type(mode) is not int or not 0 <= mode < 150 or 2 <= mode < 10
            or type(ball_color) is not int or not 10 <= ball_color < 150
            or len(tables) != 200 or any(value > 9 for value in tables)):
        raise AssetError("Invalid texture mode, ball color or native shade tables")
    group, shade = divmod(ball_color - 10, 10)
    fixed_group = (mode - 10) // 10 if mode > 1 else -1
    offset = (group if mode > 0 else 0) * 10 + (10 if fixed_group >= 0 else 0)
    mapping = []
    for source in range(256):
        value = source
        if 10 <= source < 150:
            source_group, source_shade = divmod(source - 10, 10)
            if mode == 1:
                value = 10 + tables[shade * 10 + source_shade]
            else:
                value = tables[100 + shade * 10 + source_shade]
                if source_group != fixed_group:
                    value += 10 + source_group * 10
        # Native normal-circle drawing adds to every byte in whole-coat mode.
        if fixed_group < 0 or value < 10:
            value = (value + offset) & 255
        mapping.append(value)
    return pixels.translate(bytes(mapping))


def png_image(width: int, height: int, pixels: bytes, colors: list[str]) -> bytes:
    if width <= 0 or height <= 0 or width * height > MAX_PIXELS or len(pixels) != width * height:
        raise AssetError("Invalid PNG texture dimensions or pixel count")
    if any(value >= len(colors) for value in pixels):
        raise AssetError("Remapped texture index exceeds the breed palette")
    rgb = [bytes.fromhex(color.removeprefix("#")) for color in colors]
    if any(len(color) != 3 for color in rgb):
        raise AssetError("Invalid texture RGB palette")
    rows = b"".join(b"\0" + b"".join(rgb[value] for value in pixels[y * width:(y + 1) * width])
                    for y in range(height))

    def chunk(kind: bytes, payload: bytes) -> bytes:
        return struct.pack(">I", len(payload)) + kind + payload + struct.pack(">I", zlib.crc32(kind + payload))

    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b""))


class TextureLibrary:
    def __init__(self, assets: AssetStore, root: Path = TEXTURE_ROOT):
        self.assets, self.root = assets, root.resolve()
        self.manifest = self.root / "manifest.json"
        self.entries: dict[str, dict] = {}
        self.lock = threading.RLock()
        if self.manifest.exists():
            try:
                saved = json.loads(self.manifest.read_text(encoding="utf-8"))
            except (ValueError, UnicodeError) as exc:
                raise AssetError("Invalid texture conversion manifest") from exc
            if (not isinstance(saved, dict) or type(saved.get("version")) is not int
                    or saved["version"] != TEXTURE_VERSION or not isinstance(saved.get("entries"), dict)
                    or any(not isinstance(entry, dict) for entry in saved["entries"].values())):
                raise AssetError("Unsupported texture conversion manifest; reimport with a compatible converter")
            self.entries = saved["entries"]

    @lru_cache(maxsize=1)
    def tables(self) -> bytes:
        path = self.assets.root / "texture-remap.bin"
        data = path.read_bytes() if path.exists() else extract_remap(self.assets.root / "Petz 5.exe")
        if len(data) != 200 or any(value > 9 for value in data):
            raise AssetError("Invalid imported texture shade tables")
        return data

    def native_resources(self, breed_id: str) -> dict:
        from server.petz.native_texture_resources import native_texture_resource_packet

        return native_texture_resource_packet(self.assets, breed_id)

    def native_lnz_resources(self, breed_id: str) -> dict:
        from server.petz.native_texture_resources import native_lnz_resource_packet

        return native_lnz_resource_packet(self.assets, breed_id)

    @lru_cache(maxsize=8)
    def definitions(self, breed_id: str) -> tuple[list[tuple[str, int]], dict]:
        return self._prepare_definitions(breed_id)

    def _prepare_definitions(self, breed_id: str, *, variation_seed: int | None = None) -> tuple[list[tuple[str, int]], dict]:
        _, sections = self.assets.breed_definition(breed_id, variation_seed=variation_seed)
        definitions = texture_list(sections.get("texture list", []))
        model = self.assets.model(breed_id, variation_seed=variation_seed)
        for ball in model["balls"]:
            value = ball["texture"]
            if not isinstance(value, (int, float)) or value != int(value) or not -1 <= value < len(definitions):
                raise AssetError(f"Ball has an invalid texture index: {value}")
        return definitions, model

    @lru_cache(maxsize=64, typed=True)
    def resource(self, breed_id: str, index: int) -> tuple[Path, str, str, bytes]:
        definitions, _ = self.definitions(breed_id)
        if type(index) is not int or not 0 <= index < len(definitions):
            raise AssetError("Texture index is outside the breed Texture List")
        name, _ = definitions[index]
        return self._resource_named(breed_id, name)

    @lru_cache(maxsize=64)
    def _resource_named(self, breed_id: str, name: str) -> tuple[Path, str, str, bytes]:
        species, breed_path = self.assets.breeds[breed_id]
        paths = (breed_path, self.assets.resource_root / ("Catz 5 Rez.dll" if species == "cat" else "Dogz 5 Rez.dll"),
                 self.assets.resource_root / "Petz 5 Rez.dll")
        matches = []
        for path in paths:
            pe = self.assets.pe(path)
            matches.extend((path, r.name, r.language, pe.data[r.offset:r.offset + r.size])
                           for r in pe.resources if r.kind == "BMP" and r.name.upper() == name)
        if not matches:
            raise MissingTextureError(f"Texture {name} has no matching local BMP resource")
        if any(data != matches[0][3] for _, _, _, data in matches[1:]):
            raise AssetError(f"Texture {name} has ambiguous resource overrides")
        return matches[0]

    def _render(self, breed_id: str, data: bytes, mode: int, color: int | None) -> tuple[int, int, list[str], bytes, bytes]:
        width, height, pixels, colors = indexed_bitmap(data)
        tables = b""
        if color is not None:
            tables = self.tables()
            pixels = remap_pixels(pixels, mode, color, tables)
            colors = self.assets.breed_palette(breed_id)
        png = png_image(width, height, pixels, colors)
        return width, height, colors, tables, png

    def individual(self, breed_id: str, rows: list[str], model: dict) -> list[dict]:
        definitions = []
        for row in rows:
            parts = row.split()
            if len(parts) != 4 or parts[2:] != ["256", "256"] or len(parts[1]) > 3:
                raise AssetError("Saved texture preview requires four fields with native 256/256 tiling defaults")
            definitions.extend(texture_list([" ".join(parts[:2])]))
        if len(definitions) > 256:
            raise AssetError("Saved texture list exceeds 256 entries")
        balls = [*model["balls"], *model["attachments"]["balls"]]
        requests = set()
        for ball in balls:
            index = ball["texture"]
            if (not isinstance(index, (int, float)) or not -1 <= index < len(definitions)
                    or index != int(index)):
                raise AssetError("Individual ball texture index is outside its saved Texture List")
            if ball["visible"] and not ball.get("whiskerTip") and index >= 0 and 10 <= ball["colorIndex"] < 150:
                requests.add((int(index), ball["colorIndex"]))
        for line in [*model.get("lines", []), *model["attachments"].get("lines", [])]:
            owner = line.get("textureBall")
            if owner is None:
                continue
            if owner not in (line["start"], line["end"]) or not 0 <= owner < len(balls):
                raise AssetError("Individual inherited line texture must reference an endpoint")
            ball = balls[owner]
            color = line.get("textureColorIndex", ball["colorIndex"])
            if (balls[line["start"]]["visible"] and balls[line["end"]]["visible"]
                    and ball["texture"] >= 0 and 10 <= color < 150):
                requests.add((int(ball["texture"]), color))
        for mark in [*model.get("paintballs", []), *model["attachments"].get("paintballs", [])]:
            parent, index = mark["ball"], mark["texture"]
            if not isinstance(parent, int) or not 0 <= parent < len(balls):
                raise AssetError("Individual paintball parent is outside its ball inventory")
            if (not isinstance(index, (int, float)) or not -1 <= index < len(definitions)
                    or index != int(index)):
                raise AssetError("Individual paintball texture index is outside its saved Texture List")
            ball = balls[parent]
            if ball["visible"] and not ball.get("whiskerTip") and index >= 0 and 10 <= mark["colorIndex"] < 150:
                requests.add((int(index), mark["colorIndex"]))
        if len(requests) > 64:
            raise AssetError("Individual preview exceeds the 64-texture limit")
        result = []
        sources = set()
        remaps = {}
        for index, color in sorted(requests):
            name, mode = definitions[index]
            _, _, _, data = self._resource_named(breed_id, name)
            _, _, _, _, png = self._render(breed_id, data, mode, color)
            item = {"key": f"{index}:{color}", "png": base64.b64encode(png).decode("ascii")}
            if index not in sources:
                width, height, indices, _ = indexed_bitmap(data)
                if width > 256 or height > 256:
                    raise AssetError("Individual texture dimensions exceed the native tile")
                if mode not in remaps:
                    mappings = b"".join(remap_pixels(bytes(range(256)), mode, target, self.tables())
                                        for target in range(10, 150))
                    remaps[mode] = base64.b64encode(mappings).decode("ascii")
                item["source"] = {"width": width, "height": height,
                                  "indices": base64.b64encode(indices).decode("ascii"), "remaps": remaps[mode]}
                sources.add(index)
            result.append(item)
        return result

    def clip(self, breed_id: str, index: int, color: int | None = None, *, persist: bool = True) -> tuple[dict, bytes]:
        definitions, _ = self.definitions(breed_id)
        path, name, language, data = self.resource(breed_id, index)
        mode = definitions[index][1]
        width, height, colors, tables, png = self._render(breed_id, data, mode, color)
        key = f"{breed_id}/texture-{index}/{'original' if color is None else f'color-{color}'}.png"
        destination = (self.root / key).resolve()
        if not destination.is_relative_to(self.root):
            raise AssetError("Texture output escaped its asset folder")
        metadata = {"index": index, "name": name, "mode": mode, "color": color,
                    "width": width, "height": height, "assetFile": key,
                    "url": f"/api/texture/{breed_id}?index={index}" + ("" if color is None else f"&color={color}")}
        entry = {"source": path.relative_to(self.assets.resource_root).as_posix(), "resource": name,
                 "language": language, "sourceSha256": sha256(data).hexdigest(), "pngSha256": sha256(png).hexdigest(),
                 "paletteSha256": sha256("".join(colors).encode("ascii")).hexdigest(),
                 "remapSha256": sha256(tables).hexdigest() if tables else None, "metadata": metadata}
        with self.lock:
            if not destination.exists() or destination.read_bytes() != png:
                if key in self.entries:
                    LOG.warning("Regenerating changed or missing texture: %s", key)
                atomic_write(destination, png)
            if self.entries.get(key) != entry:
                self.entries[key] = entry
                if persist:
                    self.save()
        return metadata, png

    def save(self) -> None:
        with self.lock:
            atomic_write(self.manifest, json.dumps({"version": TEXTURE_VERSION, "entries": self.entries},
                                                   indent=2, sort_keys=True).encode("utf-8"))

    def describe(self, breed_id: str, *, persist: bool = True, variation_seed: int | None = None) -> dict:
        definitions, model = (self.definitions(breed_id) if variation_seed is None else
                              self._prepare_definitions(breed_id, variation_seed=variation_seed))
        textures = []
        for index, _ in enumerate(definitions):
            used = [i for i, ball in enumerate(model["balls"]) if ball["texture"] == index]
            try:
                metadata, _ = self.clip(breed_id, index, persist=persist)
            except MissingTextureError as exc:
                LOG.warning("%s texture %s: %s", model["breed"], index, exc)
                textures.append({"index": index, "name": definitions[index][0], "mode": definitions[index][1],
                                 "balls": used, "available": False, "error": str(exc)})
                continue
            colors = sorted({model["balls"][i]["colorIndex"] for i in used if 10 <= model["balls"][i]["colorIndex"] < 150} |
                            {mark["colorIndex"] for mark in model.get("paintballs", [])
                             if mark["texture"] == index and 10 <= mark["colorIndex"] < 150})
            swatches = [self.clip(breed_id, index, color, persist=persist)[0] for color in colors]
            textures.append({**metadata, "available": True, "balls": used, "swatches": swatches,
                             "baseBalls": [{"id": i, "color": model["balls"][i]["colorIndex"]}
                                           for i in used if i < model["baseBallCount"]]})
        return {"breed": model["breed"], "textures": textures,
                **({"source": {"variationSeed": variation_seed}} if variation_seed is not None else {}),
                "limitations": ["Swatches reconstruct normal-circle palette remapping, not animated surface placement.",
                                "Texture rotation, tiling scale, fuzz, outlines and paintballs are not applied.",
                                "Colors use the same adult-breed palette as the current geometry renderer.",
                                "Native texture drawing is disabled for ball colors outside palette indices 10 through 149."]}


def export_textures(assets: AssetStore, root: Path = TEXTURE_ROOT) -> tuple[int, list[dict]]:
    library = TextureLibrary(assets, root)
    missing = []
    for breed_id in assets.breeds:
        description = library.describe(breed_id, persist=False)
        missing.extend({"breedId": breed_id, "breed": description["breed"], **item}
                       for item in description["textures"] if not item["available"])
    library.save()
    return len(library.entries), missing
