"""Read local sound resources and convert supported WAV payloads to browser PCM."""

from array import array
import argparse
from functools import lru_cache
from hashlib import sha256
import io
import json
import logging
from pathlib import Path, PureWindowsPath
import struct
import sys
import tempfile
import threading
from urllib.parse import quote
import wave

from server.petz.asset_root import ASSET_ROOT
from server.petz.assets import AssetError, AssetStore

MAX_SAMPLES = 1_000_000
AUDIO_ROOT = ASSET_ROOT / "audio"
CACHE_VERSION = 1
LOG = logging.getLogger("petz")
IMA_STEPS = (
    7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31,
    34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143,
    157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544,
    598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707,
    1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871,
    5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635,
    13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767,
)
IMA_INDEX = (-1, -1, -1, -1, 2, 4, 6, 8)
MS_ADAPT = (230, 230, 230, 230, 307, 409, 512, 614, 768, 614, 512, 409, 307, 230, 230, 230)


def decode_wave(data: bytes) -> tuple[dict, bytes]:
    if len(data) < 12 or data[:4] != b"RIFF" or data[8:12] != b"WAVE":
        raise AssetError("Sound resource is not RIFF/WAVE")
    fmt = payload = None
    warnings = []
    sample_count = None
    offset = 12
    while offset + 8 <= len(data):
        kind, size = struct.unpack_from("<4sI", data, offset)
        offset += 8
        if size > len(data) - offset:
            raise AssetError("Truncated WAV chunk")
        chunk = data[offset:offset + size]
        if kind == b"fmt ":
            if fmt is not None:
                raise AssetError("Duplicate WAV format chunk")
            fmt = chunk
        elif kind == b"fact":
            if len(chunk) < 4 or sample_count is not None:
                raise AssetError("Invalid WAV fact chunk")
            sample_count = struct.unpack_from("<I", chunk)[0]
        elif kind == b"data":
            payload = chunk
            data_offset = offset
            break
        offset += size + (size & 1)
    if fmt is None or len(fmt) < 16 or payload is None:
        raise AssetError("WAV requires format and data chunks")
    tag, channels, rate, _, block, bits = struct.unpack_from("<HHIIHH", fmt)
    if channels not in (1, 2) or not 4000 <= rate <= 192000:
        raise AssetError("Only mono/stereo WAV at 4-192 kHz is supported")
    if tag == 1:
        if bits not in (8, 16) or block != channels * bits // 8 or len(payload) % block:
            raise AssetError("Invalid or unsupported PCM WAV format")
        count = len(payload) // block
        pcm = payload
        width = bits // 8
    elif tag == 17:
        if (channels != 1 or bits != 4 or block < 4 or len(fmt) < 20 or
                struct.unpack_from("<H", fmt, 16)[0] < 2 or
                struct.unpack_from("<H", fmt, 18)[0] != (block - 4) * 2 + 1):
            raise AssetError("Invalid mono IMA ADPCM format")
        if sample_count is None:
            raise AssetError("IMA ADPCM requires a fact sample count")
        # Original packed resources sometimes count only sample nibbles, omitting block headers.
        riff_excess = struct.unpack_from("<I", data, 4)[0] + 8 - len(data)
        if riff_excess in (7, 8) and len(payload) == sample_count // 2 and data_offset + len(payload) < len(data):
            payload = data[data_offset:]
            warnings.append("Repaired Petz IMA data length that omitted block headers; stored payload and fact count used.")
        complete, remaining = divmod(len(payload), block)
        capacity = complete * ((block - 4) * 2 + 1) + (max(0, remaining - 4) * 2 + 1 if remaining else 0)
        if capacity > MAX_SAMPLES:
            raise AssetError("Decoded sound exceeds the sample budget")
        samples = array("h")
        for start in range(0, len(payload), block):
            encoded = payload[start:start + block]
            if len(encoded) < 4:
                raise AssetError("Truncated IMA ADPCM block header")
            predictor, index, reserved = struct.unpack_from("<hBB", encoded)
            if index > 88 or reserved:
                raise AssetError("Invalid IMA ADPCM block state")
            samples.append(predictor)
            for byte in encoded[4:]:
                for nibble in (byte & 15, byte >> 4):
                    step = IMA_STEPS[index]
                    delta = (step >> 3) + (step if nibble & 4 else 0)
                    delta += (step >> 1) if nibble & 2 else 0
                    delta += (step >> 2) if nibble & 1 else 0
                    predictor = max(-32768, min(32767, predictor + (-delta if nibble & 8 else delta)))
                    index = max(0, min(88, index + IMA_INDEX[nibble & 7]))
                    samples.append(predictor)
    elif tag == 2:
        if channels != 1 or bits != 4 or block < 7 or len(fmt) < 22 or sample_count is None:
            raise AssetError("Invalid or unsupported Microsoft ADPCM format")
        per_block, coefficient_count = struct.unpack_from("<HH", fmt, 18)
        if (per_block != (block - 7) * 2 + 2 or not 1 <= coefficient_count <= 256 or
                len(fmt) < 22 + coefficient_count * 4):
            raise AssetError("Invalid Microsoft ADPCM coefficient table")
        complete, remaining = divmod(len(payload), block)
        capacity = complete * per_block + (max(0, remaining - 7) * 2 + 2 if remaining else 0)
        if capacity > MAX_SAMPLES:
            raise AssetError("Decoded sound exceeds the sample budget")
        coefficients = [struct.unpack_from("<hh", fmt, 22 + i * 4) for i in range(coefficient_count)]
        samples = array("h")
        for start in range(0, len(payload), block):
            encoded = payload[start:start + block]
            if len(encoded) < 7:
                raise AssetError("Truncated Microsoft ADPCM block header")
            predictor, delta, recent, previous = struct.unpack_from("<BHhh", encoded)
            if predictor >= coefficient_count:
                raise AssetError("Invalid Microsoft ADPCM predictor")
            first, second = coefficients[predictor]
            samples.extend((previous, recent))
            for byte in encoded[7:]:
                for nibble in (byte >> 4, byte & 15):
                    signed = nibble if nibble < 8 else nibble - 16
                    value = (recent * first + previous * second) // 256 + signed * delta
                    value = max(-32768, min(32767, value))
                    previous, recent = recent, value
                    delta = max(16, MS_ADAPT[nibble] * delta // 256)
                    samples.append(value)
    else:
        raise AssetError(f"Unsupported WAV codec {tag}; only PCM and mono IMA/Microsoft ADPCM are decoded")
    if tag in (2, 17):
        if sample_count == len(samples) + 1:
            warnings.append("Original fact count overstates the available audio by one sample; no sample fabricated.")
            sample_count = len(samples)
        if not 0 < sample_count <= len(samples):
            raise AssetError("WAV fact sample count exceeds decoded data or is empty")
        samples = samples[:sample_count]
        count = len(samples)
        if sys.byteorder != "little":
            samples.byteswap()
        pcm = samples.tobytes()
        width = 2
    if not 0 < count <= MAX_SAMPLES:
        raise AssetError("Decoded sound must contain 1 to 1000000 samples")
    output = io.BytesIO()
    with wave.open(output, "wb") as writer:
        writer.setnchannels(channels)
        writer.setsampwidth(width)
        writer.setframerate(rate)
        writer.writeframes(pcm)
    if struct.unpack_from("<I", data, 4)[0] + 8 != len(data):
        warnings.append("Original RIFF length differs from resource size; bounded data chunk used.")
    return {"codec": tag, "channels": channels, "sampleRate": rate, "sampleCount": count,
            "duration": count / rate, "warnings": warnings}, output.getvalue()


def atomic_write(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent, prefix=".audio-", delete=False) as stream:
            temporary = Path(stream.name)
            stream.write(data)
        temporary.replace(path)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


class AudioAssets:
    def __init__(self, root: Path = AUDIO_ROOT):
        self.root = root.resolve()
        self.manifest = self.root / "manifest.json"
        self.lock = threading.RLock()
        self.entries = {}
        if self.manifest.exists():
            try:
                saved = json.loads(self.manifest.read_text(encoding="utf-8"))
            except (ValueError, UnicodeError) as exc:
                raise AssetError("Invalid generated audio manifest") from exc
            if not isinstance(saved, dict) or not isinstance(saved.get("entries"), dict):
                raise AssetError("Invalid generated audio manifest structure")
            if saved.get("version") == CACHE_VERSION:
                self.entries = saved["entries"]
            else:
                LOG.warning("Generated audio converter version changed; assets will be regenerated")

    def save(self) -> None:
        with self.lock:
            atomic_write(self.manifest, json.dumps(
                {"version": CACHE_VERSION, "entries": self.entries}, indent=2, sort_keys=True
            ).encode("utf-8"))

    def convert(self, source: Path, data: bytes, name: str | None = None,
                language: str = "1033", *, persist: bool = True) -> tuple[dict, bytes]:
        if source.is_absolute() or ".." in source.parts:
            raise AssetError("Audio asset source must be relative to the Resource folder")
        relative = source if name is None else source / f"WAV-{quote(name, safe='')}-{quote(language, safe='')}.wav"
        path = (self.root / relative).resolve()
        if not path.is_relative_to(self.root):
            raise AssetError("Audio output escaped its asset folder")
        key = relative.as_posix()
        source_hash = sha256(data).hexdigest()
        with self.lock:
            entry = self.entries.get(key)
            if entry is not None and not isinstance(entry, dict):
                raise AssetError(f"Invalid generated audio entry: {key}")
            if entry and entry.get("sourceSha256") == source_hash and path.is_file():
                pcm = path.read_bytes()
                if sha256(pcm).hexdigest() == entry.get("pcmSha256"):
                    metadata = entry.get("metadata")
                    if not isinstance(metadata, dict):
                        raise AssetError(f"Invalid generated audio metadata: {key}")
                    return metadata, pcm
            if entry:
                LOG.warning("Regenerating changed or missing audio asset: %s", key)
            metadata, pcm = decode_wave(data)
            metadata = {**metadata, "assetFile": key}
            atomic_write(path, pcm)
            self.entries[key] = {"source": source.as_posix(), "resource": name, "language": language if name else None,
                                 "sourceSha256": source_hash, "pcmSha256": sha256(pcm).hexdigest(),
                                 "metadata": metadata}
            if persist:
                self.save()
            return metadata, pcm


def export_audio(assets: AssetStore, output: AudioAssets) -> int:
    count = 0
    try:
        for path in sorted(assets.resource_root.rglob("*")):
            if not path.is_file():
                continue
            source = path.relative_to(assets.resource_root)
            if path.suffix.lower() == ".wav":
                output.convert(source, path.read_bytes(), persist=False)
                count += 1
            elif path.suffix.lower() in (".dll", ".cat", ".dog", ".toy", ".clo", ".env"):
                pe = assets.pe(path)
                for resource in pe.resources:
                    if resource.kind == "WAV":
                        output.convert(source, pe.get(resource.kind, resource.name),
                                       resource.name, resource.language, persist=False)
                        count += 1
    finally:
        output.save()
    return count


class SoundLibrary:
    def __init__(self, assets: AssetStore, cache_root: Path = AUDIO_ROOT):
        self.assets = assets
        self.output = AudioAssets(cache_root)

    @lru_cache(maxsize=32, typed=True)
    def clip(self, breed_id: str, index: int) -> tuple[dict, bytes]:
        if type(index) is not int or index < 0:
            raise AssetError("Sound index must be a non-negative integer")
        species, breed_path = self.assets.breeds[breed_id]
        breed = self.assets.pe(breed_path)
        _, sections = self.assets.breed_definition(breed_id)
        if len(sections.get("sounds", [])) != 1:
            raise AssetError("Adult breed has no unambiguous Sounds list")
        list_name = PureWindowsPath(sections["sounds"][0]).stem.upper()
        try:
            rows = breed.get("TXT", list_name).decode("cp1252").splitlines()
        except UnicodeDecodeError as exc:
            raise AssetError("Sound list contains invalid Windows-1252 text") from exc
        if not rows or not rows[0].startswith("Sounds root path="):
            raise AssetError("Invalid sound-list header")
        names = rows[1:]
        if any(not row.strip() for row in names) or index >= len(names):
            raise AssetError(f"Sound index {index} is outside the non-empty breed sound list")
        name = PureWindowsPath(names[index]).stem.upper()
        banks = [breed_path, self.assets.resource_root / ("Catz 5 Snd.dll" if species == "cat" else "Dogz 5 Snd.dll"),
                 self.assets.resource_root / "Petz 5 Snd.dll", self.assets.resource_root / "Petz 5 Rez.dll"]
        matches = [(path, r, self.assets.pe(path).get(r.kind, r.name))
                   for path in banks for r in self.assets.pe(path).resources
                   if r.kind == "WAV" and r.name.upper() == name]
        if not matches:
            raise AssetError(f"Sound {index} ({name}) has no matching local WAV resource")
        if any(data != matches[0][2] for _, _, data in matches[1:]):
            raise AssetError(f"Sound {index} ({name}) has ambiguous resource overrides")
        path, resource, data = matches[0]
        metadata, pcm = self.output.convert(path.relative_to(self.assets.resource_root), data, resource.name, resource.language)
        return {**metadata, "id": index, "name": name, "soundList": list_name,
                "container": path.name, "url": f"/api/audio/{breed_id}?id={index}"}, pcm


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Export all local game sounds to the asset directory's audio folder.")
    parser.add_argument("--game-dir", required=True, type=Path)
    args = parser.parse_args()
    try:
        count = export_audio(AssetStore(args.game_dir), AudioAssets())
    except (AssetError, OSError) as exc:
        parser.exit(1, f"Audio export failed: {exc}\n")
    print(f"Exported/verified {count} PCM WAV files in {AUDIO_ROOT}")
