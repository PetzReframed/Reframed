"""Draw an explicitly supplied 8-bit frame photo into the prepared Nursery's palette."""

from server.petz.assets import AssetError
from server.petz.textures import indexed_bitmap


def room_mapping(source: list[str], palette: list[str]) -> bytes:
    """Map a bitmap's own palette indices to the room palette as the filmstrip loader does."""
    room = [int(color[1:], 16) for color in palette]
    mask = 0xf0f0f0
    system = {room[i] & mask: i for i in (*range(10), *range(238, 248))}
    mapping = bytearray(256)
    for i, color in enumerate(source):
        rgb = int(color[1:], 16)
        if 0 < i < 255 and rgb == room[i]:
            mapping[i] = i
            continue
        bucket = rgb & mask
        if bucket in system:
            mapping[i] = system[bucket]
            continue
        center = bucket | (bucket >> 4)
        mapping[i] = min(range(1, 255), key=lambda j: sum(
            (((room[j] >> shift) & 255) - ((center >> shift) & 255)) ** 2 for shift in (0, 8, 16)))
    return bytes(mapping)


def frame_photo(data: bytes, width: int, height: int, palette: list[str]) -> bytes:
    if not data.startswith(b"BM") or len(palette) != 256:
        raise AssetError("Frame photos require an indexed Windows BMP and a 256-color Nursery palette")
    sw, sh, pixels, source = indexed_bitmap(data)
    pixels = pixels.translate(room_mapping(source, palette))
    w, h = sw, sh
    if sw > width or sh > height:
        inner_w, inner_h = max(0, width - 12), max(0, height - 12)
        if inner_h * sw > inner_w * sh:
            w, h = inner_w, sh * inner_w // sw
        else:
            w, h = sw * inner_h // sh, inner_h
    x, y = width // 2 - w // 2, height // 2 - h // 2
    inset = bytearray([40]) * (width * height)
    for row in range(max(0, y - 3), min(height, y + h + 3)):
        first, last = max(0, x - 3), min(width, x + w + 3)
        inset[row * width + first:row * width + last] = bytes([96]) * (last - first)
    for row in range(h):
        start = (y + row) * width + x
        inset[start:start + w] = bytes(pixels[(row * sh // h) * sw + col * sw // w] for col in range(w))
    return bytes(inset)
