import { createNativeSceneMembership } from "./native-scene-membership.js";
import { createNativeAlpoDrawPoint } from "./native-alpo-draw-point.js";
import { createNativePetStartupWorldReferences } from "./native-pet-startup-world-references.js";
import { createNativePetScriptLoading } from "./native-pet-script-loading.js";
import { createNativePetInitialization } from "./native-pet-initialization.js";
import { createNativePetStartup } from "./native-pet-startup.js";
import { createNativePetState } from "./native-pet-state.js";
import { createNativeReferenceLink, NATIVE_SPRITE_REFERENCE_LINK_VTABLE,
  NATIVE_REFERENCE_LINK_BASE_VTABLE } from "./native-reference-link.js";
import { randomSample } from "./goal-selection.js";
import { createNativeHostInitialization } from "./native-host-initialization.js";
import { createNativeGoalTokens } from "./native-petting-cleanup.js";
import { createNativeAlpoInitialization } from "./native-alpo-initialization.js";
import { createNativeGoalInsertion } from "./native-goal-insertion.js";
import { createNativePetUtilitySprites } from "./native-pet-utility-sprites.js";
import { createNativePetStartupInfo } from "./native-pet-startup-info.js";
import { nativePetzInfoTraits } from "./native-petz-info-storage.js";
import { createNativeTraitMapping } from "./native-trait-mapping.js";
import { createNativePetBiorhythms } from "./native-pet-biorhythms.js";
import { createNativePetLnzGeometry } from "./native-pet-lnz-geometry.js";
import { createNativePetIdentityInfo } from "./native-pet-identity-info.js";
import { createNativePetDramaStartup } from "./native-pet-drama-startup.js";
import { createNativePetMatchmaker } from "./native-pet-matchmaker.js";
import { createNativePersonalityStartup } from "./native-personality-startup.js";
import { createNativeGenomeStartup } from "./native-genome-startup.js";
import { createNativePetBiorhythmUpdate } from "./native-pet-biorhythm-update.js";

