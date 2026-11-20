import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {browserCheatRoomItemTable,armBrowserCheatHostGift,createBrowserCheatRoomItems} from '../../web/petz/browser-cheat-room-items.js';
import {createBrowserCheatRooms} from '../../web/petz/browser-cheat-rooms.js';
import {createBrowserCheatOptions,browserCheatControlKey} from '../../web/petz/browser-cheat-options.js';
import {createBrowserHostSettings} from '../../web/petz/browser-host-options.js';
import {NATIVE_ROOM_HOSTS} from '../../web/petz/native-room-hosts.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {NATIVE_TUMBLEWEED_SHA256} from '../../web/petz/native-tumbleweed.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {createNativeArabiaConstruction,NATIVE_ARABIA_MODULE_SHA256} from '../../web/petz/native-arabia-construction.js';
import {NATIVE_ARABIA_THEMED_TOYS,NATIVE_ARABIA_HOST_GIFTS} from '../../web/petz/native-arabia-lifecycle.js';
import {NATIVE_SOUTH_SEAS_THEMED_TOYS,NATIVE_SOUTH_SEAS_HOST_GIFTS} from '../../web/petz/native-south-seas-lifecycle.js';
import {NATIVE_BEACH_THEMED_TOYS,NATIVE_BEACH_SHELLS,NATIVE_BEACH_CRAB} from '../../web/petz/native-beach-lifecycle.js';
import {NATIVE_FANTASY_CASTLE_THEMED_TOYS} from '../../web/petz/native-fantasy-castle-lifecycle.js';
import {NATIVE_SNOW_SCENE_THEMED_TOY} from '../../web/petz/native-snow-scene-lifecycle.js';
import {createNativeWildWestAreaConstruction,NATIVE_WILD_WEST_MODULE_SHA256} from '../../web/petz/native-wild-west-area-construction.js';
import {createNativeWildWestRoomContents,NATIVE_WILD_WEST_FOUND_TOYS,NATIVE_WILD_WEST_ENTRY_TOYS} from '../../web/petz/native-wild-west-room-contents.js';
import {nativeCircusAreaTables,NATIVE_CIRCUS_MODULE_SHA256} from '../../web/petz/native-circus-area-construction.js';
import {createNativeCircusHost,NATIVE_CIRCUS_HOST_ARGUMENTS,NATIVE_CIRCUS_HOST_GIFTS} from '../../web/petz/native-circus-host.js';
// Cheat Options > Rooms > Room items (browser-cheat-room-items.js): each room's list comes from that room's own tables,
// a request is routed by the room it was made for and refused with a reason code, an item is brought through the
// room's own steps, and a Bring first takes away the earlier toy of the same entry branch (the rooms' functions the
// cheat calls are exercised here where a fixture is small; the real rooms are checked in the browser by
// tests/petz/check_browser_cheat_room_items.py).
const ansi=text=>Uint8Array.from(text+'\0',c=>c.charCodeAt(0)),read=bytes=>new TextDecoder().decode(bytes).split('\0')[0];
const TOYZ='\\Resource\\Toyz\\',ids=(key,mode)=>browserCheatRoomItemTable(key,mode).map(item=>item.id),base=path=>path.slice(path.lastIndexOf('\\')+1).replace(/\.toy$/,'');

