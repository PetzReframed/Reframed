import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { createNativeCartesianInvalidation } from "./native-cartesian-invalidation.js";
import { createNativeBallzHeader } from "./native-ballz-header.js";
import { createNativeBallzTextures } from "./native-ballz-textures.js";
import { createNativeBallzHeaderData } from "./native-ballz-header-data.js";
import { createNativeBaseBallSizes } from "./native-base-ball-sizes.js";
import { createNativeAddedBallInitialization } from "./native-added-ball-initialization.js";
import { createNativeFatnessOffsets, nativeBodyFatness } from "./native-fatness-offsets.js";
import { isNativeBreedVtable } from "./native-breed-startup-values.js";
import { nativePetzInfoTraits } from "./native-petz-info-storage.js";
import { storedNativeTraitValue } from "./native-trait-mapping.js";
import { map0To100ToRange } from "./goal-selection.js";
import { createNativeLnzCopy } from "./native-lnz-copy.js";
import { createNativeLnzClothingAttachment } from "./native-lnz-clothing-attachment.js";

// Read-only PeFile + Capstone, Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// ReloadLinezFile [4544b0,454569), 185 bytes, SHA256:
// 33a4ec3f4ec78b687051ae324cc82292ca72b3840bf991a3b57607eb136f76f6.
// Pins: 4544b8=e8d3e1ffff; 4544bd=8b7f04; 4544ca=898684010000;
// 4544d0=e8dbd4ffff; 4544d5=8bbe84010000; 4544e0=8d8fbc080000;
// 4544e6=e8b5670000; 4544eb=8b8e50010000; 4544f1=894f08;
// 4544fd=e83ee1ffff; 454504=c7868001000050316600;
// 45450e=e89dc6ffff; 454515=e8c6faffff; 45451e=e8fdfbffff;
// 454537=c7802001000000000000; 454541=c700ffffffff;
// 454549=8b460c; 45454c=8b8884010000; 454552=8b8918320000;
// 45455f=e81c46fdff; 454566=c20400.
// ClothesAddBallzChanged [454570,4545a7), 55 bytes, SHA256:
// 827494def489be6373ae50483d841b258d7e6ec8da08b3811d9410ef0e2e1c95.
// Pins: 454573=e868faffff; 454578=6a01; 45457c=e89ffbffff;
// 454581=8d8ecc100000; 454597=89b020010000;
// 45459d=c700ffffffff; 4545a6=c3.
//
// createNativeGeometryRebuild(actor,world): actor is the opaque host actor.
// reload(nodeKey,linez) stores the supplied live Linez reference (or null/0)
// AFTER purging the entire live field4 ring. clothesChanged(nodeKey)
// initializes added balls, loads clothing textures, and invalidates Cartesian
// frames. The port restores a pet's body size after added-ball initialization.
// Both return undefined. Receivers may be actual Ballz pointers;
// legacy nonempty string keys continue through getRawFrameNode.
//
// All world callbacks are synchronous, actor-first, with world as `this`:
// getRawFrameNode(actor,nodeKey) -> live node. field4 is the next node key;
// fieldc is the LIVE root/base object (not a key), whose field184 is root Linez.
// Optional purgeAllBallData(actor,nodeKey) overrides452690; the default frees
// cached BDT contents through native-ballz-header-data.js, retaining objects.
// Optional loadBallzHeader(actor,nodeKey) overrides _LoadBallzHeader (4519b0).
// Otherwise native-ballz-header.js operates on the captured live node.
// Optional rebuildLinezBallMap(actor,nodeKey,ballMap) overrides45aca0; ballMap is the
// captured own Linez.field8bc embedded receiver, nodeKey its XBallz argument.
// Optional initBallSize(actor,nodeKey,sizes) overrides452640; sizes is node.field188.
// getGlobalBallGroupMaster(actor) -> nonnull identity for s_Global (663150).
// Optional firstTimeBallMods(actor,nodeKey) and initAddedBallz(actor,nodeKey)
// override450bb0/453fe0; defaults use the existing captured-receiver helpers.
// Optional loadTextures(actor,nodeKey,clothesOnly) overrides454120; otherwise
// native-ballz-textures.js uses the captured node (false reload, true clothes).
// Optional putOnAllClothing(actor,clothing,nodeKey,reload) overrides428b80; clothing is
// root Linez.field3218 (NOT own Linez clothing), reload is always true.
//
// Header reload may replace own field184. Capture that new Linez across
// 45aca0, then store its field8 from the LIVE node.field150. Set field180
// after size initialization. Read root clothing only after invalidation.
// Invalidation reuses its real helper with the captured native receiver;
// no second host lookup may retarget native `this` after a callback.
// Missing/async callbacks fail only when reached. Completed side effects
// survive all errors; there is no preflight, rollback, or invented success.
// Malformed/nonreturning rings fail explicitly instead of hanging the host.
export function createNativeGeometryRebuild(actor, world) {
  const fail = name => { throw new Error(`Native geometry rebuild requires ${name}.`); };
  const absent = value => value === null || value === 0;
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const key = value => {
    if (typeof value !== "string" || !value.length) fail("node key");
    return value;
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const lookup = nodeKey => {
    if (typeof nodeKey === "string") return object(call("getRawFrameNode", key(nodeKey)), "live node");
    const node = object(nodeKey, "live node");
    const memory = nativeRuntimeMemoryFor(node);
    if (memory) memory.bytes(node); // Reject stale raw pointers before use.
    return node;
  };
  const samePointer = (left, right) => {
    if (left === right) return true;
    const memory = nativeRuntimeMemoryFor(left);
    return memory !== null && memory === nativeRuntimeMemoryFor(right) && memory.token(left) === memory.token(right);
  };
  const invalidate = (nodeKey, node) => createNativeCartesianInvalidation(actor, {
    getRawFrameNode() { return node; },
  }).invalidate(nodeKey);
  const textures = (nodeKey, node, clothesOnly) => world?.loadTextures === undefined
    ? createNativeBallzTextures(actor, world).load(node, clothesOnly)
    : call("loadTextures", nodeKey, clothesOnly);
  const headerData = createNativeBallzHeaderData(actor, world);
  function added(nodeKey, node) {
    if (world?.initAddedBallz !== undefined) return call("initAddedBallz", nodeKey);
    const receiver = { getRawFrameNode: () => node };
    createNativeAddedBallInitialization(actor, receiver).initialize(nodeKey);
    // InitAddedBallz resets the offsets to neutral. A pet may be pictured before
    // its first tick, and the next tick skips a need unchanged by growth or dress.
    // Restore only the pet's own body, without advancing its personality clock.
    const state = actor?.execution, table = state?.field0;
    if (!isNativeBreedVtable(table) && ![0x5b7e28, 0x5b88c0, 0x5b92d8].includes(table?.address)) return;
    const info = state.field4b64;
    if (!info?.field1414 || !samePointer(state.field3080, node) || !samePointer(info.field1414, node.field184)) return;
    const needs = info.field9b0;
    if (needs?.field4 !== 9 || !needs.field0) return;
    const heap = nativeRuntimeMemoryFor(needs.field0);
    if (heap && heap.bytes(needs.field0).length < 9 * 0x2c) return;
    const need = nativePetzInfoTraits(needs.field0)?.[2];
    if (need?.field0?.address !== 0x5a95bc || !Number.isInteger(need.field4)) return;
    const metabolism = storedNativeTraitValue(info, 15);
    if (metabolism === null) return;
    const fatness = nativeBodyFatness(need.field4, (_index, first, last) =>
      map0To100ToRange(metabolism, first, last));
    if (Number.isInteger(fatness) && fatness !== 50) createNativeFatnessOffsets(actor, receiver).setFatness(nodeKey, fatness);
  }

  function reload(nodeKey, linez) {
    const node = lookup(nodeKey);
    let steps = 0, currentKey = nodeKey, current = node;
    do {
      if (++steps > 65536) fail("ring returning to receiver within 65536 observations");
      if (world?.purgeAllBallData === undefined) headerData.purge(current);
      else call("purgeAllBallData", currentKey);
      currentKey = current.field4;
      if (!samePointer(currentKey, nodeKey)) current = lookup(currentKey);
    } while (!samePointer(currentKey, nodeKey));
    node.field184 = linez;
    if (world?.loadBallzHeader === undefined) createNativeBallzHeader(actor, world).load(node);
    else call("loadBallzHeader", nodeKey);
    const ownLinez = node.field184;
    if (!absent(ownLinez)) {
      object(ownLinez, "own Linez");
      if (world?.rebuildLinezBallMap === undefined) createNativeLnzCopy(world).assignBallz(ownLinez.field8bc, node);
      else call("rebuildLinezBallMap", nodeKey, ownLinez.field8bc);
      ownLinez.field8 = node.field150;
    }
    if (world?.initBallSize === undefined) headerData.sizes(node, node.field188);
    else call("initBallSize", nodeKey, node.field188);
    const master = call("getGlobalBallGroupMaster");
    if (master === undefined || absent(master)) fail("global ball group master");
    node.field180 = master;
    if (world?.firstTimeBallMods === undefined) createNativeBaseBallSizes(actor, { getRawFrameNode: () => node }).initialize(nodeKey);
    else call("firstTimeBallMods", nodeKey);
    added(nodeKey, node);
    textures(nodeKey, node, false);
    invalidate(nodeKey, node);
    const rootLinez = object(object(node.fieldc, "root node").field184, "root Linez");
    const clothing = rootLinez.field3218;
    if (!absent(clothing)) {
      if (clothing === undefined) fail("root clothing pointer");
      if (world?.putOnAllClothing === undefined) createNativeLnzClothingAttachment(actor, world).attach(clothing, node, true);
      else call("putOnAllClothing", clothing, nodeKey, true);
    }
  }

  function clothesChanged(nodeKey) {
    const node = lookup(nodeKey);
    added(nodeKey, node);
    textures(nodeKey, node, true);
    invalidate(nodeKey, node);
  }

  return { reload, clothesChanged };
}
