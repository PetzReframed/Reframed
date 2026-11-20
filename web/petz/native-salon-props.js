import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {registerNativeScenePropTables,registerNativeScenePropModule,registerNativeSceneFilmTable,nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {nativeSalonTables} from './native-salon-construction.js';
// Salon.env's eight AlpoSprite classes in the shared scene prop registry (each root +188 is
// 'mov ax,0xd1'; each table ends at its +2d8 Init).
//  salonweather Sprite_Salon_Weather (ctor 10001110; +0 10001200, +74 Draw 10001270 while
//    +3c60, +2d8 Init 100012a0; Host +8 100014a0), Snow and Rain.
//  salondoor Sprite_SalonDoor (ctor 100015d0; +0 100016d0, +74 10001b70, +1e4 100016c0
//    (open +3c60), +2d8 Init 100017d0; Host +0 RunClicks 10001980, +8 10001ac0), the two windows.
//  saloncloudy Sprite_DayToCloudy_Salon (inline in InitTempAlpo; +0 10001c80, +74 10001e90,
//    +2d8 Init 10001cf0; Host +8 10001e50).
//  salontub Sprite_BathTubFront (ctor 10001eb0; +0 10002010, +2d8 Init 10002140; Host +8 10002240).
//  salonhandle Sprite_ShowerHandle (+2d8 10002680), salonbubbles Sprite_Bubbles (+2d8 10002a30),
//  salonsuds Sprite_Suds (+2d8 10002dd0) and salonhead Sprite_ShowerHead (+2d8 10003190), each
//    built inline by Sprite_Shower Init 10003500; Host +8 10002780/10002b30/10002ed0/100032a0
//    (AlpoSprite::RunUpdate, then +1f8). Draw 10001b70 (AlpoSprite::Draw) for all but the weather.
const KIND={salonweather:'weather',salondoor:'door',saloncloudy:'cloudy',salontub:'tub',salonhandle:'handle',salonbubbles:'bubbles',salonsuds:'suds',salonhead:'head'};
const SIZE={salonweather:0x3c94,saloncloudy:0x3c6c},HEAD={salonweather:0x3c88,saloncloudy:0x3c60};
const size=k=>SIZE[k]??0x3c74,head=k=>HEAD[k]??0x3c68;
// Bytes each constructor clears after AlpoSprite (the weather also its name and day flag).
const CLEARED={salonweather:[0x3665,0x3667,0x3668,0x3669,0x3c60,0x3c61,0x3c81],salondoor:[0x3665,0x3667,0x3668,0x3669,0x366a,0x3c60],saloncloudy:[0x3665,0x3667,0x3668,0x3669,0x366a]};
const cleared=k=>CLEARED[k]??[0x3665,0x3667,0x3668,0x3669,0x3c60];
// The shower parts' Inits: LoadInfo name, strip, layer (the head also loads its sounds).
const PART={salontub:['ShowerFront','\\Art\\Sprites\\MiniGames\\BathTubFront.spr',50],salonhandle:['ShowerHandle','\\Art\\Sprites\\MiniGames\\SalonShowerHandle.spr',-40000],
 salonbubbles:['ShowerBubbles','\\Art\\Sprites\\MiniGames\\Bubbles.spr',-40000],salonsuds:['ShowerSuds','\\Art\\Sprites\\MiniGames\\Suds.spr',50],salonhead:['ShowerHead','\\Art\\Sprites\\MiniGames\\ShowerHead.spr',-40000]};
// GetAnimIndex/PlayAnim group tables (b144 tub, b148 handle, b150 bubbles, b158 suds, b164 head)
// and their stage mappings (-1: nothing).
export const NATIVE_SALON_GROUPS=Object.freeze({salontub:['TubFrontStill'],salonhandle:['showerhandleoff','showerhandleon'],salonbubbles:['BubbleA','BubbleB'],salonsuds:['FoamA','FoamB','FoamC'],salonhead:['CycleA','DripA','EndA','StartA']});
const MAP={salontub:[0,0,0,0,0,0],salonhandle:[0,1,1,1,0,0],salonbubbles:[-1,-1,0,-1,0,-1],salonsuds:[-1,0,1,1,1,2],salonhead:[-1,3,0,2,1,-1]};
const cache=new WeakMap(),projected=new WeakSet();
function tables(module){if(!cache.has(module)){const t=nativeSalonTables(module);for(const [kind,name] of Object.entries(KIND))registerNativeScenePropTables(kind,t[name],t[name+'Host']);registerNativeSceneFilmTable(t.film);cache.set(module,t);}return cache.get(module);}
export const nativeSalonPropTables=tables;
export function nativeSalonPropView(raw,kind){
 if(!(raw instanceof Uint8Array))return raw;
 const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(raw).length!==size(kind))throw Error('Native Salon prop requires its exact shared backing.');
 const actor=createNativeActorStorage(h,raw,'alpo');for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));
 if(projected.has(actor))return actor;
 const s=actor.execution,c=createNativeHeapRecordViews(h,raw),o=head(kind);for(const x of[o,o+4,o+8])c.pointers.add(x);
 if(kind!=='saloncloudy'){const tail=c.record(0x3c60,o-0x3c60),flag=(name,rel)=>Object.defineProperty(s,name,{configurable:true,get:()=>tail[rel],set:v=>{tail[rel]=v;}});
  flag('flag3c60','flag0');if(kind==='salonweather')flag('flag3c81','flag21');if(kind==='salontub')flag('field3c64','field4');}
 Object.defineProperty(s,'field'+o.toString(16),{configurable:true,value:c.record(o,12)});projected.add(actor);return actor;
}
const kindOf=actor=>nativeKitchenPropKind((actor.execution??actor).field0);
export function createNativeSalonProps(world){
 const fail=n=>{throw Error(`Native Salon props require ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{const fn=world[n];if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const films=createNativeFilmstripLoading(world),frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world);
 const view=(actor,kind)=>nativeSalonPropView(actor,kind??kindOf(actor)),shell=()=>call('getShlGlobals');
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Salon props allocation failed.'),{nativeCode:e.code});}
 function scratch(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeSalonPropsStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(`${n} automatic bytes`);const raw=h.registerStackStorage(b);try{const result=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function localWorld(){return new Proxy(world,{get(target,key){if(Reflect.get(target,key)!==undefined)return Reflect.get(target,key);if(key==='isAlpoInitializationPet')return()=>false;if(key==='getAlpoInitializationId')return()=>0xd1;if(key==='invokeNativeToySceneVirtual')return(a,t,slot,...args)=>invoke(a,t,slot,...args);return undefined;}});}
 const here=actor=>createNativeSceneMembership(world).addToCurrent(world.global66a810,actor,-1); //Oberon::MoveAlpoToHere 4cdec0
 const register=actor=>use('registerNativeSalonProp',a=>createNativePetUtilitySprites(a,world).register(a),actor); //Oberon::AddAlpo 4cdca0
 const clone=library=>nil(library)?null:createNativeResourceLibrary(world).clone(library); //XLibraryList +8
 const text=b=>typeof b==='string'?b:String.fromCharCode(...b.subarray(0,b.indexOf(0)<0?b.length:b.indexOf(0)));
 // PetzNew(0x150), Petz5Filmstrip 434980(library), the module's subclass 7984/7960, LoadFilmstrip 434c40.
 function strip(actor,library,path){const t=tables(actor.execution.field0.module),allocation=allocate(0x150);let film;
  try{film=use('constructNativePetz5Filmstrip',(r,l)=>films.construct(r,l),allocation,library);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',allocation);throw e;}
  film.field0=t.film;film.field8=t.filmTexture;actor.execution.field3c24=film;films.load(film,path);}
 const info=(actor,h,raw,id,name,mode)=>invoke(actor,actor.execution.field0,0x1f4,createNativeBreedLoadInfo(world).construct(h.bytes(raw,0,0x430),id,name),mode); //LoadInfo 4c8f70, InitAlpoSprite
 const bounds=(actor,v,group,at=0)=>invoke(actor,actor.execution.field0,0x2c,frames.namedRectangle(actor.execution.field3c24,v.record(at,16),group)); //GetBounds 4391e0, +2c
 // The inline constructors: the module's vbtables, the head, AlpoSprite(0), the module tables, the cleared bytes.
 function construct(raw,module,kind){
  const t=tables(module),name=KIND[kind],actor=view(raw,kind),s=actor.execution,hd=s['field'+head(kind).toString(16)];
  s.field130=t[name+'Vb'];s.field3434=t[name+'HostVb'];hd.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;hd.field8=hd;hd.field4=hd;hd.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(Number.isInteger(error?.nativeCode))createNativeReferenceHeadDestruction(world).destroy(hd);throw error;}
  s.field0=t[name];s.field3430.field0=t[name+'Host'];s.field364c.field0=t[name+'Member'];hd.field0=t[name+'Head'];
  const h=nativeRuntimeMemoryFor(raw);for(const o of cleared(kind))h.bytes(raw,o,1)[0]=0;
  // 10001eb0: the tub keeps the Case's layer (Get_g_Case 4e0950) in +3c64.
  if(kind==='salontub'){const c=caseSprite();if(!nil(c))s.field3c64=c.execution.field3b6c;}
  return actor;
 }
 // Get_g_Case 4e0950 fills a SpriteReference temporary; its target is read and the link retired.
 function caseSprite(){const ref=use('getPetStartupCaseReference',()=>createNativePetStartupWorldReferences(world).caseReference()),target=ref.fieldc,next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}return target;}
 // Sprite_Salon_Weather +2d8 100012a0(id, name, day, library): "%sSalon\Salon%s.spr", group
 // name+'d'/'n'; the strip takes the library argument itself (not the clone in +4).
 const weatherGroup=(h,actor)=>{const b=h.bytes(actor,0x3c61,0x20),end=b.indexOf(0);if(end<0)fail('a terminated weather name');return String.fromCharCode(...b.subarray(0,end))+((actor.execution.flag3c81&255)?'d':'n');};
 function initWeather(actor,id,name,day,library){actor=view(actor,'salonweather');return scratch(actor,0x450,(h,raw,v)=>{const s=actor.execution,n=text(name);
  const into=h.bytes(actor,0x3c61,0x20);if(n.length>=into.length)fail('a bounded weather name');into.set(Uint8Array.from(n+'\0',c=>c.charCodeAt(0)));s.flag3c81=Number(day)&255;
  s.field4=clone(library);const group=weatherGroup(h,actor);
  info(actor,h,raw,id,'ATWeather',4);strip(actor,library,'\\Art\\Sprites\\Area\\Salon\\Salon'+n+'.spr');register(actor);here(actor);s.field3b6c=-50500;s.flag3b78=1;
  playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,group);shell();bounds(actor,v,group,0x430);invoke(actor,s.field0,0x1f8);});}
 const doorKey=s=>`${text(s.field3696)} ${(s.field3694<<16)>>16}'s Open`; //"%s %d's Open" 100075e8
 const writeText=(b,v)=>{if(v.length>=b.length)fail('bounded option key');for(let i=0;i<v.length;i++)b[i]=v.charCodeAt(i);b[v.length]=0;};
 // Sprite_SalonDoor +2d8 100017d0(id, library, path): "Window" mode 5, OpenA, the door sounds and the saved open state.
 function initDoor(actor,id,library,path){actor=view(actor,'salondoor');return scratch(actor,0x560,(h,raw,v)=>{const s=actor.execution;
  info(actor,h,raw,id,'Window',5);const p=h.bytes(raw,0x430,260);writeText(p,'\\Art\\Sprites\\Area\\'+text(path));s.field3b6c=-50000;s.flag3b78=1;s.field4=clone(library);
  strip(actor,s.field4,p);const film=s.field3c24,open=(frames.find(film,'OpenA')<<16)>>16;if(open>=0)frames.select(film,open);
  invoke(actor,s.field0,0x2c,frames.namedRectangle(film,v.record(0x534,16),'OpenA'));
  use('loadNativeSalonPropSounds',(a,f)=>createNativeSoundStartup(a,world).load(f),actor,'\\Art\\Sprites\\Area\\Salon\\Sounds_Area_Salon_Doors.txt'); //XSoundInit 48ba90
  writeText(p,doorKey(s));use('readNativeShellOption477e40',(...a)=>createNativeOptionStorage(world).read(...a),world.global6658d0,p,h.bytes(actor,0x3c60,1),1,3,0);register(actor);});}
 // Sprite_DayToCloudy_Salon +2d8 10001cf0(id, library).
 function initCloudy(actor,id,library){actor=view(actor,'saloncloudy');return scratch(actor,0x430,(h,raw)=>{const s=actor.execution;
  info(actor,h,raw,id,'DayToCloudy',4);s.field3b6c=-50500;s.flag3b78=1;s.field4=clone(library);strip(actor,s.field4,'\\Art\\Sprites\\Area\\Salon\\DayToCloudy.spr');
  playback.reset(s.field3c24,0);register(actor);here(actor);});}
 // The shower parts' Inits (10002140 and its copies): +4, InitAlpoSprite mode 4, the strip,
 // AddAlpo, MoveAlpoToHere, the layer; the head then loads the shower sounds.
 function initPart(actor,kind,id,library){actor=view(actor,kind);const [name,path,layer]=PART[kind];return scratch(actor,0x430,(h,raw)=>{const s=actor.execution;
  s.field4=clone(library);info(actor,h,raw,id,name,4);strip(actor,s.field4,path);register(actor);here(actor);s.field3b6c=layer;s.flag3b78=1;
  if(kind==='salonhead')use('loadNativeSalonPropSounds',(a,f)=>createNativeSoundStartup(a,world).load(f),actor,'\\Art\\Sprites\\Area\\Salon\\Sounds_Area_Salon_Shower.txt');});}
 const done=actor=>{const stack=actor.execution.field3c24.field114;return (stack.field90|0)<=(stack.field98|0);};
 const sound=(actor,index)=>scratch(actor,20,(h,raw,v)=>invoke(actor,actor.execution.field0,0x2a4,v.record(0,20),index,0,100,0,0));
 // GetAnimIndex: the head's stage 1 plays shower sound 2 first (10003300).
 function animIndex(actor,stage){const kind=kindOf(actor),index=stage>=0&&stage<=5?MAP[kind][stage]:-1;if(kind==='salonhead'&&stage===1)sound(actor,2);return index;}
 // Play (inlined in every PlayAnim): +48(+28(1)), Reset(0), PushGroup, GetBounds and +2c, +1f8.
 function play(actor,group){const s=actor.execution;invoke(actor,s.field0,0x48,invoke(actor,s.field0,0x28,1));playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,group);
  scratch(actor,16,(h,raw,v)=>bounds(actor,v,group));invoke(actor,actor.execution.field0,0x1f8);}
 function playAnim(actor,stage){const index=animIndex(actor,stage);if(index<0)return;play(actor,NATIVE_SALON_GROUPS[kindOf(actor)][index]);}
 // Weather Host +8 100014a0 before AlpoSprite::RunUpdate (nothing at all while hidden).
 function weatherBeforeUpdate(actor){actor=view(actor,'salonweather');const h=nativeRuntimeMemoryFor(actor),group=weatherGroup(h,actor),s=actor.execution;if(!done(actor))return;
  playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,group);scratch(actor,16,(h2,raw,v)=>bounds(actor,v,group));}
 // Door Host +8 10001ac0 after AlpoSprite::RunUpdate: the OpenA or ClosedA frame and its bounds.
 function doorAfterUpdate(actor){actor=view(actor,'salondoor');const s=actor.execution,name=(s.flag3c60&255)?'OpenA':'ClosedA';shell();s.field3c24.field112=frames.find(s.field3c24,name);
  scratch(actor,16,(h,raw,v)=>bounds(actor,v,name));invoke(actor,s.field0,0x1f8);}
 // Cloud Host +8 10001e50 (no AlpoSprite::RunUpdate): the bounds of the current frame, then +1f8.
 function cloudyUpdate(actor){actor=view(actor,'saloncloudy');const s=actor.execution;scratch(actor,16,(h,raw,v)=>invoke(actor,s.field0,0x2c,frames.rectangle(s.field3c24,v.record(0,16),(s.field3c24.field112<<16)>>16)));invoke(actor,s.field0,0x1f8);}
 // Tub Host +8 10002240 before AlpoSprite::RunUpdate: +3c64 is 10000 while the Case holds a sprite,
 // else 0; then every alpo (Match::ScreenList 4c9720 on Oberon +4c) decides the layers, the last one
 // winning: on the tub ledge (+367c is the Area's ledge +664) the tub goes to 150 and the Case to 250.
 function tubBeforeUpdate(actor){actor=view(actor,'salontub');const s=actor.execution,c=caseSprite();
  s.field3c64=nil(c.execution.field3c38)?0:10000; //Case +21c GetGrabbing (no null check on g_Case)
  const area=world.global66a820,h=nativeRuntimeMemoryFor(area),ledge=area.field664>=0&&area.field664<area.field65c?h.readPointer(area.field658,area.field664*4):undefined;
  for(const alpo of screenAlpos()){const on=alpo.execution.field367c===ledge;s.field3b6c=on?150:50;c.execution.field3b6c=on?250:s.field3c64;s.flag3b78=1;}}
 // Match::ScreenList 4c9720 with the base Match (5a79b8, always true): every registered alpo not marked for deletion.
 function screenAlpos(){const r=call('getAlpoInitializationRegistry'),out=[],h=nativeRuntimeMemoryFor(r.actors),m=createNativeSceneMembership(world);for(let i=0;i<r.count;i++){const a=h?h.readPointer(r.actors,i*4):r.actors[i];if(!nil(a)&&!m.isActorUnavailable(a))out.push(a);}return out;}
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeSalonPropVirtual!==undefined)return call('invokeNativeSalonPropVirtual',actor,table,slot,...args);
  const kind=nativeKitchenPropKind(table);if(!KIND[kind])return call('invokeUnknownNativeSalonPropVirtual',actor,table,slot,...args);
  actor=view(actor,kind);const s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0]);
  if(slot===0x188)return 0xd1;
  if(slot===0x2d8){if(kind==='salonweather')return initWeather(actor,...args);if(kind==='salondoor')return initDoor(actor,...args);if(kind==='saloncloudy')return initCloudy(actor,...args);return initPart(actor,kind,...args);}
  if(slot===0x1e4&&kind==='salondoor')return s.flag3c60&255;
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,localWorld()).initAlpoSprite(...args);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x28)return {field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
  if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,...args); //SetDirty(rect,bool) 4207b0
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(slot===0x238)return s.flag3bcc;
  if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
  if(slot===0x1ac)return; //AlpoSprite 4ad580 RET4
  if(slot===0x1f8)return createNativeToySceneMembership(localWorld()).refresh(actor);
  if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args); //AlpoSprite::PlaySoundIndex 4a8c90
  return call('invokeUnknownNativeSalonPropVirtual',actor,table,slot,...args);
 }
 // Deleting bodies: the class tables again, the door saves its open state (10001700), the tub
 // gives the Case its layer back (10002040), ~AlpoSprite 4a6bf0, ~XSmartObject on the head, bit 0 frees.
 function deleteActor(actor,flags=1){const kind=kindOf(actor);if(!KIND[kind])fail('its own destructor table');actor=view(actor,kind);const s=actor.execution,t=tables(s.field0.module),name=KIND[kind],vb=s.field130;
  s.field0=t[name];s.field3430.field0=t[name+'Host'];s.field364c.field0=t[name+'Member'];s['field'+(vb.field4+0x130).toString(16)].field0=t[name+'Head'];
  if(kind==='salondoor')scratch(actor,264,(h,raw)=>{const p=h.bytes(raw,0,260);writeText(p,doorKey(s));use('writeNativeShellOption477ab0',(...a)=>createNativeOptionWriting(world).write(...a),world.global6658d0,p,h.bytes(actor,0x3c60,1),1,3);});
  if(kind==='salontub'){const c=caseSprite();if(!nil(c))c.execution.field3b6c=s.field3c64;}
  createNativeAlpoDestruction(localWorld()).destroy(actor);
  createNativeReferenceHeadDestruction(world).destroy(s['field'+head(kind).toString(16)]);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;
 }
 // Sprite_Shower (0x20 bytes, table 9080): +4 on, +8 stage, +c head, +10 suds, +14 bubbles,
 // +18 handle, +1c tub. Init 10003500(headId, sudsId, bubblesId, handleId, tubId, library).
 function makeShower(module){const t=tables(module),raw=allocate(0x20),h=nativeRuntimeMemoryFor(raw),v=createNativeHeapRecordViews(h,raw);for(let o=0xc;o<=0x1c;o+=4)v.pointers.add(o);v.pointers.add(0);
  const shower=v.record(0,0x20);shower.field0=t.shower;for(let o=8;o<=0x1c;o+=4)shower['field'+o.toString(16)]=o<0xc?0:null;shower.flag4=0;return shower;}
 function initShower(shower,module,ids,library){const [head,suds,bubbles,handle,tub]=ids;
  for(const [kind,offset,id] of [['salonhead',0xc,head],['salonsuds',0x10,suds],['salonbubbles',0x14,bubbles],['salonhandle',0x18,handle],['salontub',0x1c,tub]]){
   const actor=construct(allocate(size(kind)),module,kind);shower['field'+offset.toString(16)]=actor;invoke(actor,actor.execution.field0,0x2d8,id,library);}}
 // 10003470: delete the five parts through slot 0.
 function destroyShower(shower){for(let o=0xc;o<=0x1c;o+=4){const key='field'+o.toString(16),part=shower[key];if(!nil(part))invoke(part,part.execution.field0,0,1);shower[key]=null;}}
 // Shower update 100039e0 (called from the Area's RunUpdate): a press inside [0,300)x[0,300)
 // turns the water on (stage 0) or off (stage 4); then the stage's strips. Strip name comparisons
 // are case-sensitive (inline strcmp).
 function updateShower(shower){const m=shell(),head=shower.fieldc,suds=shower.field10,bubbles=shower.field14,handle=shower.field18,tub=shower.field1c,name=a=>text(a.execution.field3c24.field10);
  if((m.flag2da&255)&&!(m.flag2db&255)&&m.field2f8>=0&&m.field2f8<300&&m.field2fc>=0&&m.field2fc<300){
   if(!(shower.flag4&255)){if(shower.field8===0){shower.flag4=1;shower.field8=1;playAnim(handle,1);}}else if(shower.field8===4){shower.flag4=0;shower.field8=5;playAnim(handle,5);}}
  const stage=shower.field8,rand=()=>call('nextRandom')>>2;
  if(stage===0){playAnim(handle,0);playAnim(tub,0);return;}
  if(stage>=1&&stage<=3){const target=['StartA','CycleA','EndA'][stage-1],buf=name(head);
   if(done(head)){if(stage===1)sound(head,2);if(buf===target){shower.field8=stage+1;return;}}
   if(!done(head))return;
   if(buf===NATIVE_SALON_GROUPS.salonhead[animIndex(head,stage)])return;
   playAnim(head,stage);playAnim(suds,stage);return;}
  if(stage===4){if(done(head)&&rand()%100<10)playAnim(head,4);if(done(bubbles)&&rand()%100<10)playAnim(bubbles,4);return;}
  if(stage===5){const buf=name(suds);if(done(suds)&&buf===NATIVE_SALON_GROUPS.salonsuds[animIndex(suds,5)]){shower.field8=0;return;}
   if(!done(suds))return;if(buf===NATIVE_SALON_GROUPS.salonsuds[animIndex(suds,shower.field8)])return;playAnim(suds,shower.field8);}
 }
 return{construct,initWeather,initDoor,initCloudy,initPart,weatherBeforeUpdate,doorAfterUpdate,cloudyUpdate,tubBeforeUpdate,invoke,deleteActor,view,allocate,makeShower,initShower,destroyShower,updateShower,playAnim,play,animIndex};
}
for(const kind of Object.keys(KIND))registerNativeScenePropModule(kind,{view:raw=>nativeSalonPropView(raw,kind),factory:createNativeSalonProps});
