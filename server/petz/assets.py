"""Parse PE resources as data; never load or execute the original libraries."""

from __future__ import annotations

from bisect import bisect_right
from base64 import b64decode, b64encode
from collections.abc import Iterator
from dataclasses import dataclass
from functools import lru_cache
from hashlib import sha256
import math
from pathlib import Path, PureWindowsPath
import re
import struct

MAX_FRAME_TRACE = 4096
MAX_LNZ_RANDOM_VALUES = 65536


class AssetError(ValueError):
    """An asset is malformed or uses an unsupported format."""


def unpack(data: bytes, fmt: str, offset: int) -> tuple:
    size = struct.calcsize(fmt)
    if offset < 0 or offset + size > len(data):
        raise AssetError(f"Truncated asset at byte {offset} (need {size} bytes)")
    return struct.unpack_from(fmt, data, offset)


@dataclass(frozen=True)
class Resource:
    kind: str
    name: str
    language: str
    offset: int
    size: int


class PeFile:
    def __init__(self, path: Path):
        self.data = path.read_bytes()
        data = self.data
        if data[:2] != b"MZ":
            raise AssetError(f"{path.name}: not a Windows PE container")
        pe = unpack(data, "<I", 60)[0]
        if data[pe:pe + 4] != b"PE\0\0":
            raise AssetError("Invalid PE signature")
        machine, count = unpack(data, "<HH", pe + 4)
        optional_size = unpack(data, "<H", pe + 20)[0]
        optional = pe + 24
        if machine != 0x14C or unpack(data, "<H", optional)[0] != 0x10B:
            raise AssetError("Only x86 PE32 resources are supported")
        if optional_size < 120 or unpack(data, "<I", optional + 92)[0] < 3:
            raise AssetError("Missing PE resource directory")
        self.sections = []
        for index in range(count):
            entry = optional + optional_size + index * 40
            virtual_size, rva, raw_size, raw_offset = unpack(data, "<IIII", entry + 8)
            self.sections.append((rva, raw_size, raw_offset))
        resource_rva, resource_size = unpack(data, "<II", optional + 112)
        if not resource_rva or resource_size < 16:
            raise AssetError("Empty PE resource directory")
        base = self.rva_offset(resource_rva, resource_size)
        self.resources: list[Resource] = []

        def relative(offset: int, size: int) -> int:
            if offset < 0 or offset + size > resource_size:
                raise AssetError("Resource directory offset outside declared bounds")
            return base + offset

        def identifier(value: int) -> str:
            if value & 0x80000000:
                offset = value & 0x7FFFFFFF
                length = unpack(data, "<H", relative(offset, 2))[0]
                start = relative(offset + 2, length * 2)
                try:
                    return data[start:start + length * 2].decode("utf-16-le")
                except UnicodeDecodeError as exc:
                    raise AssetError("Invalid PE resource name") from exc
            return str(value)

        def visit(offset: int, trail: tuple[str, ...]) -> None:
            if len(trail) > 2:
                raise AssetError("Unexpected PE resource directory depth")
            header = relative(offset, 16)
            named, numbered = unpack(data, "<HH", header + 12)
            relative(offset + 16, (named + numbered) * 8)
            for index in range(named + numbered):
                name, child = unpack(data, "<II", header + 16 + index * 8)
                path_parts = (*trail, identifier(name))
                if child & 0x80000000:
                    visit(child & 0x7FFFFFFF, path_parts)
                else:
                    if len(path_parts) != 3:
                        raise AssetError("Resource leaf must have type, name and language")
                    leaf = relative(child, 16)
                    rva, size = unpack(data, "<II", leaf)
                    self.resources.append(Resource(*path_parts, self.rva_offset(rva, size), size))

        visit(0, ())

    def rva_offset(self, rva: int, size: int) -> int:
        for start, raw_size, offset in self.sections:
            delta = rva - start
            if 0 <= delta < raw_size and delta + size <= raw_size:
                result = offset + delta
                if result + size <= len(self.data):
                    return result
        raise AssetError(f"RVA {rva} with size {size} is not backed by file data")

    def get(self, kind: str, name: str) -> bytes:
        for resource in self.resources:
            if resource.kind == kind and resource.name == name:
                return self.data[resource.offset:resource.offset + resource.size]
        raise AssetError(f"Missing resource {kind}/{name}")


def _lnz_random_values(seed: int) -> Iterator[int]:
    while True:
        seed = (seed * 214013 + 2531011) & 0xffffffff
        yield ((seed >> 16) & 32767) >> 2


def lnz_sections(data: bytes, *, variation_seed: int | None = None) -> dict[str, list[str]]:
    if variation_seed is not None and (type(variation_seed) is not int or not 0 <= variation_seed <= 0xffffffff):
        raise AssetError("LNZ variation seed must be an explicit unsigned 32-bit integer")
    sections: dict[str, list[str]] = {}
    current: list[str] | None = None
    in_variation = False
    in_section = False
    branch = chosen = sequential = 0
    indexed: list[int] = []
    letters: list[int] = []
    random_values = _lnz_random_values(variation_seed) if variation_seed is not None else iter(())
    if variation_seed is not None:
        letter_values = _lnz_random_values((variation_seed + 1) & 0xffffffff)
        letters = [next(letter_values) for _ in range(26)][::-1]
    try:
        text = data.decode("cp1252")
    except UnicodeDecodeError as exc:
        raise AssetError("LNZ contains invalid Windows-1252 text") from exc
    for line_number, raw in enumerate(text.splitlines(), 1):
        if not raw.strip():
            current = None
            in_section = False
            continue
        line = re.split(r";|//", raw, maxsplit=1)[0].strip()
        if not line:
            continue
        header = re.match(r"^\[([^]]+)]", line)
        if header:
            in_section = True
            name = header[1].lower()
            current = None
            if name not in sections:
                current = sections[name] = []
            if variation_seed is None:
                in_variation = False
        elif line.startswith("#"):
            if variation_seed is None:
                in_variation = line != "##"
            elif in_section:
                if re.match(r"^#\s*#", line, re.ASCII):
                    branch = chosen = 0
                else:
                    marker = re.match(r"^#\s*([0-9]{1,10})(?![0-9])", line, re.ASCII)
                    if marker is None or not 1 <= int(marker[1]) <= 0x7fffffff:
                        raise AssetError(f"LNZ variation at line {line_number} requires a positive signed-32-bit count")
                    count = int(marker[1])
                    if branch == 0:
                        suffix = line[marker.end():]
                        if len(suffix) >= 2 and suffix[0] == "." and suffix[1] in "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ":
                            value = letters[ord(suffix[1].lower()) - ord("a")]
                        else:
                            if suffix.startswith("."):
                                index_match = re.match(r"^\.([0-9]{1,10})(?![0-9])", suffix)
                                if index_match is None:
                                    raise AssetError(f"LNZ variation at line {line_number} requires an ASCII letter or nonnegative cache index")
                                index = int(index_match[1])
                            else:
                                index = sequential
                                sequential += 1
                            if index >= MAX_LNZ_RANDOM_VALUES:
                                raise AssetError(f"LNZ variation at line {line_number} exceeds the 65536-value random-cache budget")
                            while len(indexed) <= index:
                                indexed.append(next(random_values))
                            value = indexed[index]
                        chosen = value % count + 1
                    branch = count
                in_variation = branch != 0 and branch != chosen
        elif current is not None and not in_variation:
            current.append(line)
    return sections


def numbers(line: str) -> list[float]:
    prefix = re.match(r"^[\s,\d.+-]+", line)
    if not prefix:
        return []
    return [float(item) for item in re.findall(r"[-+]?(?:\d+(?:\.\d*)?|\.\d+)", prefix[0])]


def animation_directory(data: bytes) -> tuple[list[int], list[list[int]]]:
    frames_offset, _, version, count = unpack(data, "<4H", 0)
    if version != 15 or not 1 <= count <= 256:
        raise AssetError(f"Unsupported BHD version/ball count: {version}/{count}")
    sizes = list(unpack(data, f"<{count}H", 38))
    animation_count = unpack(data, "<H", 38 + count * 2)[0]
    if not 1 <= animation_count <= 4096:
        raise AssetError("Invalid BHD animation count")
    ends = unpack(data, f"<{animation_count}H", 40 + count * 2)
    if frames_offset < 40 + count * 2 + animation_count * 2:
        raise AssetError("BHD frame table overlaps its header")
    animations = []
    previous = 0
    for end in ends:
        if end < previous:
            raise AssetError("BHD frame indices are not monotonic")
        animations.append(list(unpack(data, f"<{end - previous}I", frames_offset + previous * 4)))
        previous = end
    return sizes, animations


def animation_frames(data: bytes, offsets: list[int], count: int) -> list[list[list[int]]]:
    length, version = unpack(data, "<IH", 0)
    if version != 15 or length != len(data):
        raise AssetError("Unsupported or truncated BDT animation")
    frames = []
    for offset in offsets:
        if offset < 6:
            raise AssetError("Animation frame overlaps header")
        unpack(data, "<6hH", offset)
        frame = []
        for ball in range(count):
            x, y, z, _, _ = unpack(data, "<3h2H", offset + 14 + ball * 10)
            frame.append([x, y, z])
        frames.append(frame)
    if not frames:
        raise AssetError("Animation has no frames")
    return frames


