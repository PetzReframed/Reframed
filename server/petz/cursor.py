"""Original PE cursor groups and monochrome masks, read as data, never executed."""

from __future__ import annotations

from functools import lru_cache
from hashlib import sha256
import struct

from server.petz.assets import AssetError, AssetStore, unpack
from server.petz.ui_assets import sprite_png

ORIGINAL_SHA256 = "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
CURSOR_BUNDLE_FILE = "cursor-resources.bin"
CURSOR_IMAGE_SET_SHA256 = "d91f47f332a4f6e9d995d21840b7d452048a78d384e7e393600c69191932e590"
CURSOR_BUNDLE_MAGIC = b"P5CURSOR\x01"
CURSOR_FRAME_IDS = tuple(range(8)) + tuple(
    frame for start, count in (
        (20, 6), (40, 5), (60, 3), (80, 3), (120, 4), (140, 7),
        (160, 3), (180, 3), (200, 5), (220, 10), (240, 4), (260, 4),
        (280, 6), (300, 4), (320, 6), (340, 6), (360, 5), (380, 6),
    ) for frame in range(start, start + count)
)


def decode_cursor_resources(data: bytes) -> dict[tuple[str, str], bytes]:
    """A fixed resource-only container: provenance, then group ID/group/image records."""
    header = CURSOR_BUNDLE_MAGIC + bytes.fromhex(ORIGINAL_SHA256)
    if len(data) != len(header) + 330 * len(CURSOR_FRAME_IDS) or not data.startswith(header):
        raise AssetError("Invalid imported cursor resource header, provenance or length")
    resources = {}
    for index, frame in enumerate(CURSOR_FRAME_IDS):
        offset = len(header) + 330 * index
        group_id = unpack(data, "<H", offset)[0]
        group = data[offset + 2:offset + 22]
        image = data[offset + 22:offset + 330]
        if group_id != frame + 1000 or unpack(group, "<HHHHHHHIH", 0) != (
                0, 2, 1, 32, 64, 1, 1, 308, index + 1):
            raise AssetError("Invalid imported cursor group or resource ID")
        decode_cursor(image)
        resources["12", str(group_id)] = group
        resources["1", str(index + 1)] = image
    raw = b"".join(resources["1", str(index + 1)] for index in range(len(CURSOR_FRAME_IDS)))
    if sha256(raw).hexdigest() != CURSOR_IMAGE_SET_SHA256:
        raise AssetError("Imported cursor resource checksum differs from the verified original")
    return resources


def extract_cursor_resources(assets: AssetStore) -> bytes:
    """Extract only RT_GROUP_CURSOR and RT_CURSOR data, never an executable section."""
    cursors = CursorAssets(assets)
    records = []
    for frame in CURSOR_FRAME_IDS:
        decoded = cursors._frame(frame)
        records.append(struct.pack("<H", frame + 1000)
                       + cursors._resource("12", str(frame + 1000))
                       + cursors._resource("1", str(decoded["resourceId"])))
    data = CURSOR_BUNDLE_MAGIC + bytes.fromhex(ORIGINAL_SHA256) + b"".join(records)
    decode_cursor_resources(data)
    return data