test('each room lists exactly what its own tables hold; the other rooms, the Editor and custom playscenes list nothing',()=>{
 const south=browserCheatRoomItemTable('southSeas');
 assert.deepEqual(south.map(item=>item.id),['Ruby','Diamond','Emerald','Sapphire','DoubloonA','DoubloonB','DoubloonC','Purple Feather','Red Feather','Blue Feather','Coconut','Pirate Flag','Pirate Skull','Parrot Plush','Treasure Chest','Mosquito','Beetle','Blue Butterfly','Red Butterfly','Green Message Bottle','Clear Message Bottle','Brown Message Bottle']);
 assert.deepEqual(south.filter(item=>item.via==='gift').map(item=>item.entry),[...NATIVE_SOUTH_SEAS_HOST_GIFTS],'the gift table, doubloons with it');
 assert.deepEqual(south.filter(item=>item.via==='themed').map(item=>item.entry),NATIVE_SOUTH_SEAS_THEMED_TOYS.filter(path=>!NATIVE_SOUTH_SEAS_HOST_GIFTS.includes(path)),'the other fifteen themed toys');
 assert.equal(new Set([...NATIVE_SOUTH_SEAS_THEMED_TOYS,...NATIVE_SOUTH_SEAS_HOST_GIFTS]).size,22);
 const arabia=browserCheatRoomItemTable('arabia');
 assert.deepEqual(arabia.map(item=>[item.id,item.via]),[...NATIVE_ARABIA_THEMED_TOYS.map(name=>[name,'themed']),...NATIVE_ARABIA_HOST_GIFTS.map(name=>[name,'gift'])]);
 assert.deepEqual(arabia.slice(-2).map(item=>item.id),['ScarabA','ScarabB']);assert.deepEqual(arabia.slice(-2).map(item=>item.entry),['ScarabA','ScarabB'],'the gift table keeps bare names');
 const west=browserCheatRoomItemTable('wildWest');
 assert.deepEqual(west.map(item=>item.id),['Longhorn Skull','Arrowhead','Fossil','Rattlesnake Tail','Desert Tortoise','Tumbleweedz']);
 assert.deepEqual(west.map(item=>item.id),[...NATIVE_WILD_WEST_FOUND_TOYS.map(base),...NATIVE_WILD_WEST_ENTRY_TOYS]);assert.deepEqual(west.filter(item=>item.single).map(item=>item.id),['Desert Tortoise']);
 const beach=browserCheatRoomItemTable('beach');
 assert.deepEqual(beach.map(item=>item.id),['Beach Ball','Fish Bone','Stick','Green Shell','Purple Shell','Red Shell','White Shell','Hermit Crab']);
 assert.deepEqual(beach.map(item=>item.path),[...NATIVE_BEACH_THEMED_TOYS,...NATIVE_BEACH_SHELLS.map(name=>TOYZ+name+'.toy'),NATIVE_BEACH_CRAB]);assert.deepEqual(beach.filter(item=>item.single).map(item=>item.id),['Hermit Crab']);
 // The castle makes what the game's kind (Catz, Dogz, both) makes.
 assert.deepEqual([0,1,2].map(mode=>ids('fantasyCastle',mode)),[['Cat Night Light'],['Unicorn'],['Cat Night Light','Unicorn']]);assert.deepEqual([0,1,2].map(mode=>ids('fantasyCastle',mode)),NATIVE_FANTASY_CASTLE_THEMED_TOYS.map(list=>[...list]));
 // The Haunted Mansion's hourly toys are ordinary Case toys: no list in any kind of game.
 assert.deepEqual([0,1,2].map(mode=>ids('hauntedMansion',mode)),[[],[],[]]);
 assert.deepEqual(browserCheatRoomItemTable('snowScene'),[{id:NATIVE_SNOW_SCENE_THEMED_TOY,name:'Carrot Seeds',via:'entry',path:TOYZ+'Carrot Seeds.toy',selector:1,entry:'Carrot Seeds'}]);
 assert.deepEqual(browserCheatRoomItemTable('circus').map(item=>[item.via,item.entry]),NATIVE_CIRCUS_HOST_GIFTS.map(path=>['gift',path]));assert.deepEqual(ids('circus'),['Striped Circus Ball','Red and Yellow Circus Ball']);
 assert.deepEqual(browserCheatRoomItemTable('backYard'),[{id:'Butterfly',name:'Butterfly',via:'butterfly',path:TOYZ+'Flowers.toy',selector:1,entry:null}]);
 const withItems=['southSeas','arabia','wildWest','beach','fantasyCastle','snowScene','circus','backYard'];
 for(const {key}of NATIVE_ROOM_HOSTS){const list=browserCheatRoomItemTable(key);assert.equal(list.length>0,withItems.includes(key),key);assert.equal(new Set(list.map(item=>item.id)).size,list.length,key);
  for(const item of list){assert.equal(item.path.startsWith(TOYZ)&&item.path.endsWith('.toy'),true,item.path);assert.equal([0,1].includes(item.selector),true);}}
 assert.deepEqual(['adoptionCenter','familyRoom','nursery','kitchen','asianTemple','salon','hauntedMansion','editor','',undefined].map(key=>browserCheatRoomItemTable(key).length),[0,0,0,0,0,0,0,0,0,0]);
});

// Arabia as in the host cheat's test: the real Area, Hosts Options, two installed host breeds.
function fixture({toys=[...NATIVE_ARABIA_THEMED_TOYS,...NATIVE_ARABIA_HOST_GIFTS].map(name=>[name,0,name])}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),shell={flag3f0:0,field278:2,field2ac:{left:0,top:0,right:800,bottom:600}},settings=createBrowserHostSettings();
 const world={...heap.hostServices,nativeHostOptions:settings,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:3}),getShlGlobals:()=>shell,getNativeHostCharacterStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),
  mapNativeLoadInfoId:()=>3001,initializeNativeSavedGuid46cfa0:()=>{},loadNativeHostCharacterPet:()=>null,global66a338:{cursor:true},global66acf8:{empty:true},nextRandom:()=>0};
 const area=createNativeArabiaConstruction(world).construct(world.allocateNativePetConstruction(0xcb4),{container:'Area/Arabia.env',sha256:NATIVE_ARABIA_MODULE_SHA256});world.global66a820=area;world.global66a810={field4:{fieldc:area}};
 const rows=(list,size=0x430)=>{const backing=world.allocateNativePetConstruction(size*Math.max(list.length,1));heap.bytes(backing).fill(0);list.forEach((fill,i)=>fill(heap.bytes(backing,i*size,size)));return backing;};
 world.global66a598=rows([[0x3f5,'\\Resource\\Dogz\\Mutt.dog'],[0x3ec,'\\Resource\\Catz\\Siamese.cat']].map(([id,file])=>b=>{new DataView(b.buffer,b.byteOffset,4).setInt16(0,id,true);b.set(ansi(file),0x202);}));world.global66a59c=2;
 // Installed toys (s_DownloadedToyz: name +102, file +202, selector +308).
 world.global66a348=rows(toys.map(([file,selector,name])=>b=>{b.set(ansi(name),0x102);b.set(ansi(TOYZ+file+'.toy'),0x202);new DataView(b.buffer,b.byteOffset,0x430).setInt32(0x308,selector,true);}));world.global66a34c=toys.length;
 return{heap,world,area,shell,settings};
}
const room=f=>({area:f.area,key:'arabia',label:'Arabia'});
const callable={status:()=>({call:{allowed:true,reason:null},choices:[{id:'arabia-dog',species:'dog'},{id:'arabia-cat',species:'cat'}]}),call(){}};

