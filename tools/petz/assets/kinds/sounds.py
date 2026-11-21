"""Sound resources (custom type WAV) as .wav files that ordinary players open, rebuilt to the exact resource bytes.

Every WAV resource of the game is a RIFF/WAVE file (PCM, IMA ADPCM or Microsoft ADPCM). One that is already a valid
RIFF/WAVE file is stored unchanged. Most shipped resources are not quite valid: the tool that packed the modules wrote
the RIFF size as the file length (7 or 8 bytes too large), left an odd final chunk without its pad byte, and for IMA
ADPCM wrote a data size that counts only the sample nibbles (fact // 2), so the block headers and the end of the audio
lie outside the data chunk. Those defects sit in header fields only: the .wav gets correct sizes (the audio bytes are
untouched) and the entry's note keeps the shipped values, which from_files writes back. That is an exact two-way
conversion. A resource it cannot express keeps its exact bytes (<NAME>.raw, the source) next to a decoded PCM
<NAME>.preview.wav that is only for listening.

The tree stores a PCM .wav this kind writes as <NAME>.flac with a recipe that rebuilds the .wav exactly, where that is
smaller (tools/petz/assets/sounds_flac.py, which also puts that name in entry.file and sounds.json); from_files receives
the rebuilt .wav bytes under that name. ADPCM sounds stay .wav files.

Files are named by the resource name. The game's sound lists (TXT resources that start with "Sounds root path=", whose
zero-based rows are the sound ids scripts play and which the game resolves to WAV resources by file stem) give each
sound's label (the list's own spelling, e.g. CaseButt01) and its original folder. A sound library (a module without
a sound list of its own: the three Snd DLLs) gets a sub-folder per original folder that holds two or more of its sounds
(case/, door/, minigames/, kitten/, puppy/ ...). sounds.json lists every sound of the module, one per line: file, label,
format and the list rows that name it.
"""

from __future__ import annotations

from collections import Counter
from hashlib import sha256
import json
from pathlib import PureWindowsPath
import struct

from tools.petz.assets.kinds import safe_name, stem

KIND = "sounds"
TYPES = ("WAV",)
README = ("sounds/<NAME>.flac: an uncompressed (PCM) sound of the module (a WAV resource) as a FLAC file, with the recipe "
          "that rebuilds its .wav byte for byte in module.json (\"sound\"); sounds/<NAME>.wav: the other sounds as "
          "RIFF/WAVE files (IMA or Microsoft ADPCM, and a PCM sound FLAC does not make smaller) that "
          "desktop players open; in the three sound libraries, in sub-folders named "
          "after the game's own sound folders. Most "
          "shipped sounds had wrong header sizes; their .wav has them corrected and the note in module.json keeps the "
          "shipped values, which the build writes back. sounds.json, one line per sound: its label (its spelling in "
          "the game's sound lists), format and the sound-list rows that name it (list module, list, sound id).")
CODECS = {1: "PCM", 2: "Microsoft ADPCM", 17: "IMA ADPCM"}
LIST_HEADER = b"Sounds root path="
# Original folder names that say nothing about a group of sounds; a group is named by the last other component.
GENERIC_FOLDERS = {"", ".", "art", "sprites", "sounds", "ptzfiles", "sharedsnd"}
_table: dict | None = None  # set by prepare(): the sound lists of every module


def _walk(data: bytes, offset: int) -> tuple[list[tuple[bytes, int, int]], int]:
    """(id, size, header offset) of each chunk from offset, and where the last one ends (pad byte included)."""
    chunks = []
    while offset + 8 <= len(data):
        cid, size = struct.unpack_from("<4sI", data, offset)
        chunks.append((cid, size, offset))
        offset += 8 + size + (size & 1)
    return chunks, offset


def _tiles(data: bytes, offset: int) -> bool:
    """Whether data[offset:] is a run of chunks with printable FOURCC ids that ends exactly at the end."""
    chunks, end = _walk(data, offset)
    return end == len(data) and all(all(32 <= c <= 126 for c in cid) for cid, _, _ in chunks)


