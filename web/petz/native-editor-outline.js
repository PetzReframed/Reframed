import {NATIVE_AREA_SURFACE_MAP_TABLE} from './native-area-surface-map.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {nativeEditorAreaTables} from './native-editor-area-construction.js';
import {createNativeSurfaceMapAllocation} from './native-surface-map-allocation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeEditorObjects} from './native-editor-objects.js';
import {createNativeEditorMedia} from './native-editor-media.js';
import {createNativeEditorPathSprite} from './native-editor-path-sprite.js';
const modules=new WeakMap(),kinds=new WeakMap();
// Draw, dirty, grab and outline-editing slots live in native-editor-objects.js.
const EDITING=new Set([0x48,0x50,0x74,0x180,0x21c,0x2e4,0x2e8,0x2f4,0x304,0x308,0x30c,0x310]);
export const nativeEditorOutlineKind=table=>kinds.get(table)??null;
// XSmartObject virtual base: +3cc0 in the 0x3ccc Outline/Horizon, +3cc8 in the 0x3cd4 Surface_Above, Mousehole and Ledge,
// +3ce0 in the 0x3cec Surface_Below and Sprite_Interaction, +3d28 in the 0x3d34 Sprite_Path.
export const nativeEditorOutlineHead=kind=>kind==='above'||kind==='mousehole'||kind==='ledge'?0x3cc8:kind==='below'||kind==='interaction'?0x3ce0:kind==='path'?0x3d28:kind==='bmp'?0x3ca0:kind==='staticbmp'?0x3c78:0x3cc0;
export function nativeEditorOutlineTables(module){
 if(module?.container!=='Area/Editor.env'||module.sha256!=='7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba')throw Error('Native Editor outline requires verified original module.');
 if(!modules.has(module)){const table=rva=>Object.freeze({module,rva}),make=(kind,root,host,member,head,vb,hostvb,base=0x3b90)=>{const t={root:table(root),host:table(host),member:table(member),head:table(head),vb:Object.freeze({module,rva:vb,field0:-0x130,field4:base}),hostvb:Object.freeze({module,rva:hostvb,field0:-4,field4:base-0x3304})};if(kind)kinds.set(t.root,kind);return t;};
  // Sprite_Surface (constructor stage only) and Sprite_Surface_Above, whose
  // XSmartObject virtual base is at +3cc8 (vbtables 1e700/1e6f8: 0x3b98/0x894);
  // Sprite_Mousehole_Outline likewise (vbtables 1f100/1f0f8), and Sprite_Ledge (1fbb4/1fbac);
  // Sprite_Surface_Below's is at +3ce0 (vbtables 1ea80/1ea78: 0x3bb0/0x8ac), Sprite_Path's at +3d28 (1f7f8/1f7f0: 0x3bf8/0x8f4),
  // Sprite_Interaction's at +3ce0 (1ff38/1ff30: 0x3bb0/0x8ac).
  // The interaction's Sprite_BMP (an AlpoSprite, not an Outline: native-editor-media.js) is also an Editor.env
  // kind here so the shared sprite routing treats it as an Editor sprite; its base is at +3ca0 (20288/20280: 0x3b70/0x86c).
  // So is the path's flying Sprite_StaticBMP (native-editor-path-sprite.js), base +3c78 (1f470/1f468: 0x3b48/0x844).
  modules.set(module,{outline:make('outline',0x1d950,0x1d91c,0x1d90c,0x1d8fc,0x1dc6c,0x1dc64),horizon:make('horizon',0x1dce0,0x1dcac,0x1dc9c,0x1dc8c,0x1e000,0x1dff8),surface:make(null,0x1e060,0x1e02c,0x1e01c,0x1e00c,0x1e700,0x1e6f8,0x3b98),above:make('above',0x1e3e0,0x1e3ac,0x1e39c,0x1e38c,0x1e700,0x1e6f8,0x3b98),mousehole:make('mousehole',0x1ede4,0x1edb0,0x1eda0,0x1ed90,0x1f100,0x1f0f8,0x3b98),ledge:make('ledge',0x1f898,0x1f864,0x1f854,0x1f844,0x1fbb4,0x1fbac,0x3b98),below:make('below',0x1e760,0x1e72c,0x1e71c,0x1e70c,0x1ea80,0x1ea78,0x3bb0),path:make('path',0x1f4d0,0x1f49c,0x1f48c,0x1f47c,0x1f7f8,0x1f7f0,0x3bf8),interaction:make('interaction',0x1fc14,0x1fbe0,0x1fbd0,0x1fbc0,0x1ff38,0x1ff30,0x3bb0),bmp:make('bmp',0x1ff98,0x1ff64,0x1ff54,0x1ff44,0x20288,0x20280,0x3b70),staticbmp:make('staticbmp',0x1f190,0x1f15c,0x1f14c,0x1f13c,0x1f470,0x1f468,0x3b48)});}
 return modules.get(module);
}

