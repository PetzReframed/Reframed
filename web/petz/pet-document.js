import { inspectPetAppearance, PET_INSPECTION_MAX_BYTES } from "./pet-save.js";
import { inspectBreedFile, BREED_INSPECTION_MAX_BYTES } from "./breed-file.js";

export const DOCUMENT_HISTORY_MAX_BYTES = 64 * 1024 * 1024;
export const DOCUMENT_HISTORY_MAX_STEPS = 256;

function equalBytes(left, right) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function stepBytes(step) {
  return step.before.length + step.after.length;
}

export class PetDocument {
  #format;
  #original;
  #current;
  #revision = 0;
  #undo = [];
  #redo = [];
  #historyBytes = 0;
  #byteLimit;
  #stepLimit;
  #discardedUndoCount = 0;
  #dirty = false;
  #inspection;

  // options.inspection: a pet file's inspection options (pet-save.js inspectPetAppearance), used for every version.
  constructor(format, bytes, options = {}) {
    if (!["pet", "breed"].includes(format)) throw new Error("Document format must be pet or breed.");
    if (!options || typeof options !== "object" || Array.isArray(options) ||
        Object.keys(options).some(key => !["historyByteLimit", "historyStepLimit", "inspection"].includes(key))) {
      throw new Error("Document options must specify only historyByteLimit, historyStepLimit and inspection.");
    }
    const { historyByteLimit = DOCUMENT_HISTORY_MAX_BYTES, historyStepLimit = DOCUMENT_HISTORY_MAX_STEPS, inspection = {} } = options;
    if (!inspection || typeof inspection !== "object" || Array.isArray(inspection) || (format !== "pet" && Object.keys(inspection).length)) {
      throw new Error("Document inspection options are an object, for a pet file only.");
    }
    this.#inspection = Object.freeze({ ...inspection });
    if (!Number.isSafeInteger(historyByteLimit) || historyByteLimit < 0 || historyByteLimit > DOCUMENT_HISTORY_MAX_BYTES ||
        !Number.isSafeInteger(historyStepLimit) || historyStepLimit < 0 || historyStepLimit > DOCUMENT_HISTORY_MAX_STEPS) {
      throw new Error("Document history limits must be nonnegative integers within the supported budgets.");
    }
    this.#format = format;
    this.#byteLimit = historyByteLimit;
    this.#stepLimit = historyStepLimit;
    this.#original = this.#validatedCopy(bytes);
    this.#current = this.#original;
  }

