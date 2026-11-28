import assert from 'node:assert/strict';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from '../../web/petz/native-pet-biorhythm-update.js';
import {nativeGenomeValueAt} from '../../web/petz/native-genome-startup.js';
import {nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativePersonalityStartup} from '../../web/petz/native-personality-startup.js';
import {TEST_PETS} from './test-pets.js';

// Shared by the cats-eat-mice world tests (native-cat-mouse-*-original.test.mjs) and the lure-mouse observation
// (native-cat-lure-mouse-natural-original.test.mjs).
// The cats are adopted by the tests through the port's own adoption path
// (native-built-pet-fixture.js); no saved pet file is read. What a test then
// sets on its cat is what the game itself stores, through the game's own
// writers: a need (biorhythm) through the trait setter, as Cheat Options' Set
// need does; a personality base, as its Set trait does; and knowing the Mouse
// through LearnAboutSprite 530170, the call a finished investigation makes
// (Plan 42 phase 20), because GoalManager's request 51c260 offers a goal about
// a sprite only to a pet that knows it.
export const HUNTER=TEST_PETS.hunterCat; // a male Maine Coon, set to Liveliness 95: at or above the threshold
export const LAZY=TEST_PETS.lazyCat; // a female Persian, set to Liveliness 85: below it
// The game's own window size (the fixture's default 640 by 480 puts part of the floor, and the Mouse on it, below
// the screen, where a cat's stalking state refuses to pounce), and a pointer resting on the floor: the Mouse's last
// curiosity target is the cursor (52d350), and a pointer up on the wall keeps the Mouse along the floor line.
export const SCREEN=Object.freeze([1024,768]),POINTER=Object.freeze({x:512,y:650});
// The Family Room with its two Lairs, the mouse holes (fixture mode 2; mode 1 builds none), and the start-up Mice.
export const WORLD=Object.freeze({mice:true,displaySize:SCREEN,familyMode:2});
export const isMouse=a=>a?.execution?.field0===NATIVE_MOUSE_SPRITE_TABLES.root;
export function catMouseWorld(owners){
 const {world,heap,actor}=owners,s=actor.execution,manager=world.global66a810,info=s.field4b64;
 const scene=()=>heap.pointerWords(manager.field4c).slice(0,manager.field50).filter(Boolean);
 const sprites=scene().filter(isMouse),mice=sprites.filter(m=>m.execution.flag3d5c===0);
 assert.equal(sprites.length,5,'startup builds five MouseSprites');assert.equal(mice.length,2,'two of them are Mice, three Cockroaches');
 const need=index=>nativePetzInfoTraits(info.field9b0.field0)[index];
 const setNeed=(index,value)=>{const trait=need(index);createNativePetBiorhythmUpdate(world).traitVirtual(trait,trait.field0,0x10,value);};
 const personality=index=>{const owner=info.field5bb84,values=nativeRuntimeMemoryFor(owner).readPointer(owner,4);return nativeGenomeValueAt(values,32,index);};
 // LearnAboutSprite with a SpriteRef on automatic storage, as Plan 42 phase 20 passes it.
 const teach=sprite=>{const raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);for(const n of[0,4,8,12])views.pointers.add(n);
  const ref=views.record(0,16);ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;links.assign(ref,sprite);
  createNativePersonalityStartup(world).learn(s.field3d44,ref);links.destroy(ref,0);heap.releaseStackStorage(raw);};
 // The pet's goal stack: [goal id, plan id, plan phase, target is a Mouse].
 const goals=()=>s.field3d50.field14.filter(g=>g.field4>0).map(g=>({goal:g.field4,plan:g.field40?.field4??-1,phase:g.field40?.field38??-1,mouse:isMouse(g.field8?.fieldc),target:g.field8?.fieldc??null}));
 return{scene,sprites,mice,need,setNeed,personality,teach,goals,
  fullness:()=>need(1).field4,held:()=>s.field330c,
  // Liveliness (personality trait 0), Fullness (biorhythm 1) and Energy (biorhythm 0), then the two Mice taught.
  prepare({liveliness,fullness=5,energy=80,know=true}){personality(0).field4=liveliness;setNeed(1,fullness);setNeed(0,energy);if(know)for(const mouse of mice)teach(mouse);}};
}
// Per-update fingerprint of a run: frames published, a hash of every frame, random draws and a hash of every value.
export function traceWorld(world){
 const fnv=(h,d)=>{const v=new Int32Array(d.buffer,d.byteOffset,d.byteLength>>2);for(let k=0;k<v.length;k++)h=Math.imul(h^v[k],16777619);return h>>>0;};
 let frames=0,fh=0x811c9dc5,last,draws=0,rh=0x811c9dc5;
 Object.defineProperty(world,'lastFamilyFrame',{configurable:true,get(){return last;},set(v){last=v;fh=fnv(fh,v);frames++;}});
 const rnd=world.nextRandom;world.nextRandom=function(...a){draws++;const v=rnd.apply(this,a);rh=Math.imul(rh^v,16777619);return v;};
 return{line:()=>`${frames}/${fh.toString(16)}/${draws}/${(rh>>>0).toString(16)}`,draws:()=>draws,frames:()=>frames,
  // Every live actor's bytes, pointer tokens masked (as native-weather-dormancy-original.test.mjs compares them).
  actors(heap){const m=world.global66a810,seen=new Set();let masked=0x811c9dc5;
   for(const a of heap.pointerWords(m.field4c).slice(0,m.field50)){if(!a)continue;let own;try{own=heap.owner(a);}catch{continue;}if(seen.has(own))continue;seen.add(own);
    const b=heap.bytes(own),pad=new Uint8Array((b.length+3)&~3);pad.set(b);const w=new Int32Array(pad.buffer);for(let k=0;k<w.length;k++){const u=w[k]>>>0;if(u>=0x80000000&&u<0x90000000)w[k]=0;}masked=fnv(masked,pad);}
   return{masked,count:seen.size};}};
}
