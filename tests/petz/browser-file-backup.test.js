import { encodeFileBackup, decodeFileBackup, openBackupArchive, FILE_BACKUP_FORMAT, FILE_BACKUP_VERSION,
  FILE_BACKUP_LIMITS } from "/shared/browser-file-backup.js";
import { zipSync } from "/vendor/fflate.js";

const utf8 = text => new TextEncoder().encode(text);
const manifestFor = files => ({ format: FILE_BACKUP_FORMAT, version: FILE_BACKUP_VERSION, files });
const zipFile = bytes => new File([bytes], "backup.zip", { type: "application/zip" });
const concat = chunks => {
  const bytes = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
};

// Assemble individually generated standard entries to allow fixtures with
// duplicate paths, descriptors, and damaged central/local headers.
function zipFixture(entries, { level = 0, descriptor } = {}) {
  const locals = [], directory = [];
  let offset = 0;
  for (const [path, bytes] of entries) {
    const archive = zipSync({ [path]: bytes }, { level, mtime: new Date(1980, 0, 1) });
    const view = new DataView(archive.buffer);
    const central = view.getUint32(archive.length - 6, true);
    let local = archive.slice(0, central);
    const entry = archive.slice(central, archive.length - 22), header = new DataView(entry.buffer);
    header.setUint32(42, offset, true);
    if (descriptor) {
      const localHeader = new DataView(local.buffer), tail = new Uint8Array(16), tailView = new DataView(tail.buffer);
      localHeader.setUint16(6, localHeader.getUint16(6, true) | 8, true);
      header.setUint16(8, header.getUint16(8, true) | 8, true);
      tailView.setUint32(0, 0x08074b50, true);
      for (const [source, dest] of [[14, 4], [18, 8], [22, 12]]) {
        tailView.setUint32(dest, localHeader.getUint32(source, true), true);
        localHeader.setUint32(source, 0, true);
      }
      local = concat([local, descriptor === "unsigned" ? tail.subarray(4) : tail]);
    }
    locals.push(local); directory.push(entry); offset += local.length;
  }
  const end = new Uint8Array(22), endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, entries.length, true); endView.setUint16(10, entries.length, true);
  endView.setUint32(12, directory.reduce((sum, entry) => sum + entry.length, 0), true);
  endView.setUint32(16, offset, true);
  return concat([...locals, ...directory, end]);
}

const repack = (manifest, files, options) => zipFile(zipFixture([
  ["manifest.json", utf8(JSON.stringify(manifest))],
  ...Array.from(files, ([id, bytes]) => [`files/${id}`, bytes]),
], options));

function backupAssertions(assert) {
  const rejects = async (work, text = "") => {
    let error;
    try { await work(); } catch (cause) { error = cause; }
    assert(error instanceof Error && error.message.includes(text),
      `Expected backup rejection ${text}; received ${error?.name}: ${error?.message}`);
    return error;
  };
  const equalBytes = (actual, bytes) => {
    assert(actual.length === bytes.length && actual.every((byte, index) => byte === bytes[index]), "Bytes changed.");
  };
  const sameBytes = async (file, bytes) => equalBytes(new Uint8Array(await file.arrayBuffer()), bytes);
  return { rejects, equalBytes, sameBytes };
}

