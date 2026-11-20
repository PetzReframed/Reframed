"""Writes or checks the list of voice files a browser keeps (server/petz/voice_engine_files.py).

    python -m tools.petz.voice_engine_manifest               write the list from resources/petz/voice
    python -m tools.petz.voice_engine_manifest --check       compare resources/petz/voice with the list
    python -m tools.petz.voice_engine_manifest --check DIR   compare another folder (a server's voice folder) with it

The list names the Vosk engine module, the model files and the dictionary table (server/petz/voice_engine.py,
kept_file_names) with their sizes and SHA-256. The server answers /voice/vosk/ and /voice/dictionary/ only for
its rows and the browser keeps a downloaded file only when it is a row's bytes, so the list is written from the
tracked files and committed with them. A check also wants the licence files the server requires beside them.
"""
from __future__ import annotations

import argparse
import hashlib
from pathlib import Path

from server.petz import voice_engine

LIST_PATH = Path(voice_engine.__file__).with_name("voice_engine_files.py")
HEADER = '''"""The voice files a browser keeps for Voice Commands: path under the voice folder, size, SHA-256.

Written by tools/petz/voice_engine_manifest.py from the tracked resources/petz/voice; not edited by hand. server/petz/voice_engine.py
serves only these rows from the voice folder and the browser checks every downloaded file against its row.
"""
VOICE_ENGINE_FILES = (
'''


def file_row(root: Path, name: str) -> tuple[str, int, str]:
    checksum, size = hashlib.sha256(), 0
    with (root / name).open("rb") as source:
        while block := source.read(1024 * 1024):
            checksum.update(block)
            size += len(block)
    return name, size, checksum.hexdigest()


def build(root: Path) -> tuple[tuple[str, int, str], ...]:
    return tuple(file_row(root, name) for name in voice_engine.kept_file_names())


def source(rows) -> str:
    return HEADER + "".join(f'    ("{name}", {size}, "{digest}"),\n' for name, size, digest in rows) + ")\n"


def problems(root: Path) -> list[str]:
    """What keeps root from being the listed files; empty when the server would offer every one of them."""
    found, listed = [], voice_engine.kept_files()
    if list(listed) != voice_engine.kept_file_names():
        found.append("the list does not name the pinned files: run python -m tools.petz.voice_engine_manifest")
    for name, (size, digest) in listed.items():
        if not (root / name).is_file():
            found.append(f"missing: {name}")
        elif file_row(root, name) != (name, size, digest):
            found.append(f"not the listed file: {name}")
    for name in voice_engine.kept_licence_files():
        if not (root / name).is_file():
            found.append(f"missing licence file: {name}")
    return found


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--check", nargs="?", const=voice_engine.VOICE_ROOT, type=Path, metavar="DIR")
    args = parser.parse_args()
    if args.check is not None:
        found = problems(args.check)
        for line in found:
            print(line)
        if found:
            raise SystemExit(1)
        print(f"{args.check}: the {len(voice_engine.kept_files())} listed voice files, {sum(size for size, _ in voice_engine.kept_files().values())} bytes")
        return
    rows = build(voice_engine.VOICE_ROOT)
    LIST_PATH.write_text(source(rows), encoding="utf-8", newline="\n")
    print(f"{LIST_PATH}: {len(rows)} files, {sum(size for _, size, _ in rows)} bytes")


if __name__ == "__main__":
    main()
