"""Compare generated pickup and sitting actions and landing targets with the original routines."""

import argparse
import json
import os
from pathlib import Path
import struct
import subprocess

from server.petz.assets import PeFile
from server.petz.scp import ScpFile, command_table
from tests.babyz.test_goal_planner import house_actions
from tools.babyz.animation_coverage import house_candidate
from tools.babyz.entry_animation import held_motion_prefix
from tools.babyz.pose_preview import interrupted_lift, transition_pickups
from tools.babyz.program import script_source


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

    def nearest(pose):
        cpu.mem_write(stack, struct.pack("<II", returned, pose))
        cpu.reg_write(UC_X86_REG_ECX, baby)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(start, returned, timeout=100_000, count=64)
        if cpu.reg_read(UC_X86_REG_EIP) != returned:
            raise RuntimeError("Core pose selection did not finish")
        return cpu.reg_read(UC_X86_REG_EAX)

    choices = sorted(set(house_actions()))
    for state, pose, action in choices:
        cpu.mem_write(baby + 0x36c4, struct.pack("<I", state))
        original = nearest(pose)
        if original != action:
            raise AssertionError(f"State {state}, pose {pose}: house action {action}, original action {original}")
    print(f"Matched {len(choices)} pickup and sitting choices.")

    # ResetStack(2, 5) reads the current action's endpoints and its queued frames.
    # Use a fresh frame queue ending at the next action boundary. This checks
    # state selection separately from the cue interpreter and physics.
    module = PeFile(game / "Resource/BabyzRez.dll")
    master = ScpFile(module.get("SCP", "BABY"), command_table(script_source(game)))
    reset, chosen = 0x4d4997, 0x4d5156
    offset = exe.rva_offset(reset - 0x400000, chosen - reset)
    cpu.mem_map(0x4d4000, 8192, UC_PROT_READ | UC_PROT_EXEC)
    cpu.mem_write(reset, exe.data[offset:offset + chosen - reset])
    cursor, buffer, table = 0x104000, 0x105000, 0x106000
    cpu.mem_map(cursor, 0x6000, UC_PROT_READ | UC_PROT_WRITE)
    cpu.mem_write(baby + 0x3ac0, struct.pack("<II", table, 503))
    cpu.mem_write(baby + 0x3b38, struct.pack("<I", cursor))

    def interruptions(action, states, frames, pair, label):
        cpu.mem_write(table + 32 * action + 8, struct.pack("<II", *states))
        cpu.mem_write(baby + 0x36c8, struct.pack("<I", action))
        words = [*frames, 0x40000001, 2417]
        cpu.mem_write(buffer, struct.pack(f"<{len(words)}I", *words))
        for shown in range(1, len(frames) + 1):
            cpu.mem_write(cursor + 0x90, struct.pack("<4I", len(words), 0, shown, buffer))
            cpu.mem_write(baby + 0x362c, struct.pack("<I", shown))
            cpu.mem_write(stack, struct.pack("<III", returned, 2, 5))
            cpu.reg_write(UC_X86_REG_ECX, baby)
            cpu.reg_write(UC_X86_REG_ESP, stack)
            cpu.emu_start(reset, chosen, timeout=100_000, count=5000)
            if cpu.reg_read(UC_X86_REG_EIP) != chosen:
                raise RuntimeError("Interrupted action did not reach a state")
            original = nearest(1)
            expected = interrupted_lift(*pair, shown, len(frames))
            if original != expected:
                raise AssertionError(f"{label} after {shown} frames: house {expected}, original {original}")
        return len(frames)

    count = 0
    for action in (17, 18, 54, 290, 429, 442, 502):
        record = master.actions[action]
        frames, complete = held_motion_prefix(action, [("BABY", master)])
        if not complete or not frames:
            raise AssertionError(f"Missing original lift {action}")
        count += interruptions(action, (record.start_state, record.end_state), [frame for frame, *_ in frames],
                               (action, 17), f"Lift {action}")
    print(f"Matched {count} regrabs during seven original lifts.")

    candidate = house_candidate(module, script_source(game))
    actions = {"held-reference-": 17, "crib-lift-sit-": 18, "idle-lift-2-": 54, "crib-lift-back-": 290,
               "crib-lift-tummy-": 429, "chair-lift-": 442, "stand-502-0-": 502}
    groups = {name: row for key in ("chairGroups", "cribGroups", "tableGroups", "reachGroups", "bathGroups", "idleGroups")
              for name, row in candidate[key].items()}
    changes = transition_pickups(groups, candidate["stateSixPickup"])
    strips = {}
    for name, (frame, _) in zip(candidate["heldIds"], candidate["heldFrames"], strict=True):
        strips.setdefault(name.rpartition("-")[0] + "-", []).append(frame)
    lifts = {}
    count = 0
    for name, group in groups.items():
        first, last = group["states"]
        for state in (first, last):
            if state not in lifts:
                cpu.mem_write(baby + 0x36c4, struct.pack("<I", state))
                lifts[state] = nearest(1)
        pair = changes.get(name, (group["pickup"], group["pickup"]))
        actual = tuple(actions[prefix] for prefix in pair)
        if actual != (lifts[first], lifts[last]):
            raise AssertionError(f"{name} uses {actual}, original lifts {(lifts[first], lifts[last])}")
        if lifts[first] != lifts[last]:
            # Slot one holds the endpoints of this strip, including transitions
            # whose scripts come from a different module than the master.
            count += interruptions(1, (first, last), strips[name], actual, name)
    print(f"Matched {len(groups)} house groups including {count} frames in {len(changes)} changing lifts.")


