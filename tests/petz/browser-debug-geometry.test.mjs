import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserDebugGeometry} from '../../web/petz/browser-debug-geometry.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeClothesCloset} from '../../web/petz/native-clothes-closet.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {nativeEditorOutlineTables} from '../../web/petz/native-editor-outline.js';
import {createNativeSpriteBoundary} from '../../web/petz/native-sprite-boundary.js';
import {createNativeAreaConstruction} from '../../web/petz/native-area-construction.js';
import {createNativeAreaPermissions} from '../../web/petz/native-area-permissions.js';
import {createNativeRegionAdd} from '../../web/petz/native-region-add.js';
import {createNativeSurfaceMapAllocation} from '../../web/petz/native-surface-map-allocation.js';
import {registerNativeScenePropTables} from '../../web/petz/native-kitchen-prop-tables.js';
import {NATIVE_KITCHEN_CABINET_TABLES} from '../../web/petz/native-kitchen-cabinet.js';
import {NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {nativeFamilyRoomBackgroundTables} from '../../web/petz/native-family-room-background.js';
import {NATIVE_DOOR_TABLES} from '../../web/petz/native-adoption-door.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=n=>heap.hostServices.allocateNativePetConstruction(n),blocks=[];
 const words=values=>{const raw=alloc(values.length*4),d=new DataView(heap.bytes(raw).buffer,heap.bytes(raw).byteOffset,values.length*4);values.forEach((v,i)=>d.setInt32(i*4,v,true));blocks.push(raw);return raw;};
 const pointers=values=>{const raw=alloc(Math.max(1,values.length*4));values.forEach((v,i)=>heap.writePointer(raw,i*4,v));blocks.push(raw);return raw;};
 const area={field110:pointers([]),field114:0},shell={field2bc:448,field2c0:0};
 const renderer=alloc(16),front=alloc(0xa0),source={};
 heap.writePointer(renderer,12,front);heap.writePointer(front,0x9c,source);
 const frontData=new DataView(front.buffer,front.byteOffset,front.byteLength);
 frontData.setInt32(12,576,true);frontData.setInt32(16,128,true);
 const world={...heap.hostServices,global668e30:renderer,global66a820:area,getShlGlobals:()=>shell,getShell:()=>shell,
  getScriptCallbackGlobals:()=>({field4fc:3}),getNativeAreaConstructionScratch:()=>new Uint8Array(52),
  getNativeRegionAddStackBytes:()=>new Uint8Array(84),nextUnixTime:()=>0,
  nextRandom:()=>assert.fail('geometry must not consume RNG')};
 const client={children:[],appendChild(node){this.children.push(node);},ownerDocument:{createElement(){return{dataset:{},style:{},hidden:false,setAttribute(){},remove(){this.removed=true;}};}}};
 const canvas={width:1920,height:1080},records=[],binding={client,canvas};
 const api=createBrowserDebugGeometry(world,{client:()=>binding.client,canvas:()=>binding.canvas,overlay:record=>records.push(record)});
 // The final screen copy removes the front buffer's 128-pixel margin.
 const show=(write={x:3,y:7,sourceX:1,sourceY:2})=>api.display(binding.canvas,{...write,source,sourceX:write.sourceX+128,sourceY:write.sourceY+128});
 const actors=values=>{area.field110=pointers(values);area.field114=values.length;};
 const snapshot=()=>blocks.map(raw=>heap.bytes(raw).slice());
 return{heap,alloc,words,pointers,blocks,area,shell,world,client,canvas,binding,records,api,show,actors,snapshot,frontData,source};
}
const bounds=(left,top,right,bottom)=>({field0:left,field4:top,field8:right,fieldc:bottom});
const actor=(state={})=>({execution:{field0:{},flag3667:1,field140:20,field144:40,field148:50,field14c:80,...state}});

