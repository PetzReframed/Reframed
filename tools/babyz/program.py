"""The data the house reads from a local installation or from its rebuilt program resources."""

from pathlib import Path
import struct

EXECUTABLE = "Babyz.exe"
SCRIPT_COMMANDS = "program/script commands.bin"
BITMAPS = "program/bitmaps"
SUPPORT_HAND = range(1240, 1244)
PETTING_HAND = (1000, 1002, 1006, *range(1120, 1124), *range(1140, 1147), 1200, 1204)
# XCursor::Push skips the initial state of each row at VA 0x782900. ChangeCursorImage
# adds 1000 to the remaining frames. Type 4 is AlpoSprite's default, type 5 a second grip.
TOY_GRIPS = {
    "normal": (1080, 1081, 1082, 1004),
    "normalRelease": (1082, 1081, 1080, 1000),
    "special": (1040, 1041, 1042, 1043, 1044, 1005),
    "specialRelease": (1060, 1061, 1062, 1000),
    "pet": (1160, 1160, 1161, 1161, 1162, 1162, 1001),
    "petRelease": (1180, 1181, 1182, 1000),
}
TOY_HAND = tuple(sorted({n for order in TOY_GRIPS.values() for n in order}))
HOUSE_HANDS = tuple(dict.fromkeys((*SUPPORT_HAND, *PETTING_HAND, *TOY_HAND)))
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
    """The single RT_CURSOR image of a hand's RT_GROUP_CURSOR."""
    if len(group) != 20 or group[:6] != bytes.fromhex("000002000100"):
        raise ValueError("Expected a single Babyz hand cursor")
    return int.from_bytes(group[18:], "little")


def hand_path(number: int) -> str:
    return f"program/cursors/{number}.bin"


def script_source(game_dir: Path) -> bytes:
    """command_table locates the SCP descriptors in either the full program or the table alone."""
    original = game_dir / EXECUTABLE
    return (original if original.is_file() else game_dir / SCRIPT_COMMANDS).read_bytes()
