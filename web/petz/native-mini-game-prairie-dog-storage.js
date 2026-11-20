import {registerNativeMiniGameTable} from './native-mini-game-tables.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeMiniGameView} from './native-mini-game-base.js';
import {registerNativeScenePropTables} from './native-kitchen-prop-tables.js';
const t=address=>Object.freeze({address});
export const NATIVE_PRAIRIE_DOG_TABLES=Object.freeze({root:t(0x5c80d0),host:t(0x5c809c),member:t(0x5c808c),head:t(0x5c807c),vb:Object.freeze({address:0x5c8400,field0:-0x130,field4:0x43f8}),hostVb:Object.freeze({address:0x5c83f8,field0:-4,field4:0x10f4})});
export const isNativePrairieDogTable=table=>table===NATIVE_PRAIRIE_DOG_TABLES.root;
registerNativeMiniGameTable(NATIVE_PRAIRIE_DOG_TABLES.root);
registerNativeScenePropTables('prairiedoggame',NATIVE_PRAIRIE_DOG_TABLES.root,NATIVE_PRAIRIE_DOG_TABLES.host);
const projected=new WeakSet();
export function nativePrairieDogView(raw){const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(h.owner(raw)).length!==0x4534)throw Error('Native Prairie Dog requires its complete allocation.');const actor=nativeMiniGameView(raw);if(!projected.has(actor)){const v=createNativeHeapRecordViews(h,actor),tail=v.record(0x4280,0x2a8),s=actor.execution;for(let o=0x4280;o<=0x4314;o+=4)v.pointers.add(o);for(const o of[0x4528,0x452c,0x4530])v.pointers.add(o);for(let o=0x4280;o<0x4528;o+=4)Object.defineProperty(s,'field'+o.toString(16),{configurable:true,get:()=>tail['field'+(o-0x4280).toString(16)],set:x=>{tail['field'+(o-0x4280).toString(16)]=x;}});for(let o=0x447c;o<=0x4482;o++)Object.defineProperty(s,'flag'+o.toString(16),{configurable:true,get:()=>tail['flag'+(o-0x4280).toString(16)],set:x=>{tail['flag'+(o-0x4280).toString(16)]=x;}});v.embed(s,'field4528',v.record(0x4528,12));projected.add(actor);}return actor;}
