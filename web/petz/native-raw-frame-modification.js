// Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// ModifyRawBallzData 450b30..450ba7 (119):
// 4874823e2ea160146558a91afb859952364a682bb9f35c80f0795b808edc2f0f.
// CatzModifyRawBallzData 45ba30..45bb35 (261):
// c4ffb8cb2bb9f8027ec78262ee92b9daabb2a95f055feafca337907769e6933f.
// DogzModifyRawBallzData 4606c0..4607c5 (261):
// d627b120c48ce0f21d55d483ee62d9100ea3a7ca0be21fae8e8838532dc32dd9.
// Native parameters are reread through node.fieldc.field184 after each stage.
// Callbacks are synchronous, actor-first; anatomy kernels remain explicit.
export function createNativeRawFrameModification(actor, world) {
  const fail = message => { throw new Error(`Native raw-frame modification ${message}.`); };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const integer = (value, name) => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(`requires signed ${name}`);
    return value;
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const parameters = key => {
    const node = record(call("getRawFrameNode", key), "frame-data node");
    return record(node.fieldc, "frame-data base").field184;
  };
  function modify(key, group) {
    const initial = parameters(key);
    if (initial === null || initial === 0) return;
    const type = integer(record(initial, "raw parameters").field18, "field18");
    const read = field => integer(record(parameters(key), "raw parameters")[field], field);
    const stage = (name, ...args) => call(name, key, integer(group, "group"), ...args);
    if (type === 0) {
      if (integer(initial.field12904, "field12904") > 0) stage("moveRawBallz");
      if (read("field1b26c") > 0) stage("projectRawBallz");
      return;
    }
    if (type !== 1 && type !== 2 && type !== 3) return;
    const species = type === 1 || type === 3 ? "cat" : "dog";
    stage("updateRawFrameAlignment", species);
    const body = read("field118d8");
    if (body !== 0) stage("extendRawBody", species, body);
    const legs = record(parameters(key), "raw parameters");
    const front = integer(legs.field118e4, "field118e4");
    if (front !== 0 || integer(legs.field118e8, "field118e8") !== 0) {
      stage("extendRawLegs", species, front, integer(legs.field118e8, "field118e8"));
    }
    for (const [field, normal, name] of [
      ["field118dc", 0, "extendRawFace"], ["field118ec", 100, "enlargeRawHead"],
      ["field118e0", 100, "extendRawEars"], ["field118f4", 100, "enlargeRawFeet"],
    ]) {
      const value = read(field);
      if (value !== normal) stage(name, species, value);
    }
    if (read("field12904") > 0) stage("moveRawBallz");
    if (read("field1b26c") > 0) stage("projectRawBallz");
  }
  return { modify };
}
