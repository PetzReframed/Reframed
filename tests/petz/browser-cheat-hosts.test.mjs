import test from 'node:test';
import assert from 'node:assert/strict';
import {browserCheatHostButtons,createBrowserCheatHosts} from '../../web/petz/browser-cheat-hosts.js';
import {createBrowserCheatRooms} from '../../web/petz/browser-cheat-rooms.js';
import {createBrowserHostSettings} from '../../web/petz/browser-host-options.js';
import {createNativeHostCharacter} from '../../web/petz/native-host-character.js';
import {markNativeRoomHostKind} from '../../web/petz/native-room-host-list.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeArabiaConstruction,NATIVE_ARABIA_MODULE_SHA256} from '../../web/petz/native-arabia-construction.js';
import {NATIVE_ARABIA_HOST_ARGUMENTS} from '../../web/petz/native-arabia-lifecycle.js';
// Cheat Options > Rooms > Hosts (browser-cheat-hosts.js): what Call and Send back allow and why, and that they reach
// the room's MakeHostCharacter / CreateHostCharacter and the original leaving steps.
const ansi=text=>Uint8Array.from(text+'\0',c=>c.charCodeAt(0));
function fixture({mode=2,breeds=true}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),shell={flag3f0:0,field278:mode,field2ac:{left:0,top:0,right:800,bottom:600}},settings=createBrowserHostSettings(),loads=[];
 const world={...heap.hostServices,nativeHostOptions:settings,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:3}),getShlGlobals:()=>shell,getNativeHostCharacterStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),
  mapNativeLoadInfoId:()=>3001,initializeNativeSavedGuid46cfa0:()=>{},loadNativeHostCharacterPet:(type,path,selector)=>{loads.push({type,path:String.fromCharCode(...path.subarray(0,path.indexOf(0))),selector});return null;},global66a338:{cursor:true},global66acf8:{empty:true}};
 const area=createNativeArabiaConstruction(world).construct(world.allocateNativePetConstruction(0xcb4),{container:'Area/Arabia.env',sha256:NATIVE_ARABIA_MODULE_SHA256});world.global66a820=area;world.global66a810={field4:{fieldc:area}};
 // Two installed breed rows (s_DownloadedPetz: class id +0, file +202): Arabia's Mutt and Siamese.
 if(breeds){const rows=world.allocateNativePetConstruction(0x430*2);heap.bytes(rows).fill(0);for(const [i,id,file]of [[0,0x3f5,'\\Resource\\Dogz\\Mutt.dog'],[1,0x3ec,'\\Resource\\Catz\\Siamese.cat']]){const b=heap.bytes(rows,i*0x430,0x430);new DataView(b.buffer,b.byteOffset,4).setInt16(0,id,true);b.set(ansi(file),0x202);}world.global66a598=rows;world.global66a59c=2;}
 let draws=0,sample=0;world.nextRandom=()=>{draws++;return sample;};
 return{heap,world,area,shell,settings,loads,draws:()=>draws,setSample:value=>{sample=value;}};
}
// A host in the link as its fields read: the rectangle (+140), the entry countdown (+4928), +4b8a and its goals.
function visitor(f,fields={}){const utility={},goals=Array.from({length:10},()=>({field4:-1}));const host={execution:{field0:{address:0x1234},flag1c8:0,flag4b8a:0,field4928:0,field140:300,field144:300,field148:420,field14c:400,field3c38:null,field4aec:utility,field3d50:{field14:goals},...fields}};f.area.fieldc6c.fieldc=host;return{host,utility,goals};}
const room=f=>({area:f.area,key:'arabia',label:'Arabia'});

