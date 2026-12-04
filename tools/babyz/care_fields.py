"""Read the care fields that eating and sleep change in a Babyz save, or export a copy with edited values
(babyz/feeding.md, babyz/sleep.md)."""

import argparse
import json
from pathlib import Path
import struct
from typing import NamedTuple

from server.petz.assets import AssetError
from tools.babyz.nursery_browser import saved_baby_identity, saved_body_and_portraits, saved_header_checksum

BODY = 0x435
MARKER = b"pfmagic1\0"
# PetzInfoPOD::StreamOut (Babyz.exe VA 0x603b72) writes these (field, width) pairs after the marker, then the
# nine XBrain values, four bytes each (XBrain::StreamOut, 0x493426).
POD_FIELDS = ((0x04, 1), (0x08, 4), (0x0c, 4), (0x10, 4), (0x14, 4), (0x18, 4), (0x1c, 4), (0x20, 4), (0x24, 4),
              (0x2c, 4), (0x30, 4), (0x34, 1), (0x38, 4), (0x3c, 4), (0x40, 4), (0x44, 4), (0x48, 4), (0x4c, 4),
              (0x50, 4), (0x54, 4), (0x58, 0x960))
BRAIN_COUNT = 9
BRAIN_NAMES = {0: "energy", 1: "fullness", 2: "fatness", 8: "age"}
WRITABLE_BRAINS = {"energy": 0, "fullness": 1, "fatness": 2}


def pod_offset(field: int) -> int:
    """File offset of a PetzInfoPOD field in a 0x0acb0002 save."""
    offset = BODY + len(MARKER)
    for name, width in POD_FIELDS:
        if name == field:
            return offset
        offset += width
    raise KeyError(field)


BRAINS = pod_offset(0x58) + 0x960
LAST_MEAL_TIME = pod_offset(0x40)  # BabySprite::BabyJustAteSomething stores time() here (0x5a1abd).
SAVED_TIME = pod_offset(0x50)  # BabySprite::SavePetzInfo stores time() here (0x59119f).


class CareFields(NamedTuple):
    brains: tuple[int, ...]
    last_meal_time: int
    saved_time: int

    def named(self) -> dict:
        found = {name: self.brains[index] for index, name in BRAIN_NAMES.items()}
        return {**found, "brains": list(self.brains), "lastMealTime": self.last_meal_time, "savedTime": self.saved_time}


def checked_body(save: bytes) -> bytes:
    saved_baby_identity(save)
    body, _ = saved_body_and_portraits(save)
    if not body:
        raise AssetError("Invalid Babyz body checksum or portrait framing")
    if len(body) < BRAINS + 4 * BRAIN_COUNT - BODY:
        raise AssetError("The Babyz body ends before its brain values")
    return body


def read_care_fields(save: bytes) -> CareFields:
    checked_body(save)
    brains = struct.unpack_from(f"<{BRAIN_COUNT}i", save, BRAINS)
    last_meal, = struct.unpack_from("<i", save, LAST_MEAL_TIME)
    saved, = struct.unpack_from("<i", save, SAVED_TIME)
    return CareFields(brains, last_meal, saved)


def fed_copy(save: bytes, *, fullness: int | None = None, fatness: int | None = None,
             last_meal_time: int | None = None, energy: int | None = None) -> bytes:
    """A copy with the given values and both checksums updated; every other byte is kept."""
    body = checked_body(save)
    copy = bytearray(save)
    for name, value in (("energy", energy), ("fullness", fullness), ("fatness", fatness)):
        if value is None:
            continue
        # XBrain::SetVal keeps 0-100 (0x492f8a-0x492f9d); the stream reader copies any value unchecked.
        if type(value) is not int or not 0 <= value <= 100:
            raise AssetError(f"The {name} must be a whole number from 0 to 100")
        struct.pack_into("<i", copy, BRAINS + 4 * WRITABLE_BRAINS[name], value)
    if last_meal_time is not None:
        if type(last_meal_time) is not int or not 0 <= last_meal_time <= 0x7fffffff:
            raise AssetError("The last meal time must be a whole number of seconds from 0 to 2147483647")
        struct.pack_into("<i", copy, LAST_MEAL_TIME, last_meal_time)
    edited = copy[BODY:BODY + len(body)]
    struct.pack_into("<H", copy, 0x31e, sum(edited) & 0xffff)
    struct.pack_into("<H", copy, 0x31c, saved_header_checksum(copy))
    copy = bytes(copy)
    if saved_body_and_portraits(copy)[0] != edited:
        raise AssetError("The edited Babyz body no longer frames its portraits")
    return copy


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path, nargs="?", help="write an edited copy here; it must not exist")
    parser.add_argument("--energy", type=int)
    parser.add_argument("--fullness", type=int)
    parser.add_argument("--fatness", type=int)
    parser.add_argument("--last-meal-time", type=int, help="seconds since 1970, as the game's time() returns")
    args = parser.parse_args()
    edits = {"energy": args.energy, "fullness": args.fullness, "fatness": args.fatness,
             "last_meal_time": args.last_meal_time}
    if (args.destination is None) != all(value is None for value in edits.values()):
        parser.error("give a destination together with at least one value to change")
    try:
        save = args.source.read_bytes()
        if args.destination is None:
            print(json.dumps(read_care_fields(save).named(), indent=2))
            return
        copy = fed_copy(save, **edits)
        with args.destination.open("xb") as output:
            output.write(copy)
    except (OSError, AssetError) as exc:
        parser.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()
