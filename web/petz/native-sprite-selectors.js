// Original read-only Petz 5.exe (8679424 bytes), SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// PeFile/Capstone x86 full bodies [start,end), excluding alignment:
// 4b6950..4b6af9 (425): f075091ad436e852b2c1ba26f0a08e2ef625e942603d8c81253c8d32aff027ee
// 4b8f80..4b91e4 (612): 843cfa21203240861f184e9cb6d092a45297261e13195e08e2be29f45858978c
// Selector jump table 4b6afc: 4b6ae4,4b6a11,4b6a22,4b6a7e.
// Pins: 4b699b=8b1560a86600 (capture count FIRST);
// 4b69a8=8b3d5ca86600 (capture array only for count>0);
// 4b69b2=6639b594360000 (word compare); 4b69d9=8b0487 (reload slot);
// 4b6a87=ff9224040000 (virtual424); 4b8fc7=ff9020040000 (virtual420);
// 4b8fbe=6aff (always -1, incoming EChrz unused);
// 4b8fe1=ff5210; 4b8fe8=8b86dc3c0000 (preferred reload);
// 4b904c=ff9238010000; 4b905a=8b442410 (live count after busy);
// 4b9153=8b4c240c (live array after nonbusy);
// 4b91b4=ff5208 (element destructor(0)); 4b91c6=e815aefaff (free).
//
// All callbacks are synchronous, world receiver retained, actor first:
// allocateScriptTemporaryReference(actor,purpose) -> stable reference ID;
// readScriptReference(actor,id) -> sprite key|null;
// assignScriptReference(actor,id,key|null): skip same; detach, store, attach
// to target+130+*(*(target+130)+4), using actual shared reference links;
// releaseScriptTemporaryReference(actor,id,destruct): destruct=true performs
// native detach/destruction, then removes the ephemeral record. false merely
// retires the unlinked generic local on branches with NO native destructor.
// allocateScriptCandidateArray(actor) -> live {entries:[referenceIDs]|null,count}.
// It represents PetzAlloc(0), including a possible nonnull zero-sized buffer.
// enumerateSuitablePetCandidates(actor,array,-1) -> bool (virtual420); supplies
// explicit ordered candidates as REAL constructed, assigned smart references.
// freeScriptCandidateArray(actor,array,clearPointer): free the CURRENT buffer;
// clearPointer=true is 406510's preferred-path pointer zeroing. The factory
// destroys captured count elements in forward order before this callback.
// getOtherSuitablePet(actor,outReferenceID,-1) -> bool is virtual424; bind to
// this factory's helper for the verified CharacterSprite implementation.
// isScriptSpritePet(actor,key) -> bool (virtual10);
// isScriptSpriteBusy(actor,key) -> bool (virtual138);
// getCursorSprite(actor), getCaseSprite(actor) -> key|null (raw singleton);
// getScriptSpriteRegistry(actor) -> live {entries:[keys],count};
// getScriptSprite(actor,key) -> live {field3694} (signed i32/unsigned WORD).
// actor.execution.field3cdc is the preferred key|null, never an actor object.
// Keys/IDs are nonempty strings. No ownership callback may be a no-op shim.
// Whole crowd enumeration, alternative virtual implementations and native SEH
// are boundaries, not inferred scene behavior. JS projection errors unwind
// already acquired temporaries; no native access-violation recovery is claimed.
export function createNativeSpriteSelectors(actor, world) {
  const fail = message => { throw new Error(`Native sprite selectors ${message}.`); };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const signed = (value, name) => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) {
      fail(`requires signed i32 ${name}`);
    }
    return value;
  };
  const key = value => {
    if (typeof value !== "string" || !value.length) fail("requires stable string key");
    return value;
  };
  const sprite = value => value === null ? null : key(value);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const boolean = value => {
    if (value === true || value === false) return value;
    if (Number.isInteger(value) && value >= 0 && value <= 255) return value !== 0;
    fail("requires native boolean byte");
  };
  const allocate = purpose => key(call("allocateScriptTemporaryReference", purpose));
  const read = id => sprite(call("readScriptReference", key(id)));
  const assign = (id, target) => call("assignScriptReference", key(id), sprite(target));
  const release = (id, destruct = true) => call("releaseScriptTemporaryReference", id, destruct);
  const entries = value => {
    if (!Array.isArray(value)) fail("requires backed array entries");
    return value;
  };
  const count = array => {
    const value = signed(array.count, "candidate count");
    if (value < 0) fail("requires nonnegative candidate destruction count");
    return value;
  };
  const destroyArray = (array, clearPointer) => {
    const length = count(array), captured = array.entries;
    for (let i = 0; i < length; i++) release(key(entries(captured)[i]));
    if (array.entries !== null) call("freeScriptCandidateArray", array, clearPointer);
  };
  const preferred = () => sprite(record(actor?.execution, "actor.execution").field3cdc);

  function getOtherSuitablePet(outReferenceID, chrz) {
    key(outReferenceID);
    // EChrz is not read anywhere in this native body.
    const array = record(call("allocateScriptCandidateArray"), "candidate array");
    let clearPointer = false;
    try {
      if (boolean(call("enumerateSuitablePetCandidates", array, -1))) {
        const candidate = preferred();
        if (candidate !== null && boolean(call("isScriptSpritePet", candidate))) {
          assign(outReferenceID, preferred());
          clearPointer = true;
          return true;
        }
        let length = count(array);
        for (let i = 0; i < length; i++) {
          const target = read(key(entries(array.entries)[i]));
          if (target === null) fail("cannot invoke virtual138 on NULL");
          if (!boolean(call("isScriptSpriteBusy", target))) {
            assign(outReferenceID, read(key(entries(array.entries)[i])));
            return true;
          }
          length = count(array);
        }
      }
      const empty = allocate("peer-empty");
      try {
        assign(empty, null);
        assign(outReferenceID, read(empty));
      } finally {
        release(empty);
      }
      return false;
    } finally {
      destroyArray(array, clearPointer);
    }
  }

  function getSpritePtrFromGenericType(token) {
    signed(token, "sprite token");
    const temporary = allocate("generic");
    let destruct = false;
    try {
      if (token > 99) {
        const registry = record(call("getScriptSpriteRegistry"), "sprite registry");
        const length = signed(registry.count, "registry count");
        if (length > 0) {
          const captured = entries(registry.entries);
          for (let i = 0; i < length; i++) {
            const target = key(captured[i]);
            const value = record(call("getScriptSprite", target), "sprite").field3694;
            signed(value, "sprite.field3694");
            if ((value << 16 >> 16) === (token << 16 >> 16)) return key(captured[i]);
          }
        }
        return null;
      }
      if (token === 1) {
        destruct = true;
        return sprite(call("getCursorSprite"));
      }
      if (token === 2) {
        destruct = true;
        const caseReference = allocate("case");
        try {
          assign(caseReference, sprite(call("getCaseSprite")));
          return read(caseReference);
        } finally {
          release(caseReference);
        }
      }
      if (token === 3) {
        destruct = true;
        return boolean(call("getOtherSuitablePet", temporary, -1)) ? read(temporary) : null;
      }
      return null;
    } finally {
      release(temporary, destruct);
    }
  }
  return { getSpritePtrFromGenericType, getOtherSuitablePet };
}
