import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {nativeFamilyRoomTables,isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
const modules=new WeakMap(),kinds=new WeakMap(),hostKinds=new WeakMap(),filmTables=new WeakMap(),fireFilmRoots=new WeakSet();
export function nativeFamilyRoomFireFilmTables(module){nativeFamilyRoomTables(module);if(!filmTables.has(module))filmTables.set(module,Object.freeze({root:Object.freeze({module,rva:0x69b4}),member:Object.freeze({module,rva:0x6990})}));fireFilmRoots.add(filmTables.get(module).root);return filmTables.get(module);}
export const isNativeFamilyRoomFireFilmTable=table=>fireFilmRoots.has(table);
const definitions={background:[0x3c9c,0x6a14,0x69e0,0x69d0,0x69c0,0x6cf8,0x6cf0],foreground:[0x3c74,0x6d80,0x6d4c,0x6d3c,0x6d2c,0x7064,0x705c],weather:[0x3c94,0x66a0,0x666c,0x665c,0x664c,0x6984,0x697c],fire:[0x3c6c,0x70c4,0x7090,0x7080,0x7070,0x73a8,0x73a0]};
export const isNativeFamilyRoomBackgroundHostTable=table=>hostKinds.has(table);
export const nativeFamilyRoomBackgroundHostKind=table=>hostKinds.get(table)??null;
export const nativeFamilyRoomBackgroundKind=table=>kinds.get(table)??null;
// Both glass panes of the restored Family Room, including the taller open window.
export const restoredFamilyRoomWeatherBounds=Object.freeze({field0:890,field4:57,field8:1024,fieldc:216});
const restoredWideWeatherBounds=Object.freeze({field0:882,field4:56,field8:1082,fieldc:216});
const stockWideWeatherBounds=Object.freeze({field0:855,field4:57,field8:1103,fieldc:208});
export function familyRoomWeatherBounds(world,native){
 if(world.wideFamilyWindowActive?.())return world.restoredFamilyRoom===true?restoredWideWeatherBounds:stockWideWeatherBounds;
 return world.restoredFamilyRoom===true?restoredFamilyRoomWeatherBounds:native;
}
export function nativeFamilyRoomBackgroundTables(module,kind){nativeFamilyRoomTables(module);const d=definitions[kind];if(!d)throw Error('Native Family Room background requires known kind.');if(!modules.has(module))modules.set(module,new Map());const map=modules.get(module);if(!map.has(kind)){const opaque=rva=>Object.freeze({module,rva}),head=d[0]-12,t={root:opaque(d[1]),host:opaque(d[2]),member:opaque(d[3]),head:opaque(d[4]),vb:Object.freeze({module,rva:d[5],field0:-0x130,field4:head-0x130}),hostVb:Object.freeze({module,rva:d[6],field0:-4,field4:head-0x3434})};map.set(kind,t);kinds.set(t.root,kind);hostKinds.set(t.host,kind);}return map.get(kind);}
export function createNativeFamilyRoomBackground(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Family Room background requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Family Room background requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 function construct(raw,module,kind,virtualBase=1){const d=definitions[kind],tables=nativeFamilyRoomBackgroundTables(module,kind),heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length!==d[0])throw Error('Native Family Room background requires exact shared allocation.');const actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,views=createNativeHeapRecordViews(heap,raw),headOffset=d[0]-12,tail=headOffset>0x3c60?views.record(0x3c60,headOffset-0x3c60):null;for(let n=0x3c60;n<headOffset;n+=4){const key=`field${(n-0x3c60).toString(16)}`;Object.defineProperty(s,`field${n.toString(16)}`,{configurable:true,get:()=>tail[key],set:x=>{tail[key]=x;}});}for(let n=0x3c60;n<headOffset;n++){const key=`flag${(n-0x3c60).toString(16)}`;Object.defineProperty(s,`flag${n.toString(16)}`,{configurable:true,get:()=>tail[key],set:x=>{tail[key]=x;}});}for(const n of[headOffset,headOffset+4,headOffset+8])views.pointers.add(n);const head=views.record(headOffset,12);Object.defineProperty(s,`field${headOffset.toString(16)}`,{configurable:true,value:head});
  if(virtualBase!==0){s.field130=tables.vb;s.field3434=tables.hostVb;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(Number.isInteger(error?.nativeCode)&&virtualBase!==0){const links=createNativeReferenceLink(world);head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;while(head.field4!==head)links.unlink(head.field4);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(head);}throw error;}
  if(kind==='background'){s.field3c7c=0;s.field3c80=0;s.flag3c84=0;s.field3c88=0;s.field3c8c=0;}
  const vb=s.field130;s.field0=tables.root;s.field3430.field0=tables.host;s.field364c.field0=tables.member;s[`field${(vb.field4+0x130).toString(16)}`].field0=tables.head;
  for(const n of(kind==='weather'?[0x3665,0x3667,0x3668,0x3669]:[0x3665,0x3667,0x3668,0x3669,0x366a]))s[`flag${n.toString(16)}`]=0;
  if(kind==='background'){for(const n of[0x3c60,0x3c64,0x3c68,0x3c6c,0x3c74,0x3c78])s[`field${n.toString(16)}`]=0;s.flag3c70=0;s.flag3c71=1;}
  if(kind==='foreground')s.flag3c60=0;if(kind==='weather'){s.flag3c60=0;s.flag3c61=0;s.flag3c81=0;}return actor;
 }
 function initialize(area){if(!isNativeFamilyRoomAreaTable(area.field0))throw Error('Native Family Room background requires canonical Area.');const module=area.field0.module,heap=nativeRuntimeMemoryFor(area),allocator=world.allocateNativePetConstruction;if(typeof allocator!=='function')throw Error('Native Family Room background requires allocator.');let mapId;
  const make=kind=>{const raw=allocator.call(world,definitions[kind][0]);if(raw?.then)throw Error('Native Family Room background requires synchronous allocator.');if(nil(raw))return null;heap.bytes(raw).fill(0);try{return construct(raw,module,kind);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}};
  const init=(actor,table,...args)=>invoke(actor,table,0x2d8,...args);
  let actor=make('background');mapId=world.mapNativeLoadInfoId;if(typeof mapId!=='function')throw Error('Native Family Room background requires mapNativeLoadInfoId.');area.fieldc6c=actor;
  const id=n=>{const r=mapId.call(world,n);if(r?.then)throw Error('Native Family Room background requires synchronous ID mapper.');return r;};
  const register=a=>world.registerNativeFamilyRoomBackgroundActor===undefined?createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1):call('registerNativeFamilyRoomBackgroundActor',a,-1);
  if(!nil(actor)){const library=area.fieldaec,table=actor.execution.field0,n=id(1000);init(area.fieldc6c,table,n,library);register(area.fieldc6c);}
  actor=make('foreground');area.fieldc70=actor;if(!nil(actor)){const library=area.fieldaec,table=actor.execution.field0,n=id(1000);init(area.fieldc70,table,n,library);register(area.fieldc70);}
  const restored=world.restoredFamilyRoom===true;
  for(const [offset,name]of[[0xc74,'Snow'],[0xc78,'Rain']]){
   actor=make('weather');area[`field${offset.toString(16)}`]=actor;
   const settings=area.field690,h=nativeRuntimeMemoryFor(settings);
   const day=restored?!world.wideFamilyWindowNight?.():(h?h.bytes(settings,0x14,1)[0]:settings.flag14)===0;
   const argument=((heap.token(actor)&0xffffff00)|Number(day))|0;
   init(actor,actor.execution.field0,id(4000),name,argument,area.fieldaec);
  }
  if(restored)return;
  actor=make('fire');area.fieldc7c=actor;const library=area.fieldaec,table=actor.execution.field0,n=id(4000);return init(area.fieldc7c,table,n,library);
 }

 function invoke(actor,table,slot,...args){if(world.initializeNativeFamilyRoomBackgroundActor!==undefined&&slot===0x2d8)return call('initializeNativeFamilyRoomBackgroundActor',actor,table,slot,...args);if(world.invokeNativeFamilyRoomBackgroundVirtual!==undefined)return call('invokeNativeFamilyRoomBackgroundVirtual',actor,table,slot,...args);if(nativeFamilyRoomBackgroundKind(table)){if(slot===0x238)return actor.execution.flag3bcc;if(slot===0x23c){actor.execution.flag3bcc=Number(args[0])&255;return;}if(slot===0x28)return {field0:actor.execution.field140,field4:actor.execution.field144,field8:actor.execution.field148,fieldc:actor.execution.field14c};if(slot===0x1ac)return nativeFamilyRoomBackgroundKind(table)==='background'?updateFireGeometry(actor,...args):undefined;if(slot===0x2d8)return nativeFamilyRoomBackgroundKind(table)==='background'?initializeFireBackground(actor,args[0],args[1],table.module):initializeOther(actor,nativeFamilyRoomBackgroundKind(table),args[0],args[1],args[2],args[3],table.module);if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);if(slot===0x2b8){const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native Family Room background requires CRT rand.');return Number((n>>2)%100<args[0]);}if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);}return call('invokeUnknownNativeFamilyRoomBackgroundVirtual',actor,table,slot,...args);}
 // Family Room Fire geometry10001d60: selected-frame origin anchors KnobA.
 function updateFireGeometry(actor,force){
  const s=actor.execution;
  if(!(Number(invoke(actor,s.field0,0x238))&255)&&!(Number(force)&255))return;
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeFamilyRoomBackgroundStackBytes',actor,16);if(!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Native Family Room background requires exact geometry automatic bytes.');const raw=heap.registerStackStorage(bytes),out=createNativeHeapRecordViews(heap,raw).record(0,16),frames=createNativeFilmstripFrames(world);
  try{invoke(actor,s.field0,0x23c,0);const strip=s.field3c24,frame=frames.rectangle(strip,out,strip.field112),table=s.field0,left=frame.field0,top=frame.field4,bounds=invoke(actor,table,0x28),x=(bounds.field0-left)|0,y=(bounds.field4-top)|0,knob=frames.namedRectangle(s.field3c24,out,'KnobA');s.field3c60=knob.field0;s.field3c68=knob.field8;s.field3c64=knob.field4;s.field3c6c=knob.fieldc;const l=s.field3c60,t=s.field3c64,r=s.field3c68;s.field3c60=(l+x)|0;const b=s.field3c6c;s.field3c64=(t+y)|0;s.field3c68=(r+x)|0;s.field3c6c=(b+y)|0;heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function initializeFireBackground(actor,id,library,moduleOverride=null){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),module=moduleOverride??s.field0.module,bytes=call('getNativeFamilyRoomBackgroundStackBytes',actor,0x544);if(!(bytes instanceof Uint8Array)||bytes.length!==0x544)throw Error('Native Family Room background requires exact0x544 automatic bytes.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args);let unfinished=null;
  try{const table=s.field0,info=createNativeBreedLoadInfo(world).construct(heap.bytes(raw,0x114,0x430),id,'Fire');invoke(actor,table,0x1f4,info,5);s.field3b6c=-50000;s.flag3b78=1;s.field4=nil(library)?null:call('getRawMemoryLibrary',library);
   const allocation=call('allocateNativePetConstruction',0x150);let strip=null;if(!nil(allocation)){heap.bytes(allocation).fill(0);unfinished=allocation;strip=use('constructNativeFamilyRoomFilmstrip',(r,l)=>createNativeFilmstripLoading(world).construct(r,l),allocation,s.field4);const tables=nativeFamilyRoomFireFilmTables(module);strip.field0=tables.root;strip.field8=tables.member;unfinished=null;}
   s.field3c24=strip;use('loadNativeFamilyRoomFilmstrip',(r,path)=>createNativeFilmstripLoading(world).load(r,path),strip,'\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom_Fire.spr');
   const captured=s.field3c24,frames=createNativeFilmstripFrames(world),find=(r,name)=>use('findNativeFamilyRoomFrame',(r,n)=>frames.find(r,n),r,name);if((find(captured,'FireA')<<16>>16)>=0)use('selectNativeFamilyRoomFrame',(r,n)=>frames.select(r,n),captured,find(captured,'FireA'));
   const drawTable=s.field0,bounds=use('getNativeFamilyRoomNamedRectangle',(r,out,n)=>frames.namedRectangle(r,out,n),s.field3c24,views.record(4,16),'FireA');invoke(actor,drawTable,0x2c,bounds);
   use('loadNativeFamilyRoomSound',(a,path)=>createNativeSoundStartup(a,world).load(path),actor,'\\Art\\Sprites\\Area\\FamilyRoom\\Sounds_Area_FamilyRoom_Fire.txt');
   const data=heap.bytes(actor.execution),d=new DataView(data.buffer,data.byteOffset,data.byteLength),identity=d.getInt16(0x3694,true);let end=0x3696;while(end<data.length&&data[end]!==0)end++;if(end===data.length)throw Error('Native Family Room background requires terminated actor name.');const name=String.fromCharCode(...data.subarray(0x3696,end))+` ${identity}'s Burn`,text=heap.bytes(raw,0x14,0x530);if(name.length>=text.length)throw Error('Native Family Room background requires reached sprintf storage.');for(let i=0;i<name.length;i++)text[i]=name.charCodeAt(i);text[name.length]=0;
   use('readNativeFamilyRoomBurnOption',(owner,key,destination)=>createNativeOptionStorage(world).read(owner,key,destination,1,3,0),world.global6658d0,text,heap.bytes(heap.owner(actor.execution),0x3c70,1),1,3,0);
   const result=use('registerNativeFamilyRoomInitializedBackground',a=>createNativePetUtilitySprites(a,world).register(a),actor);heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(unfinished!==null)call('freeNativePetConstruction',unfinished);heap.releaseStackStorage(raw);}throw error;}
 }

 function initializeOther(actor,kind,id,first,enabled,weatherLibrary,moduleOverride=null){
  const weather=kind==='weather',foreground=kind==='foreground',library=weather?weatherLibrary:first,size=weather?0x568:foreground?0x594:0x434,s=actor.execution,heap=nativeRuntimeMemoryFor(actor),module=moduleOverride??s.field0.module,input=call('getNativeFamilyRoomBackgroundStackBytes',actor,size);if(!(input instanceof Uint8Array)||input.length!==size)throw Error('Native Family Room background requires exact automatic bytes.');const raw=heap.registerStackStorage(input),views=createNativeHeapRecordViews(heap,raw),frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world),use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);let unfinished=null;
  const text=(offset,value)=>{const b=heap.bytes(raw,offset,size-offset);for(let i=0;i<value.length;i++){if(i>=b.length)throw Error('Native Family Room background requires reached string storage.');b[i]=value.charCodeAt(i)&255;}b[value.length]=0;return b;};
  const ansi=v=>{if(typeof v==='string')return v.split('\0')[0];const h=nativeRuntimeMemoryFor(v),b=h?h.bytes(v):v;if(!(b instanceof Uint8Array)||b.indexOf(0)<0)throw Error('Native Family Room background requires ANSI text.');return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
  const clone=()=>s.field4=nil(library)?null:call('getRawMemoryLibrary',library);
  const film=(owner,path)=>{const allocation=call('allocateNativePetConstruction',0x150);let strip=null;if(!nil(allocation)){heap.bytes(allocation).fill(0);unfinished=allocation;strip=use('constructNativeFamilyRoomFilmstrip',(r,l)=>createNativeFilmstripLoading(world).construct(r,l),allocation,typeof owner==='function'?owner():owner);const tables=nativeFamilyRoomFireFilmTables(module);strip.field0=tables.root;strip.field8=tables.member;unfinished=null;}s.field3c24=strip;use('loadNativeFamilyRoomFilmstrip',(r,p)=>createNativeFilmstripLoading(world).load(r,p),strip,path);};
  const register=()=>use('registerNativeFamilyRoomInitializedBackground',a=>createNativePetUtilitySprites(a,world).register(a),actor),move=()=>use('moveNativeFamilyRoomInitializedBackground',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),actor),reset=()=>use('resetNativeFamilyRoomFilmstrip',(r,b)=>playback.reset(r,b),s.field3c24,0);
  const named=(name,offset)=>{const strip=s.field3c24,find=(r,n)=>use('findNativeFamilyRoomFrame',(r,n)=>frames.find(r,n),r,n);if((find(strip,name)<<16>>16)>=0)use('selectNativeFamilyRoomFrame',(r,n)=>frames.select(r,n),strip,find(strip,name));const table=s.field0,out=use('getNativeFamilyRoomNamedRectangle',(r,o,n)=>frames.namedRectangle(r,o,n),s.field3c24,views.record(offset,16),name);invoke(actor,table,0x2c,out);};
  try{
   if(weather){const name=ansi(first),backing=heap.bytes(heap.owner(s));for(let i=0;i<=name.length;i++)backing[0x3c61+i]=i<name.length?name.charCodeAt(i)&255:0;s.flag3c81=Number(enabled)&255;clone();const liveName=ansi(backing.subarray(0x3c61)),path=text(0x34,`\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom_${liveName}.spr`),group=text(0x14,`${liveName}${s.flag3c81?'d':'n'}`),table=s.field0,info=createNativeBreedLoadInfo(world).construct(heap.bytes(raw,0x138,0x430),id,'ATWeather');invoke(actor,table,0x1f4,info,4);film(library,path);register();move();const strip=s.field3c24;s.field3b6c=-40000;s.flag3b78=1;use('resetNativeFamilyRoomFilmstrip',(r,b)=>playback.reset(r,b),strip,0);use('pushNativeFamilyRoomFilmGroup',(r,n)=>playback.selectNamed(r,n),s.field3c24,group);call('getShlGlobals');const rect=views.record(4,16);use('getNativeFamilyRoomNamedRectangle',(r,o,n)=>frames.namedRectangle(r,o,n),s.field3c24,rect,group);invoke(actor,s.field0,0x2c,familyRoomWeatherBounds(world,rect));invoke(actor,s.field0,0x1f8);
   }else{const table=s.field0,offset=foreground?0x164:4,info=createNativeBreedLoadInfo(world).construct(heap.bytes(raw,offset,0x430),id,foreground?'Window':'DayToCloudy');invoke(actor,table,0x1f4,info,foreground?5:4);s.field3b6c=foreground?(world.restoredFamilyRoom===true?-50000:-30000):-40000;s.flag3b78=1;clone();film(()=>s.field4,foreground?'\\Art\\Sprites\\Area\\FamilyRoom\\FamilyRoom_WindowA.spr':'\\Art\\Sprites\\Area\\AsianTemple\\DayToCloudy.spr');
    if(!foreground){reset();register();move();}
    else{named(text(4,world.restoredFamilyRoom===true||s.flag3c60?'OpenA':'ClosedA'),0x54);use('loadNativeFamilyRoomSound',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,'\\Art\\Sprites\\Area\\FamilyRoom\\Sounds_Area_FamilyRoom_Window.txt');s.flag3c61=Number(invoke(actor,s.field0,0x2b8,25))&255;const b=heap.bytes(s),dv=new DataView(b.buffer,b.byteOffset,b.byteLength),name=ansi(b.subarray(0x3696)),key=text(0x64,`${name} ${dv.getInt16(0x3694,true)}'s Open`);use('readNativeFamilyRoomBurnOption',(owner,k,d)=>createNativeOptionStorage(world).read(owner,k,d,1,3,0),world.global6658d0,key,heap.bytes(heap.owner(s),0x3c60,1),1,3,0);if(world.restoredFamilyRoom!==true)named(text(0x24,s.flag3c60?'OpenA':'ClosedA'),0x44);register();}
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(unfinished!==null)call('freeNativePetConstruction',unfinished);heap.releaseStackStorage(raw);}throw error;}
 }
 return{construct,initialize,invoke,initializeFireBackground,initializeOther,updateFireGeometry};
}

