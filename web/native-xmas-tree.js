import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeReferenceHeadDestruction,NATIVE_REFERENCE_HEAD_VTABLE} from './native-reference-head-destruction.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';

export const NATIVE_XMAS_TREE_SHA256='778fe3fc7c5eb6200ee9d965906d5a945f09dc501a51bb04a018c5d6df7f1151';
export const NATIVE_XMAS_TREE_SLOTS=Object.freeze([0x198,0x19c,0x1a4,0x1ac,0x1cc,0x2a8,0x2e4,0x2ec,0x2f0,0x2f4,0x2f8,0x2fc,0x300,0x304]);
const projected=new WeakSet();
// Tree 10001110: vector<24-byte ornament row> at3c68, flags3c74/75,
// and the serialized Area name at3c76. Projection performs no native stores.
export function nativeXmasTreeView(raw){
 const heap=nativeRuntimeMemoryFor(raw),owner=heap.owner(raw),actor=createNativeActorStorage(heap,owner,'alpo');
 if(projected.has(actor))return actor;
 if(owner instanceof Uint8Array&&!owner.execution)for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(owner,key,Object.getOwnPropertyDescriptor(actor,key));
 const views=createNativeHeapRecordViews(heap,owner),s=actor.execution,bytes=heap.bytes(owner),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 views.pointers.add(0x3c68);
 for(const offset of[0x3d78,0x3d7c,0x3d80])views.pointers.add(offset);
 Object.defineProperty(s,'field3d78',{configurable:true,value:views.record(0x3d78,12)});
 Object.defineProperty(s,'field3c68',{configurable:true,get:()=>heap.readPointer(owner,0x3c68),set:p=>heap.writePointer(owner,0x3c68,p)});
 for(const offset of[0x3c6c,0x3c70])Object.defineProperty(s,'field'+offset.toString(16),{configurable:true,get:()=>data.getInt32(offset,true),set:n=>data.setInt32(offset,n,true)});
 for(const offset of[0x3c74,0x3c75])Object.defineProperty(s,'flag'+offset.toString(16),{configurable:true,get:()=>data.getUint8(offset),set:n=>data.setUint8(offset,n)});
 projected.add(actor);return actor;
}

