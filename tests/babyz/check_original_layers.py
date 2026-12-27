"""Compare room layers and block rectangles with the original on generated sprite lists."""

import argparse
from itertools import permutations
import json
import os
from pathlib import Path
import struct
import subprocess

from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip


def original(game):
    from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_PROT_READ, UC_PROT_EXEC, UC_PROT_WRITE, UC_HOOK_CODE
    from unicorn.x86_const import UC_X86_REG_EIP, UC_X86_REG_EBP, UC_X86_REG_ESP, UC_X86_REG_EAX

    exe = PeFile(game / "Babyz.exe")
    cpu = Uc(UC_ARCH_X86, UC_MODE_32)
    for page in (0x410000, 0x42c000, 0x5e6000, 0x5e7000, 0x644000, 0x6da000, 0x6d2000, 0x555000):
        offset = exe.rva_offset(page - 0x400000, 4096)
        cpu.mem_map(page, 4096, UC_PROT_READ | (UC_PROT_EXEC if page < 0x6c8000 else 0))
        cpu.mem_write(page, exe.data[offset:offset + 4096])
    cpu.mem_map(0x1000000, 0x40000, UC_PROT_READ | UC_PROT_WRITE)
    host, entries, base = 0x103a000, 0x103b000, 0x103ff80

    def put(at, *values):
        cpu.mem_write(at, struct.pack(f"<{len(values)}i", *values))

    def read(at, size):
        return struct.unpack(f"<{size}i", cpu.mem_read(at, size * 4))

    # Moving a sprite within the vector calls the imported memmove.
    def move(cpu, address, size, data):
        dest, source, length = read(cpu.reg_read(UC_X86_REG_ESP) + 4, 3)
        if length:
            cpu.mem_write(dest, bytes(cpu.mem_read(source, length)))
        cpu.reg_write(UC_X86_REG_EAX, dest)

    cpu.mem_map(0x6c8000, 4096, UC_PROT_READ)
    put(0x6c843c, 0x900000)
    cpu.mem_map(0x900000, 4096, UC_PROT_READ | UC_PROT_EXEC)
    cpu.mem_write(0x900000, b"\xc3")
    cpu.hook_add(UC_HOOK_CODE, move, begin=0x900000, end=0x900000)

    # GetAddH asks the Area for the lowest floor under the sprite. Use a level floor at 500.
    cpu.mem_map(0x7c7000, 4096, UC_PROT_READ)
    put(0x7c7420, 0x103c000)
    put(0x103c000, 0x103c100)
    put(0x103c17c, 0x900010)
    cpu.mem_write(0x900010, b"\xb8\xf4\x01\x00\x00\xc2\x08\x00")  # mov eax,500 / ret 8

    def order(sprites, full):
        items = [0x1000000 + i * 0x5000 for i in range(len(sprites))]
        for item, (rect, offset, now, fall, peer, mode) in zip(items, sprites):
            put(item, 0x6da064)  # AlpoSprite table with the stock GetLevitateRect and GetDrawRect
            put(item + 0x140, *rect)
            put(item + 0x43f0, host)
            put(item + 0x43f8, offset)
            put(item + 0x4404, now)
            put(item + 0x4414, items[peer] if peer is not None else 0, mode, 0)
            put(item + 0x449c, 500 - fall, 0 if fall else 1)
        put(entries, *items)
        put(base - 0x24, entries, len(items))
        put(base - 0xd4, host)
        put(base + 8, full)
        cpu.reg_write(UC_X86_REG_EBP, base)
        cpu.reg_write(UC_X86_REG_ESP, base - 0x100)
        # Start after collecting the visible sprites. Stop before descending into child hosts.
        cpu.emu_start(0x5e60d0, 0x5e638e, count=54000)
        if cpu.reg_read(UC_X86_REG_EIP) != 0x5e638e:
            raise ValueError("The original depth sort did not finish")
        return [items.index(item) for item in read(entries, len(items))]

    # Start with Filmstrip::GetBounds' result. The draw rectangle is in the
    # room, but the cropped frame's center is still in filmstrip coordinates.
    def block_rect(bounds, x, y):
        sprite, frame, result = 0x1000000, 0x103d000, 0x103d100
        put(sprite, 0x6d2734)
        put(sprite + 0x140, *(value + offset for value, offset in zip(bounds, (x, y, x, y))))
        put(frame, *bounds)
        put(base - 0x7c, sprite)
        put(base + 8, result)
        cpu.reg_write(UC_X86_REG_EAX, frame)
        cpu.reg_write(UC_X86_REG_EBP, base)
        cpu.reg_write(UC_X86_REG_ESP, base - 0x100)
        cpu.emu_start(0x555063, 0x55514b, count=160)
        if cpu.reg_read(UC_X86_REG_EIP) != 0x55514b:
            raise ValueError("The original block calculation did not finish")
        return read(result, 4)

    return order, block_rect


