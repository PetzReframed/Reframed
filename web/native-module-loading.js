//479470..479541 and path resolver479330..479463. The receiver and last two
// DWORD arguments are unused. Progress and path resolution independently read
// the live668a80 global; callbacks may change it between those reads.
// Platform services are synchronous and retain actual module identities:
// loadLibraryA(path), loadLibraryExA(path,null,2), getProcAddress(module,name),
// freeLibrary(module), existing getShlGlobals/updateInitGasGuage/error services.
// These services acquire imported resource modules in a browser implementation;
// this module does not execute DLLs or invent successful acquisition.
// resolve(name,destination) preserves native path concatenation, not URL/path
// normalization. Null destination requires the actual668930 static buffer via
// getNativeModulePathBuffer(). Writes stop at explicit supplied backing bounds.
// If freeLibrary mutates the original name to1023+ bytes,490050's unusual
// truncation needs getNativeModuleErrorParameterBuffer(): actual writable global
// backing. The final NUL is written at2045, not1022; intervening bytes survive.
const fail = name => { throw new Error(`Native module loading requires ${name}.`); };
const nil = value => value === null || value === 0;
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("live global record");
  return value;
};
function ansi(value) {
  if (typeof value === "string") {
    const text = value.split("\0", 1)[0];
    if ([...text].some(char => char.charCodeAt(0) > 255)) fail("ANSI path");
    return text;
  }
  if (!(value instanceof Uint8Array) || value.indexOf(0) < 0) fail("NUL-terminated ANSI path");
  return String.fromCharCode(...value.subarray(0, value.indexOf(0)));
}
const dword = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 0xffffffff) fail("DWORD flag");
  return value;
};

export function createNativeModuleLoading(world) {
  function call(name, ...args) {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  }
  function resolve(name, destination) {
    if (nil(pointer(destination))) destination = call("getNativeModulePathBuffer");
    if (!(destination instanceof Uint8Array)) fail("actual path buffer");
    const globals = pointer(call("getShlGlobals"));
    const base = nil(globals) ? "." : ansi(record(globals).field38) || ".";
    function copy(text, at = 0) {
      for (let i = 0; i <= text.length; i++) {
        if (at + i >= destination.length) fail("native path buffer access");
        destination[at + i] = i === text.length ? 0 : text.charCodeAt(i);
      }
    }
    copy(base);
    const source = ansi(name);
    if (source.startsWith(".")) copy(source.slice(1), base.length);
    else if (source.startsWith("\\")) copy(source, source.startsWith("\\\\") ? 0 : base.length);
    else if (source.length > 0 && source[1] === ":") copy(source);
    else { copy("\\", base.length); copy(source, base.length + 1); }
    return destination;
  }
  function load(_receiver, name, flag, _first, _second) {
    const globals = pointer(call("getShlGlobals"));
    if (!nil(globals)) call("updateInitGasGuage", globals);
    const path = ansi(resolve(name, new Uint8Array(260)));
    const dataOnly = (dword(flag) & 255) !== 0;
    const module = pointer(dataOnly ? call("loadLibraryExA", path, null, 2) : call("loadLibraryA", path));
    if (!nil(module) && !dataOnly && nil(pointer(call("getProcAddress", module, "GetDLLVersion")))) {
      call("freeLibrary", module);
      const state = record(call("getRawMemoryErrorState"));
      const parameter = ansi(name);
      if (parameter.length < 1023) state.parameter = parameter;
      else {
        const backing = call("getNativeModuleErrorParameterBuffer");
        if (!(backing instanceof Uint8Array)) fail("actual error-parameter backing");
        for (let i = 0; i < 1023; i++) {
          if (i >= backing.length) fail("error-parameter buffer access");
          backing[i] = parameter.charCodeAt(i);
        }
        if (backing.length <= 2045) fail("490050 truncation terminator backing");
        backing[2045] = 0;
        state.parameter = ansi(backing);
      }
      state.code = 10;
      call("reportRawMemoryDiagnostic", 0x63ac58, 0x6414cc, 0x2ea, 10);
      const live = record(call("getRawMemoryErrorState"));
      const error = new Error(`Native module load failed (${live.code}): ${live.parameter}`);
      error.nativeCode = error.code = dword(live.code); error.parameter = live.parameter;
      throw error;
    }
    return module;
  }
  return {load, resolve};
}