export async function runBrowserFileBackupCodecTests(test, equal, assert) {
  const { rejects, equalBytes, sameBytes } = backupAssertions(assert);

  await test("browser file backup codec: deterministic standard empty ZIP and fixed resource bounds", async () => {
    equal(FILE_BACKUP_LIMITS, { archiveBytes: 268435456, fileBytes: 268435456,
      manifestBytes: 4194304, files: 4096, nameBytes: 1024, inflateStallBytes: 131072 });
    const first = encodeFileBackup(manifestFor([]), []), second = encodeFileBackup(manifestFor([]), []);
    assert(/^petz-file-library-\d{8}T\d{6}\.\d{3}Z\.zip$/.test(first.name), "Backup filename requires an ISO 8601 UTC timestamp.");
    equal([first.type, first.lastModified], ["application/zip", 0]);
    await sameBytes(first, new Uint8Array(await second.arrayBuffer()));
    const decoded = await decodeFileBackup(first);
    equal(decoded.manifest, manifestFor([]));
    equal(decoded.files.size, 0);
  });

  await test("browser file backup codec: STORE and DEFLATE preserve bytes with either data descriptor format", async () => {
    const bytes = Uint8Array.from({ length: 200000 }, (_, i) => i % 251), id = "a".repeat(64);
    for (const level of [0, 6]) for (const descriptor of [undefined, "signed", "unsigned"]) {
      const file = repack(manifestFor([]), new Map([[id, bytes]]), { level, descriptor });
      const decoded = await decodeFileBackup(file);
      equalBytes(decoded.files.get(id), bytes);
      const streamed = await openBackupArchive(file, "manifest.json", /^(?:manifest\.json|files\/[a-f0-9]{64})$/);
      equal(streamed.manifest, decoded.manifest);
      equalBytes(await streamed.members.get("files/" + id).read(), bytes);
    }
  });

  await test("browser file backup codec: duplicate, unsafe and unreferenced paths reject", async () => {
    const manifest = ["manifest.json", utf8(JSON.stringify(manifestFor([])))];
    for (const entries of [[manifest, manifest], [manifest, ["files/../evil", utf8("x")]],
      [manifest, ["../manifest.json", utf8("x")]], [manifest, ["/absolute", utf8("x")]],
      [manifest, ["files\\bad", utf8("x")]], [manifest, ["files/" + "A".repeat(64), utf8("x")]],
      [["unrelated", utf8("x")]], [["files/" + "a".repeat(64), utf8("x")]]]) {
      await rejects(() => decodeFileBackup(zipFile(zipFixture(entries))));
    }
  });

  await test("browser file backup codec: truncated, encrypted, unsupported, ZIP64, overlap and header mismatch reject", async () => {
    const original = zipFixture([["manifest.json", utf8(JSON.stringify(manifestFor([])))]]);
    for (const edit of [
      (bytes, view, central) => { view.setUint16(6, 1, true); view.setUint16(central + 8, 1, true); },
      (bytes, view, central) => { view.setUint16(8, 99, true); view.setUint16(central + 10, 99, true); },
      (bytes, view) => view.setUint32(bytes.length - 6, 0xffffffff, true),
      (bytes, view, central) => view.setUint32(central + 42, 1, true),
      (bytes, view, central) => view.setUint32(central + 24, FILE_BACKUP_LIMITS.manifestBytes + 1, true),
      (bytes, view, central) => view.setUint32(central + 38, 0xa0000000, true),
      (bytes, view) => { bytes[30] ^= 1; },
      (bytes, view) => view.setUint16(bytes.length - 18, 1, true),
    ]) {
      const bytes = original.slice(), view = new DataView(bytes.buffer);
      edit(bytes, view, view.getUint32(bytes.length - 6, true));
      await rejects(() => decodeFileBackup(zipFile(bytes)));
    }
    for (const length of [0, 21, original.length - 1]) await rejects(() => decodeFileBackup(zipFile(original.slice(0, length))));
    await rejects(() => decodeFileBackup(new Blob([original])), "requires a File");
  });

  await test("browser file backup codec: CRC corruption and understated DEFLATE output reject", async () => {
    const id = "a".repeat(64), data = new Uint8Array(200000).fill(65);
    const archive = zipFixture([["files/" + id, data], ["manifest.json", utf8("{}")]]);
    archive[30 + 70] ^= 1;
    await rejects(() => decodeFileBackup(zipFile(archive)), "CRC mismatch");
    const bomb = zipFixture([["files/" + id, data], ["manifest.json", utf8("{}")]], { level: 6 });
    const view = new DataView(bomb.buffer), central = view.getUint32(bomb.length - 6, true);
    const prefix = zipFixture([["prefix", data.subarray(0, 1)]]);
    const prefixCrc = new DataView(prefix.buffer).getUint32(14, true);
    view.setUint32(22, 1, true); view.setUint32(central + 24, 1, true);
    view.setUint32(14, prefixCrc, true); view.setUint32(central + 16, prefixCrc, true);
    await rejects(() => decodeFileBackup(zipFile(bomb)), "decompressed size");
  });

  await test("browser file backup codec: actual manifest/file bombs cannot pass with a valid truncated-prefix CRC", async () => {
    const manifestPrefix = utf8(JSON.stringify(manifestFor([])));
    for (const [path, size, prefix] of [
      ["manifest.json", FILE_BACKUP_LIMITS.manifestBytes + 1, manifestPrefix],
      ["files/" + "a".repeat(64), 64 * 1024 * 1024 + 1, utf8("A")],
    ]) {
      const data = new Uint8Array(size).fill(32);
      data.set(prefix);
      const entries = [[path, data]];
      if (path !== "manifest.json") entries.push(["manifest.json", manifestPrefix]);
      const archive = zipFixture(entries, { level: 6 }), view = new DataView(archive.buffer),
        central = view.getUint32(archive.length - 6, true),
        prefixArchive = zipFixture([["prefix", prefix]]),
        prefixCrc = new DataView(prefixArchive.buffer).getUint32(14, true);
      view.setUint32(22, prefix.length, true); view.setUint32(central + 24, prefix.length, true);
      view.setUint32(14, prefixCrc, true); view.setUint32(central + 16, prefixCrc, true);
      await rejects(() => decodeFileBackup(zipFile(archive)), "decompressed size");
    }
  });

  await test("browser file backup codec: declared resource excess rejects before any inflation", async () => {
    const entries = [["manifest.json", utf8("{}")]],
      original = zipFixture(entries, { level: 6 });
    const excessiveCount = original.slice(), countView = new DataView(excessiveCount.buffer);
    countView.setUint16(original.length - 14, FILE_BACKUP_LIMITS.files + 2, true);
    countView.setUint16(original.length - 12, FILE_BACKUP_LIMITS.files + 2, true);
    await rejects(() => decodeFileBackup(zipFile(excessiveCount)), "entry count limit");
    for (let i = 0; i < 5; i++) entries.push(["files/" + String(i).repeat(64), utf8("a")]);
    const excessiveTotal = zipFixture(entries, { level: 6 }), view = new DataView(excessiveTotal.buffer);
    let cursor = view.getUint32(excessiveTotal.length - 6, true);
    for (let i = 0; i < entries.length; i++) {
      if (i) {
        const local = view.getUint32(cursor + 42, true);
        view.setUint32(local + 22, 64 * 1024 * 1024, true);
        view.setUint32(cursor + 24, 64 * 1024 * 1024, true);
      }
      cursor += 46 + view.getUint16(cursor + 28, true) + view.getUint16(cursor + 30, true) + view.getUint16(cursor + 32, true);
    }
    await rejects(() => decodeFileBackup(zipFile(excessiveTotal)), "expanded size limit");
    class OversizedFile extends File {
      get size() { return FILE_BACKUP_LIMITS.archiveBytes + 1; }
      arrayBuffer() { throw new Error("Oversized file was read."); }
    }
    await rejects(() => decodeFileBackup(new OversizedFile([], "large.zip")), "archive size limit");
  });

  await test("browser file backup codec: nonproductive DEFLATE padding has a bounded input budget", async () => {
    const archive = zipFixture([["files/" + "a".repeat(64), new Uint8Array()],
      ["manifest.json", utf8("{}")]], { level: 6 }), view = new DataView(archive.buffer);
    const firstSize = view.getUint32(18, true), boundary = 30 + 70 + firstSize,
      padding = new Uint8Array(FILE_BACKUP_LIMITS.inflateStallBytes + 1024),
      padded = concat([archive.subarray(0, boundary), padding, archive.subarray(boundary)]);
    const updated = new DataView(padded.buffer), central = view.getUint32(archive.length - 6, true) + padding.length;
    updated.setUint32(18, firstSize + padding.length, true);
    updated.setUint32(central + 20, firstSize + padding.length, true);
    const second = central + 46 + 70;
    updated.setUint32(second + 42, boundary + padding.length, true);
    updated.setUint32(padded.length - 6, central, true);
    await rejects(() => decodeFileBackup(zipFile(padded)), "no-progress resource limit");
  });
}

