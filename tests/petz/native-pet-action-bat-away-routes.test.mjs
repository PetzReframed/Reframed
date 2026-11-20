import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';
import {constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativePetStateAction} from '../../web/petz/native-pet-state-action.js';
import {createNativeEnchantedBoxConstruction,nativeEnchantedBoxLayout,isNativeEnchantedBoxTable} from '../../web/petz/native-enchanted-box-construction.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY} from '../../web/petz/native-enchanted-box-resource-inventory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {isNativePictureFrameTable} from '../../web/petz/native-family-room-picture-frame.js';
import {createNativeGarmentFactory} from '../../web/petz/native-garment-factory.js';
import {NATIVE_GARMENT_RESOURCE_INVENTORY} from '../../web/petz/native-garment-resource-inventory.js';
import {nativeGarmentKind} from '../../web/petz/native-garment-sprite.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {normalizePetzAngle} from '../../web/petz/motion.js';
import {createNativeBreedStartupValues,admitNativeBreedChild,isNativeBreedVtable,NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {createNativePetConstruction} from '../../web/petz/native-pet-construction.js';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

// A pet that noses a toy along (Plan69 PlanPushWithNose 564bf0, phase 8: +4b8a set, then +6e0 action 86 with the toy
// and the Empty sprite) bats it away at the action's event 6 in State 1 (StateAction 504250): 50452b..5045b4 asks the
// toy (+4b1c) +280 SetSpeed(rand2(5,20)) at 504549, +288 SetAngle(the mirrored heading) at 5045a3 and +274(pet) at
// 5045b4. Every AlpoSprite class keeps AlpoSprite::SetSpeed 420b60 and SetAngle 420b80 (fld qword [esp+4]; fst qword
// [ecx+3bd0] / [ecx+3bd8]; ret 8): the Enchanted Box root (Toyz/Enchanted Box.toy 65a8, thunks to Petz 5.exe exports
// 6259/6047) and the Haunted Box root (696c) too, whose own +274 (10002300 / 10002860) is RET 4. A pig nosing the
// Enchanted Box stopped the game at +280 (tests/petz/check_browser_native_pigs_bunnies.py, main runtime). The five
// Sprite_Pict modules, Sprite_Dirt (EXE 5aeec0) and Sprite_Clot_More (5adcac, every More garment) keep the same two
// bodies and AlpoSprite::SetUsed 4a88f0 at +274.
const stack=(_a,n)=>new Uint8Array(n);
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),w={...heap.hostServices,nextUnixTime:()=>123,getNativeNullSprite:()=>null,getShlGlobals:()=>({field2ac:{field0:0,field8:1024}}),reportNativeDownloadNotFound:()=>{},global66a598:null,global66a59c:0,global66a5a0:0,global66a348:null,global66a34c:0,global66a350:0,global66a578:null,global66a57c:0,global66a580:0,getNativeEnchantedBoxConstructionStackBytes:stack};
 const pet=createNativeActorStorage(heap,w.allocateNativePetConstruction(0x4be4),'pet'),head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;pet.field130={field4:0};
 const prior=w.resolveReferenceLinkHead;w.resolveReferenceLinkHead=(a,o,...r)=>a===pet?head:prior.call(w,a,o,...r);
 const mouse=()=>createNativeMouseSpriteConstruction(w).construct(w.allocateNativePetConstruction(0x3dd4));
 w.global66a088=constructNativeSpriteReference({});w.global66a338=mouse();
 // The pet's own slots: playback isolated as in native-pet-mouse-target-states.test.mjs, heading -30 (+374).
 pet.execution.field0={address:0x1234};
 w.getShell=()=>({field2ac:{left:0,top:0,right:640,bottom:480}});
 w.invokeNativePetActionViewportVirtual=(_a,_t,slot,out)=>{assert.equal(slot,0x328);Object.assign(out,{field0:100,field4:100,field8:150,fieldc:150});};
 w.invokeUnknownNativePetStateVirtual=(a,_t,slot,out)=>{assert.equal(a,pet);assert.equal(slot,0x4a0);out.field0=0;return 0;};
 w.invokeUnknownNativePetLocomotionVirtual=(a,_t,slot,target)=>{assert.equal(a,pet);assert.equal(slot,0x374);assert.equal(target,pet);return -30;};
 w.nextRandom=()=>4*7; //rand2(5,20) 490bc0: (28>>2)%16+5 = 12
 return {heap,w,pet,s:pet.execution,mouse,api:createNativePetStateAction(w)};
}
const float=(heap,a,at)=>{const b=heap.bytes(a,at,8);return new DataView(b.buffer,b.byteOffset,8).getFloat64(0,true);};
// State 1 event 6 with +4b8a set; the second target (+4b2c) is not a pet, so the toy is batted away.
function bat(f,toy,second=toy){f.s.field4b1c=toy;f.s.field4b2c=second;f.s.field3068=1<<6;f.s.flag4b8a=1;f.api.execute(f.pet,0,0);}
const batted=(f,toy,label)=>{
 assert.equal(float(f.heap,toy,0x3bd0),12,`${label} SetSpeed 420b60`);
 assert.equal(float(f.heap,toy,0x3bd8),normalizePetzAngle(98),`${label} SetAngle 420b80`);
 assert.equal(f.heap.stackDiagnostics().frames,0,label);
};

