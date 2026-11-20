import { createNativeLiveFrameHost } from "/petz/native-live-frame-host.js";

export default async function (test, equal, assert) {
  const source = () => [Array.from({ length: 67 }, (_, ball) => [ball, -ball, ball + 1])];
  const rejects = (work, text) => {
    let message = "";
    try { work(); } catch (cause) { message = cause.message; }
    assert(message.includes(text), message || "Expected explicit host error");
  };
  await test("live frame host owns only cloned XYZ and preserves explicit parameter identity", () => {
    const frames = source(), before = JSON.stringify(frames), parameters = { field118f8: 7 };
    const host = createNativeLiveFrameHost("cat", frames, parameters);
    const node = host.world.getRawFrameNode(host.actor, host.key);
    equal(node.field150, 67);
    assert(node.fieldc.field184 === parameters);
    const result = host.result();
    equal(result, frames);
    result[0][0][0] = 100;
    equal(JSON.stringify(frames), before);
    const plain = createNativeLiveFrameHost("dog", frames);
    assert(!Object.hasOwn(plain.world.getRawFrameNode(plain.actor, plain.key), "fieldc"), "No invented root parameters");
  });
  await test("live frame host exposes one exact local group and balanced pointer access", () => {
    const frames = [...source(), ...source()], host = createNativeLiveFrameHost("cat", frames);
    const { actor, key, world } = host, node = world.getRawFrameNode(actor, key);
    const header = world.getRawModificationHeader(actor, node.field164), group = header.field496[0];
    equal(header.fieldae, [2]); equal(header.fieldc66, [0, 1]);
    const locked = world.lockRawFrameMemory(actor, group, false, false);
    const first = world.getRawFramePointer(actor, locked, 0);
    equal(Object.keys(first), ["points"]);
    first.points[2][1] = -300;
    rejects(() => host.result(), "invalid local frame access");
    world.unlockRawFrameMemory(actor, group);
    equal(host.result()[0][2], [2, -300, 3]);
    equal(frames[0][2], [2, -2, 3]);
  });
  await test("live frame host rejects wrong identities, lock flags, duplicate locks and invalid offsets", () => {
    const host = createNativeLiveFrameHost("dog", source()), { actor, key, world } = host;
    const node = world.getRawFrameNode(actor, key), header = world.getRawModificationHeader(actor, node.field164);
    const group = header.field496[0], bad = work => rejects(work, "invalid local frame access");
    bad(() => world.getRawFrameNode({}, key));
    bad(() => world.getRawFrameNode(actor, {}));
    bad(() => world.getRawModificationHeader(actor, {}));
    bad(() => world.lockRawFrameMemory(actor, group, true, false));
    bad(() => world.lockRawFrameMemory(actor, group, false, true));
    bad(() => world.unlockRawFrameMemory(actor, group));
    const locked = world.lockRawFrameMemory(actor, group, false, false);
    bad(() => world.lockRawFrameMemory(actor, group, false, false));
    for (const offset of [-1, 1, 0.5]) bad(() => world.getRawFramePointer(actor, locked, offset));
    bad(() => world.getRawFramePointer(actor, [], 0));
    world.unlockRawFrameMemory(actor, group);
    bad(() => world.getRawFramePointer(actor, locked, 0));
    equal(host.result(), source());
  });
  await test("live frame host validates complete short frames and retains caller error labels", () => {
    for (const frames of [[], Array(1), [Array(67)], [Array.from({ length: 66 }, () => [0, 0, 0])],
      [Array.from({ length: 67 }, () => [32768, 0, 0])],
      [Array.from({ length: 67 }, () => [0, 0.5, 0])]]) {
      rejects(() => createNativeLiveFrameHost("cat", frames), "complete 67-ball");
    }
    rejects(() => createNativeLiveFrameHost("other", source(), null, "ears"), "Live native ears require");
  });
}
