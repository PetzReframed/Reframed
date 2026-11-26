import { inspectPetAppearance, PET_INSPECTION_MAX_BYTES } from "./pet-save.js";
import { inspectBreedFile, BREED_INSPECTION_MAX_BYTES } from "./breed-file.js";
import { encodeFileBackup, decodeFileBackup, FILE_BACKUP_LIMITS,
  FILE_BACKUP_FORMAT, FILE_BACKUP_VERSION } from "../shared/browser-file-backup.js";

const STORE = "files";
const ID = /^[0-9a-f]{64}$/;

function kindForName(name) {
  const kind = typeof name === "string" && /\.(pet|cat|dog)$/i.exec(name)?.[1].toLowerCase();
  if (!kind) throw new Error("Choose a .pet, .cat or .dog file.");
  return kind;
}

function limitFor(kind) {
  return kind === "pet" ? PET_INSPECTION_MAX_BYTES : BREED_INSPECTION_MAX_BYTES;
}

function inspect(bytes, kind) {
  if (kind === "pet") inspectPetAppearance(bytes);
  else inspectBreedFile(bytes);
}

async function digest(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    value => value.toString(16).padStart(2, "0")).join("");
}

function entryFor(record) {
  if (!record || typeof record !== "object" || typeof record.id !== "string" || !ID.test(record.id) ||
      !["pet", "cat", "dog"].includes(record.kind) ||
      typeof record.name !== "string" || /\.(pet|cat|dog)$/i.exec(record.name)?.[1].toLowerCase() !== record.kind ||
      !Number.isSafeInteger(record.size) || record.size <= 0 || record.size > limitFor(record.kind) ||
      typeof record.importedAt !== "string" || !Number.isFinite(Date.parse(record.importedAt)) ||
      new Date(record.importedAt).toISOString() !== record.importedAt ||
      !(record.blob instanceof Blob) || record.blob.size !== record.size) {
    throw new Error("Malformed browser file library record.");
  }
  const { id, name, kind, size, importedAt } = record;
  return { id, name, kind, size, importedAt };
}

async function verifiedRecord(record, id, budget=null) {
  const entry = entryFor(record);
  if (entry.id !== id) throw new Error("Browser file library record identity mismatch.");
  if(budget)budget.reserve(entry.size);
  const bytes = new Uint8Array(await record.blob.arrayBuffer());
  if (await digest(bytes) !== id) throw new Error("Browser file library content digest mismatch.");
  inspect(bytes, entry.kind);
  return {entry, bytes};
}

function checkId(id) {
  if (typeof id !== "string" || !ID.test(id)) throw new Error("Invalid browser file library ID.");
}

function backupEntry(record) {
  const entry = entryFor(record);
  if (new TextEncoder().encode(entry.name).length > FILE_BACKUP_LIMITS.nameBytes) {
    throw new Error("Browser file library backup filename size limit exceeded.");
  }
  return entry;
}

function exactKeys(value, keys) {
  return value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).sort().join(",") === keys.sort().join(",");
}

