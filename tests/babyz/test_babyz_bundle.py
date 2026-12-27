"""Asset-free unit tests for the Babyz PZJF bundle, runtime asset export, compression and HTTP serving."""

from __future__ import annotations

import base64
from contextlib import ExitStack
import gzip
from hashlib import sha256
from http.client import HTTPConnection
import json
import os
from pathlib import Path
import struct
import tempfile
import threading
from types import SimpleNamespace
import unittest
from unittest.mock import patch

os.environ.setdefault("PETZ_ENV_FILE", "")

from deploy import compression
from deploy.server import GameServer, production_handler
from server.petz import runtime_assets as runtime
from server.shared.crash_reports import CrashReportConfig
from server.shared.server import GAMES_PAGE, PetzHTTPServer, handler_for
from tools.babyz.assets.bundle import BundleError, FORMAT, PZSF_MAGIC, bundle
from tools.babyz.assets.tree import FORMAT as TREE_FORMAT
from tools.babyz.baby_book import BOOK_BITMAPS
from tools.babyz.program import CERTIFICATE, PLEDGE
from tools.petz.assets import pictures, sounds_flac, tables
from tools.petz.assets.kinds import filmstrips, sounds as kind_sounds
from tools.shared.prepare_http_compression import prepare


def _sha(data: bytes) -> str:
    return sha256(data).hexdigest()


def _palette_bytes() -> bytes:
    return b"".join(bytes((i, (i * 3) & 255, (i * 7) & 255, 0)) for i in range(256))


def _bmp_8bit(width: int, height: int, pixels: bytes, palette: bytes) -> tuple[bytes, bytes]:
    stride = (width + 3) & ~3
    if len(pixels) != stride * height:
        raise AssertionError("pixel length does not match 8-bit BMP stride")
    dib = struct.pack("<IiiHHIIiiII", 40, width, height, 1, 8, 0, len(pixels), 0, 0, 0, 0) + palette + pixels
    bmp = struct.pack("<2sIHHI", b"BM", 14 + len(dib), 0, 0, 14 + 40 + 1024) + dib
    return bmp, dib


def _flh_v101(specs: list[tuple[int, int, str, int]]) -> bytes:
    head = struct.pack("<IHH4s", 101, len(specs), 0, b"\0\0\0\0")
    rows = []
    for width, height, label, offset in specs:
        encoded = label.encode("latin1")[:15].ljust(16, b"\0")
        rows.append(struct.pack("<4h8s16sII", 0, 0, width, height, b"\0" * 8, encoded, 0, offset))
    return head + b"".join(rows)