def animation_size_changes(data: bytes, offsets: list[int], count: int) -> list[list[dict[str, int]]]:
    length, version = unpack(data, "<IH", 0)
    if version != 15 or length != len(data):
        raise AssetError("Unsupported or truncated BDT animation")
    if type(count) is not int or not 1 <= count <= 256 or not 1 <= len(offsets) <= 256:
        raise AssetError("Frame sizing requires 1 to 256 base balls and frames")
    if any(type(offset) is not int or offset < 6 or offset >= len(data) for offset in offsets):
        raise AssetError("Invalid frame-size offset")
    changes = []
    for index, offset in enumerate(offsets):
        end = offsets[index + 1] if index + 1 < len(offsets) else len(data)
        start = offset + 14 + count * 10
        if start + 2 > end:
            raise AssetError("Frame-size trailer overlaps the next frame or is truncated")
        rows = unpack(data, "<h", start)[0]
        if not 0 <= rows <= count or start + 2 + rows * 4 != end:
            raise AssetError("Invalid frame-size record count or trailing data")
        frame = []
        for row in range(rows):
            ball, delta = unpack(data, "<hh", start + 2 + row * 4)
            if not 0 <= ball < count:
                raise AssetError("Frame-size target must be a base skeleton ball")
            frame.append({"ball": ball, "delta": delta})
        changes.append(frame)
    return changes


def draw_small_balls(sections: dict[str, list[str]]) -> bool:
    rows = sections.get("draw small balls", [])
    if not rows:
        return True
    values = numbers(rows[0])
    if (len(rows) != 1 or len(values) != 1 or not math.isfinite(values[0]) or
            not values[0].is_integer() or not -(1 << 31) <= values[0] < (1 << 31)):
        raise AssetError("Invalid [Draw Small Balls]: expected one signed 32-bit integer")
    return values[0] != 0


def bitmap(data: bytes) -> bytes:
    if data[:2] == b"BM":
        return data
    header_size = unpack(data, "<I", 0)[0]
    if header_size != 40:
        raise AssetError(f"Unsupported DIB header size: {header_size}")
    bits = unpack(data, "<H", 14)[0]
    compression = unpack(data, "<I", 16)[0]
    colors = unpack(data, "<I", 32)[0]
    if compression != 0 or bits not in (8, 24, 32):
        raise AssetError("Unsupported DIB encoding")
    palette_size = (colors or 256) * 4 if bits == 8 else 0
    pixel_offset = 14 + header_size + palette_size
    if pixel_offset > len(data) + 14:
        raise AssetError("Truncated DIB palette")
    return struct.pack("<2sIHHI", b"BM", len(data) + 14, 0, 0, pixel_offset) + data


def decode_foot_sprite(data: bytes) -> dict:
    if unpack(data, "<II", 0) != (1, 0) or data[8:15] != b"\x05FootA\0":
        raise AssetError("Foot sprite requires one FootA sequence at offset zero")
    flags, count = unpack(data, "<II", 15)
    if flags != 8 or not 1 <= count <= 256:
        raise AssetError("Unsupported foot sprite flags or frame count")
    payload = 23 + count * 24 + 4
    size = unpack(data, "<I", payload - 4)[0]
    if payload + size != len(data):
        raise AssetError("Foot sprite payload size does not match its resource")
    frames, next_offset, total_pixels = [], 0, 0
    for index in range(count):
        left, top, extra_x, extra_y, height, width, offset, raw_offset, encoding = unpack(
            data, "<hhhhHHIII", 23 + index * 24)
        pixels = width * height
        if (extra_x != 0 or extra_y != 0 or encoding != 1 or pixels == 0
                or total_pixels + pixels > 1048576):
            raise AssetError("Unsupported foot sprite frame metadata or pixel limit")
        if offset != next_offset or raw_offset != total_pixels:
            raise AssetError("Foot sprite frame offsets are not contiguous")
        start = payload + offset
        length = unpack(data, "<I", start)[0]
        end = start + length
        if length < 4 or end > len(data):
            raise AssetError("Invalid foot sprite run-stream length")
        indices: list[int | None] = [None] * pixels
        cursor, written = start + 4, 0
        while cursor < end:
            command = data[cursor]
            cursor += 1
            run = (command & 0x7f) or 128
            if written + run > pixels or written % width + run > width:
                raise AssetError("Foot sprite run exceeds its row or frame")
            if not command & 0x80:
                if cursor + run > end:
                    raise AssetError("Truncated foot sprite literal run")
                indices[written:written + run] = data[cursor:cursor + run]
                cursor += run
            written += run
        if written != pixels:
            raise AssetError("Foot sprite run stream does not fill its frame")
        frames.append({"left": left, "top": top, "width": width, "height": height, "indices": indices})
        next_offset += length
        total_pixels += pixels
    if next_offset != size:
        raise AssetError("Foot sprite payload contains unclaimed bytes")
    return {"sequence": "FootA", "flags": flags, "frames": frames}


def palette(data: bytes) -> list[str]:
    image = bitmap(data)
    if unpack(image, "<H", 28)[0] != 8 or unpack(image, "<I", 14)[0] != 40:
        raise AssetError("Breed palette requires an 8-bit Windows bitmap")
    count = unpack(image, "<I", 46)[0] or 256
    if count > 256:
        raise AssetError("Invalid bitmap palette count")
    result = []
    for index in range(count):
        blue, green, red, _ = unpack(image, "<4B", 54 + index * 4)
        result.append(f"#{red:02x}{green:02x}{blue:02x}")
    return result


def _lnz_color_index(index: int) -> int:
    # Definition-time aliases differ from the later circle draw-time aliases.
    return {0: 244, 255: 245, 8: 248, 9: 7}.get(index, index)


def eye_specs(master: dict[str, list[str]], sections: dict[str, list[str]],
              balls: list[dict], colors: list[str]) -> dict:
    rows = sections.get("eyes", master.get("eyes", []))
    if len(rows) != 2:
        raise AssetError("Eye preview requires two [Eyes] rows")
    pairs = [numbers(row) for row in rows]
    if any(len(pair) != 2 or any(not value.is_integer() or not 0 <= value < len(balls)
                                 for value in pair) for pair in pairs):
        raise AssetError("Eye preview requires valid base eye and iris indices")
    ids = [int(value) for pair in pairs for value in pair]
    if len(set(ids)) != 4:
        raise AssetError("Eye preview requires four distinct eye and iris balls")
    color, material = 244, 0
    for source in (master, sections):
        lid = source.get("256 eyelid color", [])
        if not lid:
            continue
        values = numbers(lid[0])
        if len(lid) != 1 or not 1 <= len(values) <= 2 or any(
                not math.isfinite(value) or not value.is_integer() or not -(1 << 31) <= value < (1 << 31)
                for value in values):
            raise AssetError("Invalid [256 eyelid color] row")
        color = _lnz_color_index(int(values[0]))
        if len(values) == 2:
            material = int(values[1])

    def rendered_color(index: int) -> str:
        index = {255: 244, 0: 245, 8: 7, 9: 248}.get(index, index)
        if not 0 <= index < len(colors):
            raise AssetError("Eye color is outside the breed palette")
        return colors[index]

    return {
        side: {"ball": ids[index], "iris": ids[index + 2],
               "color": rendered_color(balls[ids[index]]["colorIndex"]),
               "irisColor": rendered_color(balls[ids[index + 2]]["colorIndex"])}
        for index, side in enumerate(("right", "left"))
    } | {"lidColor": rendered_color(color), "colorIndex": color, "defaultColorIndex": color, "material": material}


def default_glue_ball(master: dict[str, list[str]], breed: dict[str, list[str]], count: int) -> int:
    def first_integer(line: str, label: str) -> int:
        values = numbers(line)
        if not values or not math.isfinite(values[0]) or not values[0].is_integer():
            raise AssetError(f"Invalid {label}: expected an integer")
        return int(values[0])

    glue, chest = -1, -1
    for sections in (master, breed):
        if "key balls" in sections:
            rows = sections["key balls"]
            chest = first_integer(rows[1], "chest key ball") if len(rows) > 1 else -1
        if "default glue ball" in sections:
            rows = sections["default glue ball"]
            if len(rows) != 1:
                raise AssetError("Invalid Default Glue Ball: expected one row")
            glue = first_integer(rows[0], "default glue ball")
        if glue < 0:
            glue = max(0, chest)
        if not 0 <= glue < count:
            raise AssetError(f"Default glue ball {glue} is outside the base skeleton")
    return glue


def frame_alignment(frame: list[list[int]], species: str) -> int | None:
    if species not in ("cat", "dog"):
        raise AssetError(f"Unsupported frame-alignment species: {species}")
    neck, butt = (36, 3) if species == "cat" else (54, 49)
    if len(frame) <= max(neck, butt):
        raise AssetError("Frame alignment requires the complete species skeleton")
    dx = frame[butt][0] - frame[neck][0]
    dz = frame[butt][2] - frame[neck][2]
    squared = (dx * dx + dz * dz) & 0xffffffff
    if squared < 500 or squared >= 0x80000000:
        return None
    angle = math.atan2(dz, dx) * 256 / math.tau
    return math.floor(angle + .5) if angle >= 0 else -math.floor(-angle + .5)