test('the list holds the installed toys under the game\'s own names; a gift needs what Call needs',()=>{
 const f=fixture(),items=createBrowserCheatRoomItems(f.world,{hosts:callable});
 assert.deepEqual(items.status(room(f)),{items:[...NATIVE_ARABIA_THEMED_TOYS.map(name=>({id:name,name,gift:false,allowed:true,reason:null})),...NATIVE_ARABIA_HOST_GIFTS.map(name=>({id:name,name,gift:true,allowed:true,reason:null}))]});
 // The name is the toy's LoadInfo name; a toy that is not installed is no item of the room.
 const some=fixture({toys:[['genie lamp',0,'Magic Lamp'],['ScarabB',0,'ScarabB'],['ScarabA',1,'not the scarab']]});
 assert.deepEqual(createBrowserCheatRoomItems(some.world,{hosts:callable}).status(room(some)).items.map(item=>[item.id,item.name]),[['Genie Lamp','Magic Lamp'],['ScarabB','ScarabB']]);
 const none=fixture({toys:[]});assert.deepEqual(createBrowserCheatRoomItems(none.world,{hosts:callable}).status(room(none)),{items:[]});
 // Gifts follow Call: its reason behind host. The list marks what lasts while the panel is open (no host to call at
 // all); what passes (a host is here, too many pets) is answered when Bring is pressed.
 for(const [reason,lasting]of [['noHosts',true],['policy',true],['allOff',true],['localFiles',true],['present',false],['pets',false],['full',false],['miniGame',false]]){
  const hosts={status:()=>({call:{allowed:false,reason},choices:[]}),call(){assert.fail('not called');}},api=createBrowserCheatRoomItems(f.world,{hosts}),now=api.status(room(f)).items;
  assert.deepEqual(now.filter(item=>item.gift).map(item=>[item.allowed,item.reason]),NATIVE_ARABIA_HOST_GIFTS.map(()=>lasting?[false,'host.'+reason]:[true,null]),reason);assert.equal(now.filter(item=>!item.gift).every(item=>item.allowed),true,'the room\'s own toys do not wait for a host');
  assert.throws(()=>api.bring(room(f),'ScarabA'),new RegExp('^Error: host\\.'+reason+'$'));}
});

test('refusals when Bring is pressed: the room is changing, a mini-game runs, the item is none of this room',()=>{
 const f=fixture(),items=createBrowserCheatRoomItems(f.world,{hosts:callable});let made=0;f.world.invokeNativeArabiaLifecycleVirtual=()=>{made++;};
 f.area.field9d4={flag14:1};
 assert.throws(()=>items.bring(room(f),'Genie Lamp'),/^Error: miniGame$/);assert.throws(()=>items.bring(room(f),'ScarabA'),/^Error: miniGame$/);
 assert.equal(items.status(room(f)).items.every(item=>item.allowed),true,'answered when Bring is pressed, so the list cannot go stale');f.area.field9d4=null;
 f.world.global66a820={other:true};
 assert.throws(()=>items.bring(room(f),'Genie Lamp'),/^Error: changing$/);assert.throws(()=>items.bring(room(f),'ScarabA'),/^Error: changing$/);
 f.world.global66a820=f.area;
 for(const id of ['Coconut','Desert Tortoise','',undefined])assert.throws(()=>items.bring(room(f),id),/^Error: changed$/);
 assert.equal(made,0,'a refusal reaches no room code');
});