def decode_cursor(data: bytes) -> dict:
    """Decode RT_CURSOR, including its hotspot prefix and bottom-up AND/XOR masks."""
    hotspot_x, hotspot_y = unpack(data, "<HH", 0)
    size, width, double_height, planes, bits, compression = unpack(data, "<IiiHHI", 4)
    if size != 40 or width != 32 or double_height != 64 or planes != 1 or bits != 1 or compression:
        raise AssetError("Unsupported native cursor DIB; expected 32x32 monochrome BI_RGB")
    if len(data) != 308 or data[44:52] != bytes.fromhex("00000000ffffff00"):
        raise AssetError("Unsupported native cursor palette or mask size")
    if hotspot_x >= width or hotspot_y >= double_height // 2:
        raise AssetError("Native cursor hotspot is outside its image")
    indices = []
    inversion_pixels = 0
    for y in range(31, -1, -1):
        for x in range(32):
            shift = 7 - x % 8
            xor_bit = (data[52 + y * 4 + x // 8] >> shift) & 1
            and_bit = (data[180 + y * 4 + x // 8] >> shift) & 1
            inversion_pixels += int(bool(and_bit and xor_bit))
            indices.append(None if and_bit else xor_bit)
    if inversion_pixels:
        raise AssetError(
            f"Native cursor has {inversion_pixels} destination-inversion pixels; "
            "RGBA/browser cursors cannot represent AND=1 XOR=1"
        )
    return {"width": width, "height": 32, "hotspotX": hotspot_x, "hotspotY": hotspot_y,
            "inversionPixels": inversion_pixels, "indices": indices}


class CursorAssets:
    def __init__(self, assets: AssetStore):
        self.assets = assets

    @lru_cache(maxsize=1)
    def _pe(self):
        if self.assets.command_file != self.assets.root / "Petz 5.exe":
            raise AssetError("Imported cursor resources cannot use command metadata as an executable")
        pe = self.assets.pe(self.assets.command_file)
        if sha256(pe.data).hexdigest() != ORIGINAL_SHA256:
            raise AssetError("Native cursors require the verified original Petz 5 executable")
        return pe

    @lru_cache(maxsize=1)
    def _imported(self) -> dict[tuple[str, str], bytes]:
        path = self.assets.root / CURSOR_BUNDLE_FILE
        try:
            data = path.read_bytes()
        except FileNotFoundError as exc:
            raise AssetError(
                "The cursor resources (cursor-resources.bin) are missing from the game's files; they are made from "
                "the asset tree (resources/petz/)"
            ) from exc
        return decode_cursor_resources(data)

    def _resource(self, kind: str, name: str) -> bytes:
        if self.assets.command_file != self.assets.root / "Petz 5.exe":
            resource = self._imported().get((kind, name))
            if resource is None:
                raise AssetError(f"Missing imported native cursor resource {kind}/{name}/1033")
            return resource
        pe = self._pe()
        matches = [r for r in pe.resources if (r.kind, r.name, r.language) == (kind, name, "1033")]
        if len(matches) != 1:
            raise AssetError(f"Missing or ambiguous native cursor resource {kind}/{name}/1033")
        resource = matches[0]
        return pe.data[resource.offset:resource.offset + resource.size]

    @lru_cache(maxsize=98, typed=True)
    def _frame(self, frame: int) -> dict:
        if type(frame) is not int or frame not in CURSOR_FRAME_IDS:
            raise AssetError(f"Missing original cursor frame {frame!r}")
        group_id = (frame + 1000) & 0xffff
        group = self._resource("12", str(group_id))
        if len(group) != 20 or unpack(group, "<HHH", 0) != (0, 2, 1):
            raise AssetError("Unsupported original cursor group directory")
        width, height, planes, bits, size, resource_id = unpack(group, "<HHHHIH", 6)
        if (width, height, planes, bits, size) != (32, 64, 1, 1, 308):
            raise AssetError("Unsupported original cursor group entry")
        data = self._resource("1", str(resource_id))
        decoded = decode_cursor(data)
        return {**decoded, "frame": frame, "groupId": group_id, "resourceId": resource_id,
                "language": "1033", "resourceSha256": sha256(data).hexdigest()}

    @lru_cache(maxsize=98, typed=True)
    def image(self, frame: int) -> bytes:
        return sprite_png(self._frame(frame), ["#000000", "#ffffff"])

    def manifest(self) -> dict:
        return {
            "format": "petz-native-cursor-v1",
            "source": "Petz 5.exe",
            "sourceSha256": ORIGINAL_SHA256,
            "frames": [
                {**{key: value for key, value in self._frame(frame).items() if key != "indices"},
                 "pngSha256": sha256(self.image(frame)).hexdigest()}
                for frame in CURSOR_FRAME_IDS
            ],
            "platformBoundaries": [
                "Browser cursor images are element-scoped, not Win32 window-class/global handles.",
                "Win32 system cursor resources (-100 through -95) require a native platform service.",
                "Mode 5 GetCursorPos/SetCursorPos refresh requires a native platform service.",
                "Destination inversion (AND=1 XOR=1) is rejected, never flattened to transparency.",
            ],
        }
