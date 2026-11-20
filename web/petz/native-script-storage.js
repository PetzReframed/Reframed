// Petz 5.exe SHA256 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only PeFile/capstone verification; spans through final RET, no alignment:
// 4ca750 (resize words), 181: b518e5431b271ee604a7889b923330df3421d8884685a221bab77a446afa35e0
// 481fb0 (resize actions), 196: f15a0b848fba6aced6ba6ba1a478d9065592c3d6c43bd48a73356a6e54fed0cc
// 481f90 (zero words), 17: 4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c
// 481f80 (clear words), 16: 09958bab908cdcd659b73066ca4a4b13a5b17ca57a8c642a81699b12392d6aae
// 482080 (copy actions), 51: 1c0f753670d571da3b779bc980adbfba8200c8a25fd067bccaf03805527838ed
// 406460 (clear length), 10: 599cf05ea479e2a4ab3495dfe1f0f128b7e0dd5cc97f51df2dcbad44d7fb88a2
// 4820c0 (initialize actions), 32: 2be1d424cf01b86aa092c6a920f81ddc3537293533226105d09c6102b0eff15e
// 49f220 (copy words), 40: e05fe99679e52adbed26a486997a389c82cff1ee10e45e5147f66cd78bd8cf72
// 48ad00 (free array), 30: 091ed9c8065fd0edceed3f65b440a4b468dfbc90429259642f4c276ffe9f07f2
// Pins: 4ca791=894608; 4ca79c=e84f98f9ff; 481fed=894608;
// 481ff4=c1e005; 4820a9=f3a5; 4820cb=c1e105; 48ad1b=c20800.
//
// Canonical pointers live ONLY in stackReset; count/capacity are execution
// field(base+4)/field(base+8). No backing allocation, slicing, or record cloning.
// allocateScriptStorage(actor, base, capacity, unsignedByteSize) -> array/null;
// freeScriptStorage(actor, capturedOldArray, liveCount) -> ignored.
// Both callbacks are synchronous and retain world as receiver. Free's native
// count argument is ignored: even a zero-length nonnull old allocation is freed.
// The native helper clears its LOCAL pointer, never the published new binding.
//
// Signed growth comparisons/doubling, wrapped byte counts, forward DWORD copies,
// packed signed halfwords, and native live count/pointer reloads are preserved.
// Shrink changes length only; clearWords zeroes length words without shortening.
// Empty memory loops do not inspect their arrays. Reached cells need backing
// slots/record objects; initialization writes fields without reading old values.
// Failures retain completed writes, including capacity before allocation and
// pointer publication before initialization/copy/free. No rollback or defaults.
// Walks are bounded to 1,048,576 DWORDs, failing after that completed prefix.
// Resize/clearWords return base (native this); other helpers return undefined.
export function createNativeScriptStorage(actor, world) {
  const bindings = {
    0x33a0: "normalActions", 0x33ac: "specialActions", 0x33b8: "baseActions",
    0x33c8: "transitions", 0x33d4: "downloadActionIndices", 0x33e0: "downloadOffsets",
  };
  const fail = text => { throw new Error(`Native script storage requires ${text}.`); };
  const integer = (value, name, low = -2147483648, high = 4294967295) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(`${name} in ${low}..${high}`);
    return value;
  };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const binding = base => {
    integer(base, "vector base");
    if (!Object.hasOwn(bindings, base)) fail("known vector base");
    return bindings[base];
  };
  const state = () => object(actor?.execution, "actor.execution");
  const data = () => object(actor?.stackReset, "actor.stackReset");
  const key = address => `field${address.toString(16)}`;
  const read = address => integer(state()[key(address)], key(address)) | 0;
  const write = (address, value) => { state()[key(address)] = value; };
  const pointerValue = value => {
    if (value !== null && !Array.isArray(value)) fail("allocated array or explicit null pointer");
    return value;
  };
  function pointer(base) {
    return pointerValue(data()[binding(base)]);
  }
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const slot = (array, index) => {
    if (!Array.isArray(array)) fail("allocated backing array");
    integer(index, "backing index", 0, array.length - 1);
    return index;
  };
  const budget = i => {
    if (i >= 1048576) fail("bounded memory walk (1048576 DWORDs)");
  };
  const fields = ["field0", "field4", "field8", "fieldc", "field10", null, null, "field1c"];
  const action = (array, word) => object(array[slot(array, Math.floor(word / 8))], "action record");
  const readActionWord = (array, word) => {
    const record = action(array, word), index = word % 8;
    if (fields[index]) return integer(record[fields[index]], `action.${fields[index]}`) | 0;
    const low = index === 5 ? "field14" : "field18", high = index === 5 ? "field16" : "field1a";
    const lo = integer(record[low], `action.${low}`, -32768, 32767);
    const hi = integer(record[high], `action.${high}`, -32768, 32767);
    return (lo & 65535) | (hi << 16);
  };
  const writeActionWord = (array, word, value) => {
    const record = action(array, word), index = word % 8;
    if (fields[index]) record[fields[index]] = value;
    else {
      const low = index === 5 ? "field14" : "field18", high = index === 5 ? "field16" : "field1a";
      record[low] = (value << 16) >> 16;
      record[high] = value >> 16;
    }
  };
  function zero(array, count, start = 0, actions = false) {
    for (let i = 0; i < count; i++) {
      budget(i);
      if (actions) writeActionWord(array, start + i, 0);
      else array[slot(array, start + i)] = 0;
    }
  }
  function zeroWords(array, count) {
    zero(array, integer(count, "word count") >>> 0);
  }
  function clearWords(base) {
    binding(base);
    const count = read(base + 4) >>> 0;
    if (count) zeroWords(pointer(base), count);
    return base;
  }
  function clearLength(base) {
    binding(base);
    write(base + 4, 0);
  }
  function copyActions(dest, source, count) {
    count = integer(count, "action count") | 0;
    for (let i = 0; i < count * 8; i++) {
      budget(i);
      const value = readActionWord(source, i);
      writeActionWord(dest, i, value);
    }
  }
  function copyWords(dest, source, count) {
    for (let i = 0; i < count; i++) {
      budget(i);
      const value = integer(source[slot(source, i)], "source word") | 0;
      dest[slot(dest, i)] = value;
    }
  }
  function resize(base, count, actions) {
    const name = binding(base);
    count = integer(count, "requested count") | 0;
    const capacity = read(base + 8);
    if (capacity < count) {
      const grown = Math.max(1, (capacity * 2) | 0, count);
      const old = pointer(base);
      write(base + 8, grown);
      const allocated = pointerValue(call("allocateScriptStorage", base, grown, (grown * (actions ? 32 : 4)) >>> 0));
      const length = read(base + 4);
      data()[name] = allocated;
      if (actions) zero(allocated, (length << 5) >>> 2, 0, true);
      else zeroWords(allocated, length);
      const copiedLength = read(base + 4), current = pointer(base);
      if (actions) copyActions(current, old, copiedLength);
      else copyWords(current, old, copiedLength);
      const freedLength = read(base + 4);
      if (old !== null) call("freeScriptStorage", old, freedLength);
    }
    const length = read(base + 4);
    if (length < count) {
      const current = pointer(base);
      const start = actions ? (length << 5) >>> 2 : ((length * 4) >>> 0) / 4;
      const words = actions ? ((count - length) << 5) >>> 2 : (count - length) >>> 0;
      zero(current, words, start, actions);
    }
    write(base + 4, count);
    return base;
  }
  return {
    pointer, resizeWords: (base, count) => resize(base, count, false),
    zeroWords, clearWords, resizeActions: (base, count) => resize(base, count, true),
    copyActions, copyWords, clearLength,
  };
}
