"""Original voice vocabulary resources for the off-by-default voice commands.

Petz 5 removed Petz 4's voice code but still ships its vocabulary: TXT
VOICEREC_GLOBAL in Petz 5 Rez.dll and TXT VOICEREC_MILK_X1 in Milk Bottle.toy
(tests/petz/test_native_voice_evidence.py). They are read from the player's own
installation at request time and never written to the repository.
"""
from __future__ import annotations

import base64
from pathlib import Path

from server.petz.assets import AssetError, AssetStore

# Global file first, then toy files, the order Petz 4's loader (4b5960) parses.
VOICE_RESOURCES = (("Petz 5 Rez.dll", "VOICEREC_GLOBAL"), ("Toyz/Milk Bottle.toy", "VOICEREC_MILK_X1"))


def native_voice_resources(resource_root: Path) -> list[dict]:
    rows = []
    for module, name in VOICE_RESOURCES:
        path = resource_root / module
        if not path.is_file():
            if name == "VOICEREC_GLOBAL":
                raise AssetError(f"Voice vocabulary needs {module}")
            continue
        data = AssetStore.pe(path).get("TXT", name)
        rows.append({"module": module, "resource": name, "bytes": base64.b64encode(data).decode("ascii")})
    return rows
