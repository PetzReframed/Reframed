import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeToySceneMembership} from '../../web/petz/native-toy-scene-membership.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
// Sprite_Bask::FixRects 493730 overwrites its force argument with 1 when the
// basket moved (+238) or was forced (493842 mov byte [esp+58],1 after a push,
// read back at 4938d4 mov ecx,[esp+54]), so after every move each toy child is
// SetRects 4939c0(child, 1): carried by the centre's travel, then clamped inside
// the new band (+3c68..+3c74), with the band bottom as its grab bottom.
const find=name=>inventory.find(x=>x.container===name);
function setup(container){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0)});
 const world={...heap.hostServices,nextRandom:()=>0,getNativeSpriteBaskStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>({field2f8:0,field2fc:0}),getNativeRegionAddStackBytes:(...a)=>new Uint8Array(a[a.length-1]),getShell:()=>({field288:0,field28c:0,field290:800,field294:600})};
 const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));
 const make=(module,id)=>{heap.bytes(info).fill(0);info.field308=0;info.field0=id;const a=factory.getSprite(module,info,null);a.execution.field3b64=null;return a;};
 const basket=make(find(container),10050),toy=make(find('Toyz/Coconut.toy'),10051),area={field0:'area',flag8:0,field110:null,field114:0,field10c:3};
 world.castNativeHost=()=>null;world.castNativeDrawPointAlpo=h=>h===basket.execution.field3430?basket:null;world.castNativeAreaHost=h=>h===area?area:null;
 // The basket lies in the Area with the toy in its Host.
 basket.execution.field3b64=area;
 const children=world.allocateNativePetConstruction(4);heap.writePointer(children,0,toy);
 Object.assign(basket.execution.field3430,{flag8:1,field110:children,field114:1});toy.execution.field3b64=basket.execution.field3430;
 // RunAlways 4a7500 pushed the basket's rectangle at the start of the update.
 const history=world.allocateNativePetConstruction(16);basket.execution.field3ba0=history;basket.execution.field3ba4=1;
 const pushHistory=()=>{const r=createNativeHeapRecordViews(heap,history).record(0,16),s=basket.execution;r.field0=s.field140;r.field4=s.field144;r.field8=s.field148;r.fieldc=s.field14c;};
 const rect=(a,l,t,r,b)=>Object.assign(a.execution,{field140:l,field144:t,field148:r,field14c:b});
 const draw=a=>{const s=a.execution;return[s.field140,s.field144,s.field148,s.field14c];};
 const grab=a=>{const r=createNativeHeapRecordViews(heap,heap.owner(a)).record(0x3bb0,16);return[r.field0,r.field4,r.field8,r.fieldc];};
 return{heap,world,basket,toy,rect,draw,grab,pushHistory};
}
// UpdateFilmstripAndRect 4a7f70 (+1f8) with no strip step: the basket's own FixRects(0).
const update=f=>{f.basket.execution.flag3690=1;return createNativeToySceneMembership(f.world).refresh(f.basket);};
for(const container of['Toyz/Wicker Basket.toy','Toyz/Nest Bed.toy'])test(`a moved ${container.slice(5,-4)} re-clamps the toy lying in it, as SetRects(child, 1) does`,()=>{
 const f=setup(container);
 f.rect(f.basket,100,300,240,420);f.rect(f.toy,90,290,130,330); //the toy hangs over the rim, above the inner band
 // RunUpdateGrabbed 4a7780 +38 (AlpoSprite::SetDrawPoint 4a80a0) carries the basket: centre (170,360) -> (420,500).
 // Its Area clip 4a83a0 is outside this check, so the move runs detached.
 f.pushHistory();const area=f.basket.execution.field3b64;f.basket.execution.field3b64=null;createNativeAlpoDrawPoint(f.basket,f.world).setDrawPoint({field0:0,field4:0},420,500);f.basket.execution.field3b64=area;
 assert.equal(f.basket.execution.flag3bcc,1);assert.deepEqual(f.draw(f.basket),[350,440,490,560]);
 update(f);
 assert.equal(f.basket.execution.flag3bcc,0,'FixRects clears the moved flag (+23c(0))');
 const s=f.basket.execution;assert.deepEqual([s.field3c68,s.field3c6c,s.field3c70,s.field3c74],[350,495,490,535],'in an Area: top+55 .. top+95');
 // Carried by (+250,+140) to 340,430,380,470; then left 340 < 350+20 -> +30, top 430 < 495 -> +65.
 assert.deepEqual(f.draw(f.toy),[370,495,410,535],'SetRects(child, 1) moves the toy inside the band');
 assert.deepEqual(f.grab(f.toy),[370,495,410,535],'the toy grab rectangle ends at the band bottom');
 // A later still update is SetRects(child, 0): the toy keeps its rectangle.
 f.rect(f.toy,300,600,340,640);f.pushHistory();update(f);
 assert.deepEqual(f.draw(f.toy),[300,600,340,640]);assert.deepEqual(f.grab(f.toy),[300,600,340,535]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
