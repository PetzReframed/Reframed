import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction} from './native-alpo-construction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {registerNativeScenePropTables,registerNativeScenePropModule,nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows,copyNativeLoadInfoBytes} from './native-breed-load-info.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeCaseOptions} from './native-case-options.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {createNativeCasePhases} from './native-case-phases.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeDownloadFilmstrip} from './native-download-filmstrip.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {nativeSalonTables} from './native-salon-construction.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeGarmentSprite,isNativeGarmentTable} from './native-garment-sprite.js';
import {createNativeCaseDropTarget} from './native-case-drop-target.js';
import {createNativeCaseCleanup} from './native-case-cleanup.js';
// The EXE Sprite_CClo (the Salon's clothes closet, g_CClo 66ab98): 0x3d34 bytes, Host +3430,
// +364c, XSmartObject virtual base +3d28. Constructor 4e54a0, ~ 4e57a0, InitCClo 4e5930,
// Host +4 RunAlways 4e5ae0, Host +0 RunClicks 4e5bf0, Host +8 RunUpdate 4e61c0, root +1ac
// FixRects 4e61e0, +1a4 GetDropTest 4e6420, Host +14 MoveAlpoInside 4e6510, LoadClotData 4e6670,
// root +74 Draw 4e6e00, +188 GetClassID 4e5760 (0xca). Salon.env (RealInitArea 10004580) builds it
// with its own root 9218, +364c 9208 and +3d28 91f8 tables (only the deleting destructors 10004710,
// 10005800 and 10005810 differ); the Host table stays the EXE's 5ba968.
const fixed=address=>Object.freeze({address});
export const NATIVE_CLOTHES_CLOSET_TABLES=Object.freeze({root:fixed(0x5ba99c),host:fixed(0x5ba968),member:fixed(0x5ba958),head:fixed(0x5ba948),
 vb:Object.freeze({address:0x5bac7c,field0:-0x130,field4:0x3bf8}),hostVb:Object.freeze({address:0x5bac74,field0:-4,field4:0x8f4})});