test('wave water overlay follows the expanded interaction area without a pointer hitbox',()=>{
 const f=fixture(),table={};registerNativeScenePropTables('bhwave',table,{});
 f.world.restoredRoomSet={Beach:true};let wide=true;f.world.wideRoomActive=()=>wide;
 f.actors([actor({field0:table,flag3667:0,field140:100,field148:260})]);
 f.show({x:0,y:0,sourceX:0,sourceY:0});f.api.set(true);
 const areas=()=>f.records.at(-1).geometry.rects.filter(r=>r.label==='Wave water');
 assert.deepEqual(areas(),[{kind:'region',label:'Wave water',x:478,y:40,width:300,height:40}]);
 assert.equal(f.records.at(-1).geometry.rects.some(r=>r.kind==='hit'),false);
 wide=false;f.show({x:0,y:0,sourceX:0,sourceY:0});
 assert.deepEqual(areas(),[{kind:'region',label:'Wave water',x:548,y:40,width:160,height:40}]);
});

test('disabled geometry retains the last display without reading native geometry or creating an overlay',()=>{
 const f=fixture();Object.defineProperty(f.area,'field668',{get:()=>assert.fail('disabled geometry scan')});
 f.world.getShlGlobals=()=>assert.fail('disabled shell scan');
 const before=f.heap.diagnostics();f.show();f.show();f.api.set(false);
 assert.equal(f.api.shown(),false);assert.equal(f.client.children.length,0);assert.equal(f.records.length,0);
 assert.deepEqual(f.heap.diagnostics(),before);
});

test('debug bounds retain the displayed source origin across toggles and ignore unrelated bitmap writes',()=>{
 const f=fixture();f.actors([actor()]);f.show();
 f.frontData.setInt32(12,777,true);f.frontData.setInt32(16,333,true);
 f.api.set(true);
 const hit=()=>f.records.at(-1).geometry.rects.find(r=>r.kind==='hit');
 assert.deepEqual([hit().x,hit().y],[470,45],'toggle uses the last displayed origin, not a newly changed buffer');
 f.api.display(f.canvas,{source:f.source,x:8,y:9,sourceX:781,sourceY:336});
 assert.deepEqual([hit().x,hit().y],[24,46],'the next valid copy captures its actual nonstandard source origin');
 const count=f.records.length;
 f.api.display(f.canvas,{source:{},x:800,y:900,sourceX:0,sourceY:0});
 assert.equal(f.records.length,count,'unrelated bitmap writes do not replace the room transform');
 f.api.set(false);f.api.set(true);
 assert.deepEqual([hit().x,hit().y],[24,46]);
});

test('live room regions, ledges and grab bounds use the wide surface origin and blit delta without native writes',()=>{
 const f=fixture(),regions=f.alloc(104);f.blocks.push(regions);
 const d=new DataView(f.heap.bytes(regions).buffer,f.heap.bytes(regions).byteOffset,104);
 const first=f.words([10,20,30,40]),dynamic=f.words([1,2,3,4]);
 f.heap.writePointer(regions,0,first);d.setInt32(4,1,true);
 f.heap.writePointer(regions,52,dynamic);d.setInt32(56,1,true);f.heap.writePointer(regions,96,{});
 f.area.field668=regions;f.area.field66c=2;
 const ledgeRaw=f.alloc(48),ledge=createNativeSpriteBoundary(f.world).construct(ledgeRaw,bounds(100,200,200,205),1,1);
 f.blocks.push(ledgeRaw);
 f.area.field658=f.pointers([ledge]);f.area.field65c=1;
 f.actors([actor({field3bb0:25,field3bb4:45,field3bb8:45,field3bbc:70}),actor({flag1c8:1})]);
 const before=f.snapshot(),diagnostics=f.heap.diagnostics();
 f.show();f.api.set(true);
 const record=f.records.at(-1),g=record.geometry;
 assert.equal(record.immediate,true);assert.equal(g.width,1920);
 assert.deepEqual(g.rects.find(r=>r.kind==='room'),{kind:'room',label:'Room viewport',x:0,y:0,width:1920,height:1080});
 assert.deepEqual(g.rects.find(r=>r.kind==='region'),{kind:'region',label:'Region 0: Digging and burying',x:460,y:25,width:20,height:20});
 assert.equal(g.rects.filter(r=>r.kind==='region').length,1,'modifier-backed region is not evaluated');
 assert.deepEqual(g.rects.find(r=>r.kind==='shelf'),{kind:'shelf',label:'Ledge 1',x:550,y:205,width:100,height:5});
 assert.deepEqual(g.rects.filter(r=>r.kind==='hit').map(r=>[r.x,r.y,r.width,r.height]),[[470,45,30,40],[475,50,20,25]]);
 assert.deepEqual(f.snapshot(),before);assert.deepEqual(f.heap.diagnostics(),diagnostics);
 assert.equal(f.client.children[0].style.pointerEvents,'none');
});

