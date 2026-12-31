"""Compare generated meals, care fields and save checksums with the original routines in an isolated CPU."""

import argparse
from base64 import b64decode, b64encode
from io import BytesIO
import json
import os
from pathlib import Path
import struct
import subprocess

from server.petz.assets import PeFile
from tests.babyz.baby_fixture import TWIN_CODE, body, framed
from tools.babyz.care_fields import BODY, BRAINS, BRAIN_COUNT, checked_body, fed_copy

# Initial fullness and fatness, flavor, random word, final fullness and fatness.
# The same observations run in source CI without an installation or emulator.
MEALS = (
    (47, 50, 5, 199, 51, 51),
    (47, 50, 5, 200, 51, 50),
    (0, 0, 5, 400, 4, 1),
    (99, 100, 5, 0, 100, 100),
    (98, 99, 0, 0, 100, 100),
    (0, 0, 2, 0, 4, 3),
    (97, 96, 1, 0, 100, 99),
)
# One bite of solid food. Layer 0 frames left, random word (if drawn), remaining chews, new action.
# The first frame blocks a draw. The next two words straddle percentChance(90), as do the last two.
CHEWS = (
    (1, None, 4, None),
    (0, 360, 4, None),
    (0, 359, 3, 341),
    (0, 359, 2, 341),
    (0, 359, 1, 341),
    (0, 360, 1, None),
    (0, 359, 0, 342),
)
NOW = 1_800_000_000
CARE_END = BRAINS + BRAIN_COUNT * 4


