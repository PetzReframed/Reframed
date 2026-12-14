import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeApplicationCaseMessages} from '../../web/petz/native-application-case-messages.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeMusicBox,NATIVE_MUSIC_BOX_SLOTS,NATIVE_MUSIC_BOX_TRACK_COMMAND,dispatchNativeMusicBoxTrackMessage} from '../../web/petz/native-music-box.js';
import {createNativeMusicBoxBehavior,nativeMusicBoxBehaviorTables,isNativeMusicBoxBehaviorTable} from '../../web/petz/native-music-box-behavior.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';

const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Music Box.toy');
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
// rand values whose (r>>2)%100 is each given percentage.
const draws=list=>{const queue=list.map(p=>p*4);return()=>{if(!queue.length)throw Error('unexpected rand');return queue.shift();};};
test('a Music Box in the room follows the current song by path across live Songz edits',()=>{
 const {world,api,box,s}=fixture();
 let names=['Rock.wav'],scans=0;
 Object.assign(world,{
  getNativePetSaveStackBytes:n=>new Uint8Array(n),getCurrentDirectoryA:()=>0,setCurrentDirectoryA:()=>1,
  findFirstFileA(_pattern,out){scans++;if(!names.length)return -1;out.set(ansi(names[0]),44);return 1;},
  findNextFileA:()=>0,findClose(){}
 });
 s.field3ca8=2;world.localSongRevision=1;
 api.runClicks(box,()=>{});
 assert.equal(s.field3cb0,1);assert.equal(s.field3ca8,0);
 api.runClicks(box,()=>{});assert.equal(scans,1);
 names=[];world.localSongRevision++;
 api.runClicks(box,()=>{});
 assert.equal(s.field3cb0,0);assert.equal(s.flag3c74,0);
 names=['Blinky.wav'];world.localSongRevision++;
 api.runClicks(box,()=>{});assert.equal(s.field3cb0,1);
});
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),events=[],songs=[],sounds=[],groups=[];
 const world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null,global66acf8:null};
 const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));info.field308=0;info.field0=123;
 const box=createNativeFamilyRoomToyFactory(world,heap).getSprite(module,info,null),s=box.execution;
 const reference=()=>constructNativeSpriteReference(createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(16))).record(0,16));
 const menus=[],notices=[];Object.assign(world,{createPopupMenu:()=>{const m=[];menus.push(m);return m;},destroyMenu(){},clientToScreen(){},insertMenuItemA:(m,i,_by,raw)=>{const d=new DataView(raw.buffer,raw.byteOffset,44),label=heap.readPointer(raw,36);m.splice(i,0,{id:d.getUint32(16,true),state:d.getUint32(12,true),text:String.fromCharCode(...label.subarray(0,label.indexOf(0)))});},queueNativeAreaNotice:(_app,r)=>notices.push(heap.readPointer(r,4))});
 const shell={flag2da:0,flag2db:0,field2f8:0,field2fc:0,field514:0,flag3ec:1,field38:ansi('C:\\Petz')};
 Object.assign(world,{global66a088:reference(),global66a098:reference(),getShlGlobals:()=>shell,resolveReferenceLinkHead:(actor,offset)=>(actor.execution??actor)[`field${offset.toString(16)}`],castNativeHost:(_a,host,type)=>host,
  notifyNativeToyEvent4cefd0:(event,first)=>events.push([event,first]),playNativeMusicBoxSong:(_a,_out,path,fx)=>songs.push([String.fromCharCode(...path.subarray(0,path.indexOf(0))),fx.flagc]),
  playNativeMusicBoxSound48c040:(_a,id,fx)=>sounds.push([id,fx.flagc]),selectNativeToyFilmstrip4351a0:(_f,name)=>groups.push(name),resetNativeToyFilmstrip435b00:(_f,v)=>groups.push('reset'+v)});
 // Three 256-byte song paths, as +2e4 builds them from FindFiles.
 const names=['C:\\Petz\\Resource\\Songz\\Blinky.wav','C:\\Petz\\Resource\\Songz\\LovePiano.wav','C:\\Petz\\Resource\\Songz\\Rock.wav'];
 const songsRaw=world.allocateNativePetConstruction(names.length<<8);heap.bytes(songsRaw).fill(0);names.forEach((n,i)=>heap.bytes(songsRaw,i<<8,256).set(ansi(n)));
 world.freeNativePetConstruction(s.field3cb4);s.field3cb4=songsRaw;s.field3cb8=3;s.field3cbc=3;s.field3cb0=3;
 s.field3c24={field10:ansi('RestA'),field114:{field90:0,field98:0}};s.field3b64={};
 const virtual=createNativeToyUpdateVirtuals(world),calls=[];
 const v=(actor,table,slot,...args)=>{calls.push(slot);if(slot===0x1f8||slot===0x48)return;return virtual(actor,table,slot,...args);};
 return{heap,world,box,s,shell,events,songs,sounds,groups,calls,menus,notices,api:createNativeMusicBox(world,v)};
}

test('the Music Box is a Family Room ToySprite with its own tables, tail and slots',()=>{
 const {box,s,heap}=fixture();
 assert.equal(nativeFamilyRoomToyKind(s.field0),'musicbox');assert.equal(s.field0.rva,0x6598);assert.equal(s.field3430.field0.rva,0x6564);
 assert.equal(heap.bytes(box).length,0x3cf4);assert.equal(s.field366c,5);
 for(const flag of ['flag365c','flag365d','flag365e','flag3660','flag366a'])assert.equal(s[flag],1);
 assert.deepEqual([...NATIVE_MUSIC_BOX_SLOTS],[0x74,0x198,0x19c,0x1ac,0x1b0,0x1ec,0x1fc,0x268,0x274,0x2e4,0x2ec,0x2f0]);
});

test('a song whose file name starts with love makes +268 true only while playing',()=>{
 const {box,s,heap,api}=fixture();
 for(const [index,love] of [[0,0],[1,1],[2,0]]){api.invoke(box,s.field0,0x2f0,heap.bytes(s.field3cb4,index<<8,256));assert.equal(s.flag3c73,love);}
 api.setLove(box,'LOVEsong.wav');assert.equal(s.flag3c73,1);
 s.flag3c72=0;assert.equal(api.invoke(box,s.field0,0x268),0);s.flag3c72=1;assert.equal(api.invoke(box,s.field0,0x268),1);assert.equal(api.invoke(box,s.field0,0x2ec),1);
});

test('a pet use (+274) asks for the lid and picks a random song',()=>{
 const {box,s,world,api}=fixture();world.nextRandom=draws([2]);s.field3ca8=0;
 api.invoke(box,s.field0,0x274,{});assert.equal(s.flag3c70,1);assert.equal(s.field3ca8,2);
});

