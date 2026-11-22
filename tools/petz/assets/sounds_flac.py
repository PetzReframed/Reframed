"""The tree's PCM sounds as FLAC (Petz5Reframed-Docs/asset-layout.md "Sounds", converted-formats.md).

resources/petz/ holds an uncompressed sound as <stem>.flac, a standard FLAC file any player opens, and a recipe that puts
the .wav file's exact bytes back together: the value "sound" in the record that describes the file, the resource's
row in module.json or the file's row in index.json "files" (the "petz-sound-flac-v1" recipe of
web/shared/browser-sound-flac.js without its format, which index.json names once: "sounds"). The sounds kind writes and
reads .wav bytes as before: extract, add and accept store what it writes (rename, store); the build, verify and
accept read it back (waves, plain), every rebuilt file checked against the SHA-256 its recipe records. The header
values a module's note keeps ("shipped") are applied by the kind after that, to the rebuilt .wav, as before.

Which sounds: a .wav the packer takes (PCM of 8 or 16 bits, one or two channels) whose stream rebuilds it exactly and
is smaller than the file. An ADPCM sound, and a sound FLAC does not make smaller, stays a .wav file.

Decoding is the game's own: web/shared/browser-sound-flac.js, run by Node through tools/petz/sound_flac.mjs, so the build
needs Node.js and nothing else. Encoding uses the reference flac program, a development tool that is not part of the
repository: its folder comes from PETZ_FLAC_TOOLS (python -m tools.petz.assets ... --flac-tools DIR sets it). Each stream
is unpacked by the project's decoder and compared with the .wav before anything is stored. Without the tool nothing
is stored: packing refuses and says how to point at it. Only a test may pack with the project's own encoder, by asking
for it: PETZ_FLAC_ENCODER=own (its streams are larger).
"""

from __future__ import annotations

from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile

from tools.petz.assets.kinds import is_preview

FORMAT = "petz-sound-flac-v1"
SUFFIX = ".flac"
FOLDER = "sounds/"  # the sounds kind's folder in a module (tools/petz/assets/kinds/sounds.py)
LISTING = "sounds.json"
TOOLS = "PETZ_FLAC_TOOLS"
OWN = "PETZ_FLAC_ENCODER"  # tests only: "own" packs with the project's encoder instead of the reference flac program
BRIDGE = Path(__file__).resolve().parents[1] / "sound_flac.mjs"
# The bounds of web/shared/browser-sound-flac.js (BROWSER_SOUND_FLAC_LIMITS).
LIMIT_BYTES, LIMIT_RECIPE = 64 * 1024 * 1024, 1024 * 1024
ORDER = ("sha256", "size", "head", "tail")


class SoundError(ValueError):
    """A stream that does not rebuild its sound, or a sound the tree cannot hold as FLAC."""


def digest(data: bytes) -> str:
    return sha256(data).hexdigest()


def packs(data: bytes) -> bool:
    """Whether the packer takes a .wav file, read from its header as browserSoundFlacPack reads it: the first fmt
    chunk PCM of 8 or 16 bits and one or two channels, then a data chunk with at least one whole sample frame."""
    if len(data) > LIMIT_BYTES or len(data) < 12 or data[:4] != b"RIFF" or data[8:12] != b"WAVE":
        return False
    at, align = 12, None
    while at + 8 <= len(data):
        cid, size = struct.unpack_from("<4sI", data, at)
        start = at + 8
        if cid == b"fmt ":
            if align is not None or size < 16 or start + 16 > len(data):
                return False
            tag, channels, rate, _, align, bits = struct.unpack_from("<HHIIHH", data, start)
            if tag != 1 or channels not in (1, 2) or bits not in (8, 16) or align != channels * bits // 8 or not 1 <= rate <= 0xFFFFF:
                return False
        elif cid == b"data":
            if align is None:
                return False
            samples = min(size, len(data) - start) // align
            return samples >= 1 and (len(data) - samples * align) * 4 <= LIMIT_RECIPE
        at = start + size + (size & 1)
    return False


def compact(recipe: dict) -> dict:
    """A recipe of web/shared/browser-sound-flac.js as the tree's records keep it: without the format."""
    return {key: recipe[key] for key in ORDER if key in recipe}


def expand(record: dict) -> dict:
    """The full recipe of a tree record."""
    return {"format": FORMAT, **record}


def stored_name(path: str) -> str:
    return path[:-4] + SUFFIX


# --- the codec ----------------------------------------------------------------------------------------------------------

