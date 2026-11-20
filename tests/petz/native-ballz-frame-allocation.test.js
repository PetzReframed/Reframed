import {
  createNativeBallzFrameAllocation,
  NATIVE_BALLZ_FRAME_ALLOCATION_EVIDENCE as evidence,
} from "/petz/native-ballz-frame-allocation.js";
import { createNativeBallFrameStorage } from "/petz/native-ball-frame-construction.js";
import { createNativeCartesianRecordStorage } from "/petz/native-cartesian-buffers.js";

function fixture() {
  const slots = ["old0", "old1", "old2", "old3"];
  const node = { field10cc: slots, field150: 3, field7b30: "oldMemory",
    field7b34: "oldScratch", field7b28: 2, field7b2c: 3, field9a18: -7 };
  const events = [], frames = [], retained = [], memory = {}, scratch = {};
  const world = {
    allocateBallFrame(size, owner) {
      events.push(["frame", size, owner === node, slots.slice()]);
      const frame = createNativeBallFrameStorage(new Uint8Array(0x554).fill(0xa5));
      frames.push(frame);
      return frame;
    },
    allocateBallFrameRetained(size, frame) {
      events.push(["retained", size, frame.fieldf4, frame.field10]);
      const record = { pointerToken: 0x100 + retained.length * 0x20, fieldc: {} };
      retained.push(record);
      return record;
    },
    allocateRetainedReferences(size) { events.push(["references", size]); return []; },
    allocateCartesianRecords(size, frame) {
      events.push(["Cartesian", size, frame.field544, frame.field548, frame.field54c, frame.field10]);
      return createNativeCartesianRecordStorage(new Uint8Array(size + 3).fill(0xcc));
    },
    allocateRawFrameMemory(size, owner) {
      events.push(["memory", size, owner === node, slots.every(x => frames.includes(x))]);
      return memory;
    },
    constructRawFrameMemory(receiver, libraries) {
      events.push(["constructMemory", receiver === memory, libraries, node.field7b30]);
      return receiver;
    },
    allocateRawFrameScratch(receiver, size, flags) {
      events.push(["scratch", receiver === memory, size, flags, node.field7b30 === memory, node.field7b34]);
    },
    lockRawFrameScratch(receiver, first, second) {
      events.push(["lock", receiver === memory, first, second, node.field7b34]);
      return scratch;
    },
  };
  return { node, slots, events, frames, retained, memory, scratch, world,
    api: createNativeBallzFrameAllocation(world) };
}

