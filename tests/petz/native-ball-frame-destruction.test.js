import { createNativeBallFrameDestruction } from "/petz/native-ball-frame-destruction.js";
import { createNativeBallFrameStorage } from "/petz/native-ball-frame-construction.js";
import { createNativeCartesianRecordStorage } from "/petz/native-cartesian-buffers.js";

function fixture() {
  const bytes = new Uint8Array(0x554).fill(0xa5);
  const frame = createNativeBallFrameStorage(bytes);
  const storage = createNativeCartesianRecordStorage(new Uint8Array(20).fill(0xcd));
  frame.field544 = storage;
  frame.field548 = 2;
  frame.field54c = 2;
  frame.fieldf4 = 0xf1234567;
  const calls = [];
  const world = {
    freeCartesianRecords(allocation, receiver) {
      calls.push(["geometry", allocation, receiver, frame.fieldf4, frame.field544]);
    },
    destroyBallStateRetained(token) { calls.push(["retained", token, frame.field544, frame.fieldf4]); },
    freeBallStateRetained(token) { calls.push(["owner", token, frame.field544, frame.fieldf4]); },
    freeBallFrame(receiver, node) { calls.push(["wrapper", receiver, node]); },
  };
  return { bytes, frame, storage, calls, world, api: createNativeBallFrameDestruction(world) };
}

