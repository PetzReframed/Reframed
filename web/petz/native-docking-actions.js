import { isSignedInteger, resolveSpriteTarget } from "./goal-selection.js";

// Native intrusive-list maintenance and state/action queues stay synchronous world effects.
export function createNativeDockingActions(actor, world) {
  resolveSpriteTarget(actor);
  if (actor?.kind !== "pet") throw new Error("Native docking actions require a pet actor.");

  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") throw new Error(`Native docking actions require ${name}.`);
    const result = world[name](...args);
    if (result !== null && result !== undefined && typeof result.then === "function") {
      throw new Error(`Native docking actions require synchronous ${name}.`);
    }
    return result;
  };
  const execution = () => {
    if (!actor.execution || typeof actor.execution !== "object" || Array.isArray(actor.execution)) {
      throw new Error("Native docking actions require actor.execution fields.");
    }
    return actor.execution;
  };
  function assignReference(nodeOffset, target) {
    resolveSpriteTarget(target);
    const previous = call("getSmartReferenceTarget", actor, nodeOffset);
    resolveSpriteTarget(previous);
    if (target === previous) return;
    const linked = call("isSmartReferenceLinked", actor, nodeOffset);
    if (typeof linked !== "boolean") {
      throw new Error("Native docking actions require boolean isSmartReferenceLinked.");
    }
    if (linked) call("unlinkSmartReference", actor, nodeOffset);
    call("setSmartReferenceTarget", actor, nodeOffset, target);
    if (target !== null) call("attachSmartReference", actor, nodeOffset, target);
  }
  function blendDockToSprite(target) {
    assignReference(0x4b10, target);
    call("setAction", actor, 1, 5);
    call("newState", actor, 0x12);
  }
  function bounceDockToSprite(target, index) {
    assignReference(0x4b10, target);
    assignReference(0x4b20, target);
    call("setAction", actor, 0, 5);
    // 004f3d58 reads argument two at [esp+0x10], not Ghidra's unaff_retaddr.
    if (!isSignedInteger(index)) throw new Error("Native docking actions require signed index.");
    execution().field3c7c = index;
    call("newState", actor, 0x13);
  }
  function leanOnLedge(ledge, target) {
    // LeanOnLedge2 never reads its first argument; no ledge attachment is performed here.
    assignReference(0x4b10, target);
    call("setAction", actor, 0, 5);
    call("newState", actor, 0x1d);
  }
  return { blendDockToSprite, bounceDockToSprite, leanOnLedge };
}
