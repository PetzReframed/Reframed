"""Bounded FLH 101 / FLM indexed-frame transport; no DLL execution.

Original rows remain available in source storage order with scanline padding.
Rendered indices reverse bottom-up rows and mask color 253. Independently
decoded installed SPR equivalents establish both rules in the real-data test.
Colors still come from the caller's game palette; FLH/FLM has no palette.
"""

from base64 import b64encode
from petz.assets import AssetError, unpack

MAX_FRAMES = 4096
MAX_BYTES = 64 * 1024 * 1024
MAX_PIXELS = 64 * 1024 * 1024


def decode_legacy_filmstrip(header: bytes, pixels: bytes) -> dict:
    """Preserve original record metadata and validate exact shared payload coverage.

    Rectangles and payload offsets are independently checked. Identical ranges
    may be shared (including animation terminators); partial overlaps fail.
    Unknown record words are retained rather than assigned invented meanings.
    """
    if not isinstance(header, bytes) or not isinstance(pixels, bytes):
        raise AssetError("Legacy filmstrip requires immutable bytes")
    if len(header) > 12 + MAX_FRAMES * 40 or len(pixels) > MAX_BYTES:
        raise AssetError("Legacy filmstrip exceeds byte budget")
    version, count, max_width, max_height, reserved = unpack(header, "<I4H", 0)
    if version != 101 or not 1 <= count <= MAX_FRAMES or len(header) != 12 + count * 40:
        raise AssetError("Invalid legacy filmstrip header or frame count")
    if reserved or not max_width or not max_height:
        raise AssetError("Invalid legacy filmstrip dimensions or reserved header word")
    frames, ranges, total_pixels = [], set(), 0
    for index in range(count):
        record = header[12 + index * 40:52 + index * 40]
        left, top, right, bottom = unpack(record, "<4h", 0)
        width, height = right - left, bottom - top
        if width < 0 or height < 0 or width > max_width or height > max_height:
            raise AssetError("Legacy frame rectangle exceeds declared dimensions")
        total_pixels += width * height
        if total_pixels > MAX_PIXELS:
            raise AssetError("Legacy filmstrip exceeds decoded pixel budget")
        stride = (width + 3) & ~3
        flags, offset = unpack(record, "<II", 32)
        size = stride * height
        if offset > len(pixels) or size > len(pixels) - offset:
            raise AssetError("Legacy frame pixels exceed payload")
        name_bytes = record[16:32]
        # Full sixteen-byte names are legal; retain padding separately in record.
        name = name_bytes.split(b"\0", 1)[0]
        if any(byte < 32 or byte > 126 for byte in name):
            raise AssetError("Invalid legacy frame sequence name")
        if size:
            ranges.add((offset, offset + size))
        frames.append({"left": left, "top": top, "right": right, "bottom": bottom,
                       "width": width, "height": height, "stride": stride,
                       "name": name.decode("ascii"), "flags": flags, "offset": offset,
                       "record": record, "pixels": pixels[offset:offset + size]})
    cursor = 0
    for start, end in sorted(ranges):
        if start != cursor:
            raise AssetError("Legacy frame payload has gaps or partial overlaps")
        cursor = end
    if cursor != len(pixels):
        raise AssetError("Legacy frame payload has unclaimed bytes")
    return {"version": version, "maxWidth": max_width, "maxHeight": max_height,
            "header": header, "pixels": pixels, "frames": frames}


def legacy_filmstrip_packet(header: bytes, pixels: bytes) -> dict:
    """JSON-compatible lossless frame pack, explicitly not an SPR/RGBA image."""
    decoded = decode_legacy_filmstrip(header, pixels)
    return {"version": 1, "format": "petz-flh101-flm-indexed",
            "rowOrder": "bottom-up", "palette": None, "transparentIndex": 253,
            "header": b64encode(header).decode("ascii"),
            "pixels": b64encode(pixels).decode("ascii"),
            "frames": [{key: value for key, value in frame.items()
                        if key not in ("record", "pixels")} for frame in decoded["frames"]]}


def legacy_filmstrip_images(header: bytes, pixels: bytes) -> list[dict]:
    """Top-down indexed images compatible with ui_assets.sprite_png.

    Does not invent animation grouping/timing from legacy flags. Every source
    record, including duplicate end records, remains independently addressable.
    """
    result = []
    for frame in decode_legacy_filmstrip(header, pixels)["frames"]:
        width, height, stride = frame["width"], frame["height"], frame["stride"]
        indices = [None if value == 253 else value
                   for row in range(height - 1, -1, -1)
                   for value in frame["pixels"][row * stride:row * stride + width]]
        result.append({key: frame[key] for key in ("left", "top", "width", "height", "name", "flags")}
                      | {"indices": indices})
    return result
