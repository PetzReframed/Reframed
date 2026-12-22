"""Compare the house's saved face positions with the original MoveBallz and ProjectBallz."""

import argparse
import json
import math
import os
from pathlib import Path
import struct
import subprocess

from server.petz.assets import PeFile
from server.petz.textures import indexed_bitmap
from tools.babyz.baby_model import house_appearances, live_frames, packed_form
from tools.babyz.entry_animation import frame_poses
from tools.babyz.milk_materials import frame_angles
from tools.babyz.nursery_inventory import NURSERY_MODULE


def compare(game):
    from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_PROT_READ, UC_PROT_EXEC, UC_PROT_WRITE
    from unicorn.x86_const import UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP

    # Include both endpoints of two expressions as well as ordinary pose frames.
    numbers = [0, 1, 37, 626, 629, 1123, 4664, 4906]
    module = PeFile(game / "Resource/BabyzRez.dll")
    poses = frame_poses(module, numbers)
    colors = indexed_bitmap(PeFile(game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
    stock = live_frames(module, colors, dict(zip(numbers, poses, strict=True)))
    house = house_appearances(module, colors, {"frames": numbers, "poses": poses}, stock)
    geometry = house["projection"]["geometry"]
    count = stock["baseBallCount"]

    exe = PeFile(game / "Babyz.exe")
    cpu = Uc(UC_ARCH_X86, UC_MODE_32)
    for page in (0x47e000, 0x480000, 0x486000):
        offset = exe.rva_offset(page - 0x400000, 4096)
        cpu.mem_map(page, 4096, UC_PROT_READ | UC_PROT_EXEC)
        cpu.mem_write(page, exe.data[offset:offset + 4096])

    def put(address, *words):
        cpu.mem_write(address, struct.pack(f"<{len(words)}i", *words))

    # Provide the two tables as in InitMath (0x4f89d8). Run the original sRotatePoint.
    cpu.mem_map(0x7c4000, 8192, UC_PROT_READ)
    for address, fn in ((0x7c4c90, math.sin), (0x7c5094, math.cos)):
        put(address, *(round(256 * fn(math.pi * a / 128)) for a in range(-128, 129)))

    # One animation group held in an already locked XMemory. Nothing here
    # needs the loader, Windows memory services or a baby from disk.
    model, sprite, source, group, memory = (0x1000000 + i * 0x1000 for i in range(5))
    frames, appearance, stack = 0x1010000, 0x1020000, 0x105f000
    cpu.mem_map(model, 0x60000, UC_PROT_READ | UC_PROT_WRITE)
    put(model + 0xc, sprite)
    put(sprite + 0x184, appearance)
    put(model + 0x150, count)
    put(model + 0x164, source)
    put(source + 4, group)
    put(group + 0x1b8, len(numbers))
    put(group + 0x5a0, memory)
    put(memory + 4, frames)
    put(memory + 0xc, 1)
    put(memory + 0x18, 1)
    size = 14 + count * 10
    put(group + 0xd70, *(i * size for i in range(len(numbers))))
    original = b"".join(bytes(14) + b"".join(
        struct.pack("<3h3bx", *ball["position"], *frame_angles(ball["words"])) for ball in pose["balls"]
    ) for pose in poses)

    rows = []
    for moves in (geometry["moves"], [[63, -7, 1, 0]],
                  [[35, 0, -3, 5], [36, 0, -3, 5], [68, 0, -3, 5], [69, 0, -3, 5], [63, -12, 1, 2]],
                  [[63, 96, -96, 0], [68, -96, 1, 96]]):
        put(appearance + 0x24404, len(moves))
        for i, row in enumerate(moves):
            put(appearance + 0x24408 + 20 * i, *row, row[0])
        for percent in sorted({50, 94, 100, 109, 150, *geometry["percentages"]}):
            project = [[93, 121, 250], [4, 63, percent]]
            put(appearance + 0x2d7d0, 2, *project[0], *project[1])
            cpu.mem_write(frames, original)
            for address in (0x48033d, 0x480107):
                put(stack, 0, 0)
                cpu.reg_write(UC_X86_REG_ESP, stack)
                cpu.reg_write(UC_X86_REG_ECX, model)
                cpu.emu_start(address, 0, count=50000)
                if cpu.reg_read(UC_X86_REG_EIP) or cpu.reg_read(UC_X86_REG_ESP) != stack + 8:
                    raise ValueError(f"Original routine {address:x} did not return")
            positions = {}
            for i, frame in enumerate(numbers):
                base = frames + i * size + 14
                positions[frame] = [struct.unpack("<3h", cpu.mem_read(base + ball * 10, 6))
                                    for ball in geometry["indices"]]
            rows.append([{"moves": moves, "project": project}, positions])
    script = """
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {drawBabyFrame, houseAppearance} from "./web/babyz/live-models.mjs";
const [stock, rows] = JSON.parse(readFileSync(0));
for (const [saved, positions] of rows) {
  const form = houseAppearance(stock, "BRB", saved, 1);
  for (const [frame, expected] of Object.entries(positions)) {
    drawBabyFrame(form, Number(frame));
    const actual = stock.appearances.projection.geometry.indices.map(i => form.frames[frame].frame[i].slice(0, 3));
    assert.deepEqual(actual, expected, JSON.stringify({frame, saved, actual, expected}));
  }
}
"""
    data = [{**packed_form(stock), "appearances": house}, rows]
    subprocess.run(["node", "--input-type=module", "-e", script], input=json.dumps(data), text=True, check=True,
                   cwd=Path(__file__).resolve().parents[2], timeout=15)
    print(f"Matched {len(numbers) * len(rows)} faces against the original movement and projection routines.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", default=os.environ.get("BABYZ_GAME_DIR"), type=Path)
    args = parser.parse_args()
    if not args.game_dir:
        raise SystemExit("Set BABYZ_GAME_DIR to the original Babyz installation.")
    compare(args.game_dir)