def extension_specs(sections: dict[str, list[str]]) -> dict[str, int]:
    result = {}
    for name in ("body", "face"):
        rows = sections.get(f"{name} extension", [])
        if not rows:
            result[name] = 0
            continue
        values = numbers(rows[0])
        if (len(rows) != 1 or len(values) != 1 or not math.isfinite(values[0]) or
                not values[0].is_integer() or not -(1 << 31) <= values[0] < (1 << 31)):
            raise AssetError(f"Invalid [{name.title()} Extension]: expected one signed 32-bit integer")
        result[name] = int(values[0])
    return result


def leg_extension_specs(sections: dict[str, list[str]]) -> dict[str, int]:
    rows = sections.get("leg extension", [])
    if not rows:
        return {"front": 0, "hind": 0}
    if len(rows) != 2:
        raise AssetError("Leg Extension requires front and hind offsets on two lines")
    result = {}
    for name, row in zip(("front", "hind"), rows):
        values = numbers(row)
        if (len(values) != 1 or not math.isfinite(values[0]) or not values[0].is_integer() or
                not -(1 << 31) <= values[0] < (1 << 31)):
            raise AssetError("Invalid [Leg Extension]: expected signed 32-bit integer offsets")
        result[name] = int(values[0])
    return result


def thin_fat_specs(sections: dict[str, list[str]], ball_count: int) -> list[dict[str, int]]:
    if type(ball_count) is not int or not 1 <= ball_count <= 512:
        raise AssetError("Thin/Fat requires 1 to 512 base and added balls")
    rows = sections.get("thin/fat", [])
    if len(rows) > 512:
        raise AssetError("Thin/Fat preview supports at most 512 rows")
    result = []
    for row in rows:
        values = numbers(row)
        if (len(values) != 3 or any(not math.isfinite(value) or not value.is_integer() or
                                  not -(1 << 31) <= value < (1 << 31) for value in values)):
            raise AssetError("Invalid [Thin/Fat]: expected ball index and two signed 32-bit offsets")
        ball, thin, fat = map(int, values)
        if not 0 <= ball < ball_count:
            raise AssetError("Thin/Fat ball index is outside the base and added balls")
        result.append({"ball": ball, "thin": thin, "fat": fat})
    return result


def size_override_specs(sections: dict[str, list[str]], ball_count: int) -> list[dict[str, int]]:
    if type(ball_count) is not int or not 1 <= ball_count <= 512:
        raise AssetError("Ball Size Override requires 1 to 512 base and added balls")
    rows = sections.get("ball size override", [])
    if len(rows) > 512:
        raise AssetError("Ball Size Override preview supports at most 512 rows")
    result = []
    for row in rows:
        values = numbers(row)
        if (len(values) != 2 or any(not math.isfinite(value) or not value.is_integer() or
                                  not -(1 << 31) <= value < (1 << 31) for value in values)):
            raise AssetError("Invalid [Ball Size Override]: expected ball index and signed 32-bit size")
        ball, size = map(int, values)
        if not 0 <= ball < ball_count:
            raise AssetError("Ball Size Override index is outside the base and added balls")
        result.append({"ball": ball, "size": size})
    return result


def default_scale_specs(sections: dict[str, list[str]]) -> dict[str, int]:
    rows = sections.get("default scales", [])
    if not rows:
        return {"points": 100, "balls": 130}
    if len(rows) != 2:
        raise AssetError("Default Scales requires point and ball factors on two lines")
    result = {}
    for name, row in zip(("points", "balls"), rows):
        values = numbers(row)
        if (not re.match(r"\s*[+-]?[0-9]+(?:\s|$)", row) or len(values) != 1 or
                not math.isfinite(values[0]) or not values[0].is_integer() or
                not -(1 << 31) <= values[0] < (1 << 31)):
            raise AssetError("Invalid [Default Scales]: expected signed 32-bit integer factors")
        result[name] = int(values[0])
    return result


def ear_extension_specs(sections: dict[str, list[str]]) -> dict[str, int]:
    rows = sections.get("ear extension", [])
    if not rows:
        return {"percent": 100}
    values = numbers(rows[0])
    if (len(rows) != 1 or len(values) != 1 or not math.isfinite(values[0]) or
            not values[0].is_integer() or not -(1 << 31) <= values[0] < (1 << 31)):
        raise AssetError("Invalid [Ear Extension]: expected one signed 32-bit integer")
    return {"percent": int(values[0])}


def _enlargement_specs(sections: dict[str, list[str]], species: str, sizes: list[int], area: str) -> dict:
    # Native head flags and hand/foot categories, from the 67-entry species tables.
    defaults = {
        "cat": (24,
                (4, 5, 7, 8, 9, 10, 11, 14, 15, 24, 27, 28, 29, 30, 31, 36, 37, 40, 55, 56, 57, 58, 59, 60, 61, 62),
                (16, 17, 18, 19, 20, 21, 22, 23, 34, 35, 41, 42, 49, 50, 51, 52, 53, 54)),
        "dog": (52,
                (1, 2, 3, 4, 5, 6, 8, 14, 15, 17, 25, 26, 27, 28, 29, 30, 32, 38, 39, 41, 51, 52, 53, 54, 55, 56, 63, 64),
                (9, 10, 11, 12, 13, 20, 21, 22, 33, 34, 35, 36, 37, 44, 45, 46)),
    }
    if species not in defaults or len(sizes) != 67:
        raise AssetError(f"{area.title()} preview requires a stock 67-ball cat or dog skeleton")

    def integers(line: str, count: int, label: str) -> list[int]:
        values = numbers(line)
        if len(values) != count or any(not math.isfinite(v) or not v.is_integer() or
                                       not -(1 << 31) <= v < (1 << 31) for v in values):
            raise AssetError(f"Invalid [{label}]: expected {count} signed 32-bit integers")
        return list(map(int, values))

    label = f"{area.title()} Enlargement"
    rows = sections.get(f"{area} enlargement", [])
    if rows and len(rows) != 2:
        raise AssetError(f"{label} requires percentage and balance on two lines")
    percent, balance = [integers(row, 1, label)[0] for row in rows] if rows else [100, 0]
    members = set(defaults[species][1 if area == "head" else 2])
    body_areas = list(_BASE_BODY_AREAS[species])
    versions = sections.get("lnz version", [])
    if len(versions) > 1:
        raise AssetError("Invalid [LNZ Version]")
    version = integers(versions[0], 1, "LNZ Version")[0] if versions else 1
    groups = (
        ("body balls", False), ("right leg balls", False), ("left leg balls", False),
        ("right hand balls", False), ("left hand balls", False), ("right foot balls", False),
        ("left foot balls", False), ("head balls", True), ("right arm balls", False),
        ("left arm balls", False), ("right ear balls", True), ("left ear balls", True),
        ("tail balls", False), ("whisker balls", True), ("jowlz balls", True),
        ("right brow balls", True), ("left brow balls", True), ("extra balls", False),
        ("extra head balls", True),
    )
    if version > 1:
        for group, (name, is_head) in enumerate(groups, 1):
            rows = sections.get(name, [])
            if len(rows) > 512:
                raise AssetError("Body-area preview supports at most 512 entries per group")
            for row in rows:
                ball = integers(row, 1, name)[0]
                if not 0 <= ball < 512:
                    raise AssetError(f"Invalid [{name}] ball index")
                if ball < len(sizes):
                    # Original table 0x5aaa98 has an unnamed category at slot 16.
                    body_areas[ball] = group + (group >= 16)
                    included = is_head if area == "head" else name in (
                        "right hand balls", "left hand balls", "right foot balls", "left foot balls")
                    if included:
                        members.add(ball)
                    else:
                        members.discard(ball)
    for whisker in whisker_specs(sections, 512):
        target = whisker["end"]
        if target < len(sizes):
            body_areas[target] = 14
            if area == "head":
                members.add(target)
            else:
                members.discard(target)
    offsets = []
    for row in sections.get("ballz info", []):
        values = numbers(row)
        if len(values) < 6:
            raise AssetError(f"{area.title()} preview requires Ballz Info size offsets")
        offsets.append(integers(str(values[5]), 1, "Ballz Info size")[0])
    if len(offsets) != len(sizes) or any(type(size) is not int or not -32768 <= size <= 32767 for size in sizes):
        raise AssetError(f"{area.title()} preview requires matching BHD sizes and breed offsets")
    for row in size_override_specs(sections, len(sizes) + len(sections.get("add ball", []))):
        if row["ball"] < len(sizes):
            offsets[row["ball"]] = row["size"]
    return {"percent": percent, "balance": balance,
            **({"pivot": defaults[species][0], "bodyAreas": body_areas} if area == "head" else {}),
            "balls": sorted(members),
            "baseSizes": sizes, "sizeOffsets": offsets}


def head_specs(sections: dict[str, list[str]], species: str, sizes: list[int]) -> dict:
    return _enlargement_specs(sections, species, sizes, "head")


