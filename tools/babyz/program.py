"""The data the house reads from a local installation or from its rebuilt program resources."""

from pathlib import Path

EXECUTABLE = "Babyz.exe"
SCRIPT_COMMANDS = "program/script commands.bin"
BITMAPS = "program/bitmaps"
SUPPORT_HAND = range(1240, 1244)


def hand_resource(group: bytes) -> int:
    """The single RT_CURSOR image of a supporting-hand RT_GROUP_CURSOR."""
    if len(group) != 20 or group[:6] != bytes.fromhex("000002000100"):
        raise ValueError("Expected a single Babyz hand cursor")
    return int.from_bytes(group[18:], "little")


def hand_path(number: int) -> str:
    return f"program/cursors/{number}.bin"


def script_source(game_dir: Path) -> bytes:
    """command_table locates the SCP descriptors in either the full program or the table alone."""
    original = game_dir / EXECUTABLE
    return (original if original.is_file() else game_dir / SCRIPT_COMMANDS).read_bytes()
