// PetSprite::LocomoteToSprite1, ordinal 5457: [0x4f4990, 0x4f49fd).
// SHA256: bdf4fd9765ce00ad827bacc2c8890c26dc85a26f7b77a54cf936a05a5569e711.
// Target and linkage live in world, not actor.execution. unlinkSmartReference performs
// prev->+8 = next; next->+4 = prev (reloading links), then self +8/+4 = self.
// attachSmartReference calls reference v+4 with target + 0x130 + signed vb[1].
// Reference callbacks use the embedded node offset; its target is at node+0xc
// (actor+0x3dd4). isSmartReferenceLinked means node->+4 != node, not target != null.
// Native landmarks: unlink 0x4f49b2/0x4f49bb; store target 0x4f49c6;
// reference v+4 0x4f49de; actor v+0x84 0x4f49e9; NewState(3) 0x4f49f3.
export function createNativeLocomotionAction(actor, world) {
  const pointer = (value, name, nullable = false) => {
    if ((nullable && value === null) || (value !== null && typeof value === "object")) return value;
    throw new Error(`Native locomotion requires ${name} reference${nullable ? " or null" : ""}.`);
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") throw new Error(`Native locomotion requires ${name}.`);
    const value = world[name](...args);
    if (value !== null && value !== undefined && typeof value.then === "function") {
      throw new Error(`Native locomotion requires synchronous ${name}.`);
    }
    return value;
  };
  function locomoteToSprite(target) {
    pointer(target, "target", true);
    if (target !== pointer(call("getSmartReferenceTarget", actor, 0x3dc8), "getSmartReferenceTarget", true)) {
      const linked = call("isSmartReferenceLinked", actor, 0x3dc8);
      if (typeof linked !== "boolean") throw new Error("Native locomotion requires boolean isSmartReferenceLinked.");
      if (linked) call("unlinkSmartReference", actor, 0x3dc8);
      call("setSmartReferenceTarget", actor, 0x3dc8, target);
      if (target !== null) call("attachSmartReference", actor, 0x3dc8, target);
    }
    call("setAction", actor, 0, 5);
    call("newState", actor, 3);
  }
  return { locomoteToSprite };
}