export default async function runNativeBallFrameDestructionTests(test, equal, assert) {
  const same = (a, b) => equal(JSON.stringify(a), JSON.stringify(b));
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error);
    if (text) assert(error.message.includes(text));
    return error;
  };

  await test("BallFrame destruction: geometry then retained lifetime then retained owner; no wrapper free", () => {
    const f = fixture();
    equal(f.api.destroy(f.frame), undefined);
    same(f.calls.map(call => call[0]), ["geometry", "retained", "owner"]);
    assert(f.calls[0][1] === f.storage);
    assert(f.calls[0][2] === f.frame);
    assert(f.calls[0][4] === f.storage);
    same(f.calls[1], ["retained", 0xf1234567, null, 0xf1234567]);
    same(f.calls[2], ["owner", 0xf1234567, null, 0xf1234567]);
    equal(f.frame.field544, null);
    equal(f.frame.fieldf4, 0);
    equal(f.frame.state.fielde4, 0);
  });

  await test("BallFrame destruction: leaves count, capacity, radii, bounds, state and freed bytes stale", () => {
    const f = fixture(), expected = f.bytes.slice();
    expected.fill(0, 0xf4, 0xf8);
    f.api.destroy(f.frame);
    same(Array.from(f.bytes), Array.from(expected));
    same(Array.from(f.storage.bytes), new Array(20).fill(0xcd));
    equal(f.frame.field548, 2); equal(f.frame.field54c, 2);
  });

  await test("BallFrame destruction: null members require no hooks and repeated lifetime is empty", () => {
    const f = fixture();
    f.api.destroy(f.frame);
    const empty = createNativeBallFrameDestruction({});
    empty.destroy(f.frame);
    f.frame.field544 = 0;
    empty.destroy(f.frame);
    equal(f.frame.field544, 0);
    equal(f.calls.length, 3);
  });

  await test("BallFrame destruction: zero count still frees allocated geometry; no per-record hook", () => {
    const f = fixture();
    f.frame.field548 = 0;
    f.frame.fieldf4 = 0;
    delete f.world.destroyBallStateRetained;
    delete f.world.freeBallStateRetained;
    f.api.destroy(f.frame);
    same(f.calls.map(call => call[0]), ["geometry"]);
  });

  await test("BallFrame destruction: RET8 argument reads precede pointer-ref reload", () => {
    const reads = [], first = {}, second = {}, frame = { fieldf4: 0 };
    let count = 0;
    Object.defineProperty(frame, "field548", { get() { reads.push("count"); return -1; } });
    Object.defineProperty(frame, "field544", {
      get() { reads.push("pointer"); return ++count === 1 ? first : second; },
      set(value) { reads.push(value); },
    });
    createNativeBallFrameDestruction({
      freeCartesianRecords(value, receiver) {
        assert(value === second); assert(receiver === frame); reads.push("free");
      },
    }).destroy(frame);
    same(reads, ["count", "pointer", "pointer", "free", null]);
  });

  await test("BallFrame destruction: geometry failure leaves both owner fields intact", () => {
    const f = fixture(), sentinel = new Error("geometry");
    f.world.freeCartesianRecords = () => { throw sentinel; };
    assert(throws(() => f.api.destroy(f.frame)) === sentinel);
    assert(f.frame.field544 === f.storage);
    equal(f.frame.fieldf4, 0xf1234567);
    equal(f.calls.length, 0);
  });

  await test("BallFrame destruction: retained destroy failure preserves token after geometry release", () => {
    const f = fixture();
    f.world.destroyBallStateRetained = () => { throw new Error("retained"); };
    throws(() => f.api.destroy(f.frame), "retained");
    equal(f.frame.field544, null); equal(f.frame.fieldf4, 0xf1234567);
    equal(f.calls.length, 1);
  });

  await test("BallFrame destruction: retained owner free failure does not zero token or free wrapper", () => {
    const f = fixture();
    f.world.freeBallStateRetained = () => { throw new Error("owner"); };
    throws(() => f.api.destroy(f.frame), "owner");
    equal(f.frame.field544, null); equal(f.frame.fieldf4, 0xf1234567);
    same(f.calls.map(call => call[0]), ["geometry", "retained"]);
  });

  await test("BallFrame destruction: reads retained token after geometry free and captures it once", () => {
    const f = fixture(), tokens = [];
    f.world.freeCartesianRecords = () => { f.frame.fieldf4 = 123; };
    f.world.destroyBallStateRetained = token => { tokens.push(token); f.frame.fieldf4 = 456; };
    f.world.freeBallStateRetained = token => tokens.push(token);
    f.api.destroy(f.frame);
    same(tokens, [123, 123]); equal(f.frame.fieldf4, 0);
  });

  await test("BallFrame destruction: free callback replacement geometry is zeroed, not freed again", () => {
    const f = fixture(), replacement = {};
    f.world.freeCartesianRecords = () => { f.frame.field544 = replacement; };
    f.api.destroy(f.frame);
    equal(f.frame.field544, null);
  });

  await test("BallFrame destruction: missing and asynchronous hooks fail at their reached boundary", () => {
    for (const name of ["freeCartesianRecords", "destroyBallStateRetained", "freeBallStateRetained"]) {
      for (const asynchronous of [false, true]) {
        const f = fixture();
        if (asynchronous) f.world[name] = () => Promise.resolve();
        else delete f.world[name];
        throws(() => f.api.destroy(f.frame), asynchronous ? `synchronous ${name}` : name);
        equal(f.frame.fieldf4, 0xf1234567);
        if (name === "freeCartesianRecords") assert(f.frame.field544 === f.storage);
        else equal(f.frame.field544, null);
      }
    }
  });

  await test("BallFrame cache destruction: four wrappers in order, lifetime before wrapper before slot null", () => {
    const frames = Array.from({ length: 4 }, () => fixture().frame);
    const slots = [...frames], events = [], node = { field10cc: slots, field7b30: {}, field7b34: {} };
    const memory = node.field7b30, scratch = node.field7b34;
    let current;
    const api = createNativeBallFrameDestruction({
      freeCartesianRecords(allocation, frame) {
        current = frames.indexOf(frame);
        assert(allocation === frame.field544);
        assert(slots[current] === frame); events.push(["geometry", current]);
      },
      destroyBallStateRetained() { events.push(["retained", current]); },
      freeBallStateRetained() { events.push(["owner", current]); },
      freeBallFrame(frame, receiver) {
        assert(receiver === node); assert(slots[current] === frame);
        equal(frame.field544, null); equal(frame.fieldf4, 0);
        if (current) equal(slots[current - 1], null);
        events.push(["wrapper", current]);
      },
    });
    equal(api.destroyCacheFrames(node), undefined);
    same(events, frames.flatMap((_, i) => ["geometry", "retained", "owner", "wrapper"].map(s => [s, i])));
    same(slots, [null, null, null, null]);
    assert(node.field7b30 === memory); assert(node.field7b34 === scratch);
    api.destroyCacheFrames(node);
    equal(events.length, 16);
  });

  await test("BallFrame cache destruction: skips null entries, captures table once but reads slots live", () => {
    const a = { field548: 0, field544: null, fieldf4: 0 };
    const b = { ...a }, c = { ...a }, replacement = [c, c, c, c];
    const slots = [a, b, null, 0], node = { field10cc: slots }, freed = [];
    createNativeBallFrameDestruction({
      freeBallFrame(frame) {
        freed.push(frame);
        if (frame === a) { node.field10cc = replacement; slots[1] = c; }
      },
    }).destroyCacheFrames(node);
    assert(freed[0] === a); assert(freed[1] === c); equal(freed.length, 2);
    same(slots, [null, null, null, 0]);
    assert(node.field10cc === replacement);
    assert(replacement.every(frame => frame === c));
  });

  await test("BallFrame cache destruction: wrapper failure leaves current slot and stops subsequent frames", () => {
    const f = fixture(), next = fixture().frame, node = { field10cc: [f.frame, next, null, null] };
    f.world.freeBallFrame = () => { throw new Error("wrapper"); };
    throws(() => f.api.destroyCacheFrames(node), "wrapper");
    assert(node.field10cc[0] === f.frame); assert(node.field10cc[1] === next);
    equal(f.frame.fieldf4, 0); equal(f.frame.field544, null);
    equal(next.fieldf4, 0xf1234567); assert(next.field544 !== null);
  });

  await test("BallFrame cache destruction: malformed later slot preserves earlier completed destruction", () => {
    const f = fixture(), node = { field10cc: [f.frame] };
    throws(() => f.api.destroyCacheFrames(node), "slot 1");
    equal(node.field10cc[0], null);
    same(f.calls.map(call => call[0]), ["geometry", "retained", "owner", "wrapper"]);
  });
}
