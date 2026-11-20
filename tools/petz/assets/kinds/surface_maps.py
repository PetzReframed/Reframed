"""SRF resources, the rooms' surface maps, as readable JSON: surface maps/<NAME>.json.

The game's SurfaceMap reads an SRF resource as three DWORDs (the cell size in pixels, the number of rows, the number
of columns), a rows x columns grid of surface material bytes (row-major: the cell under pixel x, y is row y / size,
column x / size; materials decide how much a ball bounces), then two DWORD arrays with one value per column: the
floor horizon (y) and the array SetSurfaceMap calls "lowest". The JSON keeps the cell size, the grid as one string
per row with one hex digit per cell (a picture of the room's surfaces in text), and the two arrays. A map whose
values do not fit that form keeps its original bytes.
"""

from __future__ import annotations

import json
import struct

from tools.petz.assets.kinds import _json_or_raw

KIND = "surface maps"
TYPES = ("SRF",)
README = ("surface maps/<NAME>.json: room surface maps (SRF): cell size, a row-per-line grid of surface materials "
          "(one hex digit per cell), and the per-column horizon and lowest arrays.")


def decode(data: bytes) -> dict:
    size, rows, columns = struct.unpack_from("<iii", data)
    if rows < 1 or columns < 1 or len(data) != 12 + rows * columns + 8 * columns:
        raise ValueError(f"{len(data)} bytes do not hold a {rows} x {columns} surface map")
    grid = data[12:12 + rows * columns]
    if max(grid) > 15:
        raise ValueError("a material does not fit one hex digit")
    arrays = struct.unpack_from(f"<{2 * columns}i", data, 12 + rows * columns)
    materials = ["".join(f"{value:x}" for value in grid[row * columns:(row + 1) * columns]) for row in range(rows)]
    return {"cellSize": size, "materials": materials, "horizon": list(arrays[:columns]),
            "lowest": list(arrays[columns:])}


def encode(surface: dict) -> bytes:
    materials = surface["materials"]
    if any(len(row) != len(materials[0]) for row in materials):
        raise ValueError("material rows differ in length")
    grid = bytes(int(digit, 16) for row in materials for digit in row)
    return struct.pack("<iii", surface["cellSize"], len(materials), len(materials[0])) + grid + \
        struct.pack(f"<{2 * len(materials[0])}i", *surface["horizon"], *surface["lowest"])


def dump(surface: dict) -> bytes:
    rows = ",\n".join(f"    {json.dumps(row)}" for row in surface["materials"])
    arrays = f'  "horizon": {json.dumps(surface["horizon"])},\n  "lowest": {json.dumps(surface["lowest"])}'
    return f'{{\n  "cellSize": {surface["cellSize"]},\n  "materials": [\n{rows}\n  ],\n{arrays}\n}}\n'.encode()


def to_files(entries: list) -> dict:
    return _json_or_raw.to_files(entries, decode, encode, dump, _json_or_raw.folder_path(KIND))


def from_files(files: dict, entries: list) -> dict:
    return _json_or_raw.from_files(files, entries, encode)
