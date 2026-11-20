import {nativePersistentRetirement} from './native-persistent-retirement.js';
import {nativeSavedToyReadIdentity} from './native-saved-toy-read-identity.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {nativeKitchenPropKind,nativeScenePropModule} from './native-kitchen-prop-tables.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeCaseOptions} from './native-case-options.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFamilyRoomToyConstruction} from './native-family-room-toy-construction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeToyResourceInitialization} from './native-toy-resource-initialization.js';
import {createNativePictureFrameBitmap} from './native-picture-frame-bitmap.js';

export const NATIVE_PICTURE_FRAME_MODULES=Object.freeze(Object.fromEntries([
 ['Toyz/Yellow Picture Frame.toy','04e6fedf42ef597a4b1f9d95237f5afddab5c520370be30693cb40c8d468d3fb','Sprite_Pict_Y1',4],
 ['Toyz/Blue Picture Frame.toy','55211df7f89291f91718342fa5f3c29d74d334275acacaf6d91072281ccbb1d5','Sprite_Pict_B1',5],
 ['Toyz/Brown Picture Frame.toy','99482c125565352773baaac56be288df8e45c2367865f7283fbf9fdff0dbc2a7','Sprite_Pict_D1',9],
 ['Toyz/Green Picture Frame.toy','db7b4c4baa73197515dd63929f38cd719e86678ea4edcea21e6bdcf99b643697','Sprite_Pict_D2',3],
 ['Toyz/Red Picture Frame.toy','4a21c44e2ef753095f1fa95889621064e90fe0cb5e55500eb09f45145e9ea6a4','Sprite_Pict_R1',2]
].map(([container,sha256,prefix,color])=>[container,Object.freeze({sha256,prefix,color})])));