// InitPetSprite 4d1a50..4d268c. This is the original orchestration, not a loader
// substitute. Resource, genetics, personality, diagnostics and world operations
// below are synchronous required services when reached. All named services take
// actor first, except shared allocateNativePetConstruction(bytes),
// nextUnixTime(null), nextRandom(), reference-link APIs, and
// addPetUpdateAccessory(manager,actor,-1), which retain their established ABI.
// Construct services receive the allocation and must return that same record.
// LoadInfo.field0 is a WORD; field2/field102 are original name/breed backing;
// field320 and AncestryInfo.field1c are live 16-byte GUID buffers.
// getPetStartupCaseReference returns an owned temporary native reference.
// Optional constructPetStartupEntranceGoal receives a writable token, ID95, priority99,
// two by-value references, then -1/-1/-1; it owns those arguments' destruction.
// Host contract errors preserve prior stores/links, not fabricated SEH unwind.
export function createNativePetBootstrap(actor, world) {
  const fail = name => { throw new Error(`Native pet bootstrap requires ${name}.`); };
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
  const boolean = (value, name) => {
    if (typeof value === "boolean") return value;
    return (signed(value, name) & 255) !== 0;
  };
  const pointer = (value, name) => {
    if (value === undefined) fail(name);
    return value !== null && value !== 0;
  };
  const invoke = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const value = world[name](...args);
    if (value && typeof value.then === "function") fail(`synchronous ${name}`);
    return value;
  };
  const call = (name, ...args) => invoke(name, actor, ...args);
  const use = (name, body, ...args) => world?.[name] === undefined ? body(...args) : call(name, ...args);
  const state = () => record(actor?.execution, "actor.execution");
  const setAdjValue = (index, value) => { state()[`field${(0x3ac4 + index * 4).toString(16)}`] = value; };
  const data = () => record(state().field4b64, "PetzInfo");
  const shell = () => call("getScriptCallbackGlobals");
  const shellFlag = (value, name) => byte(record(value, "shell")[name], `shell.${name}`) !== 0;
  const links = createNativeReferenceLink(world);
  const startup = createNativePetStartup(actor, world);
  const identity = createNativePetIdentityInfo(world);
  const genomeStartup = createNativeGenomeStartup(actor, world);
  const identityConstructors = {
    constructPetStartupText: identity.constructText,
    constructPetStartupComment: identity.constructComment,
    constructPetStartupGenome: genomeStartup.construct,
  };
  const time = () => signed(invoke("nextUnixTime", null), "time(NULL)");
  function allocate(bytes) {
    const value = invoke("allocateNativePetConstruction", bytes);
    if (value !== null) record(value, "allocation or null");
    return value;
  }
  function construct(bytes, name, ...args) {
    const allocation = allocate(bytes);
    if (allocation === null) return null;
    const result = identityConstructors[name]
      ? use(name, identityConstructors[name], allocation, ...args) : call(name, allocation, ...args);
    if (result !== allocation) fail(`${name} returning its receiver`);
    return allocation;
  }
  function temporary(target) {
    const ref = { field0: NATIVE_SPRITE_REFERENCE_LINK_VTABLE, fieldc: null };
    ref.field4 = ref; ref.field8 = ref;
    links.assign(ref, target);
    return ref;
  }
  function retire(ref) {
    ref.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE;
    if (ref.field4 !== ref) links.detach(ref);
  }
  function personalityOperation(name, target) {
    const ref = temporary(target);
    const owner = record(state().field3d44, "Personality");
    const personality = createNativePersonalityStartup(world);
    const result = use(name, name === "petStartupKnowsSprite" ? personality.knows : personality.learn, owner, ref);
    retire(ref);
    return result;
  }
  function knows(target) {
    return boolean(personalityOperation("petStartupKnowsSprite", target), "DoIKnowOfSprite result");
  }
  function clearInteractionHistory() {
    const vector = record(state().field4b48, "interaction vector");
    const count = signed(vector.field4, "interaction count"), storage = vector.field0;
    for (let i = 0; i < (count >>> 0); i++) {
      if (!Array.isArray(storage)) fail("interaction allocation");
      call("destroyPetStartupInteraction", record(storage[i], "interaction token"), 0);
    }
    vector.field4 = 0;
    state().flag4b54 = 0;
  }
  function diagnostics() {
    if (shellFlag(shell(), "flagd")) {
      if (!pointer(state().field3ce4, "goal window")) {
        state().field3ce4 = construct(0x214, "constructPetStartupDebugWindow");
      }
      call("initPetStartupDebugWindow", state().field3ce4, state().field3694, -1);
    }
    use("setPetManagers", startup.setPetManagers);
    if (shellFlag(shell(), "flage")) {
      if (!pointer(state().field3ce8, "emotion window")) {
        state().field3ce8 = construct(0x214, "constructPetStartupDebugWindow");
      }
      const previous = state().field3ce4;
      const parent = pointer(previous, "goal window") ? record(previous, "goal window").fieldc : -1;
      call("initPetStartupDebugWindow", state().field3ce8, state().field3694, parent);
    }
    if (shellFlag(shell(), "flagc")) {
      if (!pointer(state().field3d4c, "pet debug dialog")) {
        state().field3d4c = construct(0x39c, "constructPetStartupDebugDialog");
      }
      call("initPetStartupDebugDialog", state().field3d4c, 0x6f, actor, "Biorhythm Sliders");
    }
  }
  function ancestry(loadInfo) {
    if (!pointer(data().field5bbb4, "ancestry")) {
      const allocation = allocate(0x34);
      let info = null;
      if (allocation !== null) {
        const sex = byte(data().flag5bbb0, "sex");
        info = use("constructPetStartupAncestry", identity.constructAncestry, allocation, sex, 1);
        if (info !== allocation) fail("ancestry constructor returning its receiver");
      }
      const source = loadInfo.field320, destination = record(info, "ancestry").field1c;
      if (!(source instanceof Uint8Array) || source.length < 16 ||
          !(destination instanceof Uint8Array) || destination.length < 16) fail("live 16-byte ancestry GUID buffers");
      const input = new DataView(source.buffer, source.byteOffset, 16);
      const output = new DataView(destination.buffer, destination.byteOffset, 16);
      for (let offset = 0; offset < 16; offset += 4) output.setUint32(offset, input.getUint32(offset, true), true);
      use("setPetStartupAncestryName", identity.setAncestryName, info, loadInfo.field2);
      use("setPetStartupAncestryBreed", identity.setAncestryBreed, info, loadInfo.field102);
      const adopter = use("getPetStartupText", identity.getText, data().field5bbb8);
      use("setPetStartupAncestryAdopter", identity.setAncestryAdopter, info, adopter);
      data().field5bbb4 = info;
    }
  }
  function initializeIdentity(loadInfo) {
    if (!pointer(data().field5bb88, "genome")) {
      const genome = construct(0x18, "constructPetStartupGenome");
      data().field5bb88 = genome;
      use("createPetStartupGenome", genomeStartup.create, data().field5bb88);
      let owner = data();
      const spriteAttitudes = use("createPetStartupSpriteAttitudes", genomeStartup.createSpriteAttitudes, owner.field5bb88);
      owner.field5bb80 = spriteAttitudes;
      owner = data();
      const goalAttitudes = use("createPetStartupBehaviorAttitudes", genomeStartup.createBehaviorAttitudes, owner.field5bb88);
      owner.field5bb84 = goalAttitudes;
    }
    if (!pointer(data().field5bbb8, "TextInfo")) {
      const text = construct(0xc, "constructPetStartupText");
      data().field5bbb8 = text;
    }
    if (!pointer(data().field5bbbc, "CommentInfo")) {
      const comment = construct(0x10, "constructPetStartupComment");
      data().field5bbbc = comment;
    }
    ancestry(loadInfo);
    const personality = allocate(0x18);
    let ref, result = null;
    if (personality !== null) {
      ref = temporary(actor);
      result = use("constructPetStartupPersonality", createNativePersonalityStartup(world).construct, personality, ref);
      if (result !== personality) fail("personality constructor returning its receiver");
    }
    state().field3d44 = result;
    if (ref) retire(ref);
  }
  function initializeRelationships() {
    const references = createNativePetStartupWorldReferences(world);
    const cursor = () => use("getPetStartupCursorSprite", references.cursor);
    if (!knows(actor)) personalityOperation("learnPetStartupSprite", actor);
    if (!knows(cursor())) {
      personalityOperation("learnPetStartupSprite", cursor());
    }
    if (boolean(use("isPetStartupShelfHere", references.shelfHere), "IsShelfHere0")) {
      let outer = record(use("getPetStartupCaseReference", references.caseReference), "case reference");
      const known = knows(outer.fieldc);
      retire(outer);
      if (!known) {
        outer = record(use("getPetStartupCaseReference", references.caseReference), "case reference");
        personalityOperation("learnPetStartupSprite", outer.fieldc);
        retire(outer);
      }
    }
  }
  function range(upper) {
    if (upper <= 0) return 0;
    return (randomSample(() => invoke("nextRandom")) >> 2) % ((upper + 1) | 0);
  }
  const chance = percent => use("percentChance",
    threshold => (randomSample(() => invoke("nextRandom")) >> 2) % 100 < threshold, percent);
  function dimension(first, last) {
    const rect = record(record(shell(), "shell").field2ac, "shell rectangle");
    return (signed(rect[last], last) - signed(rect[first], first)) | 0;
  }
  function initialEntrance() {
    if (pointer(shell(), "shell") && shellFlag(shell(), "flag2b")) {
      record(state().field3d50, "GoalManager").flag20 = 1;
      let x, y;
      if (boolean(chance(50), "percentChance")) {
        x = range(dimension("left", "right"));
        y = boolean(chance(95), "percentChance") ? -10000 : (dimension("top", "bottom") + 10000) | 0;
      } else {
        x = boolean(chance(50), "percentChance") ? -10000 : (dimension("left", "right") + 10000) | 0;
        y = range(dimension("top", "bottom"));
      }
      use("setPetStartupDrawPoint", createNativeAlpoDrawPoint(actor, world).setDrawPoint, {}, x, y);
      state().flag3b78 = 1;
      call("pushPetStartupUAction", 1);
      const second = temporary(invoke("getNativeNullSprite"));
      const first = temporary(invoke("getNativeNullSprite"));
      const goal = {};
      if (use("constructPetStartupEntranceGoal", createNativeGoalTokens(actor, world).constructParameterizedGoal,
        goal, 95, 99, first, second, -1, -1, -1) !== goal) {
        fail("entrance goal constructor returning its receiver");
      }
      use("addPetStartupGoal", createNativeGoalInsertion(actor, world).addGoal,
        record(state().field3d50, "GoalManager"), goal);
      // Inlined temporary destruction repairs neighbors without clearing dying storage.
      const plan = record(goal.field40, "entrance PlanToken");
      for (const ref of [plan.fielde4, plan.fieldd0, plan.fieldc0, plan.field18, plan.field8,
        goal.field18, goal.field8]) {
        record(ref, "entrance reference");
        if (ref.field4 !== ref) {
          ref.field4.field8 = ref.field8;
          ref.field8.field4 = ref.field4;
        }
      }
    } else {
      record(state().field3d50, "GoalManager").flag20 = 0;
      use("newState", requested => createNativePetState(actor, world).newState(requested), 14);
    }
  }
  function initPetSprite(loadInfo, species, linezPath, scriptPath, scriptName, adopted, loadMode) {
    createNativePetInitialization(actor, world).initInternals();
    record(loadInfo, "LoadInfo");
    const id = loadInfo.field0;
    if (!Number.isInteger(id) || id < -32768 || id > 65535) fail("LoadInfo WORD id");
    state().field3e16 = (id << 16) >> 16;
    use("initPetStartupAlpo", createNativeAlpoInitialization(actor, world).initAlpoSprite, loadInfo, 0);
    use("initPetStartupHost", createNativeHostInitialization(actor, world).init,
      record(state().field3430, "Host"), 3, 1, 1);
    state().flag490e = byte(adopted, "adopted");
    signed(species, "species");
    use("setAdjValue", setAdjValue, 1, species);
    if (species === 0 || species === 1) {
      use("setAdjValue", setAdjValue, 7, species === 0 ? 16 : 18);
    }
    state().flag365c = 1; state().flag365e = 1; state().flag3660 = 1;
    use("setStateMachine", startup.setStateMachine, species);
    use("setPetUtilitySprites", () => createNativePetUtilitySprites(actor, world).setup());
    use("setFudgerValues", startup.setFudgerValues);
    use("setBaseVariables", startup.setBaseVariables, linezPath);
    use("loadPetStartupScripts", (...args) => createNativePetScriptLoading(actor, world).load(...args), scriptPath, scriptName, null, 0);
    use("loadPetStartupPetzInfo", mode => createNativePetStartupInfo(actor, world).load(mode), loadMode);
    initializeIdentity(loadInfo);
    use("loadPetStartupBiorhythms", () => createNativePetBiorhythms(actor, world).load());
    clearInteractionHistory();
    diagnostics();
    state().field4b68 = 0;
    if (!pointer(shell(), "shell") || !shellFlag(shell(), "flag2b")) state().flag3e0c = 1;
    use("newPetStartupGlobalState", (machine, requested) =>
      createNativePetState(actor, world).newGlobalState(requested, machine), state().field3d48, 1);
    const traits = nativePetzInfoTraits(record(data().field9b0, "trait vector").field0);
    if (!Array.isArray(traits)) fail("trait allocation");
    const trait = record(traits[8], "trait 8");
    state().field3e44 = signed(use("getPetStartupTraitValue", value => {
      if (value.field0?.address !== 0x5a95bc) fail("getPetStartupTraitValue for unknown vtable");
      return signed(value.field4, "trait value");
    }, trait), "trait value");
    use("updatePetStartupLinez", () => createNativePetLnzGeometry(actor, world).reload());
    initializeRelationships();
    let timestamp = time();
    data().field5bbd4 = timestamp;
    timestamp = time();
    data().field5bbd0 = timestamp;
    use("initPetStartupDramaManager", () => createNativePetDramaStartup(actor, world).initialize());
    const owner = data();
    const matchmaker = use("computePetStartupMatchmakerID", () => createNativePetMatchmaker(actor, world).compute());
    owner.field5bc00 = signed(matchmaker, "matchmaker ID");
    const info = data();
    // Port addition (Affinity Goals' maleLitter, petz/pets/affinity.md): the start-up weight of a pregnant pet also for a
    // male that carries a litter; no male is pregnant otherwise, so for every other pet this is the original test.
    const carrying = () => info.field5bb90 !== null && info.field5bb90 !== undefined && info.field5bb90 !== 0;
    if ((byte(info.flag5bbb0, "sex") !== 0 || carrying()) && pointer(info.field5bb90, "pregnancy") && byte(info.flag4, "pet flag4") !== 0) {
      for (const [channel, numerator, index] of [[15, 400, 2], [0, 250, 0]]) {
        const divisor = signed(world?.mapPetStartupTraitToRange === undefined
          ? createNativeTraitMapping(actor, world).map(channel, 50, 25)
          : call("mapPetStartupTraitToRange", channel, 50, 25), "trait divisor");
        if (divisor === 0) fail("nonzero trait divisor (native IDIV)");
        const amount = Math.trunc(numerator / divisor);
        const storage = nativePetzInfoTraits(record(data().field9b0, "trait vector").field0);
        if (!Array.isArray(storage)) fail("trait allocation");
        use("addPetStartupTrait", (trait, delta) =>
          createNativePetBiorhythmUpdate(world).traitVirtual(trait, trait.field0, 0x14, delta),
        record(storage[index], "trait"), amount);
      }
    }
    if (world?.addPetStartupAlpo === undefined) createNativePetUtilitySprites(actor, world).register(actor);
    else call("addPetStartupAlpo", record(world.global66a810, "global66a810"));
    if (world?.addPetUpdateAccessory === undefined) createNativeSceneMembership(world).addToCurrent(
      record(world.global66a810, "global66a810"), actor, -1);
    else invoke("addPetUpdateAccessory", record(world.global66a810, "global66a810"), actor, -1);
    initialEntrance();
  }
  return { initPetSprite };
}