def tools() -> Path | None:
    """The folder holding the reference flac program (PETZ_FLAC_TOOLS), or None."""
    folder = os.environ.get(TOOLS)
    if not folder:
        return None
    if not shutil.which("flac", path=folder):
        raise SoundError(f"{TOOLS}={folder} does not hold the flac program")
    return Path(folder)


def encoder() -> str | None:
    """The reference flac program a sound is stored with, or None for the project's own encoder when a test asked for
    it (PETZ_FLAC_ENCODER=own). Without either, storing a sound is refused: there is no silent fallback."""
    where = tools()
    if where is None and os.environ.get(OWN) != "own":
        raise SoundError("storing a sound as FLAC needs the reference flac program (version 1.5.0): set PETZ_FLAC_TOOLS to "
                         r"its folder, for example C:\Tools\flac\flac-1.5.0-win\Win64, or pass --flac-tools DIR")
    return shutil.which("flac", path=str(where)) if where is not None else None


def _workers(count: int) -> int:
    return max(1, min(count, (os.cpu_count() or 2) // 2, 6))


def _bridge(tasks: list, weights: list, folder: Path) -> list:
    """Run tasks of tools/petz/sound_flac.mjs in a few Node processes; the results in task order."""
    node = shutil.which("node")
    if node is None:
        raise SoundError("The tree's PCM sounds are FLAC, which Node.js decodes for the build (tools/petz/sound_flac.mjs); "
                         "install Node.js")
    order = sorted(range(len(tasks)), key=lambda at: -weights[at])
    shares = [order[worker::_workers(len(tasks))] for worker in range(_workers(len(tasks)))]
    running = []
    for number, share in enumerate(shares):
        job = folder / f"job-{number}.json"
        job.write_text(json.dumps({"tasks": [tasks[at] for at in share]}), encoding="utf-8")
        running.append(subprocess.Popen([node, str(BRIDGE), str(job)], stdout=subprocess.PIPE, stderr=subprocess.PIPE))
    results: list = [None] * len(tasks)
    failure = None
    for share, process in zip(shares, running):
        out, err = process.communicate()
        if process.returncode:
            failure = f"tools/petz/sound_flac.mjs failed: {err.decode('utf-8', 'replace').strip()[-400:]}"
            continue
        for at, result in zip(share, json.loads(out)["results"]):
            results[at] = result
    if failure:
        raise SoundError(failure)
    return results


_WAVES: dict = {}  # sha256 of a stream and its recipe -> the .wav file (forget() empties it)


def unpack(items: list, strict: bool = True) -> list:
    """The .wav files of [(flac bytes, full recipe)], each checked against its recipe's SHA-256 by the unpacker. With
    strict a stream that does not rebuild raises SoundError; without, its place holds the SoundError."""
    keys = [digest(flac + json.dumps(recipe, sort_keys=True).encode("utf-8")) for flac, recipe in items]
    failed: dict = {}
    wanted = {key: item for key, item in zip(keys, items) if key not in _WAVES}
    if wanted:
        with tempfile.TemporaryDirectory(prefix="petz-flac-") as temp:
            folder, tasks = Path(temp), []
            for number, (flac, recipe) in enumerate(wanted.values()):
                (folder / f"{number}.flac").write_bytes(flac)
                tasks.append({"op": "unpack", "flac": str(folder / f"{number}.flac"), "recipe": recipe,
                              "out": str(folder / f"{number}.wav")})
            weights = [len(flac) for flac, _ in wanted.values()]
            for number, (key, result) in enumerate(zip(wanted, _bridge(tasks, weights, folder))):
                if result.get("ok"):
                    _WAVES[key] = (folder / f"{number}.wav").read_bytes()
                else:
                    failed[key] = SoundError(result.get("error", "unknown"))
    for key in keys:
        if strict and key in failed:
            raise failed[key]
    return [failed[key] if key in failed else _WAVES[key] for key in keys]


def forget() -> None:
    """Let go of the .wav files unpack keeps (a build holds every sound of the tree at once)."""
    _WAVES.clear()


_PACKED: dict = {}  # sha256 of a .wav file -> (full recipe, flac) or a SoundError: equal files are one stream


def pack(wavs: list) -> list:
    """[(full recipe, flac bytes)] for .wav files; each pair is unpacked again and compared before it is answered. A
    file that does not pack, or whose stream does not rebuild it, has a SoundError in its place. Encoding needs the
    reference flac program (encoder())."""
    wanted = {digest(wav): wav for wav in wavs}
    wanted = {key: wav for key, wav in wanted.items() if key not in _PACKED}
    if wanted:
        tool = encoder()
        with tempfile.TemporaryDirectory(prefix="petz-flac-") as temp:
            folder, tasks = Path(temp), []
            for number, wav in enumerate(wanted.values()):
                (folder / f"{number}.wav").write_bytes(wav)
                tasks.append({"op": "pack", "wav": str(folder / f"{number}.wav"), "flac": str(folder / f"{number}.flac"),
                              "tool": tool})
            results = _bridge(tasks, [len(wav) for wav in wanted.values()], folder)
            for number, (key, result) in enumerate(zip(wanted, results)):
                _PACKED[key] = ((result["recipe"], (folder / f"{number}.flac").read_bytes()) if result.get("ok")
                                else SoundError(f"the sound does not pack ({result.get('error', 'unknown')})"))
    return [_PACKED[digest(wav)] for wav in wavs]


def decode(flac: bytes) -> bytes:
    """Any FLAC file of 8 or 16 bits and one or two channels (one an audio editor saved) as a plain .wav file: the
    44-byte header and its samples, by the project's decoder."""
    with tempfile.TemporaryDirectory(prefix="petz-flac-") as temp:
        folder = Path(temp)
        (folder / "edited.flac").write_bytes(flac)
        result = _bridge([{"op": "wave", "flac": str(folder / "edited.flac"), "out": str(folder / "edited.wav")}], [0], folder)[0]
        if not result.get("ok"):
            reason = result.get("error", "unknown")
            raise SoundError("the tree holds sounds of 8 or 16 bits and one or two channels; save it that way" if reason == "format"
                             else f"the project's FLAC decoder does not read it ({reason})")
        return (folder / "edited.wav").read_bytes()


def edited(flac: bytes, original: dict | None = None) -> bytes:
    """The .wav file a .flac that was changed in an audio editor stands for: its samples in a plain .wav file. With
    the (full) recipe of the original it replaced, the original stream put back gives the original .wav."""
    if original is not None:
        first = unpack([(flac, original)], strict=False)[0]
        if not isinstance(first, SoundError):
            return first
    return decode(flac)


# --- the tree -----------------------------------------------------------------------------------------------------------

def rename(files: dict, entries: list, slots: set | None = None) -> set:
    """Give every sound the sounds kind wrote (sounds/<NAME>.wav) that the tree stores as FLAC its name there,
    <NAME>.flac: in files, in the entries that name it and in the kind's sounds.json. Returns those names; their values
    stay the .wav files until store() packs them.
    Without slots (extract, add) a sound is stored as FLAC when its stream rebuilds it and is smaller than the file
    (pack(), which needs the encoder). With slots (accept: the module's .flac files as its records name them) a sound
    keeps the form its place has, whatever the size, while the packer takes it."""
    names = [path for path in files if path.startswith(FOLDER) and path.lower().endswith(".wav") and not is_preview(path)
             and packs(files[path])]
    if slots is None:
        made = pack([files[path] for path in names])
        names = [path for path, result in zip(names, made)
                 if not isinstance(result, SoundError) and len(result[1]) < len(files[path])]
    else:
        names = [path for path in names if stored_name(path) in slots]
    moved = {}
    for path in names:
        new = stored_name(path)
        if any(new.lower() == other.lower() for other in files):
            raise SoundError(f"{path} and {new} would be one file in the tree")
        files[new] = files.pop(path)
        moved[path] = new
        for entry in entries:
            if entry.file == path:
                entry.file = new
    if moved and LISTING in files:
        files[LISTING] = relist(files[LISTING], moved)
    return set(moved.values())


def relist(listing: bytes, moved: dict) -> bytes:
    """The kind's sounds.json with the files of moved ({old path: new path}) under their new names."""
    from tools.petz.assets.kinds.sounds import listing as write
    rows = json.loads(listing)
    return write({name: {**row, "file": moved.get(row["file"], row["file"])} for name, row in rows.items()})


def store(files: dict, held: set) -> dict:
    """Pack the .wav files that files holds under the names held: each value becomes the .flac bytes. Returns {name:
    the recipe as the tree records it}."""
    names, records = sorted(held), {}
    for name, made in zip(names, pack([files[name] for name in names])):
        if isinstance(made, SoundError):
            raise SoundError(f"{name}: {made}")
        files[name] = made[1]
        records[name] = compact(made[0])
    return records


def waves(game: Path, folder: str, rows: list, files: dict, strict: bool = True) -> dict:
    """files (a module folder's, by module path) with every sound its module.json rows record replaced by the .wav it
    rebuilds. Without strict a stream that does not rebuild keeps its place as the SoundError."""
    held = list(dict((row["file"], row["sound"]) for row in rows if "sound" in row and row["file"] in files).items())
    if not held:
        return files
    try:
        made = unpack([(files[path], expand(record)) for path, record in held], strict)
    except SoundError as error:
        raise SoundError(f"{folder}: a sound does not rebuild its recorded .wav ({error})") from error
    return {**files, **{path: wav for (path, _), wav in zip(held, made)}}


def plain(game: Path, row: dict) -> bytes:
    """A plain file of the tree as the build copies it: for a sound the .wav it rebuilds, anything else as
    tools/petz/assets/pictures.py plain() gives it."""
    if "sound" not in row:
        from tools.petz.assets import pictures
        return pictures.plain(game, row)
    data = (Path(game) / row.get("storedAt", row["tree"])).read_bytes()
    try:
        return unpack([(data, expand(row["sound"]))])[0]
    except SoundError as error:
        raise SoundError(f"{row['tree']} does not rebuild its recorded .wav ({error})") from error


def recorded(game: Path, index: dict) -> list:
    """[(tree path, flac bytes, full recipe)] of every sound the tree's records name."""
    from tools.petz.assets.build import read_file
    game, found = Path(game), []
    for row in index["modules"]:
        doc = json.loads((game / row["tree"] / "module.json").read_text(encoding="utf-8"))
        for path, record in dict((entry["file"], entry["sound"]) for entry in doc["entries"] if "sound" in entry).items():
            found.append((f"{row['tree']}/{path}", read_file(game, row["tree"], path, doc.get("shared", {})), expand(record)))
    for row in index["files"]:
        if "sound" in row:
            found.append((row["tree"], (game / row.get("storedAt", row["tree"])).read_bytes(), expand(row["sound"])))
    return found


def streams(game: Path, index: dict | None = None) -> dict:
    """{SHA-256 of the bytes a sound has in the game (a module's resource, a plain file): its .flac file} for every
    sound the tree's records name: what the application bundle ships (tools/petz/bundle_jxl.py)."""
    from tools.petz.assets.build import place
    game, found = Path(game), {}
    if index is None:
        index = json.loads((game / "index.json").read_text(encoding="utf-8"))
    for row in index["modules"]:
        doc = json.loads((game / row["tree"] / "module.json").read_text(encoding="utf-8"))
        for entry in doc["entries"]:
            if "sound" in entry:
                found.setdefault(entry["sha256"], game / place(row["tree"], entry["file"], doc.get("shared", {})))
    for row in index["files"]:
        if "sound" in row:
            found.setdefault(row["sha256"], game / row.get("storedAt", row["tree"]))
    return found


def warm(game: Path, index: dict) -> int:
    """Unpack every sound of the tree at once (several processes), so the build's reads find them; returns their
    number. A stream that does not rebuild is reported by the read that needs it."""
    found = recorded(game, index)
    unpack([(flac, recipe) for _, flac, recipe in found], strict=False)
    return len(found)


def check(game: Path, problems: list) -> int:
    """verify: every .flac of the tree rebuilds the .wav its recipe records; returns their number."""
    index = json.loads((Path(game) / "index.json").read_text(encoding="utf-8"))
    found = recorded(game, index)
    for (path, _, _), made in zip(found, unpack([(flac, recipe) for _, flac, recipe in found], strict=False)):
        if isinstance(made, SoundError):
            problems.append(f"sounds: {path} does not rebuild its recorded .wav ({made})")
    return len(found)


def convert(game: Path, *, dry_run: bool = False, log=print) -> dict:
    """python -m tools.petz.assets sounds: store every PCM sound the tree still holds as a .wav file (a module's
    sounds/<NAME>.wav, a plain file) as <stem>.flac with its recipe in the records, and remove the .wav. Every stream
    is unpacked and compared with its .wav before anything in the tree changes; a sound whose stream does not rebuild
    it or is not smaller stays a .wav and is listed. A second run converts nothing more; one that was interrupted is
    finished by running it again. With dry_run nothing is written. Returns the totals it logs."""
    from tools.petz.assets.add import mark_same
    from tools.petz.assets.edit import edits
    from tools.petz.assets.extract import module_json, put
    from tools.petz.assets.index import write_index
    from tools.petz.assets.kinds import kinds as registered_kinds
    game = Path(game).resolve()
    if edits(game):
        raise SoundError("the tree records accepted edits; convert a tree without them")
    index = json.loads((game / "index.json").read_text(encoding="utf-8"))
    docs, jobs, done, leftovers = {}, {}, 0, []  # jobs: tree path of the .wav -> (the record to change, its key naming the file, module)
    for row in index["modules"]:
        doc = docs[row["tree"]] = json.loads((game / row["tree"] / "module.json").read_text(encoding="utf-8"))
        for entry in doc["entries"]:
            if entry["kind"] == "sounds" and entry["file"].lower().endswith(".wav") and "sound" not in entry:
                jobs[f"{row['tree']}/{entry['file']}"] = (entry, "file", row["tree"])
            elif "sound" in entry:
                done += 1
                leftovers.append((f"{row['tree']}/{entry['file']}", entry["sound"]))
    for row in index["files"]:
        if row["tree"].lower().endswith(".wav") and "sound" not in row and "storedAt" not in row:
            jobs[row["tree"]] = (row, "tree", None)
        elif "sound" in row:
            done += 1
            leftovers.append((row["tree"], row["sound"]))
    data = {path: (game / path).read_bytes() for path in jobs}
    totals = {"wavFiles": len(jobs), "alreadyFlac": done, "pcm": 0, "different": 0, "converted": 0, "wavBytes": 0,
              "flacBytes": 0, "notSmaller": [], "failed": []}
    jobs = {path: job for path, job in jobs.items() if packs(data[path])}
    totals["pcm"], totals["different"] = len(jobs), len({digest(data[path]) for path in jobs})
    packed = dict(zip(jobs, pack([data[path] for path in jobs])))
    for path in list(jobs):
        if isinstance(packed[path], SoundError):
            totals["failed"].append(f"{path}: {packed[path]}")
        elif len(packed[path][1]) >= len(data[path]):
            totals["notSmaller"].append(f"{path}: {len(data[path])} bytes as .wav, {len(packed[path][1])} as .flac")
        else:
            continue
        del jobs[path]
    totals["converted"] = len(jobs)
    totals["wavBytes"] = sum(len(data[path]) for path in jobs)
    totals["flacBytes"] = sum(len(packed[path][1]) for path in jobs)
    # A .wav an interrupted run left beside the .flac that rebuilds exactly it (the index was written, the file not
    # yet removed). Any other .wav beside a .flac is somebody's edit and stays.
    stale = [game / path[:-len(SUFFIX)] for path, _ in leftovers]
    stale = [path.with_name(path.name + ".wav") for path in stale]
    stale = [path for path, (_, record) in zip(stale, leftovers) if path.is_file() and digest(path.read_bytes()) == record["sha256"]]
    for line in totals["notSmaller"]:
        log(f"stays .wav (FLAC is not smaller): {line}")
    for line in totals["failed"]:
        log(f"stays .wav (not stored): {line}")
    log(f"{'Would store' if dry_run else 'Stored'} {totals['converted']} of {totals['pcm']} PCM sounds as FLAC "
        f"({len({digest(data[path]) for path in jobs})} different, {totals['wavBytes']} -> {totals['flacBytes']} bytes); "
        f"{len(totals['notSmaller'])} are not smaller and {len(totals['failed'])} failed and stay .wav; "
        f"{totals['wavFiles'] - totals['pcm']} other .wav files (ADPCM) are untouched; {done} were FLAC already"
        + (f"; {len(stale)} .wav files left by an interrupted run {'would be' if dry_run else 'were'} removed" if stale else ""))
    if dry_run or not (jobs or stale):
        return totals
    assets = {row["path"]: row for row in index["assets"]}
    moved: dict = {}  # module -> {old module path: new}
    for path, (record, key, tree) in jobs.items():
        recipe, flac = packed[path]
        put(game / stored_name(path), flac, set())
        if tree is not None:
            moved.setdefault(tree, {})[record[key]] = stored_name(record[key])
            assets[path].update(path=stored_name(path), size=len(flac), sha256=digest(flac))
        record[key] = stored_name(record[key])
        record["sound"] = compact(recipe)
    for tree, names in sorted(moved.items()):
        listing = relist((game / tree / LISTING).read_bytes(), names)
        put(game / tree / LISTING, listing, set())
        assets[f"{tree}/{LISTING}"].update(size=len(listing), sha256=digest(listing))
        put(game / tree / "module.json", module_json(docs[tree]), set())
    if jobs:
        index["sounds"] = {"format": FORMAT}
        position = {row["tree"]: at for at, row in enumerate(index["modules"])}  # extract's order: by the new names
        index["assets"].sort(key=lambda row: (position[row["module"]], row["path"].removeprefix(row["module"] + "/").lower()))
        mark_same(index)
        for name, payload in write_index(index, registered_kinds()).items():
            put(game / name, payload, set())
    for path in [*(game / path for path in jobs), *stale]:
        path.unlink()
    return totals
