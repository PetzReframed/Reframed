"""The data the house reads from a local installation or from its rebuilt program resources."""

from pathlib import Path

EXECUTABLE = "Babyz.exe"
SCRIPT_COMMANDS = "program/script commands.bin"
BITMAPS = "program/bitmaps"


def script_source(game_dir: Path) -> bytes:
    """command_table locates the SCP descriptors in either the full program or the table alone."""
    original = game_dir / EXECUTABLE
    return (original if original.is_file() else game_dir / SCRIPT_COMMANDS).read_bytes()