test('constructed surface horizon keeps active step heights and extends edge columns into the wings',()=>{
 const f=fixture(),horizon=f.words([100,150,120]);
 const surface=createNativeSurfaceMapAllocation(f.world).construct(f.alloc(32),1,3,8,null,horizon,null);
 f.area.fieldc28=surface;
 f.show({x:0,y:0,sourceX:0,sourceY:0});f.api.set(true);
 assert.deepEqual(f.records.at(-1).geometry.polygons,[{kind:'room',label:'Floor horizon',closed:false,points:[[0,100],[456,100],[456,150],[464,150],[464,120],[1920,120]]}]);
 surface.field10=2;f.show({x:0,y:0,sourceX:0,sourceY:0});
 assert.deepEqual(f.records.at(-1).geometry.polygons[0].points,[[0,100],[456,100],[456,150],[1920,150]],'inactive capacity is not drawn');
});

test('closet and open Case cells come from their live rectangles and follow changed geometry',()=>{
 const f=fixture(),closetCells=f.words([10,50,30,70,30,50,50,70]),caseCells=f.words([60,90,80,110]);
 const closet=createNativeClothesCloset(f.world).construct(f.alloc(0x3d34),1,'Toy Closet');
 Object.assign(closet.execution.field3cd0,bounds(10,50,50,70));Object.assign(closet.execution.field3ce0,bounds(10,50,50,90));
 Object.assign(closet.execution.field3d00,{field0:closetCells,field4:2});
 const suitcase=createNativeCaseConstruction({...f.world,nextRandom:()=>0}).construct(f.alloc(0x43bc),1);
 Object.assign(suitcase.execution,{flag3667:0,field3c60:1,field3de8:60,field3dec:90,field3df0:80,field3df4:110,field3e0c:caseCells,field3e10:1});
 f.actors([closet,suitcase]);f.show();f.api.set(true);
 let cells=f.records.at(-1).geometry.rects.filter(r=>r.kind==='shelf'&&!r.label);
 assert.deepEqual(cells.map(r=>[r.x,r.y,r.width,r.height]),[[460,55,20,20],[480,55,20,20],[510,95,20,20]]);
 const d=new DataView(f.heap.bytes(closetCells).buffer,f.heap.bytes(closetCells).byteOffset,32);d.setInt32(0,12,true);
 suitcase.execution.field3c60=0;f.show();
 cells=f.records.at(-1).geometry.rects.filter(r=>r.kind==='shelf'&&!r.label);
 assert.deepEqual(cells.map(r=>[r.x,r.y,r.width,r.height]),[[462,55,18,20],[480,55,20,20]]);
});

test('actual Area region construction and raw Boundary pointers are read without changing native storage',()=>{
 const f=fixture(),area=createNativeAreaConstruction(f.world).construct(f.alloc(0xaf4),1);
 const region=createNativeAreaPermissions(f.world).invoke(area,area.field0,0xb0,3);
 createNativeRegionAdd(f.world).add(region,bounds(40,80,120,160));
 f.world.global66a820=area;
 const raw=f.alloc(48);createNativeSpriteBoundary(f.world).construct(raw,bounds(100,200,300,210),1,1);
 area.field658=f.pointers([raw]);area.field65c=1;
 const owner=f.heap.bytes(f.heap.owner(area)).slice(),regionRows=f.heap.bytes(region.field0).slice(),before=f.heap.diagnostics();
 f.show();f.api.set(true);
 const shapes=f.records.at(-1).geometry.rects;
 assert.deepEqual(shapes.find(r=>r.kind==='region'),{kind:'region',label:'Region 3: Hanging and mounting',x:490,y:85,width:80,height:80});
 assert.deepEqual(shapes.find(r=>r.kind==='shelf'),{kind:'shelf',label:'Ledge 1',x:550,y:205,width:200,height:10});
 assert.deepEqual(f.heap.bytes(f.heap.owner(area)),owner);assert.deepEqual(f.heap.bytes(region.field0),regionRows);assert.deepEqual(f.heap.diagnostics(),before);
});

