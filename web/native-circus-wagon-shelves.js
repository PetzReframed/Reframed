import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAlpoPhysics} from './native-alpo-physics.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {registerNativeScenePropTables,registerNativeScenePropModule} from './native-kitchen-prop-tables.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativeHostSavedObjects} from './native-host-saved-objects.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput,NATIVE_WORLD_OUTPUT_PREDICATE} from './native-world-frame-output.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from './native-family-room-toy-construction.js';
import {nativeStarterToyKind,nativeStarterToyHostKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind,nativeAdoptionBallHostKind} from './native-adoption-ball-construction.js';
import {isNativePictureFrameTable,isNativePictureFrameHostTable} from './native-family-room-picture-frame.js';
import {isNativeEnchantedBoxTable,isNativeEnchantedBoxHostTable} from './native-enchanted-box-construction.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeToyCasePlacement} from './native-toy-case-placement.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {createNativeCaseDropTarget} from './native-case-drop-target.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {createNativeSpriteTreatBox} from './native-sprite-treat-box.js';
import {createNativeCoalBag} from './native-coal-bag.js';
import {createNativeSpriteBask} from './native-sprite-bask.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';

// Complete Sprite_WagonShelves in Circus.env1110..2161. It is an Alpo Host,
// not a toy or cabinet alias, and draws only its contained toys' Away frames.
const SHA='3e38b03c3bc5c99e71a8027bbc93da3d1759b0eeafd5387427b52cfdcd632768';
const modules=new WeakMap(),roots=new WeakSet(),hosts=new WeakSet(),projected=new WeakSet();
export const isNativeCircusWagonTable=t=>roots.has(t);
export const isNativeCircusWagonHostTable=t=>hosts.has(t);
export function nativeCircusWagonTables(module){
 if(module?.container!=='Area/Circus.env'||module.sha256!==SHA)throw Error('Native Circus Wagon requires verified original module.');
 if(!modules.has(module)){const t=rva=>Object.freeze({module,rva}),row=Object.freeze({root:t(0x6650),host:t(0x661c),member:t(0x660c),head:t(0x65fc),vb:Object.freeze({module,rva:0x6934,field0:-0x130,field4:0x3b70}),hostVb:Object.freeze({module,rva:0x692c,field0:-4,field4:0x86c})});modules.set(module,row);roots.add(row.root);hosts.add(row.host);registerNativeScenePropTables('circuswagon',row.root,row.host);}return modules.get(module);
}
export function nativeCircusWagonView(value){
 const heap=nativeRuntimeMemoryFor(value),raw=heap?.owner(value);if(!heap||heap.bytes(raw).length!==0x3cac)throw Error('Native Circus Wagon requires exact shared3cac allocation.');
 const actor=createNativeActorStorage(heap,raw,'alpo');if(!projected.has(actor)){const v=createNativeHeapRecordViews(heap,raw),s=actor.execution;for(let o=0x3c60;o<0x3ca0;o+=4)v.pointers.delete(o);for(const o of[0x3c84,0x3c90,0x3ca0,0x3ca4,0x3ca8])v.pointers.add(o);const tail=v.record(0x3c60,0x40);for(let o=0;o<0x40;o+=4)Object.defineProperty(s,'field'+(0x3c60+o).toString(16),{configurable:true,get:()=>tail['field'+o.toString(16)],set:x=>{tail['field'+o.toString(16)]=x;}});Object.defineProperty(s,'field3ca0',{configurable:true,value:v.record(0x3ca0,12)});projected.add(actor);}if(raw instanceof Uint8Array&&!raw.execution)for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));return actor;
}
export function createNativeCircusWagonShelves(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,native=e=>Number.isInteger(e?.nativeCode);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Circus Wagon requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Circus Wagon requires synchronous ${n}.`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const text=x=>typeof x==='string'?x.split('\0')[0]:String.fromCharCode(...(nativeRuntimeMemoryFor(x)?.bytes(x)??x)).split('\0')[0];
 const divide=(a,b)=>{a|=0;b|=0;if(b===0||(a===-2147483648&&b===-1))throw Object.assign(Error('Native Circus Wagon IDIV fault.'),{nativeCode:0xc0000094});return Math.trunc(a/b)|0;};
 const half=a=>Math.trunc((a|0)/2)|0,random=()=>call('nextRandom')>>2;
 const row=(p,o,n)=>{const heap=nativeRuntimeMemoryFor(p),owner=heap.owner(p),start=heap.bytes(p).byteOffset-heap.bytes(owner).byteOffset;return createNativeHeapRecordViews(heap,owner).record(start+o,n);};
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Circus Wagon allocation failure.'),{nativeCode:e.code});}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function automatic(actor,n,body){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeCircusWagonStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)throw Error(`Native Circus Wagon requires exact${n} automatic bytes.`);const raw=heap.registerStackStorage(bytes),f={heap,raw,views:createNativeHeapRecordViews(heap,raw)};try{const r=body(f);heap.releaseStackStorage(raw);return r;}catch(e){if(native(e))heap.releaseStackStorage(raw);throw e;}}
 function localWorld(){return new Proxy(world,{get(o,k){const v=Reflect.get(o,k);if(v!==undefined)return typeof v==='function'?v.bind(world):v;if(k==='isAlpoInitializationPet')return()=>false;if(k==='getAlpoInitializationId')return()=>209;return undefined;}});}
 function construct(raw,module,virtualBase=1){const actor=nativeCircusWagonView(raw),s=actor.execution,t=nativeCircusWagonTables(module);let head;
  if(virtualBase!==0){s.field130=t.vb;s.field3434=t.hostVb;head=s.field3ca0;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(e){if(native(e)&&head)createNativeReferenceHeadDestruction(world).destroy(head);throw e;}
  let stage=0;try{s.field3c84=null;s.field3c88=0;s.field3c8c=0;s.field3c84=allocate(0);stage=1;s.field3c90=null;s.field3c94=0;s.field3c98=0;s.field3c90=allocate(0);}catch(e){if(native(e)){if(stage){free(s.field3c84);s.field3c84=null;}createNativeAlpoDestruction(localWorld()).destroy(actor);if(head)createNativeReferenceHeadDestruction(world).destroy(head);}throw e;}
  const vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;for(const o of[0x3665,0x3667,0x3668,0x3669,0x366a])s['flag'+o.toString(16)]=0;for(let o=0x3c60;o<=0x3c80;o+=4)s['field'+o.toString(16)]=0;return actor;
 }
 const toyKind=t=>nativeFamilyRoomToyKind(t)??nativeStarterToyKind(t)??nativeAdoptionBallKind(t)??((isNativePictureFrameTable(t)||isNativeEnchantedBoxTable(t))?'other':null);
 function child(actor,slot,...args){return childAt(actor,actor.execution.field0,slot,...args);}
 function childAt(actor,t,slot,...args){const s=actor.execution;if(world.invokeNativeCircusWagonChildVirtual!==undefined)return call('invokeNativeCircusWagonChildVirtual',actor,t,slot,...args);const kind=toyKind(t);
  if(kind||t===NATIVE_CASE_TABLES.root){if(slot===0x34){const right=s.field148,left=s.field140,top=s.field144,bottom=s.field14c,p=args[0];p.field0=half((right+left)|0);p.field4=half((bottom+top)|0);return p;}if(slot===0x144)return s.flag365d;if(slot===0x210)return createNativeCaseDropTarget(world).children(actor);}
  if(kind){if(slot===0x68)return s.flag1c8;if(slot===0x20)return 1;if(slot===0x18c)return s['field'+(0x3ac4+Math.imul(args[0],4)).toString(16)];if(slot===0x1c4)return s.field3b98;if(slot===0x1c8){s.field3b98=args[0];return;}if(slot===0x190){s['field'+(0x3ac4+Math.imul(args[0],4)).toString(16)]=args[1];return;}
   if(slot===0x1a8)return Number(kind==='tbox'||kind==='bask'||kind==='coalbag');if(slot===0x1cc){if(kind==='bask')return createNativeSpriteBask(world).putStuffInShelf(actor);return;}
   if(slot===0x2cc)return createNativeToyCasePlacement(world).away(actor,...args);
   if(slot===0x2d4){const rect=row(actor,0x140,16),copy={field0:rect.field0,field4:rect.field4,field8:rect.field8,fieldc:rect.fieldc};let film=s.field3c60;if(film instanceof Uint8Array)film=createNativeTextureBitmapStorage(film);return createNativeTextureDrawing(world).draw(film,(film.field112<<16)>>16,args[0],copy,copy,253);}
   if(slot===0x1f0)return spurtFromShelf(actor,...args);
  }
  if(slot===0x240)return createNativeSceneCandidateQuery(world).invokeActor(actor,slot);
  return createNativeToyUpdateVirtuals(world)(actor,t,slot,...args);
 }
 function spurtFromShelf(actor,speed,angle){const captured=actor.execution.field0,b=nativeRuntimeMemoryFor(actor).bytes(actor),d=new DataView(b.buffer,b.byteOffset,b.byteLength);d.setFloat64(0x3bd0,speed|0,true);d.setFloat64(0x3bd8,angle|0,true);return world.invokeNativeCircusWagonPhysics===undefined?createNativeAlpoPhysics(world).invoke(actor,captured,0x2c0,1):call('invokeNativeCircusWagonPhysics',actor,captured,0x2c0,1);}
 function hostChild(host,slot,...args){const table=host.field0;if(world.invokeNativeCircusWagonNestedHost!==undefined)return call('invokeNativeCircusWagonNestedHost',host,table,slot,...args);if(isNativeCircusWagonHostTable(table))return invokeHost(host,table,slot,...args);const k=nativeFamilyRoomToyHostKind(table),heap=nativeRuntimeMemoryFor(host),actor=heap?createNativeActorStorage(heap,heap.owner(host)):null;
  if(slot===0x14&&k==='coalbag')return createNativeCoalBag(world).moveInside(actor,...args);if(slot===0x14&&k==='tbox')return createNativeSpriteTreatBox(world).moveInside(actor,...args);if(slot===0x14&&k==='bask')return createNativeSpriteBask(world).moveInside(actor,...args);
  if(slot===0x14&&(k||nativeStarterToyHostKind(table)||nativeAdoptionBallHostKind(table)||isNativePictureFrameHostTable(table)||isNativeEnchantedBoxHostTable(table))){createNativeSceneMembership(world).moveToArea(world.global66a810,args[0],host,-1);return 1;}return call('invokeUnknownNativeCircusWagonHostVirtual',host,table,slot,...args);
 }
 function withVector(actor,n,offset,body){return automatic(actor,n,f=>{f.views.pointers.add(offset);const v=f.views.record(offset,12);v.field0=null;v.field4=0;v.field8=0;v.field0=allocate(0);let live=true;try{const r=body(f,v);live=false;free(v.field0);if(f.clearVectorOnSuccess)v.field0=null;return r;}catch(e){if(native(e)&&live){free(v.field0);v.field0=null;}throw e;}});}
 function query(actor,f,vector,offset,toys){for(const o of[offset,offset+4,offset+8])f.views.pointers.add(o);const p=f.views.record(offset,16),output=createNativeWorldFrameOutput(world);output.constructPredicate(p,0);const t=toys?Object.freeze({address:0x5b696c}):NATIVE_WORLD_OUTPUT_PREDICATE;p.field0=t;let alive=true;
  try{const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return(filter,table,slot,a)=>{if((table===t||table?.address===t.address)&&(slot===0xc||slot===0x14)){if(nil(a)||low(child(a,0x68)))return null;return!toys||low(child(a,0x20))?a:null;}return call(k,filter,table,slot,a);};const v=Reflect.get(o,k);return typeof v==='function'?v.bind(world):v;}});createNativeSceneCandidateQuery(adapter).enumerate(actor.execution.field3430,vector,p,1);alive=false;output.destroyPredicate(p);}catch(e){if(native(e)&&alive)output.destroyPredicate(p);throw e;}
  return i=>f.heap.readPointer(vector.field0,i*4);
 }
 function resize(actor,offset,count,width){const s=actor.execution,k=n=>'field'+(offset+n).toString(16),old=s[k(0)];s[k(8)]=count;const fresh=allocate(Math.imul(count,width)),before=s[k(4)];s[k(0)]=fresh;nativeRuntimeMemoryFor(fresh).bytes(fresh).fill(0,0,Math.imul(before,width));const length=s[k(4)],target=s[k(0)];for(let i=0;i<length*width;i+=4)row(target,i,4).field0=row(old,i,4).field0;free(old);const current=s[k(4)],wanted=s[k(8)];if(current<wanted)nativeRuntimeMemoryFor(s[k(0)]).bytes(s[k(0)]).fill(0,current*width,wanted*width);s[k(4)]=wanted;}
 function gridCells(actor){const s=actor.execution;for(let i=0;i<s.field3c88;i++){const r=row(s.field3c84,i*16,16),y=divide(i,s.field3c70),x=(i%s.field3c70)|0;r.field0=(s.field3c60+Math.imul(x,s.field3c7c))|0;r.field4=(s.field3c64+Math.imul(y,s.field3c80))|0;r.field8=(s.field3c60+Math.imul(x+1,s.field3c7c))|0;r.fieldc=(s.field3c64+Math.imul(y+1,s.field3c80))|0;}}
 function configureGrid(actor){return automatic(actor,12,()=>gridCells(actor));}
 function initialize(actor,id,rect,name,library,columns,rows){actor=nativeCircusWagonView(actor);const s=actor.execution;return automatic(actor,0x440,f=>{
  const initialRoot=s.field0,info=createNativeBreedLoadInfo(world).construct(f.heap.bytes(f.raw,16,0x430),id,text(name));invoke(actor,initialRoot,0x1f4,info,5);s.field3b6c=-50000;s.flag3b78=1;if(s.flag136!==1){s.flag137=1;s.flag13c=1;s.flag136=1;}invoke(actor,s.field0,0x2c,rect);
  s.field3c60=rect.field0;s.field3c68=rect.field8;s.field3c64=rect.field4;s.field3c6c=rect.fieldc;s.field4=nil(library)?null:use('cloneNativeCircusWagonLibrary',l=>createNativeResourceLibrary(world).clone(l),library);
  s.field3c70=columns;s.field3c74=rows;s.field3c78=Math.imul(columns,rows);s.field3c7c=divide((rect.field8-rect.field0)|0,columns);s.field3c80=divide((rect.fieldc-rect.field4)|0,rows);resize(actor,0x3c84,s.field3c78,16);resize(actor,0x3c90,s.field3c78,8);
  for(let i=0;i<s.field3c78;i++){const x=row(s.field3c90,i*8,4);x.field0=(random()%6-3)|0;row(s.field3c90,i*8+4,4).field0=-5;}
  use('registerNativeCircusWagon',a=>createNativePetUtilitySprites(a,world).register(a),actor);gridCells(actor);
  use('initializeNativeCircusWagonHost',(h,...a)=>createNativeHostInitialization(actor,world).init(h,...a),s.field3430,2,1,s.field3c78);s.flag353a=1;invokeHost(s.field3430,s.field3430.field0,0xc);use('moveNativeCircusWagonHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),actor);
 });}
 function inside(p,r){const x=p.field0;if(x<r.field0||x>=r.field8)return false;const y=p.field4;return y>=r.field4&&y<r.fieldc;}
 function dropTest(actor,target){actor=nativeCircusWagonView(actor);const s=actor.execution;return automatic(actor,8,f=>{const point=f.views.record(0,8),returned=child(target,0x34,point),rect=invoke(actor,s.field0,0x28),getShell=world.getShlGlobals;if(typeof getShell!=='function')throw Error('Native Circus Wagon requires getShlGlobals.');const mouse=()=>{const sh=getShell.call(world);return{get field0(){return sh.field2f8;},get field4(){return sh.field2fc;}};};if(!inside(returned,rect)&&!inside(mouse(),invoke(actor,s.field0,0x28)))return 0;if(low(child(target,0x144))&&!low(child(target,0x210))&&s.field353c===2){const next=child(target,0x34,point),interior=row(actor,0x3c60,16);if(inside(next,interior)||inside(mouse(),interior))return 2;}const host=s.field3b64;return nil(host)?0:Number(!nil(castNativeStartupArea(host,world)));});}
 function moveInside(host,alpo,source){const actor=nativeCircusWagonView(host),s=actor.execution;return withVector(actor,0x3c,0x30,(f,vector)=>{
  const p=child(alpo,0x34,f.views.record(0x18,16)),px=p.field0,py=p.field4,at=query(actor,f,vector,0x18,false);
  const distance=i=>{const c=row(s.field3c84,i*16,16),y=half((c.fieldc+c.field4)|0),x=half((c.field8+c.field0)|0),dx=(x-px)|0,dy=(y-py)|0;return Math.sqrt(dx*dx+dy*dy);};
  const nearest=accept=>{let best=32000,index=-1;for(let i=0;i<s.field3c78;i++){if(!accept(i))continue;const d=distance(i);if(best>d){best=d;index=i;}}return index;},as=alpo.execution;
  if(as.field3670!==-1){const index=nearest(i=>{const a=at(i);if(nil(a))return false;const key=as.field3670;if(child(a,0x18c,2)!==key)return false;return low(child(at(i),0x1a8));});if(index!==-1){const result=Number(hostChild(at(index).execution.field3430,0x14,alpo,0))&255;f.clearVectorOnSuccess=true;return result;}}
  let index=-1;if(as.field3674!==-1&&low(child(alpo,0x1a8))){index=nearest(i=>{const a=at(i);if(nil(a))return false;const key=as.field3674;return child(a,0x18c,2)===key;});if(index!==-1)hostChild(as.field3430,0x14,at(index),0);}
  if(index===-1)index=nearest(i=>nil(at(i)));
  if(index===-1){if(!nil(source)&&low(child(source,0x240))){const table=as.field0,value=random()%256-128;childAt(alpo,table,0x1f0,30,value);}return 0;}
  use('moveNativeCircusWagonChild',(m,a,h,i)=>createNativeSceneMembership(world).moveToArea(m,a,h,i),world.global66a810,alpo,s.field3430,index);
  if(!nil(source))use('notifyNativeCircusWagonEvent',(...a)=>createNativeAlpoDestruction(world).notify(...a),1,alpo,source,0);
  const jitter=row(s.field3c90,index*8,8);jitter.field0=random()%6-3;row(s.field3c90,index*8+4,4).field0=-5;
  const point=row(s.field3c90,index*8,8),rect=row(s.field3c84,index*16,16),captured=as.field0;childAt(alpo,captured,0x2cc,(divide(index,s.field3c70)-s.field3c74+5)|0,rect,point);child(alpo,0x1cc);return 1;
 });}
 function fixRects(actor,force){actor=nativeCircusWagonView(actor);const s=actor.execution;return withVector(actor,28,0,(f,v)=>{if(!low(invoke(actor,s.field0,0x238))&&!low(force))return;invoke(actor,s.field0,0x23c,0);if(!low(s.field3430.flag8))return;const at=query(actor,f,v,12,true);for(let i=0;i<s.field3c78;i++){const a=at(i);if(!nil(a)){const pointer=s.field3c90,captured=a.execution.field0,point=row(pointer,i*8,8),rect=row(s.field3c84,i*16,16);childAt(a,captured,0x2cc,(divide(i,s.field3c70)-s.field3c74+5)|0,rect,point);}}});}
 function draw(actor,clip,bounds,destination,flags){actor=nativeCircusWagonView(actor);const s=actor.execution;return withVector(actor,28,0,(f,v)=>{const at=query(actor,f,v,12,true);for(let i=0;i<s.field3c78;i++){const a=at(i);if(!nil(a))child(a,0x2d4,destination);}});}
 function fillToy(host,name,selector,index){const actor=nativeCircusWagonView(host),s=actor.execution,member=s.field3430;if(!nil(nativeRuntimeMemoryFor(member.field110).readPointer(member.field110,index*4)))return null;return automatic(actor,0x104,f=>{const path=f.heap.bytes(f.raw),encoded=Uint8Array.from('\\Resource\\Toyz\\'+text(name)+'.toy\0',c=>c.charCodeAt(0));path.set(encoded);const loaded=use('loadNativeHostToyDownload',(t,p,i)=>createNativeDownloadLoading(world,f.heap).load(t,p,i),2,path,selector),table=loaded?.execution?.field0??loaded?.field0,toy=world.castNativeHostToyDownload===undefined&&(nil(loaded)||toyKind(table))?loaded:call('castNativeHostToyDownload',loaded,'XDownload','ToySprite');if(nil(toy))return null;createNativeAdoptionStarterToyInitialization(world).invoke(toy,toy.execution.field0,0x2d8,1,0);use('moveNativeCircusWagonChild',(m,a,h,i)=>createNativeSceneMembership(world).moveToArea(m,a,h,i),world.global66a810,toy,member,index);return toy;});}
 function fillOnce(host,mode,explicit){if(low(explicit))return;for(const[name,index]of[['Gold Hoop',2],['Short Stool',5],['Red And Yellow Circus Ball',6],['Confetti Ball',3],['Confetti Ball',4]])invokeHost(host,host.field0,0x24,name,0,index);}
 function* hostUpdateTask(actor,runAlpo){actor=nativeCircusWagonView(actor);yield*runAlpo(actor);invoke(actor,actor.execution.field0,0x1ac,0);}
 function deleteActor(actor,flags=1,table=actor.execution?.field0){actor=nativeCircusWagonView(actor);if(!isNativeCircusWagonTable(table))throw Error('Native Circus Wagon requires canonical deleting table.');const s=actor.execution,t=nativeCircusWagonTables(table.module),owner=nativeRuntimeMemoryFor(actor).owner(actor);
  automatic(actor,4,f=>{f.views.pointers.add(0);f.views.record(0,4).field0=actor;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(s.field130.field4+0x130).toString(16)].field0=t.head;
   const jitter=s.field3c90,release=world.freeNativePetConstruction;if(typeof release!=='function')throw Error('Native Circus Wagon requires freeNativePetConstruction.');const capturedFree=p=>{if(!nil(p)){const r=release.call(world,p);if(r?.then)throw Error('Native Circus Wagon requires synchronous freeNativePetConstruction.');}};let stage=1;
   try{capturedFree(jitter);s.field3c90=null;stage=0;capturedFree(s.field3c84);s.field3c84=null;stage=-1;use('destroyNativeCircusWagonAlpo',a=>createNativeAlpoDestruction(localWorld()).destroy(a),actor);}
   catch(e){if(native(e)&&stage>=0){if(stage===1){free(s.field3c84);s.field3c84=null;}use('destroyNativeCircusWagonAlpo',a=>createNativeAlpoDestruction(localWorld()).destroy(a),actor);}throw e;}
  });createNativeReferenceHeadDestruction(world).destroy(s.field3ca0);if(Number(flags)&1)free(owner);return actor;
 }
 function invoke(actor,table,slot,...args){if(world.invokeNativeCircusWagonVirtual!==undefined)return call('invokeNativeCircusWagonVirtual',actor,table,slot,...args);if(!isNativeCircusWagonTable(table))return call('invokeUnknownNativeCircusWagonVirtual',actor,table,slot,...args);actor=nativeCircusWagonView(actor);const s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0],table);if(slot===0x188)return 209;if(slot===0x2d8)return initialize(actor,...args);if(slot===0x74)return draw(actor,...args);if(slot===0x1a4)return dropTest(actor,...args);if(slot===0x1ac)return fixRects(actor,...args);
  if(slot===0x1f4)return use('initializeNativeCircusWagonAlpo',(a,...x)=>createNativeAlpoInitialization(a,localWorld()).initAlpoSprite(...x),actor,...args);if(slot===0x28)return row(actor,0x140,16);if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);if(slot===0x238)return s.flag3bcc;if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
  return call('invokeUnknownNativeCircusWagonVirtual',actor,table,slot,...args);
 }
 function invokeHost(host,table,slot,...args){if(world.invokeNativeCircusWagonHostVirtual!==undefined)return call('invokeNativeCircusWagonHostVirtual',host,table,slot,...args);if(!isNativeCircusWagonHostTable(table))return call('invokeUnknownNativeCircusWagonHostVirtual',host,table,slot,...args);if(slot===0xc)return use('loadNativeCircusWagonChildren',h=>createNativeHostSavedObjects(world).load(h),host);if(slot===0x14)return moveInside(host,...args);if(slot===0x1c)return fillOnce(host,...args);if(slot===0x24)return fillToy(host,...args);return call('invokeUnknownNativeCircusWagonHostVirtual',host,table,slot,...args);}
 return{construct,initialize,configureGrid,spurtFromShelf,invoke,invokeHost,fillOnce,fillToy,dropTest,moveInside,fixRects,draw,hostUpdateTask,deleteActor};
}
registerNativeScenePropModule('circuswagon',{view:nativeCircusWagonView,factory:createNativeCircusWagonShelves});
