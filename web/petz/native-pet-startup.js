import { randomSample } from "./goal-selection.js";
import { createNativeActionResets } from "./native-action-resets.js";
import { createNativeFudgerControls } from "./native-fudger-controls.js";
import { createNativeLayeredActions } from "./native-layered-actions.js";
import { createNativeReferenceLink, clearNativeReferenceTarget } from "./native-reference-link.js";
import { constructNativeGlobalPetStateMachine } from "./native-pet-state.js";
import { createNativePetManagers } from "./native-pet-managers.js";
import { createNativeAlpoInitialization } from "./native-alpo-initialization.js";
import { createNativePetLnzLoading } from "./native-pet-lnz-loading.js";
import { createNativePetLnzCleanup } from "./native-pet-lnz-cleanup.js";
import { createNativePetStateNames } from "./native-pet-state-names.js";

// SetStateMachine 4d0c10..4d0d0e; SetBaseVariables 4d0e20..4d114e;
// SetFudgerValues 4d0d60..4d0e18; SetPetManagers 4d1150..4d124b;
// InitPetGlobalState 4cf6e0..4cf73e;
// GetHaulToPoint 580430..5804b7.
// This is startup of an already constructed owning pet, not an actor factory.
// Services are synchronous, this=world, actor-first unless already shared:
// allocatePetGlobalStateMachine(actor,0x54) optionally overrides shared
// allocateNativePetConstruction(0x54), with raw runtime-heap storage supported.
// loadPetStateNames(actor,machine,resourceID,count) optionally overrides48fd10
// XMemory/STBL loading; the default requires real module/memory host services.
// initPetLnzInfo(actor,data.field1414) optionally overrides4c7680 cleanup.
// initPetScriptSprite(actor,path,lnz,name,id,mode): optional recovered default;
// actual Ballz/resources, selector backing and shell/registry services remain required.
// loadPetLinezFileStuff(actor,path) optionally overrides57d920. Its recovered
// default includes4c7700 library ownership and adult/juvenile load sequencing;
// clothing, geometry and sound use recovered defaults with reached host services
// documented in native-pet-lnz-loading.js. Cleanup4c7680 is never a loader.
// Existing reset helpers retain their smart-reference/MapFromUBall contracts.
// nextRandom() and resolveReferenceLinkHead(resource,offset) use shared APIs.
// Optional genuine overrides: resetLocomoteVariables/resetDockingVariables/
// resetPickUpVariables, initPetGlobalState(machine), getPetStartupHaulToPoint(out),
// setPetStartupHeft(value), resetLayeredAction(slot).
export function createNativePetStartup(actor, world) {
  const fail = name => { throw new Error(`Native pet startup requires ${name}.`); };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const signed = (value, name) => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(`signed ${name}`);
    return value;
  };
  const byte = (value, name) => {
    if (typeof value === "boolean") return Number(value);
    if (!Number.isInteger(value) || value < 0 || value > 255) fail(`byte ${name}`);
    return value;
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const virtual = (name, implementation, ...args) => world?.[name] === undefined
    ? implementation(...args) : call(name, ...args);
  const state = () => record(actor?.execution, "actor.execution");
  const data = () => record(state().field4b64, "pet data");
  const rectangle = () => record(record(call("getScriptCallbackGlobals"), "shell").field2ac, "shell rectangle");
  const read = (rect, name) => signed(rect[name], `rectangle.${name}`);
  const links = createNativeReferenceLink(world);
  function sample(random) {
    if (typeof random !== "function") fail("nextRandom");
    return randomSample(() => random.call(world)) >> 2;
  }
  function remainder(value, divisor) {
    if (divisor === 0) fail("nonzero haul-point divisor (native IDIV)");
    return value % divisor;
  }
  function getHaulToPoint(output) {
    record(output, "point output");
    let first = rectangle();
    const width = (read(first, "right") - read(first, "left")) | 0;
    let second = rectangle();
    const capturedRandom = world.nextRandom;
    const x = (remainder(sample(capturedRandom), (width - 100) | 0) + read(second, "left") + 50) | 0;
    first = rectangle();
    const height = (read(first, "bottom") - read(first, "top")) | 0;
    second = rectangle();
    const random = sample(capturedRandom);
    const top = read(second, "top");
    const y = (remainder(random, (height - 100) | 0) + top + 50) | 0;
    output.x = x;
    output.y = y;
    return output;
  }
  function initGlobalState(machine) {
    record(machine, "global state machine");
    links.assign(record(machine.field44, "global owner reference"), actor);
    virtual("loadPetStateNames", createNativePetStateNames(actor, world).load, machine, 3000, 2);
  }
  function setStateMachine(species) {
    let machine;
    if (world?.allocatePetGlobalStateMachine === undefined) {
      if (typeof world?.allocateNativePetConstruction !== "function") fail("allocateNativePetConstruction");
      machine = world.allocateNativePetConstruction(0x54);
      if (machine && typeof machine.then === "function") fail("synchronous allocateNativePetConstruction");
    } else machine = call("allocatePetGlobalStateMachine", 0x54);
    if (machine !== null) {
      record(machine, "global state allocation or null");
      constructNativeGlobalPetStateMachine(machine);
    }
    state().field3d48 = machine;
    virtual("initPetGlobalState", initGlobalState, machine);
    virtual("loadPetStateNames", createNativePetStateNames(actor, world).load,
      record(actor.stateMachine, "embedded pet state machine"), 1000, 86);
    virtual("initPetLnzInfo", createNativePetLnzCleanup(actor, world).clear, record(data().field1414, "LnzInfo"));
    signed(species, "species");
    if (species === 0 || species === 1) {
      const kind = species === 0 ? "Cat" : "Dog";
      virtual("initPetScriptSprite", createNativeAlpoInitialization(actor, world).initScriptSprite,
        `\\PtzFiles\\${kind}\\`, record(data().field1414, "LnzInfo"),
        kind, 0x4be4, 0);
    }
  }
  function center(firstSide, lastSide) {
    const first = rectangle(), second = rectangle();
    const start = read(first, firstSide);
    const width = (read(first, lastSide) - start) | 0;
    const origin = read(second, firstSide);
    return (Math.trunc(width / 2) + origin) | 0;
  }
  function setFudgerValues() {
    const controls = createNativeFudgerControls(actor, world);
    controls.setFudgerNow(0xed0, signed(state().field31cc, "field31cc"));
    controls.setFudgerNow(0xe18, signed(state().field31f4, "field31f4"));
    for (const offset of [0x298, 0x350, 0x408, 0x4c0]) {
      controls.setDefaultAimRate(offset, 2000, 2, 90, offset < 0x408 ? 4 : 0);
    }
    virtual("setPetStartupHeft", value => { state().field3038 = value; }, 8);
    const layered = createNativeLayeredActions(actor, world);
    for (let slot = 0; slot < 3; slot++) virtual("resetLayeredAction", layered.resetLayeredAction, slot);
    state().flag3048 = 0;
  }
  function setBaseVariables(linezPath) {
    const memory = state();
    memory.field4bd0 = 0;
    memory.field3cc4 = center("left", "right");
    memory.field3cc8 = center("top", "bottom");
    clearNativeReferenceTarget(record(memory.field4b10, "reference4b10"));
    clearNativeReferenceTarget(record(memory.field4b20, "reference4b20"));
    memory.field3ccc = 0;
    clearNativeReferenceTarget(record(memory.field3dc8, "reference3dc8"));
    const resets = createNativeActionResets(actor, world);
    const controls = createNativeFudgerControls(actor, world);
    virtual("resetLocomoteVariables", resets.resetLocomoteVariables);
    virtual("resetDockingVariables", resets.resetDockingVariables);
    controls.setFudgerNow(0x20c8, 100);
    virtual("resetPickUpVariables", resets.resetPickUpVariables);
    for (let offset = 0x3de8; offset <= 0x3e00; offset += 4) memory[`field${offset.toString(16)}`] = 0;
    memory.field4958 = 0;
    for (const offset of [0x4910, 0x4911, 0x4914]) memory[`flag${offset.toString(16)}`] = 0;
    memory.flag4920 = 1;
    memory.field4924 = 0;
    memory.flag496c = 0;
    memory.field3cb4 = -1;
    memory.field3cb8 = 0;
    for (const offset of [0x4985, 0x498c, 0x4998, 0x49a0, 0x4912, 0x4913, 0x490c, 0x4a74, 0x4a75, 0x4a7c]) {
      memory[`flag${offset.toString(16)}`] = 0;
    }
    clearNativeReferenceTarget(record(memory.field4a80, "reference4a80"));
    clearNativeReferenceTarget(record(memory.field4a90, "reference4a90"));
    const previous = byte(memory.flag4918, "flag4918");
    memory.flag4915 = 0;
    memory.flag4916 = 0;
    memory.flag4917 = 0;
    memory.flag4918 = Number(previous !== 0);
    memory.field4928 = 0;
    memory.field492c = 0;
    // The temporary null smart pointer has no observable link/release effects.
    links.assign(record(memory.field4930, "reference4930"), null);
    memory.field3ce0 = -1;
    const point = record(virtual("getPetStartupHaulToPoint", getHaulToPoint, {}), "haul point");
    memory.field4904 = signed(point.x, "haul x");
    const y = signed(point.y, "haul y");
    memory.field491c = 0;
    memory.field4908 = y;
    if (typeof linezPath !== "string") fail("Linez path");
    virtual("loadPetLinezFileStuff", createNativePetLnzLoading(actor, world).load, linezPath);
    controls.setLowerLim(0x408, signed(data().field49c4, "horizontal lower limit"));
    controls.setUpperLim(0x408, signed(data().field49c8, "horizontal upper limit"));
    controls.setLowerLim(0x4c0, signed(data().field49cc, "vertical lower limit"));
    controls.setUpperLim(0x4c0, signed(data().field49d0, "vertical upper limit"));
  }
  return { setBaseVariables, setStateMachine, setFudgerValues, initGlobalState, getHaulToPoint,
    setPetManagers: createNativePetManagers(actor, world).setPetManagers };
}
