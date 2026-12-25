"""Compare the angle changes of crawling babies and the Back Yard bunny with Babyz.exe."""

import argparse
import json
import os
from pathlib import Path
import struct
import subprocess

from server.petz.assets import PeFile


def turns():
    # Face either side, turn past the back, head for a fixed point, then change
    # course. InternalUpdate also runs when a target appears just one step away.
    for start in (-128, -125, -64, -10, 0, 10, 64, 125, 128):
        for target in (-128, -120, -50, 0, 50, 120, 128):
            yield start, [target] * 16 + [-target] * 6 + [0] * 8


def compare(game):
    from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_PROT_READ, UC_PROT_EXEC, UC_PROT_WRITE
    from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_ECX, UC_X86_REG_ESP

    exe = PeFile(game / "Babyz.exe")
    cpu = Uc(UC_ARCH_X86, UC_MODE_32)
    for page in (0x4ae000, 0x4af000, 0x4f8000, 0x6b4000, 0x6c8000, 0x6c9000, 0x6ca000):
        offset = exe.rva_offset(page - 0x400000, 4096)
        cpu.mem_map(page, 4096, UC_PROT_READ | (UC_PROT_EXEC if page < 0x6c8000 else 0))
        cpu.mem_write(page, exe.data[offset:offset + 4096])
    # The original imports _ftol to truncate the x87 sum before checking its remainder.
    cpu.mem_map(0x900000, 4096, UC_PROT_READ | UC_PROT_EXEC)
    cpu.mem_write(0x6c8424, struct.pack("<I", 0x900000))
    cpu.mem_write(0x900000, bytes.fromhex("50 db0c24 58 c3"))
    rotation, stack = 0x1000000, 0x1001f00
    cpu.mem_map(rotation, 8192, UC_PROT_READ | UC_PROT_WRITE)

    def put(address, *values):
        cpu.mem_write(address, struct.pack(f"<{len(values)}i", *values))

    def call(address, *args):
        put(stack, 0, *args)
        cpu.reg_write(UC_X86_REG_ECX, rotation)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(address, 0, count=3000)
        if cpu.reg_read(UC_X86_REG_EIP) or cpu.reg_read(UC_X86_REG_ESP) != stack + 4 * (len(args) + 1):
            raise ValueError(f"The angle routine at {address:#x} did not return")

    cases = []
    for rate, limit in [(100, 0x7ffffffe), (1000, 128)]:
        for start, targets in turns():
            cpu.mem_write(rotation, bytes(0xb8))
            put(rotation, 1)
            put(rotation + 0x14, -limit, limit)
            call(0x4ae569, rate, 3, 90, 0)  # SetDefaultAimRate
            value, steps = start, []
            for target in targets:
                call(0x4ae505, target)  # SetAimTarget
                call(0x4af28d, value)  # InternalUpdate
                value, = struct.unpack("<i", cpu.mem_read(rotation + 0x20, 4))
                speed, = struct.unpack("<d", cpu.mem_read(rotation + 0x28, 8))
                steps.append((target, value, speed))
            cases.append((rate, start, steps))

    script = """
import {readFileSync} from "node:fs";
import {bunnyTurn} from "./web/babyz/bunny.mjs";
import {aimFudger} from "./web/babyz/entry-playback.mjs";
for (const [rate, start, steps] of JSON.parse(readFileSync(0))) {
  let angle = start;
  const top = rate / 100, turn = {top, step: Math.max(1, top / 3), velocity: 0};
  for (const [target, expected, speed] of steps) {
    turn.target = target;
    const next = rate === 1000 ? bunnyTurn(aimFudger, turn, angle) : aimFudger(turn, angle);
    if (next !== expected || Math.abs(turn.velocity - speed) > 1e-10) {
      console.log({rate, start, angle, target, next, expected, speed, velocity: turn.velocity});
      process.exit(1);
    }
    angle = next;
  }
}
"""
    subprocess.run(["node", "--input-type=module", "-e", script], input=json.dumps(cases), text=True, check=True,
                   cwd=Path(__file__).resolve().parents[2], timeout=15)
    print(f"Matched {sum(len(steps) for _, _, steps in cases)} original changes of heading and speed.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", default=os.environ.get("BABYZ_GAME_DIR"), type=Path)
    args = parser.parse_args()
    if not args.game_dir:
        raise SystemExit("Set BABYZ_GAME_DIR to the original Babyz installation.")
    compare(args.game_dir)
