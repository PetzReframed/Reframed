import {createMusicBoxSongTransport} from './browser-music-box-song-transport.js';
import {nativeSoundCacheStorage} from './native-sound-cache-storage.js';
import {createNativeApplicationNotice} from './native-application-notice.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {allocateNativeEnchantedBox} from './native-enchanted-box-construction.js';
import {createNativeEnchantedBoxDestruction} from './native-enchanted-box-destruction.js';
import {createNativeFamilyRoomToyDestruction} from './native-family-room-toy-destruction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeSoundPlayback} from './native-sound-playback.js';
import {createNativeSoundNamedPlayback} from './native-sound-named-playback.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativePetSaveFileList} from './native-pet-save-file-list.js';
import {castNativePetUpdateAttachment} from './native-pet-startup-world-references.js';
import {createNativeToyPlush} from './native-toy-plush.js';
import {nativeStackWords} from './native-stack-storage.js';
import {createNativeMusicBoxBehavior} from './native-music-box-behavior.js';

// Music Box.toy (Sprite_MBox_H1) is a ToySprite module with no EXE family: against the
// Blue Dog Brush its tables differ only in the slots below and in Host RunClicks (1a10)
// and RunUpdate (1cf0). GetSprite 10004070 allocates 0x3cf4 bytes; the constructor
// 10001110 runs ToySprite 4eb7d0, takes a PetzNew(0) song vector at 3cb4 and publishes
// tables 6598/6564/6554/6544 (reference head 3ce8). Fields: 3c70 lid toggle request,
// 3c71 open, 3c72 playing, 3c73 love song, 3c74 sound on, 3c78..3c84 lid rectangle,
// 3c88..3c94 push-button rectangle, 3c98/3ca0 button redraw and frame, 3c9c PushA index,
// 3ca4 PushA frames, 3ca8 current song, 3cac play countdown, 3cb0 song count, 3cb4/3cb8/
// 3cbc song vector (256-byte paths), 3cc0 eight patch stamps, 3ce0 patched pet, 3ce4 slot.
export const NATIVE_MUSIC_BOX_SLOTS=Object.freeze([0x74,0x198,0x19c,0x1ac,0x1b0,0x1ec,0x1fc,0x268,0x274,0x2e4,0x2ec,0x2f0]);
const SONGS='\\Resource\\Songz\\',SOUNDS='\\Art\\Sprites\\Toyz\\MBox_H1\\Sounds_MBox_H1.txt';
const nil=x=>x===null||x===0||x===undefined;
const word=x=>(x<<16)>>16;
// Port track choices use existing native menu messages in both runtimes.
export const NATIVE_MUSIC_BOX_TRACK_COMMAND=0xe000;
// Jukebox Repeat (port), set through the Jukebox panel for the whole world: 'all' (unset), 'one' or
// 'off'. It applies only while the panel drives a box; a song started from the lid is the original's.
const REPEAT=Object.freeze(['off','all','one']);
const songRevisions=new WeakMap(),trackMenus=new WeakMap(),jukeboxes=new WeakMap(),repeats=new WeakMap();
export function dispatchNativeMusicBoxTrackMessage(world,message,wParam){
 const command=wParam&65535,pending=trackMenus.get(world);
 if(message===273&&command>=NATIVE_MUSIC_BOX_TRACK_COMMAND&&command<NATIVE_MUSIC_BOX_TRACK_COMMAND+256){trackMenus.delete(world);if(pending)pending.select(command-NATIVE_MUSIC_BOX_TRACK_COMMAND);return true;}
 if(message===273||message===0x861&&wParam>>>0===0x84a50000)trackMenus.delete(world);
 return false;
}
export function createNativeMusicBox(world,invokeVirtual){
 const fail=n=>{throw Error(`Native Music Box requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const v=(actor,slot,...args)=>invokeVirtual(actor,actor.execution.field0,slot,...args);
 const shell=()=>call('getShlGlobals');
 const draw=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');return n>>2;};
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const frames=()=>createNativeFilmstripFrames(world);
 const films=()=>({reset:(film,value)=>world.resetNativeToyFilmstrip435b00===undefined?createNativeFilmstripPlayback(world).reset(film,value):call('resetNativeToyFilmstrip435b00',film,value),selectNamed:(film,name)=>world.selectNativeToyFilmstrip4351a0===undefined?createNativeFilmstripPlayback(world).selectNamed(film,name):call('selectNativeToyFilmstrip4351a0',film,name)}); //Reset 435b00, PushGroup 4351a0
 const notify=(event,actor)=>world.notifyNativeToyEvent4cefd0===undefined?createNativeAlpoDestruction(world).notify(event,actor,empty(),0):call('notifyNativeToyEvent4cefd0',event,actor,empty(),0); //PushEventToAllPetz 4cefd0
 const stopMine=actor=>createNativeEnchantedBoxDestruction(world).stopMine(actor); //XSoundStopMine 48c930
 const text=value=>{if(typeof value==='string')return value.split('\0')[0];const end=value.indexOf(0);if(end<0)fail('terminated ANSI text');return String.fromCharCode(...value.subarray(0,end));};
 const embedded=(actor,offset,n)=>{const h=nativeRuntimeMemoryFor(actor),owner=h.owner(actor),base=h.bytes(actor).byteOffset-h.bytes(owner).byteOffset;return createNativeHeapRecordViews(h,owner).record(base+offset,n);};
 const bytes=actor=>{const b=nativeRuntimeMemoryFor(actor).bytes(actor);return new DataView(b.buffer,b.byteOffset,b.byteLength);};
 const ended=film=>{const stack=film.field114;return (stack.field90|0)<=(stack.field98|0);};
 // Automatic storage: native unwinds release it, host failures keep it for diagnosis.
 function frame(actor,size,fn){
  const h=nativeRuntimeMemoryFor(actor),raw=h.registerStackStorage(new Uint8Array(size));
  try{const r=fn(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}
 }
 // XSoundPlay 48c040 (sound index) with an XSoundFX(100,0,0,loop) in the caller's frame.
 function playIndex(actor,id){
  frame(actor,36,(h,raw,views)=>{const fx=views.record(0,16);fx.field0=100;fx.field4=0;fx.field8=0;fx.flagc=0;
   if(world.playNativeMusicBoxSound48c040!==undefined)return call('playNativeMusicBoxSound48c040',actor,id,fx);
   createNativeSoundPlayback(actor,world).play(nativeStackWords(h.bytes(raw,16,20)),id,{get field8(){return fx.field0;},get fieldc(){return fx.field4;},get field10(){return fx.field8;},get flag14(){return fx.flagc;}},0);});
 }
 // The current song: XSoundPlay 48c680 by filename, looped, then +2f0 and event 17 ("a song starts"),
 // as at each of the original's three song starts (10001c33, 10001d92, 10001f1b).
 // Original defect fixed: the original passes owner 0. CDxSound::PlayCachedSound 42f520 replays any cache row with the
 // same owner word, effects and file name, whichever sprite's mixer made it, while XSoundStopMine (StopMySounds 4315a0)
 // stops only rows this box's mixer made. A box that played a song another Music Box had loaded (also a box since put
 // away: a mixer's rows outlive it) could then never stop it: the song looped on with the lid shut and with the box in
 // the Case. The owner word is the box's own mixer instead, so a box replays only rows it made and always stops its song.
 // told false: the Jukebox's list moving on without a press, where the pets are told only of a change of the love class.
 function playSong(actor,told=true){
  const s=actor.execution;
  frame(actor,36,(h,raw,views)=>{const fx=views.record(0,16);fx.field0=100;fx.field4=0;fx.field8=0;fx.flagc=1;
   const path=h.bytes(s.field3cb4,s.field3ca8<<8,256),out=views.record(16,20),owner=nil(s.field28)?0:h.token(s.field28)|0;
   if(world.playNativeMusicBoxSong===undefined)createNativeSoundNamedPlayback(world).play(actor,out,path,fx,owner);else call('playNativeMusicBoxSong',actor,out,path,fx,owner);
   if(typeof world.openNativeMusicBoxJukebox==='function')jukebox(actor).capture([out.field0,out.field4,out.field8,out.fieldc,out.field10]);});
  v(actor,0x2f0,nativeRuntimeMemoryFor(actor).bytes(s.field3cb4,s.field3ca8<<8,256));
  if(told)notify(0x11,actor);
 }
 // Constructor tail after ToySprite 4eb7d0 (10001183..10001280).
 function constructTail(actor,publishModuleTables){
  const s=actor.execution;
  s.field3cb4=null;s.field3cb8=0;s.field3cbc=0;
  try{s.field3cb4=allocateNativeEnchantedBox(world,0);}
  catch(error){if(Number.isInteger(error?.nativeCode)){createNativeFamilyRoomToyDestruction(world).destroyToy(actor);createNativeReferenceHeadDestruction(world).destroy(s.field3ce8);}throw error;}
  publishModuleTables();
  for(const offset of [0x365c,0x365d,0x365e,0x3660,0x366a])s[`flag${offset.toString(16)}`]=1;s.field366c=5;
  for(const offset of [0x3c70,0x3c71,0x3c72,0x3c74])s[`flag${offset.toString(16)}`]=0;
  for(const offset of [0x3c78,0x3c7c,0x3c80,0x3c84,0x3c88,0x3c8c,0x3c90,0x3c94])s[`field${offset.toString(16)}`]=0;
  s.flag3c98=0;for(const offset of [0x3c9c,0x3ca0,0x3ca4,0x3ca8,0x3cac,0x3cb0])s[`field${offset.toString(16)}`]=0;
  return actor;
 }
 // Destructor 1310 before the inlined ToySprite tail: module tables, the playing
 // sound stopped, the song vector freed. Then ToySprite's film delete and Alpo.
 function destroyPrefix(actor,tables){
  jukeboxes.get(actor)?.dispose();jukeboxes.delete(actor);
  if(trackMenus.get(world)?.actor===actor)trackMenus.delete(world);
  const s=actor.execution,vb=s.field130;s.field0=tables.root;s.field3430.field0=tables.host;s.field364c.field0=tables.member;s[`field${(vb.field4+0x130).toString(16)}`].field0=tables.head;
  try{
   if(s.flag3c74!==0)stopMine(actor);
   const songs=s.field3cb4;if(!nil(songs)){call('freeNativePetConstruction',songs);s.field3cb4=null;}
  }catch(error){if(Number.isInteger(error?.nativeCode))createNativeFamilyRoomToyDestruction(world).destroyToy(actor,true);throw error;}
 }
 // +2e4 (1410..1833): property rows when asked, the PushA button frames, the Songz list,
 // a random current song, XSoundInit, the patch stamps and the module registrations.
 // Frame 0x448: descriptor temporaries at 4, the path at 0x30, FindFiles at 0x130 and
 // the found name at 0x348.
 function readSongs(actor,h,raw,files,finder){
   const path=h.bytes(raw,0x30,0x100),found=h.bytes(raw,0x348,0x100);
   const put=(out,value)=>{if(value.length+1>out.length)fail('bounded native ANSI destination');for(let i=0;i<value.length;i++)out[i]=value.charCodeAt(i);out[value.length]=0;};
    const s=actor.execution;
    files.enumerate(finder,SONGS,'*.wav',0);
    const count=files.count(finder);
    s.field3cb8=0;s.field3cb0=count;
    if(count!==0){
     for(let i=0;i<s.field3cb0;i++){
      files.filename(finder,i,found);
      put(path,text(shell().field38)+SONGS+text(found));
      reserve(actor,(s.field3cb8+1)|0);
      const n=(s.field3cb8+1)|0;s.field3cb8=n;const row=h.bytes(s.field3cb4,(n-1)<<8,256);row.fill(0);row.set(path);
     }
    }
    songRevisions.set(actor,world.localSongRevision??0);
 }
 // A box already in the room keeps its own path vector. Rebuild it once
 // after a File Manager change and retain the current song by its path.
 function refreshSongs(actor){
  if((songRevisions.get(actor)??0)===(world.localSongRevision??0))return;
  const s=actor.execution;
  frame(actor,0x448,(h,raw)=>{
   const files=createNativePetSaveFileList(world),finder=h.bytes(raw,0x130,0x218);
   const playing=s.field3cb0?text(h.bytes(s.field3cb4,s.field3ca8<<8,256)):null;
   jukeboxes.get(actor)?.invalidate();
   files.construct(finder);
   try{readSongs(actor,h,raw,files,finder);}finally{files.destroy(finder);}
   for(let i=0;i<s.field3cb0;i++){
    if(text(h.bytes(s.field3cb4,i<<8,256))===playing){s.field3ca8=i;return;}
   }
   if(s.flag3c74)stopMine(actor);
   s.flag3c72=0;s.flag3c74=0;s.flag3c73=0;s.field3ca8=0;
  });
 }
 function properties(actor,first){
  const s=actor.execution;
  return frame(actor,0x448,(h,raw)=>{
   const files=createNativePetSaveFileList(world),finder=h.bytes(raw,0x130,0x218);
   files.construct(finder);
   try{
    if(Number(first)&255){
     v(actor,0x190,2,17);v(actor,0x190,6,0);v(actor,0x190,7,13);
     for(const [index,mod,base] of [[8,11,50],[9,11,50],[10,5,32],[19,11,20],[26,11,20],[27,11,75]]){const value=draw()%mod+base;v(actor,0x190,index,value);}
    }
    const find=world.getNativeMusicBoxCommentIndex??frames().find,film=s.field3c24;s.field3c9c=word(find.call(world,film,'PushA'));
    const index=find.call(world,film,'PushA');s.field3ca4=world.getNativeMusicBoxCommentCount===undefined?frames().count(film,index):call('getNativeMusicBoxCommentCount',film,index);
    readSongs(actor,h,raw,files,finder);
    if(s.field3cb0!==0)s.field3ca8=draw()%s.field3cb0;
    if(world.loadNativeMusicBoxSounds===undefined)createNativeSoundStartup(actor,world).load(Uint8Array.from(SOUNDS+'\0',c=>c.charCodeAt(0)));else call('loadNativeMusicBoxSounds',actor,SOUNDS);
    for(let i=0;i<8;i++)s[`field${(0x3cc0+i*4).toString(16)}`]=0;
    s.field3ce0=null;s.field3ce4=0;
    const ids=world.registerNativeMusicBoxBehavior===undefined?createNativeMusicBoxBehavior(world).register(actor,h.bytes(raw,4,44)):call('registerNativeMusicBoxBehavior',actor);
    s.field3c68=ids.plan;s.field3c6c=ids.state;
   }finally{files.destroy(finder);}
  });
 }
 // 10004460: grow to max(wanted, 2*capacity, 1) 256-byte rows, copying the old ones.
 function reserve(actor,wanted){
  const s=actor.execution,h=nativeRuntimeMemoryFor(actor);if(wanted<=s.field3cbc)return;
  const capacity=Math.max(wanted,s.field3cbc<<1,1),old=s.field3cb4;s.field3cbc=capacity;
  const storage=allocateNativeEnchantedBox(world,capacity<<8);s.field3cb4=storage;h.bytes(storage,0,s.field3cb8<<8).fill(0);
  for(let i=0;i<s.field3cb8;i++)h.bytes(storage,i<<8,256).set(h.bytes(old,i<<8,256));
  if(!nil(old))call('freeNativePetConstruction',old);
 }
 // +1ac (2130..22fe): the button rectangle from the PushA frame moved with the current
 // frame, then (in an Area) the clip and lid rectangles, 30 tall closed and 40 open.
 function geometry(actor,force){
  const s=actor.execution,bounds=world.getNativeMusicBoxFilmBounds??frames().rectangle;
  frame(actor,16,(h,raw,views)=>{
   const rect=views.record(0,16);
   if((Number(v(actor,0x238))&255)!==0||(Number(force)&255)!==0){
    v(actor,0x23c,0);const film=s.field3c24,origin=bounds.call(world,film,rect,word(film.field112)),left=origin.field0,top=origin.field4,draw=v(actor,0x28),dx=(draw.field0-left)|0,dy=(draw.field4-top)|0;
    const button=bounds.call(world,s.field3c24,rect,word(word(s.field3ca0)+word(s.field3c9c)));
    s.field3c88=button.field0;s.field3c90=button.field8;s.field3c8c=button.field4;s.field3c94=button.fieldc;
    s.field3c88=(s.field3c88+dx)|0;s.field3c8c=(s.field3c8c+dy)|0;s.field3c90=(s.field3c90+dx)|0;s.field3c94=(s.field3c94+dy)|0;
   }
   const host=s.field3b64,area=nil(host)?null:castNativePetUpdateAttachment(actor,host,world);
   if(!nil(area)){
    const clip=v(actor,0x28);s.field3bb0=clip.field0;s.field3bb8=clip.field8;const top=clip.field4;s.field3bb4=top;s.field3bbc=clip.fieldc;s.field3bb4=(top+(s.flag3c71?40:30))|0;
    const lid=v(actor,0x28);s.field3c78=lid.field0;s.field3c80=lid.field8;const lidTop=lid.field4;s.field3c7c=lidTop;s.field3c84=lid.fieldc;s.field3c84=(lidTop+(s.flag3c71?40:30))|0;
   }else for(const offset of [0x3bb0,0x3bb4,0x3bb8,0x3bbc,0x3c78,0x3c7c,0x3c80,0x3c84])s[`field${offset.toString(16)}`]=0;
  });
 }
 // +74 (2440): AlpoSprite::Draw, then the button frame over it while it animates.
 function drawBox(actor,clip,bounds,destination,flags){
  const s=actor.execution;
  if(world.drawNativeMusicBoxAlpo===undefined)createNativeToyDrawing(world).drawAlpo(actor,clip,bounds,destination,flags);else call('drawNativeMusicBoxAlpo',actor,clip,bounds,destination,flags);
  if(s.flag3c98===0&&s.field3ca0===0)return;
  const rect=embedded(actor,0x3c88,16),film=s.field3c24,index=word((s.field3c9c&65535)+(s.field3ca0&65535));
  if(world.drawNativeMusicBoxFilm===undefined)createNativeTextureDrawing(world).draw(film instanceof Uint8Array?createNativeTextureBitmapStorage(film):film,index,destination,rect,rect,253);else call('drawNativeMusicBoxFilm',film,index,destination,rect,rect,253);
  s.flag3c98=0;const next=(s.field3ca0+1)|0,divisor=s.field3ca4|0;
  if(divisor===0||(next===-2147483648&&divisor===-1))throw Object.assign(Error('Native Music Box signed division fault.'),{nativeCode:0xc0000094});
  s.field3ca0=next%divisor;
 }
 // +1fc (23b0): ToySprite::AddInHostExtraCode, then inside a sprite host the box shuts.
 function added(actor,host){
  jukeboxes.get(actor)?.dispose();jukeboxes.delete(actor);
  if(trackMenus.get(world)?.actor===actor)trackMenus.delete(world);
  const s=actor.execution;createNativeToySceneMembership(world).added(actor,host);
  if(nil(call('castNativeHost',actor,host,'AlpoSprite')))return;
  if(s.flag3c74!==0)stopMine(actor);
  if(host.field10c===3){films().reset(s.field3c24,1);films().selectNamed(s.field3c24,'ShutA');}
  s.flag3c70=0;s.flag3c71=0;s.flag3c72=0;s.flag3c74=0;
 }
 // +274 (2300): a pet's use toggles the lid and picks a random song.
 function setUsed(actor){jukeboxes.get(actor)?.invalidate();const s=actor.execution;s.flag3c70=1;if(s.field3cb0!==0)s.field3ca8=draw()%s.field3cb0;}
 // +2f0 (2330): a song file name starting with "love" (any case) marks a love song.
 function setLove(actor,path){const name=text(path),start=name.lastIndexOf('\\')+1;actor.execution.flag3c73=/^love/i.test(name.slice(start))?1:0;}
 // Selection reuses the original button's playback, countdown, Foley and events.
 function selectTrack(actor,index=null){
  jukeboxes.get(actor)?.invalidate();
  const t=actor.execution;
  if(world.global66a098.fieldc!==actor)createNativeReferenceLink(world).assign(world.global66a098,actor);
  t.flag3c72=t.field3cb0!==0?1:0;t.flag3c74=t.field3cb0!==0&&shell().flag3ec!==0?1:0;t.flag3c98=1;t.field3ca0=0;
  stopMine(actor);
  if(index!==null){t.field3ca8=index;setLove(actor,nativeRuntimeMemoryFor(actor).bytes(t.field3cb4,index<<8,256));}
  if(t.flag3c72!==0&&t.flag3c74!==0){if(index===null)t.field3ca8=((t.field3ca8+1)|0)%t.field3cb0;playSong(actor);}
  t.field3cac=draw()%225+675;
  playIndex(actor,draw()%2);
  shell().field514=10;notify(0xd,actor);
 }
 function jukebox(actor){
  let existing=jukeboxes.get(actor);if(existing?.snapshot().available)return existing;
  const h=nativeRuntimeMemoryFor(actor),allocation=h.owner(actor),t=actor.execution,host=t.field3b64,vector=t.field3cb4,count=t.field3cb0;
  let invalid=false;
  function live(){
   if(invalid)return false;
   try{if(h.owner(actor)!==allocation)return false;h.bytes(actor);}catch{return false;}
   return t.field3b64===host&&t.field3cb4===vector&&t.field3cb0===count&&t.flag1c8===0&&t.flag3c71!==0&&nil(v(actor,0x21c))&&!nil(call('castNativeHost',actor,host,'Area'));
  }
  const canPlay=()=>t.flag18!==0&&shell().flag3ec!==0&&(shell().flag3ee===0||(shell().flag28!==0&&shell().field274!==5))&&(!world.canResumeNativeJukebox||world.canResumeNativeJukebox());
  const transport=createMusicBoxSongTransport({live,cache:()=>nativeSoundCacheStorage(call('getNativeSoundMixerGlobals')),invoke:(buffer,slot,...args)=>call('invokeNativeSoundBuffer',buffer,buffer.field0,slot,...args),canPlay});
  // driven: the panel plays this box as a playlist (Play, Previous, Next or a track pick); pause, stop,
  // the end of the list and the lid's toggle (invalidate) end it. A driven track plays once and is
  // followed by the next; Repeat one loops it; a song not driven keeps the original loop and play time.
  let paused=false,quiet=0,driven=false;const repeat=()=>repeats.get(world)??'all',once=()=>driven&&repeat()!=='one';let seen=repeat(); // seen: the Repeat mode this box's song was last set up for
  const resetFilm=()=>{films().reset(t.field3c24,1);films().selectNamed(t.field3c24,'RestingB');};
  function snapshot(){if(!live())return{available:false};const tracks=[];for(let i=0;i<count;i++){const path=text(h.bytes(vector,i<<8,256));const file=path.slice(path.lastIndexOf('\\')+1);tracks.push(world.nativeModTrackLabels?.get(file.toLowerCase())??file.replace(/\.wav$/i,''));}return{available:true,tracks,index:t.field3ca8,state:paused?'paused':t.flag3c72?'playing':'stopped',audible:t.flag3c74!==0,repeat:repeat(),driven};}
  function stop(){transport.stop();paused=false;driven=false;t.flag3c72=0;t.flag3c74=0;stopMine(actor);resetFilm();}
  // A track change while a song plays and the lid is open (a pick, Previous, Next or the list moving
  // on): stop this box's sounds, choose the track and its love classification, play it. selectTrack's
  // other steps belong to a button press and are left out: the active-toy link and field514, the
  // button animation, a new play time (and its RNG draw), the Foley sound (and its draw) and event 13.
  // The film keeps spinning. Event 17 ("a song starts"; a pet handling it reads the box's +268, a love
  // song playing, and nothing else reads that): told true, the player started this song (a pick,
  // Previous, Next), as the original's press tells the pets; told null, the list moved on by itself,
  // and the pets are told only when the love class changed (a love song begins, or the love songs
  // end), so a playlist does not send them an event per track; told false, Repeat one starts the same
  // track again.
  function change(index,told=true){paused=false;quiet=0;driven=true;transport.invalidate();stopMine(actor);const was=t.flag3c73;t.field3ca8=index;setLove(actor,h.bytes(vector,index<<8,256));t.flag3c72=1;t.flag3c74=shell().flag3ec!==0?1:0;if(t.flag3c74)playSong(actor,told??t.flag3c73!==was);}
  // From stopped or paused, a start is the original button press (selectTrack).
  function begin(index){if(t.flag3c72&&!paused){change(index);return;}selectTrack(actor,index);driven=true;seen=repeat();transport.setLoop(!once());}
  // Each update while driven: the play time never runs out (600 more updates keep the one-per-60
  // event 13), and a track seen ended on two updates while it may sound is followed by the next, or
  // by the end of the list with Repeat off. Repeat is one setting for every box, so a mode this box
  // has not applied yet (chosen in the panel of another box) is applied to its playing song here; and
  // a track that had already ended when Repeat one arrived, which no loop flag can revive, starts again.
  function update(){
   if(!driven||paused||!t.flag3c72||!live()){quiet=0;return;}
   if(t.field3cac<=60)t.field3cac+=600;
   if(seen!==repeat()){seen=repeat();transport.setLoop(!once());}
   if(!t.flag3c74||!canPlay()||transport.playing()!==false){quiet=0;return;}
   if(++quiet<2)return;quiet=0;if(!once()){change(t.field3ca8,false);return;}
   const next=t.field3ca8+1;if(next>=count&&repeat()==='off')stop();else change(next%count,null);
  }
  function command(action,index){
   if(!live())return{available:false};
   if(action==='pause'){if(t.flag3c72){if(t.flag3c74&&!transport.pause())return{available:false};paused=true;driven=false;t.flag3c72=0;t.flag3c74=0;resetFilm();}}
   else if(action==='stop')stop();
   else if(action==='repeat'){const mode=REPEAT[index];if(!Number.isInteger(index)||!mode)throw RangeError('Invalid Music Box repeat.');repeats.set(world,mode);seen=mode;if(driven&&!paused)transport.setLoop(!once());}
   else if(action==='play'&&paused){
    if(world.canResumeNativeJukebox&&!world.canResumeNativeJukebox())return snapshot();
    driven=true;
    if(shell().flag3ec===0){paused=false;transport.invalidate();t.flag3c72=1;t.flag3c74=0;}
    else if(transport.snapshot().valid){seen=repeat();if(transport.resume(!once())){paused=false;t.flag3c72=1;t.flag3c74=1;}}
    else{paused=false;t.flag3c72=1;t.flag3c74=1;playSong(actor);}
   }
   else if(['play','select','previous','next'].includes(action)){
    // Repeat off: Next on the last track ends the list; Previous on the first restarts it. Otherwise both wrap.
    const at=t.field3ca8,off=repeat()==='off';
    if(action==='next'&&off&&at+1>=count){if(t.flag3c72||paused)stop();return snapshot();}
    const selected=action==='select'?index:action==='previous'?(off&&at===0?0:(at+count-1)%count):action==='next'?(at+1)%count:at;
    if(!Number.isInteger(selected)||selected<0||selected>=count)throw RangeError('Invalid Music Box track.');
    begin(selected);
   }else throw TypeError('Unknown Music Box control.');
   return snapshot();
  }
  const api={snapshot,command,update,capture:handle=>{const captured=transport.capture(handle);seen=repeat();if(captured&&once())transport.setLoop(false);return captured;},invalidate:()=>{paused=false;driven=false;quiet=0;transport.invalidate();},dispose:()=>{invalid=true;transport.invalidate();}};
  jukeboxes.set(actor,api);return api;
 }
 function requestTracks(actor){
  if(typeof world.openNativeMusicBoxJukebox==='function'){
   const api=jukebox(actor);if(!api.snapshot().tracks?.length)return;
   world.openNativeMusicBoxJukebox(api);
   if(world.global66a098.fieldc!==actor)createNativeReferenceLink(world).assign(world.global66a098,actor);
   shell().field514=10;return;
  }

  const t=actor.execution,count=t.field3cb0|0;if(count<1)return;
  // Larger user-added catalogs keep the original cycle behavior instead of losing rows.
  if(count>256)return selectTrack(actor);
  const host=t.field3b64,vector=t.field3cb4;
  frame(actor,580,(h,raw)=>{
   const old=shell().field75c;if(!nil(old))call('destroyMenu',old);
   const menu=call('createPopupMenu');shell().field75c=menu;
   const info=h.bytes(raw,0,44),d=new DataView(info.buffer,info.byteOffset,44),label=h.bytes(raw,44,512);
   for(let i=0;i<count;i++){
    const path=text(h.bytes(vector,i<<8,256)),file=path.slice(path.lastIndexOf('\\')+1),name=(world.nativeModTrackLabels?.get(file.toLowerCase())??file.replace(/\.wav$/i,'')).replaceAll('&','&&');
    if(name.length>=label.length)fail('bounded track label');label.fill(0);label.set(Uint8Array.from(name,c=>c.charCodeAt(0)));
    info.fill(0);for(const offset of[24,28,36])h.writePointer(info,offset,null);
    d.setUint32(0,44,true);d.setUint32(4,0x1b,true);d.setUint32(12,i===t.field3ca8?8:0,true);d.setUint32(16,NATIVE_MUSIC_BOX_TRACK_COMMAND+i,true);h.writePointer(info,36,label);d.setUint32(40,name.length,true);
    call('insertMenuItemA',menu,i,1,info);
   }
   const point=h.bytes(raw,556,8),pd=new DataView(point.buffer,point.byteOffset,8);pd.setInt32(0,t.field3c90,true);pd.setInt32(4,t.field3c8c,true);call('clientToScreen',shell().field540,point);
   shell().field504=pd.getInt32(0,true);shell().field508=pd.getInt32(4,true);shell().flag50c=1;
   const notice=h.bytes(raw,560,20);notice.fill(0);new DataView(notice.buffer,notice.byteOffset,20).setInt32(0,9,true);h.writePointer(notice,4,menu);
   trackMenus.set(world,{actor,select:index=>{
    if(shell().field75c!==menu||t.field3b64!==host||t.field3cb4!==vector||t.field3cb0!==count||index<0||index>=count||!t.flag3c71||!nil(v(actor,0x21c))||!nil(world.global66a088.fieldc)||(!nil(world.global66a098.fieldc)&&world.global66a098.fieldc!==actor)||t.flag1c8!==0||nil(call('castNativeHost',actor,host,'Area')))return;
    selectTrack(actor,index);
   }});
   if(world.queueNativeAreaNotice===undefined)createNativeApplicationNotice(world).queue(world.global6587e0,notice);else call('queueNativeAreaNotice',world.global6587e0,notice);
  });
  if(world.global66a098.fieldc!==actor)createNativeReferenceLink(world).assign(world.global66a098,actor);
  shell().field514=10;
 }
 // Host +0 RunClicks (1a10): a click on the lid asks to toggle it; a click on the button of
 // an open box originally starts the next song. The port opens the native track
 // menu instead, retaining the user stop so the same press cannot pick it up.
 // Also accept the second press reported as a double-click; the original ignores it.
 function runClicks(actor,baseInput){
  refreshSongs(actor);
  const t=actor.execution;
  if(nil(v(actor,0x21c))&&nil(world.global66a088.fieldc)&&nil(world.global66a098.fieldc)&&!nil(t.field3b64)&&!nil(call('castNativeHost',actor,t.field3b64,'Area'))&&((shell().flag2da!==0&&shell().flag2db===0)||(shell().flag2ee!==0&&shell().flag2ef===0))){
   const inside=(l,tp,r,b)=>{const x=shell().field2f8,y=shell().field2fc;return x>=l&&x<r&&y>=tp&&y<b;};
   if(inside(t.field3c78,t.field3c7c,t.field3c80,t.field3c84)){t.flag3c70=1;shell().field514=10;}
   if(inside(t.field3c88,t.field3c8c,t.field3c90,t.field3c94)&&t.flag3c71!==0){
    requestTracks(actor);
   }
  }
  return baseInput(actor);
 }
 // Host +8 RunUpdate (1cf0): AlpoSprite::RunUpdate; the song follows the sound setting;
 // a lid toggle waits for the current animation (or SpinA), opens with a song for
 // r%225+675 updates or shuts; while playing, event 13 every 60 updates and SpinA.
 function runUpdate(actor,baseUpdate){
  refreshSongs(actor);
  const t=actor.execution;baseUpdate(actor);
  if(t.flag3c74!==0){if(shell().flag3ec===0){t.flag3c74=0;stopMine(actor);}}
  else if(t.flag3c72!==0&&shell().flag3ec!==0){t.flag3c74=1;playSong(actor);}
  jukeboxes.get(actor)?.update();
  if(t.flag3c70!==0){
   const film=t.field3c24,spinning=text(film.field10)==='SpinA';
   if(ended(film)||spinning){
    jukeboxes.get(actor)?.invalidate();
    t.flag3c70=0;
    if(t.flag3c71!==0){t.flag3c71=0;t.flag3c72=0;t.flag3c74=0;stopMine(actor);}
    else{
     t.flag3c71=1;t.flag3c72=t.field3cb0!==0?1:0;t.flag3c74=t.field3cb0!==0&&shell().flag3ec!==0?1:0;
     if(t.flag3c72!==0&&t.flag3c74!==0)playSong(actor);
     t.field3cac=draw()%225+675;
    }
    if(spinning)films().reset(t.field3c24,1);
    films().selectNamed(t.field3c24,t.flag3c71!==0?'OpenA':'ShutA');
    playIndex(actor,draw()%2);
   }
  }
  if(t.flag3c72!==0){
   if(t.field3cac!==0){const left=(t.field3cac-1)|0;t.field3cac=left;if(left%60===0)notify(0xd,actor);if(ended(t.field3c24))films().selectNamed(t.field3c24,'SpinA');}
   else{films().reset(t.field3c24,1);t.flag3c72=0;t.flag3c74=0;stopMine(actor);}
  }
  v(actor,0x1f8);
  if(t.flag3c98!==0||t.field3ca0!==0)v(actor,0x48,embedded(actor,0x3c88,16),1);
 }
 function invoke(actor,table,slot,...args){
  const t=actor.execution;
  if(slot===0x74)return drawBox(actor,...args);
  if(slot===0x198)return createNativeToyPickup(world,invokeVirtual).pickup(actor,t.flag3c71!==0?'GrabbedB':'GrabbedA'); //20b0
  if(slot===0x19c){ //20d0: ToySprite release with the open or shut groups, then the hold point 5 lower
   createNativeToyPickup(world,invokeVirtual).release(actor,t.flag3c71!==0?'DroppedB':'DroppedA',t.flag3c71!==0?'RestingB':'RestingA');
   return frame(actor,16,(h,raw,views)=>{const point=v(actor,0x34,views.record(8,8));const y=(point.field4+5)|0;point.field4=y;v(actor,0x38,views.record(0,8),point.field0,y);});
  }
  if(slot===0x1ac)return geometry(actor,...args);
  if(slot===0x1b0){if(t.flag3c74!==0){t.flag3c74=0;stopMine(actor);}return;} //1290
  if(slot===0x1ec)return createNativeToyPlush(world,invokeVirtual).patch(actor,args[0],args[1],args[2],{stamps:0x3cc0,pet:0x3ce0,slot:0x3ce4}); //24c0
  if(slot===0x1fc)return added(actor,...args);
  if(slot===0x268)return t.flag3c72!==0&&t.flag3c73!==0?1:0; //12c0
  if(slot===0x274)return setUsed(actor);
  if(slot===0x2e4)return properties(actor,...args);
  if(slot===0x2ec)return t.flag3c72; //12b0
  if(slot===0x2f0)return setLove(actor,...args);
  fail(`recovered slot 0x${slot.toString(16)}`);
 }
 return{invoke,constructTail,destroyPrefix,properties,geometry,runClicks,runUpdate,setUsed,setLove};
}