test('Arabia and the Fantasy Castle: KillTempAlpo, then InitTempAlpo with the room\'s own selection hook, which is put back',()=>{
 const f=fixture(),items=createBrowserCheatRoomItems(f.world,{hosts:callable}),calls=[],toy={execution:{}};
 f.world.invokeNativeArabiaLifecycleVirtual=(area,table,slot)=>{calls.push([area===f.area,table===f.area.field0,slot,f.world.forceNativeArabiaThemedToy]);if(slot===0x8c)f.area.fieldc98.fieldc=toy;};
 // Bring replaces: the room's leaving step for the themed toy (with no hook set), then the entry step for the new one.
 items.bring(room(f),'Snake Basket');assert.deepEqual(calls,[[true,true,0x90,undefined],[true,true,0x8c,'Snake Basket']]);assert.equal('forceNativeArabiaThemedToy'in f.world,false);
 f.world.forceNativeArabiaThemedToy='Nest Bed';items.bring(room(f),'Genie Lamp');assert.deepEqual(calls.slice(2).map(call=>[call[2],call[3]]),[[0x90,'Nest Bed'],[0x8c,'Genie Lamp']]);assert.equal(f.world.forceNativeArabiaThemedToy,'Nest Bed','a hook someone else set is put back');delete f.world.forceNativeArabiaThemedToy;
 // A toy that could not be loaded leaves the link empty.
 f.world.invokeNativeArabiaLifecycleVirtual=()=>{f.area.fieldc98.fieldc=null;};assert.throws(()=>items.bring(room(f),'Genie Lamp'),/^Error: unavailable$/);assert.equal('forceNativeArabiaThemedToy'in f.world,false);
 // An error of the room's own keeps its words and still puts the hook back.
 const fault=Object.assign(Error('native'),{nativeCode:5});f.world.invokeNativeArabiaLifecycleVirtual=()=>{throw fault;};assert.throws(()=>items.bring(room(f),'Genie Lamp'),error=>error===fault);assert.equal('forceNativeArabiaThemedToy'in f.world,false);
});

test('a gift: the first host the game can make is called with the gift draws answered for that call only',()=>{
 const f=fixture(),seen=[],draws=[77,88,99,55],natural=()=>draws.shift();f.world.nextRandom=natural;
 // The room's MakeHostCharacter, as far as the cheat sees it: its host is in, then three draws and a later one.
 const hosts={status:()=>({call:{allowed:true,reason:null},choices:[{id:'arabia-cat',species:'cat'}]}),call(target,hostId){seen.push([target.key,hostId,f.world.nextRandom===natural]);
  f.world.nativeHostGiftCall(NATIVE_ARABIA_HOST_GIFTS);seen.push([f.world.nextRandom()>>2,f.world.nextRandom()>>2,f.world.nextRandom()>>2,f.world.nextRandom===natural,f.world.nextRandom(),draws.length]);}};
 const items=createBrowserCheatRoomItems(f.world,{hosts});items.bring(room(f),'ScarabB');
 assert.deepEqual(seen,[['arabia','arabia-cat',true],[0,0,NATIVE_ARABIA_HOST_GIFTS.indexOf('ScarabB'),true,55,0]],'three draws made and answered, the game\'s own draw again after the third');assert.equal('nativeHostGiftCall'in f.world,false);assert.equal(f.world.nextRandom,natural);
 // A room that never gets as far as its gift draws (no host came) leaves the draws alone.
 hosts.call=()=>{f.world.nextRandom();};draws.push(1);items.bring(room(f),'ScarabA');assert.equal(f.world.nextRandom,natural);assert.equal('nativeHostGiftCall'in f.world,false);
 hosts.call=()=>{f.world.nativeHostGiftCall(NATIVE_ARABIA_HOST_GIFTS);f.world.nextRandom();throw Error('noArrival');};draws.push(1);assert.throws(()=>items.bring(room(f),'ScarabA'),/^Error: host\.noArrival$/);assert.equal(f.world.nextRandom,natural,'put back although only one of the three draws was made');
 // Call's own refusal comes back behind host.; another error keeps its words. The hook is gone either way.
 hosts.call=()=>{throw Error('noArrival');};assert.throws(()=>items.bring(room(f),'ScarabA'),/^Error: host\.noArrival$/);assert.equal('nativeHostGiftCall'in f.world,false);
 const fault=Error('The native stack is not empty.');hosts.call=()=>{throw fault;};assert.throws(()=>items.bring(room(f),'ScarabA'),error=>error===fault);assert.equal('nativeHostGiftCall'in f.world,false);
 hosts.status=()=>({call:{allowed:true,reason:null},choices:[]});assert.throws(()=>items.bring(room(f),'ScarabA'),/^Error: host\.noHosts$/);
});

test('the gift draws: every draw is still made, two chances accepted, then the asked gift; another room\'s gift changes nothing',()=>{
 let made=0;const natural=function(){made++;return 9999;},world={nextRandom:natural},disarm=armBrowserCheatHostGift(world,'b');
 world.nativeHostGiftCall(['x','y']);assert.equal(world.nextRandom,natural,'not this room\'s gift');
 world.nativeHostGiftCall(['a','b','c']);assert.notEqual(world.nextRandom,natural);
 assert.deepEqual([world.nextRandom()>>2,world.nextRandom()>>2,(world.nextRandom()>>2)%3,world.nextRandom(),world.nextRandom()],[0,0,1,9999,9999]);assert.equal(made,5);assert.equal(world.nextRandom,natural);
 disarm();assert.equal('nativeHostGiftCall'in world,false);assert.equal(world.nextRandom,natural);
 // A draw function the world only inherits is left inherited.
 const inherited=Object.create({nextRandom:natural}),off=armBrowserCheatHostGift(inherited,'a');inherited.nativeHostGiftCall(['a']);assert.equal(Object.hasOwn(inherited,'nextRandom'),true);off();assert.equal(Object.hasOwn(inherited,'nextRandom'),false);assert.equal(inherited.nextRandom,natural);
});

