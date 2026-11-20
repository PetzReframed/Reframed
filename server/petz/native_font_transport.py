"""Read a previously converted font packet without requiring Windows at runtime."""

import json
from pathlib import Path

from server.petz.assets import AssetError

MAX_FONT_PACKET_BYTES = 16 * 1024 * 1024


def load_native_font_packet(path: Path) -> dict:
    try:
        with path.open("rb") as source:
            data = source.read(MAX_FONT_PACKET_BYTES + 1)
    except FileNotFoundError as exc:
        raise AssetError("Converted native fonts are missing; run the Windows font converter") from exc
    if len(data) > MAX_FONT_PACKET_BYTES:
        raise AssetError("Converted native font packet exceeds the size limit")
    try:
        payload = json.loads(data)
    except (ValueError, UnicodeError) as exc:
        raise AssetError("Invalid converted native font JSON") from exc
    if (not isinstance(payload, dict) or payload.get("format") != "petz-gdi-font-v1"
            or not isinstance(payload.get("fonts"), list) or not payload["fonts"]
            or not isinstance(payload.get("coverageLevels"), list)
            or not isinstance(payload.get("channelTransfer"), str)):
        raise AssetError("Invalid converted native font packet")
    return payload