def check_grips(game):
    """Run the two hand placements with generated head and seat points and a stationary cursor."""
    from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_HOOK_CODE, UC_PROT_EXEC, UC_PROT_READ, UC_PROT_WRITE
    from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EBP, UC_X86_REG_EIP, UC_X86_REG_ESP

    exe = PeFile(game / "Babyz.exe")
    cpu = Uc(UC_ARCH_X86, UC_MODE_32)
    for address in (0x53e000, 0x58b000, 0x794000):
        offset = exe.rva_offset(address - 0x400000, 4096)
        cpu.mem_map(address, 4096, UC_PROT_READ | UC_PROT_EXEC)
        cpu.mem_write(address, exe.data[offset:offset + 4096])

    def put(address, *values):
        cpu.mem_write(address, struct.pack(f"<{len(values)}i", *values))

    frame, baby, table = 0x101000, 0x102000, 0x10a000
    cpu.mem_map(0x100000, 0xb000, UC_PROT_READ | UC_PROT_WRITE)
    cpu.mem_map(0x7c8000, 4096, UC_PROT_READ)
    put(frame - 0xb0, baby)
    put(frame - 0x38, 0)
    put(frame - 0x14, 0)
    put(baby, table)
    put(table + 0x154, 0x58b9c8)  # MapFromUBall
    put(0x7c89e8, baby, baby)

    # Let the original select the balls and offsets. Supply only the projected
    # points for GetBallPoint and capture each hand's SetDrawPoint arguments.
    def drawing(cpu, address, size, _):
        stack = cpu.reg_read(UC_X86_REG_ESP)
        if address in (0x53e169, 0x53e29f):
            result, ball = struct.unpack("<ii", cpu.mem_read(stack, 8))
            put(result, *points[ball])
            cpu.reg_write(UC_X86_REG_EAX, result)
            cpu.reg_write(UC_X86_REG_ESP, stack + 8)
        else:
            placed.append(struct.unpack("<ii", cpu.mem_read(stack + 4, 8)))
            cpu.reg_write(UC_X86_REG_ESP, stack + 12)
        cpu.reg_write(UC_X86_REG_EIP, address + size)

    for address in (0x53e169, 0x53e29f, 0x53e25a, 0x53e351):
        cpu.hook_add(UC_HOOK_CODE, drawing, begin=address, end=address)

    results = []
    for state in (6, 7, 21, 22):
        for turn in (-64, 0, 64):
            put(baby + 0x45b4, state)
            put(frame + 8, int(state == 7))
            for tick in range(15 if state == 7 else 1):
                points = {63: [101 + tick, 90], 70: [95, 132 + tick]}
                placed = []
                put(baby + 0x7564, tick)
                cpu.reg_write(UC_X86_REG_EBP, frame)
                cpu.reg_write(UC_X86_REG_ESP, frame - 0xc0)
                cpu.reg_write(UC_X86_REG_EAX, turn)
                cpu.emu_start(0x53e0ef, 0x53e354, timeout=100_000, count=300)
                if cpu.reg_read(UC_X86_REG_EIP) != 0x53e354 or len(placed) != 2:
                    raise RuntimeError("Original hand placement did not finish")
                results.append([state, turn, tick, points[63], points[70], placed])

    script = """
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {pickupHands} from "./web/babyz/entry-playback.mjs";

const frames = Object.fromEntries(["RBRH", "RBLH", "RBRHBwd", "RBLHBwd"].map(name =>
  [name, Array(14).fill({src: name, width: 27, height: 28})]));
const doc = {getElementById: () => ({textContent: JSON.stringify(frames)}), createElementNS: () => ({
  getAttribute(name) { return this[name]; }, setAttribute(name, value) { this[name] = value; }
})};
for (const [state, turn, tick, head, seat, expected] of JSON.parse(readFileSync(0))) {
  let advance, images;
  const clock = {setTimeout(fn) { advance = fn; return fn; }, clearTimeout() {}};
  const pose = {after(...pair) { images = pair; }, before() {}};
  const hands = pickupHands(doc, pose, clock, () => ({head, seat, turned: turn > 0}));
  hands.start({turned: state === 21 ? true : state === 22 ? false : undefined});
  if (state === 7) hands.release(true);
  for (let i = 0; i < tick; i++) advance();
  assert.deepEqual(images.map(({x, y}) => [x + 13, y + 14]), expected, JSON.stringify({state, turn, tick}));
}
"""
    subprocess.run(["node", "--input-type=module", "-e", script], input=json.dumps(results), text=True,
                   cwd=Path(__file__).resolve().parents[2], timeout=15, check=True)
    print(f"Matched {len(results)} pairs of pickup, landing and travel hand positions.")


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
    check_grips(args.game_dir)
    check_landings(args.game_dir)
