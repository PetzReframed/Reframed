"""Compare iris placement, lid fills and eyelashes with Babyz.exe without opening a save."""

import argparse
import json
import math
import os
from pathlib import Path
import random
import struct
import subprocess

from server.petz.assets import PeFile


def eyes():
    rng = random.Random(35)
    for left in (False, True):
        direction = 1 if left else -1
        for turn in (0, 40, 41, 50, 51, 72, 119, 120, 127, -55):
            for closure in (0, 20, 30, 44, 60, 99, 100):
                for slant in (-40, 0, 15, 26, 46):
                    half = rng.randint(6, 13)
                    limit = half // 3
                    yield (half, left, *[[rng.randint(-256, 256) for _ in range(3)] for _ in range(2)],
                           turn * direction, [rng.randint(-limit, limit) for _ in range(2)], closure, slant)


def lashes():
    # Both stock colors, asymmetric lengths in either direction, and the two
    # closure steps straddling the reversal at 64 percent of the diameter.
    for lengths, spread, spacing, color in (([4, 5, 6, 5, 4], 15, 50, 18), ([4, 5, 6, 5, 4], 15, 50, 244),
                                            ([4, 6, 5], 16, 50, 74), ([2, 4, 3, 5], 17, 41, 74)):
        for left in (False, True):
            for turn in (-61, -60, -46, -45, 0, 45, 46, 60, 61):
                for center, half in (((20, 30), 8), ((-25, 4), 13)):
                    for edge in (-30, 0, 74):
                        for height in (0, half, half * 32 // 25, half * 32 // 25 + 1, 2 * half):
                            yield left, lengths, spread, spacing, color, turn, center, half, edge, height


def compare(game):
    from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_PROT_READ, UC_PROT_EXEC, UC_PROT_WRITE, UC_HOOK_CODE, UC_HOOK_MEM_WRITE
    from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ECX, UC_X86_REG_ESP, UC_X86_REG_EBP

    exe = PeFile(game / "Babyz.exe")
    cpu = Uc(UC_ARCH_X86, UC_MODE_32)
    for page in (0x414000, 0x47f000, 0x48e000, 0x48f000, 0x490000, 0x492000, 0x4a1000, 0x4a2000,
                 0x4a5000, 0x4a6000, 0x4f8000, 0x6b4000, 0x6b5000, 0x6c8000, 0x6c9000, 0x6ca000):
        offset = exe.rva_offset(page - 0x400000, 4096)
        cpu.mem_map(page, 4096, UC_PROT_READ | (UC_PROT_EXEC if page < 0x6c8000 else 0))
        cpu.mem_write(page, exe.data[offset:offset + 4096])

    def put(address, *words):
        cpu.mem_write(address, struct.pack(f"<{len(words)}i", *words))

    def get(address, count=1):
        return struct.unpack(f"<{count}i", cpu.mem_read(address, count * 4))

    # Same constants as the two static initializers at 0x48409e and 0x4842ba.
    cpu.mem_map(0x7be000, 4096, UC_PROT_READ)
    cpu.mem_write(0x7bee60, struct.pack("<dd", 2 * math.pi, math.pi / 128))
    # The imported C library and JavaScript can disagree in the last bit of
    # sin(pi/4), enough to change a pixel when an iris lands at exactly half.
    # Isolate the game instructions by giving both sides the same trig inputs.
    trig = json.loads(subprocess.check_output(["node", "-e", """
console.log(JSON.stringify(Array.from({length: 257}, (_, i) => {
  const a = (i - 128) * Math.PI / 128;
  return [Math.cos(a), Math.sin(a), Math.tan(a)];
})));
"""], text=True, timeout=5))

    def angle(uc, address, size, component):
        argument = uc.reg_read(UC_X86_REG_ESP) + 4
        radians, = struct.unpack("<d", uc.mem_read(argument, 8))
        index = round(radians * 128 / math.pi)
        if abs(index) > 128 or radians != index * math.pi / 128:
            raise ValueError("Expected an integral game angle")
        uc.mem_write(argument, struct.pack("<d", trig[index + 128][component]))

    # DrawEyeball's C library imports. Return supplied doubles through ST(0).
    cpu.mem_map(0x900000, 4096, UC_PROT_READ | UC_PROT_EXEC)
    for index, (address, code) in enumerate([
        (0x6c83b4, "dd442404 c3"),  # cos
        (0x6c83b8, "dd442404 d9fa c3"),  # sqrt
        (0x6c83bc, "dd442404 c3"),  # sin
        (0x6c83c0, "dd442404 dd44240c d9f3 c3"),  # atan2
        (0x6c8424, "50 db0c24 58 c3"),  # _ftol
        (0x6c8444, "8b442404 99 31d0 29d0 c3"),  # abs
    ]):
        entry = 0x900000 + index * 16
        put(address, entry)
        cpu.mem_write(entry, bytes.fromhex(code))
        if index in (0, 2):
            cpu.hook_add(UC_HOOK_CODE, angle, index // 2, begin=entry, end=entry)

    model, state, frame, balls, block, center, appearance, stack = (
        0x1000000 + i * 4096 for i in (0, 1, 2, 3, 4, 5, 6, 65))
    cpu.mem_map(model, 66 * 4096, UC_PROT_READ | UC_PROT_WRITE)
    put(model + 0x184, appearance)
    put(appearance + 0xac0, 36, 35, 69, 68)
    # Match the generated portrait's two possible skin sources and separate upper lid.
    put(appearance + 0x1d860, 40)
    put(appearance + 0x1d860 + 4 * 4, 30)
    put(appearance + 0x42a0, 75)
    put(frame + 0x67c, balls)
    cpu.mem_write(frame + 0x170 + 68 * 2, struct.pack("<hh", 4, 4))

    # Supply CalcEyeDir's two basis rows and observe the render blocks
    # at XFillCircleEx. Drawing is separate from this placement check.
    def direction(uc, address, size, data):
        output = get(uc.reg_read(UC_X86_REG_ESP) + 4)[0]
        put(output, *(up if get(output)[0] == 0 else across))

    def capture(uc, address, size, data):
        layer = get(uc.reg_read(UC_X86_REG_ESP) + 4)[0]
        layers.append(get(layer + 0x20, 7))
        colors.append(get(layer + 4)[0])

    cpu.mem_write(0x48e2a7, bytes.fromhex("c20c00"))
    cpu.mem_write(0x4a5b8b, bytes.fromhex("c20400"))
    cpu.hook_add(UC_HOOK_CODE, direction, begin=0x48e2a7, end=0x48e2a7)
    cpu.hook_add(UC_HOOK_CODE, capture, begin=0x4a5b8b, end=0x4a5b8b)

    rows = []
    for eye in eyes():
        half, left, up, across, turn, iris, closure, slant = eye
        layers, colors = [], []
        head = 4 if len(rows) % 2 else 0
        put(appearance + 0xa88, head)
        put(block + 0x20, -half, -half, half, half)
        put(state + 0x40, turn)
        # [Head Shot] stores right then left for both pairs. The slant
        # offsets run in reverse order (ReallyLoadLinezFile, 0x4bc7ec).
        put(state + 0x84, -slant, slant)
        put(state + 0x94, closure, 100 - closure)
        cpu.mem_write(balls + (68 if left else 69) * 10, struct.pack("<hh", *iris))
        put(stack, 0, 0, frame, state, 35 if left else 36, block, half, center)
        cpu.reg_write(UC_X86_REG_ECX, model)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(0x48e3ba, 0, count=6000)
        if cpu.reg_read(UC_X86_REG_EIP) or cpu.reg_read(UC_X86_REG_ESP) != stack + 32:
            raise ValueError("DrawEyeball did not return")
        x, y = layers[0][:2]
        rows.append((eye, [x + 4, y + 4], [layer[5:] for layer in layers[1:]], head, colors[1:], []))

    # Run the line and circle routines on a 128-square bottom-up surface centered at (64, 64).
    # Only the port's lock, unlock and row stride come from the fixture.
    surface, port = 0x1030000, 0x1034000
    put(port, port + 256)
    put(port + 12, 64, 64, 128, 128)
    put(port + 260, 0x900100, 0x900105, 0, 0x900110)
    cpu.mem_write(0x900100, b"\xb8" + struct.pack("<I", surface) + b"\xc3")
    cpu.mem_write(0x900110, bytes.fromhex("b880000000c3"))

    def floating(uc, address, size, fn):
        arg = uc.reg_read(UC_X86_REG_ESP) + 4
        number, = struct.unpack("<d", uc.mem_read(arg, 8))
        uc.mem_write(arg, struct.pack("<d", fn(number)))

    for i, (at, fn) in enumerate(((0x6c83a0, math.floor), (0x6c83b0, math.asin))):
        fn_address = 0x900200 + 16 * i
        put(at, fn_address)
        cpu.mem_write(fn_address, bytes.fromhex("dd442404 c3"))
        cpu.hook_add(UC_HOOK_CODE, floating, fn, begin=fn_address, end=fn_address)

    cpu.mem_map(0x7bf000, 0x3000, UC_PROT_READ | UC_PROT_WRITE)
    cpu.mem_write(0x7c1300, struct.pack("<d", 2 * math.pi))
    cpu.mem_write(0x7bf090, bytes(range(256)))
    cpu.mem_map(0x1100000, 0x40000, UC_PROT_READ | UC_PROT_WRITE)
    for i in range(8):
        put(0x7bf030 + 12 * i, 0x1100000 + 0x3000 * i)
        put(port + 0x2c + 12 * i, 0x1118000 + 0x5000 * i)
    # Only unfuzzed rows are used. The other seven levels may use a constant random input.
    put(0x6c842c, 0x900220)
    cpu.mem_write(0x900220, bytes.fromhex("31c0c3"))

    # Begin after the table allocations and skip the logging calls.
    for start, end in ((0x4a1b19, 0x4a1e2c), (0x4a1a09, 0x4a1afc)):
        put(stack - 0x18, port)
        cpu.reg_write(UC_X86_REG_EBP, stack)
        cpu.reg_write(UC_X86_REG_ESP, stack - 0x100)
        cpu.emu_start(start, end, count=6000000)
        if cpu.reg_read(UC_X86_REG_EIP) != end:
            raise ValueError("The original circle tables did not finish")

    # Run the fill code, collecting the horizontal runs passed to memset.
    def span(uc, address, size, user):
        dest, color, count = get(uc.reg_read(UC_X86_REG_ESP) + 4, 3)
        if count:
            if color != expected_color:
                raise ValueError("Unexpected lid color")
            row, x = divmod(dest - surface, 128)
            spans.append([x - 64, 63 - row, count])

    put(0x6c839c, 0x900230)
    put(0x6c8398, 0x900240)
    cpu.mem_write(0x900230, bytes.fromhex("8b442404c3"))
    cpu.mem_write(0x900240, bytes.fromhex("dd442404c3"))
    cpu.hook_add(UC_HOOK_CODE, span, begin=0x900230, end=0x900230)
    cpu.hook_add(UC_HOOK_CODE, angle, 2, begin=0x900240, end=0x900240)
    put(block + 0xc, 0)  # No fuzz on the lid.
    for eye, _, lids, _, colors, runs in rows:
        half = eye[0]
        put(block + 0x20, -half, -half, half, half)
        for (edge, height), expected_color in zip(lids, colors, strict=True):
            spans = []
            put(block + 4, expected_color)
            put(block + 0x34, (256 - edge) % 256 - 128, height)
            put(stack, 0, block)
            cpu.reg_write(UC_X86_REG_ECX, port)
            cpu.reg_write(UC_X86_REG_ESP, stack)
            cpu.emu_start(0x4a288d, 0, count=18000)
            if cpu.reg_read(UC_X86_REG_EIP) or cpu.reg_read(UC_X86_REG_ESP) != stack + 8:
                raise ValueError("XFillRotatedCircle did not return")
            runs.append(spans[::-1])

    script = """
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {drawnEyes, upperLid} from "./web/babyz/eyes.mjs";
import {houseAppearance} from "./web/babyz/live-models.mjs";
import {savedBabyLayout} from "./web/babyz/save-layout.mjs";
import {fullBaby, portraitHouse} from "./tests/babyz/kept-baby-fixture.mjs";
const model = portraitHouse();
for (const [eye, shown, [, upper, side], head, colors, [bottom, topRuns, sideRuns]] of JSON.parse(readFileSync(0))) {
  const [half, left, up, across, turn, iris, closure, slant] = eye;
  const cacheText = ["[Key Balls]", head, "[Head Shot]", 1123, turn, 0, 0, 0, 0, 0, [closure, 100 - closure],
                     [slant, -slant], iris, ""].join("\\n");
  const {materials} = savedBabyLayout(fullBaby({cacheText}));
  const {lids} = materials.headShot;
  const {lidColors} = houseAppearance(model, "AB", materials);
  const skin = model.palette.indexOf(lidColors.skin), top = model.palette.indexOf(lidColors.upper);
  assert.deepEqual(colors, side ? [skin, top, skin] : [skin, top], JSON.stringify(eye));
  const input = {half, left, up, across, turn, iris};
  assert.deepEqual(upperLid(input, lids), {edge: upper[0], height: upper[1]}, JSON.stringify(eye));
  assert.deepEqual(drawnEyes(input, lids), {iris: shown, lids: {lower: bottom, upper: topRuns,
    side: sideRuns ?? []}}, JSON.stringify(eye));
}
"""
    subprocess.run(["node", "--input-type=module", "-e", script], input=json.dumps(rows), text=True, check=True,
                   cwd=Path(__file__).resolve().parents[2], timeout=15)
    print(f"Matched {len(rows)} eyes and {sum(len(row[-1]) for row in rows)} native lid fills.")

    # The two angle tables initialized by InitMath (0x4f89d8).
    cpu.mem_map(0x7c4000, 8192, UC_PROT_READ)
    for address, fn in ((0x7c4c90, math.sin), (0x7c5094, math.cos)):
        put(address, *(round(256 * fn(math.pi * a / 128)) for a in range(-128, 129)))

    def line(uc, address, size, data):
        start, end, color = get(uc.reg_read(UC_X86_REG_ESP) + 4, 3)
        if color != expected_color:
            raise ValueError("Unexpected lash color")
        lines.append([get(start, 2), get(end, 2)])

    def pixel(uc, access, address, size, value, data):
        row, column = divmod(address - surface, 128)
        if size != 1 or value != expected_color:
            raise ValueError("Unexpected lash pixel")
        pixels.append([column - 64, 63 - row])

    cpu.hook_add(UC_HOOK_MEM_WRITE, pixel, begin=surface, end=surface + 128 * 128 - 1)
    cpu.hook_add(UC_HOOK_CODE, line, begin=0x4a5f7e, end=0x4a5f7e)
    samples = []
    for case in lashes():
        left, lengths, spread, spacing, expected_color, turn, (x, y), half, edge, height = case
        put(appearance + 0x22a04, len(lengths), *lengths)
        put(appearance + 0x22a80, spread, spacing, expected_color)
        put(state + 0x40, turn - 10)
        put(state + 0x54, 10)
        put(block + 0x20, x - half, y - half, x + half, y + half)
        # DrawEyeball keeps the angle reflected in XFillCircleEx (0x4a5ef4).
        put(block + 0x34, 128 - edge if edge >= 0 else -128 - edge, height)
        lines, pixels = [], []
        put(stack, 0, left, block, port, state)
        cpu.reg_write(UC_X86_REG_ECX, model)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(0x48fa56, 0, count=10000)
        if cpu.reg_read(UC_X86_REG_EIP) or cpu.reg_read(UC_X86_REG_ESP) != stack + 20:
            raise ValueError("DrawEyelashes did not return")
        samples.append((case, lines, pixels))

    script = """
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {eyelashLines, eyelashPixels} from "./web/babyz/ball-model-drawing.mjs";
for (const [input, expected, covered] of JSON.parse(readFileSync(0))) {
  const [left, lengths, angle, spacing, , turn, center, half, edge, height] = input;
  const actual = eyelashLines({lengths, angle, spacing}, left, center, half, {edge, height}, turn);
  assert.deepEqual(actual, expected, JSON.stringify(input));
  assert.deepEqual(actual.flatMap(line => eyelashPixels(...line)), covered, JSON.stringify(input));
}
"""
    subprocess.run(["node", "--input-type=module", "-e", script], input=json.dumps(samples), text=True, check=True,
                   cwd=Path(__file__).resolve().parents[2], timeout=15)
    print(f"Matched {len(samples)} lash requests and {sum(len(p) for _, _, p in samples)} pixels in XDrawLine.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", default=os.environ.get("BABYZ_GAME_DIR"), type=Path)
    args = parser.parse_args()
    if not args.game_dir:
        raise SystemExit("Set BABYZ_GAME_DIR to the original Babyz installation.")
    compare(args.game_dir)