def sorts():
    # A baby and three toys. Change the moving toy's offset and height, from
    # overlap through touching edges, in every initial order.
    for delta in (0, 20, 40):
        for offset, now, fall in [(0, False, 0), (0, False, 31), (0, False, -5),
                                  (10000, True, 0), (-40000, True, 0), (20000, True, 0)]:
            sprites = [([0, 0, 40, 160], 0, False, 0, None, 0), ([0, 0, 40, 100], 50, False, 0, None, 0),
                       ([40, 100, 70, 160], 0, False, 0, None, 0),
                       ([delta, 30, 40 + delta, 145], offset, now, fall, None, 0)]
            for order in permutations(sprites):
                yield order, False
                yield order, True

    # One fixed layer below three characters. Each of the first two may need
    # to go behind (0) or in front of (3) a peer, with different depths.
    for bottoms in permutations((100, 150, 200)):
        for target in (2, 3):
            for mode in (0, 3):
                for other in (0, 3):
                    yield [([0, 0, 50, 100], -50000, False, 0, None, 0),
                           ([0, 0, 50, bottoms[0]], 50, True, 0, target, mode),
                           ([0, 0, 50, bottoms[1]], 50, True, 0, 3, other),
                           ([0, 0, 50, bottoms[2]], 50, False, 0, None, 0)], True


def compare(game):
    original_order, block_rect = original(game)
    cases = [(items, full, original_order(items, full)) for items, full in sorts()]
    toy = PeFile(game / "Resource/Toyz/Block.toy")
    rectangles = set()
    for letter in "123456ABCDEF":
        strip = "BLOCK_" + letter
        frames = decode_legacy_filmstrip(toy.get("FLH", strip), toy.get("FLM", strip))["frames"]
        for frame in frames:
            rectangles.add(tuple(frame[key] for key in ("left", "top", "right", "bottom")))
    blocks = [(bounds, [x, y], block_rect(bounds, x, y)) for bounds in sorted(rectangles)
              for x in (-310, -300, -290, 20) for y in (-315, -305, -300, 90)]
    script = """
import {readFileSync} from "node:fs";
import {deepStrictEqual} from "node:assert";
import {bindDrawOrder, sortSprites} from "./web/babyz/draw-order.mjs";
import {physicsRect} from "./web/babyz/blocks.mjs";
const [cases, blocks] = JSON.parse(readFileSync(0));
for (const [[left, top, right, bottom], shift, expected] of blocks) {
  deepStrictEqual(physicsRect({left, top, right, bottom}, shift), expected);
}
for (const [items, full, expected] of cases) {
  if (items.some(item => item[4] !== null)) {
    const views = items.map(() => ({style: {}, matches: selector => selector === ".entry-centers"}));
    const babies = new Map(items.map(([rect, offset, , , peer, mode], i) =>
      [views[i], {rect, offset, peerFix: peer === null ? null : {baby: views[peer], front: mode === 3}}]));
    const scene = {dataset: {}, closest() {}, querySelectorAll: () => views, dispatchEvent(event) {
      if (event.type === "babyz-draw-order") event.detail.babies = babies;
    }};
    bindDrawOrder({querySelectorAll: () => [scene]}, {setInterval() {}});
    deepStrictEqual(views.map(view => Number(view.style.zIndex)), views.map((_, i) => expected.indexOf(i) + 1));
    continue;
  }
  const sprites = items.map(([rect, offset, now, fall], view) =>
    ({view, rect, key: rect[3] + offset + Math.max(0, fall), now}));
  deepStrictEqual(sortSprites(sprites, full).map(({view}) => view), expected);
}
"""
    subprocess.run(["node", "--input-type=module", "-e", script], input=json.dumps([cases, blocks]), text=True, check=True,
                   cwd=Path(__file__).resolve().parents[2], timeout=15)
    print(f"Matched {len(cases)} original depth orders and {len(blocks)} block rectangles.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", default=os.environ.get("BABYZ_GAME_DIR"), type=Path)
    args = parser.parse_args()
    if not args.game_dir:
        raise SystemExit("Set BABYZ_GAME_DIR to the original Babyz installation.")
    compare(args.game_dir)