test('RunUpdate opens the lid with a looping song, counts down with event 13 every 60 updates and shuts',()=>{
 const f=fixture(),{box,s,world,api}=f;let base=0;
 s.flag3c70=1;s.flag3c71=0;s.field3ca8=0;world.nextRandom=draws([50,1]);
 api.runUpdate(box,()=>base++);
 assert.equal(base,1);assert.deepEqual([s.flag3c70,s.flag3c71,s.flag3c72,s.flag3c74],[0,1,1,1]);
 assert.deepEqual(f.songs,[['C:\\Petz\\Resource\\Songz\\Blinky.wav',1]]);assert.deepEqual(f.events.map(e=>e[0]),[0x11]);
 assert.equal(s.field3cac,50%225+675-1,'the same update already counts the song down once');assert.deepEqual(f.groups,['OpenA','SpinA'],'the stub film never starts OpenA, so the playing branch queues SpinA too');assert.deepEqual(f.sounds,[[1,0]]);
 assert.equal(s.flag3c73,0,'+2f0 checked the song name');
 // Playing: event 13 when the countdown reaches a multiple of 60, SpinA when the animation ends.
 s.field3cac=61;f.groups.length=0;f.events.length=0;api.runUpdate(box,()=>{});assert.equal(s.field3cac,60);assert.deepEqual(f.events.map(e=>e[0]),[0xd]);assert.deepEqual(f.groups,['SpinA']);
 s.field3c24.field114={field90:5,field98:0};f.groups.length=0;api.runUpdate(box,()=>{});assert.deepEqual(f.groups,[],'the open animation is still running');
 // The countdown runs out: the song stops and the box keeps its lid open.
 s.field3cac=0;f.groups.length=0;api.runUpdate(box,()=>{});assert.deepEqual([s.flag3c72,s.flag3c74,s.flag3c71],[0,0,1]);assert.deepEqual(f.groups,['reset1']);
 // Sound off in the options stops the song; turned back on, the same song resumes.
 s.flag3c72=1;s.flag3c74=1;s.field3cac=100;f.shell.flag3ec=0;api.runUpdate(box,()=>{});assert.equal(s.flag3c74,0);
 f.shell.flag3ec=1;f.songs.length=0;api.runUpdate(box,()=>{});assert.equal(s.flag3c74,1);assert.equal(f.songs.length,1);
 // A toggle while open (or spinning) shuts the lid without a countdown.
 s.flag3c70=1;s.field3c24={field10:ansi('SpinA'),field114:{field90:9,field98:0}};f.groups.length=0;world.nextRandom=draws([0]);s.field3cac=5;
 api.runUpdate(box,()=>{});assert.deepEqual([s.flag3c71,s.flag3c72,s.flag3c74],[0,0,0]);assert.deepEqual(f.groups,['reset1','ShutA']);
});

test('RunClicks: the lid rectangle asks for a toggle; the button opens a track menu and selection plays through the native path',()=>{
 const f=fixture(),{box,s,world,api,shell,heap}=f;let input=0;
 Object.assign(s,{field3c78:10,field3c7c:10,field3c80:50,field3c84:40,field3c88:20,field3c8c:50,field3c90:40,field3c94:70});
 shell.flag2da=1;shell.flag2db=0;shell.field2f8=15;shell.field2fc=20;
 api.runClicks(box,()=>input++);assert.equal(s.flag3c70,1);assert.equal(shell.field514,10);assert.equal(input,1);assert.deepEqual(f.events,[]);
 s.flag3c70=0;shell.field514=0;shell.field2f8=30;shell.field2fc=60;s.flag3c71=0;api.runClicks(box,()=>input++);assert.deepEqual(f.events,[],'a shut box ignores its button');
 s.flag3c71=1;s.field3ca8=2;world.nextRandom=draws([10,0]);api.runClicks(box,()=>input++);
 assert.equal(s.field3ca8,2);assert.deepEqual(f.songs,[]);assert.deepEqual(f.menus[0].map(r=>[r.text,r.state]),[['Blinky',0],['LovePiano',0],['Rock',8]]);assert.equal(f.notices[0],f.menus[0]);
 world.getNativeApplicationCaseMessageStackBytes=()=>new Uint8Array(48);const output=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(4))).record(0,4);
 assert.equal(createNativeApplicationCaseMessages(world).dispatch({},null,273,NATIVE_MUSIC_BOX_TRACK_COMMAND,0,output),1);
 assert.equal(s.field3ca8,0);assert.deepEqual(f.songs,[['C:\\Petz\\Resource\\Songz\\Blinky.wav',1]]);assert.equal(s.flag3c98,1);assert.equal(s.field3ca0,0);
 assert.equal(s.field3cac,10+675);assert.deepEqual(f.sounds,[[0,0]]);assert.deepEqual(f.events.map(e=>e[0]),[0x11,0xd]);assert.equal(world.global66a098.fieldc,box);
 // A held box, or another sprite held or stopped by the user, takes no clicks.
 f.events.length=0;api.runClicks(box,()=>input++);assert.deepEqual(f.events,[],'the user-stop reference is now taken');assert.equal(input,4);
});

test('an open Music Box accepts a fresh double-click button edge but rejects held or unrelated edges',()=>{
 for(const [label,edge,open,accepted]of[
  ['fresh left double',{flag2ee:1,flag2ef:0},1,true],
  ['held double history',{flag2ee:1,flag2ef:1},1,false],
  ['closed box',{flag2ee:1,flag2ef:0},0,false],
  ['right double only',{flag2e4:1,flag2e5:0},1,false],
 ]){
  const f=fixture(),{box,s,shell,world,api}=f;let base=0;
  Object.assign(shell,{flag2da:0,flag2db:0,flag2ee:0,flag2ef:0,flag2e4:0,flag2e5:0,field2f8:30,field2fc:60},edge);
  Object.assign(s,{field3c78:10,field3c7c:10,field3c80:50,field3c84:40,field3c88:20,field3c8c:50,field3c90:40,field3c94:70,flag3c71:open,field3ca8:2});
  let randomCalls=0;world.nextRandom=()=>{randomCalls++;return 0;};api.runClicks(box,()=>base++);
  assert.equal(f.menus.length,accepted?1:0,label);assert.equal(randomCalls,0,label);assert.deepEqual(f.songs,[],label);if(accepted)dispatchNativeMusicBoxTrackMessage(world,273,NATIVE_MUSIC_BOX_TRACK_COMMAND);
  assert.equal(base,1,label);assert.equal(f.songs.length,accepted?1:0,label);assert.equal(s.field3ca8,accepted?0:2,label);
  assert.deepEqual(f.events.map(e=>e[0]),accepted?[0x11,0xd]:[],label);assert.equal(randomCalls,accepted?2:0,label);
  assert.equal(world.global66a098.fieldc,accepted?box:null,label);assert.equal(s.flag3c70,0,label);
 }
});

test('the button animation draws PushA frames over the box and wraps at the frame count',()=>{
 const f=fixture(),{box,s,world,api}=f,drawn=[];
 world.drawNativeMusicBoxAlpo=()=>drawn.push('alpo');world.drawNativeMusicBoxFilm=(_film,index)=>drawn.push(index);
 s.field3c9c=40;s.field3ca4=3;s.flag3c98=0;s.field3ca0=0;api.invoke(box,s.field0,0x74,{},{},{},0);assert.deepEqual(drawn,['alpo']);
 s.flag3c98=1;for(let i=0;i<4;i++)api.invoke(box,s.field0,0x74,{},{},{},0);assert.deepEqual(drawn,['alpo','alpo',40,'alpo',41,'alpo',42,'alpo']);assert.equal(s.field3ca0,0);assert.equal(s.flag3c98,0);
 s.flag3c98=1;s.field3ca4=0;assert.throws(()=>api.invoke(box,s.field0,0x74,{},{},{},0),e=>e.nativeCode===0xc0000094);
});

