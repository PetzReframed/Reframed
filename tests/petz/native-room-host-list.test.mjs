import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NATIVE_ROOM_HOSTS} from '../../web/petz/native-room-hosts.js';
import {createBrowserHostSettings} from '../../web/petz/browser-host-options.js';
import {createNativeHostCharacter} from '../../web/petz/native-host-character.js';
import {createNativeRoomHostList,markNativeRoomHostKind,nativeRoomHosts,nativeRoomHostsParked,nativeRoomHostBannersWaiting} from '../../web/petz/native-room-host-list.js';
import {reconcileNativeRoomHost} from '../../web/petz/native-room-host-reconciliation.js';
import {createNativeArabiaLifecycle,NATIVE_ARABIA_HOST_ARGUMENTS} from '../../web/petz/native-arabia-lifecycle.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeArabiaConstruction,NATIVE_ARABIA_MODULE_SHA256} from '../../web/petz/native-arabia-construction.js';
import {nativePhotoPetOrder} from '../../web/petz/native-photo-dialog.js';
// Most hosts at once (native-room-host-list.js): 1 is the original, unchanged; 2 lets a room's dog-slot and cat-slot
// hosts visit together. The room's own pointer keeps the newest host, the hosts it let go stay in the pet roster, and
// room exit, Hosts Options No hosts, CreateHostCharacter, the arrival banner and photo dialog 135 handle every host.
const ansi=t=>Uint8Array.from(t+'\0',c=>c.charCodeAt(0));
function fixture({mode=2,limit}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),shell={flag3f0:0,field278:mode,field368:1000},settings=createBrowserHostSettings(),loads=[],notices=[];
 const world={...heap.hostServices,nativeHostOptions:settings,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:3}),getShlGlobals:()=>shell,getNativeHostCharacterStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),
  mapNativeLoadInfoId:()=>3001,initializeNativeSavedGuid46cfa0:()=>{},loadNativeHostCharacterPet:(type,path)=>{loads.push(String.fromCharCode(...path.subarray(0,path.indexOf(0))));return null;},
  resolveReferenceLinkHead:(actor,offset)=>actor.execution['field'+offset.toString(16)],getNativeApplicationGlobals:()=>({field24:17}),postMessageA:(...args)=>notices.push(args)};
 if(limit!==undefined)world.nativeHostLimit=limit;
 const area=createNativeArabiaConstruction(world).construct(world.allocateNativePetConstruction(0xcb4),{container:'Area/Arabia.env',sha256:NATIVE_ARABIA_MODULE_SHA256});world.global66a820=area;world.global66a810={field4:{fieldc:area}};
 const rows=world.allocateNativePetConstruction(0x430*2);heap.bytes(rows).fill(0);for(const [i,id,file]of [[0,0x3f5,'\\Resource\\Dogz\\Mutt.dog'],[1,0x3ec,'\\Resource\\Catz\\Siamese.cat']]){const b=heap.bytes(rows,i*0x430,0x430);new DataView(b.buffer,b.byteOffset,4).setInt16(0,id,true);b.set(ansi(file),0x202);}world.global66a598=rows;world.global66a59c=2;
 let draws=0,samples=[0],at=0;world.nextRandom=()=>{draws++;return samples[(at++)%samples.length];};
 // A host as the original's KillHostCharacter finds it: a pet (canonical table) with its reference-link head.
 const roster=[];const publish=()=>{const raw=world.allocateNativePetConstruction(Math.max(4,roster.length*4));roster.forEach((actor,i)=>heap.writePointer(raw,i*4,actor));world.global66a85c=raw;world.global66a860=roster.length;};publish();
 function host(kind){const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');heap.bytes(actor).fill(0);const s=actor.execution;s.field0={address:0x5b7e28};s.field130={field4:0x4aa8};s.flag3e14=1;s.field3b64=area;
  const head=s.field4bd8;head.field0={address:0x5a76d0};head.field4=head;head.field8=head;markNativeRoomHostKind(actor,kind);roster.push(actor);publish();return actor;}
 const link=actor=>createNativeReferenceLink(world).assign(area.fieldc6c,actor);
 return{heap,world,area,shell,settings,loads,notices,host,link,draws:()=>draws,samples:(...values)=>{samples=values;at=0;draws=0;loads.length=0;}};
}
// CreateHostCharacter as it was before Most hosts at once (recorded with that code, the same fixture and draws):
// per Shell +278 mode, the CRT samples, then the draws made and the kind of host loaded.
const ORIGINAL={0:[[[0],1,null],[[340],2,'cat'],[[340,340,0],2,'cat'],[[340,340,300],2,'cat'],[[340,0],2,null],[[400,399,199,201],1,null],[[32767,32767,32767],2,'cat']],1:[[[0],1,null],[[340],2,'dog'],[[340,340,0],2,'dog'],[[340,340,300],2,'dog'],[[340,0],2,null],[[400,399,199,201],1,null],[[32767,32767,32767],2,'dog']],2:[[[0],1,null],[[340],3,'cat'],[[340,340,0],3,'dog'],[[340,340,300],3,'cat'],[[340,0],2,null],[[400,399,199,201],1,null],[[32767,32767,32767],3,'cat']]};
const BREED={dog:'\\Resource\\Dogz\\Mutt.dog',cat:'\\Resource\\Catz\\Siamese.cat'};
test('at 1, and with no setting at all, CreateHostCharacter makes exactly the draws and the host it made before',()=>{
 for(const limit of [undefined,1])for(const [mode,rows]of Object.entries(ORIGINAL))for(const [samples,draws,kind]of rows){
  const f=fixture({mode:Number(mode),limit});f.samples(...samples);
  assert.equal(createNativeHostCharacter(f.world).create(f.area,...NATIVE_ARABIA_HOST_ARGUMENTS),null);
  assert.deepEqual({draws:f.draws(),loads:f.loads},{draws,loads:kind?[BREED[kind]]:[]},JSON.stringify({limit,mode,samples}));assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('above 1 a second host is the other kind: the species draw is still made; none comes for a kind here or missing',()=>{
 const f=fixture({limit:2});f.host('cat');f.samples(340);
 assert.equal(createNativeHostCharacter(f.world).create(f.area,...NATIVE_ARABIA_HOST_ARGUMENTS),null);assert.deepEqual([f.draws(),f.loads],[3,[BREED.dog]],'drawn cat, made dog');
 f.host('dog');f.samples(340);assert.equal(createNativeHostCharacter(f.world).create(f.area,...NATIVE_ARABIA_HOST_ARGUMENTS),null);assert.deepEqual([f.draws(),f.loads],[3,[]],'both kinds here');
 const catz=fixture({mode:0,limit:2});catz.host('cat');catz.samples(340);assert.equal(createNativeHostCharacter(catz.world).create(catz.area,...NATIVE_ARABIA_HOST_ARGUMENTS),null);assert.deepEqual([catz.draws(),catz.loads],[2,[]],'a Catz game has no dog host');
 const called=fixture({limit:2});called.host('cat');called.samples(0);called.world.nativeHostCharacterCall={species:'cat'};
 assert.equal(createNativeHostCharacter(called.world).create(called.area,...NATIVE_ARABIA_HOST_ARGUMENTS),null);assert.deepEqual(called.loads,[],'a called kind already here does not come');
 const one=fixture({limit:1});one.host('cat');one.samples(340);assert.equal(createNativeHostCharacter(one.world).create(one.area,...NATIVE_ARABIA_HOST_ARGUMENTS),null);assert.deepEqual(one.loads,[BREED.cat],'at 1 the hosts here are not consulted');
});
test('a host switched off in Local Files is not made: the other comes in its place when it is on and may come, and every draw is made',()=>{
 const off=(...names)=>({has:(folder,name)=>folder==='hostz'&&names.includes(name.toLowerCase())}),make=f=>createNativeHostCharacter(f.world).create(f.area,...NATIVE_ARABIA_HOST_ARGUMENTS);
 let f=fixture();f.world.nativeContentSwitch=off('si-arabhost.lnz');f.samples(340);assert.equal(make(f),null);assert.deepEqual([f.draws(),f.loads],[3,[BREED.dog]],'drawn cat, made dog');
 f.samples(340,340,0);make(f);assert.deepEqual([f.draws(),f.loads],[3,[BREED.dog]],'drawn dog, which is on');
 f.world.nativeContentSwitch=off('mt-arabhost.lnz');f.samples(340,340,0);make(f);assert.deepEqual([f.draws(),f.loads],[3,[BREED.cat]],'drawn dog, made cat');
 f.world.nativeContentSwitch=off();f.samples(340,340,0);make(f);assert.deepEqual([f.draws(),f.loads],[3,[BREED.dog]],'nothing off: the drawn host');
 f.world.nativeContentSwitch=off('mt-arabhost.lnz','si-arabhost.lnz');f.samples(340);make(f);assert.deepEqual([f.draws(),f.loads],[3,[]],'both off: none comes');assert.equal(f.heap.stackDiagnostics().frames,0);
 f=fixture({mode:0});f.world.nativeContentSwitch=off('si-arabhost.lnz');f.samples(340);make(f);assert.deepEqual([f.draws(),f.loads],[2,[]],'a Catz game has no dog host to come instead');
 f=fixture({limit:2});f.host('dog');f.world.nativeContentSwitch=off('si-arabhost.lnz');f.samples(340);make(f);assert.deepEqual([f.draws(),f.loads],[3,[]],'the other host is here already');
 f=fixture();f.world.nativeContentSwitch=off('si-arabhost.lnz');f.samples(0);f.world.nativeHostCharacterCall={species:'cat'};make(f);assert.deepEqual(f.loads,[],'a called host that is off does not come');assert.equal(f.heap.stackDiagnostics().frames,0);
 f=fixture();f.world.nativeContentSwitch=off('mt-arabhost.lnz');f.samples(0);f.world.nativeHostCharacterCall={species:'cat'};make(f);assert.deepEqual(f.loads,[BREED.cat],'a called host that is on comes whatever the other\'s box says');
 f=fixture({mode:1});f.world.nativeContentSwitch=off('mt-arabhost.lnz');f.samples(340);make(f);assert.deepEqual([f.draws(),f.loads],[2,[]],'a Dogz game has no cat host to come instead');
 f=fixture({limit:2});f.host('cat');f.world.nativeContentSwitch=off('mt-arabhost.lnz');f.samples(340);make(f);assert.deepEqual([f.draws(),f.loads],[3,[]],'drawn cat is here, the dog it would flip to is off');
 f=fixture({limit:2});f.host('cat');f.world.nativeContentSwitch=off('si-arabhost.lnz');f.samples(340);make(f);assert.deepEqual([f.draws(),f.loads],[3,[BREED.dog]],'drawn cat is here: the dog, which is on');
});
test('every room hands CreateHostCharacter the breed and LnZ name the Hosts folder lists for it',()=>{
 // A box is kept by its host's LnZ name: a name that differed between a room's own arguments and the list would make the box do nothing.
 const files={arabia:'native-arabia-lifecycle.js',snowScene:'native-snow-scene-lifecycle.js',circus:'native-circus-host.js',southSeas:'native-south-seas-lifecycle.js',wildWest:'native-wild-west-host.js',backYard:'native-back-yard-lifecycle.js'},rooms=NATIVE_ROOM_HOSTS.filter(room=>room.original.length);
 assert.deepEqual(rooms.map(room=>room.key).sort(),Object.keys(files).sort());
 for(const room of rooms){const source=readFileSync(new URL('../../web/petz/'+files[room.key],import.meta.url),'utf8');assert.deepEqual(room.original.map(host=>host.species),['dog','cat']);
  for(const host of room.original)assert.ok(source.includes('0x'+host.breedId.toString(16)+",'"+host.lnz+"'"),room.key+' '+host.lnz);}
});
test('the room test: at 1 exactly "no host in the pointer"; above 1 fewer hosts than the most, the pointer letting its host go',()=>{
 const f=fixture({limit:1}),list=createNativeRoomHostList(f.world),a=f.host('cat');
 assert.equal(list.vacancy(f.area,f.area.fieldc6c),true,'empty pointer');f.link(a);
 assert.equal(list.vacancy(f.area,f.area.fieldc6c),false);assert.equal(f.area.fieldc6c.fieldc,a,'nothing let go at 1');assert.equal(nativeRoomHostsParked(f.world,f.area),false);
 f.world.nativeHostLimit=2;assert.equal(list.vacancy(f.area,f.area.fieldc6c),true);assert.equal(f.area.fieldc6c.fieldc,null,'the pointer lets its host go');assert.equal(nativeRoomHostsParked(f.world,f.area),true);
 assert.deepEqual(nativeRoomHosts(f.world),[a],'the host stays');
 const b=f.host('dog');f.link(b);assert.equal(list.vacancy(f.area,f.area.fieldc6c),false,'two hosts here');assert.equal(f.area.fieldc6c.fieldc,b);
 f.world.nativeHostLimit=1;assert.equal(list.vacancy(f.area,f.area.fieldc6c),false,'lowered to 1 with two here: no host comes until all are gone');
 f.area.fieldc6c.fieldc=null;assert.equal(list.vacancy(f.area,f.area.fieldc6c),false,'one let-go host still here');
});
test('room exit sends every host the way the original sends its one (KillHostCharacter for each), and nothing stays behind',()=>{
 const f=fixture({limit:2}),lifecycle=createNativeArabiaLifecycle(f.world),list=createNativeRoomHostList(f.world);
 const a=f.host('cat');f.link(a);list.vacancy(f.area,f.area.fieldc6c);const b=f.host('dog');f.link(b);f.area.flagc84=1;
 lifecycle.invoke(f.area,f.area.field0,0x13c); //RealExitArea's KillHostCharacter
 assert.deepEqual([a,b].map(h=>h.execution.flag1c8),[1,1],'both marked for deletion (Pet +6c(1))');assert.equal(f.area.fieldc6c.fieldc,null);assert.equal(f.area.flagc84,0);
 assert.deepEqual(f.notices.map(n=>n[1]),[0x85d,0x85d]);assert.deepEqual(nativeRoomHosts(f.world),[]);assert.equal(nativeRoomHostsParked(f.world,f.area),false);assert.equal(f.heap.stackDiagnostics().frames,0);
 // At 1 (never let go) the same call is the original KillHostCharacter: one host, one notice.
 const g=fixture({limit:1}),h=g.host('cat');g.link(h);g.area.flagc84=1;createNativeArabiaLifecycle(g.world).invoke(g.area,g.area.field0,0x13c);
 const o=fixture(),k=o.host('cat');o.link(k);o.area.flagc84=1;createNativeArabiaLifecycle(o.world).killHost(o.area);
 assert.deepEqual([h.execution.flag1c8,g.area.fieldc6c.fieldc,g.area.flagc84,g.notices],[k.execution.flag1c8,o.area.fieldc6c.fieldc,o.area.flagc84,o.notices]);
});
test('Hosts Options No hosts sends every host, also one the pointer let go',()=>{
 const f=fixture({limit:2}),list=createNativeRoomHostList(f.world),a=f.host('cat');f.link(a);list.vacancy(f.area,f.area.fieldc6c);
 assert.equal(reconcileNativeRoomHost(f.world,f.area),false,'allowed');f.settings.set('arabia','none');
 assert.equal(reconcileNativeRoomHost(f.world,f.area),true);assert.equal(a.execution.flag1c8,1);assert.equal(reconcileNativeRoomHost(f.world,f.area),false,'once');
});
test('above 1 an arrival banner waits while the mailbox still holds one, and is handed on when it is taken or after 100 updates',()=>{
 const f=fixture({limit:2}),list=createNativeRoomHostList(f.world),mail=()=>f.heap.bytes(f.world.global647d28,0,576);
 f.world.global647d28=f.world.allocateNativePetConstruction(576);mail().fill(0);const taken=value=>new DataView(mail().buffer,mail().byteOffset,576).setInt32(0x208,value,true);
 const first=new Uint8Array(576).fill(1),second=new Uint8Array(576).fill(2);
 taken(-1);assert.equal(list.arrivalBanner(first),false,'an empty mailbox takes it at once');mail().set(first);
 assert.equal(list.arrivalBanner(second),true,'the first is not shown yet');assert.equal(nativeRoomHostBannersWaiting(f.world),true);
 list.feedArrivalBanner();assert.equal(mail()[0],1,'still waiting');taken(-1);list.feedArrivalBanner();assert.equal(mail()[0],2);assert.equal(nativeRoomHostBannersWaiting(f.world),false);
 assert.equal(list.arrivalBanner(first),true);f.shell.field368+=99;list.feedArrivalBanner();assert.equal(mail()[0],2);f.shell.field368+=1;list.feedArrivalBanner();assert.equal(mail()[0],1,'a banner that is never taken gives way after 100 updates');
 f.world.nativeHostLimit=1;assert.equal(list.arrivalBanner(second),false,'at 1 the caller writes the mailbox as the original does');
});
test('photo dialog 135 cycles through every host after the adopted pets; one host keeps the original order',()=>{
 const ids=[3002,3001],petIds=[3001,9000,3002,9001],hosts=[false,true,false,true];
 assert.deepEqual(nativePhotoPetOrder(4,ids,i=>petIds[i],i=>hosts[i]),[2,0,1,3]);
 assert.deepEqual(nativePhotoPetOrder(3,ids,i=>[3001,9000,3002][i],i=>[false,true,false][i]),[2,0,1],'the original: the first host after the adopted pets');
});
