"""Downloads the pinned speech engine and model for the voice commands option.

Run at image build (or once locally) from the repository root:

    python -m tools.fetch_voice_engine [--root assets/voice]

Every file is checked against its pinned SHA-256 (petz/voice_engine.py) before
it is written; nothing is committed. Without these files the game still runs and
Options > Voice Commands reports that the engine is not installed.
"""
from __future__ import annotations

import argparse
from pathlib import Path

from petz.voice_engine import VOICE_ROOT, fetch_voice_engine


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--root", type=Path, default=VOICE_ROOT)
    fetch_voice_engine(parser.parse_args().root)


if __name__ == "__main__":
    main()
