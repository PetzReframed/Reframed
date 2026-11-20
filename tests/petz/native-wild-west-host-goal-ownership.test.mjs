import {nativeReferenceRow} from '../../web/petz/native-reference-link.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';
import {nativeWildWestAreaTables,NATIVE_WILD_WEST_MODULE_SHA256} from '../../web/petz/native-wild-west-area-construction.js';
import {nativeCircusAreaTables,NATIVE_CIRCUS_MODULE_SHA256} from '../../web/petz/native-circus-area-construction.js';
import {createNativeWildWestHost,NATIVE_WILD_WEST_HOST_GIFTS} from '../../web/petz/native-wild-west-host.js';
import {createNativeCircusHost} from '../../web/petz/native-circus-host.js';

import {createNativePetManagers} from '../../web/petz/native-pet-managers.js';
import {createNativeScriptAttachmentCore} from '../../web/petz/native-script-attachment-core.js';

// Synthetic Mouse owners; real attachment, manager and goal insertion. Loading and owner-policy are explicit seams.
for(const giftIndex of[0,1])test(`Wild West gift ${giftIndex}: real GoalToken insertion preserves retained ownership`,()=>{
 const circus=false;
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeRegionAddStackBytes:n=>new Uint8Array(n),getNativeWildWestHostStackBytes:(_a,n)=>new Uint8Array(n),getNativeCircusHostStackBytes:(_a,n)=>new Uint8Array(n),global66ab54:null,global66a810:{field4:{fieldc:null}},global66a820:{field114:0,field110:[]}},make=()=>createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),host=make(),toy=make(),cursor=make();
 world.global66a338=cursor;world.global66acf8=cursor;world.resolveReferenceLinkHead=(a,o)=>(a.execution??a)['field'+o.toString(16)];host.execution.field3d50={field0:{address:0x5bf1ec}};toy.execution.flag3667=1;toy.execution.field3d00.field4=0;
 const area=createNativeAreaStorage(heap,world.allocateNativePetConstruction(circus?0xcc8:0xcb0),circus?'circus':'wildWest'),module={container:circus?'Area/Circus.env':'Area/Wild West.env',sha256:circus?NATIVE_CIRCUS_MODULE_SHA256:NATIVE_WILD_WEST_MODULE_SHA256},tables=(circus?nativeCircusAreaTables:nativeWildWestAreaTables)(module);area.field0=tables.root;area.flagc84=0;area.fieldc6c.field0=tables.hostLink;area.fieldc6c.field4=area.fieldc6c;area.fieldc6c.field8=area.fieldc6c;area.fieldc6c.fieldc=null;if(!circus)area.field9d4=world.allocateNativePetConstruction(24);
 const prefix=circus?'Circus':'WildWest';world['createNative'+prefix+'HostCharacter']=()=>host;world['loadNative'+prefix+'Gift']=()=>toy;world.castNativeHostToyDownload=()=>toy;world['invokeNative'+prefix+'GiftVirtual']=(_a,_t,slot)=>assert.ok([0x2d8,0x274].includes(slot));world['moveNative'+prefix+'GiftHere']=()=>{};world['invokeNative'+prefix+'HostPetVirtual']=(_a,_t,slot,...args)=>{assert.equal(slot,0xe8);assert.deepEqual(args,[3]);return 0;};world['clearNative'+prefix+'HostGoals']=()=>{};world.nextUnixTime=()=>0;
 world.callNativePetGoalOwnerVirtual=(_owner,slot)=>{assert.ok([0x310,0x2e4,0x2e0].includes(slot));return slot===0x310?false:undefined;};
 const gm={},managers=createNativePetManagers(host,world);managers.constructGoalManager(gm);managers.initGoalManager(gm);host.execution.field3d50=gm;
 const draws=[0,0,giftIndex*4];world.nextRandom=()=>{assert.ok(draws.length);return draws.shift();};
 world.loadNativeWildWestGift=(_type,path)=>{assert.equal(Buffer.from(path).toString().replace(/\0$/,''),NATIVE_WILD_WEST_HOST_GIFTS[giftIndex]);return toy;};
 (circus?createNativeCircusHost:createNativeWildWestHost)(world).makeHost(area);
 assert.ok(host.execution.field32fc===toy);assert.ok(host.execution.field330c===toy);assert.ok(toy.execution.field3320===host);assert.ok(toy.execution.field3b64===host.execution.field3430);assert.equal(host.execution.field3430.field114,1);assert.equal(heap.readPointer(host.execution.field3430.field110,0),toy);assert.equal(heap.readPointer(host.execution.field329c.field0,12),toy);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
 assert.equal(draws.length,0);assert.equal(gm.field14[0].field4,42);assert.equal(gm.field14[0].field8.fieldc,toy);
 const head=world.resolveReferenceLinkHead(toy,toy.execution.field130.field4+0x130),seen=new Set();
 for(let r=head.field4;r!==head;r=r.field4){assert.ok(!seen.has(r));seen.add(r);assert.equal(r.field4.field8,r);assert.equal(r.field8.field4,r);}
 assert.equal(seen.size,4,'retained ball, held target, reciprocal target and stored goal');assert.ok(seen.has(gm.field14[0].field8));assert.ok(seen.has(host.execution.field32f0));assert.ok(seen.has(host.execution.field3300));
 assert.ok(seen.has(nativeReferenceRow(host.execution.field329c.field0,0)));
 const core=createNativeScriptAttachmentCore(world);core.clearBall(host);core.clear(host);
 assert.equal(head.field4,gm.field14[0].field8);assert.equal(head.field8,gm.field14[0].field8);

});