const modules=new WeakMap(),roots=new WeakSet(),hosts=new WeakSet(),banners=new WeakSet(),fixed=address=>Object.freeze({address});
const base=[0x5ab954,0x5ab920,0x5ab910,0x5ab900].map(fixed),exe=[0x5b1998,0x5b1964,0x5b1954,0x5b1944].map(fixed);
export const isNativePictureFrameTable=table=>roots.has(table);
export const isNativePictureFrameHostTable=table=>hosts.has(table);
export const isNativePictureFrameBannerTable=table=>banners.has(table);
export function nativePictureFrameTables(module){
 const source=NATIVE_PICTURE_FRAME_MODULES[module?.container];
 if(!source||module.sha256!==source.sha256)throw Error('Native Picture Frame requires verified original module.');
 if(!modules.has(module)){const opaque=rva=>Object.freeze({module,rva}),t={root:opaque(0x249c),host:opaque(0x2468),member:opaque(0x2458),head:opaque(0x2448),vb:Object.freeze({module,rva:0x27a0,field0:-0x130,field4:0x3ef0}),hostVb:Object.freeze({module,rva:0x2798,field0:-4,field4:0xbec})};modules.set(module,t);roots.add(t.root);hosts.add(t.host);banners.add(t.member);}
 return modules.get(module);
}
// Sprite_Pict49f370, Yellow Picture Frame10001110, InitToyExtraCode49f6f0,
// FixRects49fa70 and SetPictureFile49fb50. Bitmap rendering composes the
// recovered bitmap kernels; embedded owners share the actual0x402c allocation.
export function createNativeFamilyRoomPictureFrame(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Picture Frame requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const result=world[n](...a);if(result?.then)fail(`synchronous ${n}`);return result;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??(typeof p==='string'?Uint8Array.from([...p.split('\0')[0]].map(c=>c.charCodeAt(0)).concat(0)):p);
 const ansi=p=>{const b=bytes(p),end=b.indexOf(0);if(end<0)fail('terminated ANSI bytes');return String.fromCharCode(...b.subarray(0,end));};
 function publish(actor,t){const s=actor.execution,vb=s.field130;s.field0=t[0];s.field3430.field0=t[1];s.field364c.field0=t[2];s[`field${(vb.field4+0x130).toString(16)}`].field0=t[3];}
 function project(raw){
  const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length!==0x402c)fail('actual0x402c allocation');
  const actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,v=createNativeHeapRecordViews(heap,raw),tail=v.record(0x3c60,0x3c0);v.pointers.add(0x3c60);
  for(const offset of [0x3c60,0x3c64,0x3c68,0x3c6c,0x3c70,0x3c74]){const key=`field${(offset-0x3c60).toString(16)}`;Object.defineProperty(s,`field${offset.toString(16)}`,{configurable:true,get:()=>tail[key],set:x=>{tail[key]=x;}});}
  Object.defineProperty(s,'flag3c78',{configurable:true,get:()=>tail.flag18,set:x=>{tail.flag18=x;}});
  for(const offset of [0x3d7c,0x3ecc])Object.defineProperty(s,`field${offset.toString(16)}`,{configurable:true,value:heap.bytes(raw,offset,0x150)});
  for(const offset of [0x4020,0x4024,0x4028])v.pointers.add(offset);Object.defineProperty(s,'field4020',{configurable:true,value:v.record(0x4020,12)});return actor;
 }
 function head(actor,vb,hostVb){const s=actor.execution,h=s.field4020;s.field130=vb;s.field3434=hostVb;h.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;h.field8=h;h.field4=h;h.field0=fixed(0x5a76d0);}
 function destroyToyBase(actor){
  const s=actor.execution;publish(actor,base);
  try{const child=s.field3c60;if(!nil(child)){use('deleteNativePictureFrameAwayBitmap',(p,table,slot,flags)=>createNativeTextureBitmap(world).destroy(p,flags),child,child.field0,0,1);s.field3c60=null;}}
  catch(error){if(Number.isInteger(error?.nativeCode))createNativeAlpoDestruction(world).destroy(actor);throw error;}
  createNativeAlpoDestruction(world).destroy(actor);
 }
 function constructBody(actor,virtualBase=0){
  const s=actor.execution;if(virtualBase!==0)head(actor,Object.freeze({address:0x5b1c9c,field0:-0x130,field4:0x3ef0}),Object.freeze({address:0x5b1c94,field0:-4,field4:0xbec}));let stage=0;
  try{createNativeFamilyRoomToyConstruction(world).constructBase(actor,0);stage=1;use('constructNativePictureFrameBitmap',(r,l)=>createNativeTextureBitmap(world).construct(r,l),s.field3d7c,null);stage=2;use('constructNativePictureFrameBitmap',(r,l)=>createNativeTextureBitmap(world).construct(r,l),s.field3ecc,null);}
  catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===2)createNativeTextureBitmap(world).destroy(s.field3d7c,0);if(stage>=1)destroyToyBase(actor);if(virtualBase!==0){const h=s.field4020,links=createNativeReferenceLink(world);while(h.field4!==h)links.unlink(h.field4);h.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(h);}}throw error;}
  publish(actor,exe);s.flag365d=1;s.field366c=5;s.flag3669=0;for(const offset of [0x3c68,0x3c6c,0x3c70,0x3c74])s[`field${offset.toString(16)}`]=0;s.flag3c78=0;return actor;
 }
 function construct(raw,module){const t=nativePictureFrameTables(module),actor=project(raw);head(actor,t.vb,t.hostVb);constructBody(actor,0);publish(actor,[t.root,t.host,t.member,t.head]);return actor;}
 function constructNative(raw,virtualBase=1){return constructBody(project(raw),virtualBase);}
 function invoke(actor,table,slot,...args){
  if(world.invokeNativePictureFrameVirtual!==undefined)return call('invokeNativePictureFrameVirtual',actor,table,slot,...args);
  if(nativeKitchenPropKind(table)==='westposter')return nativeScenePropModule('westposter').factory(world).invoke(actor,table,slot,...args);
  if(isNativePictureFrameTable(table)){
   const s=actor.execution;
   if(slot===0x190){s[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`]=args[1];return;}
   if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),nativeRuntimeMemoryFor(actor).owner(actor)).record(0x140,16);
   if(slot===0x238)return s.flag3bcc;if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
   if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
   if(slot===0x1ac)return updateGeometry(actor,...args);
   if(slot===0x2e0)return createNativeToyResourceInitialization(world).initialize(actor);
   if(slot===0x2e4)return properties(actor,args[0],args[1],table.module);if(slot===0x2e8)return;
   if(slot===0x2ec)return setPicture(actor,...args);
   if(slot===0x2f0)return nativeRuntimeMemoryFor(actor).bytes(nativeRuntimeMemoryFor(actor).owner(actor),0x3c78,260);
   if(slot===0x2f4)return createNativePictureFrameBitmap(world).draw(actor,...args);
   if(slot===0x2f8)return use('buildNativePictureFrameBitmap',a=>createNativePictureFrameBitmap(world).build(a),actor);
  }
  return call('invokeUnknownNativePictureFrameVirtual',actor,table,slot,...args);
 }
 function properties(actor,first,host,module=actor.execution.field0.module){
  const s=actor.execution;if(Number(first)&255){const row=NATIVE_PICTURE_FRAME_MODULES[module?.container];if(!row||row.sha256!==module.sha256)fail('verified frame property module');for(const [id,value]of [[2,21],[6,row.color],[7,12],[8,100]])invoke(actor,s.field0,0x190,id,value);
   const random=world.nextRandom;if(typeof random!=='function')fail('nextRandom');
   for(const [id,mod,base]of [[9,11,80],[10,5,28],[26,11,15]]){const table=s.field0,n=random.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('CRT rand');invoke(actor,table,0x190,id,((n>>2)%mod)+base);}
  }
  return initializeProperties(actor,first,host);
 }
 function automatic(actor,size){const heap=nativeRuntimeMemoryFor(actor),raw=call('getNativePictureFrameStackBytes',actor,size);if(!(raw instanceof Uint8Array)||raw.length!==size)fail('exact automatic byte storage');return heap.registerStackStorage(raw);}
 function formatOption(out,format,name,id){const text=format.replace('%s',ansi(name)).replace('%d',String(id));if(text.length>=out.length)fail('sprintf destination backing');for(let i=0;i<text.length;i++)out[i]=text.charCodeAt(i)&255;out[text.length]=0;}
 function initializeProperties(actor,_first,_host){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),owner=heap.owner(actor),raw=automatic(actor,256),format=world.formatNativePictureFrameOption??formatOption,saved=nativeSavedToyReadIdentity(actor),name=saved?Uint8Array.from(saved.name+'\0',c=>c.charCodeAt(0)):heap.bytes(owner,0x3696,256);
  const write=pattern=>{const r=format.call(world,raw,pattern,name,saved?.id??s.field3694);if(r?.then)fail('synchronous option formatter');};
  const read=(key,out,size,type)=>use('readNativePictureFrameOption',(owner,k,d,n,t,r)=>createNativeOptionStorage(world).read(owner,k,d,n,t,r),world.global6658d0,key,out,size,type,0);
  try{write("%s %d's Physical");read(raw,heap.bytes(owner,0x3669,1),1,3);if(!s.flag3669){use('selectNativePictureFrameSequence',(strip,n)=>createNativeFilmstripPlayback(world).selectNamed(strip,n),s.field3c24,'HangingA');s.field3b6c=-50000;s.flag3b78=1;}
   write("%s %d's PictFile");const destination=heap.bytes(owner,0x3c78,260);read(raw,destination,260,1);invoke(actor,s.field0,0x2ec,destination,0);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function updateGeometry(actor,force){
  const s=actor.execution;if(!(Number(invoke(actor,s.field0,0x238))&255)&&!(Number(force)&255))return;
  const heap=nativeRuntimeMemoryFor(actor),raw=automatic(actor,16),out=createNativeHeapRecordViews(heap,raw).record(0,16),frames=createNativeFilmstripFrames(world);
  try{invoke(actor,s.field0,0x23c,0);const strip=s.field3c24,selected=strip.field112,rect=use('getNativePictureFrameRectangle',(p,o,n)=>frames.rectangle(p,o,n),strip,out,selected),table=s.field0,left=rect.field0,top=rect.field4,bounds=invoke(actor,table,0x28),dx=(bounds.field0-left)|0,dy=(bounds.field4-top)|0,picture=use('getNativePictureFrameRectangle',(p,o,n)=>frames.rectangle(p,o,n),s.field3c24,out,(selected+9)&65535);s.field3c68=picture.field0;s.field3c70=picture.field8;s.field3c6c=picture.field4;s.field3c74=picture.fieldc;
   const l=s.field3c68,t=s.field3c6c,r=s.field3c70,b=s.field3c74;s.field3c68=(l+dx)|0;s.field3c6c=(t+dy)|0;s.field3c70=(r+dx)|0;s.field3c74=(b+dy)|0;heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function setPicture(actor,path,showError){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),bitmap=createNativeTextureBitmap(world),load=p=>use('loadNativePictureFrameBitmap',(b,n,c,f,g)=>bitmap.load(b,n,c,f,g),s.field3d7c,p,0,1,1);
  if(!nil(path)&&bytes(path)[0]){try{
   const loaded=load(path);if(!(Number(loaded)&255)&&(Number(showError)&255))call('showNativePictureFrameLoadError',0x41,path,0x15ad,0x1589,0x84a50000,1);
   const source=bytes(path),count=source.indexOf(0)+1;if(count===0)fail('terminated picture filename');const destination=heap.bytes(heap.owner(actor),0x3c78,heap.bytes(actor).length-0x3c78),src=new DataView(source.buffer,source.byteOffset,source.length),dest=new DataView(destination.buffer,destination.byteOffset,destination.length);let offset=0;for(;offset+4<=count;offset+=4)dest.setUint32(offset,src.getUint32(offset,true),true);for(;offset<count;offset++)destination[offset]=source[offset];
   invoke(actor,s.field0,0x4c,1);const scene=s.field3b64;if(!nil(scene)){const parent=createNativeAlpoDrawPoint(actor,world).castParent(scene);if(!nil(parent)){use('invokeNativePictureFrameSceneVirtual',(p,t,slot,...a)=>createNativeToySceneMembership(world).invokeGeometry(p,t,slot,...a),parent,parent.execution.field0,0x1ac,1);use('invokeNativePictureFrameSceneVirtual',(p,_t,_slot,...a)=>createNativeAlpoDrawPoint(p,world).dirty(...a),parent,parent.execution.field0,0x4c,1);}}
  }catch(error){if(!Number.isInteger(error?.nativeCode))throw error;const state=call('getRawMemoryErrorState'),code=state.code;state.code=0;state.previousCode=code;}}
  if(s.field3d7c.fieldc!==2){s.flag3c78=0;load('\\Art\\AutoBuild\\Picture.bmp');}
  s.field3d7c.field112=0;invoke(actor,s.field0,0x1ac,1);return invoke(actor,s.field0,0x2f8);
 }
 // Complete Sprite_Pict49f4c0..49f6e0; frame contains actor and two256-byte keys.
 function destroy(actor){const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),automatic=call('getNativePictureFrameDestructionStackBytes',actor,0x204);if(!(automatic instanceof Uint8Array)||automatic.length!==0x204)fail('actual516-byte automatic frame');const raw=heap.registerStackStorage(automatic);heap.writePointer(raw,0,actor);publish(actor,exe);
  const embedded=offset=>use('destroyNativePictureFrameEmbeddedBitmap',(p)=>createNativeTextureBitmap(world).destroy(p,0),s['field'+offset.toString(16)]);
  const steps=[()=>destroyToyBase(actor),()=>embedded(0x3d7c),()=>embedded(0x3ecc)];let stage=2;
  const shell=()=>call('getShlGlobals'),remove=key=>use('removeNativePictureFrameOption',(o,k)=>createNativeCaseOptions(world).removeOption(o,k),world.global6658d0,key),write=(key,value,size,type)=>use('writeNativePictureFrameOption',(o,k,v,n,t)=>createNativeOptionWriting(world).write(o,k,v,n,t),world.global6658d0,key,value,size,type);
  try{
   if(!nil(shell())&&shell().flag2c&&(nil(shell())||shell().field30!==0)&&!call('getNativeShellGlobalStorage').global668a84.flag10){
    const physical=world.invokeNativePictureFrameDestructionVirtual===undefined?s.flag366a:call('invokeNativePictureFrameDestructionVirtual',actor,s.field0,0x178);
    if((physical&255)&&!(s.field39a8&0x200)){
     const physicalKey=heap.bytes(raw,260,256),fileKey=heap.bytes(raw,4,256),format=world.formatNativePictureFrameOption??formatOption,name=heap.bytes(actor,0x3696,256);
     format(physicalKey,"%s %d's Physical",name,(s.field3694<<16)>>16);format(fileKey,"%s %d's PictFile",name,(s.field3694<<16)>>16);
     if(shell().flag2d||nativePersistentRetirement(actor)){write(physicalKey,heap.bytes(actor,0x3669,1),1,3);const filename=heap.bytes(actor,0x3c78);const first=(filename[0]<<24)>>24;
      // Original compares a signed byte with0x2f30; even empty filenames take write.
      if(first!==0x2f30){const end=filename.indexOf(0);if(end<0)fail('terminated picture filename');write(fileKey,filename,end+1,1);}else remove(fileKey);
     }else{remove(physicalKey);remove(fileKey);}
    }
   }
   while(stage>=0){const index=stage--;steps[index]();}heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){while(stage>=0){const index=stage--;steps[index]();}heap.releaseStackStorage(raw);}throw error;}
 }
 function deleteActor(actor,flags,capturedTable=actor.execution.field0){if(!isNativePictureFrameTable(capturedTable))fail('canonical captured deleting root');destroy(actor);createNativeReferenceHeadDestruction(world).destroy(actor.execution.field4020);if(flags&1)call('freeNativePetConstruction',actor);return actor;}
 return {project,construct,constructNative,constructBody,destroyToyBase,destroy,deleteActor,properties,initializeProperties,updateGeometry,setPicture,invoke};
}