test('MusicBox_plan phase 12 picks the downloaded action from biorhythm, traits and emotions',()=>{
 const {world,box}=fixture(),tables=nativeMusicBoxBehaviorTables({container:'Toyz/Music Box.toy'});
 assert.ok(isNativeMusicBoxBehaviorTable(tables.plan));
 const descriptor={field0:tables.plan},second={};
 for(const [values,dice,expected,biorhythm] of [
  [{dog:0,trait2:60,energy:50,trait0:50},[10,50,10],[0x8c0,100006],[]],
  [{dog:0,trait2:60,energy:20,trait0:50},[95],[0x8c0,100012],[]],
  [{dog:1,trait2:40,energy:70,trait0:50},[50,50],[0x8c4,100011],[]],
  [{dog:1,trait2:40,energy:96,trait0:50},[10,99,1],[0x8c4,100009],[[0,0x59]]],
  [{dog:0,trait2:40,energy:40,trait0:10},[10,10],[0x8c0,100012],[[0,0x1d]]]]){
  const pushed=[],states=[],set=[];world.nextRandom=draws(dice);
  const pet={execution:{field0:{address:0x5b7e28},field4b10:{fieldc:box},field4b20:{fieldc:second},field3d50:{}}};
  world.invokeNativeMusicBoxPlanVirtual=(_p,_t,slot,...args)=>{
   if(slot===0x414)return values[`trait${args[1]}`];if(slot===0x72c)return values.energy;if(slot===0x2e8)return 0;if(slot===0x18c)return values.dog;
   if(slot===0x730){set.push([args[1],args[2]]);return;}if(slot===0x8c0||slot===0x8c4){pushed.push(slot,args[0]);return;}if(slot===0x84)return;throw Error('slot '+slot.toString(16));};
  world.enterNativeMusicBoxPetState=(_p,id)=>states.push(id);
  const plan={field34:1,field38:12,field4:9,field14:box,field24:second};
  createNativeMusicBoxBehavior(world).executePlan(descriptor,pet,plan);
  assert.deepEqual(pushed,expected,JSON.stringify(values));assert.deepEqual(states,[box.execution.field3c6c]);assert.deepEqual(set,biorhythm);assert.equal(plan.field50,expected[1]);
 }
});

test('MusicBox_plan phase 13 ends with the song and returns to the box when the pet is off screen',()=>{
 const {world,box,heap}=fixture(),shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764))),tables=nativeMusicBoxBehaviorTables({container:'Toyz/Music Box.toy'}),descriptor={field0:tables.plan};world.getShlGlobals=()=>shell;
 const manager=[],pet={execution:{field0:{address:0x5b7e28},field3d50:{}}},rect={field0:100,field4:100,field8:200,fieldc:200};
 world.invokeNativeMusicBoxPlanVirtual=(_p,_t,slot,...args)=>{if(slot===0x28)return rect;if(slot===0x84)return manager.push(['reset',...args]);throw Error('slot '+slot.toString(16));};
 world.invokeNativeMusicBoxPlanManagerVirtual=(_m,_t,slot,...args)=>manager.push([slot,args[1]]);
 box.execution.field3acc=17;Object.assign(shell.field2ac,{left:0,top:0,right:640,bottom:480});
 const plan=()=>({field34:2,field38:13,field4:9,field14:box,field24:null});
 box.execution.flag3c72=1;createNativeMusicBoxBehavior(world).executePlan(descriptor,pet,plan());assert.deepEqual(manager,[],'playing and on screen: stay');
 rect.field0=620;rect.field8=720;const p=plan();createNativeMusicBoxBehavior(world).executePlan(descriptor,pet,p);assert.deepEqual(manager,[[0x68,8]]);assert.equal(p.flag6c,1);
 manager.length=0;box.execution.flag3c72=0;createNativeMusicBoxBehavior(world).executePlan(descriptor,pet,plan());assert.deepEqual(manager,[['reset',0,5],[0x68,16]]);
});

test('the Enchanted Box registers byte-identical MusicBox_behavior copies that run the same bodies',async()=>{
 const {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY}=await import('../../web/petz/native-enchanted-box-resource-inventory.js');
 const {nativeEnchantedBoxBehaviorTables}=await import('../../web/petz/native-enchanted-box-behavior-registration.js');
 const copies=nativeEnchantedBoxBehaviorTables(NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY[0]);
 for(const kind of ['goal','plan','state'])assert.ok(isNativeMusicBoxBehaviorTable(copies[kind]),kind);
 assert.equal(isNativeMusicBoxBehaviorTable({module:NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY[0],rva:0x68dc}),false,'only the canonical table objects');
 const {world,box}=fixture(),second={},pushed=[];world.nextRandom=draws([95]);
 const pet={execution:{field0:{address:0x5b7e28},field4b10:{fieldc:box},field4b20:{fieldc:second},field3d50:{}}};
 world.invokeNativeMusicBoxPlanVirtual=(_p,_t,slot,...args)=>{if(slot===0x414)return 60;if(slot===0x72c)return 20;if(slot===0x18c)return 0;if(slot===0x8c0)return pushed.push(args[0]);if(slot===0x84)return;throw Error('slot '+slot.toString(16));};
 world.enterNativeMusicBoxPetState=()=>{};
 createNativeMusicBoxBehavior(world).executePlan({field0:copies.plan},pet,{field34:1,field38:12,field4:9,field14:box,field24:second});
 assert.deepEqual(pushed,[100012]);
});

function openTracks(f){Object.assign(f.s,{field3c78:0,field3c7c:0,field3c80:0,field3c84:0,field3c88:20,field3c8c:50,field3c90:40,field3c94:70,flag3c71:1});Object.assign(f.shell,{flag2da:1,field2f8:30,field2fc:60});f.api.runClicks(f.box,()=>{});}
test('track cancellation and stale commands leave playback, choice and RNG unchanged',()=>{for(const cancel of [f=>dispatchNativeMusicBoxTrackMessage(f.world,0x861,0x84a50000),f=>dispatchNativeMusicBoxTrackMessage(f.world,273,123),f=>{f.s.field3b64={};},f=>{f.s.flag3c71=0;},f=>{f.shell.field75c=[];}]){const f=fixture();f.world.nextRandom=()=>{throw Error('unexpected selection RNG');};f.s.field3ca8=2;openTracks(f);cancel(f);dispatchNativeMusicBoxTrackMessage(f.world,273,NATIVE_MUSIC_BOX_TRACK_COMMAND+1);assert.equal(f.s.field3ca8,2);assert.deepEqual(f.songs,[]);assert.deepEqual(f.events,[]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});}});
test('muted explicit love track updates classification and resumes that same native song',()=>{const f=fixture();f.shell.flag3ec=0;f.world.nextRandom=()=>0;openTracks(f);dispatchNativeMusicBoxTrackMessage(f.world,273,NATIVE_MUSIC_BOX_TRACK_COMMAND+1);assert.equal(f.s.field3ca8,1);assert.equal(f.s.flag3c73,1);assert.equal(f.s.flag3c72,1);assert.equal(f.s.flag3c74,0);assert.deepEqual(f.songs,[]);f.shell.flag3ec=1;f.api.runUpdate(f.box,()=>{});assert.deepEqual(f.songs,[['C:\\Petz\\Resource\\Songz\\LovePiano.wav',1]]);});
test('empty track vector does not queue a popup or consume random numbers',()=>{const f=fixture();f.s.field3cb0=0;f.world.nextRandom=()=>{throw Error('unexpected RNG');};openTracks(f);assert.equal(f.menus.length,0);assert.deepEqual(f.songs,[]);});