// MakeHostCharacter after its host is in, cut from the room's source as the rooms' goal tests cut it.
const sprite=()=>({execution:{field130:{field4:0}}}); //its link head resolves to +130 itself
function hostGoal(file,until,giver,table,draws,world){
 const source=readFileSync(new URL('../../web/petz/'+file,import.meta.url),'utf8'),start=source.indexOf(' function makeHost(area){'),end=source.indexOf(until,start);assert.ok(start>0&&end>start);
 const given=[],ring=()=>{const r={};r.field4=r;r.field8=r;return r;},host={execution:{field3d50:{field0:{}}}};let made=0;world.nextRandom=()=>{made++;return draws.shift()<<2;};
 const makeHost=Function('invoke','assign','rand',giver,'createNativePetAreaExit','tables','createNativeGoalTokens','createNativeGoalInsertion','assign2','links','call','world',
  `const nil=x=>x===null||x===0,HOST=[],${table.name}=${JSON.stringify(table.rows)},nativeArabiaTables=tables,nativeSouthSeasTables=tables;${source.slice(start,end)};return makeHost;`)(
  ()=>host,(link,target)=>{link.fieldc=target;},()=>world.nextRandom()>>2,(to,gift)=>{given.push(gift);return sprite();},()=>({invoke(){}}),()=>({hostLink:{}}),
  ()=>({constructParameterizedGoal(goal){goal.field40={fielde4:ring(),fieldd0:ring(),fieldc0:ring(),field18:ring(),field8:ring()};goal.field18=ring();goal.field8=ring();}}),()=>({addGoal(){}}),()=>{},{link(){}},()=>({}),world);
 makeHost({field0:{module:{}},flagc84:0,fieldc6c:{fieldc:null}});return{given,made};
}
test('Arabia and the South Seas: a called host\'s MakeHostCharacter takes the asked gift; without the call its draws decide',()=>{
 const rooms=[['native-arabia-lifecycle.js',' // 10001df6','giveGem',{name:'GEMS',rows:[...NATIVE_ARABIA_HOST_GIFTS]},'ScarabA',[0,0,4]],['native-south-seas-lifecycle.js',' // 100022c5','giveGift',{name:'GIFTS',rows:[...NATIVE_SOUTH_SEAS_HOST_GIFTS]},NATIVE_SOUTH_SEAS_HOST_GIFTS[5],[49,9,5]]];
 for(const [file,until,giver,table,gift,lucky]of rooms){
  const base={global66acf8:sprite(),global66a338:sprite()};
  assert.deepEqual(hostGoal(file,until,giver,table,[99,99,99],{...base}),{given:[],made:1},file+': the goal chance fails, one draw');
  assert.deepEqual(hostGoal(file,until,giver,table,[...lucky],{...base}),{given:[gift],made:3},file+': its own draws can give the same gift');
  const asked={...base};armBrowserCheatHostGift(asked,gift);assert.deepEqual(hostGoal(file,until,giver,table,[99,99,99],asked),{given:[gift],made:3},file+': asked, with the three draws still made');
  const other={...base};armBrowserCheatHostGift(other,'Striped Circus Ball');assert.deepEqual(hostGoal(file,until,giver,table,[99,99,99],other),{given:[],made:1},file+': another room\'s gift');
 }
});

test('the Circus: a called host\'s MakeHostCharacter takes the asked ball through its own gift steps',()=>{
 for(const index of [0,1]){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeCircusHostStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)};
  const module={container:'Area/Circus.env',sha256:NATIVE_CIRCUS_MODULE_SHA256},tables=nativeCircusAreaTables(module),area=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xcc8),'circus');
  area.field0=tables.root;area.flagc84=0;const ref=area.fieldc6c;ref.field0=tables.hostLink;ref.field4=ref;ref.field8=ref;ref.fieldc=null;
  const actor=()=>{const a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),s=a.execution;s.field0={address:0x5b7e28};s.field130={field4:0x4aa8};const head=s.field4bd8;head.field4=head;head.field8=head;head.field0={address:0x5a76d0};return a;};
  const host=actor(),toy=actor(),events=[],draws=[99,99,1-index];host.execution.field3d50={field0:{address:0x5bf1ec}};
  Object.assign(world,{resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)],global66acf8:actor(),global66a338:actor(),nextRandom:()=>{assert.ok(draws.length,'unexpected RNG draw');return draws.shift()*4;},
   createNativeCircusHostCharacter:(a,t,...args)=>{assert.deepEqual(args,NATIVE_CIRCUS_HOST_ARGUMENTS);return host;},clearNativeCircusHostGoals:()=>events.push('clear'),addNativeCircusHostGoal:(a,g)=>events.push(g.field8.fieldc===toy?'gift-goal':'empty-goal'),
   loadNativeCircusGift:(type,path,selector)=>{events.push(['load',type,read(path),selector]);return toy;},castNativeHostToyDownload:a=>a,invokeNativeCircusGiftVirtual:(a,t,slot)=>events.push(slot),moveNativeCircusGiftHere:()=>events.push('move'),
   invokeNativeCircusHostPetVirtual:()=>11,attachNativeCircusHostGift:(a,t,gift,ball)=>events.push(['attach',gift===toy,ball])});
  armBrowserCheatHostGift(world,NATIVE_CIRCUS_HOST_GIFTS[index]);
  createNativeCircusHost(world).makeHost(area);
  assert.deepEqual(events,[['load',2,NATIVE_CIRCUS_HOST_GIFTS[index],0],0x2d8,'move',['attach',true,11],0x274,'clear','gift-goal']);assert.equal(draws.length,0,'the three draws were made');assert.equal(area.fieldc78,host);assert.equal(area.flagc84,1);
  assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});

