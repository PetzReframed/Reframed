import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeMouseSpriteConstruction,NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativePetPickupAttachment} from '../../web/petz/native-pet-pickup-attachment.js';
import {setNativeAlpoHolder} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';

// A Mouse the player holds has the cursor as its holder (+3c38) and stays in its
// Area; every AlpoSprite::RunClicks (4a7070) also copies the holder into the
// last-holder reference +3c3c (+3c48). A pet that takes it runs
// CharacterSprite +394 (4b6c90, the same body for the pets, CharacterSprite and
// MouseSprite), whose Oberon::MoveAlpoToHost (4cdf00) removes the Mouse from the
// Area and adds it to the pet's Host. MouseSprite (EXE 5b7124) keeps AlpoSprite
// RemInHostExtraCode 4a7ef0 at +200 and AddInHostExtraCode 4a7e70 at +1fc: with a
// holder (or last holder) their only effect is event 0 (or 1) through 4cefd0 when
// the host is the Case's. The carrier and the cursor are constructed MouseSprites.
function world(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),shell={field278:0,flag2b:0,field378:0,field4fc:0};
 const w={...heap.hostServices,getNativeRegionAddStackBytes:n=>new Uint8Array(n),global66ab54:null,global66a810:{field4:{fieldc:null}},global66a820:{field114:0,field110:[]},
  getScriptCallbackGlobals:()=>shell,getNativeAreaConstructionScratch:()=>new Uint8Array(0x34),nextRandom:()=>20};
 w.resolveReferenceLinkHead=(a,o)=>(a.execution??a)['field'+o.toString(16)];
 const make=()=>createNativeMouseSpriteConstruction(w).construct(w.allocateNativePetConstruction(0x3dd4));
 const area=createNativeAreaConstruction(w).construct(w.allocateNativePetConstruction(0xaf4),1);
 w.global66a088=constructNativeSpriteReference({});w.global66a338=make();
 return {heap,w,make,area};
}
// The Mouse out of its hole in the Area, held by the hand for at least one update.
function heldMouse(w,make,area){
 const mouse=make(),m=mouse.execution;m.flag3667=1;m.field3d00.field4=0;
 createNativeSceneMembership(w).moveToArea(w.global66a810,mouse,area,-1);
 setNativeAlpoHolder(mouse,w,w.global66a338,0);createNativeReferenceLink(w).assign(m.field3c3c,m.field3c38);
 return mouse;
}
const pickUp=(w,carrier,mouse)=>createNativePetPickupAttachment(w).invoke(carrier,carrier.execution.field0,0x394,mouse,0,0,0,null,1,0);

test('a carrier takes the Mouse out of the hand: MouseSprite Removed 4a7ef0 and Added 4a7e70 complete, no event outside the Case',()=>{
 const {heap,w,make,area}=world(),carrier=make(),mouse=heldMouse(w,make,area),m=mouse.execution;
 assert.equal(m.field3b64,area);assert.equal(m.field3c38,w.global66a338);assert.equal(m.field3c48,w.global66a338);
 const events=[];w.getPetStartupCaseReference=()=>constructNativeSpriteReference({});w.notifyNativeToySceneEvent=(...args)=>events.push(args);
 pickUp(w,carrier,mouse);
 assert.equal(m.field3b64,carrier.execution.field3430,'the Mouse moves into the carrier');
 assert.equal(heap.readPointer(carrier.execution.field3430.field110,0),mouse);
 assert.equal(carrier.execution.field32fc,mouse);
 assert.equal(heap.readPointer(area.field110,0),null,'its Area slot is emptied');
 assert.deepEqual(events,[]);
 assert.equal(m.field0,NATIVE_MOUSE_SPRITE_TABLES.root);
});

test('4a7ef0 compares the host it leaves with the Case host and then posts event 0 with the holder',()=>{
 const {w,make,area}=world(),carrier=make(),mouse=heldMouse(w,make,area);
 const events=[],caseRef=constructNativeSpriteReference({});caseRef.fieldc={execution:{field3430:area}};
 w.getPetStartupCaseReference=()=>caseRef;w.notifyNativeToySceneEvent=(...args)=>events.push(args);
 pickUp(w,carrier,mouse);
 assert.deepEqual(events,[[0,mouse,w.global66a338,0]]);
});
