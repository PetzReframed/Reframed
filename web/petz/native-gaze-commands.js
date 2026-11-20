import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeGazeTargets} from './native-gaze-targets.js';
import {clearNativeReferenceTarget,createNativeReferenceLink} from './native-reference-link.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import { createNativeFudgerControls } from "./native-fudger-controls.js";

// Read-only original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Verified x86 spans [start,end), size, SHA256:
// 483f39..484660, 1831, e7e385507a7feb43fed8bccbe4570065dc914b0f4c0b9021ae7558f3155b2c0b
// 483efe..483f21, 35, 932d2d06b709cdf921e9e73404e07fe0702da213f99ed6e9ca6582f913836b0f
// 4032e0..4032fd, 29, fb0f16407240880561b6be5b48c65d505a28663c18018d59c087de056a0c6889
// Jump/selector tables 485360..4854b4, 340,
// ee7b573cc580469c045e1065cc075fccefdd7270811e8dbaffad9ad7173a48cb.
// Pins: 484061=e88a43ffff (third x global lookup);
// 484066=8b6d08 (bounds loaded AFTER all three global lookups);
// 4841e7=c644241101 (call-local lookAtUser BEFORE reset);
// 484350=8b4f08 (reload next AFTER prev.next store);
// 484361=89470c (target stored BEFORE virtual attachment).
// Case entries: 17=483f39,18=483fb8,19=484035,1a=48410e,1b/c=4842f7,
// 1d=4841e5,1e=484257,1f=4842a8,3c=4843e8,3d=484431,41=48446f,61=4844b7.
// Generic XDLink vtable 5a76ac: 4032e0 (detach), 403300 (attach).
// Attach [403300,403323), 35 bytes:
// 72839e247b3de61ef26722cdd9cb0ddf7bac4c2347f312892867ed02d388dad3.
// Attach pins: 40330a=ff10 (virtual detach); 403310=8b4804 (capture head.prev);
// 403313=894e04,403316=897108,403319=894608,40331c=897004 (ordered stores).
// Cached pyghidra-gaze-references.json SHA256:
// 233db6abcff65a5ed9a7a48fa71d3bf08d847accbf78d7a46cd0bea662213744.
// Cached pyghidra-frame-lifecycle.json, 101726 bytes, SHA256:
// 6ee51f49d463f1c3fe55516a3c083e7ddfd81f95e3f46ff65b434459dab0c3b3.
//
// readOperand owns RAND and cursor advancement. All world callbacks are sync:
// resetHeadEyes(actor), resetEyes(actor), setHeadTarget(actor, point|null, 0),
// setEyesTarget(actor, point|null), resolveGazeSprite(actor, operand),
// attachGazeReference(actor, offset, spriteKey), nextRandom(), getShlGlobals().
// Legacy sprite keys are nonempty strings or null. Shared-heap clear/reset paths
// use live actor references and canonical gaze virtuals. Points are {x,y}.
// getShlGlobals returns native records with field2ac/2b0/2b4/2b8.
// field2ac may be the shared byte-backed rectangle; its left member aliases
// the same native DWORD. Existing scalar-field records remain supported.
// Reference IDs: actor.scriptReferences.selfNodes maps "0x3378"/"0x3368" to
// unique node IDs. Other nodes live in scriptReferences.nodes[id].field4/field8.
// Self field4/field8 are ALIASES of execution.field337c/3380 or field336c/3370,
// not duplicate node records. Targets are execution.field3384/3374.
// Attachment is an explicit virtual boundary; it must project actual links.
// Native supplies target+0x130+*(*(target+0x130)+4), not the sprite base pointer.
// Public attachReference(numericOffset, spriteKey) resolves that argument using
// world.getGazeReferenceHead(actor, spriteKey) -> stable node ID BEFORE entering
// AttachTo. If linked, it calls world.detachGazeReference(actor, numericOffset),
// which the caller can bind to public detachReference(numericOffset).
// These helpers change links only, never the sprite target field.
// Dispatch gating and both later lookAtUser re-aim points belong to the caller.
export const NATIVE_GAZE_OPCODES = Object.freeze([
  0x40000017, 0x40000018, 0x40000019, 0x4000001a, 0x4000001b,
  0x4000001c, 0x4000001d, 0x4000001e, 0x4000001f,
  0x4000003c, 0x4000003d, 0x40000041, 0x40000061,
]);