test('Call and Send back reasons follow the room, its hosts and Hosts Options, in the order the panel shows them',()=>{
 assert.deepEqual(browserCheatHostButtons(),{call:{allowed:false,reason:'noHosts'},send:{allowed:false,reason:'noHosts'}});
 assert.deepEqual(browserCheatHostButtons({choices:2}),{call:{allowed:true,reason:null},send:{allowed:false,reason:'none'}});
 assert.equal(browserCheatHostButtons({choices:2,policy:'policy',hosts:[{state:'present'}]}).call.reason,'policy','Hosts Options No hosts is not overridden');
 assert.equal(browserCheatHostButtons({choices:2,policy:'allOff'}).call.reason,'allOff');
 for(const state of ['arriving','present','leaving'])assert.equal(browserCheatHostButtons({choices:2,hosts:[{state}]}).call.reason,'present','one host at a time');
 assert.deepEqual(browserCheatHostButtons({choices:1,hosts:[{state:'present'}],limit:2}).call,{allowed:true,reason:null},'below the most at once');
 assert.equal(browserCheatHostButtons({choices:0,hosts:[{state:'present'},{state:'arriving'}],limit:2}).call.reason,'full');assert.equal(browserCheatHostButtons({choices:0,hosts:[{state:'present'}],limit:2}).call.reason,'full','no other kind left');
 assert.deepEqual(browserCheatHostButtons({choices:2,hosts:[{state:'present'}]}).send,{allowed:true,reason:null});
 for(const state of ['arriving','leaving'])assert.equal(browserCheatHostButtons({choices:2,hosts:[{state}]}).send.reason,state);
 assert.equal(browserCheatHostButtons({choices:2,hosts:[{state:'present',held:true}]}).send.reason,'held');
 assert.equal(browserCheatHostButtons({choices:2,miniGame:true,pets:3}).call.reason,'miniGame');
 assert.equal(browserCheatHostButtons({choices:2,pets:3}).call.reason,'pets');assert.equal(browserCheatHostButtons({choices:2,pets:2}).call.allowed,true,'CreateHostCharacter refuses only more than two pets');
 assert.deepEqual(browserCheatHostButtons({choices:2,changing:true}),{call:{allowed:false,reason:'changing'},send:{allowed:false,reason:'changing'}});
});

test('the room state: the hosts this game can make, the visitor arriving, here or leaving, and Hosts Options',()=>{
 const f=fixture(),hosts=createBrowserCheatHosts(f.world);let s=hosts.status(room(f));
 assert.deepEqual(s.choices,[{id:'arabia-dog',species:'dog'},{id:'arabia-cat',species:'cat'}]);assert.equal(s.current,null);assert.deepEqual(s.call,{allowed:true,reason:null});assert.equal(s.send.reason,'none');
 f.shell.field278=0;assert.deepEqual(hosts.status(room(f)).choices.map(c=>c.id),['arabia-cat'],'a Catz game makes only the cat');f.shell.field278=1;assert.deepEqual(hosts.status(room(f)).choices.map(c=>c.id),['arabia-dog']);f.shell.field278=2;
 const elsewhere=fixture();assert.equal(createBrowserCheatHosts(elsewhere.world).status(room(fixture())).call.reason,'changing','the room is not the current Area');
 const bare=fixture({breeds:false});assert.deepEqual(createBrowserCheatHosts(bare.world).status(room(bare)).call,{allowed:false,reason:'noHosts'},'breeds not installed');
 f.settings.set('arabia','none');assert.equal(hosts.status(room(f)).call.reason,'policy');f.settings.apply({...f.settings.snapshot(),arabia:'original',disableAll:true});assert.equal(hosts.status(room(f)).call.reason,'allOff');f.settings.apply({...f.settings.snapshot(),disableAll:false});
 f.area.field9d4={flag14:1};assert.equal(hosts.status(room(f)).call.reason,'miniGame');f.area.field9d4={flag14:0};assert.equal(hosts.status(room(f)).call.allowed,true);f.area.field9d4=null;
 const v=visitor(f,{field4928:20,field140:-560,field148:-440});s=hosts.status(room(f));assert.deepEqual(s.current,{id:null,state:'arriving',held:false,send:{allowed:false,reason:'arriving'}});assert.deepEqual(s.hosts,[s.current]);assert.equal(s.call.reason,'present');assert.equal(s.send.reason,'arriving');
 v.host.execution.field4928=0;assert.equal(hosts.status(room(f)).current.state,'arriving','still wholly beyond the left edge');
 v.host.execution.field140=-20;v.host.execution.field148=100;s=hosts.status(room(f));assert.equal(s.current.state,'present');assert.equal(s.send.allowed,true);
 v.host.execution.field3c38=f.world.global66a338;assert.equal(hosts.status(room(f)).send.reason,'held');v.host.execution.field3c38=null;
 v.host.execution.flag4b8a=1;assert.equal(hosts.status(room(f)).current.state,'present','+4b8a alone is any state\'s scratch flag');
 v.goals[0]={field4:34,field8:{fieldc:v.utility}};assert.equal(hosts.status(room(f)).current.state,'leaving');
 v.goals[0]={field4:42,field3c:3};assert.equal(hosts.status(room(f)).current.state,'leaving','hostPassThrough walking off');v.goals[0]={field4:42,field3c:1};assert.equal(hosts.status(room(f)).current.state,'present');
 v.host.execution.flag1c8=1;assert.equal(hosts.status(room(f)).current.state,'leaving','marked for deletion');
 const other=createBrowserCheatRooms(f.world);assert.equal(other.snapshot().hosts.current.state,'leaving');assert.deepEqual(other.hostStatus().room,{id:'arabia',name:'Arabia'});
 f.world.global66a810={field4:{fieldc:null}};assert.deepEqual(other.hostStatus(),{room:null,hosts:null,visits:{mostAtOnce:1,withManyPets:false}},'the Editor or a custom playscene');
});

