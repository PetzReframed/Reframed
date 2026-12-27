"""Project the CU eye attachments at one native TearsWellUp level."""

from ctypes import c_int8, c_int16, c_int32
from dataclasses import dataclass
from functools import lru_cache
import math

from server.petz.assets import AssetError, numbers


@lru_cache(maxsize=256)
def rotation_coefficients(angle: int) -> tuple[int, int]:
    radians = angle * math.tau / 256

    def coefficient(value):
        return int(math.copysign(math.floor(abs(value) * 256 + 0.5), value))

    return coefficient(math.cos(radians)), coefficient(math.sin(radians))


def rotate_pair(a: int, b: int, trig: tuple[int, int]) -> tuple[int, int]:
    cosine, sine = trig
    if (cosine, sine) == (256, 0):
        return a, b
    return (c_int32(a * cosine + b * sine).value >> 8,
            c_int32(b * cosine - a * sine).value >> 8)


def offset_position(position, words, offset) -> tuple[int, int, int]:
    word1, word2 = words
    x, y, z = offset
    x, z = rotate_pair(x, z, rotation_coefficients(c_int8(word1 >> 8).value))
    x, y = rotate_pair(x, y, rotation_coefficients(c_int8(word2).value))
    y, z = rotate_pair(y, z, rotation_coefficients(c_int8(word1).value))
    return tuple(c_int16(center + delta).value for center, delta in zip(position, (x, y, z)))


def attached_position(parent: dict, offset: tuple[int, int, int]) -> tuple[int, int, int]:
    return offset_position(parent["position"], parent["words"], offset)


def turned_head(point, turn: tuple[int, int, int], pivot=(0, 0, 0)) -> tuple[int, int, int]:
    """A point of the baby's head where the head's turn puts it (XBallz::DoBodypartRotation, VA 0x486dc0): turned about
    `pivot` by `turn`, the head's yaw, its nod and its tilt to the side in 256ths of a turn, the tilt first, in X and Y,
    then the nod, in Y and Z, and then the yaw, in X and Z. GetCartesianCoordinates turns each ball of the head about
    the neck before it scales it and keeps its place as signed shorts."""
    yaw, nod, side = map(rotation_coefficients, turn)
    x, y, z = (value - center for value, center in zip(point, pivot))
    x, y = rotate_pair(x, y, side)
    y, z = rotate_pair(y, z, nod)
    x, z = rotate_pair(x, z, yaw)
    return tuple(c_int16(value + center).value for value, center in zip((x, y, z), pivot))


# XBallz::XBallz gives every ball model, the baby's and each 3D toy's, the after-tilt base -7 (VA 0x4839a6).
AFTER_TILT_BASE = -7


def after_tilt(yaw: int, facer_words=None) -> int:
    """The tilt XBallz::CalcAfterTilt gives a ball model turned by `yaw`, both in 256ths of a turn (VA 0x486fa7):
    the base less a tenth of the turn's distance from a quarter turn either way, -13 unturned. With the frame record
    words of the facer, key ball 12, the heading of (0, 0, 100) turned by its frame angles adds to the turn first.
    GetCartesianCoordinates keeps the tilt in the ball state (VA 0x4883fa-0x488402) and turns every point by it in Y
    and Z after the sprite's turn and roll (VA 0x4885d6-0x48860d), as tools/babyz/pose_preview.py entry_point and
    tools/babyz/milk_materials.py resting_milk_points do."""
    angle = yaw
    if facer_words is not None:
        x, _, z = offset_position((0, 0, 0), facer_words, (0, 0, 100))
        if x or z:
            heading = math.atan2(x, z) * 256 / math.tau
            angle += int(math.copysign(math.floor(abs(heading) + 0.5), heading))
    # NormalizeAngleFunc keeps the angle from -128 to 128 (VA 0x4f8c16).
    while angle < -128:
        angle += 256
    while angle > 128:
        angle -= 256
    return AFTER_TILT_BASE - abs(64 - angle if angle > 0 else angle + 64) // 10


@dataclass(frozen=True)
class AttachedBall:
    index: int
    parent: int
    offset: tuple[int, int, int]
    diameter: int
    fill: str
    size_reference: int = -1
    # The [Add Ball] outline mode, outline color and fuzz (Linez::InitAddedBallz, VA 0x4c0ff3-0x4c10e5).
    outline: int = -1
    edge: str | None = None
    fuzz: int = 0
    # The fill's palette index, and the [Texture List] entry of a ball drawn with its texture, -1 for none.
    color: int = -1
    texture: int = -1


def _edge(colors: list[str], fields) -> str | None:
    index = int(fields[5])
    if not -1 <= index < len(colors):
        raise AssetError("Attachment outline color exceeds the room palette")
    return colors[index] if index >= 0 else None


def _added_fields(row: str) -> list[float]:
    fields = numbers(row)
    # ReallyLoadLinezFile initializes an omitted texture to -1 (0x4bca6e).
    if len(fields) == 13:
        fields.append(-1.0)
    return fields


def default_attachments(appearance: dict, base_count: int, colors: list[str], textured=None) -> list[AttachedBall]:
    """The added balls of group 0 that are drawn: the untextured ones and, given `textured`, each ball that names a
    texture for which `textured(texture, color)` holds, the ball's [Texture List] entry and its palette index. Without
    it a ball that names a texture is left out."""
    result = []
    for slot, row in enumerate(appearance.get("add ball", [])):
        fields = _added_fields(row)
        if len(fields) not in (14, 15) or not all(value.is_integer() for value in fields):
            continue
        parent, x, y, z, color = map(int, fields[:5])
        diameter, group, texture = int(fields[10]), fields[12], int(fields[13])
        size_reference = int(fields[14]) if len(fields) == 15 else -1
        if (group == 0 and -1 <= size_reference < base_count and -1 <= fields[5] < len(colors)
                and 0 <= parent < base_count and 0 <= color < len(colors) and (diameter > 0 or size_reference >= 0)
                and (texture == -1 or textured is not None and textured(texture, color))):
            result.append(AttachedBall(base_count + slot, parent, (x, y, z), diameter, colors[color], size_reference,
                                       int(fields[9]), _edge(colors, fields), int(fields[7]), color, texture))
    return result


def tear_balls(appearance: dict, base_count: int, colors: list[str], level: int) -> list[AttachedBall]:
    if level not in range(0, 101, 10):
        raise AssetError("Baby tear level must be a multiple of ten from 0 to 100")
    if not level:
        return []
    rows = appearance.get("add ball", [])
    if len(rows) < 18:
        raise AssetError("CU appearance is missing tear attachments")
    result = []
    # TearsWellUp replaces the LNZ sizes with these native maxima times the active percentage.
    for slot, maximum in enumerate((10, 12, 8, 8, 12, 10), start=12):
        fields = _added_fields(rows[slot])
        if len(fields) not in (14, 15) or not all(value.is_integer() for value in fields):
            raise AssetError("Invalid CU tear attachment")
        parent, x, y, z, color = map(int, fields[:5])
        group, texture = fields[12:14]
        if (not 0 <= parent < base_count or not 0 <= color < len(colors) or
                group != (4 if slot < 15 else 5) or texture != -1 or (len(fields) == 15 and fields[14] != -1)):
            raise AssetError("Unsupported CU tear parent or material")
        result.append(AttachedBall(base_count + slot, parent, (x, y, z), maximum * level // 100, colors[color],
                                   outline=int(fields[9]), edge=_edge(colors, fields), fuzz=int(fields[7])))
    return result