export function createNativeGazeCommands(actor, world) {
  const controls = createNativeFudgerControls(actor, world);
  const fail = message => { throw new Error(`Native gaze commands ${message}.`); };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const signed = (value, name) => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) {
      fail(`requires signed i32 ${name}`);
    }
    return value === 0 ? 0 : value;
  };
  const key = (value, name) => {
    if (typeof value !== "string" || value.length === 0) fail(`requires ${name} node/key`);
    return value;
  };
  const sprite = value => nativeRuntimeMemoryFor(actor)
    ? value === null || value === 0 ? null : record(value,"sprite")
    : value === null ? null : key(value, "sprite");
  const state = () => record(actor?.execution, "actor.execution");
  const call = (name, ...args) => {
    if (world?.[name]===undefined&&nativeRuntimeMemoryFor(actor)) {
      if(name==="resolveGazeSprite")return createNativeScriptSpriteSelection(world).invoke(actor,state().field0,0x118,args[1]);
      const invoke=(table,slot,...values)=>{
        if(table===NATIVE_MOUSE_SPRITE_TABLES.root||isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)){
          const targets=createNativeGazeTargets(actor,world);
          return slot===0xc8?targets.setEyesTarget(...values):targets.setHeadTarget(...values);
        }
        if(world.invokeUnknownNativeGazeCommandVirtual===undefined)fail(`requires invokeUnknownNativeGazeCommandVirtual for table ${table?.address?.toString(16)??'unknown'} slot ${slot.toString(16)} actor ${state().field3694}`);
        return call("invokeUnknownNativeGazeCommandVirtual",actor,table,slot,...values);
      };
      if(name==="resetHeadEyes"){
        const s=state(),acuteness=s.field3040,table=s.field0;
        s.field303c=acuteness;s.field3240=1;s.field3230=0;s.flag3034=0;
        return invoke(table,0xc8,null);
      }
      if(name==="resetEyes")return createNativeGazeTargets(actor,world).resetEyes();
      if(name==="setEyesTarget"||name==="setHeadTarget")return invoke(state().field0,name==="setEyesTarget"?0xc8:0xc4,...args.slice(1));
    }
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const layouts = {
    "0x3378": ["field337c", "field3380", "field3384"],
    "0x3368": ["field336c", "field3370", "field3374"],
    "0x3358": ["field335c", "field3360", "field3364"],
  };
  const references = () => record(actor?.scriptReferences, "actor.scriptReferences");
  const selfId = offset => key(
    record(references().selfNodes, "scriptReferences.selfNodes")[offset], `${offset} self`);
  const location = (id, field) => {
    key(id, "reference");
    const refs = references(), self = record(refs.selfNodes, "scriptReferences.selfNodes");
    for (const offset of Object.keys(layouts)) {
      if (self[offset] === id) return [state(), layouts[offset][field === "field4" ? 0 : field === "field8" ? 1 : 2]];
    }
    return [record(record(refs.nodes, "scriptReferences.nodes")[id], `reference ${id}`), field];
  };
  const read = (id, field) => {
    const [node, name] = location(id, field);
    return key(node[name], `${id}.${field}`);
  };
  const write = (id, field, value) => {
    const [node, name] = location(id, field);
    node[name] = value;
  };
  const unlinkNode = self => {
    const previous = read(self, "field4");
    if (previous === self) return;
    const next = read(self, "field8");
    write(previous, "field8", next);
    // Reload both pointers: the preceding store can alias this node.
    const liveNext = read(self, "field8"), livePrevious = read(self, "field4");
    write(liveNext, "field4", livePrevious);
    write(self, "field8", self);
    write(self, "field4", self);
  };
  const unlink = offset => unlinkNode(selfId(offset));
  const referenceOffset = base => {
    if (![0x3378, 0x3368, 0x3358].includes(base)) fail("requires reference base 0x3378, 0x3368 or 0x3358");
    return `0x${base.toString(16)}`;
  };
  function detachReference(base) {
    unlink(referenceOffset(base));
  }
  function attachNode(self, target, detach) {
    const head = key(call("getGazeReferenceHead", actor, key(target, "sprite")), "list head");
    if (read(self, "field4") !== self) detach();
    const previous = read(head, "field4");
    write(self, "field4", previous);
    write(previous, "field8", self);
    write(self, "field8", head);
    write(head, "field4", self);
  }
  function attachReference(base, target) {
    attachNode(selfId(referenceOffset(base)), target, () => call("detachGazeReference", actor, base));
  }
  function detachExternalReference(id) {
    unlinkNode(key(id, "external reference"));
  }
  function attachExternalReference(id, target) {
    attachNode(key(id, "external reference"), target, () => call("detachExternalReference", actor, id));
  }
  function assignExternalReference(id, target) {
    const [node, name] = location(id, "fieldc"), next = sprite(target);
    if (sprite(node[name]) === next) return;
    if (read(id, "field4") !== id) call("detachExternalReference", actor, id);
    node[name] = next;
    if (next !== null) call("attachExternalReference", actor, id, next);
  }
  const clear = offset => {
    const targetField = layouts[offset][2];
    if(nativeRuntimeMemoryFor(actor)){clearNativeReferenceTarget(state()[`field${Number(offset).toString(16)}`]);return;}
    if (sprite(state()[targetField]) === null) return;
    unlink(offset);
    state()[targetField] = null;
  };
  const assign = (offset, target) => {
    if(nativeRuntimeMemoryFor(actor)){
      const scoped=new Proxy(world,{get(object,name){const value=Reflect.get(object,name,object);if(value!==undefined)return typeof value==='function'?value.bind(world):value;if(name==='resolveReferenceLinkHead')return(resource,adjusted)=>(resource.execution??resource)[`field${adjusted.toString(16)}`];}});
      createNativeReferenceLink(scoped).assign(state()[`field${Number(offset).toString(16)}`],target);return;
    }
    const targetField = layouts[offset][2];
    if (target === sprite(state()[targetField])) return;
    unlink(offset);
    state()[targetField] = target;
    if (target !== null) call("attachGazeReference", actor, Number(offset), target);
  };
  const coordinate = (globals, name) => {
    const value = record(globals, "ShlGlobals")[name];
    return signed(name === "field2ac" && value !== null && typeof value === "object"
      ? value.left : value, name);
  };
  const randomCoordinate = (low, high) => {
    const random = call("nextRandom");
    if (!Number.isInteger(random) || random < 0 || random > 32767) fail("requires nextRandom in 0..32767");
    const upper = call("getShlGlobals"), lower = call("getShlGlobals"), origin = call("getShlGlobals");
    const width = (coordinate(upper, high) -
      coordinate(lower, low)) | 0;
    if (width === 0) fail("native random-point division by zero");
    const remainder = (random >> 2) % width;
    return (coordinate(origin, low) + remainder) | 0;
  };

  function execute(opcode, readOperand, context) {
    if (!NATIVE_GAZE_OPCODES.includes(opcode)) return false;
    const operand = () => {
      if (typeof readOperand !== "function") fail("requires readOperand");
      return signed(readOperand(), "operand");
    };
    if (opcode === 0x4000003c) {
      const value = operand();
      state().field303c = value;
      if (value < 1) state().field303c = signed(state().field3040, "field3040");
      return true;
    }
    if (opcode === 0x4000003d || opcode === 0x40000041) {
      const value = operand();
      state()[opcode === 0x4000003d ? "field3044" : nativeRuntimeMemoryFor(actor)?"flag3048":"field3048"] =
        opcode === 0x40000041 ? Number(value !== 0) : value;
      return true;
    }
    if (opcode === 0x40000061) {
      const selector = operand();
      if (selector === 0) {
        clear("0x3368");
        operand(); operand(); operand();
      } else {
        assign("0x3368", sprite(call("resolveGazeSprite", actor, selector)));
        for (const field of ["field305c", "field3060", "field3064"]) {
          const value = operand();
          state()[field] = value;
        }
      }
      return true;
    }
    if (opcode === 0x4000001d) {
      record(record(context, "context").callFlags, "context.callFlags").lookAtUser = true;
    }
    const eyes = opcode === 0x40000018 || opcode === 0x4000001a || opcode === 0x4000001f;
    call(eyes ? "resetEyes" : "resetHeadEyes", actor);
    if (opcode === 0x4000001b || opcode === 0x4000001c) {
      assign("0x3378", sprite(call("resolveGazeSprite", actor, operand())));
      if (sprite(state().field3384) === null) {
        assign("0x3378", sprite(call("resolveGazeSprite", actor, 1)));
      }
      state()[nativeRuntimeMemoryFor(actor)?'flag3034':'field3034'] = Number(opcode === 0x4000001c);
    } else if (opcode === 0x4000001d) {
      controls.setAimTarget(0x408, (-signed(state().field31f8, "field31f8")) | 0);
      controls.setAimTarget(0x4c0, 0);
      clear("0x3378");
      state().field3240 = 2;
      state().field3230 = 0;
    } else {
      let point = null;
      const random = opcode === 0x40000019 || opcode === 0x4000001a;
      if (random) {
        point = { x: randomCoordinate("field2ac", "field2b4"), y: randomCoordinate("field2b0", "field2b8") };
        clear("0x3378");
      } else if (opcode === 0x40000017 || opcode === 0x40000018) {
        point = { x: operand(), y: operand() };
      }
      if (eyes) call("setEyesTarget", actor, point);
      else call("setHeadTarget", actor, point, 0);
      if (!random) clear("0x3378");
    }
    return true;
  }

  return { execute, attachReference, detachReference, attachExternalReference, detachExternalReference,
    assignExternalReference, assignReference: (base, target) => assign(referenceOffset(base), sprite(target)),
    clearReference: base => clear(referenceOffset(base)) };
}
