import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHartConstruction,NATIVE_HART_TABLES} from '../../web/petz/native-hart-construction.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {createNativeHartMating} from '../../web/petz/native-hart-mating.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {TEST_PETS} from './test-pets.js';
const ansi=s=>new TextEncoder().encode(s+'\0');
// The Hart names the mating pair: the test cat pair.
const MALE=TEST_PETS.maleCat.name,FEMALE=TEST_PETS.femaleCat.name;
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeHartMatingStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)},actor=createNativeHartConstruction(world).construct(world.allocateNativePetConstruction(0x3f8c)),raw=heap.bytes(actor),frame=new Uint8Array(24),d=new DataView(frame.buffer);d.setUint16(8,20,true);d.setUint16(10,10,true);const film={fieldc:1,field112:-1,field114:{field90:0,field98:0,words:Array(8).fill(-1)},field148:{field88:1,field84:[{field10:ansi('HartA'),field14:0,field1c:1,field18:frame}]}};actor.execution.field3c24=film;const calls=[];world.global66ac48=actor;world.global66a810={};world.addNativeMatingHartToCurrentArea=(manager,a,index)=>{assert.equal(manager,world.global66a810);assert.equal(a,actor);assert.equal(index,-1);calls.push('scene');};return{heap,world,actor,raw,film,calls,api:createNativeHartMating(world),text(offset){const b=raw.subarray(offset),end=b.indexOf(0);return String.fromCharCode(...b.subarray(0,end));}};}
test('Hart announcement uses actual frame selection/playback and geometry defaults',()=>{const f=fixture();assert.equal(f.api.get(),f.actor);f.api.show(f.actor,{field0:100,field4:200},ansi(MALE),ansi(FEMALE),ansi('Together'));assert.deepEqual(f.calls,['scene']);assert.equal(f.film.field112,0);assert.equal(f.film.field114.field90,1);assert.equal(f.film.field114.words[0],0);assert.deepEqual([f.actor.execution.field140,f.actor.execution.field144,f.actor.execution.field148,f.actor.execution.field14c],[95,190,105,210]);assert.equal(f.actor.execution.flag3b78,1);assert.equal(new DataView(f.raw.buffer).getInt32(0x3c7c,true),100);assert.deepEqual([f.text(0x3c80),f.text(0x3d80),f.text(0x3e80)],[MALE,FEMALE,'Together']);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});
test('the growing heart, names and dismissal button stay together at phone room edges and after rotation',()=>{
 const f=fixture(),s=f.actor.execution,draw=createNativeAlpoDrawPoint(f.actor,f.world);
 let room={left:234,top:0,right:790,bottom:600};
 f.world.getNativeHartStackBytes=(_actor,n)=>new Uint8Array(n);
 f.world.nativeRoomViewportCropped=true;
 f.world.getShlGlobals=()=>({field2ac:room});
 f.api.show(f.actor,{field0:238,field4:580},ansi(MALE),ansi(FEMALE),ansi('Together'));
 const check=()=>{
  assert.ok(s.field140>=room.left&&s.field144>=room.top&&s.field148<=room.right&&s.field14c<=room.bottom);
  assert.equal(s.field148-s.field140,396);assert.equal(s.field14c-s.field144,332);
  assert.deepEqual([f.text(0x3c80),f.text(0x3d80)],[MALE,FEMALE]);
  createNativeHartConstruction(f.world).updateGeometry(f.actor,0);
  assert.deepEqual([s.field3c60,s.field3c64,s.field3c68,s.field3c6c],[s.field140+169,s.field144+254,s.field140+222,s.field144+299]);
 };
 f.world.getNativeHartFrameRectangle=()=>({field0:2,field4:10,field8:398,fieldc:342});
 f.world.getNativeHartNamedRectangle=()=>({field0:171,field4:264,field8:224,fieldc:309});
 draw.setDrawRect({field0:40,field4:414,field8:436,fieldc:746});check();
 room={left:0,top:0,right:1024,bottom:390};draw.clip();
 assert.equal(s.field3c6c,s.field144+299);check();
 draw.setDrawPoint({},1024,0);check();
 draw.setDrawPoint({},512,195);check();
 assert.deepEqual([s.field140,s.field144],[314,29]);
});
test('combined-name threshold truncates longer side first with native12 plus three dots',()=>{for(const[left,right,wantLeft,wantRight]of[['a'.repeat(12),'b'.repeat(12),'a'.repeat(12),'b'.repeat(12)],['a'.repeat(20),'b'.repeat(5),'a'.repeat(12)+'...','b'.repeat(5)],['a'.repeat(5),'b'.repeat(20),'a'.repeat(5),'b'.repeat(12)+'...'],['a'.repeat(13),'b'.repeat(13),'a'.repeat(12)+'...','b'.repeat(12)+'...']]){const f=fixture();f.api.show(f.actor,{field0:0,field4:0},ansi(left),ansi(right),ansi('unshortened'));assert.equal(f.text(0x3c80),wantLeft);assert.equal(f.text(0x3d80),wantRight);assert.equal(f.text(0x3e80),'unshortened');}});
test('table and film captures survive callbacks while point and name incoming arguments reload',()=>{const f=fixture(),original=f.actor.execution.field0,replaced={address:77},next={field0:8,field4:9};let stack;f.world.getNativeHartMatingStackBytes=(_a,n)=>(stack=new Uint8Array(n));const frames=createNativeFilmstripFrames(f.world);f.world.getNativeHartNamedRectangle=(film,out,name)=>{assert.equal(film,f.film);assert.equal(name,'HartA');f.actor.execution.field0=replaced;f.heap.writePointer(stack,20,next);return frames.namedRectangle(film,out,name);};const slots=[];f.world.invokeNativeHartVirtual=(a,table,slot,...args)=>{slots.push(slot);if(slot===0x2c){assert.equal(table,original);f.heap.writePointer(stack,24,ansi('changed'));}else{assert.equal(table,replaced);assert.equal(slot,0x38);assert.deepEqual(args.slice(1),[8,9]);}};f.api.show(f.actor,{field0:1,field4:2},ansi('old'),ansi('other'),ansi('last'));assert.deepEqual(slots,[0x2c,0x38]);assert.equal(f.text(0x3c80),'changed');assert.equal(f.heap.stackDiagnostics().frames,0);});
test('missing HartA skips immediate frame select but still performs named playback and rectangle calls',()=>{const f=fixture(),events=[];f.world.findNativeHartFrame=()=>{events.push('find');return-1;};f.world.selectNativeHartFrame=()=>assert.fail('negative frame must not select');f.world.selectNativeToyFilmstrip4351a0=()=>events.push('play');f.api.show(f.actor,{field0:0,field4:0},ansi('a'),ansi('b'),ansi('c'));assert.deepEqual(events,['find','play']);});
test('native failure retires only automatic storage and diagnostic failure retains it',()=>{for(const native of[true,false]){const f=fixture(),error=native?{nativeCode:4}:Error('unsupported');f.world.selectNativeToyFilmstrip4351a0=()=>{throw error;};assert.throws(()=>f.api.show(f.actor,{field0:0,field4:0},ansi('a'),ansi('b'),ansi('c')),e=>e===error);assert.deepEqual(f.calls,['scene']);assert.equal(f.film.field112,0);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}});
test('Hart immediate-selection gate tests signed AX while preserving full second return for setter',()=>{for(const value of[0xffff,0x10000]){const f=fixture();let finds=0,selects=0;f.world.findNativeHartFrame=()=>{finds++;return value;};f.world.selectNativeHartFrame=(_film,index)=>{selects++;assert.equal(index,value);};f.world.selectNativeToyFilmstrip4351a0=()=>{};f.api.show(f.actor,{field0:0,field4:0},ansi('a'),ansi('b'),ansi('c'));assert.equal(finds,value===0xffff?1:2);assert.equal(selects,value===0xffff?0:1);}});