test('each disjoint region block names its purpose while unknown regions retain their number',()=>{
 const f=fixture(),area=createNativeAreaConstruction(f.world).construct(f.alloc(0xaf4),1);
 const permissions=createNativeAreaPermissions(f.world),add=createNativeRegionAdd(f.world).add;
 for(const [index,r] of [[2,[20,60,80,90]],[2,[100,60,140,90]],[8,[0,0,10,10]],[9,[830,310,831,311]],[30,[5,5,15,15]]]){
  add(permissions.invoke(area,area.field0,0xb0,index),bounds(...r));
 }
 f.world.global66a820=area;f.show();f.api.set(true);
 const regions=f.records.at(-1).geometry.rects.filter(r=>r.kind==='region');
 assert.deepEqual(regions.map(r=>r.label),[
  'Region 2: Planting seeds','Region 2: Planting seeds','Region 8: Rolling',
  'Region 9: Claw-sharpening target','Region 30 bounds',
 ]);
 assert.deepEqual([regions[3].x,regions[3].y,regions[3].width,regions[3].height],[1280,315,1,1]);
});

test('connected activity boxes share an exact debug outline without changing native selection data',()=>{
 const f=fixture(),area=createNativeAreaConstruction(f.world).construct(f.alloc(0xaf4),1);
 const permissions=createNativeAreaPermissions(f.world),add=createNativeRegionAdd(f.world).add;
 const shape=[[-448,300,-400,1080],[-400,296,-336,1080],[-336,292,0,1080]];
 for(const index of [0,8])for(const row of shape)add(permissions.invoke(area,area.field0,0xb0,index),bounds(...row));
 const snapshot=()=>[0,8].map(index=>{
  const r=permissions.invoke(area,area.field0,0xb0,index);
  return [f.heap.bytes(area.field668,index*52,52).slice(),f.heap.bytes(r.field0).slice(),f.heap.bytes(r.fieldc).slice()];
 });
 const before=snapshot(),diagnostics=f.heap.diagnostics();f.world.global66a820=area;
 f.show({x:0,y:0,sourceX:0,sourceY:0});f.api.set(true);
 const g=f.records.at(-1).geometry;
 assert.equal(g.rects.filter(r=>r.kind==='region').length,0,'the tall internal divisions are absent');
 assert.deepEqual(g.polygons.map(p=>p.label),['Region 0: Digging and burying','Region 8: Rolling']);
 for(const outline of g.polygons){
  assert.equal(outline.closed,true);
  assert.deepEqual(outline.points,[[112,292],[448,292],[448,1080],[0,1080],[0,300],[48,300],[48,296],[112,296]]);
 }
 f.show({x:0,y:0,sourceX:0,sourceY:0});
 assert.deepEqual(snapshot(),before,'all rectangles, selection weights and native records remain byte-exact');
 assert.deepEqual(f.heap.diagnostics(),diagnostics);
});

