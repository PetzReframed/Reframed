import {nativeRoomHostKey,nativeRoomHostAllowed} from '../../web/petz/native-room-host-policy.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {NATIVE_ROOM_HOSTS,nativeRoomHostInfo} from '../../web/petz/native-room-hosts.js';
import {createBrowserHostSettings} from '../../web/petz/browser-host-options.js';
import {createNativeHostCharacter} from '../../web/petz/native-host-character.js';
import {reconcileNativeRoomHost} from '../../web/petz/native-room-host-reconciliation.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeArabiaConstruction,NATIVE_ARABIA_MODULE_SHA256} from '../../web/petz/native-arabia-construction.js';
import {NATIVE_ARABIA_HOST_ARGUMENTS} from '../../web/petz/native-arabia-lifecycle.js';
import {restoredAreaTables,restoredExclusiveRooms} from '../../web/petz/native-restored-area-tables.js';

test('restored closets and travel transitions never consult ordinary visitor preferences',()=>{
 const settings=createBrowserHostSettings(),world={nativeHostOptions:settings};
 for(const name of restoredExclusiveRooms){
  const area={field0:restoredAreaTables(name,{container:'Area/'+name+'.env'}).root};
  assert.equal(nativeRoomHostKey(area),null,name);
  assert.equal(nativeRoomHostAllowed(world,area),false,name);
  assert.equal(nativeRoomHostAllowed({},area),false,name);
  assert.equal(reconcileNativeRoomHost(world,area),false,name);
 }
 assert.equal(restoredExclusiveRooms.length,7);
 assert.equal(nativeRoomHostAllowed(world,'Circus'),true);
 settings.set('circus','none');assert.equal(nativeRoomHostAllowed(world,'Circus'),false);
 assert.equal(nativeRoomHostAllowed(world,'South Seas'),true);
 assert.equal(nativeRoomHostAllowed(world,{field0:{}}),null);
});
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),shell={flag3f0:1,field278:2},settings=createBrowserHostSettings(),world={...heap.hostServices,nativeHostOptions:settings,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:3}),getShlGlobals:()=>shell,getNativeHostCharacterStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)};
 const area=createNativeArabiaConstruction(world).construct(world.allocateNativePetConstruction(0xcb4),{container:'Area/Arabia.env',sha256:NATIVE_ARABIA_MODULE_SHA256});world.global66a820=area;return{heap,world,area,settings,shell};
}
test('inventory lists only existing visitors; future rooms have support but no assigned animals',()=>{
 assert.equal(NATIVE_ROOM_HOSTS.length,15);
 assert.deepEqual(NATIVE_ROOM_HOSTS.filter(r=>r.original.length).map(r=>r.key).sort(),['arabia','backYard','circus','snowScene','southSeas','wildWest']);
 for(const room of NATIVE_ROOM_HOSTS){assert.deepEqual(room.modded,[]);assert.deepEqual(nativeRoomHostInfo(room.key,'all').hosts,room.original);assert.deepEqual(nativeRoomHostInfo(room.key,'none').hosts,[]);}
 for(const key of ['fantasyCastle','hauntedMansion','asianTemple']){const info=nativeRoomHostInfo(key);assert.equal(info.futureSupport,true);assert.equal(info.supportsHosts,true);assert.deepEqual(info.hosts,[]);}
 assert.deepEqual(nativeRoomHostInfo('backYard').hosts.map(h=>h.animal),['Pig','Bunny']);assert.equal(nativeRoomHostKey('AsianTemple'),'asianTemple');assert.equal(nativeRoomHostKey('Family Room'),'familyRoom');assert.equal(nativeRoomHostKey('Editor'),null);
});
test('legacy disabled migration can re-enable one room despite the retained shell byte',()=>{
 const f=fixture();f.settings.migrateLegacy(true);let draws=0;f.world.nextRandom=()=>{draws++;return 0;};const api=createNativeHostCharacter(f.world);
 assert.equal(api.create(f.area,...NATIVE_ARABIA_HOST_ARGUMENTS),null);assert.equal(draws,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 f.settings.set('arabia','original');assert.equal(f.shell.flag3f0,1);assert.equal(f.settings.get('wildWest'),'none');assert.equal(nativeRoomHostAllowed(f.world,f.area),true);
 assert.equal(api.create(f.area,...NATIVE_ARABIA_HOST_ARGUMENTS),null);assert.equal(draws,1,'native chance roll reached; original RNG rejects this visit');assert.equal(f.heap.stackDiagnostics().frames,0);
 f.settings.set('arabia','all');api.create(f.area,...NATIVE_ARABIA_HOST_ARGUMENTS);assert.equal(draws,2);
});
test('none retires an existing visitor through the room native retirement route, once',()=>{
 const f=fixture(),host={};f.area.fieldc6c.fieldc=host;const calls=[];
 f.world.invokeNativeArabiaLifecycleVirtual=(area,table,slot)=>{calls.push([area,table,slot]);area.fieldc6c.fieldc=null;};
 assert.equal(reconcileNativeRoomHost(f.world,f.area),false);assert.equal(f.area.fieldc6c.fieldc,host);
 f.settings.set('arabia','none');assert.equal(reconcileNativeRoomHost(f.world,f.area),true);assert.equal(calls.length,1);assert.equal(calls[0][2],0x13c);assert.equal(reconcileNativeRoomHost(f.world,f.area),false);
});
test('callers without the service retain original global host suppression',()=>{
 const f=fixture();delete f.world.nativeHostOptions;let draws=0;f.world.nextRandom=()=>{draws++;return 0;};assert.equal(nativeRoomHostAllowed(f.world,f.area),null);assert.equal(createNativeHostCharacter(f.world).create(f.area,...NATIVE_ARABIA_HOST_ARGUMENTS),null);assert.equal(draws,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

for(const globalOverride of[false,true])test(`${globalOverride?'global disable':'room policy'} executes native host detachment, deferred removal and smart-link retirement`,()=>{
 const f=fixture(),host=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');f.heap.bytes(host).fill(0);
 const s=host.execution;s.field0={address:0x5b7e28};s.field130={field4:0x4aa8};s.field39a8=0x200;
 const head=s.field4bd8;head.field0={address:0x5a76d0};head.field4=head;head.field8=head;
 f.world.resolveReferenceLinkHead=(actor,offset)=>actor.execution['field'+offset.toString(16)];
 createNativeReferenceLink(f.world).assign(f.area.fieldc6c,host);f.area.flagc84=1;
 const notices=[];f.world.getNativeApplicationGlobals=()=>({field24:17});f.world.postMessageA=(...args)=>notices.push(args);f.world.nextRandom=()=>assert.fail('unheld host retirement consumes no RNG');
 if(globalOverride){f.settings.apply({...f.settings.snapshot(),disableAll:true});assert.equal(f.settings.snapshot().arabia,'original');}else f.settings.set('arabia','none');assert.equal(reconcileNativeRoomHost(f.world,f.area),true);
 assert.equal(s.flag1c8,1,'actual native actor removal marks the host for deferred deletion');assert.equal(f.area.fieldc6c.fieldc,null);assert.equal(f.area.flagc84,0);assert.equal(head.field4,head);assert.equal(head.field8,head);
 assert.deepEqual(notices,[[17,0x85d,0x84a50000,0]]);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(reconcileNativeRoomHost(f.world,f.area),false);
});
