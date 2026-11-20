import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {nativeWildWestAreaTables,NATIVE_WILD_WEST_MODULE_SHA256} from '../../web/petz/native-wild-west-area-construction.js';
import {createNativeWildWestHost,NATIVE_WILD_WEST_HOST_ARGUMENTS,NATIVE_WILD_WEST_HOST_GIFTS} from '../../web/petz/native-wild-west-host.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeWildWestHostStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)};
 const module={container:'Area/Wild West.env',sha256:NATIVE_WILD_WEST_MODULE_SHA256},tables=nativeWildWestAreaTables(module),area=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xcb0),'wildWest');
 area.field0=tables.root;area.flagc84=0;area.field9d4=world.allocateNativePetConstruction(24);heap.bytes(area.field9d4).fill(0);const ref=area.fieldc6c;ref.field0=tables.hostLink;ref.field4=ref;ref.field8=ref;ref.fieldc=null;
 function actor(){const a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),s=a.execution;s.field0={address:0x5b7e28};s.field130={field4:0x4aa8};const head=s.field4bd8;head.field4=head;head.field8=head;head.field0={address:0x5a76d0};return a;}
 const host=actor(),empty=actor(),cursor=actor(),toy=actor(),events=[],draws=[];
 host.execution.field3d50={field0:{address:0x5bf1ec}};
 world.resolveReferenceLinkHead=(a,o)=>a.execution['field'+o.toString(16)];
 world.global66acf8=empty;world.global66a338=cursor;
 world.nextRandom=()=>{assert.ok(draws.length,'unexpected RNG draw');return draws.shift()*4;};
 world.createNativeWildWestHostCharacter=(a,t,...args)=>{assert.equal(a,area);assert.equal(t,tables.root);assert.deepEqual(args,NATIVE_WILD_WEST_HOST_ARGUMENTS);events.push('create');return host;};
 world.clearNativeWildWestHostGoals=(a,m,t)=>{assert.equal(a,host);assert.equal(m,host.execution.field3d50);assert.equal(t,m.field0);events.push('clear');};
 world.addNativeWildWestHostGoal=(a,g)=>{assert.equal(a,host);assert.equal(g.field4,42);assert.equal(g.field38,99);assert.equal(g.field18.fieldc,cursor);events.push(g.field8.fieldc===toy?'gift-goal':'empty-goal');};
 return{heap,world,area,host,empty,cursor,toy,events,draws,api:createNativeWildWestHost(world)};
}
function noTemporaryLinks(f){for(const a of[f.empty,f.cursor,f.toy])assert.equal(a.execution.field4bd8.field4,a.execution.field4bd8);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});}

test('initial host uses both original mixed host arguments; a failed creation consumes no gift RNG',()=>{
 const f=fixture();f.world.createNativeWildWestHostCharacter=(_a,_t,...args)=>{assert.deepEqual(args,NATIVE_WILD_WEST_HOST_ARGUMENTS);assert.equal(args[5],0);assert.equal(args[10],1);return null;};
 f.api.makeHost(f.area);assert.equal(f.area.flagc84,0);assert.equal(f.area.fieldc78,null);noTemporaryLinks(f);
});

test('repeat-host 80 percent gate and 50 percent action gate preserve exact draw thresholds',()=>{
 const f=fixture();f.area.flagc84=1;f.draws.push(79);f.api.makeHost(f.area);assert.deepEqual(f.events,[]);
 f.draws.push(80,50);f.api.makeHost(f.area);assert.deepEqual(f.events,['create']);assert.equal(f.area.fieldc78,f.host);assert.equal(f.area.flagc84,1);noTemporaryLinks(f);
});

test('no-gift branch uses real goal references to EmptySprite and cursor, then retires temporaries',()=>{
 const f=fixture();f.draws.push(29,20);f.api.makeHost(f.area);
 assert.deepEqual(f.events,['create','clear','empty-goal']);assert.equal(f.host.execution.field4bd8.field4,f.area.fieldc6c);noTemporaryLinks(f);
});

for(const index of[0,1])test(`gift${index} follows download/cast/init/move/held-ball/SetUsed order and targets the actual toy`,()=>{
 const f=fixture();f.draws.push(0,19,index);
 f.world.loadNativeWildWestGift=(type,path,selector)=>{assert.equal(type,2);assert.equal(selector,0);assert.equal(Buffer.from(path).toString(),NATIVE_WILD_WEST_HOST_GIFTS[index]+'\0');f.events.push('load');return f.toy;};
 f.world.castNativeHostToyDownload=(a,from,to)=>{assert.equal(a,f.toy);assert.equal(from,'XDownload');assert.equal(to,'ToySprite');f.events.push('cast');return a;};
 f.world.invokeNativeWildWestGiftVirtual=(a,t,slot,...args)=>{assert.equal(a,f.toy);assert.equal(t,a.execution.field0);f.events.push(slot);if(slot===0x2d8)assert.deepEqual(args,[1,0]);else{assert.equal(slot,0x274);assert.deepEqual(args,[f.host]);}};
 f.world.moveNativeWildWestGiftHere=a=>{assert.equal(a,f.toy);f.events.push('move');};
 const captured=f.host.execution.field0;
 f.world.invokeNativeWildWestHostPetVirtual=(a,t,slot,...args)=>{assert.equal(a,f.host);assert.equal(t,captured);assert.equal(slot,0xe8);assert.deepEqual(args,[3]);f.events.push('ball');f.host.execution.field0={address:789};return 11;};
 f.world.attachNativeWildWestHostGift=(a,t,toy,ball)=>{assert.equal(a,f.host);assert.equal(t,a.execution.field0);assert.notEqual(t,captured);assert.equal(toy,f.toy);assert.equal(ball,11);f.events.push('attach');};
 f.api.makeHost(f.area);assert.deepEqual(f.events,['create','load','cast',0x2d8,'move','ball','attach',0x274,'clear','gift-goal']);noTemporaryLinks(f);
});

