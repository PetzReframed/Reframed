import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeEdibleToyInitialization} from '../../web/petz/native-edible-toy-initialization.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,nextUnixTime:()=>0,nextRandom:()=>0,getNativeNullSprite:()=>null};const actor=createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),'bone');return{heap,world,actor,api:createNativeEdibleToyInitialization(world)};}
test('Edible initialization preserves original resource, range, virtual capture and BallState publication order',()=>{
 const f=fixture(),s=f.actor.execution,original=s.field0,changed={},events=[],name=Uint8Array.from([66,111,110,101,0]);
 const text=p=>String.fromCharCode(...p.subarray(0,p.indexOf(0)));
 f.world.getNativeEdibleInitializationScratch=()=>f.heap.registerStackStorage(new Uint8Array(0x304).fill(0xcc));
 f.world.constructNativeEdibleLnz=raw=>{events.push('construct');return raw;};
 f.world.loadNativeEdibleLnz=(lnz,p)=>{assert.equal(s.field3c9c,lnz);events.push(text(p));};
 f.world.initializeNativeEdibleScriptSprite=(_a,p,lnz,n,size,mode)=>{assert.equal(lnz,s.field3c9c);assert.equal(n,name);assert.equal(size,0x3cb4);assert.equal(mode,2);events.push(text(p));s.field3080={fieldc:{field184:{field118fc:9,field11900:11}}};};
 f.world.loadNativeEdibleScripts=(_a,p)=>events.push(text(p));
 f.world.invokeNativeEdibleInitializationVirtual=(_a,t,slot,...args)=>{events.push(slot);if(slot===0x330){assert.equal(t,original);s.field0=changed;assert.deepEqual(args,[1]);return 3;}if(slot===0x32c){assert.equal(t,changed);assert.deepEqual(args,[1]);return 5;}if(slot===0x328){assert.equal(t,changed);assert.deepEqual(args,[1]);return 7;}if(slot===0x110){assert.equal(t,original);assert.deepEqual(args,[7,5,3,1]);}};
 f.world.copyNativeEdibleBallState=()=>events.push('copy');f.world.updateNativeEdibleFrame=()=>events.push('frame');
 f.api.initialize(f.actor,name,0x3cb4,0);
 assert.deepEqual(events,[0x190,'construct','\\PtzFiles\\Bone\\Bone.lnz','\\PtzFiles\\Bone\\','\\PtzFiles\\Bone\\Bone.scp',0x330,0x32c,0x328,0x110,'copy','frame']);
 const data=new DataView(f.heap.bytes(f.actor).buffer);for(const offset of [0x350,0x1e0,0x298]){assert.equal(data.getInt32(offset+0x14,true),-128);assert.equal(data.getInt32(offset+0x18,true),128);}
 assert.equal(s.field31cc,9);assert.equal(s.field31f4,11);
});

test('Edible automatic frame releases on native failure and retains diagnostic prefix',()=>{for(const native of [true,false]){const f=fixture(),error=Object.assign(Error('virtual'),native?{nativeCode:4}:{});f.world.getNativeEdibleInitializationScratch=(_a,n)=>new Uint8Array(n);f.world.invokeNativeEdibleInitializationVirtual=()=>{throw error;};assert.throws(()=>f.api.initialize(f.actor,Uint8Array.of(0),1),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}});