test('selecting the current track restarts it and duplicate command cannot replay it',()=>{const f=fixture();f.world.nextRandom=()=>0;f.s.field3ca8=1;openTracks(f);dispatchNativeMusicBoxTrackMessage(f.world,273,NATIVE_MUSIC_BOX_TRACK_COMMAND+1);assert.equal(f.songs.length,1);assert.equal(f.s.field3ca8,1);dispatchNativeMusicBoxTrackMessage(f.world,273,NATIVE_MUSIC_BOX_TRACK_COMMAND+1);assert.equal(f.songs.length,1);});
test('destruction clears pending selector before freeing the song vector',()=>{const f=fixture();f.world.nextRandom=()=>{throw Error('stale selection');};openTracks(f);const s=f.s,vector=s.field3cb4;f.api.destroyPrefix(f.box,{root:s.field0,host:s.field3430.field0,member:s.field364c.field0,head:s.field3ce8.field0});assert.throws(()=>f.heap.bytes(vector),/freed/);assert.equal(dispatchNativeMusicBoxTrackMessage(f.world,273,NATIVE_MUSIC_BOX_TRACK_COMMAND),true);assert.deepEqual(f.songs,[]);});
test('escaped ampersands in long native filenames retain complete labels',()=>{const f=fixture(),name='&'.repeat(230)+'.wav';f.heap.bytes(f.s.field3cb4,0,256).fill(0);f.heap.bytes(f.s.field3cb4,0,256).set(ansi(name));openTracks(f);assert.equal(f.menus[0][0].text,'&&'.repeat(230));});

test('catalog beyond reserved command range keeps native cycling, including muted behavior',()=>{for(const sound of [0,1]){const f=fixture();f.world.nextRandom=()=>0;f.s.field3cb0=257;f.s.field3ca8=0;f.shell.flag3ec=sound;openTracks(f);assert.equal(f.menus.length,0);assert.equal(f.s.field3ca8,sound?1:0);assert.equal(f.songs.length,sound);assert.equal(f.s.field3cac,675);}});

for(const left of[0,-100,150])test(`Music Box dance viewport intersection uses numeric canonical edges at ${left}`,()=>{
 const {world,box,heap}=fixture(),shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));
 Object.assign(shell.field2ac,{left,top:20,right:left+640,bottom:500});world.getShlGlobals=()=>shell;
 const descriptor={field0:nativeMusicBoxBehaviorTables({container:'Toyz/Music Box.toy'}).plan};
 const pet={execution:{field0:{address:0x5b7e28},field3d50:{}}};box.execution.field3acc=17;box.execution.flag3c72=1;
 for(const [dx,y,w,h,away] of [[100,100,100,100,false],[-70,100,100,100,false],[-71,100,100,100,true],[610,100,100,100,false],[611,100,100,100,true],[100,-50,100,100,false],[100,-51,100,100,true],[100,470,100,100,false],[100,471,100,100,true],[640,100,100,100,true]]){
  const rect={field0:left+dx,field4:y,field8:left+dx+w,fieldc:y+h},events=[];
  world.nextRandom=()=>assert.fail('visibility gate must not consume RNG');
  world.invokeNativeMusicBoxPlanVirtual=(_p,_t,slot)=>{assert.equal(slot,0x28);events.push('rect');return rect;};
  world.invokeNativeMusicBoxPlanManagerVirtual=(_m,_t,slot,...args)=>events.push([slot,args[1]]);
  const plan={field34:2,field38:13,field4:9,field14:box,field24:null,flag6c:0};
  createNativeMusicBoxBehavior(world).executePlan(descriptor,pet,plan);
  assert.deepEqual(events,away?['rect',[0x68,8]]:['rect'],JSON.stringify(rect));assert.equal(plan.flag6c,away?1:0);
 }
});