test('gift failed RTTI still clears goals and uses EmptySprite without initializing or moving the download',()=>{
 const f=fixture();f.draws.push(0,0,0);f.world.loadNativeWildWestGift=()=>f.toy;f.world.castNativeHostToyDownload=()=>null;
 f.api.makeHost(f.area);assert.deepEqual(f.events,['create','clear','empty-goal']);noTemporaryLinks(f);
});

test('goal insertion suspension retains actual token/references and native failure retires them',()=>{
 for(const fails of[false,true]){const f=fixture(),error={nativeCode:17};f.draws.push(0,20);
  f.world.addNativeWildWestHostGoal=function*(a,g){assert.equal(a,f.host);assert.equal(g.field8.fieldc,f.empty);assert.equal(g.field18.fieldc,f.cursor);yield 'pending';if(fails)throw error;};
  const task=f.api.makeHostTask(f.area);assert.equal(task.next().value,'pending');assert.equal(f.heap.stackDiagnostics().bytes,0x1c0);assert.notEqual(f.empty.execution.field4bd8.field4,f.empty.execution.field4bd8);
  if(fails)assert.throws(()=>task.next(),e=>e===error);else assert.equal(task.next().done,true);noTemporaryLinks(f);assert.equal(f.area.fieldc78,f.host);
 }
});

test('gift failure retains admitted host and completed flag but retires its automatic frame',()=>{
 const f=fixture(),error={nativeCode:4};f.draws.push(0,0,0);f.world.loadNativeWildWestGift=()=>{throw error;};
 assert.throws(()=>f.api.makeHost(f.area),e=>e===error);assert.equal(f.area.flagc84,1);assert.equal(f.area.fieldc78,f.host);assert.deepEqual(f.events,['create']);noTemporaryLinks(f);
});

test('species-specific saved host key writes the exact raw DWORD and leaves other automatic bytes untouched',()=>{
 for(const dog of[0,1]){const f=fixture(),value=f.heap.bytes(f.host,0x4b64,4);value.set([0xff,0xfe,0x80,0x91]);
  f.world.invokeNativeWildWestHostPetVirtual=(a,t,slot)=>{assert.equal(a,f.host);assert.equal(t,a.execution.field0);assert.equal(slot,0x18);return dog;};
  f.world.writeNativeWildWestHostInfo=(key,bytes)=>{assert.equal(Buffer.from(key.subarray(0,key.indexOf(0))).toString(),`West ${dog?'Dog':'Cat'}HostInfo Key`);assert.deepEqual(bytes,value);assert.ok(key.subarray(key.indexOf(0)+1).every(x=>x===0xa5));};
  f.api.setHostInfo(f.area,f.host);noTemporaryLinks(f);
 }
});

test('host retirement reloads the live host after detaching held sprites, clears reference/flag and posts to the second HWND',()=>{
 const f=fixture();f.draws.push(50);f.api.makeHost(f.area);let globals=0;
 f.world.invokeNativeWildWestHostPetVirtual=(a,t,slot,...args)=>{assert.equal(a,f.host);assert.equal(t,a.execution.field0);assert.equal(slot,0x3a0);assert.deepEqual(args,[5,0x29a]);f.area.fieldc78=f.toy;};
 f.world.removeNativeWildWestHost=(a,t)=>{assert.equal(a,f.toy);assert.equal(t,a.execution.field0);f.events.push('remove');};
 f.world.getNativeApplicationGlobals=()=>({field24:++globals});f.world.postMessageA=(...args)=>assert.deepEqual(args,[2,0x85d,0x84a50000,0]);
 f.api.killHost(f.area);assert.equal(f.area.fieldc78,null);assert.equal(f.area.flagc84,0);assert.equal(f.host.execution.field4bd8.field4,f.host.execution.field4bd8);f.api.killHost(f.area);assert.equal(globals,2);
});


test('active mini-game blocks host creation after the original repeat chance and reads the live RNG import',()=>{const f=fixture();f.heap.bytes(f.area.field9d4,0x14,1)[0]=1;f.api.makeHost(f.area);assert.deepEqual(f.events,[]);f.area.flagc84=1;f.draws.push(80);f.api.makeHost(f.area);assert.deepEqual(f.events,[]);assert.equal(f.draws.length,0);f.heap.bytes(f.area.field9d4,0x14,1)[0]=0;f.area.flagc84=0;f.world.nextRandom=()=>{f.world.nextRandom=()=>80;return 0;};f.api.makeHost(f.area);assert.deepEqual(f.events,['create','clear','empty-goal']);noTemporaryLinks(f);});


test('host retirement reloads the actual GetDlgGlobals import after the first callback',()=>{const f=fixture();f.draws.push(50);f.api.makeHost(f.area);f.world.invokeNativeWildWestHostPetVirtual=()=>{};f.world.removeNativeWildWestHost=()=>{};f.world.getNativeApplicationGlobals=()=>{f.world.getNativeApplicationGlobals=()=>({field24:22});return{field24:11};};f.world.postMessageA=(...args)=>assert.deepEqual(args,[22,0x85d,0x84a50000,0]);f.api.killHost(f.area);noTemporaryLinks(f);});
