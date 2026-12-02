import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFamilyRoomPictureFrame} from './native-family-room-picture-frame.js';
import {createNativeFamilyRoomToyPhases} from './native-family-room-toy-phases.js';
import {createNativePictureFrameBitmap} from './native-picture-frame-bitmap.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {registerNativeScenePropTables,registerNativeScenePropModule,nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {nativeWildWestPropTables} from './native-wild-west-props.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {nativeStackStorage} from './native-stack-storage.js';
import {compressNativeStack} from './native-stack-compress.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeApplicationNotice} from './native-application-notice.js';
import {createNativeActorRemoval} from './native-actor-removal.js';

// Wild West.env WantedPoster3430/3590/36c0/38f0/3b10. Inherits Sprite_Pict.
const cache=new WeakMap(),views=new WeakMap();
export function nativeWildWestPosterTables(module){
 nativeWildWestPropTables(module);
 if(!cache.has(module)){const t=rva=>Object.freeze({module,rva}),row=Object.freeze({root:t(0xaac8),host:t(0xaa94),member:t(0xaa84),head:t(0xaa74),vb:Object.freeze({module,rva:0xadcc,field0:-0x130,field4:0x3ef0}),hostVb:Object.freeze({module,rva:0xadc4,field0:-4,field4:0xbec})});registerNativeScenePropTables('westposter',row.root,row.host);cache.set(module,row);}return cache.get(module);
}
export function nativeWildWestPosterView(raw){const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length!==0x402c)throw Error('Native Wanted Poster requires exact shared402c owner.');const owner=heap.owner(raw);let actor=views.get(owner);if(!actor){actor=createNativeFamilyRoomPictureFrame({}).project(owner);views.set(owner,actor);}if(raw instanceof Uint8Array&&!raw.execution)for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));return actor;}
export function createNativeWildWestPoster(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Wanted Poster requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Wanted Poster requires synchronous ${n}.`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),picture=createNativeFamilyRoomPictureFrame(world),films=createNativeFilmstripLoading(world),frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world);
 function stack(actor,n){const h=nativeRuntimeMemoryFor(actor),bytes=call('getNativeWildWestPosterStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)throw Error('Native Wanted Poster requires exact automatic bytes.');const raw=h.registerStackStorage(bytes);return{h,raw,v:createNativeHeapRecordViews(h,raw),release:()=>h.releaseStackStorage(raw)};}
 function install(s,t){s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(s.field130.field4+0x130).toString(16)].field0=t.head;}
 function construct(raw,module,virtualBase=1){const actor=nativeWildWestPosterView(raw),s=actor.execution,t=nativeWildWestPosterTables(module),scope=stack(actor,12);let head;
  try{if(virtualBase!==0){s.field130=t.vb;s.field3434=t.hostVb;head=s.field4020;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=Object.freeze({address:0x5a76d0});}picture.constructBody(actor,0);install(s,t);s.flag3667=0;s.flag365d=0;s.flag366a=1;scope.release();return actor;}
  catch(e){if(Number.isInteger(e?.nativeCode)){if(head)createNativeReferenceHeadDestruction(world).destroy(head);scope.release();}throw e;}
 }
 function allocateFilm(){const raw=call('allocateNativePetConstruction',0x150);if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter='336';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Wanted Poster Filmstrip allocation failed.'),{nativeCode:e.code});}
 function initialize(actor,id,library,point){actor=nativeWildWestPosterView(actor);const s=actor.execution,row=nativeWildWestPropTables(s.field0.module),{h,raw,v,release}=stack(actor,0x450);let pending=null;
  try{h.writePointer(raw,8,actor);const info=createNativeBreedLoadInfo(world).construct(h.bytes(raw,0x20,0x430),id,'WantedA');invoke(actor,s.field0,0x1f4,info,4);invoke(actor,s.field0,0x190,0,4);s.field4=nil(library)?null:use('cloneNativeWildWestPosterLibrary',l=>createNativeResourceLibrary(world).clone(l),library);
   pending=allocateFilm();h.writePointer(raw,0x18,pending);const film=use('constructNativeWildWestPosterFilmstrip',(p,l)=>films.construct(p,l),pending,s.field4);film.field0=row.film;film.field8=row.texture;pending=null;s.field3c24=film;use('loadNativeWildWestPosterFilmstrip',(f,p)=>films.load(f,p),s.field3c24,'\\Art\\Sprites\\Area\\WildWest\\Want_X1.spr');playback.reset(s.field3c24,0);const index=frames.find(s.field3c24,'Hanging'),q=s.field3c24.field114;compressNativeStack(nativeStackStorage(q));const slots=nativeStackStorage(q);slots.words[slots.field90]=(index<<16)>>16;slots.field90=(slots.field90+1)|0;
   use('registerNativeWildWestPoster',a=>createNativePetUtilitySprites(a,world).register(a),actor);use('moveNativeWildWestPosterHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),actor);const y=point.field4,x=point.field0,table=s.field0;invoke(actor,table,0x38,v.record(0x10,8),x,y);invoke(actor,s.field0,0x2e4,0,null);use('loadNativeWildWestPosterSounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,'\\Art\\Sprites\\Area\\WildWest\\Sounds_Area_WildWest_Poster.txt');s.field3b6c=world.restoredRoomSet?.['Wild West']?-55000:-50000;s.flag3b78=1;release();
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(pending!==null)call('freeNativePetConstruction',pending);release();}throw e;}
 }
 function geometry(actor,force){actor=nativeWildWestPosterView(actor);const s=actor.execution,{v,release}=stack(actor,0x90);
  try{if(!(Number(invoke(actor,s.field0,0x238))&255)&&!(Number(force)&255)){release();return;}invoke(actor,s.field0,0x23c,0);const selected=(s.field3c24.field112<<16)>>16,current=(s.field3c24.field112<<16)>>16,rect=use('getNativeWildWestPosterRectangle',(f,out,n)=>frames.rectangle(f,out,n),s.field3c24,v.record(0x6c,16),current),top=rect.field4,left=rect.field0,bounds=invoke(actor,s.field0,0x28),dy=(bounds.field4-top)|0,dx=(bounds.field0-left)|0;
   const p=use('getNativeWildWestPosterRectangle',(f,out,n)=>frames.rectangle(f,out,n),s.field3c24,v.record(0x4c,16),(selected+1)<<16>>16);s.field3c68=p.field0;s.field3c70=p.field8;s.field3c6c=p.field4;s.field3c74=p.fieldc;s.field3c68=(s.field3c68+dx)|0;s.field3c6c=(s.field3c6c+dy)|0;s.field3c70=(s.field3c70+dx)|0;s.field3c74=(s.field3c74+dy)|0;release();
  }catch(e){if(Number.isInteger(e?.nativeCode))release();throw e;}
 }
 function clicks(actor){actor=nativeWildWestPosterView(actor);const s=actor.execution,{release}=stack(actor,24);
  try{if(nil(invoke(actor,s.field0,0x21c))&&nil(world.global66a088.fieldc)&&nil(world.global66a098.fieldc)&&call('getShlGlobals').flag2da&&!call('getShlGlobals').flag2db){const mouse=call('getShlGlobals'),rect=invoke(actor,s.field0,0x28);if(mouse.field2f8>=rect.field0&&mouse.field2f8<rect.field8&&mouse.field2fc>=rect.field4&&mouse.field2fc<rect.fieldc)invoke(actor,s.field0,0x194);}release();}
  catch(e){if(Number.isInteger(e?.nativeCode))release();throw e;}
 }
 // Inherited Sprite_Pict49f7c0: only code and actor are initialized in20B notice.
 function clicked(actor){const {h,raw,v,release}=stack(actor,20);try{v.record(0,20).field0=13;h.writePointer(raw,12,actor);use('queueNativeWildWestPosterNotice',(owner,row)=>createNativeApplicationNotice(world).queue(owner,row),world.global6587e0,raw);release();}catch(e){if(Number.isInteger(e?.nativeCode))release();throw e;}}
 function* hostUpdateTask(actor,runAlpo){actor=nativeWildWestPosterView(actor);yield*runAlpo(actor);invoke(actor,actor.execution.field0,0x1f8);}
 function destroy(actor){actor=nativeWildWestPosterView(actor);const s=actor.execution,t=nativeWildWestPosterTables(s.field0.module),{h,raw,release}=stack(actor,0x108);let basePending=true;
  try{h.writePointer(raw,0,actor);install(s,t);const id=(s.field3694<<16)>>16;new DataView(raw.buffer,raw.byteOffset,raw.byteLength).setInt16(4,id,true);const name=h.bytes(actor,0x3696,256),end=name.indexOf(0);if(end<0)throw Error('Native Wanted Poster requires terminated name.');const key=String.fromCharCode(...name.subarray(0,end))+' '+id+"'s PictFile",out=h.bytes(raw,8,256);if(key.length>=256)throw Error('Native Wanted Poster option key exceeds original stack.');for(let i=0;i<=key.length;i++)out[i]=i===key.length?0:key.charCodeAt(i)&255;
   // Original signed-byte comparison against0x2f30 cannot match, even for an empty name.
   const filename=h.bytes(actor,0x3c78,260),length=filename.indexOf(0);if(length<0)throw Error('Native Wanted Poster requires terminated filename.');use('writeNativeWildWestPosterOption',(owner,k,value,n,type)=>createNativeOptionWriting(world).write(owner,k,value,n,type),world.global6658d0,out,filename,length+1,1);s.flag366a=0;basePending=false;picture.destroy(actor);release();
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(basePending)picture.destroy(actor);release();}throw e;}
 }
 function deleteActor(actor,flags=1){actor=nativeWildWestPosterView(actor);const {release}=stack(actor,4);try{destroy(actor);createNativeReferenceHeadDestruction(world).destroy(actor.execution.field4020);if(flags&1)call('freeNativePetConstruction',actor);release();return actor;}catch(e){if(Number.isInteger(e?.nativeCode))release();throw e;}}
 function invoke(actor,table,slot,...args){if(world.invokeNativeWildWestPosterVirtual!==undefined)return call('invokeNativeWildWestPosterVirtual',actor,table,slot,...args);if(nativeKitchenPropKind(table)!=='westposter')return call('invokeUnknownNativeWildWestPosterVirtual',actor,table,slot,...args);actor=nativeWildWestPosterView(actor);const s=actor.execution,heap=nativeRuntimeMemoryFor(actor);
  if(slot===0)return deleteActor(actor,args[0]);if(slot===0x188)return 209;if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);if(slot===0x190){const n=args[1]|0;s['field'+(0x3ac4+Math.imul(args[0],4)).toString(16)]=n;return n;}
  if(slot===0x28)return createNativeHeapRecordViews(heap,actor).record(0x140,16);if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);if(slot===0x6c)return createNativeActorRemoval(world).removeAlpo(actor,...args);
  if(slot===0x21c)return s.field3c38;if(slot===0x238)return s.flag3bcc;if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return s.flag3bcc;}if(slot===0x1ac)return geometry(actor,...args);if(slot===0x194)return clicked(actor);if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);
  if(slot===0x2e4)return picture.initializeProperties(actor,...args);if(slot===0x2ec)return picture.setPicture(actor,...args);if(slot===0x2f0)return heap.bytes(actor,0x3c78,260);if(slot===0x2f8)return use('buildNativePictureFrameBitmap',a=>createNativePictureFrameBitmap(world).build(a),actor);if(slot===0x74)return createNativeFamilyRoomToyPhases(world).pictureDraw(actor,...args);
  return call('invokeUnknownNativeWildWestPosterVirtual',actor,table,slot,...args);
 }
 return{construct,initialize,geometry,clicks,clicked,hostUpdateTask,destroy,deleteActor,invoke};
}
registerNativeScenePropModule('westposter',{view:nativeWildWestPosterView,factory:createNativeWildWestPoster});
