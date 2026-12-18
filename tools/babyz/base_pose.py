"""Read skeletal animation groups from the reference Babyz version-14 BHD/BDT pairs."""

from ctypes import c_int32
import math

from server.petz.assets import AssetError, PeFile, unpack


def animation_layout(header: bytes) -> tuple[tuple, tuple]:
    table, _, version, count = unpack(header, "<4H", 0)
    # The base-size array starts at 38 and ends at the group-count word at 0x1b6.
    if table != 0xd70 or version != 14 or not 1 <= count <= 200:
        raise AssetError("Unsupported Babyz version-14 skeletal header")
    sizes = unpack(header, f"<{count}H", 38)
    frame_count, = unpack(header, "<I", 12)
    group_count, = unpack(header, "<h", 0x1b6)
    if not 1 <= group_count <= 500:
        raise AssetError("Invalid Babyz BHD group count")
    ends = unpack(header, f"<{group_count}h", 0x1b8)
    # Group 0 of most models holds the base pose alone. The Medicine Dropper's Dropper model holds 16 frames there.
    if ends[0] < 1 or ends[-1] != frame_count or any(a > b for a, b in zip(ends, ends[1:])):
        raise AssetError("Invalid Babyz BHD group frame ranges")
    if table + 4 * frame_count > len(header):
        raise AssetError("Truncated Babyz BHD frame offsets")
    return sizes, ends


def decode_animation_group(header: bytes, data: bytes, group: int) -> dict:
    sizes, ends = animation_layout(header)
    group_count, frame_count = len(ends), ends[-1]
    if not 0 <= group < group_count:
        raise AssetError(f"Babyz animation group {group} is outside the BHD group table")
    start = ends[group - 1] if group else 0
    offsets = unpack(header, f"<{ends[group] - start}I", 0xd70 + 4 * start)
    length, data_version = unpack(data, "<IH", 0)
    if data_version != 14 or length != len(data):
        raise AssetError("Invalid Babyz animation group length or offset")
    frames = [_decode_frame(data, offset, end, sizes) for offset, end in zip(offsets, (*offsets[1:], length))]
    return {"group": group, "groupCount": group_count, "frameCount": frame_count,
            "firstFrame": start, "frames": frames}


def _decode_frame(data: bytes, offset: int, end: int, sizes: tuple) -> dict:
    change_offset = offset + 14 + 10 * len(sizes)
    if offset < 6 or change_offset + 2 > end or end > len(data):
        raise AssetError("Invalid Babyz frame length or offset")
    *bounds, flags = unpack(data, "<6hH", offset)
    changes, = unpack(data, "<h", change_offset)
    if changes < 0 or change_offset + 2 + 4 * changes != end:
        raise AssetError("Invalid Babyz frame size changes")
    size_changes = []
    for i in range(changes):
        ball, delta = unpack(data, "<2h", change_offset + 2 + 4 * i)
        if not 0 <= ball < len(sizes):
            raise AssetError("Babyz frame size changes reference a missing ball")
        size_changes.append({"ball": ball, "delta": delta})
    balls = []
    for i, size in enumerate(sizes):
        x, y, z, word1, word2 = unpack(data, "<3h2H", offset + 14 + i * 10)
        balls.append({"position": [x, y, z], "size": size, "words": [word1, word2]})
    return {"offset": offset, "bounds": bounds, "flags": flags, "balls": balls, "sizeChanges": size_changes}


def decode_baby_animation_group(header: bytes, data: bytes, group: int) -> dict:
    animation = decode_animation_group(header, data, group)
    for frame in animation["frames"]:
        balls = frame["balls"]
        angle = None
        if len(balls) > 81:
            x, _, z = balls[4]["position"]
            nx, _, nz = balls[81]["position"]
            dx, dz = x - nx, z - nz
            if c_int32(dx * dx + dz * dz).value >= 500:
                units = math.atan2(dz, dx) * 256 / math.tau
                angle = int(math.copysign(math.floor(abs(units) + 0.5), units))
        frame["alignment"] = angle
    return animation


def decode_base_pose(header: bytes, data: bytes) -> dict:
    group = decode_animation_group(header, data, 0)
    frame, = group["frames"]
    if frame.pop("sizeChanges") or frame["flags"] != 7:
        raise AssetError("Unsupported Babyz base pose flags or size changes")
    return {"groupCount": group["groupCount"], "frameCount": group["frameCount"], **frame}


def stock_base_poses(module: PeFile) -> dict:
    return {name: decode_base_pose(module.get("BHD", name), module.get("BDT", name + "0"))
            for name in ("BABY", "MILK", "DOLL", "RATTLE")}