  #validatedCopy(bytes) {
    const limit = this.#format === "pet" ? PET_INSPECTION_MAX_BYTES : BREED_INSPECTION_MAX_BYTES;
    if (!(bytes instanceof Uint8Array) || bytes.length > limit) {
      throw new Error("Document requires a byte array within its format's file-size limit.");
    }
    const copy = new Uint8Array(bytes);
    this.#validate(copy);
    return copy;
  }

  #validate(bytes) {
    if (this.#format === "pet") inspectPetAppearance(bytes, this.#inspection);
    else inspectBreedFile(bytes);
  }

  #checkRevision(revision) {
    if (!Number.isSafeInteger(revision) || revision !== this.#revision) {
      throw new Error("Stale document revision; read a fresh snapshot before changing the document.");
    }
    if (revision === Number.MAX_SAFE_INTEGER) throw new Error("Document revision limit reached.");
  }

  get state() {
    return {
      format: this.#format, revision: this.#revision, dirty: this.#dirty,
      fileBytes: this.#current.length, originalBytes: this.#original.length,
      undoCount: this.#undo.length, redoCount: this.#redo.length, historyBytes: this.#historyBytes,
      historyByteLimit: this.#byteLimit, historyStepLimit: this.#stepLimit,
      discardedUndoCount: this.#discardedUndoCount,
      undoLabel: this.#undo.at(-1)?.label ?? null, redoLabel: this.#redo.at(-1)?.label ?? null,
    };
  }

  snapshot() {
    return { revision: this.#revision, bytes: new Uint8Array(this.#current) };
  }

  originalBytes() {
    return new Uint8Array(this.#original);
  }

  commit(revision, bytes, label) {
    this.#checkRevision(revision);
    if (typeof label !== "string" || !label.trim() || label.length > 200 || label.includes("\0")) {
      throw new Error("Document edit label must contain 1 to 200 characters without NUL.");
    }
    const next = this.#validatedCopy(bytes);
    let start = 0;
    while (start < this.#current.length && start < next.length && this.#current[start] === next[start]) start++;
    if (start === this.#current.length && start === next.length) {
      return { state: this.state, changed: false, discardedUndoCount: 0, discardedRedoCount: 0 };
    }
    let oldEnd = this.#current.length, newEnd = next.length;
    while (oldEnd > start && newEnd > start && this.#current[oldEnd - 1] === next[newEnd - 1]) {
      oldEnd--; newEnd--;
    }
    const cost = oldEnd - start + newEnd - start;
    const discardedRedoCount = this.#redo.length;
    let historyBytes = this.#historyBytes - this.#redo.reduce((sum, step) => sum + stepBytes(step), 0);
    let undo, discardedUndoCount = 0;
    if (cost > this.#byteLimit || this.#stepLimit === 0) {
      discardedUndoCount = this.#undo.length + 1;
      undo = [];
      historyBytes = 0;
    } else {
      const step = { offset: start, before: this.#current.slice(start, oldEnd), after: next.slice(start, newEnd), label };
      undo = [...this.#undo, step];
      historyBytes += cost;
      while (historyBytes > this.#byteLimit || undo.length > this.#stepLimit) {
        historyBytes -= stepBytes(undo.shift());
        discardedUndoCount++;
      }
    }
    const dirty = !equalBytes(next, this.#original);
    this.#current = next;
    this.#undo = undo;
    this.#redo = [];
    this.#historyBytes = historyBytes;
    this.#discardedUndoCount += discardedUndoCount;
    this.#dirty = dirty;
    this.#revision++;
    return { state: this.state, changed: true, discardedUndoCount, discardedRedoCount };
  }

  #move(revision, undoing) {
    this.#checkRevision(revision);
    const from = undoing ? this.#undo : this.#redo, to = undoing ? this.#redo : this.#undo;
    const step = from.at(-1);
    if (!step) throw new Error(undoing ? "No undo step remains." : "No redo step remains.");
    const removed = undoing ? step.after : step.before, inserted = undoing ? step.before : step.after;
    if (!equalBytes(this.#current.subarray(step.offset, step.offset + removed.length), removed)) {
      throw new Error("Document history no longer matches the current bytes.");
    }
    const next = new Uint8Array(this.#current.length - removed.length + inserted.length);
    next.set(this.#current.subarray(0, step.offset));
    next.set(inserted, step.offset);
    next.set(this.#current.subarray(step.offset + removed.length), step.offset + inserted.length);
    this.#validate(next);
    const dirty = !equalBytes(next, this.#original), destination = [...to, step];
    if (undoing) {
      this.#undo = from.slice(0, -1);
      this.#redo = destination;
    } else {
      this.#redo = from.slice(0, -1);
      this.#undo = destination;
    }
    this.#current = next;
    this.#dirty = dirty;
    this.#revision++;
    return this.state;
  }

  undo(revision) {
    return this.#move(revision, true);
  }

  redo(revision) {
    return this.#move(revision, false);
  }

  clearHistory(revision) {
    this.#checkRevision(revision);
    this.#undo = [];
    this.#redo = [];
    this.#historyBytes = 0;
    this.#revision++;
    return this.state;
  }

  reset(revision) {
    this.#checkRevision(revision);
    this.#undo = [];
    this.#redo = [];
    this.#historyBytes = 0;
    this.#current = this.#original;
    this.#dirty = false;
    this.#revision++;
    return this.state;
  }
}
