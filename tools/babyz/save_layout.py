"""List the byte ranges of a Babyz 0x0acb0002 save without printing its contents.

This is a structural check of the records in babyz/save-layout.md. It leaves the
input intact and makes no assumptions about the values in opaque fields.
"""

import argparse
import json
from pathlib import Path
import struct

from server.petz.assets import AssetError
from tools.babyz.care_fields import BODY, BRAINS, BRAIN_COUNT, MARKER
from tools.babyz.clothing import CACHE_END, RECORD_SIZE
from tools.babyz.nursery_browser import saved_baby_identity, saved_body_and_portraits


class _Body:
    """Walk PetzInfo::StreamOut (0x60135c) in file order, stopping at the checked portrait boundary."""

    def __init__(self, save: bytes, end: int):
        self.save = save
        self.end = end
        self.start = self.at = BODY
        self.sections = {"header": slice(0, BODY)}

    def take(self, size: int) -> int:
        start = self.at
        if size > self.end - start:
            raise AssetError(f"Truncated Babyz record at offset {start:#x}")
        self.at += size
        return start

    def expect(self, marker: bytes) -> None:
        at = self.take(len(marker))
        if not self.save.startswith(marker, at):
            raise AssetError(f"Invalid Babyz record marker at offset {at:#x}")

    def flag(self) -> bool:
        at = self.take(1)
        if self.save[at] > 1:
            raise AssetError(f"Invalid Babyz presence flag at offset {at:#x}")
        return bool(self.save[at])

    def count(self) -> int:
        at = self.take(4)
        count, = struct.unpack_from("<I", self.save, at)
        # Every variable record consumes at least one byte. Never allocate a list from a file count.
        if count > self.end - self.at:
            raise AssetError(f"Invalid Babyz record count at offset {at:#x}")
        return count

    def array(self, width: int, expected: int | None = None) -> None:
        count = self.count()
        if expected is not None and count != expected:
            raise AssetError(f"Unexpected Babyz record count at offset {self.at - 4:#x}")
        self.take(count * width)

    def appearance(self) -> None:
        # LnzInfo::StreamOut (0x5e89b9). The two caches are separate streams and may differ.
        for _ in range(2):
            stop = self.save.find(b"\0", self.at, self.end)
            if stop < 0:
                raise AssetError("Unterminated Babyz appearance cache")
            self.at = stop
            self.expect(CACHE_END)
        self.take(4 + 21 * RECORD_SIZE)
        for _ in range(self.count()):
            self.take(2)
            self.array(1)

    def genome(self) -> None:
        # Genome::StreamOut (0x5e0d15) writes two sets of sprite, behavior and looks chromosomes.
        # Each Allele is 8 + 1 + 4 + 1 + 1 bytes on disk (0x5e1ebb).
        for _ in range(2):
            for count in (43, 10, 25):
                self.array(15, count)

    def ancestry(self) -> None:
        # AncestryInfo::StreamOut (0x60ca73) writes a node, then two optional subtrees in order.
        # Count pending branches so a deeply nested stream cannot exhaust the Python stack.
        pending = 1
        root = True
        while pending:
            pending -= 1
            if not root and not self.flag():
                continue
            root = False
            self.take(16)
            for _ in range(3):
                self.array(1)
            self.take(13)
            pending += 2

    def pet(self, prefix: str = "") -> None:
        def finish(name: str) -> None:
            self.sections[prefix + name] = slice(self.start, self.at)
            self.start = self.at

        # PetzInfoPODandThumb::StreamOut (0x603f70), including PetSavedColorInfo (0x489db9).
        self.expect(MARKER)
        self.take(BRAINS - BODY - len(MARKER))
        finish("pod")
        self.take(BRAIN_COUNT * 4)
        finish("brains")
        self.take(4 + 6)
        self.array(1, 645)
        self.array(4, 15)
        self.array(4, 645)
        self.take(4)
        finish("colorsAndThumbnail")

        self.expect(MARKER)
        self.appearance()
        finish("appearanceAndClothing")
        for _ in range(self.count()):  # BabyTalkWordMemory::StreamOut (0x5997dc).
            self.take(8)
            self.array(4)
        finish("words")
        self.take(4 * 4)
        finish("development")
        self.take(9)
        self.array(4)
        self.array(4)
        self.take(33)
        for _ in range(4):
            self.array(4)
        for _ in range(2):
            self.array(24)
        self.take(128 * 2)
        finish("careAndPreferences")

        self.expect(MARKER)
        self.take(3)
        extra = self.flag()
        for _ in range(self.count()):  # VeterinaryHistory::StreamOut (0x60bd13).
            self.take(8)
            self.array(4)
            self.array(4)
        self.array(40)
        finish("history")
        self.genome()
        finish("genome")
        if extra:
            self.genome()
            self.appearance()
            self.ancestry()
            self.take(5)
            finish("additionalGenomeAndAncestry")

        # Each descriptor holds DataValues, an Allele and two more integers (0x5e2346).
        self.expect(MARKER)
        self.array(23, 43)
        self.array(23, 10)
        finish("attitudes")
        # AssociationMatrix::StreamOut (0x5ba5f1). Each key starts with a list of indices.
        for width in (18, 2):
            for _ in range(self.count()):
                self.array(4)
                self.take(width)
        self.array(4)
        self.array(4)
        self.array(33)
        finish("associations")

        self.expect(b"pfmagic3\0")
        self.take(4)
        self.array(1)
        self.array(1)
        self.take(4)
        for _ in range(self.count()):
            self.array(1)
            self.take(4)
        finish("textAndComments")
        dependent = self.flag()
        finish("dependentFlag")
        if dependent:
            if prefix:
                raise AssetError("More than one dependent in a Babyz save")
            self.pet("dependent.")
        self.take(13)
        for _ in range(3):
            self.array(24)
        finish("tail")


def save_layout(save: bytes) -> dict[str, slice]:
    """Return contiguous file slices. Index the original bytes with each slice to keep opaque data intact."""
    saved_baby_identity(save)
    body, portraits = saved_body_and_portraits(save)
    if not body:
        raise AssetError("Invalid Babyz body checksum or portrait framing")
    reader = _Body(save, BODY + len(body))
    reader.pet()
    if reader.at != reader.end:
        raise AssetError(f"Unexpected Babyz body data at offset {reader.at:#x}")
    if len(portraits) != 1 + ("dependent.pod" in reader.sections):
        raise AssetError("Babyz portrait count does not match the dependent flag")
    # SaveAPet writes pfmagic2 and one size-prefixed XDib for each PetzInfo (0x5fdc7b–0x5fdd0b).
    reader.sections["portraits"] = slice(reader.end, len(save))
    return reader.sections


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    args = parser.parse_args()
    try:
        layout = save_layout(args.source.read_bytes())
    except OSError:
        parser.exit(1, "Cannot read the Babyz save\n")
    except AssetError as exc:
        parser.exit(1, f"{exc}\n")
    print(json.dumps({name: {"offset": span.start, "size": span.stop - span.start} for name, span in layout.items()},
                     indent=2))


if __name__ == "__main__":
    main()
