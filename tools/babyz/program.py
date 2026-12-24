"""The data the house reads from a local installation or from its rebuilt program resources."""

from pathlib import Path
import struct

EXECUTABLE = "Babyz.exe"
SCRIPT_COMMANDS = "program/script commands.bin"
BITMAPS = "program/bitmaps"
SUPPORT_HAND = range(1240, 1244)
PETTING_HAND = (1000, 1002, 1006, *range(1120, 1124), *range(1140, 1147), 1200, 1204)
HOUSE_HANDS = (*SUPPORT_HAND, *PETTING_HAND)
CERTIFICATE = 511
PLEDGE = 7867
PLEDGE_FILE = "program/adoption-pledge.txt"


def block_string(block: bytes, number: int) -> str:
    """Read one length-prefixed string from an RT_STRING block of sixteen."""
    at = 0
    for _ in range(number % 16):
        at += 2 + 2 * struct.unpack_from("<H", block, at)[0]
    length, = struct.unpack_from("<H", block, at)
    return block[at + 2:at + 2 + 2 * length].decode("utf-16-le")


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