export async function openBrowserFileLibrary({ name = "petz-online.file-library.v1" } = {}) {
  if (typeof name !== "string" || !name) throw new Error("A browser file library database name is required.");
  if (!globalThis.indexedDB || !globalThis.crypto?.subtle) {
    throw new Error("Browser file library requires IndexedDB and secure-context SHA-256 support.");
  }
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    let failed = false;
    const fail = error => { failed = true; reject(error); };
    request.onblocked = () => fail(new Error("Browser file library opening is blocked by another tab; close it and retry."));
    request.onerror = () => fail(request.error || new Error("Could not open browser file library."));
    request.onupgradeneeded = () => {
      if (failed) { request.transaction.abort(); return; }
      request.result.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => {
      if (failed) request.result.close();
      else resolve(request.result);
    };
  });
  let unavailable;
  const transactions = new Set();
  function closeWith(error) {
    unavailable ||= error;
    for (const tx of transactions) {
      try { tx.abort(); }
      catch (cause) { if (cause.name !== "InvalidStateError") throw cause; }
    }
    db.close();
  }
  db.onversionchange = () => {
    closeWith(new Error("Browser file library version changed in another tab; reopen the library."));
  };
  db.onclose = () => {
    unavailable ||= new Error("Browser file library connection closed unexpectedly; reopen the library.");
  };
  try {
    if (db.objectStoreNames.length !== 1 || !db.objectStoreNames.contains(STORE)) {
      throw new Error("Unsupported browser file library schema.");
    }
    const store = db.transaction(STORE).objectStore(STORE);
    if (store.keyPath !== "id" || store.autoIncrement) throw new Error("Unsupported browser file library schema.");
  } catch (cause) {
    db.close();
    throw cause;
  }

  function ready() {
    if (unavailable) throw unavailable;
  }
  function transaction(mode, work) {
    return new Promise((resolve, reject) => {
      ready();
      const tx = db.transaction(STORE, mode);
      transactions.add(tx);
      let result, failure;
      tx.oncomplete = () => {
        transactions.delete(tx);
        unavailable ? reject(unavailable) : resolve(result);
      };
      tx.onerror = event => {
        const cause = event.target.error;
        if (!failure || (failure.name === "AbortError" && cause?.name !== "AbortError")) failure = cause;
      };
      tx.onabort = () => {
        transactions.delete(tx);
        // Aborted pending requests are consequences, not the initiating cause.
        // Preserve real write errors, then explicit close/version-change context.
        const cause = [failure, tx.error].find(error => error && error.name !== "AbortError");
        reject(cause || unavailable || failure || tx.error || new Error("Browser file library transaction aborted."));
      };
      const fail = cause => {
        failure = cause;
        tx.abort();
      };
      const observe = (request, handler) => {
        request.onsuccess = () => {
          try { handler(request.result); } catch (cause) { fail(cause); }
        };
      };
      try { work(tx.objectStore(STORE), value => { result = value; }, observe); }
      catch (cause) { fail(cause); }
    });
  }
  function find(id, mode, work) {
    checkId(id);
    return transaction(mode, (store, done, observe) => {
      observe(store.get(id), record => {
        if (record === undefined) throw new Error("Browser file library entry not found.");
        work(record, store, done);
      });
    });
  }

  async function read(id, budget) {
    const record = await find(id, "readonly", (value, store, done) => done(value));
    return verifiedRecord(record, id, budget);
  }
  async function importBlob(blob, name, keepSnapshot = false) {
    const kind = kindForName(name);
    if (!blob.size || blob.size > limitFor(kind)) {
      throw new Error(`Browser file library ${kind} imports require a nonempty file of at most ${kind === "pet" ? 16 : 64} MiB.`);
    }
    const bytes = new Uint8Array(await blob.arrayBuffer());
    inspect(bytes, kind);
    const id = await digest(bytes);
    const importedAt = new Date().toISOString();
    const saved = await transaction("readwrite", (store, done, observe) => {
      observe(store.get(id), existing => {
        if (existing !== undefined) {
          entryFor(existing);
          done({ record: existing, duplicate: true });
        } else {
          const record = { id, name, kind, size: bytes.length, importedAt, blob: keepSnapshot ? blob : new Blob([bytes]) };
          store.add(record);
          done({ record, duplicate: false });
        }
      });
    });
    if (saved.duplicate) await verifiedRecord(saved.record, id);
    return { entry: entryFor(saved.record), duplicate: saved.duplicate };
  }
  return {
    async listFiles() {
      return transaction("readonly", (store, done, observe) => {
        observe(store.getAll(), records => done(records.map(entryFor)));
      });
    },
    async importFile(file) {
      ready();
      if (!(file instanceof File)) throw new Error("Browser file library import requires a File.");
      return importBlob(file, file.name);
    },
    async importBytes(name, bytes) {
      ready();
      // Capture caller-owned bytes before awaiting verification, then persist that same snapshot.
      return importBlob(new Blob([bytes]), name, true);
    },
    async getFile(id, {budget=null}={}) {
      const {entry, bytes} = await read(id, budget);
      return new File([bytes], entry.name, { lastModified: Date.parse(entry.importedAt) });
    },
    async getFileBytes(id, {budget=null}={}) {
      return (await read(id, budget)).bytes;
    },
    async exportBackup() {
      const records = await transaction("readonly", (store, done, observe) => {
        const records = [];
        let total = 0;
        observe(store.openCursor(), function collect(cursor) {
          if (!cursor) { done(records); return; }
          const record = cursor.value, entry = backupEntry(record);
          total += entry.size;
          if (records.length >= FILE_BACKUP_LIMITS.files || total > FILE_BACKUP_LIMITS.fileBytes) {
            throw new Error("Browser file library backup resource limit exceeded.");
          }
          records.push(record);
          cursor.continue();
        });
      });
      const files = [], entries = [];
      for (const record of records) {
        const {entry, bytes} = await verifiedRecord(record, record.id);
        entries.push(entry);
        files.push({ id: record.id, bytes });
      }
      ready();
      return encodeFileBackup({ format: FILE_BACKUP_FORMAT, version: FILE_BACKUP_VERSION, files: entries }, files);
    },
    async restoreBackup(file) {
      ready();
      const { manifest, files } = await decodeFileBackup(file);
      if (!exactKeys(manifest, ["format", "version", "files"]) ||
          manifest.format !== FILE_BACKUP_FORMAT || manifest.version !== FILE_BACKUP_VERSION ||
          !Array.isArray(manifest.files) || manifest.files.length > FILE_BACKUP_LIMITS.files) {
        throw new Error("Unsupported or malformed browser file library backup manifest.");
      }
      const records = [], seen = new Set();
      for (const entry of manifest.files) {
        if (!exactKeys(entry, ["id", "name", "kind", "size", "importedAt"]) ||
            seen.has(entry.id) || !files.has(entry.id)) {
          throw new Error("Browser file library backup has duplicate, missing or malformed file entries.");
        }
        seen.add(entry.id);
        const record = { ...entry, blob: new Blob([files.get(entry.id)]) };
        backupEntry(record);
        await verifiedRecord(record, entry.id);
        records.push(record);
      }
      if (files.size !== seen.size) throw new Error("Browser file library backup has extra file entries.");
      return transaction("readwrite", (store, done, observe) => {
        let index = 0, imported = 0, duplicates = 0;
        function next() {
          if (index === records.length) { done({ imported, duplicates, total: records.length }); return; }
          const record = records[index++];
          observe(store.get(record.id), existing => {
            if (existing === undefined) {
              store.add(record);
              imported++;
              next();
              return;
            }
            // SHA verification is asynchronous. Keep this one write transaction
            // alive with reads so other tabs cannot change a checked duplicate
            // before commit. Any validation/write failure rolls everything back.
            let settled = false, failure;
            verifiedRecord(existing, record.id).then(({bytes: stored}) => {
              const incoming = files.get(record.id);
              if (stored.length !== incoming.length || stored.some((byte, offset) => byte !== incoming[offset])) {
                throw new Error("Browser file library backup content identity collision.");
              }
            }).then(() => { settled = true; },
              cause => { failure = cause; settled = true; });
            function wait() {
              observe(store.count(), () => {
                if (!settled) { wait(); return; }
                if (failure) throw failure;
                duplicates++;
                next();
              });
            }
            wait();
          });
        }
        next();
      });
    },
    async deleteFile(id) {
      await find(id, "readwrite", (record, store) => { store.delete(id); });
    },
    close() {
      closeWith(new Error("Browser file library is closed; reopen the library."));
    },
  };
}