test('custom region outlines retain their authored points without calling Contains or a modifier',()=>{
 const f=fixture(),module={container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'};
 const table=nativeEditorOutlineTables(module).below.root,points=f.words([10,20,30,20,20,40,10,20]);
 f.actors([actor({field0:table,flag3667:0,field3c64:points,field3c68:4,flag3c60:0})]);
 f.show();f.api.set(true);
 assert.deepEqual(f.records.at(-1).geometry.polygons,[{kind:'region',label:'Custom below',closed:false,points:[[460,25],[480,25],[470,45],[460,25]]}]);
});

test('disable, queued travel and disposal immediately clear old geometry with increasing sequence numbers',()=>{
 const f=fixture();f.show();f.api.set(true);const initial=f.records.at(-1);
 f.api.set(false);const hidden=f.records.at(-1);
 assert.equal(hidden.hidden,true);assert.equal(hidden.immediate,true);assert.ok(hidden.seq>initial.seq);assert.equal(hidden.element.hidden,true);
 f.api.set(true);assert.ok(f.records.at(-1).geometry,'paused toggle reuses the last display');
 const next={field110:f.pointers([]),field114:0};f.api.sceneRequested(next);
 const cleared=f.records.at(-1);assert.equal(cleared.geometry,null);
 f.show();assert.equal(f.records.at(-1),cleared,'departing display cannot restore old geometry');
 f.world.global66a820=next;f.show();assert.ok(f.records.at(-1).geometry);
 f.api.dispose();assert.equal(f.records.at(-1).hidden,true);assert.equal(f.client.children[0].removed,true);
 const count=f.records.length;f.show();f.api.set(true);assert.equal(f.records.length,count);assert.equal(f.api.shown(),false);
});

test('cancelled scene travel restores the current geometry while paused',()=>{
 const f=fixture();f.show();f.api.set(true);
 for(const cancelled of [null,f.area]){
  f.api.sceneRequested({});assert.equal(f.records.at(-1).hidden,true);
  f.api.sceneRequested(cancelled);
  assert.ok(f.records.at(-1).geometry);assert.equal(f.records.at(-1).immediate,true);
 }
});

test('a replacement game client gets a fresh overlay and ignores the old canvas',()=>{
 const f=fixture();f.show();f.api.set(true);const old=f.records.at(-1).element;
 const replacement={children:[],ownerDocument:f.client.ownerDocument,appendChild(node){this.children.push(node);}};
 f.binding.client=replacement;f.binding.canvas={width:1024,height:768};f.shell.field2bc=0;
 const count=f.records.length;f.api.display(f.canvas,{x:0,y:0,sourceX:0,sourceY:0});assert.equal(f.records.length,count);
 f.show({x:0,y:0,sourceX:0,sourceY:0});
 assert.equal(old.hidden,true);assert.equal(old.removed,true);assert.equal(replacement.children.length,1);
 const latest=f.records.at(-1);assert.equal(latest.element,replacement.children[0]);assert.notEqual(latest.element,old);
 assert.deepEqual([latest.geometry.width,latest.geometry.height],[1024,768]);
});

test('disposal removes the overlay after the client and native shell have been released',()=>{
 const f=fixture();f.show();f.api.set(true);const element=f.records.at(-1).element;
 Object.defineProperty(f.binding,'client',{get:()=>assert.fail('released client must not be queried')});
 f.binding.canvas=null;f.world.getShlGlobals=()=>assert.fail('released shell must not be queried');
 f.api.dispose();
 assert.equal(f.records.at(-1).geometry,null);assert.equal(element.hidden,true);assert.equal(element.removed,true);
 assert.equal(f.api.shown(),false);
});

test('room viewport debug shows the cropped physical bounds inside the full drawing canvas',()=>{
 const f=fixture();f.shell.field2ac={left:-128,top:0,right:1152,bottom:650};
 f.show({x:0,y:0,sourceX:0,sourceY:0});f.api.set(true);
 const room=f.records.at(-1).geometry.rects.find(rect=>rect.kind==='room');
 assert.deepEqual(room,{kind:'room',label:'Room viewport',x:320,y:0,width:1280,height:650});
});

test('Kitchen cabinets, active Case buttons, clickable room props and mice expose exact hit, shelf and draw bounds',()=>{
 const f=fixture();
 const cabinetCells=f.words([100,120,140,160,140,120,180,160]);
 const cabinet=actor({
  field0:NATIVE_KITCHEN_CABINET_TABLES.root,flag3667:0,field353c:0,
  field3c60:90,field3c64:110,field3c68:190,field3c6c:220,
  field3c70:90,field3c74:110,field3c78:115,field3c7c:220,
  field3c80:100,field3c84:120,field3c88:180,field3c8c:200,
  field3ca8:cabinetCells,field3cac:2,
 });
 const suitcase=createNativeCaseConstruction({...f.world,nextRandom:()=>0}).construct(f.alloc(0x43bc),1);
 const caseBytes=f.heap.bytes(f.heap.owner(suitcase.execution)),caseView=new DataView(caseBytes.buffer,caseBytes.byteOffset,caseBytes.byteLength);
 caseBytes[0x3e30]=1;
 caseView.setInt32(0x3c74,600,true);caseView.setInt32(0x3c78,400,true);caseView.setInt32(0x3c7c,640,true);caseView.setInt32(0x3c80,420,true);
 Object.assign(suitcase.execution,{flag3667:0,field3c60:1,field3d30:3,field3de8:650,field3dec:400,field3df0:740,field3df4:490,field3e10:0});
 caseView.setInt32(0x3ce4,660,true);caseView.setInt32(0x3ce8,492,true);caseView.setInt32(0x3cec,679,true);caseView.setInt32(0x3cf0,503,true);
 const familyMod={container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256};
 const fireSwitch=actor({field0:nativeFamilyRoomBackgroundTables(familyMod,'background').root,flag3667:0,field3c60:448,field3c64:92,field3c68:491,field3c6c:129});
 const familyWindow=actor({field0:nativeFamilyRoomBackgroundTables(familyMod,'foreground').root,flag3667:0,field140:882,field144:56,field148:1024,field14c:216});
 f.world.wideFamilyWindowActive=()=>true;f.world.restoredFamilyRoom=true;
 const sinkTable={};registerNativeScenePropTables('sink',sinkTable,{});
 const sink=actor({field0:sinkTable,flag3667:0,field140:460,field144:140,field148:570,field14c:180});
 const petDoor=actor({field0:NATIVE_DOOR_TABLES.root,flag3667:0,field140:20,field144:300,field148:80,field14c:390});
 const mouse=actor({field0:NATIVE_MOUSE_SPRITE_TABLES.root,flag3667:0,field140:310,field144:410,field148:340,field14c:430});
 f.actors([cabinet,suitcase,fireSwitch,familyWindow,sink,petDoor,mouse]);
 f.show({x:0,y:0,sourceX:0,sourceY:0});f.api.set(true);
 let rects=f.records.at(-1).geometry.rects;
 assert.ok(rects.some(r=>r.kind==='hit'&&r.label==='Cabinet door'&&r.x===538&&r.y===110&&r.width===100));
 assert.ok(rects.some(r=>r.kind==='hit'&&r.x===1048&&r.y===400&&r.width===40&&r.height===20),'enabled Case button hitbox');
 assert.ok(rects.some(r=>r.kind==='hit'&&r.label==='Case scroll'&&r.x===1108&&r.y===492));
 assert.ok(rects.some(r=>r.kind==='hit'&&r.label==='Fireplace switch'&&r.x===896&&r.y===92));
 assert.ok(rects.some(r=>r.kind==='hit'&&r.label==='Window'&&r.x===1330&&r.y===56&&r.width===81),'widescreen Family Room window clamps right curtain');
 assert.ok(rects.some(r=>r.kind==='hit'&&r.label==='Sink'&&r.x===908&&r.y===140));
 assert.ok(rects.some(r=>r.kind==='hit'&&r.label==='Door'&&r.x===468&&r.y===300));
 assert.ok(rects.some(r=>r.kind==='draw'&&r.x===758&&r.y===410&&r.width===30&&r.height===20),'mouse draw bounds');
 cabinet.execution.field353c=2;
 f.show({x:0,y:0,sourceX:0,sourceY:0});
 rects=f.records.at(-1).geometry.rects;
 assert.ok(rects.some(r=>r.kind==='shelf'&&r.label==='Cabinet inventory'&&r.x===548&&r.y===120&&r.width===80));
 assert.ok(rects.some(r=>r.kind==='hit'&&r.label==='Cabinet close'&&r.x===538&&r.y===110&&r.width===25));
 assert.equal(rects.filter(r=>r.kind==='shelf'&&!r.label).length,2,'open cabinet publishes its two shelf slot cells');
});
