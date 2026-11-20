import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
const tables=new WeakMap();
export const NATIVE_GOLDFISH_MODULE=Object.freeze({container:'Toyz/Goldfish Bowl.toy',sha256:'6329fbc954685646569655b549eb2e8d9c585c01306a701f521c58be06a6646f'});
export function nativeGoldfishInterfaceTable(module){if(module?.container!==NATIVE_GOLDFISH_MODULE.container||module.sha256!==NATIVE_GOLDFISH_MODULE.sha256)throw Error('Native Goldfish requires verified module identity.');if(!tables.has(module))tables.set(module,Object.freeze({module,rva:0x4954}));return tables.get(module);}
export function nativeGoldfishInterface(actor){const h=nativeRuntimeMemoryFor(actor),raw=h?.owner(actor);if(!raw||h.bytes(raw).length!==0x3c8c)throw Error('Native Goldfish interface requires exact bowl owner.');const views=createNativeHeapRecordViews(h,raw);views.pointers.add(0x3c68);views.pointers.delete(0x3c6c);return views.record(0x3c68,4);}
// Original2b80 loads the live fish pointer at interface+14, then writes its
// food-nearby byte. A bowl with no child does nothing; this owns no reference.
export function invokeNativeGoldfishInterface(member,table,slot,value){if(!table?.module||tables.get(table.module)!==table||slot!==0)throw Error('Native Goldfish requires canonical FishInterface slot0.');const h=nativeRuntimeMemoryFor(member),raw=h?.owner(member);if(!raw||h.bytes(raw).length!==0x3c8c||h.bytes(member).byteOffset-h.bytes(raw).byteOffset!==0x3c68)throw Error('Native Goldfish interface requires actor+3c68.');const child=h.readPointer(raw,0x3c7c);if(child!==null&&child!==0)h.bytes(child,0x3d9c,1)[0]=Number(value)&255;}
