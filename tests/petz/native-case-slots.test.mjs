import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCaseConstruction,NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {createNativeCaseSlots,nativeCaseMaxPets} from '../../web/petz/native-case-slots.js';
import {createNativeCaseRestoredObjects} from '../../web/petz/native-case-restored-objects.js';
import {createNativeCaseSavedPets} from '../../web/petz/native-case-saved-pets.js';
import {createNativeCaseSize} from '../../web/petz/native-case-size.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {nativeOberonSceneReferences} from '../../web/petz/native-oberon-construction.js';

// PETZ_MAX_PETS (port addition): the Case's logical slot list. Other Cases stand in
// for the slot pets: each has a WORD ID (+3694) and a reference head (+43b0).
// light: plain stand-ins (the WORD ID and the reference head +43b0 only), for hundreds of slot pets.
function fixture(max=4,{light=false}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0,resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)]};
 const make=()=>createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));
 const stand=i=>{const head={};head.field4=head;head.field8=head;return{field130:{field4:0x4280},execution:{field3694:3000+i,field43b0:head}};};
 const actor=make(),pets=Array.from({length:max+1},(_,i)=>{if(light)return stand(i);const p=make();p.execution.field3694=3000+i;return p;});
 world.global66aa00=world.allocateNativePetConstruction(0x430*(max+1));world.global66aa04=max+1;nativeLoadInfoRows(world.global66aa00).forEach((r,i)=>{r.field0=3000+i;});
 const slots=createNativeCaseSlots(world,max);world.nativeCaseSlots=slots;const links=createNativeReferenceLink(world),s=actor.execution;
 const put=(k,pet)=>{links.assign(slots.ref(s,k),pet);slots.setIndex(s,k,pet?(pet.execution.field3694-3000):-1);};
 const ids=()=>Array.from({length:max},(_,k)=>slots.target(s,k)?.execution.field3694??null);
 return{heap,world,actor,s,pets,slots,links,put,ids};
}
test('the applied value accepts native IDs up to 1000 and falls back to 50 or the lower cap',()=>{
 for(const v of[2,3,9,10,11,100,1000])assert.equal(nativeCaseMaxPets(v),v);
 for(const v of[undefined,null,1,1001,'4',4.5,NaN])assert.equal(nativeCaseMaxPets(v),50);
 assert.equal(nativeCaseMaxPets(undefined,10),10);
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 for(const v of[2,1001,'5'])assert.throws(()=>createNativeCaseSlots({...heap.hostServices},v),/3\.\.1000/);
});
test('slots 0 and 1 are the native fields; the extra slots are real 5b6400 references in one allocation',()=>{
 const f=fixture(4),{s,slots}=f;
 assert.equal(slots.ref(s,0),s.field3d98);assert.equal(slots.ref(s,1),s.field3da8);
 for(const k of[2,3]){const r=slots.ref(s,k);assert.equal(r.field0.address,0x5b6400);assert.equal(r.field4,r);assert.equal(r.fieldc,null);assert.equal(slots.index(s,k),-1);}
 assert.equal(slots.ref(s,4),undefined);assert.equal(slots.length(s),2);assert.equal(slots.page(s),0);
 f.put(3,f.pets[3]);assert.equal(f.pets[3].execution.field43b0.field4,slots.ref(s,3));assert.equal(slots.index(s,3),3);
 const before=f.heap.diagnostics().heapAllocations;slots.destroy(f.actor);
 assert.equal(f.heap.diagnostics().heapAllocations,before-1);assert.equal(f.pets[3].execution.field43b0.field4,f.pets[3].execution.field43b0);
});
test('N slot pets give max(2,min(max,N+1)) slots; the page moves only inside them',()=>{
 const f=fixture(4),{s,slots,actor}=f;
 assert.equal(slots.run(actor),false);assert.equal(slots.length(s),2);assert.equal(slots.enabled(s,1),false);assert.equal(slots.enabled(s,-1),false);
 f.put(0,f.pets[0]);assert.equal(slots.run(actor),false);assert.equal(slots.length(s),2);
 f.put(1,f.pets[1]);assert.equal(slots.run(actor),true);assert.equal(slots.length(s),3);assert.equal(slots.enabled(s,1),true);
 assert.equal(slots.scroll(actor,-1),false);assert.equal(slots.scroll(actor,1),true);assert.equal(slots.page(s),1);
 assert.deepEqual([slots.visible(s,0),slots.visible(s,1)],[1,2]);assert.equal(slots.position(s,2),1);assert.equal(slots.position(s,0),-1);
 assert.equal(slots.scroll(actor,1),false);assert.equal(slots.firstEmpty(s),2);
 f.put(2,f.pets[2]);slots.run(actor);assert.equal(slots.length(s),4);
 f.put(3,f.pets[3]);slots.run(actor);assert.equal(slots.length(s),4,'never more than max');assert.equal(slots.firstEmpty(s),-1);
 assert.equal(slots.scroll(actor,1),true);assert.equal(slots.page(s),2);
});
test('a gap closes: later slot pets move down with their index and flag, and the page follows the shorter list',()=>{
 const f=fixture(5),{s,slots,actor}=f;for(let k=0;k<4;k++)f.put(k,f.pets[k]);slots.run(actor);assert.equal(slots.length(s),5);
 slots.scroll(actor,1);slots.scroll(actor,1);slots.scroll(actor,1);assert.equal(slots.page(s),3);
 slots.setFlag(s,3,1);f.put(1,null);assert.equal(slots.run(actor),true);
 assert.deepEqual(f.ids(),[3000,null,3002,3003,null],'N=3 wants 4 slots: the trailing empty goes, the middle gap stays ready');
 assert.equal(slots.length(s),4);assert.equal(slots.page(s),2);
 f.put(2,null);slots.run(actor);
 assert.deepEqual(f.ids(),[3000,null,3003,null,null]);assert.equal(slots.length(s),3);assert.equal(slots.index(s,2),3);assert.equal(slots.flag(s,2),1);assert.equal(slots.flag(s,3),0);
 assert.equal(f.pets[3].execution.field43b0.field4,slots.ref(s,2));assert.equal(slots.ref(s,3).fieldc,null);assert.equal(slots.index(s,3),-1);assert.equal(slots.page(s),1);
 f.put(0,null);slots.run(actor);assert.deepEqual(f.ids(),[null,3003,null,null,null]);assert.equal(slots.length(s),2);assert.equal(slots.page(s),0);
});
test('the leaving flag of each extra slot pet comes from its +13c in history',()=>{
 const f=fixture(4),{s,slots,actor}=f;f.put(2,f.pets[2]);const seen=[];
 slots.history(actor,p=>{seen.push(p);return 0x101;});assert.deepEqual(seen,[f.pets[2]]);assert.equal(slots.flag(s,2),1);assert.equal(slots.flag(s,3),0);
});
test('the buttons show the page; SetSize(2) is refused while an extra slot pet is in states 13..16',()=>{
 const f=fixture(4),{s,slots,actor,world}=f;f.put(0,f.pets[0]);f.put(1,f.pets[1]);slots.run(actor);slots.scroll(actor,1);
 assert.equal(slots.target(s,slots.visible(s,0)),f.pets[1]);assert.equal(slots.target(s,slots.visible(s,1)),null);
 world.global66a820=null;s.field3c60=1;f.put(2,f.pets[2]);f.pets[2].execution.field3d04=14;
 assert.equal(createNativeCaseSize(world).size(actor,2),1);assert.equal(s.field3c60,1);
});
test('the saved slot vector keeps every slot and the restore gives each its pet and roster index',()=>{
 const f=fixture(4),{s,slots,actor,world}=f;for(let k=0;k<4;k++)f.put(k,f.pets[k]);slots.run(actor);
 const output={field0:world.allocateNativePetConstruction(16),field4:0,field8:1};
 createNativeCaseSavedPets(world).save(actor,output);assert.equal(output.field4,4);
 assert.deepEqual(nativeOberonSceneReferences(output.field0).slice(0,4).map(r=>r.fieldc.execution.field3694),[3000,3001,3002,3003]);
 const other=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));
 createNativeCaseRestoredObjects(world).invoke(other,NATIVE_CASE_TABLES.root,0x2e4,output);
 const o=other.execution;assert.deepEqual([0,1,2,3].map(k=>slots.target(o,k).execution.field3694),[3000,3001,3002,3003]);
 assert.deepEqual([0,1,2,3].map(k=>slots.index(o,k)),[0,1,2,3]);
 // A two-row vector (the Adoption Center's after Adopt Now) fills slots 0 and 1; the pets that held
 // slots before and lost them take the free slots in their old order.
 createNativeCaseRestoredObjects(world).restore(other,{field4:2,field0:[{fieldc:f.pets[4]},{fieldc:null}]});
 assert.deepEqual([0,1,2,3].map(k=>slots.target(o,k)?.execution.field3694??null),[3004,3000,3001,3002],'no room is left for the fifth');
 assert.deepEqual([0,1,2,3].map(k=>slots.index(o,k)),[4,0,1,2]);
 // A slot pet whose row is now empty takes the first free slot: here its own.
 const third=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc)),t3=third.execution;
 createNativeCaseRestoredObjects(world).restore(third,{field4:2,field0:[{fieldc:f.pets[0]},{fieldc:f.pets[1]}]});
 createNativeCaseRestoredObjects(world).restore(third,{field4:2,field0:[{fieldc:null},{fieldc:f.pets[1]}]});
 assert.deepEqual([0,1,2,3].map(k=>slots.target(t3,k)?.execution.field3694??null),[3000,3001,null,null]);
 // Without the slot list (the original two slots) nothing is re-slotted.
 delete world.nativeCaseSlots;const fourth=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc)),t4=fourth.execution;
 createNativeCaseRestoredObjects(world).restore(fourth,{field4:2,field0:[{fieldc:f.pets[0]},{fieldc:f.pets[1]}]});
 createNativeCaseRestoredObjects(world).restore(fourth,{field4:2,field0:[{fieldc:f.pets[2]},{fieldc:null}]});
 assert.deepEqual([t4.field3d98.fieldc?.execution.field3694,t4.field3da8.fieldc],[3002,null]);
});
test('the arrows: press then release over an enabled arrow moves the page; the ends are disabled',()=>{
 const f=fixture(4),{s,slots,actor,world}=f;const shell={field514:0};world.getShlGlobals=()=>shell;
 s.flag3e30=1;s.flag3e31=1;const h=f.heap,d=new DataView(h.bytes(actor).buffer,h.bytes(actor).byteOffset);
 for(const[i,top]of[[0,100],[1,122]]){d.setInt32(0x3c74+i*16,10,true);d.setInt32(0x3c78+i*16,top,true);d.setInt32(0x3c7c+i*16,95,true);d.setInt32(0x3c80+i*16,top+22,true);}
 assert.deepEqual(slots.arrow(s,-1),{field0:95,field4:100,field8:108,fieldc:122});assert.deepEqual(slots.arrow(s,1),{field0:95,field4:122,field8:108,fieldc:144});
 let dirty=0;const redraw=()=>dirty++;
 assert.equal(slots.input(actor,100,130,true,false,false,redraw),false);assert.equal(dirty,0,'a disabled arrow takes no press');
 f.put(0,f.pets[0]);f.put(1,f.pets[1]);slots.run(actor);
 assert.equal(slots.input(actor,100,130,true,false,false,redraw),false);assert.equal(shell.field514,10);assert.equal(dirty,1);
 assert.equal(slots.input(actor,100,130,false,true,false,redraw),true);assert.equal(slots.page(s),1);assert.equal(dirty,2);
 slots.input(actor,100,105,true,false,false,redraw);assert.equal(slots.input(actor,300,300,false,true,false,redraw),false,'released away: no move');assert.equal(slots.page(s),1);
 slots.input(actor,100,105,true,false,false,redraw);assert.equal(slots.input(actor,0,0,false,false,true,redraw),false,'a blocked Case drops the press');
 s.flag3e31=0;assert.equal(slots.input(actor,100,105,true,false,false,redraw),false);
});
test('the arrows draw into a bottom-up 24-bit (BGR) or 8-bit (nearest palette entry) surface, inside the clip',()=>{
 const f=fixture(4),{s,slots,actor,world}=f;s.flag3e30=1;s.flag3e31=1;const h=f.heap,d=new DataView(h.bytes(actor).buffer,h.bytes(actor).byteOffset);
 for(const[i,top]of[[0,10],[1,32]]){d.setInt32(0x3c74+i*16,0,true);d.setInt32(0x3c78+i*16,top,true);d.setInt32(0x3c7c+i*16,22,true);d.setInt32(0x3c80+i*16,top+22,true);}
 const palette=new Uint8Array(1024);const set=(i,r,g,b)=>{palette[i*4]=b;palette[i*4+1]=g;palette[i*4+2]=r;};set(1,0x0b,0x60,0x9e);set(2,0x58,0xc2,0xf3);set(3,255,255,255);set(4,0x0d,0x2f,0x3f);set(5,0x47,0x7e,0x9e);world.global662cd8=palette;
 const W=64,H=64,pixels=new Uint8Array(W*H),surface={};
 Object.assign(world,{getNativeTextureBitDepth:()=>8,getNativeTextureRectangle:(_s,o)=>Object.assign(o,{field0:0,field4:0,field8:W,fieldc:H}),getNativeTextureOrigin:(_s,o)=>Object.assign(o,{field0:0,field4:0}),getNativeTextureStride:()=>W,lockNativeTexturePixels:()=>pixels,unlockNativeTexturePixels:()=>{}});
 const at=(x,y)=>pixels[(H-y-1)*W+x];
 slots.draw(actor,surface,{field0:0,field4:0,field8:W,fieldc:H});
 // Up arrow at x 22..34, y 10..31: edge row and column, fill, a disabled muted-blue glyph and all four beveled edges.
 assert.equal(at(22,10),2);assert.equal(at(22,20),2);assert.equal(at(30,30),1);assert.equal(at(28,19),5);assert.equal(at(34,20),4);assert.equal(at(28,31),4);
 f.put(0,f.pets[0]);f.put(1,f.pets[1]);slots.run(actor);pixels.fill(0);
 slots.draw(actor,surface,{field0:0,field4:0,field8:W,fieldc:50});
 assert.equal(at(28,51),0,'outside the clip');assert.equal(at(28,32),2,'top edge of the down arrow');assert.equal(at(28,34),1);
 // Down arrow glyph (enabled): light blue with its shadow one pixel right and down.
 const rows=[];for(let y=32;y<50;y++){let r='';for(let x=22;x<35;x++)r+=at(x,y);rows.push(r);}
 assert.ok(rows.some(r=>r.includes('2222222')),rows.join('\n'));assert.ok(rows.some(r=>r.includes('4')),rows.join('\n'));
 // Pressing reverses both bevels and shifts the same tiny glyph by one pixel.
 world.getShlGlobals=()=>({});
 slots.input(actor,28,42,true,false,false,()=>{});pixels.fill(0);
 slots.draw(actor,surface,{field0:0,field4:0,field8:W,fieldc:H});
 assert.equal(at(22,32),4);assert.equal(at(34,40),2);assert.equal(at(28,53),2);
 assert.equal(at(25,41),1);assert.equal(at(26,42),2);assert.equal(at(33,43),4);
 slots.input(actor,0,0,false,false,true,()=>{});
 // The world's back buffer is 24-bit BGR: the colours themselves, three bytes a pixel.
 const rgb=new Uint8Array(W*3*H);Object.assign(world,{getNativeTextureBitDepth:()=>24,getNativeTextureStride:()=>W*3,lockNativeTexturePixels:()=>rgb});
 slots.draw(actor,surface,{field0:0,field4:0,field8:W,fieldc:H});const px=(x,y)=>Array.from(rgb.subarray((H-y-1)*W*3+x*3,(H-y-1)*W*3+x*3+3));
 assert.deepEqual(px(22,10),[0xf3,0xc2,0x58]);assert.deepEqual(px(30,30),[0x9e,0x60,0x0b]);assert.deepEqual(px(21,10),[0,0,0]);assert.deepEqual(px(25,41),[0xf3,0xc2,0x58],'enabled glyph is blue, not white');assert.deepEqual(px(28,19),[0x9e,0x7e,0x47],'disabled glyph is distinct muted blue');assert.deepEqual(px(34,40),[0x3f,0x2f,0x0d],'right bevel is dark');
 const repaint=()=>slots.draw(actor,surface,{field0:0,field4:0,field8:W,fieldc:H});
 world.nativeCaseBackgroundRgb=[226,150,184];
 repaint();
 assert.deepEqual(px(25,41),[255,255,255],'background-only changes use the default toolbar ink');
 assert.deepEqual(px(28,19),[220,203,241],'disabled arrow blends the face and toolbar ink');
 world.nativeCaseTextRgb=[52,18,78];
 world.nativeCaseDividerRgb=[120,32,64];
 repaint();
 assert.deepEqual(px(22,10),[64,32,120]);
 assert.deepEqual(px(28,19),[131,84,139]);
 assert.deepEqual(px(25,41),[78,18,52]);
 assert.ok(slots.scroll(actor,1));
 repaint();
 assert.deepEqual(px(28,19),[78,18,52],'up is enabled on the last page');
 assert.deepEqual(px(25,41),[131,84,139],'down is muted on the last page');
 world.nativeCaseBackgroundRgb=world.nativeCaseDividerRgb=world.nativeCaseTextRgb=null;
 repaint();
 assert.deepEqual(px(28,19),[0xf3,0xc2,0x58],'reset restores the original arrow palette');
 world.getNativeTextureBitDepth=()=>32;rgb.fill(0);slots.draw(actor,surface,{field0:0,field4:0,field8:W,fieldc:H});assert.equal(rgb.some(Boolean),false,'other depths draw nothing');
});
// The real Case phases (native-case-phases.js) with the slot list: input, run and history.
import {createNativeCasePhases} from '../../web/petz/native-case-phases.js';
function phases(max=4,options){
 const f=fixture(max,options),{world,s,heap,actor}=f,calls=[];world.invokeNativeCasePhaseVirtual=(a,t,slot,...args)=>{calls.push([slot,a===actor?'case':a.execution.field3694,...args.filter(x=>typeof x==='number')]);return slot===0x13c?1:undefined;};
 world.getNativeCaseInputStackBytes=n=>new Uint8Array(n);world.getNativeCaseHistoryStackBytes=n=>new Uint8Array(n);world.runNativeCaseBaseInput=()=>{};world.runNativeCaseBaseUpdate=()=>{};world.runNativeCaseBaseHistory=()=>{};
 world.global66a094=null;world.global66a0a4=null;const shell={field2f8:0,field2fc:0,flag2da:0,flag2db:0,field514:0};world.getShlGlobals=()=>shell;
 const d=new DataView(heap.bytes(actor).buffer,heap.bytes(actor).byteOffset);
 for(const[i,top]of[[0,100],[1,122]]){d.setInt32(0x3c74+i*16,10,true);d.setInt32(0x3c78+i*16,top,true);d.setInt32(0x3c7c+i*16,95,true);d.setInt32(0x3c80+i*16,top+22,true);}
 s.flag3e30=1;s.flag3e31=1;s.field3c60=1;s.flag3de0=0;s.field3e28=0;
 return{...f,calls,shell,api:createNativeCasePhases(world)};
}
test('Case input: an arrow press and release moves the page with the slot buttons sound; a slot button opens Pick A Pet for its logical slot',()=>{
 const f=phases(4),{s,slots,actor,shell,calls,api}=f;f.put(0,f.pets[0]);f.put(1,f.pets[1]);api.run(actor);
 assert.equal(slots.length(s),3);assert.equal(s.flag43a8,1);assert.ok(calls.some(c=>c[0]===0x4c),'a changed list dirties the Case');calls.length=0;s.flag43a8=0;
 Object.assign(shell,{field2f8:100,field2fc:130,flag2da:1,flag2db:0});api.input(actor);assert.equal(slots.page(s),0);assert.equal(shell.field514,10);
 Object.assign(shell,{flag2da:0,flag2db:1});api.input(actor);assert.equal(slots.page(s),1);assert.equal(s.flag43a8,1);
 assert.deepEqual(calls.filter(c=>c[0]===0x2a4).map(c=>c.slice(0,3)),[[0x2a4,'case',0]],'one click sound');
 // Slot button 1 now shows logical slot 2, the ready one: its release opens Pick A Pet (+2d8) for slot 2.
 calls.length=0;f.world.global66aa04=5;f.world.global66a820={field9d4:null,field32a:Uint8Array.from([...'Family Room'].map(c=>c.charCodeAt(0)).concat(0))};
 f.world.compareNativeCaseAreaName=()=>1;d32(f,0x3d18,2);api.input(actor);
 assert.deepEqual(calls.find(c=>c[0]===0x2d8),[0x2d8,'case',2]);
});
function d32(f,o,v){new DataView(f.heap.bytes(f.actor).buffer,f.heap.bytes(f.actor).byteOffset).setInt32(o,v,true);}
test('Case run closes gaps and history reads each extra slot pet +13c; without the list neither runs',()=>{
 const f=phases(4),{s,slots,actor,calls,api}=f;for(let k=0;k<4;k++)f.put(k,f.pets[k]);api.run(actor);slots.scroll(actor,1);slots.scroll(actor,1);
 f.put(1,null);f.put(2,null);calls.length=0;api.run(actor);
 assert.deepEqual(f.ids(),[3000,null,3003,null]);assert.equal(slots.length(s),3);assert.equal(slots.page(s),1);
 calls.length=0;api.history(actor);assert.deepEqual(calls.filter(c=>c[0]===0x13c).map(c=>c[1]),[3000,3003]);
 f.put(1,f.pets[2]);calls.length=0;api.history(actor);assert.deepEqual(calls.filter(c=>c[0]===0x13c).map(c=>c[1]),[3000,3002,3003]);assert.equal(slots.flag(s,2),1);
 delete f.world.nativeCaseSlots;calls.length=0;api.history(actor);assert.deepEqual(calls.filter(c=>c[0]===0x13c).map(c=>c[1]),[3000,3002]);
});
// Large counts (PETZ_MAX_PETS_CAP up to 1000).
test('1000 slots: one allocation of 998 references, one ready slot at a time, and a page for every slot',()=>{
 const max=1000,f=fixture(max,{light:true}),{s,slots,actor,heap}=f;
 const before=heap.diagnostics();slots.ref(s,999);const after=heap.diagnostics();
 assert.equal(after.heapAllocations,before.heapAllocations+1);assert.equal(after.allocatedBytes-before.allocatedBytes,998*16);
 assert.equal(slots.ref(s,1000),undefined);
 for(let n=0;n<max;n++){
  const k=slots.firstEmpty(s);assert.equal(k,n);f.put(k,f.pets[n]);slots.run(actor);
  assert.equal(slots.length(s),Math.max(2,Math.min(max,n+2)),`${n+1} pets`);
 }
 assert.equal(slots.firstEmpty(s),-1);assert.deepEqual(f.ids(),Array.from({length:max},(_,i)=>3000+i));
 const pages=[slots.page(s)];while(slots.scroll(actor,1))pages.push(slots.page(s));
 assert.deepEqual(pages,Array.from({length:999},(_,i)=>i));assert.deepEqual([slots.visible(s,0),slots.visible(s,1)],[998,999]);
 assert.equal(slots.enabled(s,1),false);assert.equal(slots.enabled(s,-1),true);assert.equal(slots.target(s,slots.visible(s,1)),f.pets[999]);
 while(slots.scroll(actor,-1));assert.equal(slots.page(s),0);assert.equal(slots.enabled(s,-1),false);
});
test('1000 slots: gaps close across the list with roster indices and flags, and the saved vector restores every slot',()=>{
 const max=1000,f=fixture(max,{light:true}),{s,slots,actor,world}=f;for(let k=0;k<max;k++)f.put(k,f.pets[k]);slots.run(actor);
 while(slots.scroll(actor,1));assert.equal(slots.page(s),998);slots.setFlag(s,998,1);
 for(const k of[999,500,0])f.put(k,null);
 // N=997 wants 998 slots: the trailing empty goes, then the highest gap below a pet closes; the gap at 0 stays the ready slot.
 assert.equal(slots.run(actor),true);assert.equal(slots.length(s),998);assert.equal(slots.page(s),996);
 const want=[null,...Array.from({length:999},(_,i)=>3001+i).filter(id=>id!==3500&&id!==3999),null,null],ids=f.ids();
 assert.deepEqual(ids,want);assert.equal(slots.index(s,997),998,'pet 3998 moved down from slot 998 to 997 with its roster index');
 assert.equal(slots.flag(s,997),1);assert.equal(slots.flag(s,998),0);assert.equal(slots.index(s,998),-1);
 for(let k=1;k<998;k++)assert.equal(slots.index(s,k),ids[k]-3000);
 const output={field0:world.allocateNativePetConstruction(16),field4:0,field8:1};
 createNativeCaseSavedPets(world).save(actor,output);assert.equal(output.field4,998);
 const other=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));
 createNativeCaseRestoredObjects(world).invoke(other,NATIVE_CASE_TABLES.root,0x2e4,output);
 assert.deepEqual(Array.from({length:max},(_,k)=>slots.target(other.execution,k)?.execution.field3694??null),want);
 assert.deepEqual(Array.from({length:998},(_,k)=>slots.index(other.execution,k)),want.slice(0,998).map(id=>id===null?-1:id-3000));
});
test('Case input pages through 100 slots one slot per arrow press and release, with the slot buttons sound',()=>{
 const f=phases(100,{light:true}),{s,slots,actor,shell,calls,api}=f;
 for(let k=0;k<99;k++)f.put(k,f.pets[k]);api.run(actor);assert.equal(slots.length(s),100);calls.length=0;
 const press=(x,y)=>{Object.assign(shell,{field2f8:x,field2fc:y,flag2da:1,flag2db:0});api.input(actor);Object.assign(shell,{flag2da:0,flag2db:1});api.input(actor);Object.assign(shell,{flag2db:0});};
 const shown=[[slots.visible(s,0),slots.visible(s,1)]];
 for(let i=0;i<120;i++){press(100,130);const now=[slots.visible(s,0),slots.visible(s,1)];if(now[0]===shown.at(-1)[0])break;shown.push(now);}
 assert.deepEqual(shown,Array.from({length:99},(_,i)=>[i,i+1]),'every page once, then the disabled arrow');
 assert.equal(slots.target(s,99),null,'the last button shows the ready slot');assert.equal(calls.filter(c=>c[0]===0x2a4).length,98,'one click per page');
 for(let i=0;i<120&&slots.page(s)>0;i++)press(100,105);assert.equal(slots.page(s),0);assert.equal(slots.enabled(s,-1),false);
});
