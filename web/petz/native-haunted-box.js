import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeEnchantedBoxTables} from './native-enchanted-box-construction.js';
import {createNativeEnchantedBoxDestruction} from './native-enchanted-box-destruction.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativePetSaveFileList} from './native-pet-save-file-list.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeSoundNamedPlayback} from './native-sound-named-playback.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToyPlush} from './native-toy-plush.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetUpdate} from './native-pet-update.js';
import {resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeHauntedBoxGhost} from './native-haunted-box-ghost.js';

// Haunted Box.toy (Sprite_HBox_A1) is the Enchanted Box's class (native-enchanted-box-*.js):
// the same tables apart from its own slots, and byte-identical bodies for +74 (100028d0),
// +1ac (10002690), +1fc (10002870, its own group), +200 (100022d0), +274 (10002860, ret 4),
// +2e4 (10001da0, its own group), +2ec (10001860) and Host RunClicks (100021f0, without the
// Enchanted Box's click count). Its own bodies are here:
//   +2e0 100019e0 InitToyResources with HBox_A1 and Songz\TYhbox_tune.wav,
//   +198 10002620 ToySprite::RunClicksGrabbed("GrabbedA") (no pickup sound),
//   +19c 10002630 ToySprite::RunClicksDropped(still, drop animation), then the draw point 5 lower,
//   +1ec 10002950 the Music Box's PatchDownloadedScripts with stamps +3c70, pet +3cc4, slot +3cc8,
//   Host +8 RunUpdate 100022f0 (the lid, the tune and the ghosts).
// +1b0 (10001850) is a bare ret, +268 is AlpoSprite::GetLove and +40 AlpoSprite::SetHoldPoint.
// Fields: +3c90 lid toggle request, +3c91 open, +3c94..+3ca0 lid rectangle, +3ca4..+3cb0 button
// rectangle, +3cb4/+3cbc button redraw and frame, +3cb8 'hauntedboxclosedstill' frame index,
// +3cc0 its frame count, +3cd0/+3cd4/+3cd8 the song vector (256-byte paths).
export const NATIVE_HAUNTED_BOX_SLOTS=Object.freeze([0x198,0x19c,0x1ec,0x2ec]);
const ART='\\Art\\Sprites\\Toyz\\',NAME='HBox_A1',SONGS='\\Resource\\Songz\\',TUNE='TYhbox_tune.wav';
const nil=x=>x===null||x===0||x===undefined;
export function createNativeHauntedBox(world,invokeVirtual){
 const fail=n=>{throw Error(`Native Haunted Box requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 const read=value=>{if(typeof value==='string')return value.split('\0')[0];const end=value.indexOf(0);if(end<0)fail('terminated ANSI source');return String.fromCharCode(...value.subarray(0,end));};
 const v=(actor,slot,...args)=>invokeVirtual(actor,actor.execution.field0,slot,...args);
 const rand=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');return n>>2;};
 function frame(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeHauntedBoxStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(`${n} automatic bytes`);const raw=h.registerStackStorage(b);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const alloc=(h,n)=>{const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){h.bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Haunted Box allocation failed.'),{nativeCode:e.code});};
 // +2e0 100019e0 (frame 0x424: path at 12, song at 268, FindFiles at 524). Both strips, then
 // XSoundInit and the banner, then FindFiles::Find (its result unused) and the tune's path
 // appended to the song vector whether or not the file was found.
 function initialize(actor){
  const s=actor.execution,module=s.field0.module,films=createNativeFilmstripLoading(world),files=createNativePetSaveFileList(world);
  return frame(actor,1060,(h,raw)=>{
   const b=(o,n)=>h.bytes(raw,o,n),d=new DataView(b(0,1060).buffer,b(0,1060).byteOffset,1060),set=(o,x)=>d.setInt32(o,x,true),get=o=>d.getInt32(o,true),path=b(12,256),song=b(268,256),finder=b(524,536);let stage=-1;
   const text=(out,value)=>{const bytes=ansi(value);if(bytes.length>out.length)fail('bounded native ANSI destination');out.set(bytes);return out;};
   function strip(field,file,armed){text(path,ART+NAME+'\\'+file);const allocation=alloc(h,0x150);h.writePointer(raw,4,allocation);stage=armed;const film=use('constructNativePetz5Filmstrip',(p,library)=>films.construct(p,library),allocation,s.field4);const t=nativeEnchantedBoxTables(module);film.field0=t.film;film.field8=t.texture;stage=-1;s[field]=film;use('loadNativePetz5Filmstrip',(p,name)=>films.load(p,name),film,path);s[field].field112=0;}
   try{
    strip('field3c24',NAME+'.spr',0);strip('field3c60',NAME+'_Away.spr',1);
    text(path,ART+NAME+'\\Sounds_'+NAME+'.txt');use('loadNativeHauntedBoxSounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,path);
    text(path,ART+NAME+'\\BEvent_'+NAME+'.txt');const member=s.field364c,v=createNativeHeapRecordViews(h,h.owner(actor));v.pointers.add(0x3650);
    use('loadNativeHauntedBoxBanner',(a,m,t,p,out)=>createNativeBannerLoading(world).loadNativeBreedBanner(a,m,t,p,out),actor,member,member.field0,path,v.record(0x3650,12));
    files.construct(finder);stage=2;
    files.enumerate(finder,ansi(SONGS),ansi(TUNE),0);
    text(song,read(call('getShlGlobals').field38));text(song,read(song)+SONGS);text(song,read(song)+TUNE);
    const needed=(s.field3cd4+1)|0,capacity=s.field3cd8;
    if(needed>capacity){set(4,needed);set(8,capacity<<1);set(0,1);const twice=get(8)<1?get(0):get(8),next=get(4)>twice?get(4):twice,old=s.field3cd0;s.field3cd8=next;h.writePointer(raw,0,old);const storage=alloc(h,next<<8);s.field3cd0=storage;
     for(let i=0;i<s.field3cd4;i++)h.bytes(storage,i<<8,256).set(h.bytes(old,i<<8,256));
     if(!nil(old))call('freeNativePetConstruction',old);} //100048f0: PetzDelete of the old rows
    const count=(s.field3cd4+1)|0;s.field3cd4=count;const out=h.bytes(s.field3cd0,(count-1)<<8,256);out.fill(0);out.set(song);
    stage=-1;files.destroy(finder);
   }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===0||stage===1)call('freeNativePetConstruction',h.readPointer(raw,4));if(stage===2)files.destroy(finder);}throw e;}
  });
 }
 // +19c 10002630: ToySprite::RunClicksDropped with the still first and the drop animation last
 // (the Music Box passes them the other way), then +38 at the draw point 5 pixels lower.
 function release(actor){
  const open=actor.execution.flag3c91!==0;
  createNativeToyPickup(world,invokeVirtual).release(actor,open?'hauntedboxopenedstill':'hauntedboxclosedstill',open?'hauntedboxdropopenedanim':'hauntedboxdropanim');
  return frame(actor,16,(h,raw,views)=>{const point=v(actor,0x34,views.record(8,8));const y=(point.field4+5)|0;point.field4=y;v(actor,0x38,views.record(0,8),point.field0,y);});
 }
 function invoke(actor,table,slot,...args){
  if(slot===0x198)return createNativeToyPickup(world,invokeVirtual).pickup(actor,'GrabbedA');
  if(slot===0x19c)return release(actor);
  if(slot===0x1ec)return createNativeToyPlush(world,invokeVirtual).patch(actor,args[0],args[1],args[2],{stamps:0x3c70,pet:0x3cc4,slot:0x3cc8});
  if(slot===0x2ec)return actor.execution.flag3c91;
  fail(`recovered slot 0x${slot.toString(16)}`);
 }
 // Host +8 RunUpdate 100022f0 (frame 0x17c). AlpoSprite::RunUpdate; a lid request waits for the
 // current group to play out (the group name it copies is not compared), then toggles: open plays
 // sound 0 and the tune (songs[0], XSoundFX(100,0,0,no loop)), shut plays sound 1. Whenever the
 // group has played out, a shut box claims s_UserStop, stops its sounds and pushes its closed
 // still again; an open box, with a 3% chance and fewer than three ghosts alive, makes a
 // Sprite_Ghost at the lid's centre and plays one of the sounds 5..8. Then +1f8 and the button.
 function* updateTask(actor,updateScenePhase,child){
  const s=actor.execution,ghosts=createNativeHauntedBoxGhost(world),playback={selectNamed:(film,name)=>world.selectNativeToyFilmstrip4351a0===undefined?createNativeFilmstripPlayback(world).selectNamed(film,name):call('selectNativeToyFilmstrip4351a0',film,name)}; //PushGroup 4351a0
  if(world.runNativeHauntedBoxBaseUpdate!==undefined)yield* resolveNativeTaskResultTask(call('runNativeHauntedBoxBaseUpdate',actor,updateScenePhase));else yield* createNativePetUpdate(actor,world,updateScenePhase).runAlpoUpdateTask();
  frame(actor,380,(h,raw,views)=>{
   const out=views.record(0,20),fx=views.record(20,16),ended=()=>{const stack=s.field3c24.field114;return (stack.field90|0)<=(stack.field98|0);};
   if(s.flag3c90!==0&&ended()){
    s.flag3c90=0;s.flag3c91=s.flag3c91===0?1:0;
    playback.selectNamed(s.field3c24,s.flag3c91!==0?'hauntedboxopenanim':'hauntedboxcloseanim');
    child(0x2a4,out,s.flag3c91!==0?0:1,0,100,0,0);
    if(s.flag3c91!==0){fx.field0=100;fx.field4=0;fx.field8=0;fx.flagc=0;use('playNativeHauntedBoxSong',(a,o,p,f,owner)=>createNativeSoundNamedPlayback(world).play(a,o,p,f,owner),actor,out,s.field3cd0,fx,0);}
   }
   if(ended()){
    if(s.flag3c91===0){createNativeReferenceLink(world).assign(world.global66a098,actor);createNativeEnchantedBoxDestruction(world).stopMine(actor);playback.selectNamed(s.field3c24,'hauntedboxclosedstill');}
    else if(rand()%100<3&&ghosts.count(s.field0.module)<3){ //+2b8(3): percentChance 420b90
     const ghost=ghosts.make(s.field0.module);
     ghosts.invoke(ghost,ghost.execution.field0,0x2d8,call('mapNativeLoadInfoId',4000),s.field4); //GetNewSessionID(4000) 4ac930
     ghosts.start(ghost,Math.trunc(((s.field3c94+s.field3c9c)|0)/2),Math.trunc(((s.field3c98+s.field3ca0)|0)/2));
     const n=rand()%4;child(0x2a4,out,5+n,0,100,0,0); //rand2(0,3) 490bc0
    }
   }
   child(0x1f8);
   if(s.flag3cb4!==0||s.field3cbc!==0){const owner=h.owner(actor),offset=h.bytes(actor).byteOffset-h.bytes(owner).byteOffset;child(0x48,createNativeHeapRecordViews(h,owner).record(offset+0x3ca4,16),1);}
  });
 }
 return{initialize,release,invoke,updateTask};
}
