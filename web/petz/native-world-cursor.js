import { createNativeAlpoDrawPoint } from './native-alpo-draw-point.js';
import { createNativeCursorFrame } from './native-cursor-frame.js';
import { createNativeAlpoInitialization } from './native-alpo-initialization.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { NATIVE_PETTING_CURSOR_COMMANDS, createNativePettingCursor } from './native-petting-cursor.js';

// Original PE 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Cursor SetDrawPt4ba950 is a direct 4a80a0 call, returning the original output.
// Manager constructor45e970 and Init45ea00 are separate: construction leaves
// transition pairs and +128/+12c untouched. Init allocates Stack+4096 DWORDs.
// Global publication/ownership belongs to the caller, not these constructors.
// Frame45f310 keeps its explicit original-resource/Win32 delivery boundaries.
export const NATIVE_CURSOR_MANAGER_TABLE=Object.freeze({address:0x5aa2c4});
export function createNativeWorldCursor(world) {
  const requireGlobal = name => {
    if (world[name] === undefined) throw new Error(`Native world cursor requires ${name}.`);
    return world[name];
  };
  function constructManager(allocation) {
    const memory = nativeRuntimeMemoryFor(allocation);
    if (!memory || memory.bytes(allocation).length !== 0x13c) throw new Error('Native cursor manager requires shared 0x13c-byte allocation.');
    const views = createNativeHeapRecordViews(memory, allocation);
    views.pointers.add(0); views.pointers.add(0x124);
    const manager = views.record(0, 0x13c, { bytes: [4] });
    const lengths = [], transitions = [];
    for (let i = 0; i < 23; i++) {
      Object.defineProperty(lengths, i, { enumerable: true, get: () => manager[`field${(8 + i * 4).toString(16)}`], set: value => { manager[`field${(8 + i * 4).toString(16)}`] = value; } });
      const pair = [];
      for (let j = 0; j < 2; j++) Object.defineProperty(pair, j, { enumerable: true, get: () => manager[`field${(0x64 + i * 8 + j * 4).toString(16)}`], set: value => { manager[`field${(0x64 + i * 8 + j * 4).toString(16)}`] = value; } });
      transitions.push(pair);
    }
    manager.commandLengths = lengths; manager.commandTransitions = transitions;
    manager.field11c = -1; manager.field130 = -1; manager.field120 = -1;
    manager.field0 = NATIVE_CURSOR_MANAGER_TABLE; manager.field124 = null;
    manager.field138 = 0; manager.field134 = 1; manager.field4 = 0;
    for (let i = 0; i < 23; i++) lengths[i] = 0;
    return manager;
  }
  function initializeManager(manager) {
    const stacks = createNativeAlpoInitialization(null, world);
    const allocation = world.allocateNativePetConstruction(0xa4);
    let stack = null;
    if (allocation !== null) {
      try { stack = stacks.constructStack(allocation); }
      catch (error) { if (Number.isInteger(error?.nativeCode)) world.freeNativePetConstruction(allocation); throw error; }
    }
    manager.field124 = stack;
    stacks.initStack(stack, 0x1000);
    for (let i = 0; i < 23; i++) manager.commandLengths[i] = NATIVE_PETTING_CURSOR_COMMANDS[i].length;
    for (let i = 0; i < 23; i++) {
      manager.commandTransitions[i][0] = NATIVE_PETTING_CURSOR_COMMANDS[i][0];
      manager.commandTransitions[i][1] = NATIVE_PETTING_CURSOR_COMMANDS[i].at(-1);
    }
    manager.field12c = 0; manager.field128 = 0;
    return 0;
  }
  //45f0f0 resets the queue and optionally clears remembered native cursor state.
  function resetInput(manager, frame, clearRemembered) {
    const stack=manager.field124;stack.field98=0;stack.field90=0;
    manager.field130=-1;manager.field12c=0;manager.field128=-1;
    if(Number(clearRemembered)&255)manager.field120=-1;
    manager.field128=frame;manager.field11c=frame;
    return createNativeCursorFrame(requireGlobal('global66a338'),world).applyPettingCursorFrame(manager,frame);
  }
  const hostServices = {
    resetNativeAlpoInputCursor:resetInput,
    setNativeAlpoInputCursor(manager,state){return createNativePettingCursor(requireGlobal('global66a338'),world).setPettingCursorState(manager,state);},
    getCursorSprite: () => requireGlobal('global66a338'),
    getPettingCursorManager: () => requireGlobal('global663238'),
    getCursorFrameMainWindow: () => typeof world.getShlGlobals==='function' ? world.getShlGlobals() : requireGlobal('global668a80'),
    updateWorldCursorPosition(cursor, output, x, y) {
      createNativeAlpoDrawPoint(cursor, world).setDrawPoint(output, x, y);
      return output;
    },
    applyPettingCursorFrame(cursor, manager, frame) {
      return createNativeCursorFrame(cursor, world).applyPettingCursorFrame(manager, frame);
    },
  };
  return { constructManager, initializeManager, resetInput, hostServices };
}

