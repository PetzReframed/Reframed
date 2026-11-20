// producer46dfc0 uses MSVCIRT's old istrstream, NOT modern std::istream.
// The reached DLL implementation is pinned in test_native_lnz_texture_row.py:
// ios5960/istream5e20 set skipws with NO basefield (base autodetection);
// int6bc0 -> scanner6a40 -> MSVCRT strtol, with a 15-byte token limit.
// These RVAs belong to the separately identified installed x86 MSVCIRT DLL,
// not Petz 5.exe. Other runtime implementations are not silently substituted.
//
// getNativeLnzTextureLocale() must explicitly return "C". Other locales need
// the existing whole-row override; Unicode/JS whitespace and case conversion
// are not equivalents to CRT byte classification and _strnicmp.
// read(line,row,stack={}) retains row.stream until destroy(row), like the producer's
// istrstream/ios lifetime. stream.state uses eof=1, fail=2, bad=4.
// A load activation shares stack.path/mode across rows: failed ipfx leaves
// those native local cells untouched. A new load starts with an empty stack.
// Unwritten path/mode stack cells and an overflowing 260-byte path buffer
// cannot be represented by invented defaults: those cases are boundaries.
const fail = name => { throw new Error(`Native LnZ texture row requires ${name}.`); };
const space = byte => byte === 32 || (byte >= 9 && byte <= 13);
const digit = byte => byte >= 48 && byte <= 57;
const hexDigit = byte => digit(byte) || (byte >= 65 && byte <= 70) || (byte >= 97 && byte <= 102);
const lower = byte => byte >= 65 && byte <= 90 ? byte + 32 : byte;

// Shared by texture rows,433dd0 pairs and Thin/Fat; callers verify the C locale.
export function createNativeLnzInputStream(line) {
  if (!(line instanceof Uint8Array) || line.indexOf(0) < 0) fail("NUL-terminated line bytes");
  const stream = {
    bytes: line.subarray(0, line.indexOf(0)), position: 0, state: 0,
    istrstreamDestroyed: false, iosDestroyed: false,
  };
  const peek = () => {
    if (stream.bytes === null) fail("live istrstream/ios");
    return stream.position === stream.bytes.length ? -1 : stream.bytes[stream.position];
  };
  // ws61b0 runs even on an already-failed stream; ipfx6220 does not.
  function ws() {
    while (space(peek())) stream.position++;
    if (peek() === -1) stream.state |= 1;
  }
  function prefix() {
    if (stream.bytes === null) fail("live istrstream/ios");
    if (stream.state === 0) ws();
    if (stream.state !== 0) { stream.state |= 2; return false; }
    return true;
  }
  function integer(target, field = "value") {
    if (!prefix()) return;
    const start = stream.position;
    let base = 0, signLength = 1, digits = 0, token = [];
    while (token.length < 15) {
      const byte = peek(), count = token.length;
      if (byte === -1) { stream.state |= 1; break; }
      if (count === 0 && (byte === 43 || byte === 45)) {
        signLength++;
      } else if (count === signLength && token[count - 1] === 48 && (byte === 120 || byte === 88)) {
        base = 16; digits = 0;
      } else {
        if (count === signLength && token[count - 1] === 48 && base === 0) base = 8;
        if (!(base === 16 ? hexDigit(byte) : digit(byte)) || (base === 8 && byte > 55)) break;
        digits++;
      }
      token.push(byte);
      stream.position++;
    }
    if (!digits) {
      stream.state |= 2;
      // scanner6b5c puts every consumed sign/prefix byte back and clears EOF.
      if (token.length) { stream.position = start; stream.state &= ~1; }
      token = [];
    }
    // int6bc0 writes strtol's result even when scanner6a40 sets failbit;
    // only a failed initial ipfx leaves the destination unchanged.
    let negative = false, index = 0;
    if (token[0] === 43 || token[0] === 45) { negative = token[0] === 45; index++; }
    if (base === 16 && token[index] === 48 && (token[index + 1] === 120 || token[index + 1] === 88)) index += 2;
    if (base === 0) base = 10;
    let value = 0n;
    for (; index < token.length; index++) {
      const byte = lower(token[index]), valueDigit = byte <= 57 ? byte - 48 : byte - 87;
      value = value * BigInt(base) + BigInt(valueDigit);
    }
    if (negative) value = -value;
    target[field] = Number(value < -2147483648n ? -2147483648n : value > 2147483647n ? 2147483647n : value);
  }
  function skipComma() {
    ws();
    // 42aea0: failed char extraction retains a stack byte, but putback6340
    // does nothing on a failed stream. Only a successful extraction moves it.
    if (!(stream.state & 1) && prefix()) {
      const character = peek();
      stream.position++;
      if (character !== 44) stream.position--;
    }
    return stream;
  }
  return Object.assign(stream, {
    peek, prefix, integer, skipComma, whitespace: ws,
    destroy() {
      if (stream.bytes === null) fail("live istrstream/ios");
      stream.bytes = null;
      stream.istrstreamDestroyed = true;
      stream.iosDestroyed = true;
    },
  });
}

export function createNativeLnzTextureRows(world) {
  const live = new WeakSet();
  function destroy(row) {
    if (!live.delete(row)) fail("live istrstream/ios row");
    row.stream.destroy();
  }
  function read(line, row, stack = {}) {
    if (!(line instanceof Uint8Array) || line.indexOf(0) < 0) fail("NUL-terminated line bytes");
    if (!row || typeof row !== "object" || live.has(row)) fail("unconstructed row");
    if (typeof world?.getNativeLnzTextureLocale !== "function") fail("getNativeLnzTextureLocale");
    const locale = world.getNativeLnzTextureLocale.call(world);
    if (locale && typeof locale.then === "function") fail("synchronous getNativeLnzTextureLocale");
    if (locale !== "C") fail("explicit C locale or readNativeLnzTextureRow override");
    const stream = row.stream = createNativeLnzInputStream(line);
    const { peek, prefix, integer, whitespace: ws } = stream;
    live.add(row);
    try {
      row.width = 256; row.height = 256;
      row.path = stack.path; row.mode = stack.mode;
      if (prefix()) {
        const start = stream.position;
        while (peek() !== -1 && !space(peek())) stream.position++;
        const length = stream.position - start;
        if (length >= 260) fail("path shorter than the native 260-byte stack buffer");
        row.path = new Uint8Array(length + 1);
        row.path.set(stream.bytes.subarray(start, stream.position));
        if (peek() === -1) stream.state |= 1;
      }
      integer(row, "mode");
      stack.path = row.path; stack.mode = row.mode;
      if (row.path === undefined) fail("initialized native path stack bytes");
      row.end = lower(row.path[0]) === 101 && lower(row.path[1]) === 110 && lower(row.path[2]) === 100;
      if (!row.end) {
        if (row.mode === undefined) fail("initialized native mode stack DWORD");
        ws();
        if (!(stream.state & 1)) {
          integer(row, "width");
          stream.skipComma();
          integer(row, "height");
        }
      }
    } catch (error) {
      destroy(row);
      throw error;
    }
  }
  return { read, destroy };
}
