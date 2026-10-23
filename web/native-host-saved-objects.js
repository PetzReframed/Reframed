// Host::Load4c15d0..4c18cf. The empty option path still constructs and
// retires the native zero-capacity vector. Nonempty saved-object loading is
// an explicit continuation boundary, never a successfully ignored toy list.
export function createNativeHostSavedObjects(world) {
  const fail = name => { throw new Error(`Native Host saved objects requires ${name}.`); };
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const result = world[name](...args);
    if (result?.then) fail(`synchronous ${name}`);
    return result;
  };
  function load(host) {
    const vector = { field0: call('allocateNativePetConstruction', 0), field4: 0, field8: 0 };
    try {
      if (host.flag8) {
        let name = '';
        for (const byte of host.field9) { if (!byte) break; name += String.fromCharCode(byte); }
        const cell = { field0: 0 };
        call('readNativeHostOption', host, `Host ${name}'s ListSize`, cell, 4, 3, 0);
        if (!Number.isInteger(cell.field0)) fail('signed saved-object count');
        if (cell.field0 > 0) {
          //4c1664 onward includes actual0x2b4 row growth, saved toy factories,
          //Host/Area RTTI and child virtual calls. The continuation owns those
          //operations and updates this same vector for normal/unwind retirement.
          call('loadNativeHostSavedObjectRows', host, vector, cell.field0);
        }
      }
    } catch (error) {
      if (Number.isInteger(error?.nativeCode) && vector.field0 !== null) {
        call('freeNativePetConstruction', vector.field0); vector.field0 = null;
      }
      throw error;
    }
    if (vector.field0 !== null) call('freeNativePetConstruction', vector.field0);
  }
  return { load };
}