test('Call lists only the hosts that are on in Local Files\' Hosts folder',()=>{
 const f=fixture(),hosts=createBrowserCheatHosts(f.world);f.world.nativeContentSwitch={has:(folder,name)=>folder==='hostz'&&name==='mt-arabhost.lnz'};
 assert.deepEqual(hosts.status(room(f)).choices.map(c=>c.id),['arabia-cat']);assert.equal(hosts.status(room(f)).call.allowed,true);
 assert.equal(hosts.status(room(f)).unticked,1);
 // Called for the host that became unticked since the list was read: the request is refused as changed.
 assert.throws(()=>hosts.call(room(f),'arabia-dog'),/^Error: changed$/);assert.deepEqual(f.loads,[]);
 // Nothing left to call only because of the boxes: the reason says so, also with the other host here below the most at once.
 f.world.nativeContentSwitch={has:()=>true};let s=hosts.status(room(f));assert.deepEqual([s.call,s.choices,s.unticked],[{allowed:false,reason:'localFiles'},[],2]);
 f.world.nativeContentSwitch={has:(folder,name)=>name==='si-arabhost.lnz'};f.world.nativeHostLimit=2;const v=visitor(f,{field140:-20,field148:100});markNativeRoomHostKind(v.host,'dog');
 s=hosts.status(room(f));assert.deepEqual([s.call,s.choices,s.unticked],[{allowed:false,reason:'localFiles'},[],1]);
 f.world.nativeContentSwitch={has:()=>false};assert.deepEqual(hosts.status(room(f)).choices.map(c=>c.id),['arabia-cat'],'ticked again: the other host can be called');
});

