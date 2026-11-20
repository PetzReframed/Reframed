"""Checks an edited asset passes before `accept` records it: the bytes are what the game's own code reads for that kind
of resource or file, in the layout the original has where the game depends on it. Each check returns a list of
problems (empty: fine) and notes (what changed that a person should know about)."""

from __future__ import annotations

import struct

RT_BITMAP = 2


def _dib(data: bytes, offset: int = 0) -> dict:
    if len(data) < offset + 40:
        raise ValueError("too short for a bitmap header")
    size, width, height, planes, bits, compression, image, _, _, used = struct.unpack_from("<IiiHHIIiiI", data, offset)
    return {"header": size, "width": width, "height": height, "planes": planes, "bits": bits,
            "compression": compression, "colors": used or (1 << bits if bits <= 8 else 0), "image": image}


def bitmap_layout(data: bytes, packed: bool) -> dict:
    """The DIB fields of a packed DIB (RT_BITMAP) or a .bmp file (BMP resources, plain .bmp files)."""
    if packed:
        return _dib(data)
    if data[:2] != b"BM" or len(data) < 54:
        raise ValueError("not a .bmp file")
    layout = _dib(data, 14)
    layout["pixels"] = struct.unpack_from("<I", data, 10)[0]
    return layout


def check_bitmap(new: bytes, old: bytes | None, packed: bool) -> tuple[list, list]:
    problems, notes = [], []
    try:
        layout = bitmap_layout(new, packed)
    except (ValueError, struct.error) as error:
        return [f"not a Windows bitmap: {error}"], notes
    if layout["header"] != 40:
        problems.append(f"the game reads bitmaps with the 40-byte BITMAPINFOHEADER; this one has a {layout['header']}-byte header "
                        "(save as a plain Windows BMP, without colour-space information)")
    if layout["planes"] != 1 or layout["width"] <= 0 or layout["height"] == 0:
        problems.append("bitmap size or planes are not valid")
    if layout["compression"] != 0:
        problems.append("the game reads uncompressed bitmaps only (no RLE or bit fields)")
    if layout["bits"] not in (1, 4, 8, 16, 24, 32):
        problems.append(f"{layout['bits']} bits per pixel is not a Windows bitmap depth")
    stride = (layout["width"] * layout["bits"] + 31) // 32 * 4
    start = (40 + 4 * layout["colors"]) if packed else layout.get("pixels", 0)
    if not problems and start + stride * abs(layout["height"]) > len(new):
        problems.append("the pixels are cut short")
    if old is not None and not problems:
        before = bitmap_layout(old, packed)
        if (before["bits"], before["colors"]) != (layout["bits"], layout["colors"]):
            problems.append(f"the original is {before['bits']}-bit with {before['colors']} palette colours and the game "
                            f"draws it that way; this one is {layout['bits']}-bit with {layout['colors']} "
                            "(save it with the original's colour depth and palette size)")
        if (before["width"], abs(before["height"])) != (layout["width"], abs(layout["height"])):
            notes.append(f"size {before['width']}x{abs(before['height'])} -> {layout['width']}x{abs(layout['height'])}")
    return problems, notes


def check_wave(new: bytes, old: bytes | None) -> tuple[list, list]:
    """The runtime's own decoder (server.petz.audio.decode_wave) reads it: RIFF/WAVE, PCM, IMA or Microsoft ADPCM."""
    from server.petz.assets import AssetError
    from server.petz.audio import decode_wave
    try:
        info, _ = decode_wave(new)
    except (AssetError, ValueError, struct.error) as error:
        return [f"the game's sound decoder refuses it: {error}"], []
    notes = []
    if old is not None:
        try:
            before, _ = decode_wave(old)
            if {k: before.get(k) for k in ("codec", "channels", "sampleRate")} != {k: info.get(k) for k in ("codec", "channels", "sampleRate")}:
                notes.append("format " + ", ".join(f"{k} {before.get(k)} -> {info.get(k)}"
                                                    for k in ("codec", "channels", "sampleRate") if before.get(k) != info.get(k)))
        except (AssetError, ValueError, struct.error):
            pass
    return [], notes


def check_resource(kind: str, type_: int | str, new: bytes, old: bytes | None) -> tuple[list, list]:
    """Problems and notes for an edited resource of a module (kind = the KIND that converts it)."""
    if kind == "bitmaps":
        return check_bitmap(new, old, packed=type_ == RT_BITMAP)
    if kind == "sounds" and new[:4] == b"RIFF":
        return check_wave(new, old)
    return [], []


def check_plain(name: str, new: bytes, old: bytes | None) -> tuple[list, list]:
    """Problems and notes for an edited plain file (songs, wallpaper, textures, skins, help ...)."""
    lower = name.lower()
    if lower.endswith(".wav"):
        return check_wave(new, old)
    if lower.endswith(".bmp"):
        problems, notes = check_bitmap(new, old, packed=False)
        if not problems and lower.startswith("textures/"):
            from server.petz.assets import AssetError
            from server.petz.textures import indexed_bitmap
            try:
                indexed_bitmap(new)  # what the clothing texture loader requires
            except AssetError as error:
                problems.append(str(error))
        return problems, notes
    return [], []
