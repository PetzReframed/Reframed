import { createNativeLiveRawResources, createNativeLiveRawResourcesFromPayload,
  loadNativeLiveRawResources } from "/petz/native-live-raw-resources.js";
import { NATIVE_RAW_FRAME_SIGNATURE, NativeRawFrameCacheError } from "/petz/native-raw-frame-cache.js";
import { decodeRawFrameDirectory } from "/petz/raw-frame-directory.js";
import { decodeRawBallFrame } from "/petz/raw-frame-data.js";
import { decodeRawFrameSizeChanges } from "/petz/raw-frame-size-data.js";

export default async function runNativeLiveRawResourcesTests(test, equal) {
  function rejects(work, text) {
    let error;
    try { work(); } catch (caught) { error = caught; }
    equal(Boolean(error), true);
    equal(error.message.includes(text), true);
    return error;
  }
  async function rejectsAsync(work, text) {
    let error;
    try { await work(); } catch (caught) { error = caught; }
    equal(Boolean(error), true);
    equal(error.message.includes(text), true);
    return error;
  }
  function fixture() {
    const directoryBytes = new Uint8Array(60);
    const bhd = new DataView(directoryBytes.buffer);
    bhd.setUint16(0, 48, true);
    bhd.setUint16(2, 14, true);
    bhd.setUint16(4, 15, true);
    bhd.setUint16(6, 2, true);
    bhd.setUint16(12, 3, true);
    bhd.setUint16(38, 100, true);
    bhd.setUint16(40, 200, true);
    bhd.setUint16(42, 2, true);
    bhd.setUint16(44, 2, true);
    bhd.setUint16(46, 3, true);
    [84, 124, 84].forEach((offset, i) => bhd.setUint32(48 + i * 4, offset, true));
    function group(count) {
      const bytes = new Uint8Array(84 + count * 40);
      const view = new DataView(bytes.buffer);
      view.setInt32(0, bytes.length, true);
      view.setInt16(4, 15, true);
      [...NATIVE_RAW_FRAME_SIGNATURE].forEach((char, i) => { bytes[6 + i] = char.charCodeAt(0); });
      for (let i = 0; i < count; i++) {
        const offset = 84 + i * 40;
        for (let word = 0; word < 7; word++) view.setInt16(offset + word * 2, word * 177 - 300 + i, true);
        for (let ball = 0; ball < 2; ball++) {
          const start = offset + 14 + ball * 10;
          view.setInt16(start, -32768 + i, true);
          view.setInt16(start + 2, 32767 - ball, true);
          view.setInt16(start + 4, -1234, true);
          bytes.set([128, 127, 255, 213 + ball], start + 6);
        }
        view.setInt16(offset + 34, 1, true);
        view.setInt16(offset + 36, i, true);
        view.setInt16(offset + 38, -256 + i, true);
      }
      return bytes;
    }
    return {
      actor: { name: "fixture" }, rootKey: "fixture-root", species: "cat",
      directoryBytes, groups: new Map([[0, group(2)], [1, group(1)]]),
    };
  }
  function use(host, frame, work) {
    const raw = host.acquire(host.actor, host.rootKey, frame);
    try { return work(raw); }
    finally { host.release(host.actor, host.rootKey, frame); }
  }
  const decode = encoded => Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
  async function read(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${path}`);
    return response.json();
  }
  async function packet(input = fixture()) {
    const directory = decodeRawFrameDirectory(input.directoryBytes);
    const resource = input.species.toUpperCase();
    async function packed(bytes, name) {
      return {
        species: input.species,
        source: { container: input.species === "cat" ? "Catz 5 Rez.dll" : "Dogz 5 Rez.dll", resource: name },
        encoded: btoa(String.fromCharCode(...bytes)),
        sha256: Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
          byte => byte.toString(16).padStart(2, "0")).join(""),
      };
    }
    return {
      actor: input.actor, rootKey: input.rootKey, species: input.species,
      directoryPayload: { ...await packed(input.directoryBytes, resource),
        ballCount: directory.ballCount, groupCount: directory.groups.length, frameCount: directory.frameCount },
      groupPayloads: await Promise.all([...input.groups].map(async ([animation, bytes]) => ({
        ...await packed(bytes, `${resource}${animation}`), animation,
        ballCount: directory.ballCount, frameOffsets: directory.groups[animation],
      }))),
    };
  }
  await test("live raw resources: packet and network paths share original source snapshots", async () => {
    const input = await packet(), before = structuredClone(input);
    const calls = [], signal = new AbortController().signal;
    const network = await loadNativeLiveRawResources({
      ...input, breedId: "fixture / cat", groupIndices: [0, 1], signal,
      fetchImpl: async (path, options) => {
        equal(options.signal === signal, true);
        calls.push(path);
        return { ok: true, json: async () => calls.length === 1
          ? input.directoryPayload : input.groupPayloads[calls.length - 2] };
      },
    });
    const host = await createNativeLiveRawResourcesFromPayload(input);
    equal(calls, ["/api/raw-frame-directory/fixture%20%2F%20cat",
      "/api/raw-frames/fixture%20%2F%20cat?animation=0", "/api/raw-frames/fixture%20%2F%20cat?animation=1"]);
    equal(input, before);
    input.directoryPayload.encoded = "";
    input.groupPayloads[0].encoded = "";
    input.groupPayloads[1].frameOffsets.fill(0);
    input.groupPayloads.length = 0;
    equal(host.actor === input.actor, true);
    equal(host.directory(), network.directory());
    for (let frame = 0; frame < 3; frame++) {
      equal(use(host, frame, raw => raw), use(network, frame, raw => raw));
    }
    use(host, 0, raw => { raw.points[0][0] = 99; });
    equal(use(network, 0, raw => raw.points[0][0]), -32768);
    equal(host.assertBalanced().sourceBytes, network.assertBalanced().sourceBytes);
  });
  await test("live raw resources: packet accepts subsets but rejects invalid identities and group selections early", async () => {
    const input = await packet();
    const subset = await createNativeLiveRawResourcesFromPayload({ ...input, groupPayloads: [input.groupPayloads[1]] });
    equal(subset.frameIndex(1, 0), 2);
    use(subset, 2, () => {});
    rejects(() => subset.acquire(input.actor, input.rootKey, 0), "not supplied");
    subset.assertBalanced();
    for (const [patch, message] of [
      [{ actor: null }, "actor identity"], [{ actor: [] }, "actor identity"],
      [{ rootKey: "" }, "root key"], [{ rootKey: "a\0b" }, "root key"],
      [{ species: "Tug" }, "cat/dog"], [{ groupPayloads: [] }, "distinct"],
      [{ groupPayloads: {} }, "distinct"], [{ groupPayloads: Array(501) }, "distinct"],
      [{ groupPayloads: [input.groupPayloads[0], input.groupPayloads[0]] }, "distinct"],
      [{ groupPayloads: [{ animation: -1 }] }, "group index"],
    ]) {
      await rejectsAsync(() => createNativeLiveRawResourcesFromPayload({
        ...input, directoryPayload: null, ...patch,
      }), message);
    }
  });
  await test("live raw resources: packet rejects owner, metadata and byte corruption without fallback", async () => {
    const input = await packet();
    for (const [mutate, message] of [
      [value => { value.directoryPayload.source.resource = "Tug"; }, "owner mismatch"],
      [value => { value.directoryPayload.ballCount++; }, "directory metadata"],
      [value => { value.directoryPayload.groupCount++; }, "directory metadata"],
      [value => { value.directoryPayload.frameCount++; }, "directory metadata"],
      [value => { value.directoryPayload.sha256 = ""; }, "SHA-256"],
      [value => { value.groupPayloads[0].source.container = "Dogz 5 Rez.dll"; }, "owner mismatch"],
      [value => { value.groupPayloads[0].source.resource = "CAT1"; }, "owner mismatch"],
      [value => { value.groupPayloads[0].species = "dog"; }, "owner mismatch"],
      [value => { value.groupPayloads[0].ballCount++; }, "group metadata"],
      [value => { value.groupPayloads[0].frameOffsets[0]++; }, "group metadata"],
      [value => { value.groupPayloads[0].encoded = "AAAA" + value.groupPayloads[0].encoded.slice(4); }, "SHA-256"],
      [value => { value.groupPayloads[0].sha256 = ""; }, "SHA-256"],
    ]) {
      const value = structuredClone(input); mutate(value);
      await rejectsAsync(() => createNativeLiveRawResourcesFromPayload(value), message);
    }
    const empty = fixture();
    new DataView(empty.directoryBytes.buffer).setUint16(44, 0, true);
    await rejectsAsync(() => packet(empty).then(createNativeLiveRawResourcesFromPayload), "empty directory group");
  });
  await test("live raw resources: packet budgets are checked before group allocation or hashing", async () => {
    const input = fixture(), directoryBytes = new Uint8Array(74), view = new DataView(directoryBytes.buffer);
    directoryBytes.set(input.directoryBytes.subarray(0, 44));
    view.setUint16(0, 54, true); view.setUint16(42, 5, true);
    for (let i = 0; i < 5; i++) {
      view.setUint16(44 + i * 2, i + 1, true); view.setUint32(54 + i * 4, 84, true);
    }
    const value = await packet({ ...input, directoryBytes,
      groups: new Map(Array.from({ length: 5 }, (_, i) => [i, input.groups.get(1)])) });
    const encoded = "A".repeat(4 * Math.floor(16 * 1024 * 1024 / 3));
    value.groupPayloads.forEach(group => { group.encoded = encoded; });
    const digest = crypto.subtle.digest;
    let hashes = 0;
    crypto.subtle.digest = function (...args) { hashes++; return digest.apply(this, args); };
    try {
      await rejectsAsync(() => createNativeLiveRawResourcesFromPayload(value), "64 MiB");
      equal(hashes, 1);
      value.groupPayloads = [value.groupPayloads[0]];
      value.groupPayloads[0].encoded += "AAAAAAAA";
      await rejectsAsync(() => createNativeLiveRawResourcesFromPayload(value), "encoded resource exceeds");
      equal(hashes, 2);
      value.directoryPayload.encoded = "A".repeat(4 * Math.ceil(1024 * 1024 / 3) + 1);
      await rejectsAsync(() => createNativeLiveRawResourcesFromPayload(value), "encoded resource exceeds");
      equal(hashes, 2);
    } finally { crypto.subtle.digest = digest; }
  });
  await test("live raw resources: packet and network propagate abort before and after async hashes", async () => {
    const input = await packet(), reason = new Error("raw loading cancelled");
    const fetchImpl = async path => ({ ok: true, json: async () => path.includes("directory")
      ? input.directoryPayload : input.groupPayloads[Number(new URL(path, location.href).searchParams.get("animation"))] });
    for (const network of [false, true]) {
      const run = signal => network
        ? loadNativeLiveRawResources({ ...input, breedId: "fixture", groupIndices: [0, 1], fetchImpl, signal })
        : createNativeLiveRawResourcesFromPayload({ ...input, signal });
      const aborted = new AbortController(); aborted.abort(reason);
      equal(await rejectsAsync(() => run(aborted.signal), "cancelled"), reason);
      for (const abortAt of [1, 2, 3]) {
        const controller = new AbortController(), digest = crypto.subtle.digest;
        let hashes = 0;
        crypto.subtle.digest = async function (...args) {
          const result = await digest.apply(this, args);
          if (++hashes === abortAt) controller.abort(reason);
          return result;
        };
        try {
          equal(await rejectsAsync(() => run(controller.signal), "cancelled"), reason);
          equal(hashes, abortAt);
        } finally { crypto.subtle.digest = digest; }
      }
    }
  });
  await test("live raw resources: network checks abort between groups and rejects out-of-range before fetching", async () => {
    const input = await packet(), controller = new AbortController();
    let calls = 0;
    const fetchImpl = async () => ({
      ok: true, json: async () => {
        calls++;
        if (calls === 2) controller.abort();
        return calls === 1 ? input.directoryPayload : input.groupPayloads[0];
      },
    });
    const error = await rejectsAsync(() => loadNativeLiveRawResources({
      ...input, breedId: "fixture", groupIndices: [0, 1], fetchImpl, signal: controller.signal,
    }), "");
    equal(error.name, "AbortError"); equal(calls, 2);
    calls = 0;
    await rejectsAsync(() => loadNativeLiveRawResources({
      ...input, breedId: "fixture", groupIndices: [2], fetchImpl,
    }), "group index");
    equal(calls, 1);
  });
  await test("live raw resources: synchronous native cache lookup preserves all packed fields", () => {
    const input = fixture(), host = createNativeLiveRawResources(input);
    equal(host instanceof Promise, false);
    equal(host.directory().sizes, [100, 200]);
    equal(host.frameIndex(0, 1), 1); equal(host.frameIndex(1, 0), 2);
    const raw = host.acquire(input.actor, input.rootKey, 1);
    const expected = decodeRawBallFrame(input.groups.get(0), 124, 2);
    expected.sizeChanges = [{ ball: 1, delta: -255 }];
    expected.sizeChangeCount = 1;
    equal(raw, expected);
    equal(raw.rotations, [[-128, 127, -1], [-128, 127, -1]]);
    equal(raw.trailingBytes, [213, 214]);
    equal(host.diagnostics().nodeLocks, 0);
    equal(host.diagnostics().groupLocks.map(row => row.locks), [1]);
    rejects(() => host.assertBalanced(), "outstanding");
    host.release(input.actor, input.rootKey, 1);
    equal(host.assertBalanced().outstandingLeases, 0);
  });
  await test("live raw resources: repeated pointers reuse a group and count every lease", () => {
    const input = fixture(), host = createNativeLiveRawResources(input);
    const first = host.acquire(input.actor, input.rootKey, 0);
    equal(host.acquire(input.actor, input.rootKey, 0) === first, true);
    host.acquire(input.actor, input.rootKey, 1);
    equal(host.diagnostics().leases, [{ frame: 0, count: 2 }, { frame: 1, count: 1 }]);
    equal(host.diagnostics().groupLocks.map(row => row.locks), [3]);
    host.release(input.actor, input.rootKey, 1);
    host.release(input.actor, input.rootKey, 0);
    host.release(input.actor, input.rootKey, 0);
    equal(use(host, 0, raw => raw === first), true);
    const state = host.assertBalanced();
    equal([state.allocations, state.loads, state.acquisitions, state.releases], [1, 1, 4, 4]);
    rejects(() => host.release(input.actor, input.rootKey, 0), "outstanding lease");
    use(host, 2, () => {});
    equal(host.assertBalanced().loads, 2);
  });
  await test("live raw resources: source snapshots and metadata cannot mutate native lookup", () => {
    const input = fixture(), before = [...input.groups].map(([key, value]) => [key, [...value]]);
    const bhdBefore = [...input.directoryBytes], host = createNativeLiveRawResources(input);
    const expected = use(host, 2, raw => structuredClone(raw));
    use(host, 0, raw => { raw.points[0][0] = 55; });
    equal([...input.groups].map(([key, value]) => [key, [...value]]), before);
    equal([...input.directoryBytes], bhdBefore);
    const directory = host.directory();
    directory.frameOffsets.fill(0); directory.groupEnds.fill(0);
    input.directoryBytes.fill(0);
    input.groups.get(1).fill(0);
    input.groups.clear();
    equal(use(host, 2, raw => raw), expected);
    host.assertBalanced();
  });
  await test("live raw resources: explicit identity and owner guards do not invent aliases", () => {
    const input = fixture(), host = createNativeLiveRawResources(input);
    for (const root of ["Tug", "DOG", "", null, {}]) {
      rejects(() => host.acquire(input.actor, root, 0), "root alias");
    }
    rejects(() => host.acquire({ name: "fixture" }, input.rootKey, 0), "actor identity");
    for (const frame of [-1, 3, 0.1, "0", NaN]) {
      rejects(() => host.acquire(input.actor, input.rootKey, frame), "global frame");
    }
    for (const species of ["Tug", "toy", "CAT", null]) {
      rejects(() => createNativeLiveRawResources({ ...input, species }), "cat/dog");
    }
    host.assertBalanced();
    equal(host.diagnostics().loads, 0);
  });
  await test("live raw resources: missing groups and invalid releases leave no locks", () => {
    const input = fixture();
    input.groups.delete(1);
    const host = createNativeLiveRawResources(input);
    rejects(() => host.acquire(input.actor, input.rootKey, 2), "not supplied");
    const pointer = host.acquire(input.actor, input.rootKey, 0);
    rejects(() => host.release(input.actor, input.rootKey, 1), "outstanding lease");
    equal(host.diagnostics().outstandingLeases, 1);
    host.release(input.actor, input.rootKey, 0);
    equal(use(host, 0, value => value === pointer), true);
    host.assertBalanced();
  });
  await test("live raw resources: invalid original BDT headers surface native validation errors", () => {
    for (const [offset, value, code] of [[0, 100000, 9], [4, 14, 10], [6, 0, 9]]) {
      const input = fixture(), view = new DataView(input.groups.get(0).buffer);
      if (offset === 0) view.setInt32(offset, value, true);
      else view.setInt16(offset, value, true);
      const host = createNativeLiveRawResources(input);
      for (let attempt = 0; attempt < 2; attempt++) {
        const error = rejects(() => host.acquire(input.actor, input.rootKey, 0), "Native raw frame cache");
        equal(error instanceof NativeRawFrameCacheError, true);
        equal(error.code, code);
        const state = host.assertBalanced();
        equal(state.groupLocks, []);
        equal(state.errorState.code, code);
        equal(state.acquisitions, 0);
      }
    }
  });
  await test("live raw resources: verified packets preserve native header error codes and cleanup", async () => {
    for (const [offset, value, code] of [[0, 100000, 9], [4, 14, 10], [6, 0, 9]]) {
      const input = fixture(), view = new DataView(input.groups.get(0).buffer);
      if (offset === 0) view.setInt32(offset, value, true);
      else view.setInt16(offset, value, true);
      const host = await createNativeLiveRawResourcesFromPayload(await packet(input));
      const error = rejects(() => host.acquire(input.actor, input.rootKey, 0), "Native raw frame cache");
      equal(error instanceof NativeRawFrameCacheError, true); equal(error.code, code);
      equal(host.assertBalanced().groupLocks, []);
    }
  });
  await test("live raw resources: malformed packed boundaries fail before any lease", () => {
    const mutations = [
      input => { new DataView(input.directoryBytes.buffer).setUint16(2, 16, true); },
      input => { new DataView(input.directoryBytes.buffer).setUint32(52, 84, true); },
      input => { new DataView(input.groups.get(0).buffer).setInt16(118, -1, true); },
      input => { input.groups.set(0, input.groups.get(0).subarray(0, 160)); },
      input => { input.groups.set(2, input.groups.get(0)); },
      input => { input.groups = {}; },
      input => { input.directoryBytes = []; },
    ];
    for (const mutate of mutations) {
      const input = fixture(); mutate(input);
      rejects(() => createNativeLiveRawResources(input), "");
    }
  });
  await test("live raw resources: loader surfaces transport, metadata and digest failures", async () => {
    const input = fixture();
    const options = { actor: input.actor, rootKey: input.rootKey, species: "cat",
      breedId: "fixture", groupIndices: [0] };
    await rejectsAsync(() => loadNativeLiveRawResources({
      ...options, fetchImpl: async () => new Response("missing", { status: 404 }),
    }), "HTTP 404");
    await rejectsAsync(() => loadNativeLiveRawResources({
      ...options, groupIndices: [0, 0], fetchImpl: () => { throw new Error("must not fetch"); },
    }), "distinct");
    await rejectsAsync(() => loadNativeLiveRawResources({
      ...options, fetchImpl: async () => new Response(JSON.stringify({
        species: "dog", source: { container: "Dogz 5 Rez.dll", resource: "DOG" },
      })),
    }), "owner mismatch");
    const payload = {
      species: "cat", source: { container: "Catz 5 Rez.dll", resource: "CAT" },
      encoded: btoa(String.fromCharCode(...input.directoryBytes)), sha256: "0".repeat(64),
    };
    await rejectsAsync(() => loadNativeLiveRawResources({
      ...options, fetchImpl: async () => new Response(JSON.stringify(payload)),
    }), "SHA-256");
  });
  for (const species of ["cat", "dog"]) {
    await test(`live raw resources: original ${species} frames, size changes, reuse and source preservation`, async () => {
      const catalog = await read("/api/catalog"), breed = catalog.breeds.find(row => row.species === species);
      equal(Boolean(breed), true);
      const directoryPayload = await read(`/api/raw-frame-directory/${breed.id}`);
      const directoryBytes = decode(directoryPayload.encoded);
      const directory = decodeRawFrameDirectory(directoryBytes);
      const payloads = await Promise.all([0, 1].map(index => read(`/api/raw-frames/${breed.id}?animation=${index}`)));
      const model = await read(`/api/texture-model/${breed.id}?animation=0`);
      const orientation = await read(`/api/orientation/${breed.id}?animation=0&ball=0`);
      const groups = new Map(payloads.map(payload => [payload.animation, decode(payload.encoded)]));
      const before = [...groups].map(([index, bytes]) => [index, [...bytes]]);
      const directoryBefore = [...directoryBytes];
      const actor = { species }, rootKey = `${species}-original-owner`;
      const host = createNativeLiveRawResources({ actor, rootKey, species, directoryBytes, groups });
      const packetHost = await createNativeLiveRawResourcesFromPayload({
        actor, rootKey, species, directoryPayload, groupPayloads: payloads,
      });
      const loaded = await loadNativeLiveRawResources({ actor, rootKey, species, breedId: breed.id, groupIndices: [0, 1] });
      let totalSizeChanges = 0, count = 0;
      for (const [group, bytes] of groups) {
        const offsets = directory.groups[group];
        for (let local = 0; local < offsets.length; local++) {
          const offset = offsets[local], expected = decodeRawBallFrame(bytes, offset, directory.ballCount);
          expected.sizeChanges = decodeRawFrameSizeChanges(bytes, offset, offsets[local + 1] ?? bytes.length, directory.ballCount);
          expected.sizeChangeCount = expected.sizeChanges.length;
          totalSizeChanges += expected.sizeChanges.length;
          const frame = host.frameIndex(group, local);
          equal(use(packetHost, frame, raw => raw), expected);
          equal(use(loaded, frame, raw => raw), expected);
          use(host, frame, raw => {
            equal(raw, expected);
            if (group === 0) {
              equal(raw.points, model.rawFrames[local]);
              equal(raw.sizeChanges, model.sizing.changes[local]);
              equal(raw.rotations[0], orientation.rotations[local]);
              equal(raw.trailingBytes[0], orientation.trailingBytes[local]);
            }
            const again = host.acquire(actor, rootKey, frame);
            try { equal(again === raw, true); } finally { host.release(actor, rootKey, frame); }
          });
          count += 2;
        }
      }
      equal(totalSizeChanges > 0, true);
      const state = host.assertBalanced();
      equal([state.loads, state.allocations, state.acquisitions, state.releases], [2, 2, count, count]);
      equal([...groups].map(([index, bytes]) => [index, [...bytes]]), before);
      equal([...directoryBytes], directoryBefore);
      equal(loaded.assertBalanced().acquisitions, count / 2);
      equal(packetHost.assertBalanced().acquisitions, count / 2);
      equal(loaded.directory(), packetHost.directory());
      host.assertBalanced();
      // Tug Toy has no BHD/BDT owner in the species-only endpoints. It must not
      // silently become a CAT/DOG node merely because those bytes are available.
      rejects(() => host.acquire(actor, "Tug Toy", 0), "root alias");
      host.assertBalanced();
    });
  }
}
