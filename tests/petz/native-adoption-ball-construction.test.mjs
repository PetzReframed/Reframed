import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null};return{heap,world,api:createNativeAdoptionBallConstruction(world)};}
for(const [kind,name,size,head,rva] of [['star','Rubber Star Ball',0x3c7c,0x3c70,0x249c],['yarn','Yarn Ball',0x3cdc,0x3cd0,0x34a0]])test(`${kind} uses actual Alpo/Ball construction and original derived tail`,()=>{
 const f=fixture(),module=NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container===`Toyz/${name}.toy`),raw=f.world.allocateNativePetConstruction(size),s=f.api.construct(raw,kind,module).execution;
 assert.equal(s.field0.module,module);assert.equal(s.field0.rva,rva);assert.equal(s.field0.address,undefined);assert.equal(s.field3c60,null);assert.equal(s.field366c,5);assert.equal(raw[0x3c68],1);
 const link=s[`field${head.toString(16)}`];assert.equal(link.field4,link);assert.equal(link.field8,link);assert.equal(s.field130.field4+0x130,head);assert.equal(s.field3434.field4+0x3434,head);
 assert.deepEqual([...raw.subarray(0x3c64,0x3c68)],[165,165,165,165]);
 if(kind==='yarn'){assert.equal(s.field3c70,0);for(let offset=0x3c74;offset<0x3cc4;offset+=4)assert.equal(s[`field${offset.toString(16)}`],0);assert.equal(raw[0x3cc4],0x50);assert.equal(raw[0x3cc5],0x59);assert.equal(raw[0x3cc6],0xa5);assert.equal(raw[0x3cc7],0xa5);assert.equal(s.field3cc8,300);assert.equal(s.field3ccc,0);}
});
test('matching module addresses never merge different canonical owners',()=>{const f=fixture(),module=NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container==='Toyz/Yarn Ball.toy'),make=m=>f.api.construct(f.world.allocateNativePetConstruction(0x3cdc),'yarn',m).execution.field0;assert.equal(make(module),make(module));assert.notEqual(make(module),make({...module}));assert.throws(()=>make({...module,sha256:'bad'}),/original module/);});