def browser_meals(layers=None):
    """Apply the house's meal and save writers to one generated baby per observation."""
    rows = []
    for index, (fullness, fatness, flavor, draw, _, _) in enumerate(MEALS):
        dependent = body() if index % 2 else b""
        source = framed(body(dependent=dependent), 2 if dependent else 1, code=TWIN_CODE if dependent else None)
        save = fed_copy(source, fullness=fullness, fatness=fatness, last_meal_time=NOW - 300)
        rows.append([b64encode(save).decode("ascii"), flavor, draw, NOW + index])
    script = """
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {asksForLayer, bindBabyPicking, createBabyState, createFace} from "./web/babyz/entry-playback.mjs";
import {readCareFields, editCareFields} from "./web/babyz/care-fields.mjs";
import {babyJustAteSomething} from "./web/babyz/meals.mjs";
const [rows, chews, layers] = JSON.parse(readFileSync(0, "utf8"));
function chew(flavor, portion) {
  const layer = {dataset: {frames: "1"}, children: []};
  const nodes = {"baby-touch": {}, "layered-chew": layer, "layered-swallow": layer};
  const doc = {getElementById: id => nodes[id], addEventListener() {}};
  const scene = {dataset: {}, addEventListener() {}};
  const place = {dataset: {}, closest: () => scene};
  const words = [], meals = [], cues = [];
  const clock = {Math: {random() { assert.ok(words.length); return words.pop() / 32768; }}};
  const baby = createBabyState(doc, () => 0, () => null);
  baby.face = createFace({mouth: {rest: 17, types: {17: [1, 1, 1], 11: [2, 2, 2]}},
                          brows: {rest: 2, types: {2: [3, 3, 3]}}, scripts: {1: "0:1", 2: "0:2", 3: "0:3"}});
  const feed = (type, detail) => {
    if (type === "script-sound") cues.push(detail);
    if (type === "meal") meals.push(detail.flavor);
  };
  // Three bites exercise all nine chewing scripts and both swallows.
  const choices = [portion * 3, portion * 3 + 1, portion * 3 + 2, portion % 2];
  if (layers) {
    for (const [name, [scripts, poses]] of Object.entries(layers)) {
      nodes["layered-" + name] = {
        dataset: {frames: scripts.map(([count]) => count).join(","),
                  poses: poses.map(([base, frames]) => base + ":" + frames.join(",")).join(";")},
        children: scripts.flatMap(([, sounds], script) => sounds.map(([layerFrame, slots]) =>
          ({dataset: {script, layerFrame, sound: slots.join(",")}}))),
      };
    }
    baby.chooseScript = () => choices.shift();
  }
  const binding = bindBabyPicking(doc, place, null, clock, null, null, null, feed, baby);
  baby.bite = {chews: 4, flavor};
  if (layers) {
    for (const variant of [...choices]) {
      const remaining = choices.length - 1;
      const name = remaining ? "chew" : "swallow";
      const trace = layers[name][2][variant];
      words.push(359);
      for (const [pose, sounds] of trace) {
        binding.update();
        assert.equal(baby.layer.name, name);
        assert.equal(baby.layer.pairs[baby.layer.shown], pose);
        assert.deepEqual(cues.splice(0), sounds);
        assert.equal(baby.bite?.chews ?? 0, remaining);
        assert.deepEqual(meals, remaining ? [] : [flavor]);
      }
    }
    assert.equal(choices.length, 0);
    binding.update();
    assert.equal(baby.layer, null);
    assert.deepEqual(meals, [flavor]);
    return meals[0];
  }
  baby.layer = {frames: 2, shown: 0, count: 1, sounds: [], pairs: []};
  for (const [left, word, remaining, action] of chews) {
    assert.equal(baby.layer ? baby.layer.frames - baby.layer.shown - 1 : 0, left);
    if (word !== null) words.push(word);
    binding.update();
    assert.equal(words.length, 0);
    assert.equal(baby.bite?.chews ?? 0, remaining);
    assert.equal(baby.layer?.name, ({341: "chew", 342: "swallow"})[action]);
    assert.equal(asksForLayer(baby.face, 11), remaining === 0);
    assert.deepEqual(meals, remaining ? [] : [flavor]);
  }
  assert.equal(baby.bite, null);
  return meals[0];
}
let portion = 0;
const after = rows.map(([data, flavor, draw, now]) => {
  const save = new Uint8Array(Buffer.from(data, "base64"));
  const eaten = flavor === 5 ? flavor : chew(flavor, portion++);
  const fields = babyJustAteSomething(readCareFields(save), eaten, () => draw, now);
  const changed = editCareFields(save, fields);
  readCareFields(changed);
  return Buffer.from(changed).toString("base64");
});
console.log(JSON.stringify(after));
"""
    result = subprocess.run(["node", "--input-type=module", "-e", script], input=json.dumps([rows, CHEWS, layers]),
                            cwd=Path(__file__).resolve().parents[2], text=True, stdout=subprocess.PIPE,
                            check=True, timeout=15)
    for index, ((save, flavor, draw, now), encoded) in enumerate(zip(rows, json.loads(result.stdout), strict=True)):
        before, after = b64decode(save), b64decode(encoded)
        fullness, fatness = MEALS[index][-2:]
        if after != fed_copy(before, fullness=fullness, fatness=fatness, last_meal_time=now):
            raise AssertionError(f"Browser meal {index} changed the wrong save bytes")
        yield before, after, flavor, draw, now