# Original 0x48afb0 copies these 67 signed DWORDs (8-byte records) into field74.
# Cat/dog tables: 0x5aab44 / 0x5aad5c. Named overrides: 0x48b100;
# whisker-end category 14 store: 0x46e834. No membership-derived area IDs.
_BASE_BODY_AREAS = {
    "cat": (3, 2, 1, 1, 15, 15, 1, 15, 12, 12, 11, 11, 10, 9, 8, 8, 5, 5, 5, 4, 4, 4, 5, 4,
            8, 3, 2, 8, 8, 15, 15, 15, 3, 2, 7, 6, 8, 15, 10, 9, 15, 7, 6, 13, 13, 13, 13, 13,
            13, 7, 7, 7, 6, 6, 6, 16, 16, 14, 14, 14, 14, 14, 14, 10, 9, 0, 0),
    "dog": (3, 18, 18, 18, 12, 12, 12, 10, 8, 5, 5, 5, 7, 5, 8, 15, 3, 15, 10, 3, 7, 7, 7, 10,
            2, 17, 17, 17, 11, 11, 11, 9, 8, 4, 4, 4, 6, 4, 8, 15, 2, 15, 9, 2, 6, 6, 6, 9,
            1, 1, 1, 15, 8, 15, 8, 15, 15, 13, 13, 13, 13, 13, 13, 16, 16, 0, 0),
}


def _key_ball_references(master: dict[str, list[str]], sections: dict[str, list[str]],
                         ball_count: int, slots: tuple[int, ...], label: str) -> list[int]:
    if type(ball_count) is not int or not 1 <= ball_count <= 256:
        raise AssetError(f"Native {label} requires 1 through 256 base balls")
    references = [-1] * len(slots)
    for source in (master, sections):
        if "key balls" not in source:
            continue
        references = [-1] * len(slots)
        rows = source["key balls"]
        for slot, row in enumerate(slots):
            if len(rows) <= row:
                continue
            values = numbers(rows[row])
            if (not values or not math.isfinite(values[0]) or not values[0].is_integer() or
                    not -(1 << 31) <= values[0] < ball_count):
                raise AssetError(f"Native {label} reference keys must be signed negative sentinels or base-ball indices")
            references[slot] = int(values[0])
    return references


def _lnz_integer_prefix(line: str) -> int:
    prefix = re.match(r"[+-]?[0-9]+", line.lstrip())
    if not prefix:
        return 0
    try:
        value = int(prefix[0])
    except ValueError as error:
        raise AssetError("LNZ integer outside signed 32-bit range") from error
    if not -(1 << 31) <= value < (1 << 31):
        raise AssetError("LNZ integer outside signed 32-bit range")
    return value


def shading_specs(master: dict[str, list[str]], sections: dict[str, list[str]], ball_count: int) -> dict:
    result = {"referenceBalls": _key_ball_references(master, sections, ball_count, (1, 8), "shading")}
    slope = sections.get("z shade slope") or master.get("z shade slope")
    if slope:
        result["contrast"] = _lnz_integer_prefix(slope[0])
    return result


def texture_rotation_locks(master: dict[str, list[str]], sections: dict[str, list[str]]) -> set[int]:
    lines = sections.get("no texture rotate", master.get("no texture rotate", []))
    locked = set()
    for index, line in enumerate(lines):
        ball = _lnz_integer_prefix(line)
        if index == 0 and ball == -1:
            return set(range(512))
        if not 0 <= ball < 512:
            raise AssetError("Invalid texture rotation ball index")
        locked.add(ball)
    return locked


def actor_tilt_specs(master: dict[str, list[str]], sections: dict[str, list[str]], ball_count: int) -> dict:
    return {"base": -7, "referenceBall": _key_ball_references(master, sections, ball_count, (1,), "actor tilt")[0]}


def depth_order_specs(master: dict[str, list[str]], sections: dict[str, list[str]], ball_count: int) -> dict:
    keys = _key_ball_references(master, sections, ball_count, (0, 3, 6, 4, 5), "depth ordering")
    return {"headBall": keys[0], "mouthBalls": keys[1:]}


def frame_composition_specs(master: dict[str, list[str]], sections: dict[str, list[str]], model: dict) -> dict:
    if model["species"] not in _BASE_BODY_AREAS or model["baseBallCount"] != 67:
        raise AssetError("Secondary frames require a stock cat/dog skeleton")
    roles = [-1, -1, -1]
    for source in (master, sections):
        if "key balls" not in source:
            continue
        roles = [-1, -1, -1]
        rows = source["key balls"]
        for slot in range(3):
            if len(rows) <= slot + 3:
                continue
            values = numbers(rows[slot + 3])
            if not values or not math.isfinite(values[0]) or not values[0].is_integer() or not -1 <= values[0] < 67:
                raise AssetError("Secondary frame jaw/tongue keys must be -1 or base-ball indices")
            roles[slot] = int(values[0])
    return {
        "maxSizeBalls": [i for i, area in enumerate(_BASE_BODY_AREAS[model["species"]]) if area == 16],
        "tongue": dict(zip(("jaw", "first", "second"), roles)) if all(role >= 0 for role in roles) else None,
    }


def head_rotation_specs(master: dict[str, list[str]], sections: dict[str, list[str]],
                        model: dict, head: dict) -> dict:
    if model["species"] not in _BASE_BODY_AREAS or model["baseBallCount"] != 67 or len(model["balls"]) > 512:
        raise AssetError("Head rotation requires a stock cat/dog skeleton and at most 512 balls")
    categories = list(_BASE_BODY_AREAS[model["species"]])
    pivot = None
    for source in (master, sections):
        if "key balls" not in source:
            continue
        rows = source["key balls"]
        pivot = None
        if len(rows) > 2:
            values = numbers(rows[2])
            if not values or not math.isfinite(values[0]) or not values[0].is_integer() or not -1 <= values[0] < 67:
                raise AssetError("Head rotation neck key ball must be -1 or a base-ball index")
            pivot = int(values[0]) if values[0] >= 0 else None
    for index, row in enumerate(sections.get("add ball", []), 67):
        values = numbers(row)
        if len(values) < 13 or not math.isfinite(values[11]) or not values[11].is_integer() or not 0 <= values[11] <= 20:
            raise AssetError("Added head membership requires a body area from 0 through 20")
        parent = model["balls"][index]["parent"]
        if type(parent) is not int or not 0 <= parent < index:
            raise AssetError("Added head membership requires an earlier parent ball")
        area = int(values[11])
        categories.append(area or categories[parent])
    # Added head-category balls inherit the last eligible neighbor visited in reverse line order.
    for index in range(67, len(categories)):
        if categories[index] != 8:
            continue
        area = 8
        for line in reversed(model["lines"]):
            if index not in (line["start"], line["end"]):
                continue
            other = line["end"] if line["start"] == index else line["start"]
            if categories[other] not in (1, 8):
                area = categories[other]
        categories[index] = area
    members = set(head["balls"])
    members.update(index for index in range(67, len(categories)) if categories[index] in (8, 11, 12, 14, 15, 16, 17, 18, 20))
    # The final added-ball initializer restores stored areas; whisker fixups update that storage.
    members.update(row["end"] for row in model["whiskers"])
    return {"pivot": pivot, "balls": sorted(members)}


def feet_specs(sections: dict[str, list[str]], species: str, sizes: list[int]) -> dict:
    return _enlargement_specs(sections, species, sizes, "feet")


def move_specs(sections: dict[str, list[str]], count: int) -> list[dict[str, int | list[int]]]:
    rows = sections.get("move", [])
    if type(count) is not int or not 1 <= count <= 256 or len(rows) > 512:
        raise AssetError("Move requires 1 to 256 base balls and at most 512 rules")
    result = []
    for line in rows:
        row = numbers(line)
        if len(row) not in (4, 5) or any(not math.isfinite(value) or not value.is_integer() for value in row):
            raise AssetError("Invalid [Move] row: expected four or five integers")
        target = int(row[0])
        reference = int(row[4]) if len(row) == 5 else target
        if not 0 <= target < count or not 0 <= reference < count:
            raise AssetError("Move target and reference must be base skeleton balls")
        offset = list(map(int, row[1:4]))
        if any(not -32768 <= value <= 32767 for value in offset):
            raise AssetError("Move preview supports signed 16-bit local offsets")
        result.append({"target": target, "reference": reference, "offset": offset})
    return result


def project_ball_specs(sections: dict[str, list[str]], count: int) -> list[dict[str, int]]:
    rows = sections.get("project ball", [])
    if type(count) is not int or not 1 <= count <= 512 or len(rows) > 512:
        raise AssetError("Project Ball requires 1 to 512 balls and at most 512 rules")
    result = []
    for line in rows:
        row = numbers(line)
        if len(row) != 3 or any(not math.isfinite(value) or not value.is_integer() for value in row):
            raise AssetError("Invalid [Project Ball] row: expected three integers")
        anchor, target, percent = map(int, row)
        if not 0 <= anchor < count or not 0 <= target < count:
            raise AssetError("Project Ball endpoint is outside the breed geometry")
        if not -(1 << 31) <= percent < (1 << 31):
            raise AssetError("Project Ball percentage must fit a signed 32-bit integer")
        result.append({"anchor": anchor, "target": target, "percent": percent})
    return result