// Editor.env Outline100011f0/100016e0 and Horizon10003670/100038a0.
// Initialization, geometry and deletion slots are here; drawing and mouse
// editing (RunClicks, Draw, Contains, point edits, popups) are in
// native-editor-objects.js.
export function createNativeEditorOutline(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Editor outline requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const bytes=p=>nativeRuntimeMemoryFor(p).bytes(p),data=p=>{const b=bytes(p);return new DataView(b.buffer,b.byteOffset,b.length);};
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n>>>0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Editor outline allocation failed'),{nativeCode:e.code});}
 function publish(s,t){s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s[`field${(s.field130.field4+0x130).toString(16)}`].field0=t.head;}
 function freeVector(s){if(!nil(s.field3c64)){call('freeNativePetConstruction',s.field3c64);s.field3c64=null;}}
 function grow(s,wanted){if(wanted<=s.field3c6c)return;const old=s.field3c64;s.field3c6c=Math.max(wanted,s.field3c6c<<1,1);const fresh=allocate(s.field3c6c<<3),count=s.field3c68;s.field3c64=fresh;bytes(fresh).fill(0,0,count*8);const n=s.field3c68,target=data(s.field3c64);if(n>0){const src=data(old);for(let i=0;i<n;i++){target.setInt32(i*8,src.getInt32(i*8,true),true);target.setInt32(i*8+4,src.getInt32(i*8+4,true),true);}}if(!nil(old))call('freeNativePetConstruction',old);}
 function append(s,x,y){grow(s,(s.field3c68+1)|0);const raw=s.field3c64,n=(s.field3c68+1)|0;s.field3c68=n;const d=data(raw),o=(n-1)*8;d.setInt32(o,0,true);d.setInt32(o+4,0,true);d.setInt32(o,x,true);d.setInt32(o+4,y,true);}
 // at is the most-derived XSmartObject base (Surface_Above passes +3cc8 with flag0).
 function construct(raw,module,editor,kind='horizon',flag=1,at=0x3cc0){
  const tables=nativeEditorOutlineTables(module),t=tables[kind],heap=nativeRuntimeMemoryFor(raw);if(!t||!heap||heap.bytes(raw).length!==at+12||(at!==0x3cc0&&(flag||kind!=='outline')))fail('actual0x3ccc allocation and Outline/Horizon kind');
  const actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,v=createNativeHeapRecordViews(heap,raw);for(const o of[0x3c64,0x3cbc,at,at+4,at+8])v.pointers.add(o);const tail=v.record(0x3c60,0x60),head=Object.getOwnPropertyDescriptor(s,`field${at.toString(16)}`)?.value??v.record(at,12); //a derived constructor's head is reused
  for(let o=0x3c60;o<0x3cc0;o+=4){const key=`field${o.toString(16)}`,local=`field${(o-0x3c60).toString(16)}`;Object.defineProperty(s,key,{configurable:true,get:()=>tail[local],set:x=>{tail[local]=x;}});}
  for(const o of[0x3c60,0x3c61,0x3c62,0x3c63,0x3c70,0x3cac,0x3cb4]){const key=`flag${o.toString(16)}`,local=`flag${(o-0x3c60).toString(16)}`;Object.defineProperty(s,key,{configurable:true,get:()=>tail[local],set:x=>{tail[local]=x;}});}
  Object.defineProperty(s,`field${at.toString(16)}`,{configurable:true,value:head});let stage=-1;
  try{
   if(flag){s.field130=t.vb;s.field3434=t.hostvb;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;stage=0;}
   createNativeAlpoConstruction(actor,world).construct(0);stage=1;
   s.field3c64=null;s.field3c68=0;s.field3c6c=0;s.field3c64=allocate(0);stage=2;publish(s,tables.outline);s.field3cbc=editor;
   s.flag3665=1;for(const o of[0x3667,0x3668,0x3669,0x366a,0x3c70,0x3c60,0x3c61,0x3c62,0x3c63,0x3cac,0x3cb4])s[`flag${o.toString(16)}`]=0;
   for(const o of[0x3c9c,0x3ca0,0x3c7c,0x3c80,0x3c84,0x3c88,0x3cb0])s[`field${o.toString(16)}`]=0;s.field3cb8=-1;s.field3c78=-1;
   if(kind==='horizon'){stage=3;publish(s,t);append(s,0,256);append(s,1024,256);s.flag3c62=1;s.flag3c60=0;s.flag3c61=0;s.flag3c63=1;s.field3cb8=1;}
   return actor;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===3)destroy(actor,module);else{if(stage>=2)freeVector(s);if(stage>=1)createNativeAlpoDestruction(world).destroy(actor);}if(flag&&stage>=0)createNativeReferenceHeadDestruction(world).destroy(head);}throw error;}
 }
 function rectangle(actor,offset){return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(offset,16);}
 function diagnostic(actor){const s=actor.execution,r=invoke(actor,s.field0,0x28),left=r.field0,top=r.field4,right=r.field8,bottom=r.fieldc;for(const [high,low]of[[right,left],[bottom,top]])if(high!==0){const sample=call('nextRandom'),divisor=(high-low)|0;if(divisor===0)fail('nonzero native diagnostic IDIV divisor');void ((sample>>2)%divisor);}}
 function destroy(actor,module=actor.execution.field0.module){const s=actor.execution;publish(s,nativeEditorOutlineTables(module).outline);let stage=1;try{if(!call('getShlGlobals').flag2d)diagnostic(actor);stage=0;freeVector(s);stage=-1;createNativeAlpoDestruction(world).destroy(actor);}catch(error){if(Number.isInteger(error?.nativeCode)){if(stage>=1)freeVector(s);if(stage>=0)createNativeAlpoDestruction(world).destroy(actor);}throw error;}}
 function deleteActor(actor,flags=1,table=null){actor=actor.execution?actor:createNativeActorStorage(nativeRuntimeMemoryFor(actor),actor,'alpo');table??=actor.execution.field0;if(!nativeEditorOutlineKind(table))fail('captured Outline/Horizon table');if(nativeEditorOutlineKind(table)==='bmp')return createNativeEditorMedia(world).deleteActor(actor,flags); //100092b0
 if(nativeEditorOutlineKind(table)==='staticbmp')return createNativeEditorPathSprite(world).deleteActor(actor,flags); //10005680
 if(nativeEditorOutlineKind(table)==='mousehole')createNativeEditorObjects(world).destroyMousehole(actor,table.module);else if(nativeEditorOutlineKind(table)==='ledge')createNativeEditorObjects(world).destroyLedge(actor,table.module);else if(nativeEditorOutlineKind(table)==='below')createNativeEditorObjects(world).destroyBelow(actor,table.module);else if(nativeEditorOutlineKind(table)==='path')createNativeEditorObjects(world).destroyPath(actor,table.module);else if(nativeEditorOutlineKind(table)==='interaction')createNativeEditorObjects(world).destroyInteraction(actor,table.module);else destroy(actor,table.module);/*10004d90 runs 10004df0, 10007ea0 runs 10007ed0, 10004600 runs 10004680, 10005c80 runs 10005cd0, 100084a0 runs 100084d0*/createNativeReferenceHeadDestruction(world).destroy(actor.execution[`field${nativeEditorOutlineHead(nativeEditorOutlineKind(table)).toString(16)}`]);if(flags&1)call('freeNativePetConstruction',actor);return actor;}
 function bounds(actor,out){const s=actor.execution,n=s.field3c68;let left=0,top=0,right=0,bottom=0;if(n>0){const d=data(s.field3c64);for(let i=0;i<n;i++){const x=d.getInt32(i*8,true),y=d.getInt32(i*8+4,true);if(x===0&&y===0)continue;if(!(left||top||right||bottom)){left=right=x;top=bottom=y;}else{left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}}}out.field0=(left-9)|0;out.field4=(top-9)|0;out.field8=(right+9)|0;out.fieldc=(bottom+9)|0;return out;}
 function automatic(actor,size,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeEditorOutlineStackBytes',actor,size);if(!(b instanceof Uint8Array)||b.length!==size)fail('exact automatic stack bytes');const raw=h.registerStackStorage(b);try{const result=body(h,raw);h.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function initialize(actor,name,select){return automatic(actor,0x440,(h,raw)=>{const s=actor.execution,t=s.field0,id=call('mapNativeLoadInfoId',4000),info=createNativeBreedLoadInfo(world).construct(h.bytes(raw,0x10,0x430),id,name);invoke(actor,t,0x1f4,info,5);const captured=s.field0;s.field3b6c=-52000;s.flag3b78=1;const out=createNativeHeapRecordViews(h,raw).record(0,16);invoke(actor,captured,0x2c,invoke(actor,captured,0x2fc,out));
  if((select&255)!==0&&!s.flag3cb4){const editor=s.field3cbc,offset=({3:0xcf4,12:0xd0c,13:0xd18,14:0xd24,15:0xd30,17:0xd00})[editor.fielddd4];if(offset===undefined)fail('native valid selected outline vector');const ev=createNativeHeapRecordViews(nativeRuntimeMemoryFor(editor),editor);ev.pointers.add(offset);const v=ev.record(offset,12);for(let i=0;i<v.field4;i++){let child=nativeRuntimeMemoryFor(v.field0).pointerWords(v.field0)[i];child.execution.flag3cb4=0;child=nativeRuntimeMemoryFor(v.field0).pointerWords(v.field0)[i];invoke(child,child.execution.field0,0x4c,1);}s.flag3cb4=1;}
  invoke(actor,s.field0,0x2f8,0);
 });}
 // Reset's reached14f00 prefix uses the same native point-vector append bodies.
 function resetHorizonPoints(actor,suppliedFrame=null){if(!actor.execution)actor=createNativeActorStorage(nativeRuntimeMemoryFor(actor),actor,'alpo');const body=(h,raw)=>{const s=actor.execution,out=createNativeHeapRecordViews(h,raw).record(0,16);s.field3c68=0;const appendInput=()=>{grow(s,(s.field3c68+1)|0);const p=s.field3c64,n=(s.field3c68+1)|0;s.field3c68=n;const d=data(p),o=(n-1)*8;d.setInt32(o,0,true);d.setInt32(o+4,0,true);d.setInt32(o,out.field0,true);d.setInt32(o+4,out.field4,true);};out.field0=0;out.field4=256;appendInput();out.field0=1024;out.field4=256;appendInput();const table=s.field0;invoke(actor,table,0x2c,invoke(actor,table,0x2fc,out));invoke(actor,s.field0,0x300);};return suppliedFrame===null?automatic(actor,16,body):body(nativeRuntimeMemoryFor(actor),suppliedFrame);}
 // StreamIn100013d0 (both tables +2e0): count, reserve100192a0 (grow's shape),
 // zero the added points, read points and +3cb4, then +2fc bounds into +2c.
 function streamIn(actor,input){return automatic(actor,0x20,(h,raw)=>{const s=actor.execution,b=h.bytes(raw);call('readNativePetSaveStream',input,b.subarray(0,4),4);const n=new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);grow(s,n);if(n>s.field3c68)bytes(s.field3c64).fill(0,s.field3c68*8,n*8);s.field3c68=n;
  call('readNativePetSaveStream',input,bytes(s.field3c64).subarray(0,n*8),n*8);const flag=Uint8Array.of(Number(s.flag3cb4)&255);call('readNativePetSaveStream',input,flag,1);s.flag3cb4=flag[0];const table=s.field0;invoke(actor,table,0x2c,invoke(actor,table,0x2fc,createNativeHeapRecordViews(h,raw).record(0x10,16)));});}
 function horizon(actor){return automatic(actor,0x1018,(h,raw)=>{const s=actor.execution,out=new DataView(h.bytes(raw).buffer,h.bytes(raw).byteOffset,0x1018),n=(s.field3c68-1)|0;if(n>0){const d=data(s.field3c64);for(let i=0;i<n;i++){const x=d.getInt32(i*8,true),next=d.getInt32(i*8+8,true),y=d.getInt32(i*8+4,true),dy=(d.getInt32(i*8+12,true)-y)|0,dx=(next-x)|0;if(x<next){const start=Math.imul(dy,x);let product=start;for(let j=0;j<dx;j++){const value=(Math.trunc(((product-start)|0)/dx)+y)|0;out.setInt32(0x18+(x+j)*4,value,true);product=(product+dy)|0;}}}}
  for(let i=0;i<128;i++)out.setInt32(0x18+i*4,out.getInt32(0x18+i*32,true),true);const surface=s.field3cbc.fieldc28;if(!nil(surface)){const table=surface.field0,args=[0,0,0,0,h.bytes(raw,0x18,512),0];if(world.invokeNativeEditorSurfaceVirtual!==undefined)call('invokeNativeEditorSurfaceVirtual',surface,table,4,...args);else if(table===NATIVE_AREA_SURFACE_MAP_TABLE||table?.module&&table===nativeEditorAreaTables(table.module).surface)createNativeSurfaceMapAllocation(world).set(surface,...args);else fail('recovered captured SurfaceMap +4');}
 });}
 function invoke(actor,table,slot,...args){if(!actor.execution&&nativeRuntimeMemoryFor(actor))actor=createNativeActorStorage(nativeRuntimeMemoryFor(actor),actor,'alpo');if(world.invokeNativeEditorOutlineVirtual!==undefined)return call('invokeNativeEditorOutlineVirtual',actor,table,slot,...args);const kind=nativeEditorOutlineKind(table);if(kind==='bmp')return createNativeEditorMedia(world).invoke(actor,table,slot,...args);if(kind==='staticbmp')return createNativeEditorPathSprite(world).invoke(actor,table,slot,...args);if(kind){if(EDITING.has(slot)||((kind==='above'||kind==='below')&&(slot===0x300||slot===0x314))||((kind==='mousehole'||kind==='ledge')&&slot===0x2fc)||(kind==='path'&&(slot===0x314||slot===0x318||slot===0x31c))||(kind==='interaction'&&(slot===0x4c||slot===0x2ec||slot===0x2f0||slot===0x314||slot===0x318)))return createNativeEditorObjects(world).invoke(actor,table,slot,...args);if(slot===0)return deleteActor(actor,args[0],table);if(slot===0x28)return rectangle(actor,0x140);if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);if(slot===0x2ec){createNativeSceneMembership(world).addToCurrent(world.global66a810,actor,-1);invoke(actor,actor.execution.field0,0x4c,1);actor.execution.field3b6c=-52000;actor.execution.flag3b78=1;return;}if(slot===0x2f0)return createNativeAlpoDestruction(world).unregister(actor);if(slot===0x2fc)return bounds(actor,...args);if(slot===0x2e0)return streamIn(actor,...args);if(slot===0x2f8)return diagnostic(actor);if(slot===0x2d8)return initialize(actor,...args);if(slot===0x300&&(kind==='outline'||kind==='mousehole'||kind==='ledge'||kind==='path'||kind==='interaction'))return automatic(actor,16,(h,raw)=>invoke(actor,actor.execution.field0,0x2fc,createNativeHeapRecordViews(h,raw).record(0,16)));if(slot===0x300&&kind==='horizon')return horizon(actor);if(slot===0x314&&kind==='horizon'){invoke(actor,actor.execution.field0,0x2d8,'Horizon',0);actor.execution.flag3cb4=0;return;}}return call('invokeUnknownNativeEditorOutlineVirtual',actor,table,slot,...args);}
 return{construct,invoke,deleteActor,destroy,bounds,initialize,horizon,resetHorizonPoints};
}
