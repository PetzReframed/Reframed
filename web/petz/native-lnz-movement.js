import { createNativeLnzInputStream } from "./native-lnz-texture-row.js";

// Selected-section bodies470f3c..47108b /4710ac..4711e1. No selection here.
// Move: count12904, 512*5 DWORDs at12908: ball,x,y,z,relative ball.
// Project: byte1b268, count1b26c, 512*3 DWORDs at1b270: ball,base,amount.
// Neither constructor46d9c0 nor Reset46e930 initializes these record bytes.
// Supply actual Int32Array contents, or sparse Arrays to represent unwritten
// cells; reads of holes fail. Consumers never allocate/clear record backing.
// Native loops have NO record limit: crossing the512-record region is an
// explicit unsupported boundary, checked only on reached memory accesses.
//
// Move XYZ use >>long, NOT >>int. Installed x86 MSVCIRT6c90 checks errno
// after writing; int6bc0 does not. Both reuse scanner6a40 and strtol.
// The identified x86 MSVCRT strtol clears errno at RVA32694, so successful
// conversions cannot inherit stale ERANGE. These DLL bodies are separately
// pinned in test_native_lnz_movement.py; they are NOT EXE code.
// Required when reached, synchronous, this=world:
// getNativeLnzParserLocale() -> "C".
// nextLine(section), also called with this=world, is the loader's433050.
const fail = name => { throw new Error(`Native LnZ movement requires ${name}.`); };
const signed = (value, name) => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail(name);
  return value;
};
function slot(lnz, field, index, capacity) {
  const values = lnz[field];
  if (!(values instanceof Int32Array) && !Array.isArray(values)) fail(`${field} record backing`);
  if (index < 0 || index >= capacity || index >= values.length) fail(`in-bounds ${field}[${index}]`);
  return values;
}
function cell(lnz, field, index, capacity) {
  return {
    get value() {
      return signed(slot(lnz, field, index, capacity)[index], `initialized ${field}[${index}] DWORD`);
    },
    set value(value) { slot(lnz, field, index, capacity)[index] = value; },
  };
}
function projectFlag(lnz, value) {
  if (lnz.field1b268 instanceof Uint8Array) {
    if (lnz.field1b268.length === 0) fail("nonempty field1b268 byte");
    lnz.field1b268[0] = value;
  } else lnz.field1b268 = value;
}

// Interpret only the token ALREADY consumed by the shared scanner, to retain
// strtol's otherwise-discarded ERANGE side effect. This is not another lexer.
function rangeError(stream, start) {
  while (start < stream.position && (stream.bytes[start] === 32
    || (stream.bytes[start] >= 9 && stream.bytes[start] <= 13))) start++;
  let token = String.fromCharCode(...stream.bytes.subarray(start, stream.position));
  if (token === "") return false;
  let sign = 1n;
  if (token[0] === "-" || token[0] === "+") {
    if (token[0] === "-") sign = -1n;
    token = token.slice(1);
  }
  if (token.length > 1 && token[0] === "0" && token[1] !== "x" && token[1] !== "X") token = `0o${token}`;
  const value = sign * BigInt(token);
  return value < -2147483648n || value > 2147483647n;
}

export function createNativeLnzMovement(world, { nextLine }) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  function line(section) {
    if (typeof nextLine !== "function") fail("nextLine");
    const result = nextLine.call(world, section);
    if (result && typeof result.then === "function") fail("synchronous nextLine");
    return result;
  }
  function streamFor(bytes) {
    if (call("getNativeLnzParserLocale") !== "C") fail("explicit C locale");
    return createNativeLnzInputStream(bytes);
  }
  function integer(stream, target, long = false) {
    const start = stream.position;
    stream.integer({
      set value(value) {
        target.value = value;
        if (long && rangeError(stream, start)) stream.state |= 2;
      },
    });
  }
  function loadMove(lnz, section) {
    lnz.field12904 = 0;
    for (let bytes = line(section); bytes !== null; bytes = line(section)) {
      const stream = streamFor(bytes);
      const offset = signed(lnz.field12904, "Move count") * 5;
      const at = word => cell(lnz, "field12908", offset + word, 512 * 5);
      try {
        integer(stream, at(0));
        stream.skipComma();
        for (let word = 1; word <= 3; word++) {
          integer(stream, at(word), true);
          stream.skipComma();
        }
        stream.whitespace();
        if (stream.state & 1) at(4).value = at(0).value;
        else integer(stream, at(4));
        lnz.field12904 = (signed(lnz.field12904, "Move count") + 1) | 0;
      } finally {
        stream.destroy();
      }
    }
  }
  function loadProjectBall(lnz, section) {
    projectFlag(lnz, 0);
    lnz.field1b26c = 0;
    for (let bytes = line(section); bytes !== null; bytes = line(section)) {
      const stream = streamFor(bytes);
      const offset = signed(lnz.field1b26c, "Project Ball count") * 3;
      try {
        for (let word = 0; word < 3; word++) {
          integer(stream, cell(lnz, "field1b270", offset + word, 512 * 3));
          if (word < 2) stream.skipComma();
        }
        lnz.field1b26c = (signed(lnz.field1b26c, "Project Ball count") + 1) | 0;
      } finally {
        stream.destroy();
      }
    }
    const count = signed(lnz.field1b26c, "Project Ball count");
    if (count <= 0) return;
    const base = signed(lnz.field8, "base ball count");
    for (let row = 0; row < count; row++) {
      if (cell(lnz, "field1b270", row * 3, 512 * 3).value >= base
        || cell(lnz, "field1b270", row * 3 + 1, 512 * 3).value >= base) {
        projectFlag(lnz, 1);
        break;
      }
    }
  }
  return { loadMove, loadProjectBall };
}
