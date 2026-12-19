"""Read the supported Babyz installation by its stock file list, without scanning player folders."""

from hashlib import sha256
import json
from pathlib import Path

STOCK = Path(__file__).with_name("stock.json")


def stock() -> list[dict]:
    """The installation paths, converted paths and fingerprints of the reference files."""
    return json.loads(STOCK.read_text(encoding="utf-8"))


def read_stock(game_dir: Path, row: dict) -> bytes:
    """Read one entry from stock(), including at most one extra byte to detect a larger replacement."""
    name = row["install"]
    if "\\" in name or ":" in name or any(part in ("", ".", "..") for part in name.split("/")):
        raise ValueError(f"Invalid Babyz installation path: {name}")
    root = game_dir.resolve()
    path = (root / name).resolve()
    if not path.is_relative_to(root) or not path.is_file():
        raise ValueError(f"Expected a file inside the Babyz installation: {name}")
    with path.open("rb") as source:
        data = source.read(row["size"] + 1)
    if len(data) != row["size"] or sha256(data).hexdigest() != row["sha256"]:
        raise ValueError(f"{name} differs from the supported Babyz installation")
    return data
