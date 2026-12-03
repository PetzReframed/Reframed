"""Read original suitcase sprites as data, with explicit run-mask transparency."""

from __future__ import annotations

from functools import lru_cache
from hashlib import sha256
import struct
import zlib

from server.petz.assets import AssetError, AssetStore, palette, unpack

RESOURCE_FILE = "Petz 5 Rez.dll"
RESOURCE_NAMES = ("CASE", "CASEDOOR")
LANGUAGE = "1033"
MAX_PIXELS = 4 * 1024 * 1024


def decode_ui_sprite(data: bytes) -> dict[str, list[dict]]:
    count = unpack(data, "<I", 0)[0]
    if not 1 <= count <= 64:
        raise AssetError("Unsupported UI sprite sequence count")
    base = 4 + count * 4
    offsets = (*unpack(data, f"<{count}I", 4), len(data) - base)
    if offsets[0] != 0 or any(a >= b for a, b in zip(offsets, offsets[1:])):
        raise AssetError("UI sprite sequence offsets are not ordered and bounded")
    result = {}
    total_pixels = 0
    for start, end in zip(offsets, offsets[1:]):
        sequence = data[base + start:base + end]
        length = unpack(sequence, "<B", 0)[0]
        if not 1 <= length <= 63 or sequence[1 + length:2 + length] != b"\0":
            raise AssetError("Invalid UI sprite sequence name")
        try:
            name = sequence[1:1 + length].decode("ascii")
        except UnicodeDecodeError as exc:
            raise AssetError("Non-ASCII UI sprite sequence name") from exc
        if name in result:
            raise AssetError("Duplicate UI sprite sequence")
        flags, frames = unpack(sequence, "<II", length + 2)
        if flags != 8 or not 1 <= frames <= 256:
            raise AssetError("Unsupported UI sprite flags or frame count")
        records = length + 10
        payload = records + frames * 24 + 4
        payload_size = unpack(sequence, "<I", payload - 4)[0]
        if payload + payload_size != len(sequence):
            raise AssetError("UI sprite payload size does not match sequence")
        decoded, next_offset, raw_size = [], 0, 0
        for index in range(frames):
            left, top, extra_x, extra_y, height, width, offset, raw_offset, encoding = unpack(
                sequence, "<hhhhHHIII", records + index * 24)
            pixels = width * height
            total_pixels += pixels
            if offset != next_offset or raw_offset != raw_size:
                raise AssetError("UI sprite frame offsets are not contiguous")
            if extra_x or extra_y or total_pixels > MAX_PIXELS:
                raise AssetError("Unsupported UI sprite metadata or pixel limit")
            if encoding == 5 and width == height == 0:
                decoded.append({"left": left, "top": top, "width": 0, "height": 0, "indices": []})
                continue
            if encoding != 1 or not pixels:
                raise AssetError("Unsupported UI sprite encoding or frame dimensions")
            cursor = payload + offset
            run_size = unpack(sequence, "<I", cursor)[0]
            run_end = cursor + run_size
            if run_size < 4 or run_end > len(sequence):
                raise AssetError("Invalid UI sprite run-stream length")
            cursor += 4
            indices: list[int | None] = [None] * pixels
            written = 0
            while cursor < run_end:
                command = sequence[cursor]
                cursor += 1
                run = (command & 0x7f) or 128
                if written + run > pixels or written % width + run > width:
                    raise AssetError("UI sprite run exceeds its row or frame")
                if not command & 0x80:
                    if cursor + run > run_end:
                        raise AssetError("Truncated UI sprite literal run")
                    indices[written:written + run] = sequence[cursor:cursor + run]
                    cursor += run
                written += run
            if written != pixels:
                raise AssetError("UI sprite run stream does not fill its frame")
            decoded.append({"left": left, "top": top, "width": width, "height": height,
                            "indices": indices})
            next_offset += run_size
            raw_size += pixels
        if next_offset != payload_size:
            raise AssetError("UI sprite payload contains unclaimed bytes")
        result[name] = decoded
    return result


def sprite_png(frame: dict, colors: list[str]) -> bytes:
    width, height, indices = frame["width"], frame["height"], frame["indices"]
    if width <= 0 or height <= 0 or width * height > MAX_PIXELS or len(indices) != width * height:
        raise AssetError("Invalid UI image dimensions or pixel count")
    if any(value is not None and (type(value) is not int or not 0 <= value < len(colors))
           for value in indices):
        raise AssetError("UI sprite index exceeds its palette")
    rgba = [bytes.fromhex(color.removeprefix("#")) + b"\xff" for color in colors]
    if any(len(color) != 4 for color in rgba):
        raise AssetError("Invalid UI RGB palette")
    rows = b"".join(b"\0" + b"".join(b"\0\0\0\0" if value is None else rgba[value]
                                    for value in indices[y * width:(y + 1) * width])
                    for y in range(height))

    def chunk(kind: bytes, payload: bytes) -> bytes:
        return struct.pack(">I", len(payload)) + kind + payload + struct.pack(">I", zlib.crc32(kind + payload))

    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b""))


class ToolboxAssets:
    def __init__(self, assets: AssetStore):
        self.assets = assets

    def _resource(self, kind: str, name: str) -> bytes:
        pe = self.assets.pe(self.assets.resource_root / RESOURCE_FILE)
        matches = [r for r in pe.resources if (r.kind, r.name, r.language) == (kind, name, LANGUAGE)]
        if len(matches) != 1:
            raise AssetError(f"Missing or ambiguous UI resource {kind}/{name}/{LANGUAGE}")
        resource = matches[0]
        return pe.data[resource.offset:resource.offset + resource.size]

    @lru_cache(maxsize=2)
    def _decoded(self, resource: str) -> dict[str, list[dict]]:
        if resource not in RESOURCE_NAMES:
            raise AssetError("Unsupported original UI resource")
        return decode_ui_sprite(self._resource("SPR", resource))

    @lru_cache(maxsize=1)
    def _colors(self) -> list[str]:
        # PETZCORNER entries 0..254 equal the executable BMP/PALETTE entries.
        # Both CASE resources use indices <=251, so no executable copy is needed.
        return palette(self._resource("BMP", "PETZCORNER"))

    def manifest(self) -> dict:
        resources = []
        for name in RESOURCE_NAMES:
            resources.append({
                "name": name, "type": "SPR", "language": LANGUAGE,
                "sha256": sha256(self._resource("SPR", name)).hexdigest(),
                "sequences": [{"name": sequence, "frames": [
                    {key: value for key, value in frame.items() if key != "indices"} for frame in frames]}
                    for sequence, frames in self._decoded(name).items()],
            })
        return {"source": f"Resource\\{RESOURCE_FILE}", "resources": resources,
                "palette": {"type": "BMP", "name": "PETZCORNER", "language": LANGUAGE,
                            "sha256": sha256(self._resource("BMP", "PETZCORNER")).hexdigest()},
                "transparency": "Explicit SPR skip runs; literal palette indices remain opaque",
                "coordinates": "Top-down frames; left/top are original sprite-local offsets"}

    @lru_cache(maxsize=128, typed=True)
    def image(self, resource: str, sequence: str, frame: int = 0) -> bytes:
        frames = self._decoded(resource).get(sequence)
        if frames is None or type(frame) is not int or not 0 <= frame < len(frames):
            raise AssetError("Unknown original UI sequence or frame")
        return sprite_png(frames[frame], self._colors())
