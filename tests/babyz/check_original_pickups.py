"""Compare generated pickup and sitting actions and landing targets with the original routines."""

import argparse
import json
import os
from pathlib import Path
import struct
import subprocess

from server.petz.assets import PeFile
from tests.babyz.test_goal_planner import house_actions


def check(game):
    from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_PROT_READ, UC_PROT_WRITE, UC_PROT_EXEC
    from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP

    # GetNearestActionForCorePose and its two jump tables read only the sprite's current state.
    exe = PeFile(game / "Babyz.exe")
    start, end = 0x5942ad, 0x59454b
    offset = exe.rva_offset(start - 0x400000, end - start)
    cpu = Uc(UC_ARCH_X86, UC_MODE_32)
    cpu.mem_map(0x594000, 4096, UC_PROT_READ | UC_PROT_EXEC)
    cpu.mem_write(start, exe.data[offset:offset + end - start])
    baby, stack, returned = 0x100000, 0x103f00, 0x594000
    cpu.mem_map(baby, 0x4000, UC_PROT_READ | UC_PROT_WRITE)
    choices = sorted(set(house_actions()))
    for state, pose, action in choices:
        cpu.mem_write(baby + 0x36c4, struct.pack("<I", state))
        cpu.mem_write(stack, struct.pack("<II", returned, pose))
        cpu.reg_write(UC_X86_REG_ECX, baby)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(start, returned, timeout=100_000, count=64)
        if cpu.reg_read(UC_X86_REG_EIP) != returned:
            raise RuntimeError("Core pose selection did not finish")
        original = cpu.reg_read(UC_X86_REG_EAX)
        if original != action:
            raise AssertionError(f"State {state}, pose {pose}: house action {action}, original action {original}")
    print(f"Matched {len(choices)} pickup and sitting choices.")


def check_landings(game):
    """Run DoWeNeedToAutoDrop from the completed obstacle list through the choice of side."""
    from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_HOOK_CODE, UC_PROT_EXEC, UC_PROT_READ, UC_PROT_WRITE
    from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EBP, UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP

    exe = PeFile(game / "Babyz.exe")
    cpu = Uc(UC_ARCH_X86, UC_MODE_32)
    for address in (0x53f000, 0x4f8000):
        offset = exe.rva_offset(address - 0x400000, 4096)
        cpu.mem_map(address, 4096, UC_PROT_READ | UC_PROT_EXEC)
        cpu.mem_write(address, exe.data[offset:offset + 4096])

    def put(address, *values):
        cpu.mem_write(address, struct.pack(f"<{len(values)}i", *values))

    def get(address):
        return struct.unpack("<i", cpu.mem_read(address, 4))[0]

    frame, table, shell, vector, baby, sprites = 0x101000, 0x102000, 0x103000, 0x104000, 0x105000, 0x106000
    cpu.mem_map(0x100000, 0x20000, UC_PROT_READ | UC_PROT_WRITE)
    cpu.mem_map(0x7c4000, 4096, UC_PROT_READ)
    cpu.mem_map(0x6c8000, 4096, UC_PROT_READ)
    put(0x7c4858, shell)
    put(table + 0x684, 0x53fd43)  # DoAutoDropCollisionTest
    put(baby, table)
    put(frame - 0x1d4, baby)
    put(frame + 8, frame + 16)
    put(frame - 0x88, vector)
    cpu.reg_write(UC_X86_REG_EBP, frame)
    # Stand in for GetDrawRect and rand at a plain return. The original calls
    # its own rectangle test and PickFrom2 with the generated rectangles and word.
    put(table + 0x38, 0x4f8f99)
    put(0x6c842c, 0x4f8f99)

    def answer(cpu, address, size, _):
        nonlocal draws
        caller = get(cpu.reg_read(UC_X86_REG_ESP))
        if caller == 0x4f8f69:
            draws += 1
            cpu.reg_write(UC_X86_REG_EAX, word)
        elif caller in (0x53f4c4, 0x53f7b6):
            cpu.reg_write(UC_X86_REG_EAX, cpu.reg_read(UC_X86_REG_ECX) + 4)

    cpu.hook_add(UC_HOOK_CODE, answer, begin=0x4f8f99, end=0x4f8f99)
    results = []
    for rect, y, items, bounds, word in releases():
        draws = 0
        put(shell + 0x5c0, *bounds)
        put(frame - 0x28, *rect)
        put(frame - 0x10, y)
        put(frame - 0x34, 0, 0)
        put(frame - 0x84, len(items))
        for i, item in enumerate(items):
            sprite = sprites + i * 0x5000
            put(vector + i * 16 + 12, sprite)
            put(sprite, table, *item["rect"])
            put(sprite + 0x43f8, -20001 if item["low"] else -20000)
        cpu.reg_write(UC_X86_REG_ESP, frame - 0x300)
        cpu.emu_start(0x53f454, 0x53f9ed, timeout=100_000, count=4000)
        if cpu.reg_read(UC_X86_REG_EIP) != 0x53f9ed:
            raise RuntimeError("Landing clearance did not finish")
        target = [get(frame - 0x30), get(frame + 16)] if get(frame - 0x34) else None
        results.append([rect, y, items, bounds, word, target, draws])

    script = """
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {obstacleDropPosition} from "./web/babyz/entry-playback.mjs";

for (const [rect, y, items, bounds, word, expected, count] of JSON.parse(readFileSync(0))) {
  let draws = 0;
  const actual = obstacleDropPosition(rect, y, items, bounds, () => { draws++; return word; });
  assert.deepEqual([actual, draws], [expected, count], JSON.stringify({rect, y, items, bounds, word, actual, expected}));
}
"""
    subprocess.run(["node", "--input-type=module", "-e", script], input=json.dumps(results), text=True,
                   cwd=Path(__file__).resolve().parents[2], timeout=15, check=True)
    print(f"Matched {len(results)} landing targets and their random draws.")


def releases():
    # Touching and crossing each edge, both orders of overlapping blockers,
    # a low object on either side, and one or both walls within a sidestep.
    for width, height in ((800, 600), (1024, 768)):
        center = width // 2
        for x in (199, 200, 201, center, width - 200):
            for h in (20, 80, 81):
                rect = [x - 50, 320 - 2 * h, x + 50, 320]
                middle = {"rect": [x - 60, 280, x + 60, 350], "low": False}
                other = {"rect": [x + 20, 310, x + 80, 390], "low": False}
                left = {"rect": [x - 150, 300, x - 120, 420], "low": True}
                right = {"rect": [x + 105, 305, x + 150, 435], "low": False}
                cases = [[], [middle], [dict(middle, low=True)], [middle, left], [middle, right],
                         [middle, left, right], [middle, other], [other, middle]]
                for edge in ([x - 90, 300, x - 50, 390], [x + 50, 300, x + 90, 390],
                             [x - 20, 280, x + 25, 320], [x - 20, 320, x + 25, 370]):
                    cases.append([{"rect": edge, "low": False}])
                for items in cases:
                    for word in (0, 4):
                        yield rect, 320 - h, items, [0, 0, width, height], word

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", default=os.environ.get("BABYZ_GAME_DIR"), type=Path)
    args = parser.parse_args()
    if not args.game_dir:
        raise SystemExit("Set BABYZ_GAME_DIR to the original Babyz installation.")
    check(args.game_dir)
    check_landings(args.game_dir)
