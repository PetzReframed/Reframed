import { openBrowserFileLibrary } from "/petz/browser-file-library.js";
import { inspectPetAppearance, PET_INSPECTION_MAX_BYTES } from "/petz/pet-save.js";
import { inspectBreedFile, BREED_INSPECTION_MAX_BYTES } from "/petz/breed-file.js";
import { ADOPTION_NAMES } from "./test-pets.js";

// The same reconstructed packed layout and PE resource layout used by the
// pet-save and breed-file regressions; no private files or network fixtures.
// The pet is named by the role adopted (tests/petz/test-pets.js, which every page
// that serves this file serves beside it).
export function petFixture() {
  const encode = text => new TextEncoder().encode(text);
  const signed = value => {
    const bytes = new Uint8Array(4);
    new DataView(bytes.buffer).setInt32(0, value, true);
    return bytes;
  };
  const prefix = new Uint8Array(3335), header = new DataView(prefix.buffer);
  prefix.set(encode(ADOPTION_NAMES.adopted), 2);
  prefix.set(encode("Tabby"), 0x102);
  prefix.set(encode("\\Resource\\Catz\\Tabby.cat"), 0x202);
  header.setUint32(0x318, 0x0acb0003, true);
  prefix.set(encode("p.f.magicpetzIII\0"), 816);
  const sentinel = new Uint8Array([170, 204, 187, 3]);
  const chunks = [prefix, signed(0), new Uint8Array(6),
    signed(512), new Uint8Array(512).fill(255), signed(15), new Uint8Array(60),
    signed(512), new Uint8Array(2048), signed(0), encode("p.f.magicpetzIII\0"),
    encode("[Ballz Info]\r\n; adult\r\n\0"), sentinel, encode("[Move]\r\n; juvenile\r\n\0"), sentinel,
    new Uint8Array(4 + 3528), signed(0), encode("p.f.magicpetzIII\0"), new Uint8Array([3, 4, 5])];
  const payloadEnd = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  chunks.push(encode("PFMAGICPETZIII\0"), new Uint8Array([9, 10, 11, 12]));
  const bytes = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const view = new DataView(bytes.buffer);
  view.setUint16(0x31e, bytes.subarray(816, payloadEnd).reduce((sum, byte) => sum + byte, 0) % 65536, true);
  view.setUint16(0x31c, bytes.subarray(0, 816).reduce((sum, byte) => sum + byte, 0) % 65536, true);
  inspectPetAppearance(bytes);
  return bytes;
}

export function breedFixture(variant = 0) {
  const bytes = new Uint8Array(2053), view = new DataView(bytes.buffer);
  const u16 = (offset, value) => view.setUint16(offset, value, true);
  const u32 = (offset, value) => view.setUint32(offset, value, true);
  u16(0, 0x5a4d); u32(60, 128); u32(128, 0x00004550);
  u16(132, 0x14c); u16(134, 2); u16(148, 224); u16(150, 0x2106); u16(152, 0x10b);
  u32(160, 1024); u32(184, 4096); u32(188, 512); u32(208, 12288);
  u32(212, 512); u32(244, 16); u32(264, 8192); u32(268, 1024);
  for (const [entry, rva, raw, flags] of [[376, 4096, 512, 0x60000020], [416, 8192, 1024, 0x40000040]]) {
    const size = entry === 376 ? 512 : 1024;
    u32(entry + 8, size); u32(entry + 12, rva); u32(entry + 16, size);
    u32(entry + 20, raw); u32(entry + 36, flags);
  }
  bytes.fill(0xcc, 512, 1024);
  function directory(offset, entries, named = 0) {
    u16(1024 + offset + 12, named); u16(1024 + offset + 14, entries.length - named);
    entries.forEach(([name, child], index) => {
      u32(1024 + offset + 16 + index * 8, name); u32(1024 + offset + 20 + index * 8, child);
    });
  }
  directory(0, [[0x80000190, 0x80000040], [10, 0x80000060]], 1);
  directory(64, [[0x800001a4, 0x80000080], [0x800001b8, 0x800000a0]], 2);
  directory(96, [[7, 0x800000c0]]);
  directory(128, [[1033, 256]]); directory(160, [[1033, 272]]); directory(192, [[1033, 288]]);
  for (const [offset, text] of [[400, "LNZ"], [420, "ADULT"], [440, "JUV"]]) {
    u16(1024 + offset, text.length);
    Array.from(text, (character, index) => u16(1024 + offset + 2 + index * 2, character.charCodeAt(0)));
  }
  for (const [leaf, offset, size] of [[256, 512, 32], [272, 576, 16], [288, 640, 8]]) {
    u32(1024 + leaf, 8192 + offset); u32(1024 + leaf + 4, size); u32(1024 + leaf + 8, 1252);
    bytes.fill(65, 1024 + offset, 1024 + offset + size);
  }
  bytes.set([1, 2, 3, variant, 255], 2048);
  inspectBreedFile(bytes);
  return bytes;
}

