import { isSignedInteger, resolveSpriteTarget } from "./goal-selection.js";

// PickUpSprite4: [0x4f4c10, 0x4f4cde), 206 bytes.
// Original-body SHA256: 701e11de174527041ce21f1407e1aad51c1cd7cc438aed0d90606dec64035766.
export function createNativePickupAction(actor, world) {
  resolveSpriteTarget(actor);
  if (actor?.kind !== "pet") throw new Error("Native pickup requires a pet actor.");

  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") throw new Error(`Native pickup requires ${name}.`);
    const result = world[name](...args);
    if (result !== null && result !== undefined && typeof result.then === "function") {
      throw new Error(`Native pickup requires synchronous ${name}.`);
    }
    return result;
  };

  function assignReference(nodeOffset, target) {
    resolveSpriteTarget(target);
    const previous = call("getSmartReferenceTarget", actor, nodeOffset);
    resolveSpriteTarget(previous);
    if (target === previous) return;
    const linked = call("isSmartReferenceLinked", actor, nodeOffset);
    if (typeof linked !== "boolean") {
      throw new Error("Native pickup requires boolean isSmartReferenceLinked.");
    }
    // The callback performs prev->next = next, next->prev = prev, then self-links.
    if (linked) call("unlinkSmartReference", actor, nodeOffset);
    call("setSmartReferenceTarget", actor, nodeOffset, target);
    // Owns target's +0x130 virtual-base adjustment and this node's vtable+4 call.
    if (target !== null) call("attachSmartReference", actor, nodeOffset, target);
  }

  function pickUpSprite(target, action, secondary, consume) {
    const fields = actor.execution;
    if (!fields || typeof fields !== "object" || Array.isArray(fields)) {
      throw new Error("Native pickup requires actor.execution fields.");
    }
    assignReference(0x4b10, target);
    assignReference(0x4b20, secondary);
    if (!isSignedInteger(action)) throw new Error("Native pickup requires signed action.");
    if (typeof consume !== "boolean") throw new Error("Native pickup requires boolean consume.");
    fields.field4b30 = action;
    fields.flag4b88 = consume ? 1 : 0;
    call("setAction", actor, 0, 5);
    call("newState", actor, 0x18);
  }

  return { pickUpSprite };
}
