import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeToySceneMembership} from '../../web/petz/native-toy-scene-membership.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
// A closed present does not update its contents (Host::RunUpdate 4c0c20 runs children only
// in state 3), so its lid and Bubble Maker keep the rectangles they were filled at until the
// present's own FixRects 4a14b0 moves them. FixRects overwrites its force argument with 1 when
// the present moved or was forced (4a15c6 mov byte [esp+58],1, read back at 4a1676), so every
// moved update calls SetRects(child, 1): the lid's draw rectangle takes the present's draw
// top-left and other contents are nudged inside the band.
const module=inventory.find(x=>x.container==='Toyz/Surprise.toy');
function setup(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0)});
 const world={...heap.hostServices,nextRandom:()=>0,getNativeSurpriseStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>({field2f8:0,field2fc:0}),getNativeRegionAddStackBytes:(...a)=>new Uint8Array(a[a.length-1]),getShell:()=>({field288:0,field28c:0,field290:800,field294:600})};
 const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));
 const make=(selector,id)=>{heap.bytes(info).fill(0);info.field308=selector;info.field0=id;const a=factory.getSprite(module,info,null);a.execution.field3b64=null;return a;};
 const present=make(0,10045),lid=make(1,10177),maker=make(2,10178),area={field0:'area',flag8:0,field110:null,field114:0,field10c:3};
 world.castNativeHost=(_a,h,type)=>h===present.execution.field3430&&type==='AlpoSprite'?present:null;world.castNativeDrawPointAlpo=h=>h===present.execution.field3430?present:null;world.castNativeAreaHost=h=>h===area?area:null;
 const rect=(a,l,t,r,b)=>Object.assign(a.execution,{field140:l,field144:t,field148:r,field14c:b});
 const draw=a=>{const s=a.execution;return[s.field140,s.field144,s.field148,s.field14c];};
 const grab=a=>{const r=createNativeHeapRecordViews(heap,heap.owner(a)).record(0x3bb0,16);return[r.field0,r.field4,r.field8,r.fieldc];};
 // A filled, closed present lying in the Area: the Bubble Maker then the lid in its Host.
 present.execution.field3b64=area;present.execution.field3430.field10c=0;
 const children=world.allocateNativePetConstruction(8);heap.writePointer(children,0,maker);heap.writePointer(children,4,lid);
 Object.assign(present.execution.field3430,{flag8:1,field110:children,field114:2});
 for(const c of[lid,maker])c.execution.field3b64=present.execution.field3430;
 lid.execution.field3acc=25;maker.execution.field3acc=-1; //adjective 2 (+3ac4+8)
 // RunAlways 4a7500 pushed the present's rectangle at the start of the update.
 const history=world.allocateNativePetConstruction(16);present.execution.field3ba0=history;present.execution.field3ba4=1;
 const pushHistory=()=>{const r=createNativeHeapRecordViews(heap,history).record(0,16),s=present.execution;r.field0=s.field140;r.field4=s.field144;r.field8=s.field148;r.fieldc=s.field14c;};
 return{heap,world,present,lid,maker,rect,draw,grab,pushHistory};
}
// UpdateFilmstripAndRect 4a7f70 (+1f8) with no strip step: the present's own FixRects(0).
const update=(f)=>{f.present.execution.flag3690=1;return createNativeToySceneMembership(f.world).refresh(f.present);};
test('a present dropped elsewhere carries its lid onto its own draw top-left, not the fill-time rectangle',()=>{
 const f=setup();
 f.rect(f.present,101,529,246,620);f.rect(f.lid,-69,-65,74,-12);f.rect(f.maker,-7,-40,-7,-40); //filled before the present reached the Case slot
 // RunUpdateGrabbed 4a7780 +38 moves it (+3bcc). Its Area clip 4a83a0 is outside this check, so the move runs detached.
 f.pushHistory();const area=f.present.execution.field3b64;f.present.execution.field3b64=null;createNativeAlpoDrawPoint(f.present,f.world).setDrawPoint({field0:0,field4:0},420,600);f.present.execution.field3b64=area;
 assert.equal(f.present.execution.flag3bcc,1);
 update(f);
 assert.equal(f.present.execution.flag3bcc,0,'FixRects clears the moved flag (+23c(0))');
 const[pl,pt,pr,pb]=f.draw(f.present),band=[f.present.execution.field3c68,f.present.execution.field3c6c,f.present.execution.field3c70,f.present.execution.field3c74];
 assert.deepEqual(band,[pl,pt-10,pr,pt+45],'closed band: top-10 .. top+45');
 assert.deepEqual(f.draw(f.lid),[pl,pt,pl+143,pt+53],'the lid takes the present draw top-left (SetRects 4a1880 branch)');
 assert.deepEqual(f.grab(f.lid),[pl,pt,pl+143,band[3]],'the lid grab rectangle follows, with the band bottom');
 const[ml,mt,mr,mb]=f.draw(f.maker);
 assert.ok(ml>=band[0]+10&&mr<=band[2]-10&&mt>=band[1]-5&&mb<=pb-10,{maker:f.draw(f.maker),band,present:f.draw(f.present)});
 assert.deepEqual(f.grab(f.maker),[ml,mt,mr,band[3]]);
 // A later still update leaves the children where they are (not moved, not forced: SetRects(child, 0)).
 const lid=f.draw(f.lid),maker=f.draw(f.maker);f.pushHistory();update(f);assert.deepEqual(f.draw(f.lid),lid);assert.deepEqual(f.draw(f.maker),maker);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