test('State 1 event 6 bats the Enchanted Box and the Haunted Box away: SetSpeed 420b60, SetAngle 420b80, then their own RET 4 +274',()=>{
 for(const module of NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY){
  const f=fixture(),box=createNativeEnchantedBoxConstruction(f.w).construct(f.w.allocateNativePetConstruction(nativeEnchantedBoxLayout(module).size),module),t=box.execution.field0;
  assert.equal(isNativeEnchantedBoxTable(t),true);assert.equal(t.rva,module.container==='Toyz/Enchanted Box.toy'?0x65a8:0x696c,module.container);
  bat(f,box);batted(f,box,module.container);
  assert.equal(box.execution.field3c4c.fieldc,null,`${module.container} +274 is RET 4: no pending holder`);
 }
});

test('a copied Enchanted Box table is not the box: State 1 still stops at its +280',()=>{
 const f=fixture(),module=NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY[0],box=createNativeEnchantedBoxConstruction(f.w).construct(f.w.allocateNativePetConstruction(nativeEnchantedBoxLayout(module).size),module);
 box.execution.field0={...box.execution.field0};
 assert.throws(()=>bat(f,box,f.mouse()),/^Error: Native Pet action state requires invokeUnknownNativePetActionStateVirtual \(slot0x280, Toyz\/Enchanted Box\.toy:rva0x65a8\)\.$/);
});

