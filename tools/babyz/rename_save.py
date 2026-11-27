"""Export a new Babyz save with an edited LoadInfo name."""

import argparse
from pathlib import Path

from server.petz.assets import AssetError
from tools.babyz.nursery_browser import saved_baby_identity, saved_body_parts, saved_header_checksum


def rename_saved_baby(source: Path, destination: Path, name: str) -> None:
    save = source.read_bytes()
    saved_baby_identity(save)
    body, _ = saved_body_parts(save)
    if not body:
        raise AssetError("Invalid Babyz body checksum or portrait framing")
    try:
        encoded = name.encode("cp1252")
    except UnicodeEncodeError as exc:
        raise AssetError("The baby name must use Windows-1252 characters") from exc
    if not 1 <= len(encoded) <= 255 or b"\0" in encoded:
        raise AssetError("The baby name must occupy 1 to 255 bytes without a NUL")
    header = bytearray(save[:0x435])
    header[2:3 + len(encoded)] = encoded + b"\0"
    header[0x31c:0x31e] = saved_header_checksum(header).to_bytes(2, "little")
    with destination.open("xb") as output:
        try:
            output.write(header)
            output.write(memoryview(save)[len(header):])
            output.flush()
        except OSError:
            output.close()
            destination.unlink()
            raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--name", required=True)
    args = parser.parse_args()
    try:
        rename_saved_baby(args.source, args.destination, args.name)
    except (OSError, AssetError) as exc:
        parser.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()
