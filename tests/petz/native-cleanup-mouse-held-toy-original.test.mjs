import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {registerToys} from './native-scene-travel-fixture.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativePetPickupAttachment} from '../../web/petz/native-pet-pickup-attachment.js';
import {createNativeCaseCleanup} from '../../web/petz/native-case-cleanup.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
// The test male cat, adopted through the port's code (native-built-pet-fixture.js); no saved pet file is read.
const BUILT_CAT=BUILT_PETS.maleCat;
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));

// Browser report (tests/petz/check_browser_native_cleanup_many_toys.py, worker, 2026-11-15): Options > Cleanup
// stopped the game while a Family Room Mouse held a toy. CleanUpPlaypen 4e2f70 resets only the pets that
// hold a sprite (PetzMatch), not a Mouse, and Case Host +14 (4e2560) marks the held toy for deletion
// (+6c). The next update deletes it: ~AlpoSprite 4a6bf0 publishes the AlpoSprite tables (EXE 5b5510)
// and then tells every Mouse (+460, HandleSpriteDestroyed 4cc240). The holder runs DetachSprites
// 4b6ee0 (-1, 666), which asks the toy for +1c and +20: on the AlpoSprite table both are 4b2670
// (false), so the toy's own holder and speed are left alone and it goes back to the current Area
// before RemAlpo takes it out.
// The player takes the Cheese out of the Case with a real press and sets it down. Synthetic: the
// Mouse's pickup is called directly (Mouse +394 with the arguments its state 4 passes at 4cbe.., as
// native-mouse-state-interaction.js does), because a cat in the room eats the Cheese before a Mouse
// walks to it; Cleanup is the menu command's own routine (4046b0 arm 404a2d).
test('Family Room: Options > Cleanup while a Mouse holds a toy puts the toy away and the game runs on',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,step,settle}=owners,manager=world.global66a810;
 const scene=()=>heap.pointerWords(manager.field4c).slice(0,manager.field50).filter(Boolean);
 await registerToys(owners,['Cheese']);settle(300);
 const kase=scene().find(a=>a.execution.field0===NATIVE_CASE_TABLES.root),c=kase.execution;
 const rows=Array.from({length:c.field3dcc},(_,i)=>text(nativeLoadInfoRows(c.field3dc8)[i].backing.subarray(0x202,0x202+260)));
 const row=rows.findIndex(name=>name.toLowerCase().endsWith('cheese.toy'));assert.ok(row>=0,'the Case lists the Cheese: '+JSON.stringify(rows));
 const index=row-Math.imul(c.field3dfc,c.field3de4);assert.ok(index>=0&&index<c.field3e10,'the Cheese row is visible');
 const cell=(()=>{const b=heap.bytes(c.field3e0c,index*16,16),d=new DataView(b.buffer,b.byteOffset,16);return{x:(d.getInt32(0,true)+d.getInt32(8,true))>>1,y:(d.getInt32(4,true)+d.getInt32(12,true))>>1};})();
 step('hover',cell,{});step('take',cell,{left:true});
 const toy=world.global66a088.fieldc;assert.equal(nativeFamilyRoomToyKind(toy?.execution?.field0),'food','the press takes the Cheese out of the Case');
 const floor={x:300,y:650};for(let i=1;i<=12;i++)step(`carry${i}`,{x:cell.x+Math.trunc((floor.x-cell.x)*i/12),y:cell.y+Math.trunc((floor.y-cell.y)*i/12)},{left:true});
 step('drop',floor,{});assert.equal(world.global66a088.fieldc,null,'the Cheese is set down');
 const frames=heap.stackDiagnostics().frames;
 const mouse=scene().find(a=>a.execution.field0===NATIVE_MOUSE_SPRITE_TABLES.root&&a.execution.flag3d5c===0),m=mouse.execution;assert.ok(mouse,'startup builds a Mouse');
 createNativePetPickupAttachment(world).invoke(mouse,m.field0,0x394,toy,10,0,-1,0,1,0);
 assert.equal(m.field330c,toy,'the Mouse holds the Cheese (+330c)');assert.equal(m.field32fc,toy,'and controls it (+32fc)');
 assert.equal(toy.execution.field3b64,m.field3430,'the Cheese is in the Host of the Mouse');
 assert.equal(createNativeCaseCleanup(world).command(),1);
 assert.equal(toy.execution.flag1c8,1,'Cleanup marks the held Cheese for deletion');assert.equal(m.field330c,toy,'the Mouse still holds it until the deletion');
 // Before the fix this update stopped with "Native script sprite attachment requires invokeUnknownNativeScriptSpriteAttachmentVirtual."
 for(let i=0;i<5;i++)step(`after${i}`,{x:900,y:100},{});
 assert.equal(scene().includes(toy),false,'the Cheese is gone from the scene');
 assert.equal(m.field330c,null,'the Mouse holds nothing');assert.equal(m.field32fc,null,'and controls nothing');
 assert.equal(heap.stackDiagnostics().frames,frames,'no automatic storage is left registered');
},{mice:true,primaryPet:BUILT_CAT,familyMode:2,displaySize:[1024,768]}));