test('State 1 event 6 bats a picture frame, a More garment and Sprite_Dirt with the same bodies, then SetUsed 4a88f0 leaves the pet pending',()=>{
 const stacks=['XmasTree','XmasDecoration','XmasBox','Stool','LegacyFeeder','BugBarn','CatnipPlant','MarbleVase','JackOLantern','PropellerPlane','LegacySnowGlobe','PaintBrush','PaintCan','PaintLifecycle','PaintModule','Surprise','LegacyVacuum','RedToyCar','LegacySkateboardBehavior','Skateboard','Flute','LegacySnowflake','FleaCircus','FishFood','GoldfishBowl','Goldfish','MedicineBottle','Dogbed','Carpet','SimpleClock','EasterBasket','EasterEgg'];
 const rows=[];
 for(const name of ['Yellow Picture Frame','Blue Picture Frame','Brown Picture Frame','Green Picture Frame','Red Picture Frame']){
  const f=fixture();for(const n of stacks)f.w[`getNative${n}StackBytes`]=stack;
  const info=nativeLoadInfoStorage(f.w.allocateNativePetConstruction(0x430));info.field0=123;info.field308=0;
  const frame=createNativeFamilyRoomToyFactory(f.w,f.heap).getSprite(NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container===`Toyz/${name}.toy`),info,null);
  assert.equal(isNativePictureFrameTable(frame.execution.field0),true,name);
  bat(f,frame);batted(f,frame,name);assert.equal(frame.execution.field3c4c.fieldc,f.pet,name);rows.push(name);
 }
 let more=0;
 for(const m of NATIVE_GARMENT_RESOURCE_INVENTORY){
  const f=fixture(),info=nativeLoadInfoStorage(f.w.allocateNativePetConstruction(0x430));info.field0=15001;
  const factory=createNativeGarmentFactory(f.w,f.heap),g=factory.invokeExport(m,factory.getProcAddress(m,'GetSprite'),info,{});
  if(nativeGarmentKind(g.execution.field0)!=='more')continue;
  bat(f,g);batted(f,g,m.container);assert.equal(g.execution.field3c4c.fieldc,f.pet,m.container);more++;
 }
 assert.equal(more,87);
 const f=fixture(),dirt=createNativeAdoptionStarterToyConstruction(f.w).construct(f.w.allocateNativePetConstruction(0x3cb4),'dirt');
 assert.equal(dirt.execution.field0.address,0x5aeec0);
 bat(f,dirt);batted(f,dirt,'Sprite_Dirt');assert.equal(dirt.execution.field3c4c.fieldc,f.pet);
 assert.equal(rows.length,5);
});

// A pet can be the batted target too: State 1 bats whatever +4b1c holds at event 6 while +4b8a is set, and other states
// leave the flag set (StateNipper 52ebfb, StateDropped 509068, ...). Every shipped breed table's +280 and +288 are
// thunks to exports 6259 (SetSpeed 420b60) and 6047 (SetAngle 420b80), their IAT entries in .rdata; a player's breed
// file is admitted only when its .text, .rdata and .data equal a shipped one's (web/petz/custom-breed-file.js), so it is
// that breed's table. The game-free case admits a stand-in file that way; with PETZ_GAME_DIR the 32 shipped ones run.
async function breedTable(bytes){return(await createNativeBreedStartupValues({},bytes,{})).vtable;}
function batPet(table,label){
 const f=fixture(),other=createNativeActorStorage(f.heap,f.w.allocateNativePetConstruction(0x4be4),'pet');createNativePetConstruction(other,f.w).construct(1);other.execution.field0=table;
 assert.equal(isNativeBreedVtable(table),true,label);
 bat(f,other,f.mouse());batted(f,other,label);
 assert.equal(other.execution.field3c4c.fieldc,f.pet,`${label} +274 AlpoSprite::SetUsed 4a88f0 leaves the batting pet pending`);
}
test('State 1 event 6 bats a pet of an admitted breed file away: SetSpeed 420b60 and SetAngle 420b80, then SetUsed 4a88f0',async()=>{
 const bytes=new TextEncoder().encode('native-pet-action-bat-away-routes stand-in breed file'),digest=createHash('sha256').update(bytes).digest('hex');
 admitNativeBreedChild(digest,NATIVE_BREED_STARTUP_EVIDENCE.find(row=>row.name==='Pig.dog').sha256);
 batPet(await breedTable(bytes),'Pig.dog child');
});
test('State 1 event 6 bats a pet of each of the 32 shipped breeds away',{skip:!process.env.PETZ_GAME_DIR},async()=>{
 for(const row of NATIVE_BREED_STARTUP_EVIDENCE)batPet(await breedTable(new Uint8Array(readFileSync(join(process.env.PETZ_GAME_DIR,'Resource',row.name.endsWith('.cat')?'Catz':'Dogz',row.name)))),row.name);
 assert.equal(NATIVE_BREED_STARTUP_EVIDENCE.length,32);
});
