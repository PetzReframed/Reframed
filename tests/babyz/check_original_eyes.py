"""Check eyelid colors, angles, closures and iris placement against Babyz.exe without opening a save."""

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


def compare(game):
    from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_PROT_READ, UC_PROT_EXEC, UC_PROT_WRITE, UC_HOOK_CODE
    from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ECX, UC_X86_REG_ESP

    exe = PeFile(game / "Babyz.exe")
    cpu = Uc(UC_ARCH_X86, UC_MODE_32)
    for page in (0x414000, 0x47f000, 0x48e000, 0x48f000, 0x492000, 0x4f8000, 0x6b4000, 0x6b5000, 0x6c8000, 0x6ca000):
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
  return [Math.cos(a), Math.sin(a)];
})));
"""], text=True, timeout=5))

    def angle(uc, address, size, component):
        argument = uc.reg_read(UC_X86_REG_ESP) + 4
        radians, = struct.unpack("<d", uc.mem_read(argument, 8))
        index = round(radians * 128 / math.pi)
        if abs(index) > 128 or radians != index * math.pi / 128:
            raise ValueError("Expected an integral game angle")
        uc.mem_write(argument, struct.pack("<d", trig[index + 128][component]))

    # Six C library imports. Return the supplied doubles through ST(0).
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
    cpu.mem_map(0x4a5000, 4096, UC_PROT_READ | UC_PROT_EXEC)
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
        rows.append((eye, [x + 4, y + 4], [layer[5:] for layer in layers[1:]], head, colors[1:]))

    script = """
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {drawnEyes, upperLid} from "./web/babyz/eyes.mjs";
import {houseAppearance} from "./web/babyz/live-models.mjs";
import {savedBabyLayout} from "./web/babyz/save-layout.mjs";
import {fullBaby, portraitHouse} from "./tests/babyz/kept-baby-fixture.mjs";
import {eyelidHeightRows} from "./web/shared/eyelids.js";
const model = portraitHouse();
for (const [eye, shown, [lower, upper, side], head, colors] of JSON.parse(readFileSync(0))) {
  const [half, left, up, across, turn, iris, closure, slant] = eye;
  const cacheText = ["[Key Balls]", head, "[Head Shot]", 1123, turn, 0, 0, 0, 0, 0, [closure, 100 - closure],
                     [slant, -slant], iris, ""].join("\\n");
  const {materials} = savedBabyLayout(fullBaby({cacheText}));
  const {lids} = materials.headShot;
  const {lidColors} = houseAppearance(model, "AB", materials);
  const skin = model.palette.indexOf(lidColors.skin), top = model.palette.indexOf(lidColors.upper);
  assert.deepEqual(colors, side ? [skin, top, skin] : [skin, top], JSON.stringify(eye));
  const input = {half, left, up, across, turn, iris};
  const runs = ([edge, height]) => eyelidHeightRows(2 * half, height, edge).flatMap(
    ({start, end}, row) => end > start ? [[start - half, row - half, end - start]] : []);
  assert.deepEqual(upperLid(input, lids), {edge: upper[0], height: upper[1]}, JSON.stringify(eye));
  assert.deepEqual(drawnEyes(input, lids), {iris: shown, lids: {lower: runs(lower), upper: runs(upper),
    side: side ? runs(side) : []}}, JSON.stringify(eye));
}
"""
    subprocess.run(["node", "--input-type=module", "-e", script], input=json.dumps(rows), text=True, check=True,
                   cwd=Path(__file__).resolve().parents[2], timeout=15)
    print(f"Matched {len(rows)} placements in DrawEyeball using the same eye bases, sines and cosines.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", default=os.environ.get("BABYZ_GAME_DIR"), type=Path)
    args = parser.parse_args()
    if not args.game_dir:
        raise SystemExit("Set BABYZ_GAME_DIR to the original Babyz installation.")
    compare(args.game_dir)