def _ima_adpcm_shipped_and_wav(seed: int = 1, block_count: int = 2) -> tuple[bytes, bytes, dict]:
    samples_per_block = (256 - 4) * 2 + 1
    total_samples = block_count * samples_per_block
    audio = bytes(((seed + i * 13) & 255) for i in range(block_count * 256))
    fmt = struct.pack("<HHIIHHH", 17, 1, 22050, 11100, 256, 4, 2) + struct.pack("<H", samples_per_block)
    fact = struct.pack("<I", total_samples)
    # Reproduce the original module packer's understated IMA ADPCM dataSize and oversized riffSize.
    understated_chunks = (
        b"fmt " + struct.pack("<I", len(fmt)) + fmt
        + b"fact" + struct.pack("<I", 4) + fact
        + b"data" + struct.pack("<I", total_samples // 2) + audio
    )
    shipped = b"RIFF" + struct.pack("<I", 12 + len(understated_chunks)) + b"WAVE" + understated_chunks
    converted, note = kind_sounds.to_file(shipped)
    return shipped, converted[".wav"], note


def _pcm_wav(samples: bytes, *, rate: int = 11025, bits: int = 8) -> bytes:
    align = bits // 8
    fmt = struct.pack("<HHIIHH", 1, 1, rate, rate * align, align, bits)
    return (
        b"RIFF" + struct.pack("<I", 36 + len(samples))
        + b"WAVEfmt " + struct.pack("<I", 16) + fmt
        + b"data" + struct.pack("<I", len(samples)) + samples
    )


def _baby_bhd(balls: int = 120, ends: tuple[int, ...] = (1, 2)) -> bytes:
    frame_count = ends[-1]
    buf = bytearray(0xd70 + 4 * frame_count)
    struct.pack_into("<4H", buf, 0, 0xd70, 0, 14, balls)
    struct.pack_into("<I", buf, 12, frame_count)
    struct.pack_into("<h", buf, 0x1b6, len(ends))
    struct.pack_into(f"<{len(ends)}h", buf, 0x1b8, *ends)
    struct.pack_into(f"<{frame_count}I", buf, 0xd70, *(12 + i * 32 for i in range(frame_count)))
    return bytes(buf)


def _v14_bdt(balls: int, frames: int) -> bytes:
    first = 12
    parts = [bytearray(first)]
    for frame in range(frames):
        head = struct.pack("<6hH", -10, -10, 10, 10, 0, 0, frame)
        values = b"".join(struct.pack("<5h", b + frame, b * 2, frame, 10, 0) for b in range(balls))
        parts.append(head + values + struct.pack("<H", 0))
    raw = bytearray(b"".join(parts))
    struct.pack_into("<IH6s", raw, 0, len(raw), 14, b"BDT14\0")
    return bytes(raw)


def _write_synthetic_babyz_tree(tree: Path, *, large_bdt_and_pcm: bool = False) -> dict[str, bytes]:
    palette = _palette_bytes()
    palette_table: dict[str, str] = {}
    artifacts: dict[str, bytes] = {}

    def write_rel(rel: str, data: bytes) -> None:
        target = tree / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)

    def picture_entry(folder: str, rel: str, res_type: str | int, name: str | int, width: int, height: int, fill: int) -> dict:
        stride = (width + 3) & ~3
        pixels = bytes(((fill + i) & 255) for i in range(stride * height))
        bmp, dib = _bmp_8bit(width, height, pixels, palette)
        recipe = pictures.compact(
            {
                "format": pictures.FORMAT,
                "sha256": _sha(bmp),
                "size": len(bmp),
                "width": width,
                "height": height,
                "bits": 8,
                "head": bmp[:14 + 40 + 1024].hex(),
            },
            palette_table,
        )
        jxl = b"\xff\x0a" + sha256(bmp).digest()[:16]
        write_rel(f"{folder}/{rel}", jxl)
        raw_res = dib if res_type == 2 else bmp
        artifacts[f"{folder}:{res_type}:{name}:bmp"] = bmp
        return {
            "type": res_type,
            "name": name,
            "file": rel,
            "size": len(raw_res),
            "sha256": _sha(raw_res),
            "picture": recipe,
        }

    def filmstrip_entries(folder: str, name: str, seed: int) -> list[dict]:
        frame0 = bytes((seed + i) & 255 for i in range(4 * 2))
        frame1 = bytes((seed + 40 + i) & 255 for i in range(8 * 3))
        flm = frame0 + frame1
        flh = _flh_v101([(3, 2, "Idle", 0), (6, 3, "Action", len(frame0)), (3, 2, "IdleAgain", 0)])
        bmp = filmstrips.sheet(filmstrips.blocks(flh), flm, palette)
        recipe = pictures.compact(
            {
                "format": pictures.FORMAT,
                "sha256": _sha(bmp),
                "size": len(bmp),
                "width": 8,
                "height": 5,
                "bits": 8,
                "head": bmp[:14 + 40 + 1024].hex(),
            },
            palette_table,
        )
        jxl = b"\xff\x0a" + sha256(bmp).digest()[:16]
        write_rel(f"{folder}/filmstrips/{name}.flh", flh)
        write_rel(f"{folder}/filmstrips/{name}.jxl", jxl)
        artifacts[f"{folder}:FLM:{name}:flm"] = flm
        artifacts[f"{folder}:FLM:{name}:bmp"] = bmp
        return [
            {"type": "FLH", "name": name, "file": f"filmstrips/{name}.flh", "size": len(flh), "sha256": _sha(flh)},
            {
                "type": "FLM",
                "name": name,
                "file": f"filmstrips/{name}.jxl",
                "size": len(flm),
                "sha256": _sha(flm),
                "picture": recipe,
            },
        ]

    def raw_entry(folder: str, rel: str, res_type: str | int, name: str | int, data: bytes, **extra) -> dict:
        write_rel(f"{folder}/{rel}", data)
        return {"type": res_type, "name": name, "file": rel, "size": len(data), "sha256": _sha(data), **extra}

    def flac_sound_entry(folder: str, name: str, tone_byte: int) -> dict:
        wav = _pcm_wav(bytes(((tone_byte + i * 5) & 255) for i in range(64)))
        record = sounds_flac.compact(
            {"format": sounds_flac.FORMAT, "sha256": _sha(wav), "size": len(wav), "head": wav[:44].hex()}
        )
        flac = b"fLaC" + sha256(wav).digest()[:20]
        rel = f"sounds/{name}.flac"
        write_rel(f"{folder}/{rel}", flac)
        artifacts[f"{folder}:WAV:{name}:wav"] = wav
        return {"type": "WAV", "name": name, "file": rel, "size": len(wav), "sha256": _sha(wav), "sound": record}

    def adpcm_sound_entry(folder: str, name: str, seed: int = 1) -> dict:
        shipped, wav, note = _ima_adpcm_shipped_and_wav(seed, 2)
        rel = f"sounds/{name}.wav"
        write_rel(f"{folder}/{rel}", wav)
        artifacts[f"{folder}:WAV:{name}:adpcm"] = wav
        return {"type": "WAV", "name": name, "file": rel, "size": len(shipped), "sha256": _sha(shipped), "note": note}

    modules_index: list[dict] = []

    def add_module(folder: str, install: str, entries: list[dict], *, extra_doc: dict | None = None) -> None:
        raw_mod_digest = _sha(f"{folder}:{install}".encode("utf-8"))
        mod_row = {"tree": folder, "install": install, "size": 4096, "sha256": raw_mod_digest}
        modules_index.append(mod_row)
        doc = {**mod_row, "entries": entries, **(extra_doc or {})}
        write_rel(f"{folder}/module.json", (json.dumps(doc, indent=2) + "\n").encode("utf-8"))

    cmd_raw = struct.pack("<I10s34s", 1, b"i\0", b"TestCommand\0")
    cmd_json = tables.script_commands_json(cmd_raw, program="Babyz.exe")
    write_rel("program/tables/script commands.json", cmd_json)
    write_rel("program/strings.json", json.dumps({str(PLEDGE): "I promise to care for my Babyz."}).encode("utf-8"))
    cursor_bytes = bytes.fromhex("000002000100") + b"\x20\x20\x00\x00\x01\x00\x01\x00" + struct.pack("<IH", 48, 1)
    write_rel("program/cursors/1000.cur", cursor_bytes)
    write_rel("program/icons/APP.ico", b"\x00\x00\x01\x00\x01\x00icon")
    write_rel("program/state names/1000.json", b'["Idle"]')
    write_rel("program/menus/100.json", b'{"items": []}')
    write_rel("program/dialogs/200.json", b'{"controls": []}')
    write_rel("program/accelerators/300.json", b'{"keys": []}')
    add_module(
        "program",
        "Babyz.exe",
        [
            raw_entry("program", "text/PAL.out", "OUT", "PAL", palette),
            picture_entry("program", "bitmaps/SPLASH.jxl", "BMP", "SPLASH", 4, 4, 1),
            picture_entry("program", f"bitmaps/{BOOK_BITMAPS[0]}.jxl", 2, BOOK_BITMAPS[0], 4, 4, 9),
            picture_entry("program", f"bitmaps/{CERTIFICATE}.jxl", 2, CERTIFICATE, 4, 4, 17),
            {"type": "STBL", "name": 1000, "file": "state names/1000.json"},
            {"type": 12, "name": 1000, "file": "cursors/1000.cur"},
            {"type": 1, "name": 1, "file": "cursors/1000.cur"},
            {"type": 14, "name": "APP", "file": "icons/APP.ico"},
            {"type": 3, "name": 1, "file": "icons/APP.ico"},
            {"type": 4, "name": 100, "file": "menus/100.json"},
            {"type": 5, "name": 200, "file": "dialogs/200.json"},
            {"type": 9, "name": 300, "file": "accelerators/300.json"},
            {"type": 6, "name": PLEDGE // 16 + 1, "file": "strings.json"},
        ],
        extra_doc={"tables": [{"file": tables.SCRIPT_COMMANDS, "size": len(cmd_raw), "sha256": _sha(cmd_raw)}]},
    )

    baby_bhd = _baby_bhd(120, (1, 2))
    baby_bdt0 = _v14_bdt(4, 2) if large_bdt_and_pcm else b"BDT0" * 8
    baby_bdt1 = b"BDT1" * 8
    milk_bhd = struct.pack("<4H24s", 0x20, 0, 14, 4, b"\0" * 24)
    milk_bdt0 = b"MILK" * 8
    write_rel("library/BabyzRez/strings.json", b'{"1": "BabyzRez"}')
    write_rel("library/BabyzRez/load info.json", b'{"sprites": []}')
    add_module(
        "library/BabyzRez",
        "Resource/BabyzRez.dll",
        [
            raw_entry("library/BabyzRez", "animations/BABY.bhd", "BHD", "BABY", baby_bhd),
            raw_entry("library/BabyzRez", "animations/BABY0.bdt", "BDT", "BABY0", baby_bdt0),
            raw_entry("library/BabyzRez", "animations/BABY1.bdt", "BDT", "BABY1", baby_bdt1),
            raw_entry("library/BabyzRez", "animations/MILK.bhd", "BHD", "MILK", milk_bhd),
            raw_entry("library/BabyzRez", "animations/MILK0.bdt", "BDT", "MILK0", milk_bdt0),
            *filmstrip_entries("library/BabyzRez", "BBAR_X1", 5),
            *filmstrip_entries("library/BabyzRez", "HOUSENAV", 15),
            raw_entry("library/BabyzRez", "filmstrips/CASE0.raw", "FLM", "CASE0", b"\x10\x20\x30\x40"),
            picture_entry("library/BabyzRez", "bitmaps/AMEOBA.jxl", "BMP", "AMEOBA", 4, 4, 33),
            raw_entry("library/BabyzRez", "lnz/BABYMASTER.lnz", "LNZ", "BABYMASTER", b"[Ballz Info]\n"),
            raw_entry("library/BabyzRez", "lnz/AB.lnz", "LNZ", "AB", b"[Default Scales]\n"),
            raw_entry("library/BabyzRez", "lnz/CU.lnz", "LNZ", "CU", b"[Outline Color Override]\n"),
            raw_entry("library/BabyzRez", "scripts/BABY.scp", "SCP", "BABY", b"SCP\x00\x01"),
            raw_entry("library/BabyzRez", "text/BABYSND.txt", "TXT", "BABYSND", b"Sounds root path=.\r\nGIGGLE.WAV\r\n"),
            adpcm_sound_entry("library/BabyzRez", "FO_PETFUR01", 2),
            {"type": 6, "name": 1, "file": "strings.json"},
            {"type": 10, "name": 1003, "kind": "load info", "file": "load info.json"},
        ],
    )
    artifacts["BABY0.bdt"] = baby_bdt0

    snd_entries = [
        flac_sound_entry("library/BabyzSnd", "GIGGLE", 21),
        adpcm_sound_entry("library/BabyzSnd", "RATTLE_ADPCM", 7),
    ]
    if large_bdt_and_pcm:
        pcm_unconverted = _pcm_wav(bytes(((i * 9) & 255) for i in range(220)), rate=22050, bits=16)
        snd_entries.append(raw_entry("library/BabyzSnd", "sounds/UNCONVERTED_PCM.wav", "WAV", "UNCONVERTED_PCM", pcm_unconverted))
        artifacts["UNCONVERTED_PCM.wav"] = pcm_unconverted
    add_module("library/BabyzSnd", "Resource/BabyzSnd.dll", snd_entries)

    for room_name, backdrop_name, icon_name, with_sound in (
        ("Family Room", "FAMILYROOM", "ICON_FAMILY", False),
        ("Playroom", "PLAYROOM", "ICON_PLAYROOM", True),
    ):
        folder = f"rooms/{room_name}"
        write_rel(f"{folder}/surface maps/{backdrop_name}.json", b'{"surfaces": []}')
        write_rel(f"{folder}/strings.json", json.dumps({"title": room_name}).encode("utf-8"))
        write_rel(f"{folder}/load info.json", b'{"room": true}')
        room_entries = [
            picture_entry(folder, f"bitmaps/{backdrop_name}.jxl", "BMP", backdrop_name, 8, 6, 50),
            picture_entry(folder, f"bitmaps/{icon_name}.jxl", "BMP", icon_name, 4, 4, 70),
            {"type": "SRF", "name": backdrop_name, "file": f"surface maps/{backdrop_name}.json"},
            *filmstrip_entries(folder, "PROP", 80),
            raw_entry(folder, "text/PROPS.txt", "TXT", "PROPS", b"PROP\r\n"),
            {"type": 6, "name": 1, "file": "strings.json"},
            {"type": 10, "name": 1003, "kind": "load info", "file": "load info.json"},
        ]
        if with_sound:
            room_entries.append(flac_sound_entry(folder, "ROOM_AMB", 95))
        add_module(folder, f"Resource/Area/{backdrop_name}.env", room_entries)

    write_rel("clothes/Amoeba Diaper/strings.json", b'{"name": "Amoeba Diaper"}')
    write_rel("clothes/Amoeba Diaper/load info.json", b'{"slot": "diaper"}')
    add_module(
        "clothes/Amoeba Diaper",
        "Resource/Clothes/Amoeba Diaper.clo",
        [
            raw_entry("clothes/Amoeba Diaper", "lnz/DIAPER.clz", "CLZ", "DIAPER", b"[Paint Ballz]\n"),
            *filmstrip_entries("clothes/Amoeba Diaper", "DIAPER", 110),
            raw_entry("clothes/Amoeba Diaper", "text/INFO.txt", "TXT", "INFO", b"diaper\r\n"),
            {"type": 6, "name": 1, "file": "strings.json"},
            {"type": 10, "name": 1003, "kind": "load info", "file": "load info.json"},
        ],
    )

    write_rel("toys/Milk Bottle/strings.json", b'{"name": "Milk Bottle"}')
    write_rel("toys/Milk Bottle/load info.json", b'{"toy": "bottle"}')
    add_module(
        "toys/Milk Bottle",
        "Resource/Toyz/Milk Bottle.toy",
        [
            raw_entry("toys/Milk Bottle", "lnz/MILK.lnz", "LNZ", "MILK", b"[Ballz Info]\n"),
            raw_entry("toys/Milk Bottle", "scripts/MILK.scp", "SCP", "MILK", b"SCP\x00\x02"),
            *filmstrip_entries("toys/Milk Bottle", "MILK", 130),
            adpcm_sound_entry("toys/Milk Bottle", "SIP", 11),
            {"type": 6, "name": 1, "file": "strings.json"},
            {"type": 10, "name": 1003, "kind": "load info", "file": "load info.json"},
        ],
    )

    add_module(
        "chests/Chest",
        "Resource/Toyz/Chest.cst",
        [
            picture_entry("chests/Chest", "bitmaps/THUMBNAIL_BMP.jxl", "BMP", "THUMBNAIL", 4, 4, 150),
            picture_entry("chests/Chest", "bitmaps/THUMBNAIL_DIB.jxl", 2, "THUMBNAIL", 4, 4, 170),
            *filmstrip_entries("chests/Chest", "CHEST", 190),
            adpcm_sound_entry("chests/Chest", "CREAK", 19),
        ],
    )

    adoption_txt = b"[Clothing]\n0 = \\Resource\\Clothes\\Amoeba Diaper.clo\n"
    midi_bytes = b"MThd\x00\x00\x00\x06\x00\x00\x00\x01\x00\x60"
    write_rel("adoption/baby.txt", adoption_txt)
    write_rel("songs/Twinkle.mid", midi_bytes)
    files_index = [
        {"tree": "adoption/baby.txt", "install": "Resource/baby.dat", "size": len(adoption_txt), "sha256": _sha(adoption_txt)},
        {"tree": "songs/Twinkle.mid", "install": "Resource/Songs/Twinkle.mid", "size": len(midi_bytes), "sha256": _sha(midi_bytes)},
    ]

    index_doc = {
        "format": TREE_FORMAT,
        "pictures": {"format": pictures.FORMAT, "palettes": palette_table},
        "sounds": {"format": sounds_flac.FORMAT},
        "modules": modules_index,
        "files": files_index,
    }
    write_rel("index.json", (json.dumps(index_doc, indent=2) + "\n").encode("utf-8"))
    return artifacts


def _petz_runtime_source(root: Path) -> None:
    (root / "native-application").mkdir(parents=True)
    (root / "help").mkdir()
    (root / runtime.HELP).write_bytes(b'{"help":"fixture"}')

    def entry(data: bytes, extension: str = "json") -> dict:
        digest = _sha(data)
        name = f"{digest}.{extension}"
        (root / "native-application" / name).write_bytes(data)
        return {"file": name, "size": len(data), "sha256": digest}

    strings = entry(b'{"strings":true}')
    packet = entry(b'{"key":"case","packet":true}')
    blob = entry(b"\x00native bytes\xff", "bin")
    manifest = {
        "format": "petz-native-application-v1",
        "strings": strings,
        "entries": [{"key": "case", **packet}],
        "bytes": {"parts": [blob], "size": blob["size"]},
    }
    (root / "native-application/manifest.json").write_bytes(runtime.canonical(manifest))
    vocab = [{"module": "Petz 5 Rez.dll", "resource": "VOICEREC_GLOBAL", "bytes": base64.b64encode(b"fixture").decode()}]
    (root / runtime.VOCABULARY).write_bytes(runtime.canonical({"resources": vocab}))
    files = {
        p.relative_to(root).as_posix(): _sha(p.read_bytes())
        for p in root.rglob("*")
        if p.is_file() and p.name != "build.json"
    }
    (root / "build.json").write_text(json.dumps({"format": "petz-build-v2", "files": files}), encoding="utf-8")


def _stock_babyz_house(house: Path) -> str:
    (house / "assets").mkdir(parents=True)
    module = b'export const room = "Playroom";\n' * 30
    asset = f"assets/{_sha(module)}.mjs"
    (house / asset).write_bytes(module)
    page = f'<!doctype html><form id="babyz-stock-form"></form><script type="module" src="./{asset}"></script>'.encode("utf-8")
    (house / "index.html").write_bytes(page)
    (house / "stock-house.sha256").write_text(_sha(page), encoding="utf-8")
    return asset


class BabyzBundleTests(unittest.TestCase):
    def test_bundle_exports_jxl_sheets_animations_catalogs_and_preserves_adpcm_waves(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            tree = root / "tree"
            artifacts = _write_synthetic_babyz_tree(tree)
            songs_dir = root / "rendered-songs"
            songs_dir.mkdir()
            rendered_flac = b"fLaC-cc0-rendered-twinkle"
            (songs_dir / "Twinkle.flac").write_bytes(rendered_flac)

            plain_out = root / "plain"
            plain = bundle(tree, plain_out, packets=False)
            self.assertEqual(plain["format"], FORMAT)
            self.assertNotIn("packets", plain)
            for path in plain_out.iterdir():
                self.assertNotIn(path.suffix.lower(), {".png", ".bmp", ".wav", ".jxl"})

            backdrop_row = plain["files"]["rooms/playroom/bitmaps/PLAYROOM.bmp"]
            self.assertEqual((plain_out / backdrop_row["file"]).read_bytes()[:8], b"PZJX\x01\x00\x00\x00")
            expected_bmp = artifacts["rooms/Playroom:BMP:PLAYROOM:bmp"]
            self.assertEqual(backdrop_row["picture"], {"size": len(expected_bmp), "sha256": _sha(expected_bmp)})

            strip_row = plain["files"]["rooms/playroom/filmstrips/PROP.flm"]
            self.assertEqual((plain_out / strip_row["file"]).read_bytes()[:8], b"PZJX\x01\x00\x00\x00")
            expected_flm = artifacts["rooms/Playroom:FLM:PROP:flm"]
            expected_sheet = artifacts["rooms/Playroom:FLM:PROP:bmp"]
            self.assertEqual(strip_row["picture"], {"size": len(expected_sheet), "sha256": _sha(expected_sheet)})
            self.assertEqual(strip_row["frames"], {"size": len(expected_flm), "sha256": _sha(expected_flm)})
            self.assertIn("library/BabyzRez/filmstrips/CASE0.raw", plain["files"])

            # Both BMP and RT_BITMAP THUMBNAIL entries in chests/Chest coexist without colliding.
            self.assertIn("chests/Chest/bitmaps/THUMBNAIL.bmp", plain["files"])
            self.assertIn("chests/Chest/rt-bitmaps/THUMBNAIL.bmp", plain["files"])

            # Tree FLAC recipes become PZSF packages, while 4-bit IMA ADPCM WAVs stay compact ADPCM WAV bytes.
            giggle_row = plain["files"]["sounds/BabyzSnd/GIGGLE.wav"]
            self.assertEqual((plain_out / giggle_row["file"]).read_bytes()[:8], PZSF_MAGIC)
            expected_giggle = artifacts["library/BabyzSnd:WAV:GIGGLE:wav"]
            self.assertEqual(giggle_row["sound"], {"size": len(expected_giggle), "sha256": _sha(expected_giggle)})

            adpcm_row = plain["files"]["sounds/BabyzSnd/RATTLE_ADPCM.wav"]
            self.assertNotIn("sound", adpcm_row)
            adpcm_bytes = (plain_out / adpcm_row["file"]).read_bytes()
            self.assertEqual(adpcm_bytes, artifacts["library/BabyzSnd:WAV:RATTLE_ADPCM:adpcm"])
            self.assertEqual(struct.unpack_from("<H", adpcm_bytes, 20)[0], 17)

            packed_out = root / "packed"
            packed = bundle(tree, packed_out, packets=True, songs=songs_dir)
            self.assertEqual(
                set(packed["packets"]),
                {
                    "core",
                    "animations/BABY",
                    "animations/toys",
                    "rooms/playroom",
                    "rooms/family-room",
                    "clothes",
                    "toys",
                    "sounds/BabyzRez",
                    "sounds/BabyzSnd",
                    "sounds/rooms/playroom",
                    "sounds/toys",
                    "sounds/chests",
                    "sounds/records",
                },
            )
            self.assertEqual([room["slug"] for room in packed["rooms"]], ["playroom", "family-room"])
            self.assertEqual(packed["animations"]["BABY"]["balls"], 120)
            self.assertEqual(packed["animations"]["BABY"]["count"], 2)
            self.assertEqual(packed["animations"]["MILK"]["balls"], 4)
            self.assertEqual(set(packed["appearances"]), {"AB", "CU"})
            self.assertEqual(packed["cursors"], {"ids": [1000], "houseHands": [1000]})
            self.assertEqual(packed["ui"]["bookBitmaps"], sorted([BOOK_BITMAPS[0], CERTIFICATE]))
            self.assertEqual(
                packed["ui"]["filmstrips"],
                ["library/BabyzRez/filmstrips/BBAR_X1", "library/BabyzRez/filmstrips/HOUSENAV"],
            )
            self.assertEqual(packed["songs"], [{"slug": "twinkle", "name": "Twinkle", "midi": "songs/Twinkle.mid", "audio": "sounds/records/twinkle.flac"}])

            for v1_packet in ("core", "rooms/playroom", "rooms/family-room", "clothes", "toys"):
                body = (packed_out / packed["packets"][v1_packet]["file"]).read_bytes()
                self.assertEqual(body[:5], b"PZJF\x01", v1_packet)
            snd_body = (packed_out / packed["packets"]["sounds/BabyzSnd"]["file"]).read_bytes()
            self.assertEqual(snd_body[:5], b"PZJF\x02")
            # An ADPCM-only sound bank carries no converted packages and stays a plain byte packet.
            rez_snd_packet = packed["packets"]["sounds/BabyzRez"]
            self.assertNotIn("bytes", rez_snd_packet)
            self.assertEqual(
                (packed_out / rez_snd_packet["file"]).read_bytes(),
                artifacts["library/BabyzRez:WAV:FO_PETFUR01:adpcm"],
            )

            # Rebuilding into an existing Babyz bundle folder removes stale .bin files; foreign files are refused.
            stale = packed_out / ("f" * 64 + ".bin")
            stale.write_bytes(b"stale")
            bundle(tree, packed_out, packets=True)
            self.assertFalse(stale.exists())
            foreign = root / "foreign"
            foreign.mkdir()
            (foreign / "keep.txt").write_text("do not overwrite", encoding="utf-8")
            with self.assertRaises(BundleError):
                bundle(tree, foreign, packets=True)

    def test_converted_packages_pack_v14_bdt_clips_and_pcm_waves_into_pzjf_v2(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            tree = root / "tree"
            artifacts = _write_synthetic_babyz_tree(tree, large_bdt_and_pcm=True)
            bdt_raw = artifacts["BABY0.bdt"]
            pcm_raw = artifacts["UNCONVERTED_PCM.wav"]
            bdt_sha, pcm_sha = _sha(bdt_raw), _sha(pcm_raw)
            fake_pzan = b"PZAN\x01\x00\x00\x00" + b"delta-planes"
            fake_pzsf = PZSF_MAGIC + b"flac-package"

            seen: dict = {}

            def fake_bridge(candidates: dict[str, bytes], ball_counts: set[int]) -> dict[str, tuple[int, bytes]]:
                seen["keys"] = set(candidates)
                seen["balls"] = set(ball_counts)
                return {bdt_sha: (3, fake_pzan), pcm_sha: (2, fake_pzsf)}

            with patch("tools.babyz.assets.bundle._converted_packages", side_effect=fake_bridge):
                unpacked = bundle(tree, root / "unpacked", packets=False)
                packed = bundle(tree, root / "packed", packets=True)

            # Only the v14 BDT (>= 64 bytes) and unconverted PCM WAV (>= 180 bytes) enter the formats bridge;
            # 4-bit IMA ADPCM WAVs are never passed for PCM expansion.
            self.assertEqual(seen["keys"], {bdt_sha, pcm_sha})
            self.assertEqual(seen["balls"], {4, 120})
            self.assertEqual(
                unpacked["files"]["animations/BABY/0.bdt"]["animation"],
                {"size": len(bdt_raw), "sha256": bdt_sha},
            )
            self.assertEqual(
                unpacked["files"]["sounds/BabyzSnd/UNCONVERTED_PCM.wav"]["sound"],
                {"size": len(pcm_raw), "sha256": pcm_sha},
            )
            anim_packet = (root / "packed" / packed["packets"]["animations/BABY"]["file"]).read_bytes()
            self.assertEqual(anim_packet[:5], b"PZJF\x02")
            self.assertIn(fake_pzan, anim_packet)

    def test_runtime_assets_export_and_offline_compression_coexist_with_stock_house(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            source = root / "petz-source"
            _petz_runtime_source(source)
            house = root / "house"
            house_asset = _stock_babyz_house(house)
            tree = root / "babyz-tree"
            _write_synthetic_babyz_tree(tree)
            bundle_dir = root / "babyz-bundle"
            manifest = bundle(tree, bundle_dir, packets=True)
            (bundle_dir / ("0" * 64 + ".bin")).write_bytes(b"unreferenced")
            (bundle_dir / "notes.txt").write_text("ignored", encoding="utf-8")

            out = root / "runtime"
            with patch.object(runtime, "digest_file", wraps=runtime.digest_file) as during_export:
                exported = runtime.export_runtime_assets(source, out, babyz_house=house, babyz_bundle=bundle_dir)
            self.assertEqual(exported.babyz_house_root, out / "babyz")
            self.assertEqual(exported.babyz_bundle_root, out / "babyz/bundle")
            expected_bundle_files = {"manifest.json", *(row["file"] for row in manifest["packets"].values())}
            self.assertEqual({p.name for p in exported.babyz_bundle_root.iterdir()}, expected_bundle_files)
            self.assertEqual(
                {
                    p.relative_to(exported.babyz_house_root).as_posix()
                    for p in exported.babyz_house_root.rglob("*")
                    if p.is_file() and not p.is_relative_to(exported.babyz_bundle_root)
                },
                {"index.html", "stock-house.sha256", house_asset},
            )
            sample_packet = manifest["packets"]["core"]["file"]
            for checked_blob in (bundle_dir / sample_packet, exported.babyz_bundle_root / sample_packet):
                self.assertEqual(sum(call.args == (checked_blob,) for call in during_export.call_args_list), 1)

            # Offline gzip + brotli sidecars validate cleanly for both 'babyz' (stock house) and 'babyz-bundle'.
            house_comp = root / "comp-house"
            house_comp_result = prepare(exported.babyz_house_root, house_comp, "babyz", brotli=None)
            self.assertTrue(all(not e["path"].startswith("bundle/") for e in house_comp_result["entries"]))
            house_index = compression.CompressionIndex(exported.babyz_house_root, house_comp, "babyz")
            self.assertIn("gzip", house_index.codings(exported.babyz_house_root / house_asset))

            bundle_comp_gzip = root / "comp-bundle-gzip"
            gzip_result = prepare(exported.babyz_bundle_root, bundle_comp_gzip, "babyz-bundle", brotli=None)
            brotli_stage = root / "brotli-stage"
            brotli_stage.mkdir()
            br_entries = []
            for idx, entry in enumerate(gzip_result["entries"]):
                br_body = struct.pack("<I", idx)
                br_sha = _sha(br_body)
                (brotli_stage / f"{br_sha}.br").write_bytes(br_body)
                br_entries.append({
                    "path": entry["path"],
                    "rawSize": entry["rawSize"],
                    "rawSha256": entry["rawSha256"],
                    "br": f"{br_sha}.br",
                    "brSize": len(br_body),
                    "brSha256": br_sha,
                })
            (brotli_stage / "brotli.json").write_text(
                json.dumps({"format": "petz-http-brotli-v1", "entries": br_entries}),
                encoding="utf-8",
            )
            bundle_comp = root / "comp-bundle"
            prepare(exported.babyz_bundle_root, bundle_comp, "babyz-bundle", brotli=brotli_stage)
            bundle_index = compression.CompressionIndex(exported.babyz_bundle_root, bundle_comp, "babyz-bundle")
            self.assertEqual(set(bundle_index.codings(exported.babyz_bundle_root / "manifest.json")), {"gzip", "br"})

            # Tampering with a bundle blob breaks runtime loading; stale manifest hashes break CompressionIndex.
            tampered_blob = exported.babyz_bundle_root / sample_packet
            original_bytes = tampered_blob.read_bytes()
            tampered_blob.write_bytes(b"X" * len(original_bytes))
            with self.assertRaisesRegex(ValueError, "integrity"):
                runtime.load_runtime_assets(out)
            tampered_blob.write_bytes(original_bytes)
            self.assertEqual(runtime.load_runtime_assets(out).babyz_bundle_root, out / "babyz/bundle")

            comp_manifest_path = bundle_comp / compression.MANIFEST
            comp_doc = json.loads(comp_manifest_path.read_text(encoding="utf-8"))
            comp_doc["sourceManifestSha256"] = "0" * 64
            comp_manifest_path.write_text(json.dumps(comp_doc), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "different application manifest"):
                compression.CompressionIndex(exported.babyz_bundle_root, bundle_comp, "babyz-bundle")

            # Invalid manifest descriptors are refused before export writes any files.
            manifest_path = bundle_dir / "manifest.json"
            good_doc = json.loads(manifest_path.read_text(encoding="utf-8"))
            for mutate in (
                lambda m: m.__setitem__("format", "wrong-v1"),
                lambda m: m["packets"]["core"].__setitem__("file", "../" + m["packets"]["core"]["file"]),
                lambda m: m["packets"]["core"].__setitem__("size", m["packets"]["core"]["size"] + 1),
                lambda m: m["files"]["adoption/baby.txt"].__setitem__("offset", m["packets"]["core"]["bytes"]),
                lambda m: m["files"]["adoption/baby.txt"].__setitem__("packet", "no-such-packet"),
            ):
                bad_doc = json.loads(json.dumps(good_doc))
                mutate(bad_doc)
                manifest_path.write_bytes(runtime.canonical(bad_doc))
                with self.assertRaises(ValueError):
                    runtime.export_runtime_assets(source, root / "rejected", babyz_bundle=bundle_dir)
                self.assertFalse((root / "rejected").exists())

    def test_http_serving_gates_bundle_on_chooser_and_babyz_and_preserves_house_routes(self):
        with tempfile.TemporaryDirectory() as tmp, ExitStack() as stack:
            root = Path(tmp)
            source = root / "petz-source"
            _petz_runtime_source(source)
            house = root / "house"
            _stock_babyz_house(house)
            tree = root / "babyz-tree"
            _write_synthetic_babyz_tree(tree)
            bundle_dir = root / "babyz-bundle"
            manifest = bundle(tree, bundle_dir, packets=True)
            exported = runtime.export_runtime_assets(source, root / "runtime", babyz_house=house, babyz_bundle=bundle_dir)

            bundle_comp = root / "comp-bundle"
            gzip_only = prepare(exported.babyz_bundle_root, bundle_comp, "babyz-bundle", brotli=None)
            core_file = manifest["packets"]["core"]["file"]
            core_raw = (exported.babyz_bundle_root / core_file).read_bytes()
            manifest_raw = (exported.babyz_bundle_root / "manifest.json").read_bytes()

            # Attach a verified stand-in brotli representation to manifest.json and core packet if gzip shrank them.
            comp_manifest_path = bundle_comp / compression.MANIFEST
            comp_doc = json.loads(comp_manifest_path.read_text(encoding="utf-8"))
            br_by_path: dict[str, bytes] = {}
            for entry in comp_doc["entries"]:
                br_payload = b"brotli:" + entry["path"].encode("utf-8")
                if len(br_payload) < entry["rawSize"]:
                    br_sha = _sha(br_payload)
                    (bundle_comp / f"{br_sha}.br").write_bytes(br_payload)
                    entry.update(br=f"{br_sha}.br", brSize=len(br_payload), brSha256=br_sha)
                    br_by_path[entry["path"]] = br_payload
            comp_manifest_path.write_text(json.dumps(comp_doc), encoding="utf-8")
            self.assertTrue(gzip_only["entries"])
            bundle_index = compression.CompressionIndex(exported.babyz_bundle_root, bundle_comp, "babyz-bundle")

            def start_server(handler_cls, server_cls):
                class QuietHandler(handler_cls):
                    def log_message(self, *args): pass
                    def log_request(self, *args): pass

                srv = server_cls(("127.0.0.1", 0), QuietHandler)
                thread = threading.Thread(target=srv.serve_forever, kwargs={"poll_interval": 0.01}, daemon=True)
                thread.start()
                stack.callback(lambda: (srv.shutdown(), srv.server_close(), thread.join(3)))

                def get(path: str, **headers):
                    conn = HTTPConnection("127.0.0.1", srv.server_port, timeout=5)
                    try:
                        conn.request("GET", path, headers=headers)
                        resp = conn.getresponse()
                        return resp.status, dict(resp.getheaders()), resp.read()
                    finally:
                        conn.close()

                return get

            def make_dev(chooser: bool, babyz_on: bool, *, prepared: bool = False):
                with patch("server.shared.server.report_build_id", return_value="test-build"):
                    common = dict(
                        runtime_config={},
                        game_chooser=chooser,
                        babyz_enabled=babyz_on,
                        babyz_house_root=exported.babyz_house_root,
                        crash_report_config=CrashReportConfig(enabled=False, directory=root / "reports"),
                    )
                    if prepared:
                        return handler_for(None, prepared_runtime=exported, **common)
                    return handler_for(
                        SimpleNamespace(breeds={}, scenes={}, resource_root=root),
                        root / "audio",
                        root / "textures",
                        font_packet_path=root / "fonts.json",
                        application_bundle_root=exported.application_bundle_root,
                        voice_root=root / "voice",
                        babyz_bundle_root=exported.babyz_bundle_root,
                        **common,
                    )

            manifest_route = "/api/babyz/bundle/manifest.json"
            packet_route = f"/api/babyz/bundle/{core_file}"
            missing_route = f"/api/babyz/bundle/{'a' * 64}.bin"

            # Development and prepared servers gate /api/babyz/bundle/ on both chooser and Babyz enabled.
            dev_on = start_server(make_dev(True, True), PetzHTTPServer)
            self.assertEqual(dev_on("/babyz/")[0], 200)
            self.assertEqual(dev_on(manifest_route)[0::2], (200, manifest_raw))
            self.assertEqual(dev_on(packet_route)[0::2], (200, core_raw))
            self.assertEqual(dev_on(missing_route)[0], 404)
            self.assertEqual(dev_on("/api/babyz/bundle/notes.txt")[0], 404)

            chooser_off = start_server(make_dev(False, True, prepared=True), PetzHTTPServer)
            self.assertEqual(chooser_off(manifest_route)[0], 404)
            self.assertEqual(chooser_off(packet_route)[0], 404)
            self.assertEqual(chooser_off("/babyz/")[0], 404)

            babyz_off = start_server(make_dev(True, False, prepared=True), PetzHTTPServer)
            self.assertEqual(babyz_off(GAMES_PAGE)[0], 200)
            self.assertEqual(babyz_off(manifest_route)[0], 404)
            self.assertEqual(babyz_off(packet_route)[0], 404)
            self.assertEqual(babyz_off("/babyz/")[0], 404)

            # Production server negotiates brotli/gzip sidecars, sets immutable caching on .bin and no-cache on manifest.json.
            prod_base = make_dev(True, True, prepared=True)
            prod = start_server(
                production_handler(prod_base, compression=(bundle_index,), babyz_house_dir=exported.babyz_house_root),
                GameServer,
            )
            self.assertEqual(prod("/babyz/")[0], 200)

            status, m_headers, m_body = prod(manifest_route, **{"Accept-Encoding": "gzip"})
            self.assertEqual(status, 200)
            self.assertEqual(m_headers["Cache-Control"], "no-cache")
            self.assertEqual(m_headers["Content-Encoding"], "gzip")
            self.assertEqual(gzip.decompress(m_body), manifest_raw)
            self.assertEqual(
                prod(manifest_route, **{"Accept-Encoding": "gzip", "If-None-Match": m_headers["ETag"]})[0],
                304,
            )

            if core_file in br_by_path:
                status, p_headers, p_body = prod(packet_route, **{"Accept-Encoding": "gzip, br"})
                self.assertEqual((status, p_body), (200, br_by_path[core_file]))
                self.assertEqual(p_headers["Content-Encoding"], "br")
                self.assertEqual(p_headers["Cache-Control"], "public, max-age=31536000, immutable")
                self.assertEqual(
                    prod(packet_route, **{"Accept-Encoding": "gzip, br", "If-None-Match": p_headers["ETag"]})[0],
                    304,
                )
            else:
                status, p_headers, p_body = prod(packet_route)
                self.assertEqual((status, p_body), (200, core_raw))
                self.assertEqual(p_headers["Cache-Control"], "public, max-age=31536000, immutable")


if __name__ == "__main__":
    unittest.main()