test('Jukebox public button exposes actual tracks and rejects a retired owner without actor reads',()=>{
 const f=fixture();let control;f.world.openNativeMusicBoxJukebox=api=>control=api;
 f.s.flag3c71=1;f.s.field3c78=0;f.s.field3c80=1;f.s.field3c7c=0;f.s.field3c84=1;
 f.s.field3c88=10;f.s.field3c90=30;f.s.field3c8c=10;f.s.field3c94=30;
 f.shell.field2f8=20;f.shell.field2fc=20;f.shell.flag2da=1;
 let base=0;f.api.runClicks(f.box,()=>base++);
 assert.equal(base,1);assert.deepEqual(control.snapshot().tracks,['Blinky','LovePiano','Rock']);assert.equal(f.menus.length,0);
 assert.throws(()=>control.command('select',3),RangeError);
 f.world.castNativeHost=(_a,host,type)=>type==='AlpoSprite'?null:host;
 f.s.flag3666=0; // Original no-visible-film-refresh branch; actual Added still runs.
 f.api.invoke(f.box,f.s.field0,0x1fc,f.s.field3b64);assert.equal(f.s.flag3c71,1);assert.deepEqual(control.snapshot(),{available:false});
 f.world.freeNativePetConstruction(f.box);
 assert.deepEqual(control.snapshot(),{available:false});assert.deepEqual(control.command('next'),{available:false});
});
import {createNativeSoundBufferPool} from '../../web/petz/native-sound-mixer.js';
import {nativeSoundCacheStorage} from '../../web/petz/native-sound-cache-storage.js';
import {createNativeSoundPause} from '../../web/petz/native-sound-pause.js';
function playlistFixture(){
 const f=fixture(),pool=createNativeSoundBufferPool(f.heap.registerStaticStorage(new Uint8Array(80*0x15c))),g={field662058:{},field662070:{},field65b390:1,field65b4c0:pool};
 const buffer={field0:{},playing:true,loop:true,position:42},cache=nativeSoundCacheStorage(g),row=cache.slots[0],calls=[];let draws=0;
 for(let i=0;i<5;i++)row.handle[i]=[0,7,1,0,0][i];row.field14c=1;row.field120=buffer;
 let control;Object.assign(f.world,{nextRandom:()=>{draws++;return 0;},getNativeSoundMixerGlobals:()=>g,openNativeMusicBoxJukebox:a=>control=a,enterCriticalSection(){},leaveCriticalSection(){},invokeNativeSoundBuffer:(b,_table,slot,...args)=>{calls.push([slot,...args.filter(a=>typeof a==='number')]);if(slot===0x24)args[0].value=b.playing?1|(b.loop?4:0):0;if(slot===0x48)b.playing=false;if(slot===0x30){b.playing=true;b.loop=!!(args[2]&1);}if(slot===0x34)b.position=args[0];return 0;},playNativeMusicBoxSong:(_actor,out,path,fx)=>{calls.push(['song',String.fromCharCode(...path.subarray(path.lastIndexOf(92)+1,path.indexOf(0))),fx.flagc]);buffer.playing=true;buffer.loop=!!fx.flagc;buffer.position=0;for(let i=0;i<5;i++)out['field'+(4*i).toString(16)]=row.handle[i];}});
 f.s.flag18=1;f.shell.flag3ee=0;f.shell.flag28=0;f.s.flag3c70=1;f.api.runUpdate(f.box,()=>{});
 f.s.field3c78=0;f.s.field3c80=1;f.s.field3c7c=0;f.s.field3c84=1;f.s.field3c88=10;f.s.field3c90=30;f.s.field3c8c=10;f.s.field3c94=30;f.shell.field2f8=20;f.shell.field2fc=20;f.shell.flag2da=1;
 f.api.runClicks(f.box,()=>{});
 const update=(n=1)=>{for(let i=0;i<n;i++)f.api.runUpdate(f.box,()=>{});};
 return{...f,buffer,calls,update,get control(){return control;},get draws(){return draws;},quiet:()=>({sounds:f.sounds.length,events:f.events.length,draws})};
}
test('Jukebox: a song started from the lid keeps the original loop and play time; opening the panel changes nothing',()=>{
 const f=playlistFixture(),c=f.control;assert.deepEqual(f.calls,[['song','Blinky.wav',1]],'the original looping song');
 assert.equal(c.snapshot().driven,false);assert.equal(c.snapshot().repeat,'all');c.command('repeat',0);c.command('repeat',1);
 const left=f.s.field3cac;f.buffer.playing=false;f.update(5);assert.deepEqual(f.calls,[['song','Blinky.wav',1]],'no buffer calls for a song the panel does not drive');
 assert.equal(f.s.field3cac,left-5,'the original play time counts down');assert.equal(f.s.field3ca8,0);f.s.field3cac=1;f.update(2);assert.equal(f.s.flag3c72,0,'and ends the song');
});
test('Jukebox playlist: a track change while playing switches the song only; an ended track is followed by the next, wrapping with Repeat all',()=>{
 const f=playlistFixture(),c=f.control;f.calls.length=0;const before=f.quiet(),left=f.s.field3cac;
 // What a track change by the player adds: event 17 of the song start only (no event 13, Foley or draws of a press).
 const since=()=>({sounds:f.sounds.length-before.sounds,draws:f.draws-before.draws,events:f.events.slice(before.events).map(e=>e[0])});
 const picked=c.command('select',1);assert.equal(picked.driven,true);assert.equal(picked.state,'playing');assert.equal(f.s.flag3c73,1,'LovePiano is a love song');
 assert.deepEqual(f.calls.filter(x=>x[0]!==0x48&&x[0]!==0x34),[['song','LovePiano.wav',1],[0x24],[0x30,0,0,0]],'the new song, made to play once (after XSoundStopMine)');assert.deepEqual(since(),{sounds:0,draws:0,events:[0x11]},'the song start event; no Foley, no event 13, no random draws');assert.equal(f.s.field3cac,left,'no new play time');
 c.command('next');assert.equal(f.s.field3ca8,2);assert.deepEqual(since(),{sounds:0,draws:0,events:[0x11,0x11]});f.calls.length=0;
 f.buffer.playing=false;f.update();assert.equal(f.s.field3ca8,2,'one silent update is not yet an end');f.update();
 assert.equal(f.s.field3ca8,0,'after the last track the list starts again');assert.deepEqual(f.calls.filter(x=>x[0]==='song'),[['song','Blinky.wav',1]]);assert.deepEqual(since(),{sounds:0,draws:0,events:[0x11,0x11]},'the advance makes no Foley, event 13 or draws, and between two ordinary songs no event 17');
 f.s.field3cac=10;f.update();assert.ok(f.s.field3cac>600,'the box\'s play time does not end a driven playlist');assert.equal(c.snapshot().state,'playing');
 c.command('next');c.command('previous');c.command('previous');assert.equal(f.s.field3ca8,2,'Previous wraps with Repeat all');c.command('next');assert.equal(f.s.field3ca8,0,'Next wraps with Repeat all');
});
test('Jukebox Repeat one keeps one track past the play time; Repeat off plays to the end of the list and stops',()=>{
 const f=playlistFixture(),c=f.control;c.command('select',2);f.calls.length=0;
 assert.equal(c.command('repeat',2).repeat,'one');assert.deepEqual(f.calls,[[0x24],[0x30,0,0,1]],'the playing track loops');
 for(let i=0;i<30;i++){f.s.field3cac=1;f.update();}assert.equal(f.s.field3ca8,2);assert.equal(c.snapshot().state,'playing');assert.equal(f.buffer.playing,true);
 assert.throws(()=>c.command('repeat',3),RangeError);
 c.command('repeat',0);assert.equal(f.buffer.loop,false);c.command('select',1);f.buffer.playing=false;f.update(2);assert.equal(f.s.field3ca8,2,'Repeat off still advances');
 f.buffer.playing=false;f.update(2);const end=c.snapshot();assert.equal(end.state,'stopped');assert.equal(end.driven,false);assert.equal(f.s.flag3c71,1,'the lid stays open');assert.equal(f.buffer.position,0);
 c.command('play');assert.equal(c.snapshot().state,'playing');assert.equal(f.s.field3ca8,2);assert.equal(c.command('next').state,'stopped','Next on the last track ends the list with Repeat off');
 c.command('select',0);f.calls.length=0;assert.equal(c.command('previous').index,0,'Previous on the first track restarts it');assert.deepEqual(f.calls.filter(x=>x[0]==='song'),[['song','Blinky.wav',1]]);
});
test('Jukebox playlist: the list moving on by itself tells the pets (event 17) only when the love class changes; Repeat one restarting a track tells them nothing',()=>{
 // Original: each XSoundPlay 48c680 of a song is followed by +2f0 and PushEventToAllPetz(17): 10001c33..10001c60, 10001d92..10001dbf, 10001f1b..10001f48,
 // and a song never changes without a press. A pet handling event 17 reads the box's +268 (4ffea0); nothing else reads it. The playlist is the port's.
 const f=playlistFixture(),c=f.control,row=f.heap.bytes(f.s.field3cb4,2<<8,256);row.fill(0);row.set(ansi('C:\\Petz\\Resource\\Songz\\LoveStrings.wav'));  // Blinky, LovePiano, LoveStrings
 const told=()=>f.events.slice(before.events).map(e=>e[0]),ends=()=>{f.buffer.playing=false;f.update(2);};
 c.command('select',0);const before=f.quiet();
 ends();assert.equal(f.s.field3ca8,1,'the list reached LovePiano by itself');assert.equal(f.s.flag3c73,1,'+2f0 marked the love song before the event');
 assert.deepEqual(told(),[0x11],'a love song begins: event 17; no event 13 of a press');assert.equal(f.events.at(-1)[1],f.box,'from the box');assert.equal(f.sounds.length,before.sounds,'no Foley');assert.equal(f.draws,before.draws,'no draws');
 ends();assert.equal(f.s.field3ca8,2);assert.equal(f.s.flag3c73,1);assert.deepEqual(told(),[0x11],'a love song after a love song: nothing');
 ends();assert.equal(f.s.field3ca8,0);assert.equal(f.s.flag3c73,0);assert.deepEqual(told(),[0x11,0x11],'the love songs end: event 17');
 row.fill(0);row.set(ansi('C:\\Petz\\Resource\\Songz\\Rock.wav'));c.command('select',2);assert.deepEqual(told(),[0x11,0x11,0x11],'a pick is the player starting a song');
 ends();assert.equal(f.s.field3ca8,0);assert.deepEqual(told(),[0x11,0x11,0x11],'an ordinary song after an ordinary song: nothing');
 c.command('next');assert.deepEqual(told().length,4,'Next tells them');c.command('previous');assert.deepEqual(told().length,5,'Previous too');
 // Repeat one: an ended love song starting again by itself is not announced again.
 c.command('select',1);const count=told().length;c.command('repeat',1);f.buffer.playing=false;f.update();c.command('repeat',2);f.update(2);assert.equal(f.s.field3ca8,1);assert.equal(f.buffer.playing,true);assert.equal(told().length,count,'the same track again: nothing');
});
test('Jukebox with Play Sound Effects off: the box plays silently as in the original, says so, and the list waits; sound back on plays the track',()=>{
 const f=playlistFixture(),c=f.control;c.command('select',1);assert.equal(c.snapshot().audible,true);f.shell.flag3ec=0;f.update();
 assert.equal(f.s.flag3c74,0,'RunUpdate 10001d0e..10001d2c: the option stops the song');const silent=c.snapshot();assert.equal(silent.state,'playing');assert.equal(silent.audible,false);assert.equal(silent.driven,true);
 f.buffer.playing=false;f.calls.length=0;f.update(5);assert.equal(f.s.field3ca8,1,'no sound, so no end of track: the list does not advance');assert.deepEqual(f.calls.filter(x=>x[0]==='song'),[]);
 f.s.field3cac=10;f.update();assert.ok(f.s.field3cac>600,'the panel still holds the box open');
 const events=f.events.length;f.shell.flag3ec=1;f.update();assert.equal(c.snapshot().audible,true);assert.deepEqual(f.calls.filter(x=>x[0]==='song'),[['song','LovePiano.wav',1]]);
 assert.deepEqual(f.events.slice(events).map(e=>e[0]),[0x11],'10001d51..10001dbf');assert.equal(f.buffer.loop,false,'still a playlist: the track plays once');
 f.buffer.playing=false;f.update(2);assert.equal(f.s.field3ca8,2,'and the list advances again');
});
test('Jukebox: pause ends panel driving and Play resumes it; Play from stopped is the original button press',()=>{
 const f=playlistFixture(),c=f.control;c.command('select',1);assert.equal(c.command('pause').driven,false);f.calls.length=0;
 assert.equal(c.command('play').driven,true);assert.deepEqual(f.calls,[[0x30,0,0,0]],'resumes the same song, to play once');
 c.command('stop');const before=f.quiet();c.command('play');const after=f.quiet();assert.equal(after.sounds,before.sounds+1,'the button\'s Foley');assert.deepEqual(f.events.slice(before.events).map(e=>e[0]),[0x11,0xd]);assert.equal(after.draws,before.draws+2,'new play time and Foley draws');
 assert.equal(c.snapshot().driven,true);assert.equal(f.buffer.loop,false);
});
// The window closes when the toy is put away, in both games (Oddballz: the Pop Box in the Shelf).
// Here "in the Case" is the box added to a sprite host: ToySprite::AddInHostExtraCode, the box's +1fc (23b0), which
// every way into the Case and every move to another room's host runs. The control then answers "not available", and
// the shared window closes on that answer (browser-music-box-jukebox.test.mjs: a stale snapshot closes its panel).
test('Jukebox: a Music Box put into the Case (+1fc inside a sprite host) or moved to another host is not available any more, which closes its window',()=>{
 const f=playlistFixture(),c=f.control;c.command('select',1);
 assert.deepEqual([c.snapshot().available,c.snapshot().state,f.s.flag3c71],[true,'playing',1]);
 f.s.flag3666=0;f.api.invoke(f.box,f.s.field0,0x1fc,f.s.field3b64);
 assert.deepEqual(c.snapshot(),{available:false});
 for(const action of ['play','pause','next','stop'])assert.deepEqual(c.command(action),{available:false},action);
 assert.deepEqual([f.s.flag3c71,f.s.flag3c72,f.s.flag3c74],[0,0,0],'shut and silent in the Case, as the original puts it away');
 // A box whose host is no longer the one its window was opened in (no Added seen: a retired or replaced host).
 const g=playlistFixture(),d=g.control;assert.equal(d.snapshot().available,true);
 g.s.field3b64={};assert.deepEqual(d.snapshot(),{available:false});
});
test('Jukebox pause keeps actual native song/countdown and global pause never resumes the user-paused buffer',()=>{
 const f=fixture(),pool=createNativeSoundBufferPool(f.heap.registerStaticStorage(new Uint8Array(80*0x15c))),g={field662058:{},field662070:{},field65b390:1,field65b4c0:pool};
 const buffer={field0:{},playing:true,position:42},cache=nativeSoundCacheStorage(g),row=cache.slots[0],calls=[];
 row.field120=buffer;row.handle.set?.([0,7,1,0,0]);for(let i=0;i<5;i++)row.handle[i]=[0,7,1,0,0][i];row.field14c=1;
 let control;Object.assign(f.world,{getNativeSoundMixerGlobals:()=>g,openNativeMusicBoxJukebox:a=>control=a,enterCriticalSection(){},leaveCriticalSection(){},invokeNativeSoundBuffer:(b,_table,slot,...args)=>{calls.push(slot);if(slot===0x24)args[0].value=b.playing?1:0;if(slot===0x48)b.playing=false;if(slot===0x30)b.playing=true;if(slot===0x34)b.position=args[0];return 0;},playNativeMusicBoxSong:(_actor,out)=>{for(let i=0;i<5;i++)out['field'+(4*i).toString(16)]=row.handle[i];}});
 f.s.flag18=1;f.shell.flag3ee=0;f.shell.flag28=0;f.s.flag3c70=1;f.api.runUpdate(f.box,()=>{});
 f.s.field3c78=0;f.s.field3c80=1;f.s.field3c7c=0;f.s.field3c84=1;f.s.field3c88=10;f.s.field3c90=30;f.s.field3c8c=10;f.s.field3c94=30;f.shell.field2f8=20;f.shell.field2fc=20;f.shell.flag2da=1;
 f.api.runClicks(f.box,()=>{});const left=f.s.field3cac;
 assert.equal(control.command('pause').state,'paused');assert.equal(f.s.flag3c72,0);assert.equal(buffer.position,42);
 f.api.runUpdate(f.box,()=>{});assert.equal(f.s.field3cac,left);assert.equal(buffer.playing,false);
 const globalPause=createNativeSoundPause(f.world);globalPause.pause(1);globalPause.pause(0);assert.equal(buffer.playing,false);
 assert.equal(control.command('play').state,'playing');assert.equal(buffer.playing,true);assert.equal(buffer.position,42);assert.equal(f.s.field3cac,left);
 assert.deepEqual(calls,[0x48,0x24,0x30]);
 control.command('pause');f.shell.flag3ee=1;assert.equal(control.command('play').state,'paused');f.shell.flag28=1;assert.equal(control.command('play').state,'playing');
 globalPause.pause(1);assert.equal(pool[0].flag30,1);control.command('pause');assert.equal(pool[0].flag30,0);globalPause.pause(0);assert.equal(buffer.playing,false);control.command('play');
 assert.equal(control.command('next').index,1);assert.equal(f.s.flag3c73,1);assert.equal(control.command('previous').index,0);assert.equal(control.command('previous').index,2);
 globalPause.pause(1);assert.equal(pool[0].flag30,1);assert.equal(control.command('stop').state,'stopped');globalPause.pause(0);assert.equal(buffer.position,0);assert.equal(f.s.flag3c71,1);assert.equal(f.s.flag3c72,0);
 f.api.runUpdate(f.box,()=>{});assert.equal(f.s.flag3c72,0);assert.equal(buffer.playing,false);
 f.shell.flag3ec=0;control.command('play');const mutedLeft=f.s.field3cac;assert.equal(control.command('pause').state,'paused');f.api.runUpdate(f.box,()=>{});assert.equal(f.s.field3cac,mutedLeft);assert.equal(control.command('play').state,'playing');assert.equal(f.s.flag3c74,0);
 control.command('pause');f.shell.flag3ec=1;assert.equal(control.command('play').state,'playing');assert.equal(f.s.field3cac,mutedLeft);assert.equal(f.s.flag3c74,1);
});

