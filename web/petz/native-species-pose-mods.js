// XBallzData::DoSpeciesSpecificMods, 450fd0..45102d.
// BallMods begins at BallState+18: its two extension arguments are +1c/+20.
export function createNativeSpeciesPoseMods(actor, world) {
  const fail = message => { throw new Error(`Native species pose modifiers requires ${message}.`); };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const integer = (value, name) => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(name);
    return value;
  };
  if (typeof world?.getRawFrameNode !== "function") fail("getRawFrameNode");
  return {
    apply(nodeKey, frame, state) {
      const node = object(world.getRawFrameNode(actor, nodeKey), "live receiver");
      const owner = object(node.fieldc, "owner"), params = object(owner.field184, "owner parameters");
      const species = integer(params.field18, "species");
      if (species !== 1 && species !== 2 && species !== 3) return;
      object(state, "BallState");
      const fore = integer(state.field1c, "first extension");
      if (fore === 0 && integer(state.field20, "second extension") === 0) return;
      const hind = integer(state.field20, "second extension");
      const name = species === 1 || species === 3 ? "extendCatLegs" : "extendDogLegs";
      if (typeof world[name] !== "function") fail(name);
      const result = world[name](actor, nodeKey, frame, fore, hind);
      if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    },
  };
}
