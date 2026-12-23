"""Compare saved face positions, eye directions and attachment turns with the original routines."""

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
    from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EBP, UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP

    # Include both endpoints of two expressions as well as ordinary pose frames.
    numbers = [0, 1, 37, 626, 629, 1123, 4625, 4664, 4906]
    module = PeFile(game / "Resource/BabyzRez.dll")
    poses = frame_poses(module, numbers)
    colors = indexed_bitmap(PeFile(game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
    stock = live_frames(module, colors, dict(zip(numbers, poses, strict=True)))
    house = house_appearances(module, colors, {"frames": numbers, "poses": poses}, stock)
    geometry = house["projection"]["geometry"]
    count = stock["baseBallCount"]

    exe = PeFile(game / "Babyz.exe")
    cpu = Uc(UC_ARCH_X86, UC_MODE_32)
    for page in (0x47e000, 0x47f000, 0x480000, 0x486000, 0x487000, 0x488000, 0x48e000, 0x4f0000,
                 0x4b8000, 0x6cc000, 0x4c1000, 0x427000):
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
                  [[35, 0, -3, 5, 63], [35, 4, -1, 0], [63, 2, 3, -6, 4], [63, -3, 1, 0, 68]],
                  [[63, 96, -96, 0], [68, -96, 1, 96]]):
        put(appearance + 0x24404, len(moves))
        for i, row in enumerate(moves):
            put(appearance + 0x24408 + 20 * i, *row[:4], row[4] if len(row) == 5 else row[0])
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
    # Reuse the appearance storage after the pose comparisons. Stop when
    # FixupBodyAreas has assigned the final areas and starts counting them.
    def call(address, *args, stop=0, this=appearance):
        put(stack, 0, *args)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.reg_write(UC_X86_REG_ECX, this)
        cpu.emu_start(address, stop, count=50000)
        if cpu.reg_read(UC_X86_REG_EIP) != stop:
            raise ValueError(f"Original body area routine {address:x} did not finish")
        return bool(cpu.reg_read(UC_X86_REG_EAX) & 0xff)

    # Let SetBodyAreaDefaults supply the baby skeleton independently of the
    # port's labels. FirstTimeBallMods scales the 120 header sizes only.
    put(appearance + 8, count, 0, 0, 2, 3)
    call(0x4b89b2, stop=0x4f0d64)
    put(model + 0x184, appearance)
    sizes = struct.unpack_from(f"<{count}h", module.get("BHD", "BABY"), 0x26)
    enlarged = []
    for head in (50, 99, 100, 115, 150):
        for feet in (50, 80, 100, 121, 150):
            put(appearance + 0x22fc4, 100, head - 100, 100, feet - 100)
            put(model + 0x188, *sizes)
            call(0x47ff3c, this=model)
            scaled = struct.unpack(f"<{count}i", cpu.mem_read(model + 0x188, count * 4))
            enlarged.append([{"head": head, "feet": feet}, [new - old for new, old in zip(scaled, sizes, strict=True)]])

    # CalcEyeDir averages both eyes after rotating the animation records, head,
    # torso and actor in sequence. Use the installed poses before any face edits.
    state, vector, result = 0x1006000, 0x1007000, 0x1008000
    put(appearance + 0xac0, 36, 35)
    cpu.mem_write(frames, original)
    bases = []
    for index, number in enumerate(numbers):
        put(vector, frames + size * index + 14)
        for yaw in (-128, -64, -43, -1, 0, 43, 64, 127):
            for roll, tilt in ((0, 0), (-1, 5), (17, -8)):
                put(state + 0x40, yaw, 0, roll, tilt)
                for head, torso in (((0, 0, 0), (0, 0, 0)), ((43, -5, 8), (0, 0, 0)),
                                    ((-32, 14, 0), (19, 2, -9)), ((0, 0, -13), (-17, 4, 3))):
                    put(state + 0x54, *head)
                    put(state + 0x78, *torso)
                    expected = []
                    for axis in ((0, 256, 0), (256, 0, 0)):
                        put(result, *axis)
                        call(0x48e2a7, result, state, vector, this=model)
                        expected.append(struct.unpack("<3i", cpu.mem_read(result, 12)))
                    bases.append([number, dict(yaw=yaw, roll=roll, tilt=tilt, headTurn=head, torsoTurn=torso), expected])

    # Run the four body-part passes of GetCartesianCoordinates on the same
    # prepared CU frames as the browser, stopping before actor tilt and scale.
    # Key balls 2 and 9–11 are the neck, belly and two shoulders.
    put(appearance + 0xa88 + 2 * 4, 81)
    put(appearance + 0xa88 + 9 * 4, 4, 94, 95)
    put(vector + 0x67c, result)
    put(stack - 0x184, model)
    put(stack - 0x34, vector)
    put(stack - 0xc, count)
    put(stack + 8, state)
    rotations = []
    still = (0, 0, 0)
    for number in (0, 1123, 4625):
        pose = b"".join(struct.pack("<3h3bx", *ball) for ball in stock["frames"][str(number)]["frame"])
        for head, arm, torso in (((43, 7, 0), still, still), (still, (13, 29, -3), still),
                                 (still, still, (19, 2, 0)), ((-43, -7, 6), (-13, -29, 3), (-19, -2, 4))):
            cpu.mem_write(result, pose)
            put(state + 0x54, *head, *still, *arm, *torso)
            cpu.reg_write(UC_X86_REG_EBP, stack)
            cpu.reg_write(UC_X86_REG_ESP, stack - 0x200)
            cpu.emu_start(0x487d30, 0x4883ce, count=100000)
            if cpu.reg_read(UC_X86_REG_EIP) != 0x4883ce:
                raise ValueError("Original body rotations did not finish")
            points = list(struct.iter_unpack("<3h4x", cpu.mem_read(result, len(pose))))
            rotations.append([number, dict(headTurn=head, armTurn=arm, torsoTurn=torso), points])

    checks = []
    for connection in ([], [(123, 124)], [(123, 124), (123, 47)], [(124, 123), (48, 124)]):
        for parent in (4, 48, 47, 63):
            for area in range(21):
                added = [(119, 0), (119, 0), (4, 0), (63, 8), (parent, area)]
                cpu.mem_write(appearance, bytes(0x31000))
                put(appearance + 8, count, len(added), 0, 2, 3)
                for i, (ball, field) in enumerate(added):
                    put(appearance + 0x27674 + i * 56, ball)
                    put(appearance + 0x2769c + i * 56, field)
                for i, pair in enumerate(connection):
                    put(appearance + 0x453c + i * 40, *pair)
                    call(0x4c17ef, i)  # AddLineSpec
                call(0x4b89b2, stop=0x4f0d64)  # SetBodyAreaDefaults
                # IsAHeadBall, IsAnArmRBall, IsATorsoBall.
                turns = [[call(fn, ball) for fn in (0x427360, 0x4273d0, 0x427410)] for ball in (123, 124)]
                checks.append([added, connection, turns])
    script = """
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {drawBabyFrame, houseAppearance, unpackFrame} from "./web/babyz/live-models.mjs";
import {eyeBasis, projectBallModel, savedAttachmentTurns} from "./web/babyz/ball-model-drawing.mjs";
const [stock, rows, checks, enlarged, bases, rotations] = JSON.parse(readFileSync(0));
for (const [number, angles, expected] of rotations) {
  const frame = unpackFrame(stock.frames[number].frame, stock.baseBallCount);
  const {points} = projectBallModel({...stock, ...angles, frame, balls: stock.balls.slice(0, stock.baseBallCount),
    tilt: 0, scales: {points: 256, balls: 256}});
  for (const [ball, xyz] of expected.entries()) {
    assert.deepEqual(points[ball], xyz, JSON.stringify({number, angles, ball}));
  }
}
const model = houseAppearance(stock, "BRB", null, 1);
for (const number of Object.keys(model.frames)) drawBabyFrame(model, Number(number));
for (const [number, angles, expected] of bases) {
  const frame = model.frames[number].frame;
  assert.deepEqual(eyeBasis({...model, frame, ...angles}), expected, JSON.stringify({number, angles}));
}
for (const name of Object.keys(stock.appearances.forms)) {
  const original = houseAppearance(stock, name, null, 1);
  for (const [enlargement, expected] of enlarged) {
    const view = houseAppearance(stock, name, {enlargement}, 1);
    const actual = view.balls.slice(0, 120).map((ball, i) => ball.diameter - original.balls[i].diameter);
    assert.deepEqual(actual, expected, JSON.stringify({name, enlargement}));
  }
}
// The same offset on each attachment isolates the effect of the three turns.
// Ball 63 moves with the head, 48 with the reaching arm, 47 with the torso alone.
const frame = Array.from({length: 125}, () => [10, 0, -25, 0, 0, 0]);
frame[4][2] = 5;
frame[95][2] = -5;
frame[81][1] = -20;
for (const [added, connection, expected] of checks) {
  const model = {baseBallCount: 120, frame, head: {neck: 81, balls: [63]}, tilt: 0, roll: 0,
    scales: {points: 256, balls: 256}, balls: frame.map(() => ({shown: true, diameter: 12})),
    attached: Object.fromEntries(added.map(([parent], i) => [120 + i, [parent, 0, 0, 0]])),
    lines: connection.map(([start, end]) => ({start, end}))};
  const areas = new Map([[123, added[3][1]], [124, added[4][1]]]);
  const turns = savedAttachmentTurns(model, areas);
  const {points} = projectBallModel({...turns, armTurn: [64, 0, 0], headTurn: [0, 64, 0], torsoTurn: [64, 0, 0]});
  assert.equal(new Set([63, 48, 47, 5].map(i => points[i].join())).size, 4);
  for (const [i, [head, right, torso]] of expected.entries()) {
    const peer = head ? 63 : right ? 48 : torso ? 47 : 5;
    assert.deepEqual(points[123 + i], points[peer], JSON.stringify({added, connection, expected, i}));
  }
}
for (const [saved, positions] of rows) {
  const form = houseAppearance(stock, "BRB", saved, 1);
  for (const [frame, expected] of Object.entries(positions)) {
    drawBabyFrame(form, Number(frame));
    const actual = stock.appearances.projection.geometry.indices.map(i => form.frames[frame].frame[i].slice(0, 3));
    assert.deepEqual(actual, expected, JSON.stringify({frame, saved, actual, expected}));
  }
}
"""
    data = [{**packed_form(stock), "appearances": house}, rows, checks, enlarged, bases, rotations]
    subprocess.run(["node", "--input-type=module", "-e", script], input=json.dumps(data), text=True, check=True,
                   cwd=Path(__file__).resolve().parents[2], timeout=15)
    print(f"Matched {len(numbers) * len(rows)} faces against the original movement and projection routines.")
    print(f"Matched {len(enlarged) * len(house['forms'])} body size settings against FirstTimeBallMods.")
    print(f"Matched {len(bases)} pairs of eye directions against CalcEyeDir.")
    print(f"Matched {count * len(rotations)} ball positions against the original body rotations.")
    print(f"Matched {2 * len(checks)} attachments against the original body area and turn rules.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", default=os.environ.get("BABYZ_GAME_DIR"), type=Path)
    args = parser.parse_args()
    if not args.game_dir:
        raise SystemExit("Set BABYZ_GAME_DIR to the original Babyz installation.")
    compare(args.game_dir)