def _adpcm_bytes(fmt: bytes, samples: int) -> int | None:
    """Bytes a mono ADPCM stream needs for samples (the fact count); None for other formats."""
    tag, channels, _, _, block = struct.unpack_from("<HHIIH", fmt)
    header, first = {17: (4, 1), 2: (7, 2)}.get(tag, (0, 0))
    if channels != 1 or not header or block <= header:
        return None
    full, rest = divmod(samples, (block - header) * 2 + first)
    return full * block + (header + (rest - first + 1) // 2 if rest else 0)


def _understated(data: bytes, chunks: list, index: int) -> bool:
    """The data chunk at chunks[index] stops before the audio does: its size is below what the fact count needs and
    what follows it is not chunks (the Petz IMA packing counted only the sample nibbles)."""
    fmt = next((data[at + 8:at + 8 + size] for cid, size, at in chunks[:index] if cid == b"fmt "), b"")
    fact = next((data[at + 8:at + 12] for cid, size, at in chunks[:index] if cid == b"fact" and size >= 4), b"")
    _, size, at = chunks[index]
    if len(fmt) < 16 or len(fact) < 4 or at + 8 + size >= len(data):
        return False
    need = _adpcm_bytes(fmt, struct.unpack("<I", fact)[0])
    return need is not None and size < need and not _tiles(data, at + 8 + size + (size & 1))


def wav_problems(data: bytes) -> list[str]:
    """Why data is not a valid RIFF/WAVE file that ordinary players decode completely; empty when it is."""
    if len(data) < 12 or data[:4] != b"RIFF" or data[8:12] != b"WAVE":
        return ["not a RIFF/WAVE file"]
    problems = []
    if struct.unpack_from("<I", data, 4)[0] != len(data) - 8:
        problems.append("RIFF size differs from the file length")
    chunks, end = _walk(data, 12)
    if end != len(data):
        problems.append("chunks do not end at the end of the file")
    ids = [cid for cid, _, _ in chunks]
    if ids.count(b"fmt ") != 1 or ids.count(b"data") != 1 or ids.index(b"fmt ") > ids.index(b"data"):
        return problems + ["not one fmt chunk followed by one data chunk"]
    _, size, at = chunks[ids.index(b"fmt ")]
    tag = struct.unpack_from("<H", data, at + 8)[0] if size >= 16 and at + 24 <= len(data) else None
    if tag not in CODECS:
        problems.append(f"codec {tag} is not one ordinary players decode")
    if _understated(data, chunks, ids.index(b"data")):
        problems.append("the data chunk ends before the audio does")
    return problems


def restore(wav: bytes, shipped: dict) -> bytes:
    """The shipped resource bytes from a corrected .wav and the header values normalize() recorded."""
    out = bytearray(wav[:-1] if shipped.get("padAdded") else wav)
    if "dataSize" in shipped:
        at = next(at for cid, _, at in _walk(wav, 12)[0] if cid == b"data")
        struct.pack_into("<I", out, at + 4, shipped["dataSize"])
    if "riffSize" in shipped:
        struct.pack_into("<I", out, 4, shipped["riffSize"])
    return bytes(out)


def normalize(data: bytes) -> tuple[bytes, dict] | None:
    """(wav, shipped): a valid RIFF/WAVE file made from data by correcting only header sizes (and adding a missing final
    pad byte), and the shipped values it replaced; None when data needs more than that."""
    if len(data) < 12 or data[:4] != b"RIFF" or data[8:12] != b"WAVE":
        return None
    chunks, _ = _walk(data, 12)
    index = next((i for i, (cid, _, _) in enumerate(chunks) if cid == b"data"), None)
    if index is None or any(at + 8 + size > len(data) for _, size, at in chunks[:index]):
        return None
    _, declared, at = chunks[index]
    rest = len(data) - at - 8
    size = rest if declared > rest or _understated(data, chunks, index) else declared
    out = bytearray(data)
    struct.pack_into("<I", out, at + 4, size)
    padded = _walk(out, 12)[1] == len(out) + 1
    if padded:
        out.append(0)
    struct.pack_into("<I", out, 4, len(out) - 8)
    wav = bytes(out)
    shipped = {key: old for key, old, new in (("riffSize", struct.unpack_from("<I", data, 4)[0], len(wav) - 8),
                                              ("dataSize", declared, size)) if old != new}
    if padded:
        shipped["padAdded"] = True
    if wav_problems(wav) or restore(wav, shipped) != data:
        return None
    return wav, shipped


def describe(data: bytes) -> str:
    """Format in a few words for the index, e.g. "IMA ADPCM, 22050 Hz, mono, 0.854 s"."""
    chunks, _ = _walk(data, 12)
    fmt = next((data[at + 8:at + 24] for cid, size, at in chunks if cid == b"fmt " and size >= 16
                and at + 24 <= len(data)), None)
    if data[:4] != b"RIFF" or fmt is None:
        return "not RIFF/WAVE"
    tag, channels, rate, _, block, bits = struct.unpack("<HHIIHH", fmt)
    fact = next((struct.unpack_from("<I", data, at + 8)[0] for cid, size, at in chunks if cid == b"fact" and size >= 4),
                None)
    stored = next((min(size, len(data) - at - 8) for cid, size, at in chunks if cid == b"data"), 0)
    samples = stored // block if tag == 1 and block else fact
    words = [f"PCM {bits}-bit" if tag == 1 else CODECS.get(tag, f"codec {tag}"), f"{rate} Hz",
             {1: "mono", 2: "stereo"}.get(channels, f"{channels} channels")]
    return ", ".join(words + ([f"{samples / rate:.3f} s"] if samples is not None and rate else []))


def to_file(data: bytes) -> tuple[dict[str, bytes], dict]:
    """One resource as {suffix: bytes} (".wav", or ".raw" + ".preview.wav") and its conversion note."""
    problems = wav_problems(data)
    if not problems:
        return {".wav": data}, {}
    normalized = normalize(data)
    if normalized is not None:  # "shipped" names the header values the build writes back (see README)
        wav, shipped = normalized
        return {".wav": wav}, {"shipped": shipped, "wavSha256": sha256(wav).hexdigest()}
    files = {".raw": data}
    note = {"raw": "; ".join(problems) + " (the .raw is the source; the .preview.wav is a decoded copy to listen to)"}
    try:
        from server.petz.audio import decode_wave
        files[".preview.wav"] = decode_wave(data)[1]
    except Exception as exc:
        note["preview"] = f"none: {exc}"
    return files, note


def from_file(files: dict[str, bytes], note: dict) -> bytes:
    """Inverse of to_file. A .wav that no longer matches its note (a sound someone replaced) is used as it is."""
    if "raw" in note:
        return files[".raw"]
    wav = files[".wav"]
    if "shipped" in note and sha256(wav).hexdigest() == note["wavSha256"]:
        return restore(wav, note["shipped"])
    return wav


def sound_lists(entries) -> list[tuple[str, str, str, list[str]]]:
    """(list module install path, list name, root path, rows) of every sound list among the entries."""
    return [(entry.install, entry.name, rows[0][len(LIST_HEADER):], rows[1:])
            for entry in entries if entry.type == "TXT" and entry.data and entry.data.startswith(LIST_HEADER)
            for rows in [entry.data.decode("cp1252").splitlines()]]


def sound_table(lists) -> dict[str, dict]:
    """{STEM: {"label", "folders": {original folder: rows}, "lists": {"<module> <list>": [sound ids]}}} from
    sound_lists(); a sound id is the zero-based row after the header, as the game's GetSoundName reads it."""
    table = {}
    for module, name, root, rows in lists:
        for number, row in enumerate(rows):
            if not row.strip():
                continue
            path = PureWindowsPath(row.strip())
            if root.strip() not in ("", "."):
                path = PureWindowsPath(root.strip()) / path
            entry = table.setdefault(path.stem.upper(), {"label": path.stem, "folders": Counter(), "lists": {}})
            entry["folders"][str(path.parent).lower()] += 1
            entry["lists"].setdefault(f"{module.removeprefix('Resource/')} {name}", []).append(number)
    return table


def prepare(entries) -> None:
    """Read the sound lists of every module (extract calls this once, before any to_files) for labels and groups."""
    global _table
    _table = sound_table(sound_lists(entries))


def _group(folder: str) -> str:
    parts = [part for part in PureWindowsPath(folder).parts if part.lower() not in GENERIC_FOLDERS]
    return safe_name(parts[-1]) if parts else ""


def _paths(entries, table: dict) -> dict:
    """entry -> file stem inside KIND/: the resource name. A sound library (a module without a sound list of its own,
    whose sounds other modules' lists name) puts them in a sub-folder per original folder of those lists when they
    come from several and the folder holds two or more of them."""
    if sound_lists(entries[0].module_entries if entries else []):
        return {entry: stem(entry) for entry in entries}
    known = {entry: table.get(str(entry.name).upper()) for entry in entries}
    weight = Counter(folder for row in known.values() if row for folder in row["folders"])
    groups = {entry: _group(max(sorted(row["folders"]), key=weight.__getitem__)) for entry, row in known.items() if row}
    sizes = Counter(groups.values())
    used = {group for group, count in sizes.items() if group and count >= 2} if len(sizes) >= 2 else set()
    return {entry: (f"{groups[entry]}/" if groups.get(entry) in used else "") + stem(entry) for entry in entries}


def to_files(entries: list) -> dict:
    table = _table if _table is not None else sound_table(sound_lists(entries[0].module_entries if entries else []))
    files, index = {}, {}
    for entry, base in _paths(entries, table).items():
        parts, note = to_file(entry.data)
        for suffix, data in parts.items():
            files[f"{KIND}/{base}{suffix}"] = data
        entry.file = f"{KIND}/{base}{'.raw' if 'raw' in note else '.wav'}"
        row = table.get(str(entry.name).upper())
        entry.note = {"label": row["label"] if row else str(entry.name), **note}
        index[str(entry.name)] = {"file": entry.file, "label": entry.note["label"], "format": describe(entry.data),
                                  **({"lists": row["lists"]} if row else {})}
    if entries:
        files[f"{KIND}.json"] = listing(index)
    return files


def listing(index: dict) -> bytes:
    """sounds.json: one line per sound."""
    return ("{\n" + ",\n".join(f" {json.dumps(name)}: {json.dumps(row)}" for name, row in index.items()) + "\n}\n").encode("utf-8")


def from_files(files: dict, entries: list) -> dict:
    result = {}
    for entry in entries:
        base = entry.file.rsplit(".", 1)[0]
        found = {suffix: files[base + suffix] for suffix in (".wav", ".raw") if base + suffix in files}
        if base + ".flac" in files:  # a PCM sound the tree stores as FLAC: the pipeline hands its rebuilt .wav bytes
            found[".wav"] = files[base + ".flac"]
        result[entry] = from_file(found, entry.note)
    return result
