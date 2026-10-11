"""Parse PE resources as data; never load or execute the original libraries."""

from __future__ import annotations

from bisect import bisect_right
from dataclasses import dataclass
from functools import lru_cache
from hashlib import sha256
import math
from pathlib import Path
import re
import struct

MAX_FRAME_TRACE = 4096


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


def lnz_sections(data: bytes) -> dict[str, list[str]]:
    sections: dict[str, list[str]] = {}
    current: list[str] | None = None
    in_variation = False
    try:
        text = data.decode("cp1252")
    except UnicodeDecodeError as exc:
        raise AssetError("LNZ contains invalid Windows-1252 text") from exc
    for raw in text.splitlines():
        line = raw.split(";", 1)[0].strip()
        if not line:
            continue
        header = re.match(r"^\[([^]]+)]", line)
        if header:
            current = sections.setdefault(header[1].lower(), [])
            in_variation = False
        elif line == "##":
            in_variation = False
        elif line.startswith("#"):
            in_variation = True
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
        return colors[index(value, len(colors), "palette")]

    rows = [row_values("Ballz Info", line, 8) for line in sections.get("ballz info", [])]
    if len(rows) != len(sizes):
        raise AssetError("Ballz Info count does not match the species skeleton")
    balls = []
    for size, row in zip(sizes, rows):
        balls.append({
            "radius": max(0, (size + row[5]) / 2),
            "color": color(row[0]), "outlineColor": color(row[1], True),
            "fuzz": row[3], "outline": row[4], "texture": row[7],
            "visible": True, "parent": None,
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
            "radius": max(0, diameter / 2), "sizeValue": row[10], "color": color(row[4]),
            "outlineColor": color(row[5], True), "fuzz": row[7],
            "outline": row[9], "texture": row[13] if len(row) >= 14 else -1,
            "visible": row[12] == 0, "parent": parent, "offset": row[1:4],
            "addGroup": row[12], "sizeReference": reference,
        })
    for line in sections.get("omissions", []):
        row = row_values("Omissions", line, 1)
        balls[index(row[0], len(balls), "omitted ball")]["visible"] = False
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
    lines = []
    for line in sections.get("linez", []):
        row = row_values("Linez", line, 8)
        start = index(row[0], len(balls), "line start")
        end = index(row[1], len(balls), "line end")
        if min(row[6:8]) < 0:
            raise AssetError("Line thickness percentages cannot be negative")
        lines.append({
            "start": start, "end": end, "fuzz": row[2],
            "color": balls[start]["color"] if row[3] == -1 else color(row[3]),
            "leftColor": color(row[4], True), "rightColor": color(row[5], True),
            "startWidth": row[6] / 100, "endWidth": row[7] / 100,
            "extra": row[8:],
        })
    return {"baseBallCount": len(sizes), "balls": balls, "lines": lines, "frames": points}


class AssetStore:
    def __init__(self, root: Path):
        self.root = root.resolve()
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

    def model(self, breed_id: str, animation: int = 0, *, frame_ids: list[int] | None = None) -> dict:
        species, path = self.breeds[breed_id]
        breed = self.pe(path)
        candidates = [r for r in breed.resources if r.kind == "LNZ"]
        definitions = [(r, lnz_sections(breed.get(r.kind, r.name))) for r in candidates]
        main = [(r, sections) for r, sections in definitions if "ballz info" in sections]
        if not main:
            raise AssetError(f"{path.name} has no supported adult Ballz Info definition")
        resource, sections = main[0]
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
        portraits = [r for r in breed.resources if r.kind == "BMP"]
        colors = None
        for portrait in portraits:
            image = bitmap(breed.get("BMP", portrait.name))
            if unpack(image, "<H", 28)[0] == 8:
                colors = palette(image)
                break
        if colors is None:
            raise AssetError(f"No supported breed palette in {path.name}")
        geometry = breed_geometry(sections, sizes, frames, colors)
        return {
            **geometry, "geometryVersion": 2, "breed": path.stem, "species": species,
            "animation": animation if frame_ids is None else None, "animationCount": len(animations),
            "frameIds": frame_ids,
            "source": {"breed": path.name, "lnz": resource.name, "skeleton": rez_name},
            "limitations": [
                "Added balls follow their parents with fixed XYZ offsets; animated local-axis rotation is not yet reconstructed.",
                "Textures, fuzz, paintballs, Project Ball, breed scaling and exact depth/outline rules are not implemented.",
                "LNZ random variations are skipped. Extra Linez fields are retained but not interpreted.",
                "Nonzero add groups are hidden; their original activation behavior is not implemented.",
                "Non-positive diameter markers stay zero-sized; dynamic tongue sizes are not yet reconstructed.",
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