def check(game):
    # Optional local dependency. Neither the executable nor a snapshot of it goes in the house.
    from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_HOOK_CODE, UC_PROT_READ, UC_PROT_WRITE, UC_PROT_EXEC
    from unicorn.x86_const import UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP, UC_X86_REG_EAX, UC_X86_REG_EBP

    exe = PeFile(game / "Babyz.exe")
    cpu = Uc(UC_ARCH_X86, UC_MODE_32)
    # Only the chew, meal, save and checksum routines are mapped. No OS or filesystem.
    for page in (0x40f000, 0x411000, 0x434000, 0x492000, 0x493000, 0x4d8000, 0x4e4000,
                 0x4e5000, 0x4f4000, 0x5a1000, 0x5eb000, 0x5fb000, 0x603000):
        cpu.mem_map(page, 4096, UC_PROT_READ | UC_PROT_EXEC)
    for start, end in ((0x40f340, 0x40f35a), (0x4113d0, 0x4113f6), (0x434098, 0x43417a),
                       (0x43463f, 0x434643), (0x492f81, 0x49311b),
                       (0x493426, 0x493464), (0x4d86ae, 0x4d8862), (0x4e42a0, 0x4e4da6),
                       (0x4e537a, 0x4e53ea), (0x4f442c, 0x4f449d), (0x5a19e4, 0x5a1ac6), (0x5ebc8e, 0x5ebdd9),
                       (0x5fb484, 0x5fb4d6), (0x603b72, 0x603d45), (0x603d72, 0x603f44)):
        offset = exe.rva_offset(start - 0x400000, end - start)
        cpu.mem_write(start, exe.data[offset:offset + end - start])
    # Read the virtual slots and stream marker from the same program.
    cpu.mem_map(0x6c8000, 0x13000, UC_PROT_READ)
    for address, size in ((0x6d17f0, 9), (0x6c8784, 0x40), (0x6ce744, 0x660), (0x6da504, 0x23c)):
        offset = exe.rva_offset(address - 0x400000, size)
        cpu.mem_write(address, exe.data[offset:offset + size])
    baby, food, info, brains, stack = 0x100000, 0x108000, 0x10d000, 0x10e000, 0x10ff00
    cpu.mem_map(baby, 0x10000, UC_PROT_READ | UC_PROT_WRITE)
    header, sum_stream = 0x110000, 0x110600
    cpu.mem_map(header, 4096, UC_PROT_READ | UC_PROT_WRITE)

    def store(at, *values):
        cpu.mem_write(at, struct.pack(f"<{len(values)}I", *values))

    store(baby, 0x6ce744)
    store(baby + 0x7560, info)
    store(food, 0x6da504)
    store(info + 0x9b8, brains)
    store(brains + 0x2c + 0x1c, 2)
    store(brains + 0x58 + 0x1c, 1)
    # Replace stream, clock and random imports with deterministic in-memory calls.
    events = []
    read, write, time, rand, returned = range(0x200000, 0x200050, 16)
    cpu.mem_map(read, 4096, UC_PROT_READ | UC_PROT_EXEC)
    for pointer, target in ((0x6c8304, read), (0x6c8308, write), (0x6c841c, time), (0x6c842c, rand)):
        store(pointer, target)
        cpu.mem_write(target, b"\xc2\x08\x00" if target in (read, write) else b"\xc3")

    def transfer(machine, address, _size, _data):
        if address in (rand, time):
            events.append((address,))
            machine.reg_write(UC_X86_REG_EAX, (draw or 0) if address == rand else now)
            return
        pointer, length = struct.unpack("<II", machine.mem_read(machine.reg_read(UC_X86_REG_ESP) + 4, 8))
        if not 0 < length <= 0x960:
            raise ValueError("Unexpected care field width")
        if address == read:
            machine.mem_write(pointer, stream.read(length))
        else:
            stream.write(machine.mem_read(pointer, length))
        machine.reg_write(UC_X86_REG_EAX, length)

    cpu.hook_add(UC_HOOK_CODE, transfer, begin=read, end=rand)

    # HandleVocalization uses the real percentChance and meal slots. Model only the layer stack,
    # mouth request and disposal of the chewed sprite, which otherwise need a running room.
    frames, play, mouth, clear = range(0x200050, 0x200090, 16)
    for slot, target in ((0xa8, frames), (0x8ec, play), (0x58c, mouth), (0x658, clear)):
        store(0x6ce744 + slot, target)
        cpu.mem_write(target, b"\xc2\x0c\x00" if target == play else b"\xc2\x04\x00")

    def layer(machine, address, _size, _data):
        length = 12 if address == play else 4
        args = machine.mem_read(machine.reg_read(UC_X86_REG_ESP) + 4, length)
        events.append((address, *struct.unpack("<III" if address == play else "<I", args)))
        if address == frames:
            machine.reg_write(UC_X86_REG_EAX, left)
        elif address == clear:
            store(baby + 0x7550, 0)

    cpu.hook_add(UC_HOOK_CODE, layer, begin=frames, end=clear)

    def call(start, end, this, argument, *, count=2000):
        cpu.reg_write(UC_X86_REG_ECX, this)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        store(stack, returned, argument)
        cpu.emu_start(start, end, timeout=100_000, count=count)
        if cpu.reg_read(UC_X86_REG_EIP) != end:
            raise RuntimeError(f"Care routine {start:#x} did not finish")

    # Replay layer 0 in PopScript with the original Stack::Skip and GetLayeredFramesRemaining.
    # The sound engine is outside the comparison. Record its slots and let PopScript skip the verb.
    from server.petz.scp import ScpFile, command_table
    from tools.babyz.entry_animation import layered_action, layered_poses
    from tools.babyz.program import script_source

    module = PeFile(game / "Resource/BabyzRez.dll")
    master = ScpFile(module.get("SCP", "BABY"), command_table(script_source(game)))
    sources = [("BABY", master)]
    actions = {"chew": 341, "swallow": 342}
    poses = layered_poses(sources, actions)
    layer_stack, buffer, base = 0x112000, 0x112200, 0x114e00
    cpu.mem_map(layer_stack, 0x3000, UC_PROT_READ | UC_PROT_WRITE)
    cpu.mem_map(0x785000, 0x2000, UC_PROT_READ)
    store(baby + 0x3b3c, layer_stack)
    store(base - 0x6ac, baby)
    store(base - 0x1c, 0)
    sounds = []

    def sound(machine, address, _size, _data):
        sp = machine.reg_read(UC_X86_REG_ESP)
        verb, cursor = struct.unpack("<II", machine.mem_read(sp, 8))
        width, = struct.unpack("<I", machine.mem_read(0x785340 + (verb - 0x40000000) * 0x30, 4))
        index, data = struct.unpack("<II", machine.mem_read(cursor + 0x98, 8))
        slots = struct.unpack(f"<{width}I", machine.mem_read(data + 4 * index, 4 * width))
        sounds.append(",".join(map(str, slots)))
        machine.reg_write(UC_X86_REG_ESP, sp + 8)
        machine.reg_write(UC_X86_REG_EIP, 0x4e4bfa)

    cpu.hook_add(UC_HOOK_CODE, sound, begin=0x4e4bec, end=0x4e4bec)

    def playback(script):
        # PushLayeredAction prepends setLayeredBaseFrame2(-1, 0). These scripts use only ascending runs.
        words = [0x40000041, 0xffffffff, 0]
        for op in script.instructions:
            if op.command == "sequence2":
                first, last = op.arguments
                words.extend(range(first, last + 1))
            elif op.command == "frame":
                words.extend(op.arguments)
            elif op.command in ("soundPlay1", "soundPlay5"):
                store(0x785340 + (op.opcode - 0x40000000) * 0x30, len(op.arguments))
                words.extend((op.opcode, *op.arguments))
            elif op.command not in ("startPos", "endPos"):
                raise AssertionError(f"Unexpected meal command {op.command}")
        store(0x785340 + 0x41 * 0x30, 2)
        store(layer_stack + 0x90, len(words), 0, 0, buffer)
        store(buffer, *words)
        store(baby + 0x3400, 0)
        store(baby + 0x3428, 1)
        trace = []
        for _ in words:
            sounds.clear()
            cpu.reg_write(UC_X86_REG_EBP, base)
            cpu.reg_write(UC_X86_REG_ESP, base - 0x900)
            cpu.emu_start(0x4e42a0, 0x4e4da6, timeout=100_000, count=2000)
            if cpu.reg_read(UC_X86_REG_EIP) != 0x4e4da6:
                raise RuntimeError("PopScript did not finish the meal frame")
            reference, pose = struct.unpack("<i16xi", cpu.mem_read(baby + 0x3954, 24))
            trace.append((None if pose == reference else f"{reference}:{pose}", sounds.copy()))
            call(0x4d86ae, returned, baby, 0)
            if not cpu.reg_read(UC_X86_REG_EAX):
                return trace
        raise AssertionError("The meal script did not end")

    layers = {}
    for name, action in actions.items():
        layers[name] = (layered_action(action, sources), poses[name],
                        [playback(master.scripts[offset]) for offset in master.actions[action].scripts])

    def original_sum(data):
        # The stream at 0x604050 buffers 512 bytes between offsets 0x4c and 0x24c.
        # Sum each buffer with the program's own byte loop, allowing 18 instructions per byte.
        buffer = sum_stream + 0x4c
        total = 0
        for start in range(0, len(data), 512):
            block = data[start:start + 512]
            cpu.mem_write(buffer, block)
            store(sum_stream + 0x18, buffer, buffer + len(block))
            call(0x5fb484, returned, sum_stream, 0, count=10_000)
            total += cpu.reg_read(UC_X86_REG_EAX)
        return total & 0xffff

    def check_envelope(save, encoded):
        if encoded != save[:BODY]:
            raise AssertionError("LoadInfo changed the browser save header")
        # LoadAPet clears only the header sum before summing the header (0x5fd08f).
        cleared = encoded[:0x31c] + b"\0\0" + encoded[0x31e:]
        sums = original_sum(cleared), original_sum(checked_body(save))
        if sums != struct.unpack_from("<HH", encoded, 0x31c):
            raise AssertionError("Browser save checksums differ from the original sums")

    for index, (before, after, flavor, draw, now) in enumerate(browser_meals(layers)):
        store(food + 0x4364, flavor)
        for file, feed in ((before, True), (after, False)):
            # Load a clean set of fields. Stop either stream before it reaches the appearance cache.
            cpu.mem_write(info, bytes([0xff]) * 0x9b8)
            for slot in range(BRAIN_COUNT):
                store(brains + slot * 0x2c, 0x6c8784, 0xffffffff)
            stream = BytesIO(file)
            # Stop LoadInfo::StreamIn after the child selector, before deriving a filename.
            cpu.mem_write(header, bytes(0x538))
            call(0x5ebd12, 0x5ebdd9, header, 0)
            if stream.tell() != BODY or cpu.mem_read(header + 0x534, 4) != file[0x431:BODY]:
                raise AssertionError("Unexpected header length or child selector")
            call(0x603d72, 0x603f44, info, 0)
            if stream.tell() != CARE_END:
                raise AssertionError("Unexpected end of the fixed care block")
            if not feed:
                stream = BytesIO()
                call(0x5ebc8e, returned, header, 0)
                check_envelope(file, stream.getvalue())
            elif flavor == 5:
                call(0x5a19e4, returned, baby, food)
            else:
                store(baby + 0x7540, 4)
                store(baby + 0x7550, food)
                for step, (left, draw, remaining, action) in enumerate(CHEWS):
                    events.clear()
                    call(0x434098, returned, baby, 0)
                    expected = [(frames, 0)]
                    if draw is not None:
                        expected.append((rand,))
                    if action:
                        expected.append((play, action, 1, 0))
                    if not remaining:
                        expected.extend([(mouth, 11), (time,), (clear, 0)])
                    count, sprite = struct.unpack("<I12xI", cpu.mem_read(baby + 0x7540, 20))
                    if events != expected or count != remaining or sprite != (food if remaining else 0):
                        raise AssertionError(f"Meal {index}, chew step {step} differs: {events}, {count}, {sprite:#x}")
            stream = BytesIO()
            call(0x603b72, 0x603d45, info, 0)
            if stream.getvalue() != after[BODY:CARE_END]:
                raise AssertionError(f"Original meal {index} differs during {'feeding' if feed else 'reload'}")
    print(f"Matched {len(MEALS)} meals including all chew and swallow scripts, sound cues, "
          "save headers, checksums and care readback.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", default=os.environ.get("BABYZ_GAME_DIR"), type=Path)
    args = parser.parse_args()
    if not args.game_dir:
        raise SystemExit("Set BABYZ_GAME_DIR to the original Babyz installation.")
    check(args.game_dir)
