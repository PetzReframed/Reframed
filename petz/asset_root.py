"""The asset directory: the files the runtime reads, built from the named asset tree (resources/petz/) by
`python -m tools.petz.assets build`. build/resources/petz by default, or PETZ_ASSETS_DIR. Nothing in it is tracked in Git."""

import os
from pathlib import Path

ASSET_ROOT = Path(os.environ.get("PETZ_ASSETS_DIR") or Path(__file__).resolve().parent.parent / "build" / "resources" / "petz").resolve()
