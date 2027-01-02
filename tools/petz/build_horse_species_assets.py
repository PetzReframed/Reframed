"""Generate Horsez (.horse) species animation, script, master LNZ, and sound assets.

Outputs into resources/petz/species/horsez/ and resources/petz/sounds/horsez/:
- animations/HORSE.bhd (version 15, 67 base balls, un-omitted tail dock 43..48)
- animations/HORSE<group>.bdt (equine gaits, postures, expressive clips, overlays)
- lnz/HORSEMASTER.lnz ([Species] 3 master defaults)
- scripts/HORSE.json (reframed-scp-v1 action script table)
- sounds/horsez/*.wav + HORSESND.txt + LICENSE.md (16-bit mono 22,050 Hz CC0 PCM)

Run from repository root:
    python -m tools.petz.build_horse_species_assets
"""

from __future__ import annotations

import hashlib
import json
import math
import struct
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SPECIES_DIR = ROOT / "resources" / "petz" / "species" / "horsez"
SOUNDS_DIR = ROOT / "resources" / "petz" / "sounds" / "horsez"

BALL_COUNT = 67
GROUP_HEADER_SIZE = 84
FRAME_HEADER_SIZE = 14
POINT_STRIDE = 10
SAMPLE_RATE = 22050

# Equine base ball sizes (67 balls, cat-engine slot indices with horse proportions).
HORSE_SIZES = [
    48, 52, 92, 94, 42, 42, 86, 46, 26, 24, 24, 24, 44, 44, 34, 34,
    24, 26, 28, 22, 24, 26, 24, 34, 82, 46, 46, 36, 36, 62, 34, 34,
    46, 46, 38, 38, 62, 44, 40, 40, 32, 38, 38, 28, 24, 22, 20, 18,
    16, 24, 26, 22, 24, 26, 22, 18, 18, 10, 10, 10, 10, 10, 10, 46,
    46, 8, 8,
]


def _base_stand_points() -> list[list[int]]:
    """Square standing horse pose in Petz coordinates (+Y down, -Z forward, X lateral)."""
    pts = [[0, -135, 0] for _ in range(BALL_COUNT)]
    # Core barrel / spine
    pts[2] = [0, -138, 0]     # belly / mid-barrel
    pts[3] = [0, -142, 76]    # croup / butt
    pts[6] = [0, -138, -72]   # chest / brisket
    pts[0] = [-26, -134, -44]
    pts[1] = [26, -134, -44]
    pts[4] = [-14, -184, -180]
    pts[5] = [14, -184, -180]
    pts[7] = [0, -196, -172]
    # Long arched neck & head (withers -> neck -> poll -> muzzle)
    pts[36] = [0, -176, -104]   # neck mid / crest
    pts[24] = [0, -218, -142]   # head / poll
    pts[29] = [0, -206, -170]   # bridge of nose
    pts[37] = [0, -188, -204]   # muzzle / nose tip
    pts[40] = [0, -182, -196]   # chin / lower lip
    pts[14] = [-18, -220, -158] # right eye
    pts[15] = [18, -220, -158]  # left eye
    pts[27] = [-20, -224, -156]
    pts[28] = [20, -224, -156]
    pts[30] = [-14, -194, -198]
    pts[31] = [14, -194, -198]
    pts[55] = [-12, -188, -202]
    pts[56] = [12, -188, -202]
    # Ears (alert upright equine ears)
    pts[8] = [-16, -248, -138]
    pts[9] = [-20, -264, -134]
    pts[10] = [16, -248, -138]
    pts[11] = [20, -264, -134]
    # Cheeks / jowls
    pts[63] = [-24, -146, -68]
    pts[64] = [24, -146, -68]
    # Forelegs (right: 12/38/16..19, left: 13/39/20..22)
    pts[41] = [-24, -108, -68]  # right shoulder/upper
    pts[12] = [-24, -76, -68]   # right knee
    pts[38] = [-24, -44, -68]   # right cannon
    pts[22] = [-24, -22, -70]   # right fetlock
    pts[16] = [-24, -12, -74]
    pts[17] = [-24, -12, -78]
    pts[18] = [-24, -12, -72]
    pts[19] = [-24, -10, -76]   # right front hoof
    pts[42] = [24, -108, -68]   # left shoulder/upper
    pts[13] = [24, -76, -68]    # left knee
    pts[39] = [24, -44, -68]    # left cannon
    pts[23] = [24, -22, -70]    # left fetlock
    pts[20] = [24, -12, -74]
    pts[21] = [24, -12, -78]
    # Hindlegs (right: 25/32/34/49..51, left: 26/33/35/52..54)
    pts[25] = [-26, -112, 74]   # right hip
    pts[32] = [-26, -78, 82]    # right stifle
    pts[34] = [-26, -48, 86]    # right hock
    pts[49] = [-26, -16, 76]
    pts[50] = [-26, -12, 74]
    pts[51] = [-26, -10, 72]    # right hind hoof
    pts[26] = [26, -112, 74]    # left hip
    pts[33] = [26, -78, 82]     # left stifle
    pts[35] = [26, -48, 86]     # left hock
    pts[52] = [26, -16, 76]
    pts[53] = [26, -12, 74]
    pts[54] = [26, -10, 72]     # left hind hoof
    # Un-omitted tail dock (43..48) curving naturally off the croup
    pts[43] = [0, -148, 96]
    pts[44] = [0, -138, 108]
    pts[45] = [0, -122, 114]
    pts[46] = [0, -104, 116]
    pts[47] = [0, -86, 118]
    pts[48] = [0, -68, 118]
    # Whiskers / extra nose points (small)
    for idx in range(57, 63):
        pts[idx] = [(-8 if idx % 2 == 0 else 8), -188, -206]
    pts[65] = [0, -184, -206]
    pts[66] = [0, -138, 0]
    return pts