// Two Music Boxes over the real sound cache: the named playback (48c680), the file playback (42f3e0) with its cache hit
// (42f520) and XSoundStopMine (48c930/4315a0) run as recovered; only the WaveFile load and the cache miss (42f840) are
// stand-ins that fill the next cache row as the original does (owner word, the creating mixer as identity).
function cacheFixture(){
 const f=fixture(),{heap,world}=f,pool=createNativeSoundBufferPool(heap.registerStaticStorage(new Uint8Array(80*0x15c))),g={field662058:{},field662070:{},field65b390:0,field65b4c0:pool},cache=nativeSoundCacheStorage(g),raw=heap.owner(pool[0]),buffers=[];
 delete world.playNativeMusicBoxSong;Object.assign(f.shell,{flag2b:0,flag2e:0,flag3ee:0,flag28:0,field274:0});
 Object.assign(world,{getNativeSoundMixerGlobals:()=>g,enterCriticalSection(){},leaveCriticalSection(){},reportSoundError(){},getNativeSoundNamedPlaybackStackBytes:(_a,n)=>new Uint8Array(n),getNativeSoundFilePlaybackStackBytes:n=>new Uint8Array(n),getNativeEnchantedBoxDestructionStackBytes:(_a,n)=>new Uint8Array(n),
  invokeNativeSoundBuffer:(b,_table,slot,...args)=>{if(slot===0x24)args[0].value=b.playing?1|(b.loop?4:0):0;if(slot===0x48)b.playing=false;if(slot===0x30){b.playing=true;b.loop=!!(args[2]&1);}return 0;},
  loadNativeWaveFilePath:()=>1,
  playNativeWaveMixer42f840:(mixer,_out,_wave,fx,owner)=>{const i=g.field65b390++,row=cache.slots[i],name=heap.bytes(raw,i*0x15c+8,0x120),path=f.loading;name.fill(0);name.set(ansi(path));
   const buffer={field0:{},playing:true,loop:!!fx.flagc,file:path.slice(path.lastIndexOf('\\')+1),slot:i};buffers.push(buffer);row.field120=buffer;row.field124=fx.field0;row.field128=fx.field4;row.field12c=fx.field8;row.field14c=0;
   const handle=[i,1,1,owner|0,heap.token(mixer)|0];for(let k=0;k<5;k++)row.handle[k]=handle[k];return handle;}});
 const boxes=[f.box];for(let n=1;n<3;n++){const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));info.field308=0;info.field0=123+n;boxes.push(createNativeFamilyRoomToyFactory(world,heap).getSprite(module,info,null));}
 for(const box of boxes){const s=box.execution;if(box!==f.box){const songs=world.allocateNativePetConstruction(3<<8);heap.bytes(songs).set(heap.bytes(f.s.field3cb4));world.freeNativePetConstruction(s.field3cb4);Object.assign(s,{field3cb4:songs,field3cb8:3,field3cbc:3,field3cb0:3,field3c24:{field10:ansi('RestA'),field114:{field90:0,field98:0}},field3b64:f.s.field3b64});}
  s.field28=world.allocateNativePetConstruction(0x29c);s.flag18=1;s.field3ca8=2;}
 // The lid toggle a click, a pet's use or the Mouse asks for; the file the next cache miss loads is the box's current song.
 const song=box=>{const s=box.execution,b=heap.bytes(s.field3cb4,s.field3ca8<<8,256);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 const lid=box=>{f.loading=song(box);box.execution.flag3c70=1;f.api.runUpdate(box,()=>{});},update=box=>{f.loading=song(box);f.api.runUpdate(box,()=>{});};
 return{...f,boxes,buffers,cache,g,lid,update,loads:(box,index)=>{const row=heap.bytes(box.execution.field3cb4,index<<8,256);f.loading=String.fromCharCode(...row.subarray(0,row.indexOf(0)));},sounding:()=>buffers.filter(b=>b.playing).map(b=>b.file+'#'+b.slot),mixer:box=>heap.token(box.execution.field28)|0};
}
test('two Music Boxes on the same song: a box that is shut or put away always stops its own song (original defect fixed)',()=>{
 const f=cacheFixture(),[a,b]=f.boxes;
 // A loads Rock and is shut; B then plays Rock, is shut, and its song must stop. With the original's owner word 0, B replayed A's
 // cache row (42f520 never looks at the mixer), 4315a0 found no row of B's mixer and Rock looped on with both lids shut.
 f.lid(a);assert.deepEqual(f.sounding(),['Rock.wav#0']);f.lid(a);assert.deepEqual(f.sounding(),[],'A shut');
 f.lid(b);assert.equal(b.execution.flag3c72,1);assert.equal(f.sounding().length,1,'B plays Rock');f.lid(b);assert.deepEqual([b.execution.flag3c71,b.execution.flag3c72],[0,0]);
 assert.deepEqual(f.sounding(),[],'B shut: no song left playing');
 // Each box plays through a row of its own: the owner word of its song is its own mixer, which is also the row's identity.
 assert.deepEqual([0,1].map(i=>[f.cache.slots[i].handle[3],f.cache.slots[i].handle[4]]),[[f.mixer(a),f.mixer(a)],[f.mixer(b),f.mixer(b)]]);assert.notEqual(f.mixer(a),f.mixer(b));
 // The same box again replays its own row (a cache hit), and going into the Case (+1fc inside a sprite host) silences it.
 f.lid(b);assert.deepEqual(f.sounding(),['Rock.wav#1']);assert.equal(f.g.field65b390,2,'no new row for the same box and song');
 f.world.castNativeHost=(_a,host)=>host;b.execution.flag3666=0;f.api.invoke(b,b.execution.field0,0x1fc,b.execution.field3b64);assert.deepEqual(f.sounding(),[],'put away: silent');assert.deepEqual([b.execution.flag3c71,b.execution.flag3c72,b.execution.flag3c74],[0,0,0]);
});
test('two Music Boxes playing the same song at once are independent; a new box does not inherit a gone box\'s cache row',()=>{
 const f=cacheFixture(),[a,b,c]=f.boxes;
 f.lid(a);f.lid(b);assert.deepEqual(f.sounding(),['Rock.wav#0','Rock.wav#1'],'one sound each');
 f.lid(a);assert.deepEqual(f.sounding(),['Rock.wav#1'],'shutting A leaves B\'s song');assert.equal(b.execution.flag3c74,1);
 // Sound switched off and on again (RunUpdate 10001d0e/10001d51) acts on B's own song only.
 f.shell.flag3ec=0;f.update(b);assert.deepEqual(f.sounding(),[]);f.shell.flag3ec=1;f.update(b);assert.deepEqual(f.sounding(),['Rock.wav#1']);
 f.api.invoke(b,b.execution.field0,0x1b0);assert.deepEqual(f.sounding(),[],'+1b0 (leaving the room) stops it');
 // A third box (as one taken from the Case after another was put away: a new sprite with a new mixer) plays the same file.
 f.lid(c);assert.deepEqual(f.sounding(),['Rock.wav#2']);f.lid(c);assert.deepEqual(f.sounding(),[],'its own row, so its own stop reaches it');
 // A different song on each box at once.
 a.execution.field3ca8=0;f.lid(a);f.lid(c);assert.deepEqual(f.sounding(),['Rock.wav#2','Blinky.wav#3']);f.lid(c);assert.deepEqual(f.sounding(),['Blinky.wav#3']);f.lid(a);assert.deepEqual(f.sounding(),[]);
});
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
// The Jukebox control of each box, by a press on its button (the user-stop link the press takes is released, as the mouse-up does).
function driveTwo(){
 const f=cacheFixture(),[a,b]=f.boxes;let got;f.world.openNativeMusicBoxJukebox=api=>{got=api;};
 const press=box=>{Object.assign(box.execution,{field3c78:0,field3c7c:0,field3c80:1,field3c84:1,field3c88:10,field3c8c:10,field3c90:30,field3c94:30});Object.assign(f.shell,{flag2da:1,flag2db:0,field2f8:20,field2fc:20});got=null;f.api.runClicks(box,()=>{});createNativeReferenceLink(f.world).assign(f.world.global66a098,null);assert.ok(got,'the button opened the Jukebox');return got;};
 f.lid(a);f.lid(b);const ca=press(a),cb=press(b),of=(box,file)=>f.buffers.find(x=>x.file===file&&f.cache.slots[x.slot].handle[4]===f.mixer(box));
 return{...f,a,b,ca,cb,of,pick:(control,box,index)=>{f.loads(box,index);return control.command('select',index);}};
}
test('Jukebox Repeat is one setting for every box: a change from one box\'s panel reaches the other driven box\'s playing song',()=>{
 const f=driveTwo(),{a,b,ca,cb}=f;ca.command('repeat',2);f.pick(ca,a,0);f.pick(cb,b,1);const songA=f.of(a,'Blinky.wav'),songB=f.of(b,'LovePiano.wav');
 assert.deepEqual([songA.loop,songB.loop,ca.snapshot().driven,cb.snapshot().driven,cb.snapshot().repeat],[true,true,true,true,'one'],'Repeat one: both loop');
 // Repeat all from A's panel. B's song looped on: its box never advanced and, while Repeat said all, repeated one track for good.
 ca.command('repeat',1);assert.equal(songA.loop,false);f.update(b);assert.equal(songB.loop,false,'B\'s playing song plays once too');assert.equal(songB.playing,true);
 songB.playing=false;f.update(b);f.update(b);assert.equal(b.execution.field3ca8,2,'and B\'s list moves on');assert.deepEqual(f.sounding().sort(),['Blinky.wav#'+songA.slot,'Rock.wav#'+f.of(b,'Rock.wav').slot].sort());
 // Repeat one from B's panel reaches A's playing song.
 cb.command('repeat',2);assert.equal(f.of(b,'Rock.wav').loop,true);f.update(a);assert.equal(songA.loop,true,'A\'s playing song repeats');
 // Repeat off from A's panel: B plays its last track once and its list ends.
 ca.command('repeat',0);f.update(b);const last=f.of(b,'Rock.wav');assert.equal(last.loop,false);last.playing=false;f.update(b);f.update(b);assert.equal(cb.snapshot().state,'stopped');assert.equal(b.execution.flag3c71,1);
});
test('Jukebox: a track that had ended when Repeat one arrived starts again instead of staying silent',()=>{
 const f=driveTwo(),{a,b,ca,cb}=f;f.pick(ca,a,0);f.pick(cb,b,1);const songA=f.of(a,'Blinky.wav');assert.equal(songA.loop,false,'Repeat all: once');
 // A's track ends and, before A's next update follows it, Repeat one is chosen on B's panel. A was then playing for the game with
 // no song: neither repeated (the ended buffer cannot be made to loop) nor followed (Repeat one follows nothing).
 songA.playing=false;cb.command('repeat',2);const events=f.events.length;f.update(a);f.update(a);f.update(a);
 assert.equal(a.execution.field3ca8,0);assert.deepEqual([songA.playing,songA.loop],[true,true],'the same track again, repeating');assert.equal(ca.snapshot().state,'playing');
 assert.deepEqual(f.events.slice(events).filter(e=>e[1]===a).map(e=>e[0]),[],'the same track again tells the pets nothing');
 // The same on one box: Repeat one chosen on its own panel in the moment between a track's end and the list moving on.
 ca.command('repeat',1);f.update(a);assert.equal(songA.loop,false);songA.playing=false;f.update(a);ca.command('repeat',2);f.update(a);f.update(a);assert.deepEqual([a.execution.field3ca8,songA.playing,songA.loop],[0,true,true]);
});