def whisker_specs(sections: dict[str, list[str]], count: int) -> list[dict[str, int]]:
    rows = sections.get("whiskers", [])
    if type(count) is not int or not 1 <= count <= 512 or len(rows) > 16:
        raise AssetError("Whiskers require 1 to 512 balls and at most 16 connections")
    result = []
    for line in rows:
        row = numbers(line)
        if len(row) not in (2, 3) or any(not math.isfinite(value) or not value.is_integer() or
                                       not -(1 << 31) <= value < (1 << 31) for value in row):
            raise AssetError("Invalid [Whiskers] row: expected two or three signed integers")
        start, end = map(int, row[:2])
        if not 0 <= start < count or not 0 <= end < count:
            raise AssetError("Whisker endpoint is outside the breed geometry")
        if start == end:
            break
        result.append({"start": start, "end": end})
    return result


def added_anatomy_specs(
    sections: dict[str, list[str]], base_count: int, inherited: list[dict] | None = None,
) -> list[dict]:
    if type(base_count) is not int or not 1 <= base_count <= 256:
        raise AssetError("Age added balls require 1 to 256 base balls")
    if "add ball" not in sections and inherited is not None:
        result = [{**ball, "offset": list(ball["offset"])} for ball in inherited]
    else:
        rows = sections.get("add ball", [])
        if len(rows) + base_count > 512:
            raise AssetError("Age added balls support at most 512 total balls")
        result = []
        for index, line in enumerate(rows):
            row = numbers(line)
            if not 13 <= len(row) <= 15 or any(not math.isfinite(value) or not value.is_integer() or
                                               not -(1 << 31) <= value < (1 << 31) for value in row):
                raise AssetError("Age [Add Ball] requires 13 to 15 signed integers")
            parent, offset = int(row[0]), list(map(int, row[1:4]))
            if not 0 <= parent < base_count + index:
                raise AssetError("Age added-ball parent must be a base ball or an earlier added ball")
            if parent >= base_count:
                previous = result[parent - base_count]
                parent = previous["parent"]
                offset = [(value + previous["offset"][axis] + (1 << 31)) % (1 << 32) - (1 << 31)
                          for axis, value in enumerate(offset)]
            if any(not -32768 <= value <= 32767 for value in offset):
                raise AssetError("Age added-ball preview supports signed 16-bit flattened offsets")
            result.append({"parent": parent, "offset": offset, "fuzz": int(row[7]), "sizeValue": int(row[10])})
    for override in size_override_specs(sections, base_count + len(result)):
        if override["ball"] >= base_count:
            result[override["ball"] - base_count]["sizeValue"] = override["size"]
    return result


def _paint_numbers(line: str) -> list[float]:
    if not re.search(r"[\d.][eE]", line):
        return numbers(line)
    # Match the native double scanner's 27-byte limit for the three normals.
    if re.search(r"^\s*,|,\s*,", line):
        return []
    values = []
    for token in re.finditer(r"[^\s,]+", line):
        text = token[0]
        if 2 <= len(values) < 5:
            if len(text) >= 28 or not re.fullmatch(r"[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?", text):
                return []
        elif len(values) >= 12 or not re.fullmatch(r"[-+]?\d+", text):
            return []
        values.append(float(text))
    return values


def paintball_specs(sections: dict[str, list[str]], ball_count: int, colors: list[str]) -> list[dict]:
    rows = sections.get("paint ballz", [])
    if len(rows) > 512:
        raise AssetError("Paint Ballz exceeds the 512-marking preview limit")
    result = []

    def paint_color(value: int) -> str | None:
        if value == -1:
            return None
        resolved = _lnz_color_index(value)
        if not 0 <= value <= 255 or not 0 <= resolved < len(colors):
            raise AssetError("Paint Ballz color exceeds the breed palette")
        return colors[resolved]

    for line in rows:
        row = _paint_numbers(line)
        if len(row) not in (11, 12) or not all(math.isfinite(value) for value in row):
            raise AssetError("Paint Ballz requires 11 or 12 finite values per marking")
        if any(not row[i].is_integer() or not -(1 << 31) <= row[i] < (1 << 31)
               for i in (0, 1, *range(5, len(row)))):
            raise AssetError("Paint Ballz indices, size, materials and projection flag must be signed 32-bit integers")
        ball, percent = int(row[0]), int(row[1])
        if not 0 <= ball < ball_count or not 0 <= percent <= 100:
            raise AssetError("Paint Ballz requires an existing parent and size from 0 through 100 percent")
        length = math.hypot(*row[2:5])
        if length == 0 or not math.isfinite(length):
            raise AssetError("Paint Ballz direction must have a finite nonzero length")
        fill, edge, fuzz, outline, group, texture = map(int, row[5:11])
        if fill < 0 or texture < -1 or texture >= len(sections.get("texture list", [])):
            raise AssetError("Paint Ballz requires a palette fill and a valid texture index or -1")
        color, outline_color = paint_color(fill), paint_color(edge)
        result.append({
            "ball": ball, "sizePercent": percent, "direction": row[2:5],
            "colorIndex": fill, "color": color,
            "outlineColorIndex": edge, "outlineColor": None if outline in (-1, -3, -4) else outline_color,
            "fuzz": fuzz, "outline": outline, "colorGroup": group, "texture": texture,
            "project": bool(row[11]) if len(row) == 12 else True,
        })
    return result


def breed_geometry(
    sections: dict[str, list[str]], sizes: list[int],
    frames: list[list[list[int]]], colors: list[str],
) -> dict:
    def row_values(section: str, line: str, minimum: int) -> list[float]:
        row = numbers(line)
        if len(row) < minimum or not all(math.isfinite(value) for value in row):
            raise AssetError(f"Invalid [{section}] row: expected at least {minimum} finite values")
        return row

    def index(value: float, count: int, label: str) -> int:
        if not value.is_integer() or not 0 <= value < count:
            raise AssetError(f"Invalid {label} index {value} (count {count})")
        return int(value)

    def color(value: float, allow_none: bool = False) -> str | None:
        if allow_none and value == -1:
            return None
        resolved = _lnz_color_index(index(value, 256, "palette"))
        if resolved >= len(colors):
            raise AssetError("LNZ color exceeds the breed palette")
        return colors[resolved]

    rows = [row_values("Ballz Info", line, 8) for line in sections.get("ballz info", [])]
    if len(rows) != len(sizes):
        raise AssetError("Ballz Info count does not match the species skeleton")
    balls = []
    for size, row in zip(sizes, rows):
        balls.append({
            "radius": max(0, (size + row[5]) / 2),
            "color": color(row[0]), "colorIndex": _lnz_color_index(int(row[0])), "outlineColor": color(row[1], True),
            "fuzz": row[3], "outline": row[4], "texture": row[7],
            "visible": True, "omitted": False, "parent": None,
        })
    additions = []
    for line in sections.get("add ball", []):
        row = row_values("Add Ball", line, 13)
        parent = index(row[0], len(balls), "addball parent")
        reference = index(row[14], len(sizes), "size reference") if len(row) >= 15 and row[14] != -1 else None
        diameter = row[10] + (balls[reference]["radius"] * 2 if reference is not None else 0)
        if diameter < 0 and reference is None and row[10] != -1:
            raise AssetError("Negative addball diameter without a valid size reference")
        additions.append((parent, row[1:4]))
        balls.append({
            "radius": max(0, diameter / 2), "sizeValue": row[10],
            "color": color(row[4]), "colorIndex": _lnz_color_index(int(row[4])),
            "outlineColor": color(row[5], True), "fuzz": row[7],
            "outline": row[9], "texture": row[13] if len(row) >= 14 else -1,
            "visible": row[12] == 0, "omitted": False, "parent": parent, "offset": row[1:4],
            "addGroup": row[12], "sizeReference": reference,
        })
    for line in sections.get("omissions", []):
        row = row_values("Omissions", line, 1)
        ball = balls[index(row[0], len(balls), "omitted ball")]
        ball["visible"] = False
        ball["omitted"] = True
    if not any(ball["visible"] and ball["radius"] > 0 for ball in balls):
        raise AssetError("Breed has no visible geometry")
    points = [[list(map(float, point)) for point in frame] for frame in frames]
    if not points or any(len(frame) != len(sizes) for frame in points):
        raise AssetError("Animation frame does not match the species skeleton")
    for line in sections.get("move", []):
        row = row_values("Move", line, 4)
        ball_id = index(row[0], len(sizes), "moved base ball")
        for frame in points:
            for axis in range(3):
                frame[ball_id][axis] += row[axis + 1]
    # Hidden parent balls remain in the skeleton and still drive their attachments.
    for parent, offset in additions:
        for frame in points:
            frame.append([frame[parent][axis] + offset[axis] for axis in range(3)])
    before_rows = sections.get("draw linez before ballz", ["1"])
    before_values = numbers(before_rows[0]) if len(before_rows) == 1 else []
    if (len(before_values) != 1 or not math.isfinite(before_values[0]) or
            not before_values[0].is_integer() or not -(1 << 31) <= before_values[0] < (1 << 31)):
        raise AssetError("Invalid [Draw Linez Before Ballz]: expected one signed 32-bit integer")
    default_draw_after = before_values[0] == 0
    lines = []
    for line in sections.get("linez", []):
        row = row_values("Linez", line, 8)
        start = index(row[0], len(balls), "line start")
        end = index(row[1], len(balls), "line end")
        if min(row[6:8]) < 0:
            raise AssetError("Line thickness percentages cannot be negative")
        texture_ball = start if row[3] == -1 else end if row[3] == -2 else None
        draw_after = default_draw_after
        if len(row) > 9:
            if not row[9].is_integer() or not -(1 << 31) <= row[9] < (1 << 31):
                raise AssetError("Line draw-after override must be a signed 32-bit integer")
            if row[9] != -1:
                draw_after = row[9] != 0
        lines.append({
            "start": start, "end": end, "fuzz": row[2],
            "color": balls[texture_ball]["color"] if texture_ball is not None else color(row[3]),
            "textureBall": texture_ball, "colorIndex": _lnz_color_index(int(row[3])),
            "leftColor": color(row[4], True), "rightColor": color(row[5], True),
            "startWidth": row[6] / 100, "endWidth": row[7] / 100,
            "drawAfter": draw_after,
            "extra": row[8:],
        })
    whiskers = whisker_specs(sections, len(balls))
    for whisker in whiskers:
        balls[whisker["end"]]["whiskerTip"] = True
    return {"baseBallCount": len(sizes), "balls": balls, "lines": lines, "whiskers": whiskers, "frames": points,
            "paintballs": paintball_specs(sections, len(balls), colors)}