registerNativeScenePropTables('salonclosetcase',NATIVE_CLOTHES_CLOSET_TABLES.root,NATIVE_CLOTHES_CLOSET_TABLES.host);
const salon=new WeakSet();
export function registerNativeSalonClosetTables(module){const t=nativeSalonTables(module);if(!salon.has(t.closet)){salon.add(t.closet);registerNativeScenePropTables('salonclosetcase',t.closet,NATIVE_CLOTHES_CLOSET_TABLES.host);}return t;}
export const isNativeClothesClosetTable=t=>nativeKitchenPropKind(t)==='salonclosetcase';
const SIZE=0x3d34,HEAD=0x3d28,BUTTONS=['ButtA','ButtB']; //names 64aa9c
// Resource 10/1003 rows offered by stock Petz 5 but absent or unflagged in Petz 4.
// Verified against both installations by test_native_restored_toy_closet_source.py.
// Check both LoadInfo ID and filename so an imported module can use its own shelf flag.
const laterClosetStock = new Map([
 [15125,"admiral hat southhost.clo"],
 [15127,"admiral shirt southhost.clo"],
 [15105,"chainmail sock.clo"],
 [15119,"clown pants circhost.clo"],
 [15121,"clown sweater circhost.clo"],
 [15051,"cowboy hat westhost.clo"],
 [15056,"cowboy vest westhost.clo"],
 [15103,"desert camouflage sock.clo"],
 [15110,"duck pj sweater.clo"],
 [15042,"earmuffs snowhost.clo"],
 [15106,"easter sweater.clo"],
 [15043,"glasses snowhost.clo"],
 [15107,"golf sweater.clo"],
 [15044,"hat snowhost.clo"],
 [15108,"heart sweater.clo"],
 [15181,"jones knife arabhost.clo"],
 [15182,"jones pants arabhost.clo"],
 [15184,"jones shirt arabhost.clo"],
 [15117,"jughead hat circhost.clo"],
 [15104,"jungle camouflage sock.clo"],
 [15055,"mexican shirt westhost.clo"],
 [15053,"mustache westhost.clo"],
 [15109,"pilgrim sweater.clo"],
 [15126,"pirate hat southhost.clo"],
 [15128,"pirate shirt southhost.clo"],
 [15169,"pith hat.clo"],
 [15111,"reindeer sweater.clo"],
 [15118,"ringmaster hat circhost.clo"],
 [15122,"ringmaster sweater circhost.clo"],
 [15112,"santa sweater.clo"],
 [15099,"ski pants.clo"],
 [15113,"ski sweater.clo"],
 [15052,"sombrero westhost.clo"],
 [15172,"sombrero.clo"],
 [15045,"sox dark snowhost.clo"],
 [15046,"sox preppy snowhost.clo"],
 [15178,"sphinx beard arabhost.clo"],
 [15180,"sphinx hat arabhost.clo"],
 [15183,"sphinx pants arabhost.clo"],
 [15049,"spur left westhost.clo"],
 [15050,"spur right westhost.clo"],
 [15048,"sweater plaid snowhost.clo"],
 [15100,"tiedye pants.clo"],
 [15115,"tiedye sweater.clo"],
 [15114,"uncle sam sweater.clo"],
 [15102,"witch pants.clo"],
 [15116,"witch sweater.clo"],
 [10094,"arrowhead.toy"],
 [10203,"bacon treat box.toy"],
 [10198,"bird feeder.toy"],
 [10199,"cat night light.toy"],
 [10065,"driftwood.toy"],
 [10201,"enchanted box.toy"],
 [10009,"fish bone.toy"],
 [10095,"fossil.toy"],
 [10055,"green shell.toy"],
 [10004,"hair ball.toy"],
 [10180,"haunted box.toy"],
 [10027,"hermit crab.toy"],
 [10096,"longhorn skull.toy"],
 [10185,"nest bed.toy"],
 [10200,"paw night light.toy"],
 [10056,"purple shell.toy"],
 [10097,"rattlesnake tail.toy"],
 [10057,"red shell.toy"],
 [10183,"scarecrow ragdoll.toy"],
 [10181,"spider snacks box.toy"],
 [10184,"unicorn.toy"],
 [10058,"white shell.toy"],
]);
const earlierClosets=new WeakMap();
const shelfOffsets={'Clothes Closet':[10,10,10,11,12],'Toy Closet':[7,8,10,10,10]};
const VECTORS=[0x3c98,0x3ca4,0x3cb0,0x3cbc,0x3d00,0x3d0c,0x3d18];
const projected=new WeakSet();
export function nativeClothesClosetView(raw){
 if(!(raw instanceof Uint8Array))return raw;
 const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(raw).length!==SIZE)throw Error('Native clothes closet requires its exact shared backing.');
 const actor=createNativeActorStorage(h,raw,'alpo');for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));
 if(projected.has(actor))return actor;
 const s=actor.execution,c=createNativeHeapRecordViews(h,raw),bytes=h.bytes(raw),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 for(const o of[HEAD,HEAD+4,HEAD+8,...VECTORS])c.pointers.add(o);
 for(const o of VECTORS)Object.defineProperty(s,'field'+o.toString(16),{configurable:true,value:c.record(o,12)});
 for(const o of[0x3c60,0x3c70,0x3cd0,0x3ce0])Object.defineProperty(s,'field'+o.toString(16),{configurable:true,value:c.record(o,16)});
 for(let o=0x3c80;o<0x3d00;o+=4)if(!VECTORS.some(v=>o>=v&&o<v+12)&&!(o>=0x3cd0&&o<0x3cf0))Object.defineProperty(s,'field'+o.toString(16),{configurable:true,get:()=>data.getInt32(o,true),set:x=>data.setInt32(o,x|0,true)});
 for(const o of[0x3c90,0x3c91,0x3cc8])Object.defineProperty(s,'flag'+o.toString(16),{configurable:true,get:()=>bytes[o],set:x=>{bytes[o]=x;}});
 Object.defineProperty(s,'field'+HEAD.toString(16),{configurable:true,value:c.record(HEAD,12)});projected.add(actor);return actor;
}
export function createNativeClothesCloset(world,updateScenePhase){
 const filterFor=s=>earlierClosets.get(s)==='Toy Closet'?world.nativeToyClosetFilter:world.nativeClothesClosetFilter;
 const fail=n=>{throw Error(`Native clothes closet requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{const fn=world[n];if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const frames=createNativeFilmstripFrames(world),shell=()=>call('getShlGlobals'),view=nativeClothesClosetView;
 // The sprites the closet asks: a garment answers through its own class; any other AlpoSprite
 // (a toy or pet dropped over it) keeps the shared bodies +24 4b2670, +34 48d490, +144 4205b0,
 // +178 420680 and +210 4a8620.
 function child(alpo,slot,...a){const t=alpo.execution.field0;if(world.invokeNativeHostToyVirtual!==undefined)return call('invokeNativeHostToyVirtual',alpo,t,slot,...a);
  if(isNativeGarmentTable(t))return createNativeGarmentSprite(world).toy(alpo,t,slot,...a);
  if(slot===0x24)return 0;if(slot===0x34){const out=a[0],r=alpo.execution;out.field0=Math.trunc(((r.field148+r.field140)|0)/2)|0;out.field4=Math.trunc(((r.field14c+r.field144)|0)/2)|0;return out;}if(slot===0x144)return alpo.execution.flag365d;if(slot===0x178)return alpo.execution.flag366a;
  if(slot===0x210)return createNativeCaseDropTarget(world).children(alpo);
  return call('invokeUnknownNativeClothesClosetChildVirtual',alpo,t,slot,...a);}
 const cast=d=>{const t=d?.execution?.field0??d?.field0;return world.castNativeHostToyDownload===undefined&&(nativeFamilyRoomToyKind(t)||isNativeGarmentTable(t))?d:call('castNativeHostToyDownload',d,'XDownload','ToySprite');}; //__RTDynamicCast of a known toy class (a More garment is no Family Room toy kind)
 const owner=host=>{const h=nativeRuntimeMemoryFor(host);return view(h.owner(host));}; //Host receivers are object+3430
 const div=(a,b)=>{a|=0;b|=0;if(b===0||(a===-2147483648&&b===-1))fail('a nonzero IDIV divisor');return Math.trunc(a/b)|0;};
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native clothes closet allocation failed.'),{nativeCode:e.code});}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function scratch(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeClothesClosetStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(`${n} automatic bytes`);const raw=h.registerStackStorage(b);try{const result=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function localWorld(){return new Proxy(world,{get(target,key){if(Reflect.get(target,key)!==undefined)return Reflect.get(target,key);if(key==='isAlpoInitializationPet')return()=>false;if(key==='getAlpoInitializationId')return()=>0xca;if(key==='invokeNativeToySceneVirtual')return(a,t,slot,...args)=>invoke(a,t,slot,...args);return undefined;}});}
 // pfvector storage: the reserve (grow to max(need, 2*cap, 1)) and the cleared tail.
 const words=(h,p)=>{const b=h.bytes(p);return new DataView(b.buffer,b.byteOffset,b.byteLength);};
 function reserve(h,vector,need,stride,pointers=false){if(need<=vector.field8)return;const cap=Math.max(need,Math.max(vector.field8<<1,1)),old=vector.field0;vector.field8=cap;const fresh=allocate(Math.imul(cap,stride));vector.field0=fresh;
  const count=vector.field4;if(count>0){if(pointers)for(let i=0;i<count;i++)h.writePointer(fresh,i*4,h.readPointer(old,i*4));else h.bytes(fresh).set(h.bytes(old,0,count*stride));}free(old);}
 function resize(h,vector,count,stride){reserve(h,vector,count,stride);if(count>vector.field4)h.bytes(vector.field0).fill(0,vector.field4*stride,count*stride);vector.field4=count;}
 const cell=(h,s,n)=>createNativeHeapRecordViews(h,h.owner(s.field3d00.field0)).record(h.bytes(s.field3d00.field0).byteOffset-h.bytes(h.owner(s.field3d00.field0)).byteOffset+n*16,16);
 const cooldown=(h,s,n,v)=>{const d=words(h,s.field3d0c.field0);if(v===undefined)return d.getInt32(n*4,true);d.setInt32(n*4,v|0,true);};
 const thumbnail=(h,s,row)=>h.readPointer(s.field3cbc.field0,row*4);
 const inside=(x,y,r)=>x>=r.field0&&x<r.field8&&y>=r.field4&&y<r.fieldc;
 const move=(r,dx,dy)=>{r.field0=(r.field0+dx)|0;r.field4=(r.field4+dy)|0;r.field8=(r.field8+dx)|0;r.fieldc=(r.fieldc+dy)|0;};
 const copy=(to,from)=>{to.field0=from.field0;to.field4=from.field4;to.field8=from.field8;to.fieldc=from.fieldc;};
 // Constructor 4e54a0(flag): the vbtables and head, AlpoSprite, seven calloc(1) vectors, the EXE
 // tables, the cleared bytes and button state, the refresh flag, 5 columns of 3 cells, 15 cell
 // rectangles and 15 cooldowns.
 function construct(raw,flag=1,room=null){const actor=view(raw),s=actor.execution,h=nativeRuntimeMemoryFor(raw),t=NATIVE_CLOTHES_CLOSET_TABLES,head=s.field3d28;
  if(room!==null){if(!Object.hasOwn(shelfOffsets,room))fail('a supported closet room');earlierClosets.set(s,room);}
  if(flag!==0){s.field130=t.vb;s.field3434=t.hostVb;head.field8=head;head.field4=head;head.field0=fixed(0x5a76d0);}
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(e){if(Number.isInteger(e?.nativeCode)&&flag!==0)createNativeReferenceHeadDestruction(world).destroy(head);throw e;}
  for(const o of VECTORS){const v=s['field'+o.toString(16)];v.field0=null;v.field4=0;v.field8=0;v.field0=allocate(0);}
  s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;head.field0=t.head;
  for(const o of[0x3665,0x3667,0x3668,0x3669,0x366a])h.bytes(raw,o,1)[0]=0;
  for(let i=0;i<2;i++){h.bytes(raw,0x3c60+i*16,16).fill(0);s['field'+(0x3c88+i*4).toString(16)]=0;s['field'+(0x3c80+i*4).toString(16)]=0;s['flag'+(0x3c90+i).toString(16)]=0;}
  s.field3c98.field4=0;s.field3ca4.field4=0;s.field3cb0.field4=0;s.field3cbc.field4=0;s.flag3cc8=1;s.field3ccc=0;h.bytes(raw,0x3cd0,0x20).fill(0);
  // The restored film spans seven column widths. Center seven complete columns between its posts.
  s.field3cf0=room?7:5;s.field3cf4=room?5:3;s.field3cf8=0;s.field3cfc=0;
  const cells=s.field3cf4*s.field3cf0;
  resize(h,s.field3d00,cells,16);resize(h,s.field3d0c,cells,4);
  return actor;}
 // InitCClo 4e5930(id, library).
 function init(actor,id,library){actor=view(actor);return scratch(actor,0x440,(h,raw,v)=>{const s=actor.execution;
  s.field4=nil(library)?null:createNativeResourceLibrary(world).clone(library);
  const room=earlierClosets.get(s);
  invoke(actor,s.field0,0x1f4,createNativeBreedLoadInfo(world).construct(h.bytes(raw,0,0x430),id,room??'Salon'),4);s.field3b6c=room?-50000:0;s.flag3b78=1;
  if(s.flag136!==1){s.flag137=1;s.flag13c=1;s.flag136=1;}
  for(const [index,value] of [[6,9],[7,12],[8,100],[9,100],[10,100]])invoke(actor,s.field0,0x190,index,value);
  const p=allocate(0x150);let film;try{film=createNativeFilmstripLoading(world).construct(p,s.field4);}catch(e){if(Number.isInteger(e?.nativeCode))free(p);throw e;}
  const path=room==='Toy Closet'?'ToyCloset\\TClo':room==='Clothes Closet'?'ClothesCloset\\CClo':'Salon\\ClosetButtons';
  s.field3c24=film;createNativeFilmstripLoading(world).load(film,'\\Art\\Sprites\\Area\\'+path+'.spr');
  const size=(frames.find(s.field3c24,'SizeA')<<16)>>16;if(size>=0)frames.select(s.field3c24,size);
  invoke(actor,s.field0,0x2c,frames.namedRectangle(s.field3c24,v.record(0x430,16),'SizeA'));
  use('loadNativeClothesClosetSounds',(a,f)=>createNativeSoundStartup(a,world).load(f),actor,'\\Art\\Sprites\\Case\\Sounds_Case.txt'); //XSoundInit 48ba90
  createNativePetUtilitySprites(actor,world).register(actor); //Oberon::AddAlpo 4cdca0
  createNativeHostInitialization(actor,world).init(s.field3430,0,0,0); //Host::InitHost 4c0790
  invoke(actor,s.field0,0x1ac,0);});}
 // FixRects 4e61e0(force).
 function fixRects(actor,force){const s=actor.execution,h=nativeRuntimeMemoryFor(actor);if(!(Number(invoke(actor,s.field0,0x238))&255)&&!(Number(force)&255))return;invoke(actor,s.field0,0x23c,0);
  scratch(actor,0x40,(hh,raw,v)=>{const film=s.field3c24,fb=frames.rectangle(film,v.record(0,16),(film.field112<<16)>>16),dr=invoke(actor,s.field0,0x28),dx=(dr.field0-fb.field0)|0,dy=(dr.field4-fb.field4)|0;
   const inv=v.record(0x10,16);copy(inv,frames.namedRectangle(film,v.record(0x20,16),'ToysA'));move(inv,dx,dy);copy(s.field3cd0,inv);
   if(earlierClosets.has(s)){copy(s.field3ce0,inv);s.field3ce0.fieldc+=20;}
   else copy(s.field3ce0,frames.namedRectangle(film,v.record(0x20,16),'SizeA'));
   const restored=earlierClosets.has(s),width=inv.field8-inv.field0;
   s.field3cf8=restored?div(width,s.field3cf0):(div(width,s.field3cf0-1)+1);s.field3cfc=(div((inv.fieldc-inv.field4)|0,s.field3cf4)+1)|0;
   for(let n=0;n<s.field3d00.field4;n++){const col=div(n,s.field3cf4),row=n-Math.imul(col,s.field3cf4),w=s.field3cf8,half=Math.trunc(w/2),c=cell(h,s,n);
    c.field0=restored?inv.field0+div(col*width,s.field3cf0):(col*w-half+inv.field0-2);
    c.field8=restored?inv.field0+div((col+1)*width,s.field3cf0):((col+1)*w-half+inv.field0-2);
    c.field4=(s.field3cd0.field4+Math.imul(row,s.field3cfc))|0;c.fieldc=(s.field3cd0.field4+Math.imul(row+1,s.field3cfc))|0;}
   for(let b=0;b<2;b++){const r=s['field'+(0x3c60+b*16).toString(16)];copy(r,frames.namedRectangle(film,v.record(0x30,16),BUTTONS[b]));move(r,dx,dy);}});}
 // Shared by drawing and the narrow outer-cell hit allowance: exactly the displayed frame bounds.
 function thumbnailBounds(s,n,strip,b,temp,c){
  const first=frames.find(strip,'AwayA'),row=n%s.field3cf4;
  const toyFrames=earlierClosets.get(s)==='Toy Closet'&&strip.fieldc===1&&first>=0?frames.count(strip,first):0;
  let frame=first+(toyFrames?Math.min(row,toyFrames-1):row);
  copy(b,frames.rectangle(strip,temp,frame));
  // The Sunflower Seeds top view has stray pixels across a padded 256-pixel frame.
  // Use a shelf-sized view from the same toy without scaling or cropping its artwork.
  if(toyFrames>1){
   const width=c.field8-c.field0,height=c.fieldc-c.field4;
   if(b.field8<=b.field0||b.fieldc<=b.field4||(b.field8-b.field0>width&&b.fieldc-b.field4>height)){
    for(let i=0;i<toyFrames;i++){
     frames.rectangle(strip,temp,first+i);
     const w=temp.field8-temp.field0,h=temp.fieldc-temp.field4;
     if(w>0&&w<=width&&h>0&&h<=height){frame=first+i;copy(b,temp);break;}
    }
   }
  }
  move(b,(div((c.field8+c.field0)|0,2)-div((b.field8+b.field0)|0,2))|0,(div((c.fieldc+c.field4)|0,2)-div((b.fieldc+b.field4)|0,2))|0);move(b,0,(c.fieldc-shelfHeight(s,n)-b.fieldc)|0);
  if(earlierClosets.has(s)){const opening=s.field3cd0;move(b,Math.max(opening.field0-b.field0,Math.min(0,opening.field8-b.field8)),0);}
  return frame;}
 function shelfHeight(s,n){return shelfOffsets[earlierClosets.get(s)]?.[n%s.field3cf4]??10;}
 function visibleThumbnailHit(actor,n,row,x,y){const s=actor.execution,h=nativeRuntimeMemoryFor(actor);if(!inside(x,y,s.field3ce0))return false;const strip=thumbnail(h,s,row);if(nil(strip)||nil(strip.fieldc))return false;
  return scratch(actor,0x20,(hh,raw,v)=>{const b=v.record(0,16);thumbnailBounds(s,n,strip,b,v.record(0x10,16),cell(h,s,n));return inside(x,y,b);});}
 const sound=(actor,index)=>use('playNativeClothesClosetSound',(a,i)=>scratch(a,20,(h,raw,v)=>createNativeFamilyRoomBackgroundPhases(world).sound(a,v.record(0,20),i,0,100,0,0)),actor,index); //+2a4 PlaySoundIndex 4a8c90
 const dirtyRect=(actor,r)=>invoke(actor,actor.execution.field0,0x48,r,1);
 // LoadClotData 4e6670: the saved name list, the catalog's clothing rows (bit 2 of +314, ID 15000
 // and above) split into listed and unlisted, rows ordered as the first half of the listed, the
 // unlisted (marked new from bit 0 of +314 clear), the rest of the listed; the list saved back; a
 // type 3 download (GetFilmstrip) per row; the middle scroll position.
 function loadClotData(actor){const s=actor.execution,h=nativeRuntimeMemoryFor(actor);return scratch(actor,0x20,(hh,raw,v)=>{
  call('resetNativeAlpoInputCursor',world.global663238,-99,0); //XCursor::JumpCutToCursor 45f0f0(-99, false)
  v.pointers.add(4);const names=v.record(4,12),count=v.record(0x10,4),text=b=>{const e=b.indexOf(0);return String.fromCharCode(...b.subarray(0,e<0?b.length:e));};
  names.field0=null;names.field4=0;names.field8=0;names.field0=allocate(0);
  const read=(key,dest,n)=>use('readNativeShellOption477e40',(...a)=>createNativeOptionStorage(world).read(...a),world.global6658d0,key,dest,n,3,0);
  const write=(key,src,n)=>use('writeNativeShellOption477ab0',(...a)=>createNativeOptionWriting(world).write(...a),world.global6658d0,key,src,n,3);
  const stock=earlierClosets.get(s)??'Clothes Closet',sizeKey=stock+"'s ListSize",namesKey=stock+"'s NameInfo";
  try{count.field0=0;read(sizeKey,h.bytes(raw,0x10,4),4);const stored=count.field0;
   if(stored>0){reserve(h,names,stored,260);if(stored>names.field4)h.bytes(names.field0).fill(0,names.field4*260,stored*260);names.field4=stored;read(namesKey,names.field0,Math.imul(count.field0,260));}
   const listed=[],unlisted=[],rows=nativeLoadInfoRows(world.global66a348);
   for(let i=0;i<world.global66a34c;i++){const info=rows[i];if(!(info.field314&2)||(((info.field0<<16)>>16)<15000)!==(stock==='Toy Closet'))continue;
    const laterOnly=earlierClosets.has(s)&&laterClosetStock.get(info.field0);
    if(laterOnly&&text(info.field202).split(/[\\/]/).pop().toLowerCase()===laterOnly)continue; //LoadInfo::IsClothingSpec 4c9130
    const path=text(info.field202);let found=false;for(let j=0;j<names.field4;j++)if(text(h.bytes(names.field0,j*260,260))===path){found=true;break;}(found?listed:unlisted).push(info);}
   const loadInfo=createNativeBreedLoadInfo(world);
   const add=(info,fresh)=>{reserve(h,s.field3ca4,(s.field3ca4.field4+1)|0,0x430);const n=(s.field3ca4.field4+1)|0;s.field3ca4.field4=n;const dest=nativeLoadInfoRows(s.field3ca4.field0)[n-1];dest.backing.fill(0);loadInfo.construct(dest);copyNativeLoadInfoBytes(dest,info,0x430);
    reserve(h,s.field3cb0,(s.field3cb0.field4+1)|0,1);const m=(s.field3cb0.field4+1)|0;s.field3cb0.field4=m;h.bytes(s.field3cb0.field0,m-1,1)[0]=fresh;};
   const half=(listed.length+1)>>1;for(let i=0;i<half;i++)add(listed[i],0); //*(byte*)5ba8d0 = 0
   for(const info of unlisted){reserve(h,names,(names.field4+1)|0,260);const n=(names.field4+1)|0;names.field4=n;const row=h.bytes(names.field0,(n-1)*260,260);row.fill(0);row.set(h.bytes(info.field202,0,260).subarray?info.field202.subarray(0,260):info.field202);add(info,(~info.field314)&1);}
   for(let i=half;i<listed.length;i++)add(listed[i],0);
   count.field0=names.field4;if(names.field4>0){write(sizeKey,h.bytes(raw,0x10,4),4);write(namesKey,names.field0,Math.imul(names.field4,260));}
   else{createNativeCaseOptions(world).removeOption(world.global6658d0,sizeKey);createNativeCaseOptions(world).removeOption(world.global6658d0,namesKey);}
   for(let i=0;i<s.field3ca4.field4;i++){const info=nativeLoadInfoRows(s.field3ca4.field0)[i],download=use('loadNativeClothesClosetDownload',(type,path,selector)=>createNativeDownloadLoading(world,h).load(type,path,selector),3,info.field202,info.field308),strip=createNativeDownloadFilmstrip(world,h).cast(download);
    reserve(h,s.field3cbc,(s.field3cbc.field4+1)|0,4,true);const n=(s.field3cbc.field4+1)|0;s.field3cbc.field4=n;h.writePointer(s.field3cbc.field0,(n-1)*4,strip);}
   s.field3ccc=(div(div(s.field3ca4.field4,s.field3cf4),2)-div(s.field3cf0,2))|0;shell().flag2c4=1;
   if(!world.nativeClothesClosetOriginalScroll)s.field3ccc=Math.max(0,Math.min(lastColumn(s,s.field3ca4.field4),s.field3ccc)); //Reframed correction: inside the corrected ends (step below)
   free(names.field0);
  }catch(e){if(Number.isInteger(e?.nativeCode))free(names.field0);throw e;}});}
 function dropThumbnails(actor){const s=actor.execution,h=nativeRuntimeMemoryFor(actor),bitmaps=createNativeTextureBitmap(world);for(let i=0;i<s.field3cbc.field4;i++){const strip=thumbnail(h,s,i);if(!nil(strip))bitmaps.destroy(strip,1);h.writePointer(s.field3cbc.field0,i*4,null);}s.field3cbc.field4=0;} //42c660
 // RunAlways 4e5ae0 (Host receiver): AlpoSprite::RunAlways, the refresh (cooldowns cleared, rows
 // and thumbnails dropped, LoadClotData, SetDirty), then each cell's cooldown counts down, with
 // CaseOpen01 (sound 1) as it reaches 1.
 function* runAlwaysTask(host,base){const actor=host?.execution?host:owner(host),s=actor.execution,h=nativeRuntimeMemoryFor(actor);yield* base(actor);
  if(s.flag3cc8){s.flag3cc8=0;for(let i=0;i<s.field3d0c.field4;i++)cooldown(h,s,i,0);s.field3ca4.field4=0;s.field3cb0.field4=0;dropThumbnails(actor);loadClotData(actor);filterFor(s)?.changed();invoke(actor,s.field0,0x4c,1);} //port addition: the closet filter reads the new rows (browser-clothes-closet-filter.js)
  for(let i=0;i<s.field3d0c.field4;i++){if(cooldown(h,s,i)===1){sound(actor,1);invoke(actor,s.field0,0x4c,1);}cooldown(h,s,i,Math.max((cooldown(h,s,i)-1)|0,0));}}
 // A button press frame step: state 1, frame +1, dirty (4e5bf0 press, release and hover paths).
 const button=(s,b)=>({state:'field'+(0x3c80+b*4).toString(16),frame:'field'+(0x3c88+b*4).toString(16),out:'flag'+(0x3c90+b).toString(16),rect:s['field'+(0x3c60+b*16).toString(16)]});
 function releaseButtons(actor){const s=actor.execution;for(let b=0;b<2;b++){const k=button(s,b);if(s[k.state]!==1)continue;s[k.state]=0;if(s[k.out])s[k.out]=0;else{s[k.frame]=(s[k.frame]-1)|0;dirtyRect(actor,k.rect);}}}
 // RunClicks 4e5bf0 (Host receiver).
 function runClicks(host,baseInput){const actor=host?.execution?host:owner(host),s=actor.execution,h=nativeRuntimeMemoryFor(actor);baseInput(actor);
  const filter=filterFor(s);if(filter)filter.input(actor,()=>{for(let i=0;i<s.field3d0c.field4;i++)cooldown(h,s,i,0);invoke(actor,s.field0,0x4c,1);},earlierClosets.has(s)); //port addition: the closet's search and kind filter (browser-clothes-closet-filter.js)
  if(world.nativeMouseWheelDelta)wheel(actor); //port addition: the mouse wheel over the shelves
  const narrowed=filter?filter.view(actor):null; //port addition: the filtered rows and their own column
  if(!nil(world.global66a094)||(!nil(world.global66a0a4)&&world.global66a0a4!==actor)){releaseButtons(actor);return;}
  const m=shell(),x=m.field2f8,y=m.field2fc;
  // Port usability correction: the closet's constructor disables generic pointer input.
  // Its custom cells can therefore run before a visible Case handle and take clothing.
  // Leave that handle to the Case's ordinary input, regardless of their Host order.
  const caseActor=world.global66ab54,k=caseActor?.execution;
  if(k&&isNativeCaseTable(k.field0)&&k.flag3667&&nil(k.field3c38)&&
     !nil(k.field3b64)&&k.field3b64===s.field3b64&&k.field3b64===world.global66a820&&
     inside(x,y,createNativeCasePhases(world).root(caseActor,k.field0,0x228))){releaseButtons(actor);return;}
  if((m.flag2da&255)&&!(m.flag2db&255)){
   // Original4e5c61 clips all cells to ToysA, hiding clickable outer thumbnail centers.
   // Preserve ordinary inventory hits; outside it accept only the drawn, clipped cell footprint.
   for(let i=0;i<s.field3d00.field4;i++){
    if(!inside(x,y,cell(h,s,i))||cooldown(h,s,i)!==0)continue;const at=(Math.imul(s.field3cf4,narrowed?narrowed.column:s.field3ccc)+i)|0;if(at<0||at>=(narrowed?narrowed.count:s.field3ca4.field4))continue;const row=narrowed?narrowed.rows[at]:at;
    if(!inside(x,y,s.field3cd0)&&!visibleThumbnailHit(actor,i,row,x,y))continue;
    const info=nativeLoadInfoRows(s.field3ca4.field0)[row],download=use('loadNativeClothesClosetDownload',(type,p,sel)=>createNativeDownloadLoading(world,h).load(type,p,sel),2,info.field202,info.field308);
    const garment=nil(download)?null:earlierClosets.get(s)==='Toy Closet'?createNativeCasePhases(world).castInventory(download,'XDownload','ToySprite'):cast(download);if(nil(garment))continue;
    take(actor,garment,i,row);break;}
   for(let b=0;b<2;b++){const k=button(s,b);if(inside(x,y,k.rect)){m.field514=10;s[k.state]=(s[k.state]+1)|0;s[k.frame]=(s[k.frame]+1)|0;s.field3c94=0;dirtyRect(actor,k.rect);}
    else if(s[k.state]===1){s[k.state]=0;if(s[k.out])s[k.out]=0;else{s[k.frame]=(s[k.frame]-1)|0;dirtyRect(actor,k.rect);}}}
  }
  if(!(m.flag2da&255)&&(m.flag2db&255))for(let b=0;b<2;b++){const k=button(s,b);if(s[k.state]!==1)continue;s[k.state]=inside(x,y,k.rect)?2:0;if(s[k.out])s[k.out]=0;else{s[k.frame]=(s[k.frame]-1)|0;dirtyRect(actor,k.rect);}}
  for(let b=0;b<2;b++){const k=button(s,b);if(s[k.state]!==1)continue;const over=inside(x,y,k.rect);
   if(over&&s[k.out]){s[k.out]=0;s[k.frame]=(s[k.frame]+1)|0;dirtyRect(actor,k.rect);}else if(!over&&!s[k.out]){s[k.out]=1;s[k.frame]=(s[k.frame]-1)|0;dirtyRect(actor,k.rect);}}
  // The scroll buttons repeat every fourth update while held: left down to 2-columns, right up to rows/3-1.
  for(let b=0;b<2;b++){const k=button(s,b);if(s[k.state]===1){if(s.field3c94%4===0)step(actor,b===0?-1:1);s.field3c94=(s.field3c94+1)|0;}if(s[k.state]===2)s[k.state]=0;}}
 // Reframed correction (petz/world/bugs/original/clothes-closet-scrolls-into-empty-shelves.md "The clothes closet scrolls into empty shelves"): the
 // original ends are 2-columns on the left and rows/3-1 on the right, so its last steps show three and four bare columns
 // (4e5bf0). Corrected, the column runs 0 to the one that puts the last garment in the last shown column: no bare column
 // at either end, and a closet smaller than one view does not scroll. An arrow that can move nothing is not drawn (the
 // strip has only a normal and a pressed frame for each). nativeClothesClosetOriginalScroll keeps the original ends.
 const lastColumn=(s,count)=>Math.max(0,(Math.ceil(count/s.field3cf4)-s.field3cf0)|0);
 function movable(actor,direction){const s=actor.execution,narrowed=filterFor(s)?.view(actor),column=narrowed?narrowed.column:s.field3ccc;
  if(narrowed)return direction<0?column>0:column<narrowed.last;if(world.nativeClothesClosetOriginalScroll)return true;return direction<0?column>0:column<lastColumn(s,s.field3ca4.field4);}
 // One arrow step (4e5bf0's held-button body), times over: a column left down to 2-columns or right up to rows/3-1,
 // CaseButt01 and the shelves dirty when the column moved, every cooldown cleared. Port addition: with a closet
 // filter the step moves the filtered view's own column, 0 to its last, and +3ccc stays (browser-clothes-closet-filter.js);
 // the wheel's steps are silent.
 function step(actor,direction,times=1,silent=false){const s=actor.execution,h=nativeRuntimeMemoryFor(actor),narrowed=filterFor(s)?.view(actor),old=narrowed?narrowed.column:s.field3ccc;
  for(let n=0;n<times;n++){if(narrowed)narrowed.column=Math.max(0,Math.min(narrowed.last,narrowed.column+direction));
   else if(world.nativeClothesClosetOriginalScroll)s.field3ccc=direction<0?Math.max((s.field3ccc-1)|0,(2-s.field3cf0)|0):Math.min((s.field3ccc+1)|0,(div(s.field3ca4.field4,s.field3cf4)-1)|0);
   else s.field3ccc=Math.max(0,Math.min(lastColumn(s,s.field3ca4.field4),(s.field3ccc+direction)|0));}
  const moved=old!==(narrowed?narrowed.column:s.field3ccc);if(moved){if(!silent)sound(actor,0);dirtyRect(actor,s.field3ce0);for(let b=0;b<2;b++)dirtyRect(actor,button(s,b).rect);}for(let i=0;i<s.field3d0c.field4;i++)cooldown(h,s,i,0);return moved;}
 // Port addition: Petz 5 has no wheel input. Over the shelves (SizeA +3ce0, the two
 // arrows included) each whole 120-unit WM_MOUSEWHEEL notch is one arrow step: toward the user the right arrow's
 // (later garments), away from the user the left arrow's, stopping where the arrows stop, without the arrows'
 // sound (a turned wheel repeated it too fast). It also works while
 // something is on the cursor, as the Case's wheel does (native-case-phases.js wheel). A same-room Case under the
 // pointer keeps the wheel (it is drawn over the shelves). Partial notches carry over while the pointer stays on
 // the shelves (+Kept); a delta nothing takes is dropped at the end of the update (native-world-update.js).
 function wheel(actor){const s=actor.execution,m=shell(),x=m.field2f8,y=m.field2fc;if(!inside(x,y,s.field3ce0))return;
  const k=world.global66ab54?.execution;if(k&&isNativeCaseTable(k.field0)&&k.flag3667&&!nil(k.field3b64)&&k.field3b64===s.field3b64&&k.field3b64===world.global66a820&&inside(x,y,{field0:k.field140,field4:k.field144,field8:k.field148,fieldc:k.field14c}))return;
  const pending=world.nativeMouseWheelDelta|0,notches=Math.trunc(pending/120);world.nativeMouseWheelDelta=pending-notches*120;if(world.nativeMouseWheelDelta)world.nativeMouseWheelKept=true;
  if(notches!==0)step(actor,notches>0?-1:1,Math.abs(notches),true);}
 // A garment taken from cell i (4e5d8a..4e5e8f): InitToy(1, 0), its banner events, the cursor
 // holds it, its foley, the cursor's grab transition, into the closet's Host then the current
 // Area, a 14-update cooldown, the row no longer new.
 function take(actor,garment,i,row){const s=actor.execution,h=nativeRuntimeMemoryFor(actor),toy=earlierClosets.get(s)==='Toy Closet'?(slot,...a)=>createNativeCasePhases(world).inventoryVirtual(garment,garment.execution.field0,slot,...a):(slot,...a)=>child(garment,slot,...a);
  toy(0x2d8,1,0);const from=h.bytes(garment.execution.field3650,0,0x240),to=h.bytes(world.global647d28,0,0x240);to.set(from); //BannerAble::s_BEvent 647d28
  toy(0x220,world.global66a338,0);toy(0x2a8,0,-1);
  call('resetNativeAlpoInputCursor',world.global663238,0,0);call('setNativeAlpoInputCursor',world.global663238,toy(0x180)); //45f0f0, 45eb20
  const membership=createNativeSceneMembership(world);membership.moveToArea(world.global66a810,garment,s.field3430,-1);membership.addToCurrent(world.global66a810,garment,-1);
  shell().field514=10;cooldown(h,s,i,14);h.bytes(s.field3cb0.field0,row,1)[0]=0;invoke(actor,s.field0,0x4c,1);}
 // RunUpdate 4e61c0: AlpoSprite::RunUpdate, then FixRects(0).
 function* runUpdateTask(host,base){const actor=host?.execution?host:owner(host);yield* base(actor);invoke(actor,actor.execution.field0,0x1ac,0);}
 // GetDropTest 4e6420: 2 for a caseable or unsaveable non-pet over the inventory (by draw point or
 // mouse), else 1 while the closet sits in an Area, else 0. Only over the inventory.
 function dropTest(actor,alpo){actor=view(actor);const s=actor.execution;return scratch(actor,8,(h,raw,v)=>{const p=child(alpo,0x34,v.record(0,8)),m=shell();
  const drop=earlierClosets.has(s)?s.field3ce0:s.field3cd0;
  if(!inside(p.field0,p.field4,drop)&&!inside(m.field2f8,m.field2fc,drop))return 0;
  const toy=(slot,...a)=>child(alpo,slot,...a);
  if(((Number(toy(0x144))&255)||!(Number(toy(0x178))&255))&&!(Number(toy(0x210))&255))return 2;
  return !nil(s.field3b64)&&!nil(castNativeStartupArea(s.field3b64,world))?1:0;});}
 // Host +14 MoveAlpoInside 4e6510(alpo, cursor): only clothing (+24); its LoadInfo ID recorded once
 // in +3d18 (never read), marked for deletion, the foley when released by the cursor.
 function moveInside(host,alpo,cursor){const actor=host?.execution?host:owner(host),s=actor.execution,h=nativeRuntimeMemoryFor(actor),isToyCloset=earlierClosets.get(s)==='Toy Closet';
  const toy=(slot,...a)=>isToyCloset&&(slot===0x20||slot===0x6c)?createNativeCaseCleanup(world).invoke(alpo,slot,...a):
   isToyCloset?createNativeCasePhases(world).inventoryVirtual(alpo,alpo.execution.field0,slot,...a):child(alpo,slot,...a);
  if(!(Number(toy(isToyCloset?0x20:0x24))&255))return 0;const id=(alpo.execution.field3694<<16)>>16,ids=s.field3d18;let found=false;
  for(let i=0;i<ids.field4;i++)if(((words(h,ids.field0).getInt16(i*2,true)))===id){found=true;break;}
  if(!found){reserve(h,ids,(ids.field4+1)|0,2);words(h,ids.field0).setInt16(ids.field4*2,id,true);ids.field4=(ids.field4+1)|0;}
  toy(0x6c,1);if(!nil(cursor))toy(0x2a8,1,-1);return 1;}
 // Draw 4e6e00(dirty, bounds, port, mode): each visible row's AwayA frame (+n%3) centred in its
 // cell, 10 above the cell bottom, clipped to SizeA; then both buttons at their pressed frame.
 function draw(actor,dirty,bounds,port){actor=view(actor);const s=actor.execution,h=nativeRuntimeMemoryFor(actor),textures=createNativeTextureDrawing(world);
  const meets=r=>r.field0<dirty.field8&&r.field4<dirty.fieldc&&r.field8>dirty.field0&&r.fieldc>dirty.field4;
  const narrowed=filterFor(s)?.view(actor); //port addition: the closet filter's rows and column (browser-clothes-closet-filter.js)
  return scratch(actor,0x20,(hh,raw,v)=>{for(let n=0;n<s.field3d00.field4;n++){const at=(Math.imul(narrowed?narrowed.column:s.field3ccc,s.field3cf4)+n)|0;if(at<0||at>=(narrowed?narrowed.count:s.field3ca4.field4))continue;const row=narrowed?narrowed.rows[at]:at,strip=thumbnail(h,s,row);if(nil(strip)||nil(strip.fieldc)||cooldown(h,s,n)!==0)continue;
    const b=v.record(0,16),frame=thumbnailBounds(s,n,strip,b,v.record(0x10,16),cell(h,s,n));
    if(meets(b)){
     const draw=()=>textures.draw(strip,frame,port,b,s.field3ce0,0xfd,earlierClosets.has(s));
     if(world.nativePetPalettes)world.nativePetPalettes.aroundFile(nativeLoadInfoRows(s.field3ca4.field0)[row].field202,draw);
     else draw();
    }} //DrawFilmstripImage 435540
   if(earlierClosets.get(s)==='Clothes Closet'){
    const strip=s.field3c24,first=frames.find(strip,'NewsA'),rows=s.field3cf4;
    for(let n=0;n<s.field3d00.field4;n++){
     const at=(narrowed?narrowed.column:s.field3ccc)*rows+n;
     const index=narrowed?narrowed.rows[at]:at;
     if(index===undefined)continue;
     if(index<0||index>=s.field3cb0.field4||!h.bytes(s.field3cb0.field0,index,1)[0])continue;
     const c=cell(h,s,n),frame=first+n%rows,r=v.record(0,16);
     copy(r,frames.rectangle(strip,v.record(0x10,16),frame));
     move(r,div(c.field0+c.field8,2)-div(r.field0+r.field8,2),c.fieldc-shelfHeight(s,n)-r.field4);
     if(meets(r))textures.draw(strip,frame,port,r,s.field3ce0,0xfd,true);
    }
   }
   for(let b=0;b<2;b++){const k=button(s,b);if(meets(k.rect)&&movable(actor,b===0?-1:1))textures.draw(s.field3c24,(((frames.find(s.field3c24,BUTTONS[b])<<16)>>16)+((s[k.frame]<<16)>>16))|0,port,k.rect,k.rect,0xfd);}});}
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeClothesClosetVirtual!==undefined)return call('invokeNativeClothesClosetVirtual',actor,table,slot,...args);
  if(!isNativeClothesClosetTable(table))return call('invokeUnknownNativeClothesClosetVirtual',actor,table,slot,...args);
  actor=view(actor);const s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0]);
  if(slot===0x188)return earlierClosets.get(s)==='Toy Closet'?0xd2:0xca;
  if(slot===0x74)return draw(actor,...args);
  if(slot===0x1ac)return fixRects(actor,...args);
  if(slot===0x1a4)return dropTest(actor,...args);
  if(slot===0x24)return 0; //XSprite::GetIsClot 4b2670
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,localWorld()).initAlpoSprite(...args);
  if(slot===0x190){s['field'+(0x3ac4+Math.imul(args[0],4)).toString(16)]=args[1];return;}
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x28)return {field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
  if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,...args);
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(slot===0x238)return s.flag3bcc;
  if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
  if(slot===0x1f8)return createNativeToySceneMembership(localWorld()).refresh(actor);
  if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args);
  return call('invokeUnknownNativeClothesClosetVirtual',actor,table,slot,...args);
 }
 // Salon 10004710 -> ~Sprite_CClo 4e57a0: the EXE tables, rows and thumbnails dropped, every
 // vector freed, ~AlpoSprite 4a6bf0 (which deletes the strip), ~XSmartObject on +3d28, bit 0 frees.
 function deleteActor(actor,flags=1){actor=view(actor);const s=actor.execution,t=NATIVE_CLOTHES_CLOSET_TABLES;
  s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s.field3d28.field0=t.head;
  s.field3ca4.field4=0;s.field3cb0.field4=0;dropThumbnails(actor);for(const o of[0x3d18,0x3d0c,0x3d00,0x3cbc,0x3cb0,0x3ca4,0x3c98]){const v=s['field'+o.toString(16)];free(v.field0);v.field0=null;}
  createNativeAlpoDestruction(localWorld()).destroy(actor);createNativeReferenceHeadDestruction(world).destroy(s.field3d28);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;}
 return{construct,init,fixRects,loadClotData,runAlwaysTask,runClicks,runUpdateTask,dropTest,moveInside,draw,invoke,deleteActor,view,allocate,take,step,wheel,movable};
}
registerNativeScenePropModule('salonclosetcase',{view:nativeClothesClosetView,factory:createNativeClothesCloset});
