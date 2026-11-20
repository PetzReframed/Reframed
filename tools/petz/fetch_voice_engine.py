"""Downloads the pinned speech engines and models for the voice commands option.

Run at image build (or once locally) from the repository root:

    python -m tools.petz.fetch_voice_engine [--root resources/petz/voice] [--engine all|vosk|moonshine]

The CMU Pronouncing Dictionary the matcher compares sounds with is fetched
with either engine. Every file is checked against its pinned SHA-256
(server/petz/voice_engine.py) before it is written; nothing is committed. Without these files the game still runs and
Options > Voice Commands reports that the engine is not installed.
"""
from __future__ import annotations

import argparse
from pathlib import Path

from server.petz.voice_engine import VOICE_ROOT, fetch_voice_dictionary, fetch_voice_engine, fetch_vosk_engine


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--root", type=Path, default=VOICE_ROOT)
    parser.add_argument("--engine", choices=("all", "vosk", "moonshine"), default="all")
    args = parser.parse_args()
    fetch_voice_dictionary(args.root)
    if args.engine in ("all", "vosk"):
        fetch_vosk_engine(args.root)
    if args.engine in ("all", "moonshine"):
        fetch_voice_engine(args.root)


if __name__ == "__main__":
    main()