class AssetStore:
    def __init__(self, root: Path, *, command_file: Path | None = None):
        self.root = root.resolve()
        self.command_file = command_file if command_file is not None else self.root / "Petz 5.exe"
        self.resource_root = self.root / "Resource"
        self.breeds: dict[str, tuple[str, Path]] = {}
        self.scenes: dict[str, Path] = {}
        for species, folder, suffix in (("cat", "Catz", ".cat"), ("dog", "Dogz", ".dog")):
            paths = sorted((self.resource_root / folder).glob(f"*{suffix}"))
            for path in paths:
                key = sha256(path.name.lower().encode()).hexdigest()[:16]
                self.breeds[f"{species}-{key}"] = (species, path)
        for path in sorted((self.resource_root / "Area").glob("*.env")):
            key = sha256(path.name.lower().encode()).hexdigest()[:16]
            self.scenes[f"scene-{key}"] = path
        if not self.breeds or not self.scenes:
            raise AssetError(f"No installed breeds/scenes found under {self.resource_root}")

    @staticmethod
    @lru_cache(maxsize=6)
    def pe(path: Path) -> PeFile:
        return PeFile(path)

    def foot_sprite(self, code: str) -> dict:
        if code not in ("C1", "D1", "G1", "S1", "W1"):
            raise AssetError("Unsupported native foot sprite code")
        resource = f"FOOT_{code}"
        data = self.pe(self.resource_root / "Petz 5 Rez.dll").get("SPR", resource)
        return {"code": code, "resource": resource, **decode_foot_sprite(data)}

    def catalog(self) -> dict:
        return {
            "breeds": [{"id": key, "species": species, "name": path.stem}
                       for key, (species, path) in self.breeds.items()],
            "scenes": [{"id": key, "name": path.stem} for key, path in self.scenes.items()],
            "capabilities": {
                "nativeBrowserRendering": True, "originalAI": False,
                "originalPetSaves": False, "breedRendering": "approximate",
            },
        }

    def breed_definition(self, breed_id: str, *, variation_seed: int | None = None) -> tuple[Resource, dict[str, list[str]]]:
        _, path = self.breeds[breed_id]
        breed = self.pe(path)
        candidates = [r for r in breed.resources if r.kind == "LNZ"]
        definitions = [(r, lnz_sections(breed.get(r.kind, r.name), variation_seed=variation_seed)) for r in candidates]
        main = [(r, sections) for r, sections in definitions if "ballz info" in sections]
        if not main:
            raise AssetError(f"{path.name} has no supported adult Ballz Info definition")
        resource, sections = main[0]
        if variation_seed is not None:
            plain = lnz_sections(breed.get(resource.kind, resource.name))
            if sections.get("texture list", []) != plain.get("texture list", []):
                raise AssetError("Seeded breed definitions require an unchanged Texture List")
        return resource, sections

    def breed_palette(self, breed_id: str) -> list[str]:
        _, path = self.breeds[breed_id]
        breed = self.pe(path)
        for portrait in (r for r in breed.resources if r.kind == "BMP"):
            image = bitmap(breed.get("BMP", portrait.name))
            if unpack(image, "<H", 28)[0] == 8:
                return palette(image)
        raise AssetError(f"No supported breed palette in {path.name}")

    def _age_definitions(self, breed_id: str, *, variation_seed: int | None = None) -> tuple[dict, dict[str, list[str]], dict[str, list[str]]]:
        species, path = self.breeds[breed_id]
        adult, sections = self.breed_definition(breed_id, variation_seed=variation_seed)
        names = sections.get("little one", [])
        if len(names) != 1:
            raise AssetError("Age scales require one LNZ resource in [Little one]")
        juvenile_path = PureWindowsPath(names[0])
        if (juvenile_path.drive or ".." in juvenile_path.parts or
                not re.fullmatch(r"[A-Za-z0-9_-]+\.lnz", juvenile_path.name, re.IGNORECASE)):
            raise AssetError("Age scales require a local LNZ resource name or virtual path")
        juvenile_name = juvenile_path.stem.upper()
        juvenile = lnz_sections(self.pe(path).get("LNZ", juvenile_name), variation_seed=variation_seed)
        parents = juvenile.get("default linez file", [])
        if (len(parents) != 1 or PureWindowsPath(parents[0]).suffix.lower() != ".lnz" or
                PureWindowsPath(parents[0]).stem.upper() != adult.name.upper()):
            raise AssetError("Age scales require the juvenile definition to inherit the selected adult")
        adult_scales = default_scale_specs(sections)
        juvenile_scales = default_scale_specs(juvenile) if juvenile.get("default scales") else dict(adult_scales)
        metadata = {"breed": path.stem, "species": species, "scope": "scales-only",
                    "adult": adult_scales, "juvenile": juvenile_scales,
                    "source": {"container": path.name, "adult": adult.name, "juvenile": juvenile_name}}
        if variation_seed is not None:
            metadata["source"]["variationSeed"] = variation_seed
        return metadata, sections, juvenile

    def age_scales(self, breed_id: str, *, variation_seed: int | None = None) -> dict:
        return self._age_definitions(breed_id, variation_seed=variation_seed)[0]

    def _with_master_whiskers(self, species: str, sections: dict[str, list[str]], *,
                              variation_seed: int | None = None) -> dict[str, list[str]]:
        if "whiskers" in sections or not sections.get("default linez file"):
            return sections
        parents = sections["default linez file"]
        parent = PureWindowsPath(parents[0])
        if (len(parents) != 1 or parent.drive or ".." in parent.parts or parent.suffix.lower() != ".lnz" or
                parent.stem.upper() != f"{species.upper()}MASTER"):
            raise AssetError("Whisker inheritance requires the local species master definition")
        rez_name = "Catz 5 Rez.dll" if species == "cat" else "Dogz 5 Rez.dll"
        master = lnz_sections(self.pe(self.resource_root / rez_name).get("LNZ", parent.stem.upper()),
                              variation_seed=variation_seed)
        return {**sections, "whiskers": master.get("whiskers", [])}

    def age_anatomy(self, breed_id: str, *, variation_seed: int | None = None) -> dict:
        metadata, adult, juvenile = self._age_definitions(breed_id, variation_seed=variation_seed)
        if juvenile.get("ballz info"):
            raise AssetError("Partial age anatomy does not support juvenile Ballz Info replacement")
        species = metadata["species"]
        adult = self._with_master_whiskers(species, adult, variation_seed=variation_seed)
        rez_name = "Catz 5 Rez.dll" if species == "cat" else "Dogz 5 Rez.dll"
        sizes, _ = animation_directory(self.pe(self.resource_root / rez_name).get("BHD", species.upper()))
        adult_added = added_anatomy_specs(adult, len(sizes))
        juvenile_added = added_anatomy_specs(juvenile, len(sizes), adult_added)
        overrides = size_override_specs(juvenile, len(sizes) + len(juvenile_added))
        inherited = dict(adult)
        for name in ("body extension", "face extension", "ear extension", "leg extension",
                     "head enlargement", "feet enlargement"):
            if juvenile.get(name):
                inherited[name] = juvenile[name]
        for name in ("move", "thin/fat", "project ball"):
            if name in juvenile:
                inherited[name] = juvenile[name]
        inherited["ball size override"] = [*adult.get("ball size override", []),
                                           *(f'{row["ball"]},{row["size"]}' for row in overrides if row["ball"] < len(sizes))]
        ball_count = len(sizes) + len(adult.get("add ball", []))

        return {**metadata, "scope": "partial-anatomy",
                "anatomy": {
                    "adult": self._anatomy_parameters(adult, species, sizes, ball_count, adult_added),
                    "juvenile": self._anatomy_parameters(inherited, species, sizes, ball_count, juvenile_added)},
                "addedSizeOverrides": sum(row["ball"] >= len(sizes) for row in overrides)}

    @staticmethod
    def _anatomy_parameters(sections: dict[str, list[str]], species: str, sizes: list[int],
                            ball_count: int, added: list[dict]) -> dict:
        head = head_specs(sections, species, sizes)
        feet = feet_specs(sections, species, sizes)
        return {"extensions": extension_specs(sections), "legs": leg_extension_specs(sections),
                "ears": ear_extension_specs(sections),
                "head": {key: head[key] for key in ("percent", "balance")},
                "feet": {key: feet[key] for key in ("percent", "balance")},
                "sizeOffsets": head["sizeOffsets"], "moves": move_specs(sections, len(sizes)),
                "thinFat": thin_fat_specs(sections, ball_count),
                "projections": project_ball_specs(sections, ball_count), "added": added}

    def model(self, breed_id: str, animation: int = 0, *, frame_ids: list[int] | None = None,
              variation_seed: int | None = None) -> dict:
        resource, sections = self.breed_definition(breed_id, variation_seed=variation_seed)
        return self._definition_model(breed_id, resource.name, sections, animation, frame_ids=frame_ids,
                                      variation_seed=variation_seed)

    def _definition_model(self, breed_id: str, definition: str, sections: dict[str, list[str]],
                          animation: int, *, frame_ids: list[int] | None = None,
                          variation_seed: int | None = None) -> dict:
        species, path = self.breeds[breed_id]
        sections = self._with_master_whiskers(species, sections, variation_seed=variation_seed)
        rez_name = "Catz 5 Rez.dll" if species == "cat" else "Dogz 5 Rez.dll"
        base = self.pe(self.resource_root / rez_name)
        sizes, animations = animation_directory(base.get("BHD", species.upper()))
        if not 0 <= animation < len(animations):
            raise AssetError(f"Animation must be between 0 and {len(animations) - 1}")
        if frame_ids is None:
            frames = animation_frames(
                base.get("BDT", f"{species.upper()}{animation}"), animations[animation], len(sizes)
            )
        else:
            if not frame_ids or len(frame_ids) > MAX_FRAME_TRACE:
                raise AssetError(f"Frame trace must contain 1 to {MAX_FRAME_TRACE} frames")
            ends = []
            total = 0
            for offsets in animations:
                total += len(offsets)
                ends.append(total)
            decoded: dict[int, list[list[list[int]]]] = {}
            frames = []
            for frame_id in frame_ids:
                if type(frame_id) is not int or not 0 <= frame_id < total:
                    raise AssetError(f"Frame {frame_id} is outside the base species BHD; additional breed frames are not supported")
                animation_id = bisect_right(ends, frame_id)
                if animation_id not in decoded:
                    decoded[animation_id] = animation_frames(
                        base.get("BDT", f"{species.upper()}{animation_id}"),
                        animations[animation_id], len(sizes),
                    )
                first = ends[animation_id - 1] if animation_id else 0
                frames.append(decoded[animation_id][frame_id - first])
        colors = self.breed_palette(breed_id)
        geometry = breed_geometry(sections, sizes, frames, colors)
        master = lnz_sections(base.get("LNZ", f"{species.upper()}MASTER"), variation_seed=variation_seed)
        return {
            **geometry, "geometryVersion": 2, "breed": path.stem, "species": species,
            "defaultGlueBall": default_glue_ball(master, sections, len(sizes)),
            "frameHeadings": [frame_alignment(frame, species) for frame in frames],
            "animation": animation if frame_ids is None else None, "animationCount": len(animations),
            "frameIds": frame_ids,
            "source": {"breed": path.name, "lnz": definition, "skeleton": rez_name,
                       **({"variationSeed": variation_seed} if variation_seed is not None else {})},
            "limitations": [
                "Added balls follow their parents with fixed XYZ offsets; animated local-axis rotation is not yet reconstructed.",
                "Textures, fuzz, paintballs, Project Ball, breed scaling and exact depth/outline rules are not implemented.",
                ("LNZ random variations are skipped. " if variation_seed is None else
                 "LNZ variations use an explicit seed; its origin is not verified by this API, and full inheritance is not reconstructed. ") +
                "Line draw-before/after flags are applied; ninth-field outlines require the opt-in native surface preview. Other extras are retained but not interpreted.",
                "Nonzero add groups are hidden; their original activation behavior is not implemented.",
                "Non-positive diameter markers stay zero-sized; dynamic tongue sizes are not yet reconstructed.",
                "Whiskers use inherited connections and tip colors; tip circles are suppressed. Canvas strokes omit native random twitch.",
                "Original animation frames are decoded, but original animation selection and AI are not implemented.",
            ],
        }

    def scene(self, scene_id: str) -> bytes:
        path = self.scenes[scene_id]
        pe = self.pe(path)
        backgrounds = [r for r in pe.resources if r.kind == "BMP" and not r.name.startswith("ICON")]
        if not backgrounds:
            raise AssetError(f"No bitmap background in {path.name}")
        expected = re.sub(r"[^A-Z0-9]", "", path.stem.upper())
        resource = next((r for r in backgrounds if r.name == expected), None)
        if resource is None:
            resource = max(backgrounds, key=lambda r: r.size)
        return bitmap(pe.get(resource.kind, resource.name))

    def texture_model(self, breed_id: str, animation: int, *, variation_seed: int | None = None) -> dict:
        model = self.model(breed_id, animation, variation_seed=variation_seed)
        _, sections = self.breed_definition(breed_id, variation_seed=variation_seed)
        return self._texture_model(model, sections, animation, self.breed_palette(breed_id),
                                    variation_seed=variation_seed)

    def _texture_model(self, model: dict, sections: dict[str, list[str]], animation: int, colors: list[str], *,
                       variation_seed: int | None = None) -> dict:
        sections = self._with_master_whiskers(model["species"], sections, variation_seed=variation_seed)
        count = model["baseBallCount"]
        species = model["species"].upper()
        pe = self.pe(self.resource_root / model["source"]["skeleton"])
        master = lnz_sections(pe.get("LNZ", f"{species}MASTER"), variation_seed=variation_seed)
        sizes, animations = animation_directory(pe.get("BHD", species))
        frame_ids = model["frameIds"]
        selections = [(animation, index) for index in range(len(animations[animation]))]
        if frame_ids is not None:
            directory = [(index, frame) for index, offsets in enumerate(animations) for frame in range(len(offsets))]
            selections = [directory[frame_id] for frame_id in frame_ids]
            resource_frame_ids = list(frame_ids)
        else:
            first = sum(len(offsets) for offsets in animations[:animation])
            resource_frame_ids = list(range(first, first + len(selections)))
        decoded = {}
        for index in dict.fromkeys(index for index, _ in selections):
            data = pe.get("BDT", f"{species}{index}")
            offsets = animations[index]
            decoded[index] = (
                animation_frames(data, offsets, count),
                [[list(unpack(data, "<3b", offset + 14 + ball * 10 + 6))
                  for ball in range(count)] for offset in offsets],
                animation_size_changes(data, offsets, count),
                [unpack(data, "<H", offset + 12)[0] for offset in offsets],
            )
        raw_frames = [decoded[index][0][frame] for index, frame in selections]
        rotations = [decoded[index][1][frame] for index, frame in selections]
        changes = [decoded[index][2][frame] for index, frame in selections]
        head = head_specs(sections, model["species"], sizes)
        overrides = size_override_specs(sections, len(model["balls"]))
        balls = model["balls"]
        locked = texture_rotation_locks(master, sections)
        if overrides or locked:
            balls = [dict(ball) for ball in balls]
            for index in locked:
                if index < len(balls):
                    balls[index]["noTextureRotate"] = True
        if overrides:
            for row in overrides:
                ball = row["ball"]
                if ball < count:
                    diameter = (sizes[ball] + row["size"] + (1 << 31)) % (1 << 32) - (1 << 31)
                    balls[ball]["radius"] = max(0, diameter / 2)
                else:
                    balls[ball]["sizeValue"] = row["size"]
            for ball in balls[count:]:
                reference = ball["sizeReference"]
                ball["radius"] = max(0, ball["sizeValue"] / 2 +
                                     (balls[reference]["radius"] if reference is not None else 0))
        def split_connections(rows):
            base, added, positions = [], [], []
            for index, row in enumerate(rows):
                if row["start"] < count and row["end"] < count:
                    base.append(row)
                else:
                    added.append(row)
                    positions.append(index)
            return base, added, positions if positions and positions[0] < len(base) else None

        lines, added_lines, line_positions = split_connections(model["lines"])
        whiskers, added_whiskers, whisker_positions = split_connections(model["whiskers"])
        return {**model, "palette": colors, "balls": balls[:count],
                "lines": lines,
                "whiskers": whiskers,
                "paintballs": [row for row in model.get("paintballs", []) if row["ball"] < count],
                "frames": [frame[:count] for frame in model["frames"]], "frameRotations": rotations,
                "rawFrames": raw_frames, "resourceFrameIds": resource_frame_ids,
                "frameFlags": [decoded[index][3][frame] for index, frame in selections],
                "extensions": extension_specs(sections),
                "legs": leg_extension_specs(sections),
                "head": head,
                "headRotation": head_rotation_specs(master, sections, model, head),
                "frameComposition": frame_composition_specs(master, sections, model),
                "shading": shading_specs(master, sections, count),
                "actorTilt": actor_tilt_specs(master, sections, count),
                "depthOrder": depth_order_specs(master, sections, count),
                "eyes": eye_specs(master, sections, balls[:count], colors),
                "ears": ear_extension_specs(sections),
                "feet": feet_specs(sections, model["species"], sizes),
                "scales": default_scale_specs(sections),
                "sizing": {
                    "baseSizes": sizes, "sizeOffsets": head["sizeOffsets"],
                    "drawSmallBalls": draw_small_balls(sections),
                    "overrides": overrides,
                    "thinFat": thin_fat_specs(sections, len(model["balls"])),
                    "changes": changes,
                },
                "moves": move_specs(sections, count),
                "projections": project_ball_specs(sections, len(model["balls"])),
                "attachments": {
                    "balls": balls[count:],
                    "lines": added_lines,
                    **({"linePositions": line_positions} if line_positions else {}),
                    "whiskers": added_whiskers,
                    **({"whiskerPositions": whisker_positions} if whisker_positions else {}),
                    "paintballs": [row for row in model.get("paintballs", []) if row["ball"] >= count],
                },
                "limitations": [
                    "Experimental base skeleton only; all added balls and their connecting lines are excluded.",
                    ("Breed colors, radii and unconditional moves use the prototype geometry decoder."
                     if variation_seed is None else
                     "Breed colors, radii and selected moves use the prototype geometry decoder. LNZ variations use an explicit seed; its origin is not verified by this API, and full inheritance is not reconstructed."),
                    *([f"Ball Size Override: {len(overrides)} rows replace base breed offsets or added own sizes; "
                       "BHD sizes are unchanged. Native frame sizing is required for exact radius arithmetic."] if overrides else []),
                    "Texture orientation uses raw species frames with neutral actor/head transforms.",
                    "Depth sorting, line fills and preview sizing are approximate. Native ball coverage/fuzz requires sizing and the surface pass; paintballs are unsupported.",
                ]}

    def individual_model(self, breed_id: str, adult_text: str, juvenile_text: str, animation: int = 0,
                         *, frame_ids: list[int] | None = None) -> tuple[dict, list[str]]:
        if frame_ids is not None and (not isinstance(frame_ids, list) or not 1 <= len(frame_ids) <= 256):
            raise AssetError("Individual frame trace must contain 1 to 256 frames")
        species, _ = self.breeds[breed_id]
        definitions = []
        for label, text in (("adult", adult_text), ("juvenile", juvenile_text)):
            if not isinstance(text, str) or not text or len(text) > 262144 or "\0" in text:
                raise AssetError(f"Individual {label} LNZ must contain 1 to 262144 characters without NUL")
            try:
                data = text.encode("cp1252")
            except UnicodeEncodeError as exc:
                raise AssetError(f"Individual {label} LNZ is not Windows-1252 text") from exc
            if any(line.split(";", 1)[0].strip().startswith("#") for line in text.splitlines()):
                raise AssetError("Individual preview requires resolved LNZ, without random variation blocks")
            sections = lnz_sections(data)
            if sections.get("default linez file"):
                raise AssetError("Individual preview requires complete embedded definitions, not file inheritance")
            if sections.get("species") != ["1" if species == "cat" else "2"]:
                raise AssetError("Saved LNZ species does not match the selected resource breed")
            if len(sections.get("add ball", [])) + len(sections.get("ballz info", [])) > 512:
                raise AssetError("Individual preview supports at most 512 balls")
            definitions.append(sections)
        adult, juvenile = definitions
        model = self._texture_model(
            self._definition_model(breed_id, "saved-adult", adult, animation, frame_ids=frame_ids),
            adult, animation, self.breed_palette(breed_id))
        sizes = model["sizing"]["baseSizes"]
        # Saved juvenile LNZ is complete; unlike stock partial definitions its
        # Ballz Info supplies its own size offsets rather than adult inheritance.
        child = breed_geometry(juvenile, sizes, [model["rawFrames"][0]], self.breed_palette(breed_id))
        adult_added = added_anatomy_specs(adult, len(sizes))
        juvenile_added = added_anatomy_specs(juvenile, len(sizes))
        count = len(sizes) + len(adult_added)
        model["ageScales"] = {
            "scope": "partial-anatomy",
            "adult": default_scale_specs(adult), "juvenile": default_scale_specs(juvenile),
            "anatomy": {
                "adult": self._anatomy_parameters(adult, species, sizes, count, adult_added),
                "juvenile": self._anatomy_parameters(juvenile, species, sizes,
                                                   len(sizes) + len(juvenile_added), juvenile_added)},
        }
        coat = model["ageScales"]["anatomy"]["juvenile"]
        coat["baseFuzz"] = [ball["fuzz"] for ball in child["balls"][:len(sizes)]]
        coat["paintballs"] = [{key: mark[key] for key in ("ball", "sizePercent", "direction", "fuzz")}
                              for mark in child["paintballs"]]
        model["source"]["appearance"] = "individual-saved-lnz"
        return model, adult.get("texture list", [])

    def individual_raw_resources(self, breed_id: str, resource_frame_ids: list[int]) -> dict:
        directory = self.raw_frame_directory(breed_id)
        _, animations = animation_directory(b64decode(directory["encoded"]))
        ends = []
        total = 0
        for offsets in animations:
            total += len(offsets)
            ends.append(total)
        groups = {}
        for frame_id in resource_frame_ids:
            if type(frame_id) is not int or not 0 <= frame_id < total:
                raise AssetError("Frame is outside the base species BHD")
            group = bisect_right(ends, frame_id)
            if group not in groups:
                groups[group] = self.raw_frame_data(breed_id, group)
        return {"directory": directory, "groups": list(groups.values())}

    def raw_frame_directory(self, breed_id: str) -> dict:
        species, _ = self.breeds[breed_id]
        name = "Catz 5 Rez.dll" if species == "cat" else "Dogz 5 Rez.dll"
        data = self.pe(self.resource_root / name).get("BHD", species.upper())
        if len(data) > 1024 * 1024:
            raise AssetError("Raw frame directory exceeds the 1 MiB inspection limit")
        sizes, animations = animation_directory(data)
        return {"species": species, "ballCount": len(sizes), "groupCount": len(animations),
                "frameCount": sum(map(len, animations)), "encoded": b64encode(data).decode("ascii"),
                "sha256": sha256(data).hexdigest(), "source": {"container": name, "resource": species.upper()}}

    def raw_frame_data(self, breed_id: str, animation: int) -> dict:
        species, _ = self.breeds[breed_id]
        name = "Catz 5 Rez.dll" if species == "cat" else "Dogz 5 Rez.dll"
        pe = self.pe(self.resource_root / name)
        sizes, animations = animation_directory(pe.get("BHD", species.upper()))
        if type(animation) is not int or not 0 <= animation < len(animations):
            raise AssetError("Animation is outside the base species BHD")
        offsets = animations[animation]
        if len(offsets) > MAX_FRAME_TRACE:
            raise AssetError("Raw animation exceeds the frame inspection limit")
        resource = f"{species.upper()}{animation}"
        data = pe.get("BDT", resource)
        if len(data) > 16 * 1024 * 1024:
            raise AssetError("Raw animation exceeds the 16 MiB inspection limit")
        animation_frames(data, offsets, len(sizes))
        return {"species": species, "animation": animation, "ballCount": len(sizes),
                "frameOffsets": offsets, "encoded": b64encode(data).decode("ascii"),
                "sha256": sha256(data).hexdigest(), "source": {"container": name, "resource": resource}}

    def orientation(self, breed_id: str, animation: int, ball: int) -> dict:
        species, path = self.breeds[breed_id]
        name = "Catz 5 Rez.dll" if species == "cat" else "Dogz 5 Rez.dll"
        pe = self.pe(self.resource_root / name)
        sizes, animations = animation_directory(pe.get("BHD", species.upper()))
        if type(animation) is not int or not 0 <= animation < len(animations):
            raise AssetError("Animation is outside the base species BHD")
        if type(ball) is not int or not 0 <= ball < len(sizes):
            raise AssetError("Raw orientation requires a base skeleton ball")
        offsets = animations[animation]
        data = pe.get("BDT", f"{species.upper()}{animation}")
        # Reuse the frame decoder's header, point-bound and version validation.
        animation_frames(data, offsets, len(sizes))
        rotations, trailing = [], []
        for offset in offsets:
            a, b, c, unknown = unpack(data, "<3bB", offset + 14 + ball * 10 + 6)
            rotations.append([a, b, c])
            trailing.append(unknown)
        return {"breed": path.stem, "ball": ball, "animation": animation,
                "animationCount": len(animations), "rotations": rotations, "trailingBytes": trailing,
                "source": {"container": name, "resource": f"{species.upper()}{animation}",
                           "pointStride": 10, "rotationOffset": 6},
                "limitations": [
                    "Raw base-species rotations only; species modifications, actor/head transforms and added balls are excluded.",
                    "The fourth point byte is retained without assigning an unverified meaning.",
                ]}