test('Call runs the room\'s MakeHostCharacter: CreateHostCharacter accepts both draws and loads the called breed',()=>{
 for(const [species,path]of [['cat','\\Resource\\Catz\\Siamese.cat'],['dog','\\Resource\\Dogz\\Mutt.dog']]){
  const f=fixture(),hosts=createBrowserCheatHosts(f.world);f.area.flagc84=1;
  assert.throws(()=>hosts.call(room(f),'arabia-'+species),/^Error: noArrival$/,'no pet is made by this fixture');
  assert.deepEqual(f.loads,[{type:0,path,selector:0}],'the called breed, past both arrival draws (each 0, so a natural visit stops at the first)');
  assert.equal(f.draws(),3,'two arrival draws and the species draw, as a visit: the repeat-visit skip was cleared');
  assert.equal(f.area.flagc84,1,'the visit flag is put back when no host comes');assert.equal('nativeHostCharacterCall' in f.world,false);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
 const f=fixture(),hosts=createBrowserCheatHosts(f.world);f.settings.set('arabia','none');assert.throws(()=>hosts.call(room(f),'arabia-cat'),/^Error: policy$/);
 f.settings.set('arabia','original');assert.throws(()=>hosts.call(room(f),'snowScene-cat'),/^Error: changed$/);visitor(f);assert.throws(()=>hosts.call(room(f),'arabia-cat'),/^Error: present$/);
 assert.deepEqual([f.loads,f.draws()],[[],0],'refused calls make no draw and load nothing');
 // Without the cheat the same draws stop CreateHostCharacter at the first (the original rule is unchanged).
 const g=fixture();assert.equal(createNativeHostCharacter(g.world).create(g.area,...NATIVE_ARABIA_HOST_ARGUMENTS),null);assert.equal(g.draws(),1);assert.deepEqual(g.loads,[]);
});

test('Send back gives the host the original leaving steps: off-edge point, utility, goals cleared, detached, +4b8a and goal 34 at 99',()=>{
 const f=fixture(),calls=[],hosts=createBrowserCheatHosts(f.world);
 const host=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');f.heap.bytes(host).fill(0);
 const linkable=extra=>{const r={field130:{field4:0},...extra};r.head={field4:null,field8:null};r.head.field4=r.head;r.head.field8=r.head;return r;};
 f.world.resolveReferenceLinkHead=resource=>resource.head;
 const utility=linkable({execution:{field0:{address:0x4321},field140:0,field144:0,field148:20,field14c:20}});f.world.global66acf8=linkable({empty:true});
 const goals=Array.from({length:10},()=>({field4:-1})),manager={field0:{address:0x9999},field10:host,field14:goals};
 const s=host.execution;s.field0={address:0x1234};s.field4aec=utility;s.field3d50=manager;s.field3e04=120;s.field140=300;s.field144=300;s.field148=420;s.field14c=400;f.area.fieldc6c.fieldc=host;
 f.world.invokeUnknownNativePetBiorhythmPositionVirtual=(a,t,slot,owner,out)=>{calls.push(['+984',slot,a===host&&owner===host]);out.field0=-240;out.field4=350;};
 f.world.invokeNativeDrawPointVirtual=(a,t,slot,...args)=>{calls.push(['utility',slot,a===utility,...args]);};
 f.world.invokeNativePetAreaExitVirtual=(a,m,t,slot,...args)=>{calls.push(['manager',slot,m===manager,...args]);};
 f.world.invokeUnknownNativePetGoalPauseVirtual=(a,t,slot,...args)=>{calls.push(['pet',slot,...args,s.flag4b8a]);};
 f.world.callNativePetManagerVirtual=(m,slot,goal)=>{calls.push(['add',slot,goal.field4,goal.field38,goal.field8.fieldc===utility,goal.field18.fieldc===f.world.global66acf8,goal.field28,goal.field2c,goal.field30,s.flag4b8a]);};
 hosts.send(room(f));
 assert.deepEqual(calls,[['+984',0x984,true],['utility',0x4c,true,1],['utility',0x208,true],['manager',0x34,true,-1,0],['pet',0x3a0,5,0x29a,0],['add',0x10,34,99,true,true,120,-1,-1,1]]);
 assert.deepEqual([s.field4b70,s.field4b74],[-240,350]);assert.deepEqual([utility.execution.field140,utility.execution.field148],[-250,-230],'the utility sprite stands on the off-edge point');
 assert.equal(f.heap.stackDiagnostics().frames,0);
 s.flag4b8a=0;s.field4928=20;assert.throws(()=>hosts.send(room(f)),/^Error: arriving$/);s.field4928=0;f.area.fieldc6c.fieldc=null;assert.throws(()=>hosts.send(room(f)),/^Error: none$/);
});

test('room requests route Call and Send back by the room they were made for',()=>{
 const f=fixture(),rooms=createBrowserCheatRooms(f.world);
 assert.throws(()=>rooms.apply({action:'call-host',roomId:'wildWest',hostId:'wildWest-cat'}),/room changed/);
 assert.throws(()=>rooms.apply({action:'send-host',roomId:'arabia'}),/^Error: none$/);
 assert.throws(()=>rooms.apply({action:'call-host',roomId:'arabia',hostId:'arabia-cat'}),/^Error: noArrival$/);assert.equal(f.loads.length,1);
});

test('Call and Send back have their own control keys and exact arguments; the live line reads outside the boundary',async()=>{
 const {createBrowserCheatOptions,browserCheatControlKey}=await import('../../web/petz/browser-cheat-options.js');
 assert.equal(browserCheatControlKey('call-host'),'menu.options.cheat_options.host_call');assert.equal(browserCheatControlKey('send-host'),'menu.options.cheat_options.host_send');
 const calls=[],state={state:'initialized',phase:2},denied=new Set(),gate={allowed:true};let entered=0;
 const rooms={snapshot:()=>({id:'arabia'}),apply:request=>{calls.push(request);},hostStatus:()=>({room:{id:'arabia',name:'Arabia'},hosts:{current:null}})};
 const api=createBrowserCheatOptions({runtimeSnapshot:()=>state,allowed:()=>gate.allowed,actionAllowed:action=>!denied.has(action),run:async operation=>{entered++;return operation();},inventory:{snapshot:()=>({}),apply:()=>{}},pets:{snapshot:()=>[],apply:()=>{}},rooms});
 for(const request of [{action:'call-host',roomId:'arabia'},{action:'call-host',roomId:'arabia',hostId:''},{action:'call-host',roomId:'arabia',hostId:'arabia-cat',mode:'day'},{action:'call-host',roomId:'arabia',hostId:'arabia-cat',petId:'p'},{action:'send-host'},{action:'send-host',roomId:'arabia',hostId:''}])assert.throws(()=>api.apply(request),TypeError);
 // Most hosts at once and many pets out are Hosts Options' settings now, not cheat actions.
 for(const request of [{action:'set-host-limit',value:2},{action:'set-host-many-pets',value:true}])assert.throws(()=>api.apply(request),/^TypeError: Unknown cheat action\.$/);
 const {BROWSER_CHEAT_CONTROLS}=await import('../../web/petz/browser-cheat-options.js');assert.equal(['set-host-limit','set-host-many-pets'].some(action=>action in BROWSER_CHEAT_CONTROLS),false);
 await api.apply({action:'call-host',roomId:'arabia',hostId:'arabia-cat'});await api.apply({action:'send-host',roomId:'arabia'});
 assert.deepEqual(calls,[{action:'call-host',roomId:'arabia',hostId:'arabia-cat'},{action:'send-host',roomId:'arabia'}]);
 await api.apply({action:'send-host',roomId:'arabia',hostId:'arabia-cat'});
 assert.deepEqual(calls.slice(2),[{action:'send-host',roomId:'arabia',hostId:'arabia-cat'}]);calls.length=2;
 denied.add('send-host');await assert.rejects(api.apply({action:'send-host',roomId:'arabia'}),/disabled/);assert.equal(calls.length,2);
 const before=entered;assert.deepEqual(api.hostStatus(),{room:{id:'arabia',name:'Arabia'},hosts:{current:null}});assert.equal(entered,before,'read without the exclusive boundary');
 gate.allowed=false;assert.equal(api.hostStatus(),null);gate.allowed=true;state.state='closed';assert.equal(api.hostStatus(),null);
});

test('Most hosts at once and many pets out are Hosts Options\' settings: the state reads them as the game does and sets nothing',()=>{
 const f=fixture(),hosts=createBrowserCheatHosts(f.world),rooms=createBrowserCheatRooms(f.world);
 assert.equal('nativeHostLimit'in f.world||'nativeHostsWithManyPets'in f.world,false,'the cheat publishes nothing');assert.equal('setLimit'in hosts||'setManyPets'in hosts,false);
 assert.deepEqual(hosts.visits(),{mostAtOnce:1,withManyPets:false},'the original without a setting');
 f.world.nativeHostLimit=2;f.world.nativeHostsWithManyPets=true;assert.deepEqual(hosts.status(room(f)).visits,{mostAtOnce:2,withManyPets:true});assert.deepEqual(rooms.hostStatus().visits,{mostAtOnce:2,withManyPets:true});
 f.world.nativeHostLimit=5;assert.equal(hosts.visits().mostAtOnce,1,'a value the rooms would not take reads as theirs: the original');
});
