import { resolveSpriteTarget } from "./goal-selection.js";

// Petz 5.exe SHA-256 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// PounceOnSprite1 [0x4f50f0,0x4f515d), 109 bytes:
// e961b71b27339753f5e1b0f5e87ebf96420bbed96d6f1064401ab1c6eac9fd6c.
// SwatSprite1 [0x4f55e0,0x4f564b), 107 bytes:
// dae8f11c2a275430cd1d16a65a2c8695e1d6e172473fa1558b6cbae14d4e4673.
// All world hooks are synchronous. getSmartReferenceTarget(actor, nodeOffset)
// returns a live sprite/null; isSmartReferenceLinked(actor, nodeOffset) returns
// boolean. unlinkSmartReference(actor, nodeOffset) restores the self links;
// setSmartReferenceTarget(actor, nodeOffset, target) writes only the pointer;
// attachSmartReference(actor, nodeOffset, target) performs native registration.
// References stay outside execution. setAction(actor, mode, 5) is virtual +0x84;
// newState(actor, state) owns all downstream transition effects.
export function createNativePlayActions(actor, world) {
  resolveSpriteTarget(actor);
  if (actor?.kind !== "pet") throw new Error("Native play actions require a pet actor.");

  function call(name, ...args) {
    if (typeof world?.[name] !== "function") throw new Error(`Native play actions require ${name}.`);
    const result = world[name](...args);
    if (result && typeof result.then === "function") {
      throw new Error(`Native play actions require synchronous ${name}.`);
    }
    return result;
  }

  function assignTarget(target) {
    resolveSpriteTarget(target);
    const previous = call("getSmartReferenceTarget", actor, 0x4b10);
    resolveSpriteTarget(previous);
    if (target === previous) return;
    // The world owns the intrusive links at +4/+8 of the +0x4b10 smart reference.
    // Unlink restores both links to self before the pointer at +0xc is written.
    const linked = call("isSmartReferenceLinked", actor, 0x4b10);
    if (typeof linked !== "boolean") {
      throw new Error("Native play actions require boolean isSmartReferenceLinked.");
    }
    if (linked) call("unlinkSmartReference", actor, 0x4b10);
    call("setSmartReferenceTarget", actor, 0x4b10, target);
    if (target !== null) call("attachSmartReference", actor, 0x4b10, target);
  }

  function pounceOnSprite(target) {
    assignTarget(target);
    call("setAction", actor, 0, 5);
    call("newState", actor, 0x20);
  }

  function swatSprite(target) {
    call("setAction", actor, 0, 5);
    // x86 0x4f55f0: 8b44240c loads the argument after virtual84. The cached
    // decompiler's unaff_ESI is not the target; the following comparison uses EAX.
    assignTarget(target);
    call("newState", actor, 0x3e);
  }

  return { pounceOnSprite, swatSprite };
}