export default async function runNativeBallzFrameAllocationTests(test, equal, assert) {
  const same = (a, b) => equal(JSON.stringify(a), JSON.stringify(b));
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error);
    if (text) assert(error.message.includes(text));
    return error;
  };

  await test("Ballz allocation: four independent frames then fixed-size locked raw scratch", () => {
    const f = fixture();
    assert(f.api.setup(f.node) === f.node);
    assert(f.node.field10cc === f.slots);
    f.slots.forEach((frame, index) => assert(frame === f.frames[index]));
    same(f.events.map(event => event[0]), [
      "frame", "retained", "references", "Cartesian",
      "frame", "retained", "references", "Cartesian",
      "frame", "retained", "references", "Cartesian",
      "frame", "retained", "references", "Cartesian",
      "memory", "constructMemory", "scratch", "lock",
    ]);
    same(f.events[0], ["frame", 0x550, true, ["old0", "old1", "old2", "old3"]]);
    same(f.events[1], ["retained", 28, 0, 0xa5a5a5a5 | 0]);
    same(f.events[3], ["Cartesian", 4480, null, 0, 448, 0]);
    same(f.events.slice(-4), [
      ["memory", 32, true, true], ["constructMemory", true, null, "oldMemory"],
      ["scratch", true, 954, 0, true, "oldScratch"], ["lock", true, 0, 1, "oldScratch"],
    ]);
    assert(f.node.field7b30 === f.memory); assert(f.node.field7b34 === f.scratch);
    same([f.node.field7b28, f.node.field7b2c, f.node.field9a18], [2, 3, -7]);
    for (const frame of f.frames) {
      same([frame.field548, frame.field54c, frame.field10, frame.fieldb0], [448, 448, -1, -2]);
      assert(frame.field544.bytes.subarray(0, 4480).every(x => x === 0));
      same(Array.from(frame.field544.bytes.subarray(4480)), [0xcc, 0xcc, 0xcc]);
      assert(frame.field144.every(x => x === (0xa5a5 << 16 >> 16)));
    }
  });

  await test("Ballz allocation: slot publication occurs after completed frame, captures original table", () => {
    const f = fixture(), replacement = ["a", "b", "c", "d"], base = f.world.allocateBallFrame;
    f.world.allocateBallFrame = function (...args) {
      assert(this === f.world);
      const index = f.frames.length;
      for (let i = 0; i < index; i++) assert(f.slots[i] === f.frames[i]);
      equal(f.slots[index], `old${index}`);
      f.node.field10cc = replacement;
      return base(...args);
    };
    f.api.setup(f.node);
    same(replacement, ["a", "b", "c", "d"]);
    f.slots.forEach((frame, i) => assert(frame === f.frames[i]));
  });

  await test("Ballz allocation: base count reloads after each outer allocation, before retained callbacks", () => {
    const f = fixture(), allocate = f.world.allocateBallFrame, inner = f.world.allocateBallFrameRetained;
    f.world.allocateBallFrame = (...args) => {
      f.node.field150 = f.frames.length - 445;
      return allocate(...args);
    };
    f.world.allocateBallFrameRetained = (...args) => { f.node.field150 = 999; return inner(...args); };
    f.api.setup(f.node);
    same(f.frames.map(frame => frame.field548), [0, 1, 2, 3]);
    same(f.events.filter(e => e[0] === "Cartesian").map(e => e[1]), [0, 10, 20, 30]);
  });

  await test("Ballz allocation: inline retained vector field ordering differs from exported constructor", () => {
    const f = fixture(), writes = [];
    f.world.allocateBallFrameRetained = () => {
      const retained = { pointerToken: 123, fieldc: {} };
      for (const name of ["field0", "field4", "field8"]) {
        let value = "stale";
        Object.defineProperty(retained, name, {
          get: () => value, set(next) { writes.push([name, next]); value = next; },
        });
      }
      return retained;
    };
    f.api.setup(f.node);
    same(writes.slice(0, 5), [["field8", 0], ["field0", null], ["field4", 0], ["field0", []], ["field4", 0]]);
  });

  await test("Ballz allocation: outer null skips count/constructor and publishes null, continuing all slots", () => {
    const f = fixture();
    f.world.allocateBallFrame = () => null;
    Object.defineProperty(f.node, "field150", { get() { throw new Error("unreachable count"); } });
    f.api.setup(f.node);
    same(f.slots, [null, null, null, null]);
    equal(f.retained.length, 0);
    assert(f.node.field7b34 === f.scratch);
  });

  await test("Ballz allocation: retained null clears state then faults without publishing frame", () => {
    const f = fixture();
    f.world.allocateBallFrameRetained = () => null;
    throws(() => f.api.setup(f.node), "nonnull retained");
    assert(f.frames[0].state.words.every(x => x === 0));
    equal(f.frames[0].field548, 0xa5a5a5a5 | 0);
    same(f.slots, ["old0", "old1", "old2", "old3"]);
    equal(f.node.field7b30, "oldMemory");
  });

  await test("Ballz allocation: later failure preserves earlier published frames and stale raw pointers", () => {
    const f = fixture(), allocate = f.world.allocateCartesianRecords, error = new Error("third frame");
    f.world.allocateCartesianRecords = (...args) => {
      if (f.frames.length === 3) throw error;
      return allocate(...args);
    };
    assert(throws(() => f.api.setup(f.node)) === error);
    assert(f.slots[0] === f.frames[0]); assert(f.slots[1] === f.frames[1]);
    same(f.slots.slice(2), ["old2", "old3"]);
    equal(f.node.field7b34, "oldScratch");
  });

  await test("Ballz allocation: signed capacity wrap preserves native unsigned byte request", () => {
    const f = fixture(), sizes = [];
    f.node.field150 = 0x7fffffff;
    f.world.allocateCartesianRecords = size => { sizes.push(size); return null; };
    f.api.setup(f.node);
    same(sizes, new Array(4).fill(Math.imul((0x7fffffff + 445) | 0, 10) >>> 0));
    same(f.frames.map(frame => frame.field548), new Array(4).fill((0x7fffffff + 445) | 0));
  });

  await test("Ballz allocation: Cartesian allocation callback mutation controls live resize", () => {
    const f = fixture();
    f.world.allocateCartesianRecords = (size, frame) => {
      equal(size, 4480);
      frame.field548 = 1; frame.field54c = 2;
      return createNativeCartesianRecordStorage(new Uint8Array(23).fill(0xcc));
    };
    f.api.setup(f.node);
    for (const frame of f.frames) {
      same(Array.from(frame.field544.bytes), [...new Array(10).fill(0xcc), ...new Array(10).fill(0), 0xcc, 0xcc, 0xcc]);
      equal(frame.field548, 2);
    }
  });

  await test("Ballz allocation: bounded Cartesian storage faults before slot publication", () => {
    const f = fixture();
    f.world.allocateCartesianRecords = () => createNativeCartesianRecordStorage(new Uint8Array(6).fill(0xcc));
    throws(() => f.api.setup(f.node), "bounded record storage");
    same(Array.from(f.frames[0].field544.bytes), [0, 0, 0, 0, 0xcc, 0xcc]);
    equal(f.frames[0].field548, 0); equal(f.slots[0], "old0");
  });

  await test("Ballz allocation: XMemory null publishes null then faults before raw scratch publication", () => {
    const f = fixture();
    f.world.allocateRawFrameMemory = () => null;
    throws(() => f.api.setup(f.node), "nonnull XMemory");
    equal(f.node.field7b30, null); equal(f.node.field7b34, "oldScratch");
    equal(f.frames.length, 4);
    assert(!f.events.some(event => event[0] === "constructMemory"));
  });

  await test("Ballz allocation: raw allocation and lock failures keep their precise publication prefix", () => {
    for (const hook of ["constructRawFrameMemory", "allocateRawFrameScratch", "lockRawFrameScratch"]) {
      const f = fixture();
      f.world[hook] = () => { throw new Error(hook); };
      throws(() => f.api.setup(f.node), hook);
      assert(f.node.field7b30 === (hook === "constructRawFrameMemory" ? "oldMemory" : f.memory));
      equal(f.node.field7b34, "oldScratch");
    }
  });

  await test("Ballz allocation: lock rereads published memory and publishes null return without zeroing", () => {
    const f = fixture(), other = {};
    f.world.allocateRawFrameScratch = () => { f.node.field7b30 = other; };
    f.world.lockRawFrameScratch = function (memory, first, second) {
      assert(this === f.world); assert(memory === other); same([first, second], [0, 1]);
      return null;
    };
    f.api.setup(f.node);
    equal(f.node.field7b34, null);
  });

  await test("Ballz allocation: missing and asynchronous callbacks fault only when reached", () => {
    const f = fixture();
    f.world.allocateRawFrameMemory = () => Promise.resolve({});
    throws(() => f.api.setup(f.node), "synchronous allocateRawFrameMemory");
    equal(f.frames.length, 4); equal(f.node.field7b30, "oldMemory");
    const g = fixture();
    delete g.world.allocateRawFrameScratch;
    throws(() => g.api.setup(g.node), "allocateRawFrameScratch");
    assert(g.node.field7b30 === g.memory); equal(g.node.field7b34, "oldScratch");
  });

  await test("Ballz allocation: bounded table failure occurs after construction of missing slot", () => {
    const f = fixture();
    f.slots.length = 2;
    throws(() => f.api.setup(f.node), "existing frame slot 2");
    equal(f.frames.length, 3); equal(f.frames[2].field548, 448);
    equal(f.node.field7b30, "oldMemory");
  });

  // Optional local native check; browser runs do not fetch executable bytes.
  if (typeof process !== "undefined" && process.env?.PETZ5_NATIVE_EXE) {
    await test("Ballz allocation: original PE SHA256, complete function spans and instruction pins", async () => {
      const { readFile } = await import("node:fs/promises");
      const { createHash } = await import("node:crypto");
      const bytes = await readFile(process.env.PETZ5_NATIVE_EXE);
      const hash = data => createHash("sha256").update(data).digest("hex");
      equal(hash(bytes), evidence.executableSha256);
      const pe = bytes.readUInt32LE(0x3c), optional = pe + 24;
      const imageBase = bytes.readUInt32LE(optional + 28);
      const sections = optional + bytes.readUInt16LE(pe + 20);
      const at = (address, length) => {
        const rva = address - imageBase;
        for (let i = 0; i < bytes.readUInt16LE(pe + 6); i++) {
          const section = sections + i * 40;
          const start = bytes.readUInt32LE(section + 12), size = bytes.readUInt32LE(section + 16);
          if (rva >= start && rva + length <= start + size) {
            const offset = bytes.readUInt32LE(section + 20) + rva - start;
            return bytes.subarray(offset, offset + length);
          }
        }
        throw new Error(`No PE section for ${address.toString(16)}`);
      };
      for (const [start, end, sha256] of evidence.ranges) equal(hash(at(start, end - start)), sha256);
      for (const [address, hex] of evidence.pins) equal(at(address, hex.length / 2).toString("hex"), hex);
    });
  }
}
