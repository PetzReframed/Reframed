import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeItemAlias,nativeToyDispenserPath} from './native-breed-load-info.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {NATIVE_XMAS_DECORATION_MODULES} from './native-xmas-decoration.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeReferenceHeadDestruction,NATIVE_REFERENCE_HEAD_VTABLE} from './native-reference-head-destruction.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {castNativeStartupArea,createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';

const projected=new WeakMap();
export function nativeXmasBoxView(raw,module){
 const definition=NATIVE_XMAS_DECORATION_MODULES[module?.container];if(!definition||definition.sha256!==module.sha256)throw Error('Native Xmas Box requires original module.');
 const heap=nativeRuntimeMemoryFor(raw),owner=heap.owner(raw),actor=createNativeActorStorage(heap,owner,'alpo'),light=definition.light;if(projected.has(actor)){if(projected.get(actor).module!==module)throw Error('Native Xmas Box module changed.');return actor;}
 const size=light?0x3cdc:0x3ccc,head=size-12,bytes=heap.bytes(owner);if(bytes.length<size)throw Error('Native Xmas Box requires original allocation.');
 if(owner instanceof Uint8Array&&!owner.execution)for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(owner,key,Object.getOwnPropertyDescriptor(actor,key));
 const s=actor.execution,data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),views=createNativeHeapRecordViews(heap,owner);
 for(let offset=0x3c68;offset<head;offset+=4)Object.defineProperty(s,'field'+offset.toString(16),{configurable:true,get:()=>data.getInt32(offset,true),set:n=>data.setInt32(offset,n,true)});
 for(const offset of[head,head+4,head+8])views.pointers.add(offset);Object.defineProperty(s,'field'+head.toString(16),{configurable:true,value:views.record(head,12)});
 projected.set(actor,{module,light,head,inner:light?0x3cbc:0x3cac,click:light?0x3ca8:0x3c98});return actor;
}