// The Wild West's InitTemp fixture (tests/petz/native-wild-west-room-contents.test.mjs), for one toy now.
function west(draws=[]){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),events=[],frames=[];
 const world={...heap.hostServices,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:3}),getNativeWildWestContentsStackBytes:(_a,n)=>{const p=new Uint8Array(n).fill(0xa5);frames.push(p);return p;},getShlGlobals:()=>({field2ac:{field0:0,field4:0,field8:1024,fieldc:768}}),
  nextRandom:()=>{assert.ok(draws.length,'unexpected CRT draw');return draws.shift()*4;},mapNativeLoadInfoId:()=>1234,getRawMemoryErrorState:()=>({}),reportRawMemoryDiagnostic:()=>{}};
 const area=createNativeWildWestAreaConstruction(world).construct(world.allocateNativePetConstruction(0xcb0),{container:'Area/Wild West.env',sha256:NATIVE_WILD_WEST_MODULE_SHA256});
 const actor=kind=>{const a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3c6c),'alpo');a.execution.field0={kind};a.execution.field3b64=area;return a;};
 world.constructNativeWildWestRoomProp=kind=>{events.push(['construct',kind]);return actor(kind);};world.initializeNativeWildWestRoomProp=kind=>events.push(['init',kind]);
 world.invokeNativeWildWestContentsAreaVirtual=(a,t,slot,...args)=>{if(slot===0xbc)return 560;assert.equal(slot,0x20);events.push(['fill',read(args[0]),args[1],[args[2].field0,args[2].field4]]);return actor(read(args[0]));};
 world.invokeNativeWildWestContentsActorVirtual=(a,t,slot,...args)=>events.push(['virtual',a.execution.field0.kind,slot,...args.map(p=>p&&p.field0!==undefined?[p.field0,p.field4]:p)]);
 world.loadNativeWildWestFoundToy=(type,path,selector)=>{events.push(['load',type,read(path),selector]);return actor('found');};world.castNativeHostToyDownload=x=>x;world.moveNativeWildWestFoundToyHere=a=>events.push(['here',a.execution.field0.kind]);
 return{heap,world,area,events,frames,draws,api:createNativeWildWestRoomContents(world)};
}
test('the Wild West: one of InitTemp\'s toys now is that branch alone, with its placement draws and no chance draw',()=>{
 for(const path of NATIVE_WILD_WEST_FOUND_TOYS){const f=west([120,45]),toy=f.api.makeToy(f.area,base(path));
  assert.deepEqual(f.events.map(e=>e[0]==='virtual'&&e[2]===0x38?['point',...e.slice(-2)]:e),[['load',2,path,0],['virtual','found',0x2d8,1,0],['point',170,655],['here','found']],path);
  assert.equal(f.area.fieldc90,toy);assert.equal(f.draws.length,0);assert.equal(f.frames[0].length,200);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});}
 const tortoise=west(),t=tortoise.api.makeToy(tortoise.area,'Desert Tortoise');assert.deepEqual(tortoise.events,[['fill','Desert Tortoise',0,[600,500]]]);assert.equal(tortoise.area.fieldc98,t);assert.equal(tortoise.area.fieldc9c,null);
 const weed=west([920,107]),w=weed.api.makeToy(weed.area,'Tumbleweedz');assert.deepEqual(weed.events,[['fill','Tumbleweedz',0,[970,717]]]);assert.equal(weed.area.fieldc9c,w);assert.equal(weed.area.fieldc98,null);assert.equal(weed.draws.length,0);
 const other=west();assert.equal(other.api.makeToy(other.area,'Coconut'),null);assert.deepEqual(other.events,[]);assert.deepEqual(other.heap.stackDiagnostics(),{frames:0,bytes:0});
 // The same placements InitTemp gives its own draws (the room's test: 0,3 the find; 120,45 its point; 0,0 the two chances; 920,107 the Tumbleweedz point).
 const whole=west([0,3,120,45,0,0,920,107]);whole.api.initTemp(whole.area);
 assert.deepEqual(whole.events.filter(e=>e[0]==='load'||e[0]==='fill'||e[2]===0x38).map(e=>e[0]==='virtual'?e.slice(-2):e),[['load',2,NATIVE_WILD_WEST_FOUND_TOYS[3],0],[170,655],['fill','Desert Tortoise',0,[600,500]],['fill','Tumbleweedz',0,[970,717]]]);
});