// Recovered Tree operations. Construction/destruction and persisted decoration
// restoration are integrated separately; callers must supply actual virtual dispatch.
export function createNativeXmasTree(world,dispatch){
 const fail=n=>{throw Error(`Native Xmas Tree requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const v=(actor,slot,...args)=>{if(typeof dispatch!=='function')fail('native virtual dispatch');return dispatch(actor,actor.execution.field0,slot,...args);};
 const random=fn=>{if(typeof fn!=='function')fail('nextRandom');const value=fn.call(world);if(!Number.isInteger(value)||value<0||value>32767)fail('raw CRT rand');return value>>2;};
 const playback=createNativeFilmstripPlayback(world),links=createNativeReferenceLink(world);
 const capturePush=()=>world.selectNativeXmasTreeGroup===undefined?playback.selectNamed.bind(playback):world.selectNativeXmasTreeGroup.bind(world);
 const resetFilm=film=>world.resetNativeXmasTreeFilm===undefined?playback.reset(film,1):call('resetNativeXmasTreeFilm',film,1);
 const readFn=()=>world.readNativeXmasTreeOption??((...args)=>createNativeOptionStorage(world).read(...args));
 const writeFn=()=>world.writeNativeXmasTreeOption??((...args)=>createNativeOptionWriting(world).write(...args));
 function frame(actor,n,body){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeXmasTreeStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);try{const result=body(heap,raw,views);heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}}
 function row(actor,index){const heap=nativeRuntimeMemoryFor(actor),pointer=actor.execution.field3c68,offset=(index*24)|0,views=createNativeHeapRecordViews(heap,pointer);views.pointers.add(offset+12);return views.record(offset,24);}
 function rowId(actor,index){const bytes=nativeRuntimeMemoryFor(actor).bytes(actor.execution.field3c68,index*24+2,2);return new DataView(bytes.buffer,bytes.byteOffset,2).getUint16(0,true);}
 function findActor(actor,id){const registry=world.global66a810,count=registry.field50|0,list=registry.field4c,heap=nativeRuntimeMemoryFor(actor);for(let i=0;i<count;i++){const candidate=heap.readPointer(list,i*4);if((candidate.execution.field3694&65535)===(id&65535))return candidate;}return null;}
 function tail(actor,publish=()=>{}){const s=nativeXmasTreeView(actor).execution;s.field3c68=null;s.field3c6c=0;s.field3c70=0;s.field3c68=call('allocateNativePetConstruction',0);publish();s.flag365d=1;s.flag366a=1;s.flag3663=0;s.flag365c=0;s.field366c=5;s.flag3c74=0;s.flag3c75=0;return actor;}
 // 10001110 and EH4ae0: successful Toy base precedes the owned vector.
 function construct(raw,tables,base,destroyBase,virtualBase=1){const actor=nativeXmasTreeView(raw);return frame(actor,8,(heap,automatic,views)=>{
  const s=actor.execution,mask=views.record(0,4);heap.writePointer(automatic,4,actor);mask.field0=0;let stage=-1;
  if(virtualBase!==0){s.field130=tables.vb;s.field3434=tables.hostVb;const head=s.field3d78;mask.field0=1;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_REFERENCE_HEAD_VTABLE;stage=0;}
  try{base(actor,0);stage=1;return tail(actor,()=>{const vb=s.field130;s.field0=tables.root;s.field3430.field0=tables.host;s.field364c.field0=tables.member;s['field'+(vb.field4+0x130).toString(16)].field0=tables.head;});}
  catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===1)destroyBase(actor);if(mask.field0&1)createNativeReferenceHeadDestruction(world).destroy(s.field3d78);}throw error;}
 });}
 // 100018a0: preserve captured rand, each captured root, and the original AND5.
 function properties(actor,first){if(Number(first)&255){for(const[index,value]of[[2,44],[6,3],[7,12],[8,100]])v(actor,0x190,index,value);const rng=world.nextRandom;for(const[index,transform]of[[9,n=>5+n%11],[10,n=>30+n%5],[28,n=>(n-3)&5],[26,n=>15+n%11]]){const table=actor.execution.field0,value=transform(random(rng));dispatch(actor,table,0x190,index,value);}}return v(actor,0x2ec);}
 // 10001c10: real selector1 download, RTTI cast and native initialization.
 // The returned24-byte record belongs to the caller; this body has no locals.
 function recreate(actor,out,index){
  const heap=nativeRuntimeMemoryFor(actor),bytes=heap.bytes(actor.execution.field3c68,index*24,2),light=new DataView(bytes.buffer,bytes.byteOffset,2).getUint16(0,true)===1;
  const path=light?'\\Resource\\Toyz\\Xmas Light Box.toy':'\\Resource\\Toyz\\Xmas Ornament Box.toy';
  const loaded=world.loadNativeHostToyDownload===undefined?createNativeDownloadLoading(world,heap).load(2,path,1):call('loadNativeHostToyDownload',2,path,1),child=world.castNativeHostToyDownload===undefined&&(loaded===null||loaded===0||['xmasornament','xmaslight'].includes(nativeFamilyRoomToyKind(loaded?.execution?.field0)))?loaded:call('castNativeHostToyDownload',loaded,'XDownload','ToySprite');
  const style=row(actor,index).field4;v(child,0x2ec,style);
  if(light){const table=child.execution.field0,value=row(actor,index).field8;dispatch(child,table,0x2f4,value);}
  v(child,0x2d8,1,0);
  let id;
  if(light){heap.bytes(child,0x3c6c,1)[0]=1;const value=v(actor,0x2b8,50);id=child.execution.field3694;const b=heap.bytes(child,0x3c70,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,(Number(value)&255)?0:-1,true);}
  else{id=child.execution.field3694;heap.bytes(child,0x3c6c,1)[0]=1;}
  const idBytes=heap.bytes(actor.execution.field3c68,index*24+2,2);new DataView(idBytes.buffer,idBytes.byteOffset,2).setUint16(0,id,true);row(actor,index).fieldc=child;
  const name=heap.bytes(actor,0x3c76,256),find=manager=>world.findNativeArea4ced30===undefined?createNativeAreaLookup(world).find(manager,name):call('findNativeArea4ced30',manager,name);
  if(!nil(find(world.global66a810))){const manager=world.global66a810,area=find(manager);if(world.moveNativeXmasTreeChild===undefined)createNativeSceneMembership(world).moveToArea(manager,child,area,-1);else call('moveNativeXmasTreeChild',manager,child,area,-1);}
  v(row(actor,index).fieldc,0x174,0);for(const[i,n]of[[28,0],[8,100],[4,100]])v(row(actor,index).fieldc,0x190,i,n);
  heap.bytes(out,0,24).set(heap.bytes(actor.execution.field3c68,index*24,24));return out;
 }
 // 10001970: AdjMatch OR(type42,type43), then compare draw points and type.
 // The snapshot borrows owners; only a different ID at the exact same point
 // and of the same decoration type receives the native retirement request.
 function removeClones(actor,index){return frame(actor,84,(heap,raw,views)=>{
  const predicates=createNativeAdjectivePredicate(world),predicate=predicates.construct(heap.bytes(raw,0x20,0x34),0);predicate.fieldc=1;
  const vector=views.record(0x14,12);views.pointers.add(0x14);vector.field0=null;vector.field4=0;vector.field8=0;let stage=0;
  const freeVector=()=>{const p=vector.field0;if(!nil(p)){call('freeNativePetConstruction',p);vector.field0=null;}};
  try{
   vector.field0=call('allocateNativePetConstruction',0);stage=1;views.record(8,4).field0=42;views.record(0,8).field0=0;predicates.append(predicate,2,()=>views.record(0,8).field0,()=>views.record(8,4).field0);views.record(0,8).field0=43;views.record(8,4).field0=0;predicates.append(predicate,2,()=>views.record(8,4).field0,()=>views.record(0,8).field0);
   const proxy=new Proxy(world,{get(target,name){if(name==='invokeNativeSceneCandidatePredicate')return(p,t,slot,...args)=>createNativeAdjectivePredicate(proxy).invoke(p,t,slot,...args);if(name==='invokeNativeAdjectivePredicateActorVirtual')return world[name]===undefined?createNativePetSocialObjects(world).actorVirtual:world[name].bind(world);const value=Reflect.get(target,name,target);return typeof value==='function'?value.bind(world):value;}});
   const count=frame(actor,16,()=>createNativeSceneCandidateQuery(proxy).query(world.global66a820,vector,predicate,0));views.record(8,4).field0=count;
   for(let i=0;i<(views.record(8,4).field0|0);i++){
    const decoration=row(actor,index).fieldc,list=vector.field0,entry=heap.bytes(list,i*4,4),first=v(decoration,0x34,views.record(0,8)),candidate=heap.readPointer(entry,0),second=v(candidate,0x34,views.record(12,8));
    const x=second.field0,firstX=first.field0;if(x!==firstX)continue;const y=second.field4,firstY=first.field4;if(y!==firstY)continue;
    const current=heap.readPointer(vector.field0,i*4),record=row(actor,index),id=current.execution.field3694,recordBytes=heap.bytes(record,2,2);if((id&65535)===new DataView(recordBytes.buffer,recordBytes.byteOffset,2).getUint16(0,true))continue;
    const table=current.execution.field0,saved=record.fieldc,type=dispatch(current,table,0x18c,2),ownType=v(saved,0x18c,2);if(type===ownType)v(heap.readPointer(vector.field0,i*4),0x6c,1);
   }
   stage=0;freeVector();
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage)freeVector();predicates.destroy(predicate);}throw error;}
  predicates.destroy(predicate);
 });}
 // 10002240: five half-open bands form the tree's decoration hit area.
 function pointInside(actor,x,y){return frame(actor,56,()=>{const r=v(actor,0x28),left=r.field0|0,top=r.field4|0,right=r.field8|0,bottom=(r.fieldc-20)|0,l50=(left+50)|0,r50=(right-50)|0,l29=(left+29)|0,l5=(left+5)|0,r29=(right-29)|0,r5=(right-5)|0,t54=(top+54)|0,t115=(top+115)|0,t150=(top+150)|0;x|=0;y|=0;
  if(x>=l50&&x<r50&&y>=t54&&y<bottom)return 1;
  if(x>=l29&&x<l50&&y>=t115&&y<bottom)return 1;
  if(x>=l5&&x<l29&&y>=t150&&y<bottom)return 1;
  if(x>=r50&&x<r29&&y>=t115&&y<bottom)return 1;
  return +(x>=r29&&x<r5&&y>=t150&&y<bottom);
 });}
 // 10001e20, including the found-actor tail after its first RET.
 function moveOrnament(actor,id){return frame(actor,16,(heap,raw,views)=>{const s=actor.execution,count=s.field3c6c|0,list=s.field3c68;let index=0;for(;index<count;index++){const b=heap.bytes(list,index*24+2,2);if(new DataView(b.buffer,b.byteOffset,2).getUint16(0,true)===(id&65535))break;}if(index===count)return 0;
  const child=findActor(actor,id),childPoint=v(child,0x34,views.record(0,8)),treePoint=v(actor,0x34,views.record(8,8)),x=treePoint.field0-childPoint.field0,childY=childPoint.field4,y=treePoint.field4-childY;
  const current=row(actor,index);current.field10=x|0;current.field14=y|0;
  v(row(actor,index).fieldc,0x174,0);v(row(actor,index).fieldc,0x17c,0);
  for(const[i,n]of[[4,100],[8,100],[28,0]])v(row(actor,index).fieldc,0x190,i,n);return 1;
 });}
 // 10001f50 deliberately increments after memmove; consecutive duplicate IDs
 // are not revisited. Child/table/vector pointers are reloaded after callbacks.
 function removeOrnament(actor,id){const s=actor.execution,heap=nativeRuntimeMemoryFor(actor);for(let index=0;index<(s.field3c6c|0);index++){if(rowId(actor,index)!==(id&65535))continue;
  v(row(actor,index).fieldc,0x174,1);v(row(actor,index).fieldc,0x17c,0);
  for(const[i,n]of[[8,15],[4,-1],[28,100]])v(row(actor,index).fieldc,0x190,i,n);
  row(actor,index).fieldc=null;const count=(s.field3c6c-1)|0;s.field3c6c=count;
  if(index<count){const bytes=heap.bytes(s.field3c68);bytes.copyWithin(index*24,(index+1)*24,(count+1)*24);}
 }}
 // 10002040: an existing row is repositioned; a new row snapshots native
 // decoration properties. The unused ornament field8 retains automatic bytes.
 function addOrnament(actor,id){return frame(actor,44,(heap,raw,views)=>{
  if(Number(v(actor,0x2fc,id))&255)return;
  const child=findActor(actor,id);v(child,0x17c,0);v(child,0x174,0);
  for(const[i,n]of[[8,100],[4,100],[28,0]])v(child,0x190,i,n);
  const bytes=heap.bytes(raw),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);data.setUint16(22,id&65535,true);heap.writePointer(raw,32,child);
  const point=v(child,0x34,views.record(12,8)),tree=v(actor,0x34,views.record(4,8)),x=tree.field0-point.field0,treeY=tree.field4,childY=point.field4;
  data.setInt32(36,x|0,true);data.setInt32(40,(treeY-childY)|0,true);
  if(v(child,0x18c,2)===43){data.setUint16(20,1,true);data.setInt32(24,v(child,0x2f0)|0,true);data.setInt32(28,v(child,0x2f8)|0,true);}
  else{data.setUint16(20,0,true);data.setInt32(24,v(child,0x2f0)|0,true);}
  const s=actor.execution,next=(s.field3c6c+1)|0;
  if(next>s.field3c70){const capacity=Math.max(next,Math.max(1,(s.field3c70*2)|0)),old=s.field3c68;s.field3c70=capacity;const fresh=call('allocateNativePetConstruction',(capacity*24)|0);s.field3c68=fresh;
   const count=s.field3c6c|0,target=heap.bytes(fresh);target.fill(0,0,count*24);if(count>0)target.set(heap.bytes(old,0,count*24));if(!nil(old))call('freeNativePetConstruction',old);
  }
  const index=s.field3c6c|0;s.field3c6c=(index+1)|0;const destination=heap.bytes(s.field3c68,index*24,24);destination.fill(0);destination.set(bytes.subarray(20,44));
 });}
 // 10002310: eject an unsuitable decoration, preserving the native half-toward-
 // zero midpoint and inherited speed/direction setters plus physics dispatch.
 function dropBelow(actor,id){return frame(actor,16,(_heap,_raw,views)=>{const child=findActor(actor,id),rectangle=v(actor,0x28),out=views.record(0,8);out.field0=rectangle.field0;const top=rectangle.field4;views.record(8,4).field0=rectangle.field8;const bottom=rectangle.fieldc,point=v(child,0x34,out),sum=(bottom+top)|0,half=((sum-(sum>>31))|0)>>1;
  v(child,0x280,point.field4<half?50:30);v(child,0x288,Math.PI/2);v(child,0x2c0,1);
 });}
 // 100023e0: only types42/43 can be attached. Overlap with a different
 // decoration ejects the candidate; an existing matching row is removed first.
 function dropTest(actor,target){return frame(actor,12,(_heap,_raw,views)=>{
  v(actor,0x28);const s=actor.execution,id=target.execution.field3694&65535;views.record(0,4).flag2=0;views.record(0,4).flag3=0;if(s.flag3c75)return 0;
  const shell=call('getShlGlobals'),y=shell.field2fc,x=shell.field2f8;
  if(pointInside(actor,x,y)){
   if((Number(v(target,0x20))&255)&&(v(target,0x18c,2)===43||v(target,0x18c,2)===42)){
    for(let i=0;i<(s.field3c6c|0);i++){const existing=v(row(actor,i).fieldc,0x28),candidate=v(target,0x28);
     if(candidate.field0<existing.field8&&candidate.field4<existing.fieldc&&candidate.field8>existing.field0&&candidate.fieldc>existing.field4){if((target.execution.field3694&65535)===rowId(actor,i))views.record(0,4).flag3=1;else views.record(0,4).flag2=1;}
    }
    if(views.record(0,4).flag2){if(views.record(0,4).flag3)v(actor,0x300,id);v(actor,0x2f4,id);return 0;}
    v(actor,0x2f8,id);return 1;
   }
   v(actor,0x2f4,id);return 0;
  }
  if(!s.flag3c75&&(Number(v(target,0x20))&255)&&(v(target,0x18c,2)===43||v(target,0x18c,2)===42)){
   for(let i=0;i<(s.field3c6c|0);i++)if(rowId(actor,i)===(target.execution.field3694&65535)){const point=v(row(actor,i).fieldc,0x34,views.record(4,8)),py=point.field4,px=point.field0;if(!pointInside(actor,px,py))v(actor,0x300,rowId(actor,i));}
  }return 0;
 });}
 // 10002ce0: retire decorations, leave their serialized rows, mark Case storage.
 function putAway(actor){const s=actor.execution;if(s.flag3c74)return;for(let index=0;index<(s.field3c6c|0);index++){const child=row(actor,index).fieldc;if(!nil(child)){v(child,0x6c,1);row(actor,index).fieldc=null;}}s.flag3c75=1;s.flag3c74=1;nativeRuntimeMemoryFor(actor).bytes(actor,0x3c76,5).set([110,117,108,108,0]);}
 function storeAreaName(actor){let name=world.global66a820.field32a;if(typeof name==='string')name=Uint8Array.from([...name].map(c=>c.charCodeAt(0)).concat(0));if(!(name instanceof Uint8Array))fail('native Area name');const end=name.indexOf(0);if(end<0)fail('terminated native Area name');nativeRuntimeMemoryFor(actor).bytes(actor,0x3c76,end+1).set(name.subarray(0,end+1));}
 // The inline borrowed target assignment equals original481e80 / module31e0.
 function attach(actor,tree){const s=actor.execution,ref=s.field3b7c;if(ref.fieldc!==tree){if(ref.field4!==ref)links.detach(ref);ref.fieldc=tree;if(!nil(tree)){const p=tree.execution;links.link(ref,p['field'+(p.field130.field4+0x130).toString(16)]);}}s.field3b8c=nil(tree)?-1:2;}
 function positionOrnament(actor,index,pointOut,setOut){const offset=row(actor,index),point=v(actor,0x34,pointOut),x=(point.field0-offset.field10)|0,py=point.field4,dy=offset.field14,y=(py-dy)|0;v(row(actor,index).fieldc,0x38,setOut,x,y);}
 // 10002620 retains its40-byte automatic frame through inherited Toy pickup.
 function grabbed(actor,name){return frame(actor,40,(_heap,_raw,views)=>{const s=actor.execution;storeAreaName(actor);if(s.flag3c74){if(!s.flag3c75){for(let index=0;index<(s.field3c6c|0);index++){v(actor,0x304,views.record(16,24),index);if(!nil(row(actor,index).fieldc)){v(actor,0x2f0,index);positionOrnament(actor,index,views.record(0,8),views.record(8,8));attach(row(actor,index).fieldc,actor);row(actor,index).fieldc.execution.flag3b78=1;}}s.flag3c74=0;}else s.flag3c75=0;}return world.grabNativeXmasTreeBase===undefined?createNativeToyPickup(world,dispatch).pickup(actor,name):call('grabNativeXmasTreeBase',actor,name);});}
 // 100027b0 captures PushGroup once, while each film and chance table stay live.
 function dropped(actor,droppedName,restingName){const s=actor.execution;storeAreaName(actor);if((s.field3c6c|0)>0){const push=capturePush();for(let index=0;index<(s.field3c6c|0);index++){resetFilm(row(actor,index).fieldc.execution.field3c24);for(const chance of[75,60,50])if(Number(v(actor,0x2b8,chance))&255)push(row(actor,index).fieldc.execution.field3c24,'HangingA');push(row(actor,index).fieldc.execution.field3c24,'HungA');push(row(actor,index).fieldc.execution.field3c24,'HangingA');}}return world.dropNativeXmasTreeBase===undefined?createNativeToyPickup(world,dispatch).release(actor,droppedName,restingName):call('dropNativeXmasTreeBase',actor,droppedName,restingName);}
 // 100028f0: deferred restoration, then exact stationary/moved decoration paths.
 function fixRects(actor,force){return frame(actor,72,(_heap,_raw,views)=>{const s=actor.execution;
  if(s.flag3c74){if(!s.flag3c75){for(let index=0;index<(s.field3c6c|0);index++){v(actor,0x304,views.record(48,24),index);if(!nil(row(actor,index).fieldc)){v(actor,0x2f0,index);capturePush()(row(actor,index).fieldc.execution.field3c24,'HangingA');positionOrnament(actor,index,views.record(0,8),views.record(8,8));attach(row(actor,index).fieldc,actor);force=1;row(actor,index).fieldc.execution.flag3b78=1;}}s.flag3c74=0;}if(s.flag3c74)return;}
  if(s.flag3c75)return;
  if(!(Number(v(actor,0x238))&255)&&!(Number(force)&255)){
   for(let index=0;index<(s.field3c6c|0);index++){const selected=row(actor,index);if(nil(selected.fieldc))continue;const shell=call('getShlGlobals'),rectangle=v(selected.fieldc,0x28),x=shell.field2f8;
    if(x>=rectangle.field0&&x<rectangle.field8){const y=shell.field2fc;if(y>=rectangle.field4&&y<rectangle.fieldc)continue;}
    const point=v(row(actor,index).fieldc,0x34,views.record(8,8)),py=point.field4,px=point.field0;
    if(!pointInside(actor,px,py)){v(actor,0x300,rowId(actor,index));continue;}
    const offset=row(actor,index),treePoint=v(actor,0x34,views.record(16,8)),wantedX=(treePoint.field0-offset.field10)|0,ty=treePoint.field4,wantedY=(ty-offset.field14)|0,now=v(row(actor,index).fieldc,0x34,views.record(24,8));
    if(now.field0===wantedX&&now.field4===wantedY)continue;
    // This branch's second point read precedes offset.y and offset.x reads.
    const currentOffset=row(actor,index),current=v(actor,0x34,views.record(32,8)),cx=current.field0,cy=current.field4,dy=currentOffset.field14,dx=currentOffset.field10;
    v(row(actor,index).fieldc,0x38,views.record(40,8),(cx-dx)|0,(cy-dy)|0);attach(row(actor,index).fieldc,actor);s.flag3b78=1;
   }return;
  }
  v(actor,0x23c,0);for(let index=0;index<(s.field3c6c|0);index++){const selected=row(actor,index);if(nil(selected.fieldc))continue;positionOrnament(actor,index,views.record(40,8),views.record(32,8));attach(row(actor,index).fieldc,actor);s.flag3b78=1;
   if(nil(v(actor,0x21c))){const film=row(actor,index).fieldc.execution.field3c24,stack=film.field114;if((stack.field90|0)<=(stack.field98|0))capturePush()(film,'HungA');}
  }
 });}
 // 100015a0 uses sequential saved-tree counters, not actor IDs. The native
 // function advances counters only after a successfully read positive row count.
 function loadState(actor){return frame(actor,0x538,(heap,raw,views)=>{
  const format=world.sprintf;if(typeof format!=='function')fail('sprintf');
  const currentKey=heap.bytes(raw,0x138,256),totalKey=heap.bytes(raw,0x38,256),countKey=heap.bytes(raw,0x238,256),stateKey=heap.bytes(raw,0x338,256),rowsKey=heap.bytes(raw,0x438,256),index=views.record(0,4),count=views.record(4,4),total=views.record(8,4);
  format.call(world,currentKey,'Tree IDCurrent Key');format.call(world,totalKey,'Tree IDTotal Key');const read=readFn();
  read.call(world,world.global6658d0,currentKey,heap.bytes(raw,0,4),4,3,0);read.call(world,world.global6658d0,totalKey,heap.bytes(raw,8,4),4,3,0);
  if(index.field0===((total.field0-1)|0))total.field0=-1;
  format.call(world,countKey,"Tree %d's OrnamentListSizeKey",index.field0);format.call(world,stateKey,"Tree %d's TreeInfoKey",index.field0);format.call(world,rowsKey,"Tree %d's OrnamentInfoKey",index.field0);
  if(!(Number(read.call(world,world.global6658d0,countKey,heap.bytes(raw,4,4),4,3,0))&255))return;
  const s=actor.execution,size=count.field0|0;
  if(size>s.field3c70){const capacity=frame(actor,8,(_h,_r,v)=>{v.record(0,4).field0=1;v.record(4,4).field0=(s.field3c70*2)|0;return Math.max(size,v.record(4,4).field0,1);}),old=s.field3c68;s.field3c70=capacity;const fresh=call('allocateNativePetConstruction',(capacity*24)|0);s.field3c68=fresh;const previous=s.field3c6c|0,b=heap.bytes(fresh);b.fill(0,0,previous*24);if(previous>0)b.set(heap.bytes(old,0,previous*24));if(!nil(old))call('freeNativePetConstruction',old);}
  const previous=s.field3c6c|0;if(size>previous)heap.bytes(s.field3c68,previous*24,(size-previous)*24).fill(0);s.field3c6c=size;if(count.field0<=0)return;
  read.call(world,world.global6658d0,stateKey,heap.bytes(actor,0x3c75,257),257,3,0);read.call(world,world.global6658d0,rowsKey,heap.bytes(s.field3c68,0,count.field0*24),count.field0*24,3,0);
  for(let i=0;i<(s.field3c6c|0);i++){if(s.flag3c75)break;v(actor,0x304,views.record(32,24),i);if(!nil(row(actor,i).fieldc)){resetFilm(row(actor,i).fieldc.execution.field3c24);capturePush()(row(actor,i).fieldc.execution.field3c24,'HangingA');positionOrnament(actor,i,views.record(24,8),views.record(16,8));attach(row(actor,i).fieldc,actor);row(actor,i).fieldc.execution.flag3b78=1;}}
  index.field0=(index.field0+1)|0;const write=writeFn();write.call(world,world.global6658d0,currentKey,heap.bytes(raw,0,4),4,3);write.call(world,world.global6658d0,totalKey,heap.bytes(raw,8,4),4,3);
 });}
 // 10001250 / EH4af0. Normal cleanup captures PetzDelete once for both vectors;
 // native unwind reloads imports and uses the temporary vector's own pointer.
 function destroy(actor,tables,base){return frame(actor,0x520,(heap,raw,views)=>{
  const s=actor.execution,vb=s.field130;heap.writePointer(raw,28,actor);s.field0=tables.root;s.field3430.field0=tables.host;s.field364c.field0=tables.member;s['field'+(vb.field4+0x130).toString(16)].field0=tables.head;
  let stage=1;const index=views.record(0,4);index.field0=-1;views.record(20,4).field0=0;views.record(24,4).field0=0;
  const destroyOwnVector=()=>{const p=s.field3c68;if(!nil(p)){call('freeNativePetConstruction',p);s.field3c68=null;}};
  try{
   const temporary=call('allocateNativePetConstruction',0);heap.writePointer(raw,8,temporary);heap.writePointer(raw,16,temporary);stage=2;
   const getShell=world.getShlGlobals;if(typeof getShell!=='function')fail('getShlGlobals');const shell=()=>getShell.call(world);
   if(!nil(shell())&&shell().flag2c&&(nil(shell())||shell().field30!==0)&&!call('getNativeShellGlobalStorage').global668a84.flag10&&(Number(v(actor,0x178))&255)&&!(s.field39a8&0x200)){
    const format=world.sprintf;if(typeof format!=='function')fail('sprintf');const totalKey=heap.bytes(raw,32,256),countKey=heap.bytes(raw,288,256),rowsKey=heap.bytes(raw,544,256),stateKey=heap.bytes(raw,800,256),currentKey=heap.bytes(raw,1056,256);
    format.call(world,currentKey,'Tree IDCurrent Key');format.call(world,totalKey,'Tree IDTotal Key');readFn().call(world,world.global6658d0,totalKey,heap.bytes(raw,0,4),4,3,0);if(index.field0<0)index.field0=0;
    format.call(world,countKey,"Tree %d's OrnamentListSizeKey",index.field0);format.call(world,stateKey,"Tree %d's TreeInfoKey",index.field0);format.call(world,rowsKey,"Tree %d's OrnamentInfoKey",index.field0);views.record(4,4).field0=s.field3c6c;
    if(shell().flag2d&&views.record(4,4).field0>0){const write=writeFn();write.call(world,world.global6658d0,countKey,heap.bytes(raw,4,4),4,3);write.call(world,world.global6658d0,stateKey,heap.bytes(actor,0x3c75,257),257,3);const count=s.field3c6c|0,pointer=s.field3c68;write.call(world,world.global6658d0,rowsKey,heap.bytes(pointer,0,count*24),count*24,3);index.field0=(index.field0+1)|0;views.record(12,4).field0=0;write.call(world,world.global6658d0,currentKey,heap.bytes(raw,12,4),4,3);write.call(world,world.global6658d0,totalKey,heap.bytes(raw,0,4),4,3);}
   }
   if(!shell().flag2d)for(let i=0;i<(s.field3c6c|0);i++){const child=row(actor,i).fieldc;if(!nil(child))v(child,0x6c,1);}
   const temporaryOwner=heap.readPointer(raw,8),free=world.freeNativePetConstruction;if(typeof free!=='function')fail('freeNativePetConstruction');stage=1;if(!nil(temporaryOwner))free.call(world,temporaryOwner);stage=0;const own=s.field3c68;if(!nil(own)){free.call(world,own);s.field3c68=null;}
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===2){const p=heap.readPointer(raw,16);if(!nil(p)){call('freeNativePetConstruction',p);heap.writePointer(raw,16,null);}}if(stage>=1)destroyOwnVector();base(actor,false);}throw error;}
  return base(actor,true);
 });}
 // 10002d70: the rand result is chosen before root capture; PickFrom2 then
 // performs a second draw. Native base Foley always follows the extra sound.
 function foley(actor,event,flavor){return frame(actor,20,(_heap,_raw,views)=>{if(event===1&&(actor.execution.field3c6c|0)>0){const index=random(world.nextRandom)%6,table=actor.execution.field0,pan=world.pickNativeXmasTreePan===undefined?(random(world.nextRandom)%2===0?-90:90):call('pickNativeXmasTreePan',-90,90);dispatch(actor,table,0x2a4,views.record(0,20),index,0,100,pan,0);}return world.playNativeXmasTreeBaseFoley===undefined?createNativeAlpoEventSound(world,dispatch).handle(actor,event,flavor):call('playNativeXmasTreeBaseFoley',actor,event,flavor);});}
 function invoke(actor,_table,slot,...args){const method={0x198:grabbed,0x19c:dropped,0x1a4:dropTest,0x1ac:fixRects,0x1cc:putAway,0x2a8:foley,0x2e4:properties,0x2ec:loadState,0x2f0:removeClones,0x2f4:dropBelow,0x2f8:addOrnament,0x2fc:moveOrnament,0x300:removeOrnament,0x304:recreate}[slot];if(!method)fail('recovered Tree slot');return method(actor,...args);}
 return{invoke,construct,tail,properties,recreate,removeClones,pointInside,moveOrnament,removeOrnament,addOrnament,dropBelow,dropTest,putAway,grabbed,dropped,fixRects,loadState,destroy,foley};
}