export const NATIVE_XMAS_BOX_SLOTS=Object.freeze([0x1a4,0x1a8,0x1ac,0x2e4,0x2e8,0x2ec,0x2f0]);
export function createNativeXmasBox(world,dispatch){
 const fail=n=>{throw Error('Native Xmas Box requires '+n+'.');},nil=x=>x===null||x===0,half=x=>Math.trunc((x|0)/2)|0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const value=world[n].call(world,...args);if(value?.then)fail('synchronous '+n);return value;};
 const use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args),meta=a=>{const d=projected.get(a);if(!d)fail('projected Box');return d;};
 const v=(a,slot,...args)=>{if(typeof dispatch!=='function')fail('native virtual dispatch');return dispatch(a,a.execution.field0,slot,...args);};
 const rect=(a,o=meta(a).inner)=>createNativeHeapRecordViews(nativeRuntimeMemoryFor(a),a).record(o,16);
 function frame(actor,n,body){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeXmasBoxStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);try{const value=body(heap,raw,views);heap.releaseStackStorage(raw);return value;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}}
 // Ornament1d20 / Light2250. Only the virtual head is owned if Toy construction
 // fails. The native tail does not initialize the color hit rectangles.
 function construct(raw,module,tables,base,virtualBase=1){const actor=nativeXmasBoxView(raw,module);return frame(actor,8,(heap,automatic,views)=>{
  const s=actor.execution,d=meta(actor),mask=views.record(0,4);mask.field0=0;heap.writePointer(automatic,4,actor);
  if(virtualBase!==0){s.field130=tables.vb;s.field3434=tables.hostVb;const head=s['field'+d.head.toString(16)];mask.field0=1;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_REFERENCE_HEAD_VTABLE;}
  try{base(actor,0);const vb=s.field130;s.field0=tables.root;s.field3430.field0=tables.host;s.field364c.field0=tables.member;s['field'+(vb.field4+0x130).toString(16)].field0=tables.head;
   s.flag365c=1;s.flag365d=1;s.flag365e=1;s.flag3660=1;const r=rect(actor);r.field0=0;r.field4=0;r.field8=0;r.fieldc=0;return actor;
  }catch(error){if(Number.isInteger(error?.nativeCode)&&(mask.field0&1))createNativeReferenceHeadDestruction(world).destroy(s['field'+d.head.toString(16)]);throw error;}
 });}
 function properties(actor,first){if(!(Number(first)&255))return;const s=actor.execution,light=meta(actor).light;for(const[k,n]of[[2,light?50:49],[6,light?3:5],[7,12]])v(actor,0x190,k,n);const random=world.nextRandom;if(typeof random!=='function')fail('nextRandom');
  const draw=(k,base,mod)=>{const table=s.field0,r=random.call(world);if(!Number.isInteger(r)||r<0||r>32767)fail('raw CRT rand');dispatch(actor,table,0x190,k,base+(r>>2)%mod);};draw(8,light?65:80,11);draw(9,65,11);draw(10,28,5);v(actor,0x190,11,0);v(actor,0x190,12,0);draw(19,15,11);draw(26,5,11);
 }
 // DLLNew receives the box's catalog filename and selector1, then real Toy RTTI.
 function newDecoration(actor){const d=meta(actor),filename=nativeItemAlias(actor.execution.field4?.field10)?nativeToyDispenserPath(actor):`\\Resource\\Toyz\\Xmas ${d.light?'Light':'Ornament'} Box.toy`,value=use('loadNativeHostToyDownload',(type,path,index)=>createNativeDownloadLoading(world,nativeRuntimeMemoryFor(actor)).load(type,path,index),2,filename,1);return world.castNativeHostToyDownload===undefined&&(value===null||value===0||['xmasornament','xmaslight'].includes(nativeFamilyRoomToyKind(value?.execution?.field0)))?value:call('castNativeHostToyDownload',value,'XDownload','ToySprite');}
 function dispense(actor,color){const child=v(actor,0x2f0);child.execution.field3c68=color|0;if(!nil(child)){v(child,0x2d8,1,0);const host=actor.execution.field3430;return world.invokeNativeXmasBoxHostVirtual===undefined?dispatch(actor,host.field0,0x14,child,0):call('invokeNativeXmasBoxHostVirtual',actor,host.field0,0x14,child,0);}}
 function hostStuff(actor){return createNativeHostInitialization(actor,world).init(actor.execution.field3430,1,0,0);}
 function accepts(actor,child){return frame(actor,8,(_heap,_raw,views)=>{
  const r=rect(actor),inside=p=>{const x=p.field0;if(x<r.field0||x>=r.field8)return false;const y=p.field4;return y>=r.field4&&y<r.fieldc;};
  if(!inside(v(child,0x34,views.record(0,8)))){const shell=call('getShlGlobals');if(!inside({get field0(){return shell.field2f8;},get field4(){return shell.field2fc;}}))return 0;}
  if(v(child,0x18c,2)===(meta(actor).light?43:42)&&(Number(v(actor,0x1a8))&255))return 2;
  const host=actor.execution.field3b64;return nil(host)||nil(use('castNativeXmasBoxArea',h=>castNativeStartupArea(h,world),host))?0:1;
 });}
 function moveInside(actor,child,from){return frame(actor,8,(_heap,_raw,views)=>{
  if(v(child,0x18c,2)===(meta(actor).light?43:42)&&!nil(from)){v(child,0x6c,1);return 1;}
  const r=rect(actor),right=r.field8,left=r.field0,x=half((right+left)|0),top=r.field4,bottom=r.fieldc,y=half((bottom+top)|0);v(child,0x38,views.record(0,8),x,y);v(child,0x22c,r);
  return use('moveNativeXmasBoxChild',(box,item)=>{createNativeSceneMembership(world).moveToArea(world.global66a810,item,box.execution.field3430,-1);return 1;},actor,child,from);
 });}
 // Complete Ornament2080 / Light25b0. Final-child clipping and color hit
 // geometry execute even when neither moved nor force is set.
 function fixRects(actor,force){return frame(actor,28,(heap,raw,views)=>{
  const s=actor.execution,d=meta(actor);for(const o of[0,4,8,16])views.pointers.add(o);const predicate=views.record(0,16),vector=views.record(16,12);vector.field0=null;vector.field4=0;vector.field8=0;const proxy=new Proxy(world,{get(target,name){if(name==='isNativeSceneActorUnavailable'&&world[name]===undefined)return a=>v(a,0x68);if(name==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const value=Reflect.get(target,name,target);return typeof value==='function'?value.bind(world):value;}}),output=createNativeWorldFrameOutput(proxy);let stage=-1;
  try{vector.field0=call('allocateNativePetConstruction',0);stage=0;output.constructPredicate(predicate,0);stage=1;createNativeSceneCandidateQuery(proxy).enumerate(s.field3430,vector,predicate,0);stage=0;output.destroyPredicate(predicate);
   if((Number(v(actor,0x238))&255)||(Number(force)&255)){
    v(actor,0x23c,0);const source=v(actor,0x28),inner=rect(actor);inner.field0=source.field0;inner.field8=source.field8;inner.field4=source.field4;inner.fieldc=source.fieldc;const host=s.field3b64,parent=nil(host)?null:call('castNativeHost',actor,host,'AlpoSprite');
    views.pointers.add(12);const reference=use('getNativeXmasBoxCaseReference',out=>createNativePetStartupWorldReferences(world).caseReference(out),predicate),previous=reference.field8,isCase=nativeRuntimeMemoryFor(parent)?heap.token(parent)===heap.token(reference.fieldc):parent===reference.fieldc;reference.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(previous!==reference)createNativeReferenceLink(world).detach(reference);
    inner.fieldc=(inner.field4+(isCase?20:25))|0;views.pointers.delete(0);views.pointers.delete(4);const point=views.record(0,8);for(let i=0;i<(vector.field4|0);i++){const top=inner.field4,bottom=inner.fieldc,y=half((top+bottom)|0),right=inner.field8,left=inner.field0,x=half((left+right)|0),child=heap.readPointer(vector.field0,i*4);v(child,0x38,point,x,y);}
   }
   const count=vector.field4|0;if(count!==0)v(heap.readPointer(vector.field0,(count-1)*4),0x22c,rect(actor));
   const source=v(actor,0x28),click=rect(actor,d.click);stage=-1;click.field0=source.field0;click.field8=source.field8;click.field4=source.field4;click.fieldc=source.fieldc;click.field4=(click.field4+10)|0;click.fieldc=(click.fieldc-10)|0;const width=(Math.trunc(((click.field8-click.field0)|0)/(d.light?4:3))-(d.light?4:5))|0;s['field'+(d.click+16).toString(16)]=width;
   // The copies precede every left/right adjustment in the original.
   const cells=Array.from({length:d.light?4:3},(_,i)=>rect(actor,0x3c68+i*16));for(const cell of cells){cell.field0=click.field0;cell.field8=click.field8;cell.field4=click.field4;cell.fieldc=click.fieldc;}
   cells[0].field0=(click.field0+(d.light?3:7))|0;cells[0].field8=(cells[0].field0+width)|0;cells[1].field0=(cells[0].field8+2)|0;cells[1].field8=(cells[1].field0+width)|0;
   for(let i=2;i<cells.length;i++){cells[i].field0=cells[i-1].field8;cells[i].field8=(cells[i].field0+width)|0;if(d.light){cells[i].field4=(cells[i].field4-3)|0;cells[i].fieldc=(cells[i].fieldc-3)|0;}}
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===1)output.destroyPredicate(predicate);if(stage>=0&&!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}}throw error;}
  if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);
 });}
 // Ornament Host24f0 excludes the current cursor inside Case; Light Host2ab0
 // instead excludes a Box parented to Case. The source has distinct frames
 // and only Ornament protects its borrowed Case reference with native EH.
 function runClicks(actor,runAlpo){const light=meta(actor).light;return frame(actor,light?16:20,(heap,raw,views)=>{
  const s=actor.execution,links=createNativeReferenceLink(world);let reference=null;
  const borrow=()=>{const offset=light?0:4;for(const o of[offset,offset+4,offset+8,offset+12])views.pointers.add(o);reference=use('getNativeXmasBoxCaseReference',out=>createNativePetStartupWorldReferences(world).caseReference(out),views.record(offset,16));return reference;};
  const retire=previous=>{const ref=reference;ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;reference=null;if(previous!==ref)links.detach(ref);};
  const inside=(shell,r)=>{const x=shell.field2f8;if(x<r.field0||x>=r.field8)return false;const y=shell.field2fc;return y>=r.field4&&y<r.fieldc;};
  function input(){
   if(!nil(v(actor,0x21c))||!nil(world.global66a088.fieldc)||!nil(world.global66a098.fieldc))return;
   const host=s.field3b64;if(nil(host)||nil(use('castNativeXmasBoxArea',h=>castNativeStartupArea(h,world),host)))return;
   let getShell;
   if(light){const current=s.field3b64,parent=nil(current)?null:call('castNativeHost',actor,current,'AlpoSprite'),ref=borrow(),target=ref.fieldc,previous=ref.field8,same=nativeRuntimeMemoryFor(parent)?heap.token(parent)===heap.token(target):parent===target;retire(previous);if(same)return;}
   getShell=world.getShlGlobals;if(typeof getShell!=='function')fail('getShlGlobals');if(!getShell.call(world).flag2da||getShell.call(world).flag2db)return;
   if(!light){const target=borrow().fieldc,shell=getShell.call(world),bounds=v(target,0x28),outside=!inside(shell,bounds);reference.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;const previous=reference.field4;heap.bytes(raw,3,1)[0]=+outside;retire(previous);if(heap.bytes(raw,3,1)[0]===0)return;}
   for(let i=0;i<(light?4:3);i++){const shell=getShell.call(world);if(inside(shell,rect(actor,0x3c68+i*16))){v(actor,0x2ec,i);break;}}
   getShell.call(world).field514=10;const empty=use('getEmptySprite',()=>world.global66acf8);if(empty===undefined)fail('original EmptySprite');use('notifyNativeXmasBoxEvent',(event,a,b,excluded)=>createNativeAlpoDestruction(world).notify(event,a,b,excluded),13,actor,empty,0);
  }
  try{input();}catch(error){if(!light&&Number.isInteger(error?.nativeCode)&&reference!==null)links.destroy(reference,0);throw error;}
  return runAlpo(s.field3430);
 });}
 // Final Ornament29d0 / Light2f70 inline the Toy destructor in a4-byte
 // saved-this frame; neither publishes the intermediate Box tables.
 function destroy(actor,base){return frame(actor,4,(heap,raw)=>{heap.writePointer(raw,0,actor);return base(actor,true);});}
 function invoke(actor,_table,slot,...args){if(slot===0x1a8)return 1;const method={0x1a4:accepts,0x1ac:fixRects,0x2e4:properties,0x2e8:hostStuff,0x2ec:dispense,0x2f0:newDecoration}[slot];if(!method)fail('recovered Box slot');return method(actor,...args);}
 return{invoke,construct,destroy,properties,newDecoration,dispense,hostStuff,accepts,moveInside,fixRects,runClicks,moreRoom:()=>1};
}
