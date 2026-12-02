import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeWildWestProps,nativeWildWestPropTables,nativeWildWestPropView} from '../../web/petz/native-wild-west-props.js';
import {createNativeFilmstripLoading} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativeToySceneMembership} from '../../web/petz/native-toy-scene-membership.js';
const module={container:'Area/Wild West.env',sha256:'8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c'};
function fixture(kind='door'){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),shell={flag2d:1,flag2da:0,flag2db:0,field2f8:10,field2fc:20},events=[],world={...heap.hostServices,mapNativeLoadInfoId:id=>id,getNativeWildWestPropsStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),global66a094:null,global66a810:{field4c:null,field50:0},global66a088:{fieldc:null},global66a098:{fieldc:null},global66acf8:{},getShlGlobals:()=>shell};
 const api=createNativeWildWestProps(world),raw=world.allocateNativePetConstruction(kind==='door'?0x3c74:0x3c6c),actor=api.construct(kind,raw,module);return{heap,world,api,raw,actor,s:actor.execution,shell,events};
}
function film(){const names=['doorSwingIn','doorSwingOut','ClosingIn','ClosingOut'];return{fieldc:1,field112:-1,field118:1,field114:{field90:0,field98:0,words:Array(64).fill(0)},field148:{field84:names.map((name,i)=>({field10:new TextEncoder().encode(name+'\0'),field14:i*3,field1c:3,field18:new Uint8Array(72)})),field88:4}};}
function interaction(f){const strip=film(),randoms=[];f.s.field3c24=strip;f.world.nextRandom=()=>{f.events.push('random');assert.ok(randoms.length);return randoms.shift();};f.world.notifyNativeWildWestPropEvent=(...a)=>f.events.push(['notify',...a]);f.world.invokeNativeWildWestPropVirtual=(a,t,slot,...args)=>{if(slot===0x21c)return null;if(slot===0x28)return{field0:10,field4:20,field8:30,fieldc:40};if(slot===0x2a4){f.events.push(['sound',args[1],t]);return args[0];}f.events.push(['virtual',slot]);};return{strip,randoms};}
test('Wild West common prop and Door retain original padding, canonical alias identity and balanced destruction',()=>{
 for(const kind of['prop','door']){const f=fixture(kind),row=nativeWildWestPropTables(module)[kind],head=f.s[kind==='door'?'field3c68':'field3c60'];assert.equal(f.s.field0,row.root);assert.equal(f.s.field3430.field0,row.host);assert.equal(head.field0,row.head);assert.equal(nativeWildWestPropView(f.raw),f.actor);assert.equal(f.raw[0x366b],0xa5);assert.equal(f.s.flag366a,1);
  if(kind==='door'){assert.equal(f.s.flag3c60,0);assert.equal(f.s.flag3c62,0);assert.equal(f.s.flag3c61,0xa5);assert.equal(f.raw[0x3c63],0xa5);}
  f.s.field3c24=createNativeFilmstripLoading(f.world).construct(f.world.allocateNativePetConstruction(0x150),null);const ref={field0:NATIVE_SPRITE_REFERENCE_LINK_VTABLE,fieldc:null};ref.field4=ref;ref.field8=ref;f.world.resolveReferenceLinkHead=(a,o)=>a.execution['field'+o.toString(16)];createNativeReferenceLink(f.world).assign(ref,f.actor);f.api.deleteActor(f.actor);assert.equal(ref.fieldc,null);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('restored saloon door is centered on the point supplied by the room',()=>{
 const f=fixture(),strip=film(),centers=[];
 strip.field148.field84[0].field10=new TextEncoder().encode('In\0');
 Object.assign(f.world,{
  restoredRoomSet:{'Wild West':{}},constructNativeWildWestFilmstrip:()=>strip,
  loadNativeWildWestFilmstrip(){},registerNativeWildWestProp(){},moveNativeWildWestPropHere(){},
  loadNativeWildWestPropSounds(){},
  invokeNativeWildWestPropVirtual(_actor,_table,slot,...args){
   if(slot===0x38)centers.push(args.slice(1));
   assert.notEqual(slot,0x2c);
  },
 });
 f.api.initialize('door',f.actor,1000,null,{field0:588,field4:144});
 assert.deepEqual(centers,[[588,144]]);
});
test('Door initialization uses original film frame zero bounds and ignores the supplied point',()=>{
 const f=fixture(),strip=film(),library={},copy={};let allocation;
 Object.assign(f.world,{cloneNativeWildWestPropLibrary:l=>{assert.equal(l,library);return copy;},constructNativeWildWestFilmstrip:(p,l)=>{allocation=p;assert.equal(l,copy);assert.ok(f.heap.bytes(p).every(x=>x===0));return strip;},loadNativeWildWestFilmstrip:(film,path)=>f.events.push(['film',path]),registerNativeWildWestProp:()=>f.events.push(['register',f.s.field3b6c]),moveNativeWildWestPropHere:()=>f.events.push(['here',f.s.field3b6c,f.s.flag3b78]),getNativeWildWestPropFilmBounds:(film,out)=>{assert.equal(film,strip);out.field0=581;out.field4=140;out.field8=710;out.fieldc=350;return{field0:-1,field4:-2,field8:-3,fieldc:-4};},loadNativeWildWestPropSounds:(_a,name)=>f.events.push(['sounds',name]),invokeNativeWildWestPropVirtual:(_a,_t,slot,...args)=>{if(slot===0x1f4)assert.equal(args[1],4);if(slot===0x2c)f.events.push(['rect',...['field0','field4','field8','fieldc'].map(k=>args[0][k])]);}});
 f.api.initialize('door',f.actor,1000,library,{get field0(){assert.fail('unused point');},get field4(){assert.fail('unused point');}});
 assert.deepEqual(f.events,[['film','\\Art\\Sprites\\Area\\WildWest\\Door_X1.spr'],['register',0],['here',-50500,1],['rect',581,140,710,350],['sounds','\\Art\\Sprites\\Area\\WildWest\\Sounds_Area_WildWest_Doors.txt']]);assert.equal(strip.field114.field90,1);assert.equal(strip.field114.words[0],0);assert.equal(f.heap.stackDiagnostics().frames,0);f.s.field4=null;f.s.field3c24=null;f.world.freeNativePetConstruction(allocation);f.api.deleteActor(f.actor);assert.equal(f.heap.diagnostics().heapAllocations,0);
});
test('Door press opens in either native direction; release finishes animation then closes and notifies',()=>{
 for(const [direction,start,close]of[[0,0,6],[4,3,9]]){const f=fixture(),{strip,randoms}=interaction(f);f.shell.flag2da=1;randoms.push(direction,12);f.api.doorClicks(f.actor,()=>f.events.push('base-input'));assert.equal(strip.field114.field90,3);assert.deepEqual(strip.field114.words.slice(0,3),[start,start+1,start+2]);assert.equal(f.s.flag3c60,1);assert.equal(f.s.flag3c62,1);assert.deepEqual(f.events.slice(0,4),['base-input','random','random',['sound',7,f.s.field0]]);assert.equal(f.events[4][1],0x11);
  f.shell.flag2da=0;f.api.doorClicks(f.actor,()=>{});assert.equal(f.s.flag3c60,0);f.api.hostUpdate(f.actor,function*(){});assert.equal(f.s.flag3c62,1);strip.field114.field98=strip.field114.field90;randoms.push(8);f.api.hostUpdate(f.actor,function*(){});assert.equal(f.s.flag3c62,0);assert.deepEqual(strip.field114.words.slice(0,3),[close,close+1,close+2]);assert.ok(f.events.some(e=>e?.[0]==='sound'&&e[1]===2));assert.equal(f.events.filter(e=>e?.[0]==='notify').length,2);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('Door respects held-object/stop, held click, half-open bounds and busy animation gates without consuming RNG',()=>{
 for(const gate of['held','stopped','repeat','right','bottom','busy']){const f=fixture(),{strip}=interaction(f);f.shell.flag2da=1;if(gate==='held')f.world.global66a088.fieldc={};if(gate==='stopped')f.world.global66a098.fieldc={};if(gate==='repeat')f.shell.flag2db=1;if(gate==='right')f.shell.field2f8=30;if(gate==='bottom')f.shell.field2fc=40;if(gate==='busy')strip.field114.field90=1;let base=0;f.api.doorClicks(f.actor,()=>base++);assert.equal(base,1);assert.equal(f.s.flag3c60,gate==='busy'?1:0);assert.equal(f.events.includes('random'),false);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('Door retains automatic storage across update suspension, unwinds native exceptions, retains diagnostic failures',()=>{
 const f=fixture();interaction(f);const task=f.api.hostUpdateTask(f.actor,function*(){yield'pause';});assert.equal(task.next().value,'pause');assert.equal(f.heap.stackDiagnostics().frames,1);assert.equal(task.next().done,true);assert.equal(f.heap.stackDiagnostics().frames,0);
 assert.throws(()=>f.api.hostUpdate(f.actor,function*(){throw{nativeCode:7};}),e=>e.nativeCode===7);assert.equal(f.heap.stackDiagnostics().frames,0);assert.throws(()=>f.api.doorClicks(f.actor,()=>{throw{nativeCode:9};}),e=>e.nativeCode===9);assert.equal(f.heap.stackDiagnostics().frames,0);
 assert.throws(()=>f.api.hostUpdate(f.actor,function*(){throw Error('missing dependency');}),/missing dependency/);assert.equal(f.heap.stackDiagnostics().frames,1);
});
test('Door reloads sound vtable after RNG and resets closing state before event delivery',()=>{
 const f=fixture(),{strip,randoms}=interaction(f),table=f.s.field0,replacement={};f.s.flag3c62=1;f.s.flag3c61=1;f.s.flag3c60=0;f.world.nextRandom=()=>{f.s.field0=replacement;return 4;};f.world.notifyNativeWildWestPropEvent=()=>{assert.equal(f.s.flag3c62,0);};f.api.hostUpdate(f.actor,function*(){});assert.ok(f.events.some(e=>e?.[0]==='sound'&&e[2]===replacement));assert.equal(f.s.field0,replacement);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Door shared dirty refresh reaches inherited FixRects on its actual allocation',()=>{const f=fixture();f.s.flag3690=1;f.s.field140=19;f.s.field144=37;createNativeToySceneMembership(f.world).refresh(f.raw);assert.equal(f.s.flag3690,0);assert.equal(f.s.field140,19);assert.equal(f.s.field144,37);f.api.deleteActor(f.actor);assert.equal(f.heap.diagnostics().heapAllocations,0);});

test('Door click sound reloads the root after its second RNG callback',()=>{const f=fixture(),{randoms}=interaction(f),replacement={};f.shell.flag2da=1;let draws=0;f.world.nextRandom=()=>{if(++draws===2)f.s.field0=replacement;return 0;};f.api.doorClicks(f.actor,()=>{});assert.ok(f.events.some(e=>e?.[0]==='sound'&&e[2]===replacement));assert.equal(f.s.flag3c62,1);assert.equal(f.heap.stackDiagnostics().frames,0);});