HEAD_GROUP = [4, 5, 7, 8, 9, 10, 11, 14, 15, 24, 27, 28, 29, 30, 31, 37, 40, 55, 56, 57, 58, 59, 60, 61, 62, 65]
RF_LEG = [41, 12, 38, 22, 16, 17, 18, 19]
LF_LEG = [42, 13, 39, 23, 20, 21]
RH_LEG = [25, 32, 34, 49, 50, 51]
LH_LEG = [26, 33, 35, 52, 53, 54]
TAIL_DOCK = [43, 44, 45, 46, 47, 48]


def _translate(pts: list[list[int]], indices: list[int], dx: int = 0, dy: int = 0, dz: int = 0) -> None:
    for i in indices:
        pts[i][0] += dx
        pts[i][1] += dy
        pts[i][2] += dz


def _swing_leg(pts: list[list[int]], indices: list[int], phase: float, stride: int, lift: int) -> None:
    s = math.sin(phase)
    l = max(0.0, math.cos(phase))
    n = len(indices)
    for k, idx in enumerate(indices):
        weight = (k + 1) / n
        pts[idx][2] += round(s * stride * weight)
        pts[idx][1] -= round(l * lift * weight)


def _pose_frame(clip_name: str, t: float) -> list[list[int]]:
    pts = _base_stand_points()
    ang = t * math.pi * 2.0
    if clip_name == "stand":
        breath = round(math.sin(ang) * 3)
        _translate(pts, [2, 3, 6, 36] + HEAD_GROUP, dy=breath)
    elif clip_name == "walk":
        # 4-beat walk: LH -> LF -> RH -> RF
        _swing_leg(pts, LH_LEG, ang, 22, 18)
        _swing_leg(pts, LF_LEG, ang + math.pi * 0.5, 22, 18)
        _swing_leg(pts, RH_LEG, ang + math.pi, 22, 18)
        _swing_leg(pts, RF_LEG, ang + math.pi * 1.5, 22, 18)
        _translate(pts, HEAD_GROUP + [36], dy=round(math.sin(ang * 2) * 5))
    elif clip_name == "trot":
        # 2-beat diagonal trot: LF+RH vs RF+LH with suspension bob
        _swing_leg(pts, LF_LEG, ang, 34, 30)
        _swing_leg(pts, RH_LEG, ang, 34, 30)
        _swing_leg(pts, RF_LEG, ang + math.pi, 34, 30)
        _swing_leg(pts, LH_LEG, ang + math.pi, 34, 30)
        bob = round(abs(math.sin(ang)) * -10)
        _translate(pts, list(range(BALL_COUNT)), dy=bob)
    elif clip_name == "canter":
        # 3-beat canter
        _swing_leg(pts, RH_LEG, ang, 40, 34)
        _swing_leg(pts, LH_LEG, ang + 0.9, 40, 34)
        _swing_leg(pts, RF_LEG, ang + 0.9, 40, 34)
        _swing_leg(pts, LF_LEG, ang + 1.8, 42, 38)
        pitch = round(math.sin(ang) * 12)
        _translate(pts, HEAD_GROUP + [36, 6], dy=pitch)
        _translate(pts, [3] + TAIL_DOCK, dy=-pitch // 2)
    elif clip_name == "gallop":
        # 4-beat gallop with extended low neck
        _swing_leg(pts, RH_LEG, ang, 54, 42)
        _swing_leg(pts, LH_LEG, ang + 0.5, 54, 42)
        _swing_leg(pts, RF_LEG, ang + 2.2, 56, 44)
        _swing_leg(pts, LF_LEG, ang + 2.7, 56, 44)
        _translate(pts, HEAD_GROUP, dy=34, dz=-26)
        _translate(pts, [36], dy=20, dz=-18)
        _translate(pts, list(range(BALL_COUNT)), dy=round(math.sin(ang) * -14))
        _translate(pts, TAIL_DOCK, dy=-12, dz=24)
    elif clip_name in ("turn_left", "turn_right"):
        sign = -1 if clip_name == "turn_left" else 1
        _swing_leg(pts, LF_LEG, ang, 14, 14)
        _swing_leg(pts, RF_LEG, ang + math.pi, 14, 14)
        _translate(pts, HEAD_GROUP, dx=round(math.sin(ang) * 14 * sign))
    elif clip_name == "rein_back":
        _swing_leg(pts, LF_LEG, -ang, 18, 14)
        _swing_leg(pts, RH_LEG, -ang, 18, 14)
        _swing_leg(pts, RF_LEG, -ang + math.pi, 18, 14)
        _swing_leg(pts, LH_LEG, -ang + math.pi, 18, 14)
    elif clip_name == "jump":
        arc = math.sin(t * math.pi)
        _translate(pts, list(range(BALL_COUNT)), dy=round(-arc * 78))
        _translate(pts, LF_LEG + RF_LEG, dy=round(-arc * 24), dz=round(arc * 16))
        _translate(pts, LH_LEG + RH_LEG, dy=round(-arc * 18), dz=round(-arc * 14))
    elif clip_name == "rest":
        # Cocked right hindleg
        _translate(pts, [34, 49, 50, 51], dy=-10, dz=8)
        _translate(pts, HEAD_GROUP, dy=18)
    elif clip_name in ("graze", "drink"):
        drop = 0.75 + 0.25 * math.sin(ang)
        _translate(pts, HEAD_GROUP, dy=round(166 * drop), dz=round(-42 * drop))
        _translate(pts, [36], dy=round(92 * drop), dz=round(-28 * drop))
        if clip_name == "graze":
            _translate(pts, [40, 37], dy=round(math.sin(ang * 3) * 4))
    elif clip_name == "sleep_sternal":
        _translate(pts, list(range(BALL_COUNT)), dy=92)
        for leg in (LF_LEG, RF_LEG, LH_LEG, RH_LEG):
            for idx in leg:
                pts[idx][1] = min(-10, pts[idx][1])
        _translate(pts, HEAD_GROUP, dy=14)
    elif clip_name == "sleep_lateral":
        for p in pts:
            x, y, z = p
            p[0] = y + 115
            p[1] = -abs(x) - 18
            p[2] = z
    elif clip_name == "roll_shake":
        sway = round(math.sin(ang * 2) * 28)
        _translate(pts, list(range(BALL_COUNT)), dy=80)
        _translate(pts, HEAD_GROUP + [2, 3, 6, 36], dx=sway)
    elif clip_name == "rear":
        lift = math.sin(t * math.pi)
        _translate(pts, HEAD_GROUP + [36, 6] + LF_LEG + RF_LEG, dy=round(-110 * lift), dz=round(40 * lift))
        _translate(pts, [3, 25, 26], dy=round(18 * lift))
        _translate(pts, LF_LEG + RF_LEG, dy=round(-24 * lift), dz=round(-20 * lift))
    elif clip_name == "buck":
        kick = math.sin(t * math.pi)
        _translate(pts, [3] + TAIL_DOCK + LH_LEG + RH_LEG, dy=round(-84 * kick), dz=round(24 * kick))
        _translate(pts, HEAD_GROUP + [36], dy=round(48 * kick))
    elif clip_name == "paw":
        _swing_leg(pts, RF_LEG, ang, 30, 22)
    elif clip_name == "head_toss":
        _translate(pts, HEAD_GROUP, dy=round(-32 * abs(math.sin(ang))), dx=round(14 * math.sin(ang)))
    elif clip_name == "flehmen":
        lift = math.sin(t * math.pi)
        _translate(pts, HEAD_GROUP, dy=round(-28 * lift))
        _translate(pts, [37, 29, 40], dy=round(-22 * lift), dz=round(10 * lift))
    elif clip_name in ("groom_withers", "nuzzle", "carry"):
        _translate(pts, HEAD_GROUP, dy=round(28 * math.sin(ang)), dx=round(12 * math.sin(ang)))
    elif clip_name == "foal_play":
        bounce = round(abs(math.sin(ang * 2)) * -28)
        _translate(pts, list(range(BALL_COUNT)), dy=bounce)
        _swing_leg(pts, LF_LEG, ang, 28, 30)
        _swing_leg(pts, RF_LEG, ang + math.pi, 28, 30)
    elif clip_name == "ear_twitch":
        _translate(pts, [8, 9], dz=round(math.sin(ang) * 8))
    elif clip_name == "blink":
        _translate(pts, [14, 15], dy=round(math.sin(ang) * 2))
    elif clip_name == "tail_swish":
        for k, idx in enumerate(TAIL_DOCK):
            pts[idx][0] += round(math.sin(ang) * (k + 1) * 8)

    for p in pts:
        for axis in range(3):
            p[axis] = max(-32768, min(32767, int(p[axis])))
    return pts


CLIP_SPECS = [
    ("stand", 8),
    ("walk", 12),
    ("trot", 10),
    ("canter", 10),
    ("gallop", 8),
    ("turn_left", 8),
    ("turn_right", 8),
    ("rein_back", 10),
    ("jump", 12),
    ("rest", 8),
    ("graze", 12),
    ("drink", 10),
    ("sleep_sternal", 8),
    ("sleep_lateral", 8),
    ("roll_shake", 10),
    ("rear", 10),
    ("buck", 10),
    ("paw", 8),
    ("head_toss", 8),
    ("flehmen", 8),
    ("groom_withers", 8),
    ("nuzzle", 8),
    ("carry", 8),
    ("foal_play", 10),
    ("ear_twitch", 6),
    ("blink", 6),
    ("tail_swish", 8),
]


def _encode_bdt_group(frames: list[list[list[int]]], label: str) -> tuple[bytes, list[int]]:
    buf = bytearray(GROUP_HEADER_SIZE)
    struct.pack_into("<iH", buf, 0, 1, len(frames))
    sig = f"HORSE_{label.upper()}".encode("ascii")[: GROUP_HEADER_SIZE - 7]
    buf[6:6 + len(sig)] = sig
    offsets = []
    for pts in frames:
        offsets.append(len(buf))
        min_x = min(p[0] for p in pts)
        max_x = max(p[0] for p in pts)
        min_y = min(p[1] for p in pts)
        max_y = max(p[1] for p in pts)
        min_z = min(p[2] for p in pts)
        max_z = max(p[2] for p in pts)
        buf.extend(struct.pack("<hhhhhhH", min_x, min_y, min_z, max_x, max_y, max_z, 0))
        for p in pts:
            buf.extend(struct.pack("<hhhbbbB", p[0], p[1], p[2], 0, 0, 0, 0))
    return bytes(buf), offsets


def _encode_bhd(sizes: list[int], group_ends: list[int], frame_offsets: list[int]) -> bytes:
    header_size = 38 + len(sizes) * 2 + 2 + len(group_ends) * 2
    buf = bytearray(header_size + len(frame_offsets) * 4)
    struct.pack_into("<HHH", buf, 0, header_size, FRAME_HEADER_SIZE, 15)
    struct.pack_into("<H", buf, 6, len(sizes))
    struct.pack_into("<H", buf, 12, len(frame_offsets))
    for i, s in enumerate(sizes):
        struct.pack_into("<H", buf, 38 + i * 2, s)
    gc_at = 38 + len(sizes) * 2
    struct.pack_into("<H", buf, gc_at, len(group_ends))
    for i, end in enumerate(group_ends):
        struct.pack_into("<H", buf, gc_at + 2 + i * 2, end)
    for i, off in enumerate(frame_offsets):
        struct.pack_into("<I", buf, header_size + i * 4, off)
    return bytes(buf)


def _write_wav(path: Path, samples: list[float]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    peak = max((abs(s) for s in samples), default=1.0) or 1.0
    scale = 0.855 / peak
    pcm = bytearray()
    for s in samples:
        v = max(-32767, min(32767, int(round(s * scale * 32767))))
        pcm.extend(struct.pack("<h", v))
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(bytes(pcm))


def _synth_sounds() -> dict[str, tuple[int, str]]:
    """Synthesize clean CC0 1.0 16-bit mono 22,050 Hz equine waveforms."""
    SOUNDS_DIR.mkdir(parents=True, exist_ok=True)
    clips: dict[str, list[float]] = {}

    def env(i: int, n: int, atk: float = 0.05, rel: float = 0.2) -> float:
        t = i / max(1, n - 1)
        a = min(1.0, t / atk) if atk > 0 else 1.0
        r = min(1.0, (1.0 - t) / rel) if rel > 0 else 1.0
        return a * r

    # Soft whinny
    n = int(SAMPLE_RATE * 0.65)
    clips["HS_WHINNY01"] = [
        env(i, n, 0.06, 0.25) * math.sin(2 * math.pi * (620 - 190 * (i / n) + 35 * math.sin(2 * math.pi * 13 * i / SAMPLE_RATE)) * i / SAMPLE_RATE)
        for i in range(n)
    ]
    # Gentle nicker
    n = int(SAMPLE_RATE * 0.42)
    clips["HS_NICKER01"] = [
        env(i, n, 0.05, 0.22) * (0.5 + 0.5 * math.sin(2 * math.pi * 22 * i / SAMPLE_RATE)) * math.sin(2 * math.pi * 140 * i / SAMPLE_RATE)
        for i in range(n)
    ]
    # Snort
    n = int(SAMPLE_RATE * 0.30)
    clips["HS_SNORT01"] = [
        env(i, n, 0.04, 0.3) * (math.sin(2 * math.pi * 85 * i / SAMPLE_RATE) + 0.6 * math.sin(2 * math.pi * 290 * (i + (i % 7) * 3) / SAMPLE_RATE))
        for i in range(n)
    ]
    # Hoofstep on dirt/stone
    n = int(SAMPLE_RATE * 0.10)
    clips["HS_HOOF01"] = [
        math.exp(-i / (SAMPLE_RATE * 0.018)) * (math.sin(2 * math.pi * 190 * i / SAMPLE_RATE) + 0.5 * math.sin(2 * math.pi * 430 * i / SAMPLE_RATE))
        for i in range(n)
    ]
    # Grazing chew
    n = int(SAMPLE_RATE * 0.28)
    clips["HS_CHEW01"] = [
        env(i, n, 0.08, 0.25) * (0.5 + 0.5 * math.sin(2 * math.pi * 11 * i / SAMPLE_RATE)) * math.sin(2 * math.pi * 340 * i / SAMPLE_RATE)
        for i in range(n)
    ]
    # Drinking lap
    n = int(SAMPLE_RATE * 0.24)
    clips["HS_DRINK01"] = [
        env(i, n, 0.05, 0.3) * math.sin(2 * math.pi * (240 + 110 * (i / n)) * i / SAMPLE_RATE)
        for i in range(n)
    ]

    pins: dict[str, tuple[int, str]] = {}
    for name, samples in sorted(clips.items()):
        out = SOUNDS_DIR / f"{name}.wav"
        _write_wav(out, samples)
        raw = out.read_bytes()
        pins[name] = (len(raw), hashlib.sha256(raw).hexdigest())

    snd_txt = "\n".join([
        "HS_WHINNY01.wav",
        "HS_NICKER01.wav",
        "HS_SNORT01.wav",
        "HS_HOOF01.wav",
        "HS_CHEW01.wav",
        "HS_DRINK01.wav",
        "",
    ])
    (SOUNDS_DIR / "HORSESND.txt").write_text(snd_txt, encoding="utf-8", newline="\n")
    license_md = "\n".join([
        "# Horse sounds (port assets)",
        "",
        "Procedurally synthesized 16-bit mono 22,050 Hz PCM waveforms for the port-added",
        "Horsez (`.horse`) species. Dedicated to the public domain under",
        "[CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).",
        "",
        "Generated by `tools/petz/build_horse_species_assets.py`.",
        "",
    ])
    (SOUNDS_DIR / "LICENSE.md").write_text(license_md, encoding="utf-8", newline="\n")
    return pins


def main() -> None:
    anim_dir = SPECIES_DIR / "animations"
    lnz_dir = SPECIES_DIR / "lnz"
    scp_dir = SPECIES_DIR / "scripts"
    for d in (anim_dir, lnz_dir, scp_dir):
        d.mkdir(parents=True, exist_ok=True)

    group_ends = []
    frame_offsets = []
    total_frames = 0
    for idx, (clip_name, count) in enumerate(CLIP_SPECS):
        frames = [_pose_frame(clip_name, i / max(1, count)) for i in range(count)]
        blob, offsets = _encode_bdt_group(frames, clip_name)
        (anim_dir / f"HORSE{idx}.bdt").write_bytes(blob)
        frame_offsets.extend(offsets)
        total_frames += count
        group_ends.append(total_frames)

    bhd = _encode_bhd(HORSE_SIZES, group_ends, frame_offsets)
    (anim_dir / "HORSE.bhd").write_bytes(bhd)

    master_lnz = "\n".join([
        "[Species]",
        "3",
        "[Num Ballz]",
        "67",
        "[Sounds]",
        "\\ptzfiles\\horse\\horsesnd.txt",
        "[Head Shot]",
        "0",
        "0",
        "[Eyes]",
        "14 15",
        "[256 Eyelid Color]",
        "248 0",
        "",
    ])
    (lnz_dir / "HORSEMASTER.lnz").write_text(master_lnz, encoding="utf-8", newline="\n")

    actions = []
    scripts = []
    for idx, (clip_name, count) in enumerate(CLIP_SPECS):
        actions.append({
            "id": idx,
            "startState": 0,
            "endState": 0,
            "metadata": [65535, 1 if idx == 0 else 0, 0, 3, 65535, 0],
            "scriptCount": 1,
            "firstScript": idx,
        })
        scripts.append({
            "index": idx,
            "tokens": ["op:0", idx, count],
        })
    scp_doc = {
        "format": "reframed-scp-v1",
        "wordBits": 32,
        "signature": "PFM_[V2.001] Horsez species animation script table.",
        "stateCount": 16,
        "startState": 0,
        "headerWords": [0, 0],
        "actions": actions,
        "scripts": scripts,
    }
    (scp_dir / "HORSE.json").write_text(json.dumps(scp_doc, indent=2) + "\n", encoding="utf-8", newline="\n")

    pins = _synth_sounds()
    print(f"Generated HORSE.bhd ({len(bhd)} bytes, {len(CLIP_SPECS)} groups, {total_frames} frames)")
    print(f"Generated {len(pins)} horse sounds in {SOUNDS_DIR}")


if __name__ == "__main__":
    main()
