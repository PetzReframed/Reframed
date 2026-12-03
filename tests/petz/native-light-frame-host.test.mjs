import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeLightFrameHost} from '../../web/petz/native-light-frame-host.js';
import {createNativeLightFrameUpdate} from '../../web/petz/native-light-frame-update.js';
function fixture(kind='milk'){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null},actor=createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),kind);return{heap,world,actor,api:createNativeLightFrameHost(world)};}

test('Milk validates the remaining BallState words after the first pair and reads them afresh after setFrameRect', () => {
 const {actor,world}=fixture(),s=actor.execution, reads=[];
 for(const base of [0x3084,0x31b8]) for(let i=0;i<57;i++)s['field'+(base+4*i).toString(16)]=i;
 s.field3080={};s.field3364=null;
 let mismatch=true;
 Object.defineProperty(s,'field31b8',{configurable:true,get(){
   reads.push('first');
   Object.defineProperty(s,'field31c0',{configurable:true,get(){
     reads.push('third');return mismatch ? 19 : 2;
   }});
   return 0;
 }});
 Object.assign(world,{getFrameRect(){return {left:0,top:0,right:8,bottom:7};},updateFudgers(){},moveFrameRect(){},
   setFrameRect(){reads.push('set');mismatch=false;},
   copyFrameState(){reads.push('copy');assert.equal(s.flag2d48,0);}
 });
 createNativeLightFrameUpdate(actor,world).popScriptLight();
 assert.deepEqual(reads,['first','third','set','first','third','copy']);
});

test('Milk with a first-word mismatch never reads a later observed word', () => {
 const {actor,world}=fixture(),s=actor.execution;
 s.field3364=null;s.field3080={};s.field3084=4;s.field31b8=7;
 Object.defineProperty(s,'field31c0',{get(){assert.fail('third word');}});
 const seen=[];
 Object.assign(world,{getFrameRect(){return {left:0,top:0,right:8,bottom:7};},updateFudgers(){},moveFrameRect(){},
   setFrameRect(){seen.push('set');},copyFrameState(){seen.push(s.flag2d48);}});
 createNativeLightFrameUpdate(actor,world).popScriptLight();
 assert.deepEqual(seen,['set',1]);
});
test('original no-film hold point uses signed midpoint with DWORD overflow and preserves output identity',()=>{const f=fixture(),s=f.actor.execution,out={};s.field3310=-1;s.field140=-4;s.field148=1;s.field144=-7;s.field14c=2;assert.equal(f.api.hostServices.getHoldPoint(f.actor,out),out);assert.deepEqual(out,{x:-1,y:-2});s.field140=2147483647;s.field148=1;f.api.hostServices.getHoldPoint(f.actor,out);assert.equal(out.x,-1073741824);});
test('captured canonical Milk hold table remains valid and foreign address never dispatches',()=>{const f=fixture(),table=f.actor.execution.field0;f.actor.execution.field3310=-1;f.actor.execution.field0={address:table.address};assert.deepEqual(f.api.invoke(f.actor,table,0x3c,{}),{x:0,y:0});assert.throws(()=>f.api.invoke(f.actor,{address:table.address},0x3c,{}),/invokeUnknownNativeLightFrameVirtual/);});
import {createNativeTextureBitmapStorage} from '../../web/petz/native-texture-bitmap.js';
test('film hold point uses actual packed DIB dimensions and Milk virtual204 offset',()=>{const f=fixture(),s=f.actor.execution,film=createNativeTextureBitmapStorage(f.world.allocateNativePetConstruction(0x150));film.fieldc=2;film.field11c.field4=100;film.field11c.field0=80;film.field112=0;s.field3c24=film;s.field140=10;s.field148=110;s.field144=20;s.field14c=100;assert.deepEqual(f.api.hostServices.getHoldPoint(f.actor,{}),{x:138,y:110});s.field3ad8=100;s.field3310=-1;assert.deepEqual(f.api.hostServices.getHoldPoint(f.actor,{}),{x:60,y:60});});

test('Bone shares native Alpo film hold geometry with its canonical root',()=>{const f=fixture('bone'),s=f.actor.execution,film=createNativeTextureBitmapStorage(f.world.allocateNativePetConstruction(0x150));film.fieldc=2;film.field11c.field4=100;film.field11c.field0=80;film.field112=0;s.field3c24=film;s.field140=-200;s.field148=-100;s.field144=-40;s.field14c=40;assert.deepEqual(f.api.hostServices.getHoldPoint(f.actor,{}),{x:-72,y:50});});

test('Pet hold geometry projects the selected actual pose ball against its live rectangle',()=>{
 const f=fixture(),s=f.actor.execution;s.field0={address:0x5b88c0};s.field3c24=null;s.field3310=1;s.field140=100;s.field144=200;s.field148=140;s.field14c=250;
 const resource=f.world.allocateNativePetConstruction(4);s.field3080=resource;
 f.world.getFrameGeometryPose=(actor,captured,base)=>{assert.ok(actor===f.actor);assert.ok(captured===resource);assert.equal(base,0x31b8);return{points:[[0,0,0],[12,19,0]],bounds:{left:2,top:3}};};
 const first=f.api.invoke(f.actor,s.field0,0x3c,{});s.field140+=20;s.field144-=10;
 const moved=f.api.invoke(f.actor,s.field0,0x3c,{});assert.equal(moved.x-first.x,20);assert.equal(moved.y-first.y,-10);assert.notEqual(first.x,120);
});
