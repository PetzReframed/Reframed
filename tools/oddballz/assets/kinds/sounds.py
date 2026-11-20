"""Sounds (custom type WAV) as the .wav files they are: sounds/<NAME>.wav, byte for byte.

Every Oddballz sound is a RIFF/WAVE file of plain PCM, so nothing is repaired or converted (Petz 5's sounds need
their headers put right; these do not). A resource that is not a RIFF/WAVE file stays raw (<NAME>.raw).
"""

from __future__ import annotations

from tools.petz.assets.kinds import stem
from tools.petz.assets.kinds._graphics import keep_raw

KIND = "sounds"
TYPES = ("WAV",)
README = "sounds/<NAME>.wav: the module's sounds (WAV resources), RIFF/WAVE PCM files, byte for byte."


def to_files(entries: list) -> dict:
    files = {}
    for entry in entries:
        if entry.data[:4] != b"RIFF" or entry.data[8:12] != b"WAVE":
            keep_raw(entry, files, KIND, "not a RIFF/WAVE file")
            continue
        entry.file, entry.note = f"{KIND}/{stem(entry)}.wav", {}
        files[entry.file] = entry.data
    return files


def from_files(files: dict, entries: list) -> dict:
    return {entry: files[entry.file] for entry in entries}