// The cheat in the Wild West fixture: the installed toys, the game's kind and the current Area.
function westCheat(draws){
 const f=west(draws),toys=browserCheatRoomItemTable('wildWest'),size=0x430,backing=f.world.allocateNativePetConstruction(size*toys.length);f.heap.bytes(backing).fill(0);
 toys.forEach((item,i)=>{const b=f.heap.bytes(backing,i*size,size);b.set(ansi(item.name),0x102);b.set(ansi(item.path),0x202);});
 Object.assign(f.world,{global66a348:backing,global66a34c:toys.length,global66a820:f.area,getShlGlobals:()=>({field278:2,field2ac:{field0:0,field4:0,field8:1024,fieldc:768}})});
 // +6c(1) of a fixture toy (no module table): recorded, and marked as the game marks it.
 f.world.invokeUnknownNativeToyUpdateVirtual=(actor,table,slot,...args)=>{f.events.push(['virtual',table.kind,slot,...args]);if(slot===0x6c)actor.execution.flag1c8=args[0];};
 const marked=f.world.invokeNativeWildWestContentsActorVirtual;f.world.invokeNativeWildWestContentsActorVirtual=(actor,table,slot,...args)=>{if(slot===0x6c)actor.execution.flag1c8=args[0];return marked(actor,table,slot,...args);};
 // A toy the fixture makes starts unmarked (its storage is filled with 0xa5).
 const unmarked=make=>(...args)=>{const made=make(...args);if(made?.execution)made.execution.flag1c8=0;return made;};
 f.world.loadNativeWildWestFoundToy=unmarked(f.world.loadNativeWildWestFoundToy);f.world.invokeNativeWildWestContentsAreaVirtual=unmarked(f.world.invokeNativeWildWestContentsAreaVirtual);f.area.field9d4=null;
 return{...f,items:createBrowserCheatRoomItems(f.world,{hosts:callable}),room:{area:f.area,key:'wildWest',label:'Wild West'},asked:()=>f.events.filter(e=>e[0]==='virtual'&&e[2]===0x6c).length};
}
test('Bring replaces in the Wild West: a found toy by KillTemp\'s own step, a Tumbleweedz while the Area hosts it; a toy taken away is left',()=>{
 // KillTemp's found-toy step alone: +6c(1) and the slot cleared while the Area hosts the toy; otherwise nothing.
 const alone=west([120,45]),find=alone.api.makeToy(alone.area,'Arrowhead');alone.events.length=0;alone.api.killFound(alone.area);
 assert.deepEqual(alone.events,[['virtual','found',0x6c,1]]);assert.equal(alone.area.fieldc90,null);alone.api.killFound(alone.area);assert.equal(alone.events.length,1,'an empty slot asks for nothing');
 const away=west([120,45]),taken=away.api.makeToy(away.area,'Fossil');taken.execution.field3b64=null;away.events.length=0;away.api.killFound(away.area);assert.deepEqual(away.events,[]);assert.equal(away.area.fieldc90,taken,'a find taken out of the room is left, as on leaving');
 // Found toys share one slot: each Bring sends the earlier find away first.
 const f=westCheat([120,45,120,45,120,45]);f.items.bring(f.room,'Arrowhead');const first=f.area.fieldc90;assert.equal(f.asked(),0);
 f.items.bring(f.room,'Fossil');const second=f.area.fieldc90;assert.notEqual(second,first);assert.equal(first.execution.flag1c8,1,'the earlier find is asked to go');assert.equal(second.execution.flag1c8&255,0);assert.equal(f.asked(),1);
 second.execution.field3b64=null;f.items.bring(f.room,'Longhorn Skull');assert.equal(second.execution.flag1c8&255,0,'a find the player took away stays');assert.equal(f.asked(),1);assert.notEqual(f.area.fieldc90,second);
 // Tumbleweedz: the one in +c9c goes while the Area hosts it; the found toy and the tortoise are other branches.
 const g=westCheat([120,45,920,107,920,107,920,107,920,107]);g.items.bring(g.room,'Arrowhead');g.items.bring(g.room,'Desert Tortoise');const find2=g.area.fieldc90,tortoise=g.area.fieldc98;
 g.items.bring(g.room,'Tumbleweedz');const weed=g.area.fieldc9c;assert.equal(g.asked(),0);
 g.items.bring(g.room,'Tumbleweedz');const weed2=g.area.fieldc9c;assert.notEqual(weed2,weed);assert.equal(weed.execution.flag1c8,1);assert.equal(g.asked(),1);
 assert.deepEqual([find2.execution.flag1c8&255,tortoise.execution.flag1c8&255,weed2.execution.flag1c8&255],[0,0,0],'only the same branch is replaced');assert.equal(g.area.fieldc90,find2);assert.equal(g.area.fieldc98,tortoise);
 weed2.execution.field3b64=tortoise;g.items.bring(g.room,'Tumbleweedz');assert.equal(weed2.execution.flag1c8&255,0,'one a pet carries stays');assert.equal(g.asked(),1);
 const weed3=g.area.fieldc9c;weed3.execution.flag1c8=1;g.items.bring(g.room,'Tumbleweedz');assert.equal(g.asked(),1,'one already going is not asked again');
 assert.throws(()=>g.items.bring(g.room,'Desert Tortoise'),/^Error: present$/,'the tortoise is one at a time, not replaced');
 assert.deepEqual(g.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('Bring can replace a Wild West Tumbleweedz after its actual destructor frees the old room owner',()=>{
 const f=westCheat([920,107,920,107]),module={container:'Toyz/Tumbleweedz.toy',sha256:NATIVE_TUMBLEWEED_SHA256};
 const shell=f.world.getShlGlobals();shell.flag2d=1;
 Object.assign(f.world,{getShlGlobals:()=>shell,getNativeTumbleweedStackBytes:(_a,n)=>new Uint8Array(n),global66a094:null,
  global66a810:{field34:[{fieldc:f.area}],field38:1,field4c:null,field50:0}});
 const make=()=>createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c7c),module);
 const unrelated=make(),before=f.heap.diagnostics().heapAllocations,retiring=make();f.area.fieldc9c=retiring;f.area.fieldc98=unrelated;
 // Offscreen rolling requests +6c(1); Crib later invokes this same deleting destructor.
 // The old raw room slot must be cleared before a later Bring reads it.
 retiring.execution.field3b64=null;
 createNativeActorDeletion(f.world).invoke(retiring,retiring.execution.field0,0,1);
 assert.throws(()=>f.heap.bytes(retiring),/freed|live|released/,'strict freed-owner access stays rejected');
 assert.equal(f.heap.diagnostics().heapAllocations,before,'the deleting wrapper frees the actor and its constructed members');
 f.items.bring(f.room,'Tumbleweedz');
 assert.equal(f.area.fieldc98,unrelated,'another raw room slot is untouched');
 assert.notEqual(f.area.fieldc9c,retiring);assert.equal(f.asked(),0,'no second removal of the retired toy');
 // A replacement may already own +c9c while the previous weed is awaiting deletion.
 // Retiring that older actor must not clear the replacement.
 const older=make(),replacement=make();f.area.fieldc9c=replacement;
 createNativeActorDeletion(f.world).invoke(older,older.execution.field0,0,1);
 assert.equal(f.area.fieldc9c,replacement);
 createNativeActorDeletion(f.world).invoke(replacement,replacement.execution.field0,0,1);
 assert.equal(f.area.fieldc9c,null);
 f.items.bring(f.room,'Tumbleweedz');assert.equal(f.asked(),0);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('the request is routed by the room it was made for, takes a room and an item, and has its own control key',async()=>{
 const f=fixture(),rooms=createBrowserCheatRooms(f.world);let made=0;f.world.invokeNativeArabiaLifecycleVirtual=(area,table,slot)=>{if(slot===0x8c){made++;f.area.fieldc98.fieldc={execution:{}};}};
 const snapshot=rooms.snapshot();assert.equal(snapshot.id,'arabia');assert.deepEqual(snapshot.items.items.map(item=>item.id),[...NATIVE_ARABIA_THEMED_TOYS,...NATIVE_ARABIA_HOST_GIFTS]);
 assert.throws(()=>rooms.apply({action:'bring-room-item',roomId:'wildWest',itemId:'Arrowhead'}),/room changed/);assert.equal(made,0);
 rooms.apply({action:'bring-room-item',roomId:'arabia',itemId:'Nest Bed'});assert.equal(made,1);
 assert.throws(()=>rooms.apply({action:'bring-room-item',roomId:'arabia',itemId:'Arrowhead'}),/^Error: changed$/);
 // The Editor or a custom playscene: no room, so nothing is listed and every request is refused.
 f.world.global66a810={field4:{fieldc:null}};assert.equal(rooms.snapshot(),null);assert.throws(()=>rooms.apply({action:'bring-room-item',roomId:'arabia',itemId:'Nest Bed'}),/room changed/);assert.equal(made,1);
 assert.equal(browserCheatControlKey('bring-room-item'),'menu.options.cheat_options.room_item');
 const calls=[],gate={allowed:true},state={state:'initialized',phase:2},service={snapshot:()=>({ready:true}),apply(){}};
 const api=createBrowserCheatOptions({runtimeSnapshot:()=>state,run:operation=>operation(),inventory:service,pets:{snapshot:()=>[],apply(){}},rooms:{snapshot:()=>({id:'arabia'}),apply:request=>{calls.push(request);}},actionAllowed:()=>gate.allowed});
 for(const request of [{action:'bring-room-item'},{action:'bring-room-item',roomId:'arabia'},{action:'bring-room-item',roomId:'arabia',itemId:''},{action:'bring-room-item',roomId:'arabia',itemId:7},{action:'bring-room-item',roomId:'arabia',itemId:'Nest Bed',hostId:'arabia-cat'},{action:'bring-room-item',itemId:'Nest Bed'}])
  await assert.rejects(async()=>api.apply(request),TypeError);
 const request={action:'bring-room-item',roomId:'arabia',itemId:'Nest Bed'};await api.apply(request);assert.deepEqual(calls,[request]);assert.notEqual(calls[0],request,'copied before it runs');
 gate.allowed=false;await assert.rejects(api.apply(request),/This cheat is disabled for this game\./);assert.equal(calls.length,1,'the game side refuses a disabled cheat');
});
