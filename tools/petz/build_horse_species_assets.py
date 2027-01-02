"""Generate Horsez (.horse) species animation, script, master LNZ, and sound assets.

Outputs into resources/petz/species/horsez/ and resources/petz/sounds/horsez/:
- animations/HORSE.bhd (version 15, fixed 0xc66 header, 67 base balls, un-omitted tail dock 43..48)
- animations/HORSE<group>.bdt (equine gaits, postures, expressive clips, overlays)
- lnz/HORSEMASTER.lnz ([Species] 3 master defaults)
- scripts/HORSE.json (reframed-scp-v1 action script table)
- scripts/HORSE.scp (native binary action script table for LoadScripts)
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
BHD_HEADER_SIZE = 0xC66
BHD_MAX_GROUPS = 500
GROUP_HEADER_SIZE = 84
FRAME_HEADER_SIZE = 14
POINT_STRIDE = 10
SAMPLE_RATE = 22050
SCP_SENTINEL = b"PFM_[V2.001] (c) 1997 PF. Magic, Inc. Lets not talk about me.\0"
BDT_SIGNATURE = b"PFM_[V4.015] (c) 1999 The Learning Company Properties, Inc. (Hi Mom, indeed!)\0"

# Exact 67-ball sizes of the cat-engine skeleton (CAT.bhd bytes 38..171).
HORSE_SIZES = [
    31, 31, 91, 102, 67, 67, 77, 31, 65, 1, 66, 1, 40, 40, 38, 38,
    22, 22, 22, 22, 22, 22, 31, 31, 105, 81, 81, 16, 16, 21, 35, 35,
    53, 53, 31, 31, 45, 27, 51, 51, 42, 34, 34, 30, 30, 29, 27, 26,
    22, 22, 22, 22, 22, 22, 22, 0, 0, 10, 10, 10, 10, 10, 10, 34,
    34, 41, 70,
]

# Cat-engine joint groups in Petz coordinates (+Y down, -Z forward, +X left).
LF_LEG = [38, 12, 63, 22, 16, 17, 18]      # Left foreleg (+X)
RF_LEG = [39, 13, 64, 23, 19, 20, 21]      # Right foreleg (-X)
LH_LEG = [25, 32, 0, 34, 41, 49, 50, 51]   # Left hindleg (+X)
RH_LEG = [26, 33, 1, 35, 42, 52, 53, 54]   # Right hindleg (-X)
TAIL_DOCK = [43, 44, 45, 46, 47, 48]       # Un-omitted equine tail dock
HEAD_GROUP = [
    4, 5, 7, 8, 9, 10, 11, 14, 15, 24, 27, 28, 29, 30, 31,
    37, 40, 55, 56, 57, 58, 59, 60, 61, 62,
]


def _base_stand_points() -> list[list[int]]:
    """Symmetric standing horse pose aligned to the 67-ball cat skeleton (+Y down, -Z forward, +X left)."""
    pts = [
        [21, -60, 84],     # 0  L hock
        [-21, -60, 84],    # 1  R hock
        [0, -128, -13],    # 2  belly / mid-barrel
        [0, -135, 63],     # 3  croup / butt
        [26, -148, -142],  # 4  L cheek
        [-26, -148, -142], # 5  R cheek
        [0, -133, -61],    # 6  chest / brisket
        [0, -137, -177],   # 7  chin
        [20, -184, -109],  # 8  L ear base
        [60, -232, -90],   # 9  L ear tip
        [-20, -184, -109], # 10 R ear base
        [-60, -232, -90],  # 11 R ear tip
        [17, -97, -65],    # 12 L knee
        [-17, -97, -65],   # 13 R knee
        [16, -200, -151],  # 14 L eye
        [-16, -200, -151], # 15 R eye
        [14, -6, -72],     # 16 L front toe
        [17, -6, -75],     # 17 L front toe
        [20, -6, -72],     # 18 L front toe
        [-14, -6, -72],    # 19 R front toe
        [-17, -6, -75],    # 20 R front toe
        [-20, -6, -72],    # 21 R front toe
        [17, -6, -68],     # 22 L front hoof
        [-17, -6, -68],    # 23 R front hoof
        [0, -200, -138],   # 24 head / poll
        [16, -132, 66],    # 25 L hip
        [-16, -132, 66],   # 26 R hip
        [16, -200, -151],  # 27 L brow / eyelid
        [-16, -200, -151], # 28 R brow / eyelid
        [0, -140, -151],   # 29 jaw
        [14, -154, -182],  # 30 L jowl
        [-15, -154, -182], # 31 R jowl
        [21, -96, 47],     # 32 L stifle
        [-21, -96, 47],    # 33 R stifle
        [21, -21, 79],     # 34 L hind fetlock
        [-21, -21, 79],    # 35 R hind fetlock
        [0, -198, -121],   # 36 neck / crest
        [0, -159, -176],   # 37 nose / muzzle
        [17, -128, -68],   # 38 L shoulder
        [-17, -128, -68],  # 39 R shoulder
        [0, -161, -168],   # 40 snout
        [21, -6, 71],      # 41 L hind hoof
        [-21, -6, 71],     # 42 R hind hoof
        [0, -142, 88],     # 43 tail dock 0
        [0, -136, 104],    # 44 tail dock 1
        [0, -122, 113],    # 45 tail dock 2
        [0, -104, 116],    # 46 tail dock 3
        [0, -84, 116],     # 47 tail dock 4
        [0, -64, 114],     # 48 tail dock 5
        [18, -6, 68],      # 49 L hind toe
        [21, -6, 65],      # 50 L hind toe
        [24, -6, 68],      # 51 L hind toe
        [-18, -6, 68],     # 52 R hind toe
        [-21, -6, 65],     # 53 R hind toe
        [-24, -6, 68],     # 54 R hind toe
        [0, -153, -180],   # 55 tongue 0
        [0, -154, -181],   # 56 tongue 1
        [61, -167, -179],  # 57 L whisker
        [66, -145, -183],  # 58 L whisker
        [54, -128, -175],  # 59 L whisker
        [-63, -166, -179], # 60 R whisker
        [-69, -144, -183], # 61 R whisker
        [-54, -128, -175], # 62 R whisker
        [17, -21, -61],    # 63 L front fetlock
        [-17, -21, -61],   # 64 R front fetlock
        [0, -20, -308],    # 65 utility ball
        [0, -34, -263],    # 66 utility ball
    ]
    return pts


def _translate(pts: list[list[int]], indices: list[int], dx: int = 0, dy: int = 0, dz: int = 0) -> None:
    for i in indices:
        pts[i][0] += dx
        pts[i][1] += dy
        pts[i][2] += dz


def _swing_leg(pts: list[list[int]], indices: list[int], phase: float, stride: int, lift: int) -> None:
    s = math.sin(phase)
    l = max(0.0, math.cos(phase))
    n = max(1, len(indices))
    for k, idx in enumerate(indices):
        weight = min(1.0, (k + 1) / min(4, n))
        pts[idx][2] += round(s * stride * weight)
        pts[idx][1] -= round(l * lift * weight)


def _rotate_x(pts: list[list[int]], indices: list[int], pivot: tuple[int, int, int], degrees: float) -> None:
    """Rotate points around a lateral (X) axis through pivot; +deg pitches nose (-Z) up (-Y)."""
    rad = math.radians(degrees)
    c, s = math.cos(rad), math.sin(rad)
    _px, py, pz = pivot
    for idx in indices:
        dy = pts[idx][1] - py
        dz = pts[idx][2] - pz
        pts[idx][1] = round(py + dy * c + dz * s)
        pts[idx][2] = round(pz - dy * s + dz * c)


def _pose_frame(clip_name: str, t: float) -> list[list[int]]:
    pts = _base_stand_points()
    ang = t * math.pi * 2.0
    if clip_name == "stand":
        breath = round(math.sin(ang) * 2)
        _translate(pts, [2, 3, 6, 36] + HEAD_GROUP, dy=breath)
    elif clip_name == "walk":
        # 4-beat walk: LH -> LF -> RH -> RF
        _swing_leg(pts, LH_LEG, ang, 20, 14)
        _swing_leg(pts, LF_LEG, ang + math.pi * 0.5, 20, 14)
        _swing_leg(pts, RH_LEG, ang + math.pi, 20, 14)
        _swing_leg(pts, RF_LEG, ang + math.pi * 1.5, 20, 14)
        _translate(pts, HEAD_GROUP + [36], dy=round(math.sin(ang * 2) * 4))
    elif clip_name == "trot":
        # 2-beat diagonal trot: LF+RH vs RF+LH with suspension bob
        _swing_leg(pts, LF_LEG, ang, 30, 26)
        _swing_leg(pts, RH_LEG, ang, 30, 26)
        _swing_leg(pts, RF_LEG, ang + math.pi, 30, 26)
        _swing_leg(pts, LH_LEG, ang + math.pi, 30, 26)
        bob = round(abs(math.sin(ang)) * -10)
        _translate(pts, list(range(BALL_COUNT)), dy=bob)
    elif clip_name == "canter":
        # 3-beat canter
        _swing_leg(pts, RH_LEG, ang, 38, 30)
        _swing_leg(pts, LH_LEG, ang + 0.9, 38, 30)
        _swing_leg(pts, RF_LEG, ang + 0.9, 38, 30)
        _swing_leg(pts, LF_LEG, ang + 1.8, 40, 34)
        pitch = round(math.sin(ang) * 10)
        _translate(pts, HEAD_GROUP + [36, 6], dy=pitch)
        _translate(pts, [3] + TAIL_DOCK, dy=-pitch // 2)
    elif clip_name == "gallop":
        # 4-beat gallop: smooth low-neck suspension with front reach and hind extension
        lift = math.sin(ang)
        _rotate_x(pts, LF_LEG, (17, -128, -68), 28 * lift - 18)
        _rotate_x(pts, RF_LEG, (-17, -128, -68), 28 * math.sin(ang + 0.45) - 18)
        _rotate_x(pts, LH_LEG, (16, -132, 66), -30 * lift + 18)
        _rotate_x(pts, RH_LEG, (-16, -132, 66), -30 * math.sin(ang + 0.45) + 18)
        _rotate_x(pts, HEAD_GROUP + [36], (0, -133, -61), -12)
        _translate(pts, list(range(BALL_COUNT)), dy=round(-abs(lift) * 14))
        _translate(pts, TAIL_DOCK, dy=-10, dz=18)
    elif clip_name in ("turn_left", "turn_right"):
        sign = 1 if clip_name == "turn_left" else -1
        _swing_leg(pts, LF_LEG, ang, 14, 12)
        _swing_leg(pts, RF_LEG, ang + math.pi, 14, 12)
        _translate(pts, HEAD_GROUP, dx=round(math.sin(ang) * 14 * sign))
    elif clip_name == "rein_back":
        _swing_leg(pts, LF_LEG, -ang, 18, 12)
        _swing_leg(pts, RH_LEG, -ang, 18, 12)
        _swing_leg(pts, RF_LEG, -ang + math.pi, 18, 12)
        _swing_leg(pts, LH_LEG, -ang + math.pi, 18, 12)
    elif clip_name == "jump":
        arc = math.sin(t * math.pi)
        _translate(pts, list(range(BALL_COUNT)), dy=round(-arc * 72))
        _translate(pts, LF_LEG + RF_LEG, dy=round(-arc * 22), dz=round(arc * 14))
        _translate(pts, LH_LEG + RH_LEG, dy=round(-arc * 16), dz=round(-arc * 12))
    elif clip_name == "rest":
        # Cocked right hindleg
        _translate(pts, [35, 42, 52, 53, 54], dy=-10, dz=8)
        _translate(pts, HEAD_GROUP, dy=14)
    elif clip_name in ("graze", "drink"):
        drop = 0.78 + 0.22 * math.sin(ang)
        _translate(pts, HEAD_GROUP, dy=round(145 * drop), dz=round(-42 * drop))
        _translate(pts, [36], dy=round(88 * drop), dz=round(-28 * drop))
        if clip_name == "graze":
            _translate(pts, [40, 37, 7, 29], dy=round(math.sin(ang * 3) * 4))
    elif clip_name == "sleep_sternal":
        _translate(pts, list(range(BALL_COUNT)), dy=86)
        for leg in (LF_LEG, RF_LEG, LH_LEG, RH_LEG):
            for idx in leg:
                pts[idx][1] = min(-6, pts[idx][1])
        _translate(pts, HEAD_GROUP, dy=14)
    elif clip_name == "sleep_lateral":
        for p in pts:
            x, y, z = p
            p[0] = y + 115
            p[1] = -abs(x) - 18
            p[2] = z
    elif clip_name == "roll_shake":
        sway = round(math.sin(ang * 2) * 24)
        _translate(pts, list(range(BALL_COUNT)), dy=76)
        _translate(pts, HEAD_GROUP + [2, 3, 6, 36], dx=sway)
    elif clip_name == "rear":
        lift = math.sin(t * math.pi)
        upper = HEAD_GROUP + [36, 6, 2] + LF_LEG + RF_LEG
        _rotate_x(pts, upper, (0, -132, 66), 36 * lift)
        _rotate_x(pts, LF_LEG, (pts[38][0], pts[38][1], pts[38][2]), -42 * lift)
        _rotate_x(pts, RF_LEG, (pts[39][0], pts[39][1], pts[39][2]), -28 * lift)
        _rotate_x(pts, HEAD_GROUP, (pts[36][0], pts[36][1], pts[36][2]), -20 * lift)
        _translate(pts, TAIL_DOCK, dy=round(8 * lift), dz=round(6 * lift))
    elif clip_name == "buck":
        kick = math.sin(t * math.pi)
        _translate(pts, [3] + TAIL_DOCK + LH_LEG + RH_LEG, dy=round(-74 * kick), dz=round(22 * kick))
        _translate(pts, HEAD_GROUP + [36], dy=round(40 * kick))
    elif clip_name == "paw":
        _swing_leg(pts, RF_LEG, ang, 28, 20)
    elif clip_name == "head_toss":
        _translate(pts, HEAD_GROUP, dy=round(-28 * abs(math.sin(ang))), dx=round(12 * math.sin(ang)))
    elif clip_name == "flehmen":
        lift = math.sin(t * math.pi)
        _translate(pts, HEAD_GROUP, dy=round(-22 * lift))
        _translate(pts, [37, 29, 40], dy=round(-18 * lift), dz=round(10 * lift))
    elif clip_name in ("groom_withers", "nuzzle", "carry"):
        _translate(pts, HEAD_GROUP, dy=round(22 * math.sin(ang)), dx=round(12 * math.sin(ang)))
    elif clip_name == "foal_play":
        bounce = round(abs(math.sin(ang * 2)) * -24)
        _translate(pts, list(range(BALL_COUNT)), dy=bounce)
        _swing_leg(pts, LF_LEG, ang, 26, 26)
        _swing_leg(pts, RF_LEG, ang + math.pi, 26, 26)
    elif clip_name == "ear_twitch":
        _translate(pts, [8, 9], dz=round(math.sin(ang) * 8))
    elif clip_name == "blink":
        _translate(pts, [14, 15], dy=round(math.sin(ang) * 2))
    elif clip_name == "tail_swish":
        for k, idx in enumerate(TAIL_DOCK):
            pts[idx][0] += round(math.sin(ang) * (k + 1) * 7)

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
    buf[6:6 + len(BDT_SIGNATURE)] = BDT_SIGNATURE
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
        buf.extend(struct.pack("<h", 0))  # zero size-change trailer required by decodeRawFrameSizeChanges
    struct.pack_into("<iH", buf, 0, len(buf), 15)
    return bytes(buf), offsets


def _encode_bhd(sizes: list[int], group_ends: list[int], frame_offsets: list[int]) -> bytes:
    """Encode native Petz 5 BHD with fixed 0xc66 header required by Ballz::LoadHeader."""
    if len(group_ends) >= BHD_MAX_GROUPS:
        raise ValueError(f"BHD group count {len(group_ends)} exceeds {BHD_MAX_GROUPS - 1}")
    buf = bytearray(BHD_HEADER_SIZE + len(frame_offsets) * 4)
    struct.pack_into("<HHH", buf, 0, BHD_HEADER_SIZE, FRAME_HEADER_SIZE, 15)
    struct.pack_into("<H", buf, 6, len(sizes))
    struct.pack_into("<I", buf, 8, 0)
    struct.pack_into("<I", buf, 12, len(frame_offsets))
    struct.pack_into("<I", buf, 16, 0)
    for i, s in enumerate(sizes):
        struct.pack_into("<H", buf, 38 + i * 2, s)
    gc_at = 38 + len(sizes) * 2  # 0xac
    struct.pack_into("<H", buf, gc_at, len(group_ends))
    for i, end in enumerate(group_ends):
        struct.pack_into("<H", buf, gc_at + 2 + i * 2, end)
    # Slots 0x496..0xc65 stay zeroed (runtime BDT pointer slots).
    for i, off in enumerate(frame_offsets):
        struct.pack_into("<I", buf, BHD_HEADER_SIZE + i * 4, off)
    return bytes(buf)


def _encode_binary_scp(clips: list[tuple[str, int]]) -> bytes:
    """Encode binary HORSE.scp matching native-pet-script-loading.js LoadScripts format."""
    buf = bytearray()
    buf.extend(SCP_SENTINEL)
    # 4 state DWORDs: states, startState, startState2, specialStates
    states = 16
    buf.extend(struct.pack("<4i", states, 0, 0, 1))
    count = len(clips)
    buf.extend(struct.pack("<i", count))
    pool: list[int] = []
    for idx, (_name, frame_count) in enumerate(clips):
        first_word = len(pool)
        # Single script command: wordLen=3, opcode=0x40000000, clip/frame payload
        pool.extend([3, 0x40000000, idx])
        # 32-byte action record: id, scriptCount, fromState, toState, flag10,
        # int16 x4 (14..1b), firstScriptWord (1c)
        buf.extend(struct.pack("<5i4hi", idx, 1, 0, 0, 0, 0, 0, 0, 0, first_word))
    buf.extend(struct.pack("<i", len(pool)))
    for word in pool:
        buf.extend(struct.pack("<i", word))
    buf.extend(SCP_SENTINEL)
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

    n = int(SAMPLE_RATE * 0.65)
    clips["HS_WHINNY01"] = [
        env(i, n, 0.06, 0.25) * math.sin(2 * math.pi * (620 - 190 * (i / n) + 35 * math.sin(2 * math.pi * 13 * i / SAMPLE_RATE)) * i / SAMPLE_RATE)
        for i in range(n)
    ]
    n = int(SAMPLE_RATE * 0.42)
    clips["HS_NICKER01"] = [
        env(i, n, 0.05, 0.22) * (0.5 + 0.5 * math.sin(2 * math.pi * 22 * i / SAMPLE_RATE)) * math.sin(2 * math.pi * 140 * i / SAMPLE_RATE)
        for i in range(n)
    ]
    n = int(SAMPLE_RATE * 0.30)
    clips["HS_SNORT01"] = [
        env(i, n, 0.04, 0.3) * (math.sin(2 * math.pi * 85 * i / SAMPLE_RATE) + 0.6 * math.sin(2 * math.pi * 290 * (i + (i % 7) * 3) / SAMPLE_RATE))
        for i in range(n)
    ]
    n = int(SAMPLE_RATE * 0.10)
    clips["HS_HOOF01"] = [
        math.exp(-i / (SAMPLE_RATE * 0.018)) * (math.sin(2 * math.pi * 190 * i / SAMPLE_RATE) + 0.5 * math.sin(2 * math.pi * 430 * i / SAMPLE_RATE))
        for i in range(n)
    ]
    n = int(SAMPLE_RATE * 0.28)
    clips["HS_CHEW01"] = [
        env(i, n, 0.08, 0.25) * (0.5 + 0.5 * math.sin(2 * math.pi * 11 * i / SAMPLE_RATE)) * math.sin(2 * math.pi * 340 * i / SAMPLE_RATE)
        for i in range(n)
    ]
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
    scp_bin = _encode_binary_scp(CLIP_SPECS)
    (scp_dir / "HORSE.scp").write_bytes(scp_bin)

    pins = _synth_sounds()
    print(f"Generated HORSE.bhd ({len(bhd)} bytes, {len(CLIP_SPECS)} groups, {total_frames} frames)")
    print(f"Generated HORSE.scp ({len(scp_bin)} bytes)")
    print(f"Generated {len(pins)} horse sounds in {SOUNDS_DIR}")


if __name__ == "__main__":
    main()