export function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Test database unexpectedly blocked."));
  });
}

export async function rawDatabase(name, work) {
  const db = await requestResult(indexedDB.open(name));
  try { return await work(db); } finally { db.close(); }
}

export async function rawWrite(name, record) {
  return rawDatabase(name, db => new Promise((resolve, reject) => {
    const tx = db.transaction("files", "readwrite");
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
    tx.objectStore("files").put(record);
  }));
}

export default async function runBrowserFileLibraryTests(test, equal, assert) {
  const rejects = async (work, message) => {
    let error;
    try { await work(); } catch (cause) { error = cause; }
    assert(error instanceof Error && error.message.includes(message),
      `Expected ${message}; received ${error?.name}: ${error?.message}`);
    return error;
  };
  const isolated = (label, work) => test(`browser file library: ${label}`, async () => {
    const name = `petz-online.file-library.test.${crypto.randomUUID()}`, services = [];
    const open = async () => {
      const service = await openBrowserFileLibrary({ name });
      services.push(service);
      return service;
    };
    try { await work({ name, open }); }
    finally {
      services.forEach(service => service.close());
      await requestResult(indexedDB.deleteDatabase(name));
    }
  });
  const sameBytes = async (file, bytes) => {
    assert(file instanceof File, "Download must be a File.");
    const actual = new Uint8Array(await file.arrayBuffer());
    assert(actual.length === bytes.length && actual.every((byte, index) => byte === bytes[index]),
      "Downloaded bytes differ.");
  };

  await isolated("all three formats roundtrip as actual IndexedDB Blobs and survive reopen", async ({ name, open }) => {
    const library = await open(), saved = [];
    for (const [filename, bytes, kind] of [[ADOPTION_NAMES.adopted + ".PET", petFixture(), "pet"],
      ["Tabby.cat", breedFixture(), "cat"], ["Scottie.dog", breedFixture(1), "dog"]]) {
      const result = await library.importFile(new File([bytes], filename));
      equal(result.duplicate, false);
      equal(Object.keys(result.entry).sort(), ["id", "importedAt", "kind", "name", "size"]);
      equal([result.entry.name, result.entry.kind, result.entry.size], [filename, kind, bytes.length]);
      assert(/^[0-9a-f]{64}$/.test(result.entry.id));
      assert(new Date(result.entry.importedAt).toISOString() === result.entry.importedAt);
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        byte => byte.toString(16).padStart(2, "0")).join("");
      equal(result.entry.id, hash);
      saved.push({ entry: result.entry, bytes });
    }
    await rawDatabase(name, async db => {
      const records = await requestResult(db.transaction("files").objectStore("files").getAll());
      assert(records.length === 3 && records.every(record => record.blob instanceof Blob),
        "Source bytes were not persisted as Blobs.");
    });
    library.close();
    const reopened = await open();
    equal((await reopened.listFiles()).length, 3);
    for (const { entry, bytes } of saved) {
      const file = await reopened.getFile(entry.id);
      equal(file.name, entry.name);
      await sameBytes(file, bytes);
    }
    await reopened.deleteFile(saved[0].entry.id);
    equal((await reopened.listFiles()).length, 2);
    await rejects(() => reopened.getFile(saved[0].entry.id), "not found");
    await rejects(() => reopened.deleteFile(saved[0].entry.id), "not found");
  });

  await isolated("dedup preserves first metadata; same names with different bytes coexist across connections", async ({ open }) => {
    const first = await open(), second = await open(), bytes = breedFixture();
    const original = await first.importFile(new File([bytes], "first.cat"));
    const duplicate = await second.importFile(new File([bytes], "renamed.dog"));
    equal(duplicate, { entry: original.entry, duplicate: true });
    const collision = await first.importFile(new File([breedFixture(1)], "first.cat"));
    assert(collision.entry.id !== original.entry.id);
    equal(collision.duplicate, false);
    equal((await first.listFiles()).length, 2);
    const concurrent = await Promise.all([first, second].map(library =>
      library.importFile(new File([breedFixture(2)], "parallel.cat"))));
    equal(concurrent.map(result => result.duplicate).sort(), [false, true]);
    equal(concurrent[0].entry, concurrent[1].entry);
    equal((await second.listFiles()).length, 3);
  });

  await isolated("invalid and oversized imports leave committed files unchanged", async ({ open }) => {
    const library = await open();
    const saved = await library.importFile(new File([petFixture()], "good.pet"));
    for (const filename of ["fake.pet", "fake.cat", "fake.dog", "fake.txt"]) {
      await rejects(() => library.importFile(new File(["not a Petz file"], filename)),
        filename.endsWith(".pet") ? "Truncated" : filename.endsWith(".txt") ? "Choose" : "Not a Windows");
    }
    await rejects(() => library.importFile(new Blob([petFixture()])), "requires a File");
    await rejects(() => library.importFile(new File([], "empty.cat")), "nonempty");
    const damaged = petFixture(); damaged[820] ^= 1;
    await rejects(() => library.importFile(new File([damaged], "damaged.pet")), "marker");
    await rejects(() => library.importFile(new File([petFixture()], "pet.cat")), "Not a Windows");
    const block = new Uint8Array(1024 * 1024);
    for (const [kind, max] of [["pet", PET_INSPECTION_MAX_BYTES], ["cat", BREED_INSPECTION_MAX_BYTES],
      ["dog", BREED_INSPECTION_MAX_BYTES]]) {
      const tooLarge = new File([...Array(max / block.length).fill(block), new Uint8Array(1)], `huge.${kind}`);
      await rejects(() => library.importFile(tooLarge), `at most ${kind === "pet" ? 16 : 64} MiB`);
    }
    equal(await library.listFiles(), [saved.entry]);
    await sameBytes(await library.getFile(saved.entry.id), petFixture());
  });

  await isolated("writes never resolve on request success and aborted writes stay absent after reopen", async ({ name, open }) => {
    const library = await open(), originalAdd = IDBObjectStore.prototype.add;
    const originalTransaction = IDBDatabase.prototype.transaction;
    let settled = false, observedRequest = false, completed = false, abort = false, earlySuccess = false;
    IDBDatabase.prototype.transaction = function(...args) {
      const tx = originalTransaction.apply(this, args);
      if (this.name === name && args[1] === "readwrite") {
        // Observe completion before the producer's listener. Native event
        // dispatch can drain promise microtasks between successive listeners.
        tx.addEventListener("complete", () => { completed = true; });
      }
      return tx;
    };
    IDBObjectStore.prototype.add = function(...args) {
      const request = originalAdd.apply(this, args);
      if (this.transaction.db.name === name) {
        const tx = this.transaction;
        request.addEventListener("success", () => {
          observedRequest = true;
          earlySuccess ||= settled;
          if (abort) tx.abort();
        });
      }
      return request;
    };
    try {
      const importing = library.importFile(new File([breedFixture()], "committed.cat"))
        .then(result => { settled = true; assert(completed, "Import resolved before complete."); return result; });
      const saved = await importing;
      assert(observedRequest && completed);
      assert(!earlySuccess, "Import reported success before transaction commit.");
      abort = true; settled = false; completed = false;
      await rejects(() => library.importFile(new File([breedFixture(1)], "aborted.cat")), "aborted");
      assert(!completed, "Aborted write completed.");
      library.close();
      const reopened = await open();
      equal(await reopened.listFiles(), [saved.entry]);
    } finally {
      IDBObjectStore.prototype.add = originalAdd;
      IDBDatabase.prototype.transaction = originalTransaction;
    }
  });

  await isolated("closing a service during a write aborts rather than publishing a hidden import", async ({ name, open }) => {
    const library = await open(), originalAdd = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function(...args) {
      const request = originalAdd.apply(this, args);
      if (this.transaction.db.name === name) request.addEventListener("success", () => library.close());
      return request;
    };
    try {
      await rejects(() => library.importFile(new File([petFixture()], "closed.pet")), "closed");
    } finally { IDBObjectStore.prototype.add = originalAdd; }
    equal(await (await open()).listFiles(), []);
  });

  await isolated("aborted deletion rejects and retains the original", async ({ name, open }) => {
    const library = await open(), bytes = petFixture();
    const saved = await library.importFile(new File([bytes], "retained.pet"));
    const originalDelete = IDBObjectStore.prototype.delete;
    IDBObjectStore.prototype.delete = function(...args) {
      const request = originalDelete.apply(this, args);
      if (this.transaction.db.name === name) {
        const tx = this.transaction;
        request.addEventListener("success", () => tx.abort());
      }
      return request;
    };
    try { await rejects(() => library.deleteFile(saved.entry.id), "aborted"); }
    finally { IDBObjectStore.prototype.delete = originalDelete; }
    equal(await library.listFiles(), [saved.entry]);
    await sameBytes(await library.getFile(saved.entry.id), bytes);
  });

  await isolated("quota failures reject without replacing previously committed bytes", async ({ name, open }) => {
    const library = await open(), saved = await library.importFile(new File([petFixture()], "good.pet"));
    const originalAdd = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function(...args) {
      if (this.transaction.db.name === name) throw new DOMException("Test quota exhausted.", "QuotaExceededError");
      return originalAdd.apply(this, args);
    };
    try {
      const failure = await rejects(() => library.importFile(new File([breedFixture()], "quota.cat")), "quota exhausted");
      equal(failure.name, "QuotaExceededError");
    } finally { IDBObjectStore.prototype.add = originalAdd; }
    equal(await library.listFiles(), [saved.entry]);
  });

  await isolated("malformed metadata, Blob shape, digest and valid-hash invalid native content fail explicitly", async ({ name, open }) => {
    const library = await open(), bytes = breedFixture();
    const saved = await library.importFile(new File([bytes], "good.cat"));
    const original = { ...saved.entry, blob: new Blob([bytes]) };
    for (const change of [{ size: bytes.length + 1 }, { kind: "unknown" }, { importedAt: "yesterday" },
      { blob: bytes }, { name: "wrong.pet" }]) {
      await rawWrite(name, { ...original, ...change });
      await rejects(() => library.getFile(saved.entry.id), "Malformed");
      await rejects(() => library.listFiles(), "Malformed");
    }
    const corrupt = bytes.slice(); corrupt[corrupt.length - 1] ^= 1;
    await rawWrite(name, { ...original, blob: new Blob([corrupt]) });
    await rejects(() => library.getFile(saved.entry.id), "digest mismatch");
    await rejects(() => library.importFile(new File([bytes], "again.cat")), "digest mismatch");
    const badBytes = new Uint8Array([1, 2, 3, 4]);
    const badId = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", badBytes)),
      byte => byte.toString(16).padStart(2, "0")).join("");
    await rawWrite(name, { ...original, id: badId, size: badBytes.length, blob: new Blob([badBytes]) });
    await rejects(() => library.getFile(badId), "Not a Windows");
    await library.deleteFile(saved.entry.id);
    await library.deleteFile(badId);
    equal(await library.listFiles(), []);
  });

  await isolated("closed handles and invalid/unknown IDs reject rather than falling back", async ({ open }) => {
    const library = await open();
    for (const id of [null, {}, "missing", "A".repeat(64)]) {
      await rejects(() => library.getFile(id), "Invalid");
      await rejects(() => library.deleteFile(id), "Invalid");
    }
    await rejects(() => library.getFile("0".repeat(64)), "not found");
    await rejects(() => library.deleteFile("0".repeat(64)), "not found");
    library.close();
    await rejects(() => library.listFiles(), "closed");
    await rejects(() => library.importFile(new File([petFixture()], "closed.pet")), "closed");
  });

  await isolated("version changes close the old connection and unsupported newer versions are retained", async ({ name, open }) => {
    const library = await open();
    const saved = await library.importFile(new File([petFixture()], "saved.pet"));
    const newer = await requestResult(indexedDB.open(name, 2));
    newer.close();
    await rejects(() => library.listFiles(), "version changed");
    const failure = await rejects(() => openBrowserFileLibrary({ name }), "version");
    equal(failure.name, "VersionError");
    await rawDatabase(name, async db => {
      const record = await requestResult(db.transaction("files").objectStore("files").get(saved.entry.id));
      await sameBytes(new File([record.blob], record.name), petFixture());
    });
  });

  await isolated("malformed database schemas are not silently reset", async ({ name }) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("unrelated");
    const db = await requestResult(request);
    db.close();
    await rejects(() => openBrowserFileLibrary({ name }), "schema");
    await rawDatabase(name, connection => assert(connection.objectStoreNames.contains("unrelated")));
  });

  await isolated("blocked opening rejects and its late upgrade never leaves an open service", async ({ name, open }) => {
    const originalOpen = IDBFactory.prototype.open;
    let aborted;
    IDBFactory.prototype.open = function(...args) {
      const request = originalOpen.apply(this, args);
      if (args[0] === name) {
        // A v1-only library has no normal upgrade from an existing lower
        // version. Exercise blocked handling on a real opening request.
        aborted = new Promise(resolve => request.addEventListener("error", resolve));
        request.addEventListener("upgradeneeded", () => request.dispatchEvent(new Event("blocked")));
      }
      return request;
    };
    try {
      await rejects(() => openBrowserFileLibrary({ name }), "blocked");
      await aborted;
    } finally { IDBFactory.prototype.open = originalOpen; }
    equal(await (await open()).listFiles(), []);
  });

  await isolated("denied storage opening surfaces its native failure without fallback", async ({ name, open }) => {
    const originalOpen = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function(...args) {
      if (args[0] === name) throw new DOMException("Test storage denied.", "SecurityError");
      return originalOpen.apply(this, args);
    };
    try {
      const failure = await rejects(() => openBrowserFileLibrary({ name }), "storage denied");
      equal(failure.name, "SecurityError");
    } finally { IDBFactory.prototype.open = originalOpen; }
    equal(await (await open()).listFiles(), []);
  });
}