export async function runBrowserFileBackupTransactionTests(test, equal, assert) {
  const [{ openBrowserFileLibrary }, { petFixture, breedFixture, requestResult, rawDatabase, rawWrite },
    { ADOPTION_NAMES }] = await Promise.all([
    import("/petz/browser-file-library.js"),
    import("./browser-file-library.test.js"),
    import("./test-pets.js"),
  ]);
  const { rejects, sameBytes } = backupAssertions(assert);
  const isolated = (label, work) => test(`browser file backup: ${label}`, async () => {
    const names = [], libraries = [];
    const open = async (name = `petz-online.backup.test.${crypto.randomUUID()}`) => {
      if (!names.includes(name)) names.push(name);
      const library = await openBrowserFileLibrary({ name });
      libraries.push(library);
      return { name, library };
    };
    try { await work(open); }
    finally {
      libraries.forEach(library => library.close());
      for (const name of names) await requestResult(indexedDB.deleteDatabase(name));
    }
  });
  const seed = async library => {
    for (const [name, bytes] of [[ADOPTION_NAMES.adopted + ".PET", petFixture()], ["same.cat", breedFixture()],
      ["same.cat", breedFixture(1)], ["Scottie.dog", breedFixture(2)]]) {
      await library.importFile(new File([bytes], name));
    }
    return library.listFiles();
  };

  await isolated("empty archive commits zero entries and remains deterministic", async open => {
    const { library } = await open();
    const backup = await library.exportBackup();
    equal(await library.restoreBackup(backup), { imported: 0, duplicates: 0, total: 0 });
    await sameBytes(await library.exportBackup(), new Uint8Array(await backup.arrayBuffer()));
    equal(await library.listFiles(), []);
  });

  await isolated("all originals, timestamps and same-name variants survive restore and reopen", async open => {
    const { library: source, name } = await open(), entries = await seed(source);
    const timestamp = "2001-02-03T04:05:06.007Z";
    const original = entries[0], bytes = await source.getFile(original.id);
    await rawWrite(name, { ...original, importedAt: timestamp, blob: new Blob([await bytes.arrayBuffer()]) });
    const expected = await source.listFiles(), backup = await source.exportBackup();
    const decoded = await decodeFileBackup(backup);
    equal(decoded.manifest, manifestFor(expected));
    const { library: target, name: targetName } = await open();
    equal(await target.restoreBackup(backup), { imported: 4, duplicates: 0, total: 4 });
    equal(await target.listFiles(), expected);
    target.close();
    const { library: reopened } = await open(targetName);
    for (const entry of expected) {
      const file = await reopened.getFile(entry.id);
      equal([file.name, file.lastModified], [entry.name, Date.parse(entry.importedAt)]);
      await sameBytes(file, new Uint8Array(await (await source.getFile(entry.id)).arrayBuffer()));
    }
    await sameBytes(await reopened.exportBackup(), new Uint8Array(await backup.arrayBuffer()));
  });

  await isolated("merge retains existing valid metadata and unrelated entries without deleting", async open => {
    const { library: source } = await open(); await seed(source);
    const { library: target } = await open();
    const existing = (await target.importFile(new File([breedFixture()], "first.DOG"))).entry;
    const unrelated = (await target.importFile(new File([breedFixture(3)], "unrelated.cat"))).entry;
    const backup = await source.exportBackup();
    equal(await target.restoreBackup(backup), { imported: 3, duplicates: 1, total: 4 });
    const result = await target.listFiles();
    equal(result.find(entry => entry.id === existing.id), existing);
    equal(result.find(entry => entry.id === unrelated.id), unrelated);
    equal(await target.restoreBackup(backup), { imported: 0, duplicates: 4, total: 4 });
    equal((await target.listFiles()).length, 5);
  });

  await isolated("original Unicode and path-like filenames remain metadata, never ZIP paths", async open => {
    const { library: source } = await open(), filename = "../猫\\variant.CAT";
    const entry = (await source.importFile(new File([breedFixture()], filename))).entry;
    const archive = await source.exportBackup(), decoded = await decodeFileBackup(archive);
    equal(decoded.manifest.files, [entry]);
    equal(Array.from(decoded.files.keys()), [entry.id]);
    const { library: target } = await open();
    await target.restoreBackup(archive);
    equal((await target.getFile(entry.id)).name, filename);
  });

  await isolated("bad manifest versions, metadata, missing/extra identities and native corruption never publish", async open => {
    const { library: source } = await open(); await seed(source);
    const { manifest, files } = await decodeFileBackup(await source.exportBackup());
    const { library: target } = await open();
    const original = (await target.importFile(new File([breedFixture(3)], "kept.cat"))).entry;
    const invalid = [
      { ...manifest, version: 2 }, { ...manifest, format: "other" }, { ...manifest, extra: true },
      { ...manifest, files: [...manifest.files, manifest.files[0]] },
      { ...manifest, files: manifest.files.slice(1) },
      { ...manifest, files: manifest.files.map((entry, i) => i ? entry : { ...entry, importedAt: "yesterday" }) },
      { ...manifest, files: manifest.files.map((entry, i) => i ? entry : { ...entry, size: entry.size + 1 }) },
      { ...manifest, files: manifest.files.map((entry, i) => i ? entry : { ...entry, name: "a".repeat(1025) + ".cat", kind: "cat" }) },
    ];
    for (const bad of invalid) {
      await rejects(() => target.restoreBackup(repack(bad, files)));
      equal(await target.listFiles(), [original]);
    }
    const missing = new Map(files); missing.delete(manifest.files[0].id);
    await rejects(() => target.restoreBackup(repack(manifest, missing)), "missing");
    const corrupt = new Map(files), id = manifest.files.at(-1).id, changed = corrupt.get(id).slice();
    changed[changed.length - 1] ^= 1; corrupt.set(id, changed);
    await rejects(() => target.restoreBackup(repack(manifest, corrupt)), "digest mismatch");
    equal(await target.listFiles(), [original]);
    const malformedNative = new Uint8Array([1, 2, 3, 4]);
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", malformedNative)),
      value => value.toString(16).padStart(2, "0")).join("");
    await rejects(() => target.restoreBackup(repack(manifestFor([{ id: hash, name: "invalid.cat", kind: "cat",
      importedAt: original.importedAt, size: 4 }]), new Map([[hash, malformedNative]]))), "Not a Windows");
    equal(await target.listFiles(), [original]);
  });

  await isolated("restore resolves only on the single write transaction completion; abort rolls back all", async open => {
    const { library: source } = await open(); await seed(source);
    const backup = await source.exportBackup(), { library: target, name } = await open();
    const add = IDBObjectStore.prototype.add, transaction = IDBDatabase.prototype.transaction;
    let writes = 0, additions = 0, completed = false, settled = false, abort = true;
    IDBDatabase.prototype.transaction = function(...args) {
      const tx = transaction.apply(this, args);
      if (this.name === name && args[1] === "readwrite") {
        writes++;
        tx.addEventListener("complete", () => { completed = true; });
      }
      return tx;
    };
    IDBObjectStore.prototype.add = function(...args) {
      const request = add.apply(this, args);
      if (this.transaction.db.name === name) {
        const tx = this.transaction;
        request.addEventListener("success", () => {
          assert(!settled, "Restore settled at request success.");
          if (++additions === 2 && abort) tx.abort();
        });
      }
      return request;
    };
    try {
      await rejects(() => target.restoreBackup(backup), "aborted");
      equal(writes, 1); assert(!completed); equal(await target.listFiles(), []);
      target.close();
      const { library: reopened } = await open(name);
      equal(await reopened.listFiles(), []);
      abort = false; additions = 0;
      await reopened.restoreBackup(backup).then(result => {
        settled = true; assert(completed); equal(result, { imported: 4, duplicates: 0, total: 4 });
      });
      equal(writes, 2); equal((await reopened.listFiles()).length, 4);
    } finally {
      IDBObjectStore.prototype.add = add;
      IDBDatabase.prototype.transaction = transaction;
    }
  });

  await isolated("quota and constraint failures retain the previous library and initiating error", async open => {
    const { library: source } = await open(); await seed(source);
    const backup = await source.exportBackup(), { library: target, name } = await open();
    const original = (await target.importFile(new File([breedFixture(3)], "kept.cat"))).entry;
    const add = IDBObjectStore.prototype.add; let additions = 0;
    IDBObjectStore.prototype.add = function(...args) {
      if (this.transaction.db.name === name && ++additions === 2) throw new DOMException("Test quota exhausted.", "QuotaExceededError");
      return add.apply(this, args);
    };
    try {
      equal((await rejects(() => target.restoreBackup(backup), "quota exhausted")).name, "QuotaExceededError");
    } finally { IDBObjectStore.prototype.add = add; }
    equal(await target.listFiles(), [original]);
    additions = 0;
    IDBObjectStore.prototype.add = function(...args) {
      const collision = this.transaction.db.name === name && ++additions === 2;
      const request = add.apply(this, collision ? [{ ...original, blob: new Blob([breedFixture(3)]) }] : args);
      if (collision) request.addEventListener("error", () => target.close());
      return request;
    };
    try {
      equal((await rejects(() => target.restoreBackup(backup))).name, "ConstraintError");
    } finally { IDBObjectStore.prototype.add = add; }
    equal(await (await open(name)).library.listFiles(), [original]);
  });

  await isolated("corrupt existing duplicate aborts the entire merge without replacing it", async open => {
    const { library: source } = await open(); const entries = await seed(source);
    const backup = await source.exportBackup(), { library: target, name } = await open();
    const entry = entries.at(-1), bytes = new Uint8Array(await (await source.getFile(entry.id)).arrayBuffer());
    bytes[bytes.length - 1] ^= 1;
    await rawWrite(name, { ...entry, blob: new Blob([bytes]) });
    await rejects(() => target.restoreBackup(backup), "digest mismatch");
    equal(await target.listFiles(), [entry]);
    await rawDatabase(name, async db => {
      const record = await requestResult(db.transaction("files").objectStore("files").get(entry.id));
      await sameBytes(new File([record.blob], record.name), bytes);
    });
  });

  await isolated("a simulated digest collision cannot silently discard different valid original bytes", async open => {
    const { library: source } = await open();
    const entry = (await source.importFile(new File([breedFixture()], "archive.cat"))).entry;
    const archive = await source.exportBackup(), { library: target, name } = await open();
    await rawWrite(name, { ...entry, name: "existing.cat", blob: new Blob([breedFixture(1)]) });
    const original = crypto.subtle.digest;
    crypto.subtle.digest = async () => Uint8Array.from(entry.id.match(/../g), pair => parseInt(pair, 16)).buffer;
    try { await rejects(() => target.restoreBackup(archive), "identity collision"); }
    finally { crypto.subtle.digest = original; }
    equal((await target.listFiles()).length, 1);
  });

  await isolated("concurrent connection restores serialize duplicates without overwrites or lost entries", async open => {
    const { library: source } = await open(); await seed(source);
    const backup = await source.exportBackup(), { library: first, name } = await open();
    const { library: second } = await open(name);
    const results = await Promise.all([first.restoreBackup(backup), second.restoreBackup(backup)]);
    equal(results.map(result => result.imported).sort(), [0, 4]);
    equal(results.map(result => result.duplicates).sort(), [0, 4]);
    equal(await first.listFiles(), await source.listFiles());
  });

  await isolated("export snapshots all records before asynchronous verification and concurrent deletion", async open => {
    const { library: source, name } = await open(), entries = await seed(source);
    const { library: second } = await open(name);
    const original = Blob.prototype.arrayBuffer; let entered, release;
    const held = new Promise(resolve => { release = resolve; });
    const started = new Promise(resolve => { entered = resolve; });
    let first = true;
    Blob.prototype.arrayBuffer = async function(...args) {
      if (first) { first = false; entered(); await held; }
      return original.apply(this, args);
    };
    let exporting;
    try {
      exporting = source.exportBackup();
      await started;
      await second.deleteFile(entries[0].id);
      release();
      const archive = await exporting;
      const { library: target } = await open();
      await target.restoreBackup(archive);
      equal(await target.listFiles(), entries);
      equal((await source.listFiles()).length, 3);
    } finally { release(); Blob.prototype.arrayBuffer = original; }
  });

  await isolated("export refuses corrupt stored originals or unsupported metadata instead of omitting them", async open => {
    const { library, name } = await open(), entries = await seed(library);
    const entry = entries.at(-1), bytes = new Uint8Array(await (await library.getFile(entry.id)).arrayBuffer());
    bytes[bytes.length - 1] ^= 1;
    await rawWrite(name, { ...entry, blob: new Blob([bytes]) });
    await rejects(() => library.exportBackup(), "digest mismatch");
    await rawWrite(name, { ...entry, name: "x".repeat(1025) + "." + entry.kind, blob: new Blob([bytes]) });
    await rejects(() => library.exportBackup(), "filename size limit");
    equal((await library.listFiles()).length, entries.length);
  });

  await isolated("close aborts an in-flight restore after an add success", async open => {
    const { library: source } = await open(); await seed(source);
    const archive = await source.exportBackup(), { library: target, name } = await open();
    const add = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function(...args) {
      const request = add.apply(this, args);
      if (this.transaction.db.name === name) request.addEventListener("success", () => target.close());
      return request;
    };
    try { await rejects(() => target.restoreBackup(archive), "closed"); }
    finally { IDBObjectStore.prototype.add = add; }
    equal(await (await open(name)).library.listFiles(), []);
  });

  await isolated("version change during preflight prevents publication and preserves existing entries", async open => {
    const { library: source } = await open(); await seed(source);
    const archive = await source.exportBackup(), { library: target, name } = await open();
    let entered, release;
    const started = new Promise(resolve => { entered = resolve; }), held = new Promise(resolve => { release = resolve; });
    const original = archive.arrayBuffer.bind(archive);
    archive.arrayBuffer = async () => { entered(); await held; return original(); };
    const restoring = target.restoreBackup(archive).then(() => null, cause => cause);
    await started;
    const newer = await requestResult(indexedDB.open(name, 2));
    newer.close(); release();
    await rejects(async () => { const cause = await restoring; if (cause) throw cause; }, "version changed");
    await rawDatabase(name, async db => equal(await requestResult(db.transaction("files").objectStore("files").count()), 0));
  });

  await isolated("version change aborts the active duplicate-verifying write transaction", async open => {
    const { library: source } = await open(); const entries = await seed(source);
    const archive = await source.exportBackup(), { library: target, name } = await open();
    const entry = entries.at(-1), file = await source.getFile(entry.id);
    await rawWrite(name, { ...entry, blob: new Blob([await file.arrayBuffer()]) });
    const original = Blob.prototype.arrayBuffer;
    let reads = 0, entered, release;
    const started = new Promise(resolve => { entered = resolve; }), held = new Promise(resolve => { release = resolve; });
    Blob.prototype.arrayBuffer = async function(...args) {
      // Four preflight file checks precede the duplicate check in the RW tx.
      // File.arrayBuffer also inherits this method, hence the archive read.
      if (++reads === 6) { entered(); await held; }
      return original.apply(this, args);
    };
    try {
      const restoring = target.restoreBackup(archive).then(() => null, cause => cause);
      await started;
      const newer = await requestResult(indexedDB.open(name, 2));
      newer.close(); release();
      await rejects(async () => { const cause = await restoring; if (cause) throw cause; }, "version changed");
      await rawDatabase(name, async db => {
        const records = await requestResult(db.transaction("files").objectStore("files").getAll());
        equal(records.map(({ blob, ...metadata }) => metadata), [entry]);
      });
    } finally { release(); Blob.prototype.arrayBuffer = original; }
  });
}

export default async function runBrowserFileBackupTests(test, equal, assert) {
  await runBrowserFileBackupCodecTests(test, equal, assert);
  await runBrowserFileBackupTransactionTests(test, equal, assert);
}
