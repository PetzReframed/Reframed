import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeEditorOutline,nativeEditorOutlineTables,nativeEditorOutlineKind,nativeEditorOutlineHead} from '../../web/petz/native-editor-outline.js';
import {nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeEditorObjects} from '../../web/petz/native-editor-objects.js';
import {createNativeEditorMedia} from '../../web/petz/native-editor-media.js';
import {createNativeDrawPortLine} from '../../web/petz/native-draw-port-line.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeEditorGlobals} from '../../web/petz/native-editor-globals.js';
import {createNativeLedgeDestruction} from '../../web/petz/native-ledge-destruction.js';
import {createNativeAlpoPhysicsArea} from '../../web/petz/native-alpo-physics-area.js';
import {createNativeMenuStrings} from '../../web/petz/native-menu-strings.js';
import {isNativeFootprintTable} from '../../web/petz/native-footprint.js';
import {createNativeApplicationUiResources} from '../../web/petz/native-application-ui-resources.js';
import {spawnSync} from 'node:child_process';
const module={container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'};
function fixture(points=[[100,100],[200,100],[200,200],[100,200],[100,100]]){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2d:1,field2f8:0,field2fc:0,flag2da:0,flag2db:0,flag2d0:0,flag2d1:0,field2ac:{field0:0,field4:0,field8:640,fieldc:480}},cursor=[],rand=[];
 const world={...heap.hostServices,getShlGlobals:()=>shell,global66a810:{field4c:null,field50:0},global663238:{},global66a088:{fieldc:null},global66a098:constructNativeSpriteReference({}),
  getNativeEditorOutlineStackBytes:(_a,n)=>new Uint8Array(n),getNativeEditorObjectsStackBytes:(_a,n)=>new Uint8Array(n),resolveReferenceLinkHead:(a,o)=>a.execution[`field${o.toString(16)}`],
  resetNativeAlpoInputCursor:(...a)=>cursor.push(['jump',...a.slice(1)]),setNativeAlpoInputCursor:(...a)=>cursor.push(['neutral',...a.slice(1)]),nextRandom:()=>{rand.push(1);return 40;}};
 const raw=world.allocateNativePetConstruction(0x102c),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0xd18);const editor=views.record(0,0x102c);editor.fielddd4=13;
 const api=createNativeEditorOutline(world),actor=api.construct(world.allocateNativePetConstruction(0x3ccc),module,editor,'outline'),s=actor.execution;
 editor.fieldd18=world.allocateNativePetConstruction(4);editor.fieldd1c=1;editor.fieldd20=1;heap.writePointer(editor.fieldd18,0,actor);
 s.flag3c61=1;s.flag3c62=1;for(const [x,y]of points)createNativeEditorObjects(world).invoke(actor,s.field0,0x310,s.field3c68,{field0:x,field4:y});
 const objects=createNativeEditorObjects(world),pts=()=>{const b=heap.bytes(s.field3c64),d=new DataView(b.buffer,b.byteOffset,b.length);return Array.from({length:s.field3c68},(_,i)=>[d.getInt32(i*8,true),d.getInt32(i*8+4,true)]);};
 api.invoke(actor,s.field0,0x2c,api.bounds(actor,{}));
 return{heap,world,shell,editor,api,actor,s,objects,pts,cursor,rand};}
test('Contains counts edge crossings on either side; a rectangle outline uses its draw rectangle',()=>{const f=fixture([[100,100],[200,100],[150,200],[100,100]]);const c=(x,y)=>f.objects.contains(f.actor,x,y);
 assert.equal(c(150,150),1);assert.equal(c(110,190),0);assert.equal(c(250,150),0);assert.equal(c(150,99),0);
 f.s.flag3c60=1;f.s.field140=0;f.s.field144=0;f.s.field148=10;f.s.field14c=10;assert.equal(c(9,9),1);assert.equal(c(10,9),0);});
test('InsertPoint grows max(count+1, 2*capacity, 1) and RemovePoint closes the gap',()=>{const f=fixture();assert.equal(f.s.field3c6c,8);f.objects.invoke(f.actor,f.s.field0,0x310,1,{field0:150,field4:100});assert.deepEqual(f.pts().slice(0,3),[[100,100],[150,100],[200,100]]);f.objects.invoke(f.actor,f.s.field0,0x30c,1);assert.deepEqual(f.pts(),[[100,100],[200,100],[200,200],[100,200],[100,100]]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('RunClicks drags a vertex with s_UserStop and the original cursor calls, keeps the polygon closed, and releases',()=>{const f=fixture(),{shell,s}=f;
 Object.assign(shell,{field2f8:101,field2fc:102,flag2da:1});f.objects.runClicks(f.actor);
 assert.equal(s.field3c74,0);assert.equal(s.flag3c70,1);assert.equal(f.world.global66a098.fieldc,f.actor);assert.deepEqual(f.cursor,[['jump',0,0],['neutral',s.field366c]]);assert.equal(s.flag3cb4,1);assert.deepEqual(f.rand,[1,1]);
 Object.assign(shell,{field2f8:80,field2fc:70,flag2db:1});f.objects.runClicks(f.actor);assert.deepEqual(f.pts()[0],[80,70]);assert.deepEqual(f.pts()[4],[80,70]);
 Object.assign(shell,{flag2da:0,flag2db:1});f.objects.runClicks(f.actor);assert.equal(s.flag3c70,0);assert.equal(s.field3b6c,-52000);assert.deepEqual(f.cursor.at(-1),['neutral',0]);assert.equal(s.flag3cac,0);assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[71,61,209,209]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('RunClicks inserts on a segment press, drags the whole closed area inside, and marks an offscreen drop for deletion',()=>{const f=fixture(),{shell,s}=f;
 Object.assign(shell,{field2f8:150,field2fc:101,flag2da:1});f.objects.runClicks(f.actor);assert.equal(s.field3c68,6);assert.equal(s.field3c74,1);assert.deepEqual(f.pts()[1],[150,101]);
 Object.assign(shell,{flag2da:0});f.objects.runClicks(f.actor);createNativeReferenceLink(f.world).assign(f.world.global66a098,null); //the exe's input phase clears s_UserStop between updates
 Object.assign(shell,{field2f8:150,field2fc:150,flag2da:1,flag2db:0});f.objects.runClicks(f.actor);assert.equal(s.field3c74,-1);assert.deepEqual([s.field3ca4,s.field3ca8],[150,150]);
 Object.assign(shell,{field2f8:900,field2fc:150,flag2db:1});f.objects.runClicks(f.actor);assert.deepEqual(f.pts()[0],[850,100]);
 Object.assign(shell,{flag2da:0});f.objects.runClicks(f.actor);assert.equal(s.flag3cac,1);});
test('a right press inside a closed area loads its popup into the Editor and the menu commands set Hangable/Gazeable',()=>{const f=fixture(),{shell,s,editor,heap}=f,seen=[];s.field3cb0=0xcd;
 Object.assign(f.world,{loadMenuA:(m,id)=>{seen.push(['load',id]);return{id};},getSubMenu:(m,i)=>({sub:m.id}),destroyMenu:m=>seen.push(['destroy',m])});shell.field518='exe';
 Object.assign(shell,{field2f8:150,field2fc:150,flag2d0:1});f.objects.runClicks(f.actor);assert.deepEqual(seen,[['load',0xcd]]);assert.equal(heap.readPointer(editor,0xf74),f.actor);assert.equal(heap.bytes(editor,0xf68,1)[0],1);assert.deepEqual(heap.readPointer(editor,0xf64),{sub:0xcd});
 assert.throws(()=>f.objects.command(editor,0x4e6d),/Sprite_Surface_Above/);heap.writePointer(editor,0xf74,f.actor);assert.equal(f.objects.command(editor,0x4e8a),true);assert.equal(heap.readPointer(editor,0xf74),null);
 heap.writePointer(editor,0xf74,f.actor);assert.equal(f.objects.command(editor,0x4e50),true);assert.equal(s.flag3cac,1);assert.equal(f.objects.command(editor,0x4e72),false);});
test('Draw strokes the dashed outline into a 24-bit port with the original palette and boxes each point',()=>{const f=fixture([[10,10],[40,10],[40,30],[10,30],[10,10]]),surfaces=createNativeWorldRendererSurfaces(f.world),port=surfaces.constructSurface(f.world.allocateNativePetConstruction(0xac));
 surfaces.initializeSurface?.call;port.field14=64;port.field18=48;port.field1c=192;port.field94=f.world.allocateNativePetConstruction(192*48);const palette=new Uint8Array(1024);for(let i=0;i<256;i++)palette.set([i,i+1,i+2,0],i*4);f.world.global662cd8=palette;const fills=[];f.world.fillNativeSurface43f230=(p,r,c)=>fills.push([r.field0,r.field4,r.field8,r.fieldc,c]);
 f.objects.draw(f.actor,null,null,port,0);const px=(x,y)=>Array.from(f.heap.bytes(port.field94).subarray(y*192+x*3,y*192+x*3+3));
 assert.deepEqual(px(11,48-10),[0xf5,0xf6,0xf7]);assert.deepEqual(px(12,37),[0xf5,0xf6,0xf7]);assert.deepEqual(px(21,36),[0xf4,0xf5,0xf6]);
 assert.deepEqual(fills.slice(0,2),[[6,6,14,14,0xf4],[7,7,13,13,0xf5]]);assert.equal(fills.length,8);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('XDrawLine keeps the original zero-slope step: a horizontal line moves two rows in its first two pixels',()=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,global662cd8:new Uint8Array(1024).fill(9)},port=createNativeWorldRendererSurfaces(world).constructSurface(world.allocateNativePetConstruction(0xac));port.field14=32;port.field18=32;port.field1c=96;port.field94=world.allocateNativePetConstruction(96*32);
 createNativeDrawPortLine(world).draw(port,{field0:4,field4:10},{field0:12,field4:10},1);const lit=[];const b=heap.bytes(port.field94);for(let y=0;y<32;y++)for(let x=0;x<32;x++)if(b[y*96+x*3])lit.push([x,y]);
 assert.deepEqual(lit,[[7,20],[8,20],[9,20],[10,20],[11,20],[12,20],[6,21],[5,22]]);});
test('Surface_Above tables share the Outline bodies and its virtual base is at +3cc8',()=>{const t=nativeEditorOutlineTables(module);assert.equal(t.above.vb.field4,0x3b98);assert.equal(t.above.hostvb.field4,0x894);assert.equal(t.above.root.rva,0x1e3e0);assert.equal(t.surface.root.rva,0x1e060);});
// Sprite_Mousehole_Outline (page 17, Area +d00) with its Editor Sprite_Lair.
function mousehole(lairs=1){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2d:0,field2f8:0,field2fc:0,flag2da:0,flag2db:0,flag2d0:0,flag2d1:0,field2ac:{field0:0,field4:0,field8:640,fieldc:480}},rand=[],lair=[],area=[];
 const world={...heap.hostServices,getShlGlobals:()=>shell,global66a810:{field4:{fieldc:null},field34:null,field38:0,field4c:null,field50:0,field54:0},global663238:{},global66a088:{fieldc:null},global66a098:constructNativeSpriteReference({}),
  getNativeEditorOutlineStackBytes:(_a,n)=>new Uint8Array(n),getNativeEditorObjectsStackBytes:(_a,n)=>new Uint8Array(n),resolveReferenceLinkHead:(a,o)=>a.execution[`field${o.toString(16)}`],
  nextRandom:()=>{rand.push(41);return 41;},mapNativeLoadInfoId:n=>n,resetNativeAlpoInputCursor:()=>{},setNativeAlpoInputCursor:()=>{},global66a85c:null,global66a860:0,getScriptCallbackGlobals:()=>({field378:0,flag2b:0}),getAlpoInitializationRegistry:()=>({actors:[],count:0}),
  invokeNativeLairVirtual:(a,t,slot,...args)=>{lair.push([slot,...args.map(x=>x&&typeof x==='object'&&'fieldc'in x?[x.field0,x.field4,x.field8,x.fieldc]:x)]);},
  invokeNativeEditorAreaVirtual:(a,t,slot,...args)=>{area.push([slot,...args]);return true;},
  readNativePetSaveStream:(input,out,n)=>{out.set(input.bytes.subarray(input.at,input.at+n));input.at+=n;}};
 const raw=world.allocateNativePetConstruction(0x102c),views=createNativeHeapRecordViews(heap,raw);for(const o of[0,0x680,0xd00])views.pointers.add(o);const editor=views.record(0,0x102c);editor.fielddd4=17;editor.field0={module};
 const placeholders=Array.from({length:lairs},(_,i)=>({placeholder:i}));editor.field680=world.allocateNativePetConstruction(4*Math.max(lairs,1));editor.field684=lairs;editor.field688=Math.max(lairs,1);placeholders.forEach((p,i)=>heap.writePointer(editor.field680,i*4,p));
 editor.fieldd00=world.allocateNativePetConstruction(4);editor.fieldd04=0;editor.fieldd08=1;
 const objects=createNativeEditorObjects(world),row=(points,selected=0)=>{const b=new Uint8Array(4+points.length*8+1),d=new DataView(b.buffer);d.setInt32(0,points.length,true);points.forEach(([x,y],i)=>{d.setInt32(4+i*8,x,true);d.setInt32(8+i*8,y,true);});b[b.length-1]=selected;return{bytes:b,at:0};};
 const lairsOf=()=>Array.from({length:editor.field684},(_,i)=>heap.readPointer(editor.field680,i*4));
 const pts=s=>{const b=heap.bytes(s.field3c64),d=new DataView(b.buffer,b.byteOffset,b.length);return Array.from({length:s.field3c68},(_,i)=>[d.getInt32(i*8,true),d.getInt32(i*8+4,true)]);};
 return{heap,world,shell,editor,objects,row,rand,lair,area,lairsOf,placeholders,pts};}
const SQUARE=[[10,20],[60,20],[60,70],[10,70],[10,20]];
test('Sprite_Mousehole_Outline tables: Outline bodies, 10004d90 and ComputeBounds 100051c0, virtual base +3cc8',()=>{const t=nativeEditorOutlineTables(module);
 assert.deepEqual([t.mousehole.root.rva,t.mousehole.host.rva,t.mousehole.member.rva,t.mousehole.head.rva,t.mousehole.vb.rva,t.mousehole.vb.field4,t.mousehole.hostvb.rva,t.mousehole.hostvb.field4],[0x1ede4,0x1edb0,0x1eda0,0x1ed90,0x1f100,0x3b98,0x1f0f8,0x894]);
 assert.equal(nativeEditorOutlineKind(t.mousehole.root),'mousehole');assert.equal(nativeEditorOutlineHead('mousehole'),0x3cc8);});
test('the +d00 read row builds a closed rectangle with its own Lair in Area +680; StreamIn sets the Lair inside the bounds',()=>{const f=mousehole(),{editor,heap}=f;
 const actor=f.objects.readMousehole(editor,f.row(SQUARE)),s=actor.execution,t=nativeEditorOutlineTables(module);
 assert.equal(s.field0,t.mousehole.root);assert.equal(s.field3430.field0,t.mousehole.host);assert.equal(s.field364c.field0,t.mousehole.member);assert.equal(s.field3cc8.field0,t.mousehole.head);assert.equal(s.field130,t.mousehole.vb);
 assert.deepEqual([s.flag3c60,s.flag3c61,s.flag3c62,s.flag3c63,s.field3cb0,s.field3cb8,s.flag3cb4],[1,1,0,0,0xca,0xb,0]);assert.deepEqual(f.pts(s),SQUARE);
 const lair=s.field3cc0;assert.equal(lair.execution.field0,nativeEditorAreaTables(module).lair);assert.deepEqual(f.lairsOf(),[f.placeholders[0],lair]);assert.equal(s.field3cc4.field4,2);
 assert.deepEqual(f.area,[[0x14,lair,0]]);assert.equal(editor.fieldd04,1);assert.equal(heap.readPointer(editor.fieldd00,0),actor);
 // InitLair(GetNewSessionID(1000), +4, NULL, unplaced 100,100,140,140); +2fc and the inlined tail
 // put the empty outline's Lair at (-1,-1,1,1); StreamIn's +2c(+2fc) moves it to the bounds less 8.
 assert.deepEqual(f.lair,[[0x2d8,1000,s.field4,0,[100,100,140,140]],[0x2c,[-1,-1,1,1]],[0x2c,[-1,-1,1,1]],[0x2c,[9,19,61,71]]]);
 assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[1,11,69,79]);assert.equal(heap.stackDiagnostics().frames,0);});
test('a mousehole drag keeps the rectangle square and carries its Lair; the popup is menu 202 and 0x4e51 deletes it',()=>{const f=mousehole(),{editor,heap,shell}=f,seen=[];
 const actor=f.objects.readMousehole(editor,f.row(SQUARE)),s=actor.execution;f.lair.length=0;
 Object.assign(shell,{field2f8:60,field2fc:70,flag2da:1});f.objects.runClicks(actor);assert.equal(s.field3c74,2);
 Object.assign(shell,{field2f8:80,field2fc:90,flag2db:1});f.objects.runClicks(actor);
 assert.deepEqual(f.pts(s),[[10,20],[80,20],[80,90],[10,90],[10,20]]);assert.deepEqual(f.lair.at(-1),[0x2c,[9,19,81,91]]);
 Object.assign(shell,{flag2da:0});f.objects.runClicks(actor);createNativeReferenceLink(f.world).assign(f.world.global66a098,null);assert.equal(s.flag3cac,0);
 Object.assign(f.world,{loadMenuA:(m,id)=>{seen.push(id);return{id};},getSubMenu:m=>({sub:m.id}),destroyMenu:()=>{}});shell.field518='exe';
 Object.assign(shell,{field2f8:40,field2fc:50,flag2da:0,flag2db:0,flag2d0:1});f.objects.runClicks(actor);assert.deepEqual(seen,[0xca]);assert.equal(heap.readPointer(editor,0xf74),actor);
 assert.equal(f.objects.command(editor,0x4e51),true);assert.equal(s.flag3cac,1);});
test('deleting a mousehole removes its Lair from Area +680 and deletes it before the Outline destructor',()=>{const f=mousehole(2),{editor,heap}=f;
 const actor=f.objects.readMousehole(editor,f.row(SQUARE)),s=actor.execution,lair=s.field3cc0;
 // Put the new Lair between the two others: 10004df0 rebuilds the array at the old capacity.
 const other=f.lairsOf()[1];heap.writePointer(editor.field680,4,lair);heap.writePointer(editor.field680,8,other);const cap=editor.field688,old=editor.field680;f.rand.length=0;
 createNativeActorDeletion(f.world).invoke(actor,s.field0,0,1);
 assert.deepEqual(f.lairsOf(),[f.placeholders[0],other]);assert.equal(editor.field688,cap);assert.notEqual(editor.field680,old);
 assert.equal(f.rand.length,2); //the Outline destructor's diagnostic only: no mice
 assert.equal(heap.stackDiagnostics().frames,0);});
test('deleting the last mousehole Lair pops it; a single Lair is kept and moved off a random screen side',()=>{
 {const f=mousehole(),{editor,heap}=f,actor=f.objects.readMousehole(editor,f.row(SQUARE));const old=editor.field680;
  createNativeActorDeletion(f.world).invoke(actor,actor.execution.field0,0,1);assert.deepEqual(f.lairsOf(),[f.placeholders[0]]);assert.equal(editor.field680,old);assert.equal(heap.stackDiagnostics().frames,0);}
 {const f=mousehole(0),{editor,heap}=f,actor=f.objects.readMousehole(editor,f.row(SQUARE)),lair=actor.execution.field3cc0;f.lair.length=0;f.rand.length=0;
  createNativeActorDeletion(f.world).invoke(actor,actor.execution.field0,0,1);
  // rand 41: (41>>2)&1 is 0, so the right side: 650..660 x 470..480.
  assert.deepEqual(f.lair,[[0x2c,[650,470,660,480]]]);assert.deepEqual(f.lairsOf(),[lair]);assert.equal(f.rand.length,3);assert.equal(heap.stackDiagnostics().frames,0);}});
test('deleting a mousehole re-picks the lair of each mouse whose index is now out of range, drawing rand per mouse',()=>{const f=mousehole(),{editor,heap,world}=f;
 const actor=f.objects.readMousehole(editor,f.row(SQUARE));
 const mice=[{execution:{field0:NATIVE_MOUSE_SPRITE_TABLES.root,flag1c8:0,field3d60:1}},{execution:{field0:NATIVE_MOUSE_SPRITE_TABLES.root,flag1c8:0,field3d60:0}}];
 const oberon=world.global66a810;oberon.field4c=world.allocateNativePetConstruction(8);oberon.field50=2;oberon.field54=2;mice.forEach((m,i)=>heap.writePointer(oberon.field4c,i*4,m));
 const lairs=createNativeHeapRecordViews(heap,editor);lairs.pointers.add(0x680);world.global66a820={field0:{}};world.invokeNativeMouseTargetVirtual=(a,t,slot)=>{assert.equal(slot,0xd0);return lairs.record(0x680,12);};
 f.rand.length=0;createNativeActorDeletion(world).invoke(actor,actor.execution.field0,0,1);
 assert.deepEqual(mice.map(m=>m.execution.field3d60),[0,0]);assert.equal(f.rand.length,5); //+4ac once, rand per mouse, then the diagnostic
 assert.equal(heap.stackDiagnostics().frames,0);});
test('New Area (1683e) deletes its 0x3cd4 allocation when 10003e20 throws (15c30 EH state 3 is 10017b00)',()=>{const f=mousehole(),{editor,world}=f;editor.fielddd4=13;
 const views=createNativeHeapRecordViews(f.heap,editor);views.pointers.add(0xd18);editor.fieldd18=world.allocateNativePetConstruction(4);editor.fieldd1c=0;editor.fieldd20=1;
 const allocate=world.allocateNativePetConstruction,freed=[];let area=null;
 world.allocateNativePetConstruction=n=>{if(n===0x3cd4)return area=allocate(n);return area&&n===1?null:allocate(n);}; //the Outline's point vector (100011f0, PetzNew(1)) fails
 const free=world.freeNativePetConstruction;world.freeNativePetConstruction=p=>{freed.push(p);return free(p);};
 world.getRawMemoryErrorState=()=>({});world.reportRawMemoryDiagnostic=()=>{};
 assert.throws(()=>f.objects.newArea(editor),e=>e.nativeCode===1);assert.ok(area);assert.ok(freed.includes(area));assert.equal(editor.fieldd1c,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
// Sprite_Ledge (page 3, Editor +cf4) and the exe Ledge it keeps in Area +658.
function ledges(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2d:0,field2f8:0,field2fc:0,flag2da:0,flag2db:0,flag2d0:0,flag2d1:0,field2ac:{field0:0,field4:0,field8:640,fieldc:480}},rand=[];
 const world={...heap.hostServices,...createNativeEditorGlobals(heap,module).hostServices,getShlGlobals:()=>shell,global66a810:{field4:{fieldc:null},field34:null,field38:0,field4c:null,field50:0,field54:0},global663238:{},global66a088:{fieldc:null},global66a098:constructNativeSpriteReference({}),
  getNativeEditorOutlineStackBytes:(_a,n)=>new Uint8Array(n),getNativeEditorObjectsStackBytes:(_a,n)=>new Uint8Array(n),resolveReferenceLinkHead:(a,o)=>a.execution[`field${o.toString(16)}`],
  nextRandom:()=>{rand.push(41);return 41;},mapNativeLoadInfoId:n=>n,resetNativeAlpoInputCursor:()=>{},setNativeAlpoInputCursor:()=>{},global66a85c:null,global66a860:0,getScriptCallbackGlobals:()=>({field378:0,flag2b:0}),getAlpoInitializationRegistry:()=>({actors:[],count:0}),
  readNativePetSaveStream:(input,out,n)=>{out.set(input.bytes.subarray(input.at,input.at+n));input.at+=n;}};
 const raw=world.allocateNativePetConstruction(0x102c),views=createNativeHeapRecordViews(heap,raw);for(const o of[0,0x658,0xcf4])views.pointers.add(o);const editor=views.record(0,0x102c);editor.fielddd4=3;editor.field0={module};
 editor.field658=world.allocateNativePetConstruction(4);editor.field65c=0;editor.field660=1;editor.fieldcf4=world.allocateNativePetConstruction(4);editor.fieldcf8=0;editor.fieldcfc=1;
 const objects=createNativeEditorObjects(world),row=(points,selected=0)=>{const b=new Uint8Array(4+points.length*8+1),d=new DataView(b.buffer);d.setInt32(0,points.length,true);points.forEach(([x,y],i)=>{d.setInt32(4+i*8,x,true);d.setInt32(8+i*8,y,true);});b[b.length-1]=selected;return{bytes:b,at:0};};
 const list=()=>Array.from({length:editor.field65c},(_,i)=>heap.readPointer(editor.field658,i*4)),rect=l=>[l.fieldc,l.field10,l.field14,l.field18];
 const pts=s=>{const b=heap.bytes(s.field3c64),d=new DataView(b.buffer,b.byteOffset,b.length);return Array.from({length:s.field3c68},(_,i)=>[d.getInt32(i*8,true),d.getInt32(i*8+4,true)]);};
 return{heap,world,shell,editor,objects,row,rand,list,rect,pts};}
test('Sprite_Ledge tables: Outline bodies, 10007ea0 and ComputeBounds 10008080, virtual base +3cc8; the Editor Ledge is 1f834',()=>{const t=nativeEditorOutlineTables(module);
 assert.deepEqual([t.ledge.root.rva,t.ledge.host.rva,t.ledge.member.rva,t.ledge.head.rva,t.ledge.vb.rva,t.ledge.vb.field4,t.ledge.hostvb.rva,t.ledge.hostvb.field4],[0x1f898,0x1f864,0x1f854,0x1f844,0x1fbb4,0x3b98,0x1fbac,0x894]);
 assert.equal(nativeEditorOutlineKind(t.ledge.root),'ledge');assert.equal(nativeEditorOutlineHead('ledge'),0x3cc8);assert.equal(nativeEditorAreaTables(module).ledge.rva,0x1f834);});
test('the static ledge rectangle 10024f30 is set by the module initializer 10007a50',()=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),b=createNativeEditorGlobals(heap,module).bytes(0x24f30,16);
 assert.deepEqual(Array.from(new Int32Array(b.slice().buffer)),[200,150,270,158]);});
test('the +cf4 read row builds a closed rectangle with a new exe Ledge in Area +658; StreamIn sets it inside the bounds',()=>{const f=ledges(),{editor,heap}=f;
 const actor=f.objects.readLedge(editor,f.row(SQUARE)),s=actor.execution,t=nativeEditorOutlineTables(module);
 assert.equal(s.field0,t.ledge.root);assert.equal(s.field3430.field0,t.ledge.host);assert.equal(s.field364c.field0,t.ledge.member);assert.equal(s.field3cc8.field0,t.ledge.head);assert.equal(s.field130,t.ledge.vb);
 assert.deepEqual([s.flag3c60,s.flag3c61,s.flag3c62,s.flag3c63,s.field3cb0,s.field3cb8,s.flag3cb4],[1,1,0,0,0xc8,2,0]);assert.deepEqual(f.pts(s),SQUARE);
 const ledge=s.field3cc0;assert.deepEqual(f.list(),[ledge]);assert.equal(ledge.field0,nativeEditorAreaTables(module).ledge);assert.deepEqual([ledge.flag28,ledge.flag29,ledge.field20],[1,1,0]);
 assert.equal(editor.fieldcf8,1);assert.equal(heap.readPointer(editor.fieldcf4,0),actor);
 assert.deepEqual(f.rect(ledge),[9,19,61,71]);assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[1,11,69,79]); //StreamIn's +2c(+2fc): the bounds less 8
 assert.equal(f.rand.length,2); //+2f8(0): the diagnostic's two draws
 assert.equal(heap.stackDiagnostics().frames,0);});
test('a Ledge read without points is built at the static rectangle, then the empty tail moves it to (-1,-1,1,1)',()=>{const f=ledges(),built=[];
 const construct=f.world.allocateNativePetConstruction;f.world.allocateNativePetConstruction=n=>{const p=construct(n);if(n===0x30)built.push(p);return p;};
 const s=f.objects.readLedge(f.editor,f.row([])).execution;assert.equal(built.length,1);assert.equal(f.heap.bytes(built[0]).length,0x30);assert.deepEqual(f.rect(s.field3cc0),[-1,-1,1,1]);});
test('a new Sprite_Ledge reuses the first one-pixel-wide Ledge of Area +658 instead of building one',()=>{const f=ledges(),{editor}=f;
 const first=f.objects.readLedge(editor,f.row(SQUARE)).execution.field3cc0;first.fieldc=638;first.field14=639;
 const allocate=f.world.allocateNativePetConstruction,sizes=[];f.world.allocateNativePetConstruction=n=>{sizes.push(n);return allocate(n);};
 const s=f.objects.readLedge(editor,f.row([[100,100],[150,100],[150,150],[100,150],[100,100]])).execution;
 assert.equal(s.field3cc0,first);assert.deepEqual(f.list(),[first]);assert.ok(!sizes.includes(0x30));assert.deepEqual(f.rect(first),[99,99,151,151]);});
test('deleting a Sprite_Ledge keeps its Ledge in Area +658, moved to the bottom-right pixel of the screen',()=>{const f=ledges(),{editor,heap}=f;
 const actor=f.objects.readLedge(editor,f.row(SQUARE)),ledge=actor.execution.field3cc0;f.rand.length=0;
 createNativeActorDeletion(f.world).invoke(actor,actor.execution.field0,0,1);
 assert.deepEqual(f.list(),[ledge]);assert.deepEqual(f.rect(ledge),[639,479,640,480]);assert.equal(f.rand.length,2); //the Outline destructor's diagnostic (Shell +2d clear)
 assert.equal(heap.stackDiagnostics().frames,0);
 editor.fieldcf8=0; //the Editor update (RunUpdate 1000c030) drops the deleted row
 const again=f.objects.readLedge(editor,f.row(SQUARE)).execution;assert.equal(again.field3cc0,ledge);assert.deepEqual(f.list(),[ledge]);assert.deepEqual(f.rect(ledge),[9,19,61,71]);}); //the next Sprite_Ledge takes it back
test('a Sprite_Ledge drag carries its Ledge; the popup is menu 200, 0x4e8a selects it and 0x4e4f marks it for deletion',()=>{const f=ledges(),{editor,heap,shell}=f,seen=[];
 const actor=f.objects.readLedge(editor,f.row(SQUARE)),s=actor.execution,ledge=s.field3cc0;
 Object.assign(shell,{field2f8:60,field2fc:70,flag2da:1});f.objects.runClicks(actor);assert.equal(s.field3c74,2);
 Object.assign(shell,{field2f8:80,field2fc:90,flag2db:1});f.objects.runClicks(actor);
 assert.deepEqual(f.pts(s),[[10,20],[80,20],[80,90],[10,90],[10,20]]);assert.deepEqual(f.rect(ledge),[9,19,81,91]);
 Object.assign(shell,{flag2da:0});f.objects.runClicks(actor);createNativeReferenceLink(f.world).assign(f.world.global66a098,null);assert.equal(s.flag3cac,0);s.flag3cb4=0;
 Object.assign(f.world,{loadMenuA:(m,id)=>{seen.push(id);return{id};},getSubMenu:m=>({sub:m.id}),destroyMenu:()=>{}});shell.field518='exe';
 Object.assign(shell,{field2f8:40,field2fc:50,flag2da:0,flag2db:0,flag2d0:1});f.objects.runClicks(actor);assert.deepEqual(seen,[0xc8]);assert.equal(heap.readPointer(editor,0xf74),actor);
 assert.equal(f.objects.command(editor,0x4e8a),true);assert.equal(s.flag3cb4,1);heap.writePointer(editor,0xf74,actor);
 assert.equal(f.objects.command(editor,0x4e4f),true);assert.equal(s.flag3cac,1);});
test('New Ledge (16748, 0x4d6) deletes its 0x3cd4 allocation when 10007a80 throws (15c30 EH state 1)',()=>{const f=ledges(),{editor,world}=f;
 const allocate=world.allocateNativePetConstruction,freed=[];let object=null;
 world.allocateNativePetConstruction=n=>{if(n===0x3cd4)return object=allocate(n);return object&&n===1?null:allocate(n);}; //the Outline's point vector (100011f0, PetzNew(1)) fails
 const free=world.freeNativePetConstruction;world.freeNativePetConstruction=p=>{freed.push(p);return free(p);};
 world.getRawMemoryErrorState=()=>({});world.reportRawMemoryDiagnostic=()=>{};
 assert.throws(()=>f.objects.newLedge(editor),e=>e.nativeCode===1);assert.ok(object);assert.ok(freed.includes(object));assert.equal(editor.fieldcf8,0);assert.equal(editor.field65c,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Area teardown deletes an Editor Ledge through its +8 (10007e80: Ledge::~Ledge, PetzDelete)',()=>{const f=ledges(),{editor}=f;
 const ledge=f.objects.readLedge(editor,f.row(SQUARE)).execution.field3cc0,freed=[];const free=f.world.freeNativePetConstruction;f.world.freeNativePetConstruction=p=>{freed.push(p);return free(p);};
 createNativeLedgeDestruction(f.world).invoke(ledge,ledge.field0,8,1);assert.ok(freed.includes(ledge));});
test('the Editor Area +ac (imported Area::GetLedgeList 4ae420) gives pets a Sprite_Ledge Ledge',()=>{const f=ledges(),{editor,heap,world}=f;
 const ledge=f.objects.readLedge(editor,f.row(SQUARE)).execution.field3cc0;world.getNativeAlpoPhysicsAreaStackBytes=(_a,n)=>new Uint8Array(n);
 const views=createNativeHeapRecordViews(heap,world.allocateNativePetConstruction(12));views.pointers.add(0);const vector=views.record(0,12);vector.field0=world.allocateNativePetConstruction(1);vector.field4=0;vector.field8=0;
 createNativeAlpoPhysicsArea(world).invoke(editor,nativeEditorAreaTables(module).root,0xac,vector,0,0); //pets allowed (+29) only
 assert.equal(vector.field4,1);assert.equal(heap.readPointer(vector.field0,12),ledge);});
test('New Ledge places a fresh outline at 24f30 and moves a second one by 20 when the spot is taken (10001c80 retries with one Case link)',()=>{const f=ledges(),{editor,heap,world}=f;
 const caseRaw=world.allocateNativePetConstruction(0x3cd4),cv=createNativeHeapRecordViews(heap,caseRaw);cv.pointers.add(0x130);const caseView=cv.record(0,0x3cd4);caseView.field130={field4:0x3b98};caseView.field140=0;caseView.field144=0;caseView.field148=1;caseView.field14c=1;
 const caseHead={};caseHead.field4=caseHead;caseHead.field8=caseHead;world.global66ab54=caseView;const resolve=world.resolveReferenceLinkHead;world.resolveReferenceLinkHead=(a,o)=>a===caseView?caseHead:resolve(a,o);
 world.getWindowRect=(_w,out)=>out.fill(0);world.screenToClient=()=>{};
 const first=f.objects.newLedge(editor).execution;assert.deepEqual(f.pts(first),[[200,150],[270,150],[270,158],[200,158],[200,150]]);assert.equal(first.flag3cb4,1);assert.deepEqual(f.rect(first.field3cc0),[199,149,271,159]);
 const second=f.objects.newLedge(editor).execution;assert.deepEqual(f.pts(second),[[220,170],[290,170],[290,178],[220,178],[220,170]]);assert.deepEqual([first.flag3cb4,second.flag3cb4],[0,1]);
 assert.deepEqual(f.list(),[first.field3cc0,second.field3cc0]);assert.equal(caseHead.field4,caseHead);assert.equal(heap.stackDiagnostics().frames,0);});
// Sprite_Surface_Below (page 12, Editor +d0c): BelowSurfaceDesc at +3cc0 with its contact sounds at +3cd0.
function belows(){
 const f=ledges(),{heap,world,editor}=f;editor.fielddd4=12;
 const views=createNativeHeapRecordViews(heap,editor);for(const o of[0xd0c,0xc94])views.pointers.add(o);
 editor.fieldd0c=world.allocateNativePetConstruction(4);editor.fieldd10=0;editor.fieldd14=1;
 const ansi=t=>{const p=world.allocateNativePetConstruction(t.length+1);heap.bytes(p).set([...t].map(c=>c.charCodeAt(0)).concat(0));return p;},text=p=>{const b=heap.bytes(p);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 editor.fieldc84=3;editor.fieldc88=2;editor.flagc8c=1;editor.flagc8d=0;editor.fieldc90=77;editor.fieldc94=world.allocateNativePetConstruction(8);editor.fieldc98=2;editor.fieldc9c=2;
 heap.writePointer(editor.fieldc94,0,ansi('Splash.wav'));heap.writePointer(editor.fieldc94,4,ansi('Crunch.wav'));
 const caseRaw=world.allocateNativePetConstruction(0x3cd4),cv=createNativeHeapRecordViews(heap,caseRaw);cv.pointers.add(0x130);const caseView=cv.record(0,0x3cd4);caseView.field130={field4:0x3b98};caseView.field140=0;caseView.field144=0;caseView.field148=1;caseView.field14c=1;
 const caseHead={};caseHead.field4=caseHead;caseHead.field8=caseHead;world.global66ab54=caseView;const resolve=world.resolveReferenceLinkHead;world.resolveReferenceLinkHead=(a,o)=>a===caseView?caseHead:resolve(a,o);
 const events=[];Object.assign(world,{getWindowRect:(_w,out)=>out.fill(0),screenToClient:()=>{},invokeUnknownNativeRestoredAreaVirtual:()=>150,global66a338:'cursor',global66acf8:'empty',notifyNativeEditorEvent4cefd0:(...a)=>events.push(a)});
 const desc=a=>{const b=heap.bytes(a,0x3cc0,0x10),d=new DataView(b.buffer,b.byteOffset,16);return[d.getInt32(0,true),d.getInt32(4,true),b[8],b[9],d.getInt32(12,true)];};
 const sounds=a=>{const b=heap.bytes(a,0x3cd4,4),n=new DataView(b.buffer,b.byteOffset,4).getInt32(0,true),data=heap.readPointer(a,0x3cd0);return Array.from({length:n},(_,i)=>text(heap.readPointer(data,i*4)));};
 const list=()=>Array.from({length:editor.fieldd10},(_,i)=>heap.readPointer(editor.fieldd0c,i*4));
 return{...f,ansi,text,desc,sounds,list,events};}
test('Sprite_Surface_Below tables: Outline bodies, virtual base +3ce0 (vbtables 1ea80/1ea78)',()=>{const t=nativeEditorOutlineTables(module);
 assert.deepEqual([t.below.root.rva,t.below.host.rva,t.below.member.rva,t.below.head.rva,t.below.vb.rva,t.below.vb.field4,t.below.hostvb.rva,t.below.hostvb.field4],[0x1e760,0x1e72c,0x1e71c,0x1e70c,0x1ea80,0x3bb0,0x1ea78,0x8ac]);
 assert.equal(nativeEditorOutlineKind(t.below.root),'below');assert.equal(nativeEditorOutlineHead('below'),0x3ce0);});
test('New Area on page 12 (1683e) builds a 0x3cec Sprite_Surface_Below from the Horizon at x=100 and copies the scene defaults with their sounds',()=>{const f=belows(),{editor,heap}=f,t=nativeEditorOutlineTables(module);
 const actor=f.objects.newBelowArea(editor),s=actor.execution;assert.equal(heap.bytes(actor).length,0x3cec);
 assert.equal(s.field0,t.below.root);assert.equal(s.field3430.field0,t.below.host);assert.equal(s.field364c.field0,t.below.member);assert.equal(s.field3ce0.field0,t.below.head);assert.equal(s.field130,t.below.vb);
 assert.deepEqual([s.flag3c60,s.flag3c61,s.flag3c62,s.flag3c63,s.field3cb0,s.field3cb8],[0,1,1,0,0xcc,0xd]);
 assert.deepEqual(f.pts(s),[[100,150],[200,150],[200,250],[100,250],[100,150]]);
 assert.deepEqual(f.desc(actor),[3,2,1,0,77]);assert.deepEqual(f.sounds(actor),['Splash.wav','Crunch.wav']);assert.notEqual(heap.readPointer(heap.readPointer(actor,0x3cd0),0),heap.readPointer(editor.fieldc94,0));
 assert.deepEqual(f.list(),[actor]);assert.equal(heap.stackDiagnostics().frames,0);});
test('a read Sprite_Surface_Below row takes its desc, sounds and points; the save row writes them back in order (1000d910/1000cee4)',()=>{const f=belows(),{editor,heap,world}=f;
 const pts=[[10,300],[90,300],[60,380],[10,300]],b=[];const put=(n,v)=>{const x=new Uint8Array(n);if(n===4)new DataView(x.buffer).setInt32(0,v,true);else x[0]=v;b.push(...x);};
 for(const [n,v]of[[4,4],[4,3],[1,1],[1,1],[4,20]])put(n,v);const str=t=>{put(4,t.length);b.push(...[...t].map(c=>c.charCodeAt(0)));};put(4,1);str('Boing.wav');
 put(4,pts.length);for(const [x,y]of pts){put(4,x);put(4,y);}b.push(1);const input={bytes:Uint8Array.from(b),at:0};
 const rd=(i,out,n)=>world.readNativePetSaveStream(i,out,n),readString=out=>{const n=new Uint8Array(4);rd(input,n,4);const len=new DataView(n.buffer).getInt32(0,true),p=world.allocateNativePetConstruction(len+1);rd(input,heap.bytes(p).subarray(0,len),len);heap.bytes(p)[len]=0;const old=heap.readPointer(out,0);if(old)world.freeNativePetConstruction(old);heap.writePointer(out,0,p);};
 const actor=f.objects.readBelow(editor,input,rd,v=>{const n=new Uint8Array(4);rd(input,n,4);const count=new DataView(n.buffer).getInt32(0,true);createNativeMenuStrings(world).ensure(v,count);createNativeMenuStrings(world).construct(heap.bytes(v.field0,0,count*4),count);v.field4=count;for(let i=0;i<count;i++)readString(heap.bytes(v.field0,i*4,4));});
 assert.equal(input.at,input.bytes.length);assert.deepEqual(f.desc(actor),[4,3,1,1,20]);assert.deepEqual(f.sounds(actor),['Boing.wav']);assert.deepEqual(f.pts(actor.execution),pts);assert.equal(actor.execution.flag3cb4,1);
 const out=[];f.objects.saveBelow(actor,{write:(x,n)=>out.push(...x.subarray(0,n))});assert.deepEqual(out,b.slice(0,14));assert.deepEqual(f.list(),[actor]);});
test('the page-12 popup is menu 204: footprint, hole, Rollable/Growable checks and the Contact Soundz rows (10015210, 10017650)',()=>{const f=belows(),{editor,heap,world,shell}=f,seen=[],menus=new Map();let next=0;
 const make=()=>{const m={id:++next,rows:[]};menus.set(m.id,m);return m;},root=make(),popup=make();for(let i=0;i<8;i++)popup.rows.push(i===7?make():null);
 Object.assign(world,{loadMenuA:(_m,id)=>{seen.push(['load',id]);return root;},getSubMenu:(m,i)=>m===root?popup:m.rows[i],destroyMenu:()=>{},checkMenuItem:(_m,id,flag)=>seen.push(['check',id,flag]),createPopupMenu:()=>make(),
  loadStringA:(_m,id,out)=>{const t={0x2048:'Play',0x2049:'Stop',0x204a:'Remove',0x2041:'(none)'}[id];out.set([...t].map(c=>c.charCodeAt(0)).concat(0));return t.length;},
  insertMenuItemA:(m,at,by,raw)=>{const d=new DataView(raw.buffer,raw.byteOffset,44),label=heap.readPointer(raw,36);m.rows.push({mask:d.getUint32(4,true),type:d.getUint32(8,true),id:d.getUint32(16,true),sub:heap.readPointer(raw,20)?.id??null,text:label?f.text(label):null,cch:d.getUint32(40,true),at,by});return 1;},getNativeEditorModuleStaticBytes:()=>new Uint8Array(1)});shell.field518='exe';
 const actor=f.objects.newBelowArea(editor);
 const menu=f.objects.invoke(actor,actor.execution.field0,0x304);assert.equal(menu,popup);assert.equal(heap.readPointer(editor,0xf74),actor);assert.equal(heap.bytes(editor,0xf68,1)[0],1);
 assert.deepEqual(seen,[['load',0xcc],['check',0x4e5a,8],['check',0x4e60,8],['check',0x4e62,8],['check',0x4e65,8]]);
 const sounds=popup.rows[7].rows;assert.deepEqual(sounds.map(r=>[r.text,r.id,r.mask,r.at,r.by]),[['Splash.wav',10,0x16,-1,1],['Crunch.wav',10,0x16,-1,1]]);
 assert.deepEqual(menus.get(sounds[0].sub).rows.map(r=>[r.text,r.id,r.type,r.mask]),[['Play',0x2ee0,0,0x16],['Stop',0x32c8,0,0x16],[null,10,0x800,0x10],['Remove',0x36b0,0,0x16]]);assert.deepEqual(menus.get(sounds[1].sub).rows.map(r=>r.id),[0x2ee1,0x32c9,10,0x36b1]);
 editor.fieldc98=0;popup.rows[7]=make();const bare=f.objects.newBelowArea(editor);f.objects.invoke(bare,bare.execution.field0,0x304);assert.deepEqual(popup.rows[7].rows.map(r=>[r.text,r.id,r.sub,r.cch]),[['(none)',10,null,6]]);assert.equal(heap.stackDiagnostics().frames,0);});
test('Footprint, Hole, Rollable and Growable commands set the +f74 area; a new hole pushes 0x35 and only Rollable No pushes 0x36',()=>{const f=belows(),{editor,heap}=f;editor.fieldc84=0;editor.fieldc88=0;editor.flagc8c=0;editor.fieldc98=0;
 const actor=f.objects.newBelowArea(editor),cmd=id=>{heap.writePointer(editor,0xf74,actor);return f.objects.command(editor,id);},draws=()=>f.rand.length;let before=draws();
 assert.equal(cmd(0x4e59),true);assert.equal(f.desc(actor)[0],2);assert.equal(draws()-before,2);before=draws(); //EditorMessage(3,2) draws twice
 cmd(0x4e59);assert.equal(draws(),before);cmd(0x4e5b);assert.equal(f.desc(actor)[0],4);cmd(0x4e57);assert.equal(f.desc(actor)[0],0);assert.equal(draws()-before,4);
 cmd(0x4e60);assert.equal(f.desc(actor)[1],2);assert.deepEqual(f.events,[[0x35,'empty','cursor',0]]);cmd(0x4e61);cmd(0x4e5e);assert.equal(f.desc(actor)[1],0);assert.equal(f.events.length,1);
 cmd(0x4e62);assert.equal(f.desc(actor)[2],1);assert.equal(f.events.length,1);cmd(0x4e62);cmd(0x4e63);assert.equal(f.desc(actor)[2],0);assert.deepEqual(f.events.at(-1),[0x36,'empty','cursor',0]);assert.equal(f.events.length,2);
 before=draws();cmd(0x4e64);assert.equal(f.desc(actor)[3],1);cmd(0x4e64);cmd(0x4e65);assert.equal(f.desc(actor)[3],0);assert.equal(draws()-before,4);assert.equal(f.events.length,2);
 assert.equal(cmd(0x4e6c),true);assert.equal(heap.readPointer(editor,0xf74),actor);assert.equal(cmd(0x4e6b),false); //Add / Remove Sounds waits for its dialog: the Editor dialog's commandTask runs it (native-editor-sounds.js)
 assert.equal(cmd(0x4e50),true);assert.equal(actor.execution.flag3cac,1);assert.equal(heap.readPointer(editor,0xf74),null);assert.throws(()=>f.objects.command(editor,0x4e59),/Sprite_Surface_Below/);});
test('HandleOutlineMenu (10004800) removes a contact sound; Play is XSoundPlay(name, 1) and Stop XSoundStopMine on the Editor; the deleting destructor frees the sounds',()=>{const f=belows(),{editor,heap,world}=f;editor.fieldc98=0;
 const actor=f.objects.newBelowArea(editor),add=t=>{const v=createNativeHeapRecordViews(heap,actor);v.pointers.add(0x3cd0);const r=v.record(0x3cd0,12);createNativeMenuStrings(world).ensure(r,r.field4+1);createNativeMenuStrings(world).row(r.field0,r.field4).field0=f.ansi(t);r.field4++;};
 for(const t of['A.wav','B.wav','C.wav','D.wav'])add(t);const cmd=id=>{heap.writePointer(editor,0xf74,actor);return f.objects.command(editor,id);};
 cmd(0x36b1);assert.deepEqual(f.sounds(actor),['A.wav','C.wav','D.wav']);cmd(0x36b2);assert.deepEqual(f.sounds(actor),['A.wav','C.wav']);cmd(0x36b0);assert.deepEqual(f.sounds(actor),['C.wav']);
 const heard=[];world.playNativeEditorSound1000ec30=(a,n,flag)=>heard.push(['play',a===editor,f.text(n),flag]);world.stopNativeEditorSoundsXSoundStopMine=a=>heard.push(['stop',a===editor]);
 cmd(0x2ee0);cmd(0x32c8);assert.deepEqual(heard,[['play',true,'C.wav',1],['stop',true]]);
 const freed=[],free=world.freeNativePetConstruction;world.freeNativePetConstruction=p=>{freed.push(p);return free(p);};const row=heap.readPointer(heap.readPointer(actor,0x3cd0),0),data=heap.readPointer(actor,0x3cd0);
 createNativeActorDeletion(world).invoke(actor,actor.execution.field0,0,1);assert.ok(freed.includes(row));assert.ok(freed.includes(data));});
test('New Area on page 12 deletes its 0x3cec allocation when 100041f0 throws (15c30 EH state 2)',()=>{const f=belows(),{editor,world}=f;
 const allocate=world.allocateNativePetConstruction,freed=[];let area=null;
 world.allocateNativePetConstruction=n=>{if(n===0x3cec)return area=allocate(n);return area&&n===1?null:allocate(n);};
 const free=world.freeNativePetConstruction;world.freeNativePetConstruction=p=>{freed.push(p);return free(p);};world.getRawMemoryErrorState=()=>({});world.reportRawMemoryDiagnostic=()=>{};
 assert.throws(()=>f.objects.newBelowArea(editor),e=>e.nativeCode===1);assert.ok(freed.includes(area));assert.equal(editor.fieldd10,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Editor GetBounceyAt (+d8, 1000ec00) reads the bounciness of the below-horizon area under the point, else the scene default',()=>{const f=belows(),{editor,heap,world}=f;
 const actor=f.objects.newBelowArea(editor),b=heap.bytes(actor,0x3ccc,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,20,true);const area=nativeEditorAreaTables(module).root;
 const at=(x,y)=>createNativeAlpoPhysicsArea(world).invoke(editor,area,0xd8,{field0:x,field4:y},100);
 assert.equal(at(150,200),21*0.009900990099009901);assert.equal(at(500,500),78*0.009900990099009901);});
test('Editor PlayFootstep (+10c, 1000ee80) plays a contact sound and leaves a footprint with the Editor Sprite_Foot tables',()=>{const f=belows(),{editor,heap,world}=f;editor.fieldc98=0;
 const actor=f.objects.newBelowArea(editor),d=new DataView(heap.bytes(actor).buffer,heap.bytes(actor).byteOffset);d.setInt32(0x3cc0,2,true);editor.fieldc84=0;
 const seen=[],t=nativeEditorAreaTables(module);world.global66a810={oberon:1};
 Object.assign(world,{getNativeEditorModuleStaticBytes:(m,rva,n)=>{assert.equal(rva,0x24d54);return Uint8Array.of(0,0x43,0x44,0x53,0x57,0).subarray(0,n);},
  constructNativeFootprint4e8140:(raw,flag)=>{seen.push(['construct',heap.bytes(raw).length,flag]);return{execution:{field364c:{},field3c60:{}}};},allocateNativeFootprintId4ac930:n=>{seen.push(['id',n]);return 77;},
  initializeNativeFootprint4e8220:(foot,id,point,name)=>{seen.push(['init',foot.execution.field0,foot.execution.field364c.field0,foot.execution.field3c60.field0,id,[point.field0,point.field4],String.fromCharCode(...name.subarray(0,name.indexOf(0)))]);},
  addNativeFootprint4cdf00:(o,foot,area,at)=>seen.push(['move',o,area===editor,at]),playNativeEditorSound1000ec30:(area,name,flag)=>seen.push(['play',f.text(name),flag])});
 const step=(x,y,kind=0,flag=0)=>f.objects.playFootstep(editor,{field0:x,field4:y},1,kind,flag);
 step(150,200);assert.deepEqual(seen,[['construct',0x3c6c,1],['id',4000],['init',t.footprint,t.footprintMember,t.footprintHead,77,[150,200],'D1'],['move',{oberon:1},true,-1]]);assert.ok(isNativeFootprintTable(t.footprint));
 seen.length=0;step(150,200,2);step(150,200,0,1);step(500,500);assert.deepEqual(seen,[]); //foot 2, the flag, and the scene default (no footprint)
 const v=createNativeHeapRecordViews(heap,actor);v.pointers.add(0x3cd0);const r=v.record(0x3cd0,12);createNativeMenuStrings(world).ensure(r,2);createNativeMenuStrings(world).row(r.field0,0).field0=f.ansi('A.wav');createNativeMenuStrings(world).row(r.field0,1).field0=f.ansi('B.wav');r.field4=2;
 const draws=f.rand.length;step(150,200,2);assert.deepEqual(seen,[['play','A.wav',0]]);assert.equal(f.rand.length,draws+1); //(41>>2)%2
 assert.equal(heap.stackDiagnostics().frames,0);});
// Sprite_Path (page 14, Area +d24).
function paths(bottom=480){
 const f=ledges(),{heap,world,editor,shell}=f;editor.fielddd4=14;shell.field2ac.fieldc=bottom;
 const views=createNativeHeapRecordViews(heap,editor);for(const o of[0xd24,0xf14,0xf74,0xf64])views.pointers.add(o);
 editor.fieldd24=world.allocateNativePetConstruction(4);editor.fieldd28=0;editor.fieldd2c=1;
 const pauses=[0,5,10,20],table=world.allocateNativePetConstruction(16);pauses.forEach((x,i)=>new DataView(heap.bytes(table).buffer,heap.bytes(table).byteOffset).setInt32(i*4,x,true));editor.fieldf14=table;editor.fieldf18=pauses.length;editor.fieldf1c=pauses.length;
 const ticks=[];world.getTickCount=()=>{ticks.push(1000);return 1000;};
 const ansi=t=>{const p=world.allocateNativePetConstruction(t.length+1);heap.bytes(p).set([...t].map(c=>c.charCodeAt(0)).concat(0));return p;},text=p=>{const b=heap.bytes(p);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 const i32=(p,o)=>{const b=heap.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 const fields=a=>[0x3cc0,0x3cc4,0x3cc8,0x3cd0,0x3cdc,0x3ce4,0x3ce8].map(o=>i32(a,o)).concat([heap.bytes(a,0x3cec,1)[0],heap.readPointer(a,0x3cf0),i32(a,0x3cf4),i32(a,0x3d1c),i32(a,0x3d20),i32(a,0x3d24)]);
 const names=a=>{const data=heap.readPointer(a,0x3ccc);return Array.from({length:i32(a,0x3cd0)},(_,i)=>text(heap.readPointer(data,i*4)));};
 const list=()=>Array.from({length:editor.fieldd28},(_,i)=>heap.readPointer(editor.fieldd24,i*4));
 const bytes=[];const put=(n,v)=>{const x=new Uint8Array(n);if(n===4)new DataView(x.buffer).setInt32(0,v,true);else x[0]=v;bytes.push(...x);};
 // A +d24 row: points, +3cb4, +3cc0, +3cc4, +3cc8, names, +3ce8, +3cec, +3ce4, embedded bitmaps.
 const row=({points,selected=0,speed=50,pause=14,direction=0,bitmaps=[],rate=50,frames=0,color=-1,memories=0})=>{bytes.length=0;put(4,points.length);for(const [x,y]of points){put(4,x);put(4,y);}put(1,selected);for(const v of[speed,pause,direction])put(4,v);
  put(4,bitmaps.length);for(const t of bitmaps){put(4,t.length);bytes.push(...[...t].map(c=>c.charCodeAt(0)));}put(4,rate);put(1,frames);put(4,color);put(4,memories);return{bytes:Uint8Array.from(bytes),at:0};};
 const rd=(i,out,n)=>world.readNativePetSaveStream(i,out,n);
 const readStrings=input=>(v,count)=>{const t=createNativeMenuStrings(world);t.ensure(v,count);t.construct(heap.bytes(v.field0,0,count*4),count);v.field4=count;
  for(let i=0;i<count;i++){const n=new Uint8Array(4);rd(input,n,4);const len=new DataView(n.buffer).getInt32(0,true),p=world.allocateNativePetConstruction(len+1);rd(input,heap.bytes(p).subarray(0,len),len);heap.bytes(p)[len]=0;const cell=heap.bytes(v.field0,i*4,4),old=heap.readPointer(cell,0);if(old)world.freeNativePetConstruction(old);heap.writePointer(cell,0,p);}};
 const writeString=(out,p)=>{const t=text(p),n=new Uint8Array(4);new DataView(n.buffer).setInt32(0,t.length,true);out.write(n,4);out.write(Uint8Array.from([...t].map(c=>c.charCodeAt(0))),t.length);};
 const read=(spec,flag=1)=>{const input=row(spec);const actor=f.objects.readPath(editor,input,flag,readStrings(input));assert.equal(input.at,input.bytes.length);return actor;};
 return{...f,ansi,text,i32,fields,names,list,row,read,readStrings,writeString,ticks};}
test('Sprite_Path tables: Outline bodies with its own +0/+2f4/+304/+30c/+310/+314/+318/+31c, virtual base +3d28 (vbtables 1f7f8/1f7f0)',()=>{const t=nativeEditorOutlineTables(module);
 assert.deepEqual([t.path.root.rva,t.path.host.rva,t.path.member.rva,t.path.head.rva,t.path.vb.rva,t.path.vb.field4,t.path.hostvb.rva,t.path.hostvb.field4],[0x1f4d0,0x1f49c,0x1f48c,0x1f47c,0x1f7f8,0x3bf8,0x1f7f0,0x8f4]);
 assert.equal(nativeEditorOutlineKind(t.path.root),'path');assert.equal(nativeEditorOutlineHead('path'),0x3d28);});
test('New Path (168e9, 0x4ec) builds a 0x3d34 open line (0,75)-(1024,75) with menu 220, kind 14 and the 10005820 defaults',()=>{const f=paths(),{editor,heap}=f,t=nativeEditorOutlineTables(module);
 const actor=f.objects.newPath(editor),s=actor.execution;assert.equal(heap.bytes(actor).length,0x3d34);
 assert.equal(s.field0,t.path.root);assert.equal(s.field3430.field0,t.path.host);assert.equal(s.field364c.field0,t.path.member);assert.equal(s.field3d28.field0,t.path.head);assert.equal(s.field130,t.path.vb);assert.equal(s.field3434,t.path.hostvb);
 assert.deepEqual([s.flag3c60,s.flag3c61,s.flag3c62,s.flag3c63,s.field3cb0,s.field3cb8,s.flag3cb4],[0,0,1,0,0xdc,0xe,1]);assert.deepEqual(f.pts(s),[[0,75],[1024,75]]);
 assert.deepEqual(f.fields(actor),[50,14,0,0,0,-1,50,0,null,0,-1,0,1]); //rand 41 is odd: travel sign -1
 assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[-9,66,1033,84]);assert.equal(f.rand.length,3); //10005820's rand, then +2f8(0)'s two draws
 assert.deepEqual(f.list(),[actor]);assert.equal(heap.stackDiagnostics().frames,0);
 f.world.nextRandom=()=>{f.rand.push(40);return 40;};const even=f.objects.newPath(editor);assert.equal(f.i32(even,0x3d1c),1);});
test('a New Path over an identical two-point object moves down by 40, and back to 75 once it passes the screen bottom less 10',()=>{const f=paths(130),{editor}=f;
 const a=f.objects.newPath(editor),b=f.objects.newPath(editor),c=f.objects.newPath(editor);
 assert.deepEqual([f.pts(a.execution),f.pts(b.execution),f.pts(c.execution)],[[[0,75],[1024,75]],[[0,115],[1024,115]],[[0,75],[1024,75]]]);
 assert.deepEqual([a.execution.flag3cb4,b.execution.flag3cb4,c.execution.flag3cb4],[0,0,1]);assert.deepEqual(f.list(),[a,b,c]);});
test('the +d24 read row and +31c StreamOut round-trip a path; StreamIn sets +3cf4 from rand, the offscreen pause and GetTickCount',()=>{const f=paths(),{editor,heap}=f;
 const spec={points:[[10,100],[200,150],[400,90]],selected:1,speed:70,pause:50,direction:2,rate:30,frames:1,color:-2},input=f.row(spec),expected=input.bytes.slice();
 const actor=f.objects.readPath(editor,input,1,f.readStrings(input)),s=actor.execution;assert.equal(input.at,expected.length);
 assert.deepEqual(f.pts(s),spec.points);assert.equal(s.flag3cb4,1);
 assert.deepEqual(f.fields(actor),[70,50,2,0,0,-2,30,1,null,1041,-1,0,1]); //(4*50)/101 = 1: 5 s, 41 % 5001 + 1000
 assert.equal(f.rand.length,4);assert.deepEqual(f.ticks,[1000]);assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[1,81,409,159]);
 const out=[];const sink={write:(x,n)=>out.push(...x.subarray(0,n))};f.objects.streamOutPath(actor,sink,0,f.writeString);assert.deepEqual(out,Array.from(expected));
 out.length=0;f.objects.invoke(actor,s.field0,0x31c,sink,1,f.writeString);assert.deepEqual(out,Array.from(expected));
 assert.deepEqual(f.list(),[actor]);assert.equal(heap.stackDiagnostics().frames,0);});
test('Editor StreamIn (flag 1) drops every bitmap name when one fails CheckForValidBitmap; a custom scene (flag 0) keeps them and its embedded bitmaps (1000640f, 100061d5)',async()=>{const f=paths(),{editor,world}=f,checked=[];
 world.validateNativeEditorPathBitmap436ef0=(name,show,throwing)=>{checked.push([f.text(name),show,throwing]);return f.text(name)==='Gone.bmp'?0x41:0;};
 const kept=f.read({points:[[0,75],[1024,75]],bitmaps:['Bird.bmp','Cloud.bmp']});assert.deepEqual(f.names(kept),['Bird.bmp','Cloud.bmp']);assert.deepEqual(checked,[['Bird.bmp',1,0],['Cloud.bmp',1,0]]);
 checked.length=0;const dropped=f.read({points:[[0,75],[1024,75]],bitmaps:['Bird.bmp','Gone.bmp','Cloud.bmp']});assert.deepEqual(f.names(dropped),[]);assert.deepEqual(checked,[['Bird.bmp',1,0],['Gone.bmp',1,0]]);
 checked.length=0;const scene=f.read({points:[[0,75],[1024,75]],bitmaps:['Gone.bmp']},0);assert.deepEqual(f.names(scene),['Gone.bmp']);assert.deepEqual(checked,[]);
 const out=[];f.objects.streamOutPath(kept,{write:(x,n)=>out.push(...x.subarray(0,n))},1,f.writeString);assert.deepEqual(out.slice(-4),[0,0,0,0]);assert.equal(out.length,75); //20 + 1 + 16 + 12 + 13 + 9 + 4
 // 1000640f: the count, then each file's XMemory::StreamOut copy (CheckForValidBitmap(name, 1, 1), XLoadFromFile "rb", 0, 1).
 world.updateInitGasGuage=()=>{};world.getNativeEditorMenuIconStackBytes??=n=>new Uint8Array(n);
 const loads=[],raw=(await import('../../web/petz/native-raw-memory.js')).createNativeRawMemory(world);world.validateNativeEditorBitmap436ef0=(name,show,throwing)=>{loads.push(['check',f.text(name),show,throwing]);return 0;};
 world.loadNativeEditorEmbeddedFile441ce0=(m,name,mode,flags,binary)=>{loads.push(['load',f.text(name),mode,flags,binary]);raw.allocate(m,2,0);f.heap.bytes(raw.lock(m,0,0)).set([7,8]);raw.unlock(m);return 0;};
 const saved=[];f.objects.streamOutPath(kept,{write:(x,n)=>saved.push(...x.subarray(0,n))},0,f.writeString);
 assert.deepEqual(saved.slice(71),[2,0,0,0,0xa7,0x5a,1,0,2,0,0,0,7,8,0xa7,0x5a,1,0,2,0,0,0,7,8]);assert.deepEqual(loads.map(r=>r.slice(0,2)),[['check','Bird.bmp'],['load','Bird.bmp'],['check','Cloud.bmp'],['load','Cloud.bmp']]);assert.deepEqual(loads[1].slice(2),['rb',0,1]);
 // 100061d5: flag 0 keeps each embedded bitmap in +3cd8 (an XMemory with the Editor's table 1f804); deleting the path frees it.
 const input=f.row({points:[[0,75],[1024,75]],memories:1}),tail=Uint8Array.of(0xa7,0x5a,1,0,2,0,0,0,5,6);input.bytes=Uint8Array.from([...input.bytes,...tail]);
 f.objects.readPath(editor,input,0,f.readStrings(input));assert.equal(input.at,input.bytes.length);const path=f.list().at(-1),memories=f.heap.readPointer(path,0x3cd8),m=f.heap.readPointer(memories,0);
 assert.equal(f.i32(path,0x3cdc),1);assert.equal(m.field0,0x1001f804);assert.equal(m.field8,2);assert.deepEqual([...f.heap.bytes(raw.lock(m,0,0),0,2)],[5,6]);raw.unlock(m);
 const before=f.heap.diagnostics().heapAllocations;f.objects.destroyPath(path);assert.ok(f.heap.diagnostics().heapAllocations<before);assert.equal(f.i32(path,0x3cdc),0);});
const setPoints=(f,actor,pts)=>{const s=actor.execution,p=f.world.allocateNativePetConstruction(pts.length*8),d=new DataView(f.heap.bytes(p).buffer,f.heap.bytes(p).byteOffset,pts.length*8);pts.forEach(([x,y],i)=>{d.setInt32(i*8,x,true);d.setInt32(i*8+4,y,true);});s.field3c64=p;s.field3c68=pts.length;s.field3c6c=pts.length;};
test('UpdateBMPSprite (+314) waits for +3cf4 plus the offscreen pause, launches a Sprite_StaticBMP just off an edge, flies it, steps its filmstrips and deletes it past the end',()=>{const f=paths(),{editor,heap,world,shell}=f;world.getNativeEditorMediaStackBytes=(_o,n)=>new Uint8Array(n);
 const actor=f.objects.newPath(editor),s=actor.execution;f.objects.invoke(actor,s.field0,0x314);assert.deepEqual(f.ticks,[]);
 setPoints(f,actor,[[0,75],[300,75],[640,75]]);
 const v=createNativeHeapRecordViews(heap,actor);v.pointers.add(0x3ccc);const r=v.record(0x3ccc,12),strings=createNativeMenuStrings(world);strings.ensure(r,2);strings.row(r.field0,0).field0=f.ansi('Bird.bmp');strings.row(r.field0,1).field0=f.ansi('Bird2.bmp');r.field4=2;
 world.getNativeEditorMediaStackBytes=(_o,n)=>new Uint8Array(n);const loaded=[];world.loadNativeEditorBitmap4361b0=(strip,name,...a)=>{loaded.push([f.text(name),...a]);const d=new DataView(heap.bytes(strip).buffer,heap.bytes(strip).byteOffset,0x150);d.setInt32(0xc,2,true);d.setInt32(0x120,20,true);d.setInt32(0x11c,10,true);return 1;};
 const deleted=[];world.deleteNativeEditorFilmstrip100056d0=p=>{deleted.push(p);world.freeNativePetConstruction(p);};
 s.field3cf4=5000;f.objects.invoke(actor,s.field0,0x314);assert.deepEqual(f.ticks,[1000]); //(4*14)/101 = 0: no pause; 5000 >= 1000 waits
 s.field3cf4=-1;f.objects.invoke(actor,s.field0,0x314);assert.equal(f.ticks.length,2); //an unsigned compare: 0xffffffff waits too
 s.field3cf4=0;s.field3cc8=0;f.objects.invoke(actor,s.field0,0x314);const sprite=heap.readPointer(actor,0x3cf0),b=sprite.execution;
 assert.equal(nativeEditorOutlineKind(b.field0),'staticbmp');assert.equal(f.i32(sprite,0x3c68),2);assert.equal(heap.readPointer(sprite,0x3c60),actor);assert.deepEqual(loaded,[['Bird.bmp',0,1,0],['Bird2.bmp',0,1,0]]);assert.equal(b.field3b6c,-70000);
 // From (0, 75) on the left edge: back by the diagonal round(sqrt(20^2+10^2)) = 22, then one unit at a time until the right edge passes
 // left-1 (x = -10), then the first flight step of ((50+1)*0.02)^2*5 truncated toward zero.
 const d0=-10+(51*0.02)*(51*0.02)*5;assert.equal(new DataView(heap.bytes(actor,0x3d10,8).buffer,heap.bytes(actor,0x3d10,8).byteOffset,8).getFloat64(0,true),d0);
 assert.deepEqual([b.field140,b.field144,b.field148,b.field14c],[-14,70,6,80]);assert.equal(f.i32(actor,0x3cf8),0);assert.equal(f.i32(actor,0x3d20),1);
 for(let i=0;i<10;i++)f.objects.invoke(actor,s.field0,0x314);assert.equal(f.i32(sprite,0x3c70),1);assert.equal(f.i32(actor,0x3d20),0); //every (100-50)/5 = 10 updates
 for(let i=0;i<60;i++)f.objects.invoke(actor,s.field0,0x314);assert.equal(f.i32(actor,0x3cf8),1); //past (300, 75) the next segment
 // InsertPtAt (100067fe): a point inserted after the segment start that the sprite has passed moves it on.
 const at=b.field140+10;f.objects.invoke(actor,s.field0,0x310,2,{field0:at-40,field4:75});assert.equal(f.i32(actor,0x3cf8),2);
 let n=0;while(heap.readPointer(actor,0x3cf0)&&n<400){f.objects.invoke(actor,s.field0,0x314);n++;}
 assert.equal(heap.readPointer(actor,0x3cf0),null);assert.equal(f.i32(actor,0x3cf4),1000);assert.equal(deleted.length,2);assert.equal(heap.stackDiagnostics().frames,0);});
test('a path deleted while its sprite flies deletes the sprite (10005d32); a custom scene loads the embedded copies',()=>{const f=paths(),{editor,heap,world}=f,actor=f.objects.newPath(editor),s=actor.execution;
 setPoints(f,actor,[[100,75],[300,75]]);world.getNativeEditorMediaStackBytes=(_o,n)=>new Uint8Array(n);const loaded=[];
 world.loadNativeEditorBitmapMemory436380=(strip,memory,...a)=>{loaded.push([memory,...a]);const d=new DataView(heap.bytes(strip).buffer,heap.bytes(strip).byteOffset,0x150);d.setInt32(0xc,2,true);d.setInt32(0x120,8,true);d.setInt32(0x11c,8,true);return 1;};
 const v=createNativeHeapRecordViews(heap,actor);v.pointers.add(0x3cd8);const m=v.record(0x3cd8,12),memory={tag:'embedded'};m.field0=world.allocateNativePetConstruction(4);heap.writePointer(m.field0,0,memory);m.field4=1;m.field8=1;
 editor.fielddd4=0x16;s.field3cf4=0;f.objects.invoke(actor,s.field0,0x314);assert.deepEqual(loaded,[[memory,0,1,0]]);const sprite=heap.readPointer(actor,0x3cf0);assert.ok(sprite);
 assert.deepEqual([sprite.execution.field140,sprite.execution.field148],[101,109]); //not on an edge: it starts at (100, 75) and moves at once
 heap.writePointer(m.field0,0,null);m.field4=0;const before=heap.diagnostics().heapAllocations;f.objects.destroyPath(actor);assert.ok(heap.diagnostics().heapAllocations<before);assert.equal(heap.readPointer(actor,0x3cf0),null);});
test('the path popup (100064d0, exe menu 220) checks the direction and colour, grays the sprite rows without bitmaps and removes Frame Rate and Frame Direction',async t=>{if(!process.env.PETZ_GAME_DIR)return t.skip('PETZ_GAME_DIR required');
 const run=spawnSync('.venv/Scripts/python.exe',['-c',"import os,json;from pathlib import Path;from server.petz.assets import AssetStore;from server.petz.native_application_ui_resources import native_application_ui_sources;print(json.dumps(native_application_ui_sources(AssetStore(Path(os.environ['PETZ_GAME_DIR'])))))"],{encoding:'utf8',maxBuffer:1<<24});assert.equal(run.status,0,run.stderr);
 const f=paths(),{editor,heap,world,shell}=f,ui={},api=await createNativeApplicationUiResources({module:ui,payload:JSON.parse(run.stdout),memory:heap});Object.assign(world,api.hostServices);shell.field518=ui;
 const rows=m=>api.menuItems(m).map(r=>[r.id??0,r.text,r.flags,...(r.children?[api.menuItems(r.children).map(c=>[c.id,c.flags])]:[])]);
 const actor=f.objects.newPath(editor),s=actor.execution,menu=f.objects.invoke(actor,s.field0,0x304);assert.equal(heap.readPointer(editor,0xf74),actor);assert.equal(heap.bytes(editor,0xf68,1)[0],1);assert.equal(heap.readPointer(editor,0xf64),menu);
 assert.deepEqual(rows(menu),[[0x4e8a,'Select This Path',0],[0x4ee8,'Start Sprite Now',1],[0,'',0x800],[0x4ee9,'Load Bitmap...',0],[0x4eea,'Travel Speed',1],[0x4eeb,'Offscreen Pause',1],
  [0,'Travel Direction',0x11,[[0x4eec,8],[0x4eed,0],[0x4eee,0],[0x4eef,0]]],[0,'Transparet Color',0x11,[[0x4ef3,8],[0x4ef4,0],[0x4ef5,0]]],[0,'',0x800],[0x4ef6,'Delete This Path',0]]);
 assert.equal(heap.stackDiagnostics().frames,0);
 const add=n=>{const v=createNativeHeapRecordViews(heap,actor);v.pointers.add(0x3ccc);const r=v.record(0x3ccc,12);createNativeMenuStrings(world).ensure(r,n);for(let i=r.field4;i<n;i++)createNativeMenuStrings(world).row(r.field0,i).field0=f.ansi(`B${i}.bmp`);r.field4=n;};
 add(1);s.field3cc8=3;s.field3ce4=0x123456;const one=f.objects.invoke(actor,s.field0,0x304);assert.deepEqual(rows(one).map(r=>[r[0],r[1],r[2]]),[[0x4e8a,'Select This Path',0],[0x4ee8,'Start Sprite Now',0],[0,'',0x800],[0x4ee9,'Load Bitmap...',0],[0x4eea,'Travel Speed',0],[0x4eeb,'Offscreen Pause',0],[0,'Travel Direction',0x10],[0,'Transparet Color',0x10],[0,'',0x800],[0x4ef6,'Delete This Path',0]]);
 assert.deepEqual(rows(one)[6][3],[[0x4eec,0],[0x4eed,0],[0x4eee,0],[0x4eef,8]]);assert.deepEqual(rows(one)[7][3],[[0x4ef3,0],[0x4ef4,0],[0x4ef5,8]]);
 add(2);s.flag3cec=1;const two=f.objects.invoke(actor,s.field0,0x304);assert.deepEqual(rows(two).map(r=>r[1]),['Select This Path','Start Sprite Now','','Load Bitmap...','Travel Speed','Offscreen Pause','Travel Direction','Frame Rate','Frame Direction','Transparet Color','','Delete This Path']);
 assert.deepEqual(rows(two)[8][3],[[0x4ef1,0],[0x4ef2,8]]);assert.equal(heap.stackDiagnostics().frames,0);});
test('the path rows of 15c30 (165f4) reach ProcessOutlineMenu (100078c0); Travel Speed and Offscreen Pause have no row; Select and Delete are 16594/16474',()=>{const f=paths(),{editor,heap,world}=f;
 const actor=f.objects.newPath(editor),s=actor.execution,cmd=(id,high=0)=>{heap.writePointer(editor,0xf74,actor);return f.objects.command(editor,id,'hwnd',id|(high<<16));};const draws=()=>f.rand.length;
 assert.equal(cmd(0x4eed,1),true);assert.deepEqual([s.field3cc8,s.field3d1c],[1,-1]);assert.equal(cmd(0x4eec),true);assert.deepEqual([s.field3cc8,s.field3d1c],[0,1]);
 let before=draws();cmd(0x4eef);assert.deepEqual([s.field3cc8,s.field3d1c],[3,1]);assert.equal(draws(),before+1); //Random: rand 41 is odd: +1
 before=draws();cmd(0x4eef);assert.equal(draws(),before);s.field3d1c=-1;cmd(0x4eee);assert.deepEqual([s.field3cc8,s.field3d1c],[2,-1]);
 cmd(0x4ef2);assert.equal(s.flag3cec,1);s.field3d24=-1;cmd(0x4ef1);assert.deepEqual([s.flag3cec,s.field3d24],[0,1]);
 cmd(0x4ef4);assert.equal(s.field3ce4,-2);cmd(0x4ef3);assert.equal(s.field3ce4,-1);s.field3cf4=99;cmd(0x4ee8);assert.equal(s.field3cf4,0);
 const snapshot=f.fields(actor);for(const id of[0x4ef0,0x4eea,0x4eeb,0x4e84])assert.equal(cmd(id),true);assert.deepEqual(f.fields(actor),snapshot);
 assert.throws(()=>cmd(0x4ee9),/loadNativeEditorPathBitmap10013cb0/);
 world.getNativeEditorModuleStaticBytes=()=>Uint8Array.of(0);assert.throws(()=>cmd(0x4ef5),/chooseNativeEditorPathColor10007925/);world.getNativeEditorModuleStaticBytes=()=>Uint8Array.of(1);assert.equal(cmd(0x4ef5),true);assert.equal(s.field3ce4,-1);
 s.flag3cb4=0;assert.equal(cmd(0x4e8a),true);assert.equal(s.flag3cb4,1);assert.equal(heap.readPointer(editor,0xf74),null);
 assert.equal(cmd(0x4ef6),true);assert.equal(s.flag3cac,1);assert.equal(heap.readPointer(editor,0xf74),null);assert.throws(()=>f.objects.command(editor,0x4eed,'hwnd',0x4eed),/165f4/);});
test('RunClicks on an open path inserts on a segment, drags the point, removes a dropped duplicate (10006770 steps +3cf8 back) and opens menu 220 on a right press over the line',()=>{const f=paths(),{editor,heap,shell,world}=f,seen=[];world.getNativeRegionAddStackBytes=n=>new Uint8Array(n);world.getShell=()=>({field288:0,field28c:0,field290:480,field294:640});
 const actor=f.read({points:[[100,200],[300,200],[500,200]]}),s=actor.execution;
 Object.assign(shell,{field2f8:200,field2fc:201,flag2da:1});f.objects.runClicks(actor);assert.deepEqual(f.pts(s),[[100,200],[200,201],[300,200],[500,200]]);assert.equal(s.field3c74,1);
 Object.assign(shell,{field2f8:220,field2fc:150,flag2db:1});f.objects.runClicks(actor);Object.assign(shell,{flag2da:0});f.objects.runClicks(actor);createNativeReferenceLink(world).assign(world.global66a098,null);
 assert.deepEqual(f.pts(s),[[100,200],[220,150],[300,200],[500,200]]);assert.equal(s.flag3cac,0);
 s.field3cf8=2;Object.assign(shell,{field2f8:220,field2fc:150,flag2da:1,flag2db:0});f.objects.runClicks(actor);Object.assign(shell,{field2f8:303,field2fc:203,flag2db:1});f.objects.runClicks(actor);Object.assign(shell,{flag2da:0});f.objects.runClicks(actor);createNativeReferenceLink(world).assign(world.global66a098,null);
 assert.deepEqual(f.pts(s),[[100,200],[303,203],[500,200]]);assert.equal(s.field3cf8,1); //the dropped point stays; the one under it goes
 Object.assign(world,{loadMenuA:(m,id)=>{seen.push(id);return{id};},getSubMenu:m=>({sub:m.id}),destroyMenu:()=>{},checkMenuItem:()=>{},enableMenuItem:()=>{},removeMenu:()=>{},getMenuItemInfoA:()=>0,getMenuItemID:()=>-1});shell.field518='exe';
 Object.assign(shell,{field2f8:400,field2fc:200,flag2da:0,flag2db:0,flag2d0:1});f.objects.runClicks(actor);assert.deepEqual(seen,[0xdc]);assert.equal(heap.readPointer(editor,0xf74),actor);
 seen.length=0;Object.assign(shell,{field2f8:400,field2fc:260});f.objects.runClicks(actor);assert.deepEqual(seen,[]);assert.equal(heap.stackDiagnostics().frames,0);});
test('deleting a path frees its names and embedded-bitmap array, then runs the Outline destructor body (10005c80/10005cd0); New Path deletes its allocation when 10005820 throws',()=>{const f=paths(),{editor,heap,world}=f;
 world.validateNativeEditorPathBitmap436ef0=()=>0;const actor=f.read({points:[[0,75],[1024,75]],bitmaps:['Bird.bmp']}),name=heap.readPointer(heap.readPointer(actor,0x3ccc),0),data=heap.readPointer(actor,0x3ccc),memories=heap.readPointer(actor,0x3cd8);
 const freed=[],free=world.freeNativePetConstruction;world.freeNativePetConstruction=p=>{freed.push(p);return free(p);};const draws=f.rand.length;
 createNativeActorDeletion(world).invoke(actor,actor.execution.field0,0,1);for(const p of[name,data,memories,actor])assert.ok(freed.includes(p));assert.equal(f.rand.length,draws+2);assert.equal(heap.stackDiagnostics().frames,0);
 const allocate=world.allocateNativePetConstruction;let raw=null;world.allocateNativePetConstruction=n=>{if(n===0x3d34)return raw=allocate(n);return raw&&n===1?null:allocate(n);};world.getRawMemoryErrorState=()=>({});world.reportRawMemoryDiagnostic=()=>{};
 freed.length=0;assert.throws(()=>f.objects.newPath(editor),e=>e.nativeCode===1);assert.ok(freed.includes(raw));assert.equal(editor.fieldd28,1);assert.equal(heap.stackDiagnostics().frames,0);});
// Sprite_Interaction (page 15, Area +d30).
function interactions(){
 const f=belows(),{heap,world,editor}=f;editor.fielddd4=15;
 const views=createNativeHeapRecordViews(heap,editor);for(const o of[0xd30,0xf74,0xf64])views.pointers.add(o);
 editor.fieldd30=world.allocateNativePetConstruction(4);editor.fieldd34=0;editor.fieldd38=1;world.getNativeEditorModuleStaticBytes=()=>Uint8Array.of(0);
 const i32=(p,o)=>{const b=heap.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 const fields=a=>[heap.bytes(a,0x3cc0,1)[0],i32(a,0x3cc4),heap.readPointer(a,0x3cc8),i32(a,0x3cd8),i32(a,0x3cd0)];
 const names=a=>{const data=heap.readPointer(a,0x3ccc);return Array.from({length:i32(a,0x3cd0)},(_,i)=>f.text(heap.readPointer(data,i*4)));};
 const list=()=>Array.from({length:editor.fieldd34},(_,i)=>heap.readPointer(editor.fieldd30,i*4)),scene=a=>!!heap.readPointer(a,0x3b64),rect=s=>[s.field140,s.field144,s.field148,s.field14c];
 const bytes=[];const put=(n,v)=>{const x=new Uint8Array(n);if(n===4)new DataView(x.buffer).setInt32(0,v,true);else x[0]=v;bytes.push(...x);};
 // A +d30 row: points, +3cb4, +3cd8, the sounds, +3cc4, the Sprite_BMP byte.
 const row=({points,selected=0,color=-1,sounds=[],mode=0,bitmap=0})=>{bytes.length=0;put(4,points.length);for(const [x,y]of points){put(4,x);put(4,y);}put(1,selected);put(4,color);
  put(4,sounds.length);for(const t of sounds){put(4,t.length);bytes.push(...[...t].map(c=>c.charCodeAt(0)));}put(4,mode);put(1,bitmap);return{bytes:Uint8Array.from(bytes),at:0};};
 const rd=(i,out,n)=>world.readNativePetSaveStream(i,out,n);
 const readStrings=input=>(v,count)=>{const t=createNativeMenuStrings(world);t.ensure(v,count);t.construct(heap.bytes(v.field0,0,count*4),count);v.field4=count;
  for(let i=0;i<count;i++){const n=new Uint8Array(4);rd(input,n,4);const len=new DataView(n.buffer).getInt32(0,true),p=world.allocateNativePetConstruction(len+1);rd(input,heap.bytes(p).subarray(0,len),len);heap.bytes(p)[len]=0;const cell=heap.bytes(v.field0,i*4,4),old=heap.readPointer(cell,0);if(old)world.freeNativePetConstruction(old);heap.writePointer(cell,0,p);}};
 const writeString=(out,p)=>{const t=f.text(p),n=new Uint8Array(4);new DataView(n.buffer).setInt32(0,t.length,true);out.write(n,4);out.write(Uint8Array.from([...t].map(c=>c.charCodeAt(0))),t.length);};
 const read=(spec,flag=1)=>{const input=row(spec);const actor=f.objects.readInteraction(editor,input,flag,readStrings(input));assert.equal(input.at,input.bytes.length);return actor;};
 const add=(actor,t)=>{const v=createNativeHeapRecordViews(heap,actor);v.pointers.add(0x3ccc);const r=v.record(0x3ccc,12);createNativeMenuStrings(world).ensure(r,r.field4+1);createNativeMenuStrings(world).row(r.field0,r.field4).field0=f.ansi(t);r.field4++;};
 return{...f,i32,fields,names,list,scene,rect,row,read,readStrings,writeString,add};}
const BOX=[[10,100],[200,100],[200,300],[10,300],[10,100]];
test('Sprite_Interaction tables: Outline bodies with its own +0/+4c/+2e4/+2ec/+2f0/+2f4/+304/+308 and +314/+318, virtual base +3ce0 (vbtables 1ff38/1ff30)',()=>{const t=nativeEditorOutlineTables(module);
 assert.deepEqual([t.interaction.root.rva,t.interaction.host.rva,t.interaction.member.rva,t.interaction.head.rva,t.interaction.vb.rva,t.interaction.vb.field4,t.interaction.hostvb.rva,t.interaction.hostvb.field4],[0x1fc14,0x1fbe0,0x1fbd0,0x1fbc0,0x1ff38,0x3bb0,0x1ff30,0x8ac]);
 assert.equal(nativeEditorOutlineKind(t.interaction.root),'interaction');assert.equal(nativeEditorOutlineHead('interaction'),0x3ce0);});
test('New Interaction (16923, 0x4f3) builds a 0x3cec closed area from 100,100,200,200 with menu 207, kind 15 and the 10008190 defaults',()=>{const f=interactions(),{editor,heap}=f,t=nativeEditorOutlineTables(module);
 const actor=f.objects.newInteraction(editor),s=actor.execution;assert.equal(heap.bytes(actor).length,0x3cec);
 assert.equal(s.field0,t.interaction.root);assert.equal(s.field3430.field0,t.interaction.host);assert.equal(s.field364c.field0,t.interaction.member);assert.equal(s.field3ce0.field0,t.interaction.head);assert.equal(s.field130,t.interaction.vb);assert.equal(s.field3434,t.interaction.hostvb);
 assert.deepEqual([s.flag3c60,s.flag3c61,s.flag3c62,s.flag3c63,s.field3cb0,s.field3cb8,s.flag3cb4],[0,1,1,0,0xcf,0xf,1]);assert.deepEqual(f.pts(s),[[100,100],[200,100],[200,200],[100,200],[100,100]]);
 assert.deepEqual(f.fields(actor),[0,0,null,-1,0]);assert.deepEqual(f.rect(s),[91,91,209,209]);assert.equal(f.rand.length,2); //+2f8(0)'s two draws
 assert.deepEqual(f.list(),[actor]);assert.equal(heap.stackDiagnostics().frames,0);
 const second=f.objects.newInteraction(editor);assert.deepEqual(f.pts(second.execution),[[120,120],[220,120],[220,220],[120,220],[120,120]]);assert.deepEqual([s.flag3cb4,second.execution.flag3cb4],[0,1]);assert.deepEqual(f.list(),[actor,second]);});
test('the +d30 read row and +318 StreamOut round-trip an interaction with its sounds; a saved Sprite_BMP without names is built and deleted again',()=>{const f=interactions(),{editor,heap}=f;
 const spec={points:BOX,selected:1,color:-2,sounds:['Bell.wav','Moo.wav'],mode:1},input=f.row(spec),expected=input.bytes.slice();
 const actor=f.objects.readInteraction(editor,input,1,f.readStrings(input)),s=actor.execution;assert.equal(input.at,expected.length);
 assert.deepEqual(f.pts(s),BOX);assert.equal(s.flag3cb4,1);assert.deepEqual(f.fields(actor),[0,1,null,-2,2]);assert.deepEqual(f.names(actor),['Bell.wav','Moo.wav']);assert.deepEqual(f.rect(s),[1,91,209,309]);
 assert.deepEqual(f.list(),[actor]);assert.equal(f.rand.length,2); //+2f8(0)
 const out=[];const sink={write:(x,n)=>out.push(...x.subarray(0,n))};f.objects.streamOutInteraction(actor,sink,0,f.writeString);assert.deepEqual(out,Array.from(expected));
 out.length=0;f.objects.invoke(actor,s.field0,0x318,sink,1,f.writeString);assert.deepEqual(out,Array.from(expected));
 const scene=f.read({points:BOX,mode:2,color:0x10203},0);assert.deepEqual(f.fields(scene),[0,2,null,0x10203,0]);assert.equal(heap.stackDiagnostics().frames,0);
 // 10008840's set byte: a Sprite_BMP (10009030(this, 0, 1)) reads its rectangle, rate, no names and no embedded files (10009660), then +3c74 0 deletes it.
 f.world.getNativeEditorMediaStackBytes=(_o,n)=>new Uint8Array(n);const row=f.row({points:BOX,bitmap:1}),tail=new Uint8Array(28);new DataView(tail.buffer).setInt32(16,50,true);const saved={bytes:Uint8Array.from([...row.bytes,...tail]),at:0};
 const restored=f.objects.readInteraction(editor,saved,0,f.readStrings(saved));assert.equal(saved.at,saved.bytes.length);assert.equal(f.fields(restored)[2],null);assert.equal(heap.stackDiagnostics().frames,0);});
test('the interaction popup (10008690, exe menu 207): no sound rows (10017650 gets submenu 0), Show Bitmap and colour checks, Frame Rate and Play Animation Once removed, Transparent Color grayed',async t=>{if(!process.env.PETZ_GAME_DIR)return t.skip('PETZ_GAME_DIR required');
 const run=spawnSync('.venv/Scripts/python.exe',['-c',"import os,json;from pathlib import Path;from server.petz.assets import AssetStore;from server.petz.native_application_ui_resources import native_application_ui_sources;print(json.dumps(native_application_ui_sources(AssetStore(Path(os.environ['PETZ_GAME_DIR'])))))"],{encoding:'utf8',maxBuffer:1<<24});assert.equal(run.status,0,run.stderr);
 const f=interactions(),{editor,heap,world,shell}=f,ui={},api=await createNativeApplicationUiResources({module:ui,payload:JSON.parse(run.stdout),memory:heap});Object.assign(world,api.hostServices);shell.field518=ui;
 const rows=m=>api.menuItems(m).map(r=>[r.id??0,r.text,r.flags,...(r.children?[api.menuItems(r.children).map(c=>[c.id??0,c.text,c.flags])]:[])]);
 world.loadStringA=(_m,id,out)=>{const t={0x2048:'Play',0x2049:'Stop',0x204a:'Remove',0x2041:'NO SOUNDS SELECTED'}[id];out.set([...t].map(c=>c.charCodeAt(0)).concat(0));return t.length;};
 const actor=f.read({points:BOX,sounds:['Bell.wav']}),s=actor.execution,menu=f.objects.invoke(actor,s.field0,0x304);assert.equal(heap.readPointer(editor,0xf74),actor);assert.equal(heap.bytes(editor,0xf68,1)[0],1);assert.equal(heap.readPointer(editor,0xf64),menu);
 assert.deepEqual(rows(menu),[[0x4e8a,'Select This Interaction',0],[0,'',0x800],[0,'Play Sound...',0x10,[[0x4e71,'Add / Remove Sounds ...',0],[0,'',0x800]]],[0,'',0x800],[0x4e87,'Load Bitmap...',0],
  [0,'Show Bitmap',0x10,[[0x4e88,'Toggle on Click',8],[0x4e89,'Show While Clicked',0]]],[0,'Transparent Color',0x11,[[0x4e8c,'None',8],[0x4e8d,'Upper Left Corner',0],[0x4e8e,'Specify...',0]]],[0,'',0x800],[0x4e86,'Delete this Interaction',0]]);
 s.field3cc4=1;s.field3cd8=0x123456;const again=rows(f.objects.invoke(actor,s.field0,0x304));assert.deepEqual(again[5][3].map(r=>r[2]),[0,8]);assert.deepEqual(again[6][3].map(r=>r[2]),[0,0,8]);
 s.field3cc4=2;s.field3cd8=-2;const third=rows(f.objects.invoke(actor,s.field0,0x304));assert.deepEqual(third[5][3].map(r=>r[2]),[0,0]);assert.deepEqual(third[6][3].map(r=>r[2]),[0,8,0]); //Play Animation Once is checked before its removal
 assert.equal(heap.stackDiagnostics().frames,0);});
test('the interaction rows of 15c30 reach ProcessOutlineMenu (10008ae0) and HandleOutlineMenu (10008c10); Frame Rate has no row; Load Bitmap and Specify... stay explicit here; Add / Remove Sounds is the dialog task; Play and Stop are XSoundPlay and XSoundStopMine',()=>{const f=interactions(),{editor,heap,world}=f;
 const actor=f.objects.newInteraction(editor),s=actor.execution,cmd=id=>{heap.writePointer(editor,0xf74,actor);return f.objects.command(editor,id,'hwnd',id);};
 assert.equal(cmd(0x4e89),true);assert.equal(s.field3cc4,1);cmd(0x4e8f);assert.equal(s.field3cc4,2);cmd(0x4e88);assert.equal(s.field3cc4,0);
 cmd(0x4e8d);assert.equal(s.field3cd8,-2);cmd(0x4e8c);assert.equal(s.field3cd8,-1);
 const snapshot=f.fields(actor),draws=f.rand.length;for(const id of[0x4e84,0x4e8b])assert.equal(cmd(id),true);assert.deepEqual(f.fields(actor),snapshot);assert.equal(f.rand.length,draws);
 assert.throws(()=>cmd(0x4e87),/loadNativeEditorPathBitmap10013cb0/);assert.throws(()=>cmd(0x4e8e),/chooseNativeEditorInteractionColor10008b8a/);assert.equal(cmd(0x4e71),false);
 world.getNativeEditorModuleStaticBytes=()=>Uint8Array.of(1);assert.equal(cmd(0x4e8e),true);assert.deepEqual(f.fields(actor),snapshot);
 for(const t of['A.wav','B.wav','C.wav'])f.add(actor,t);cmd(0x36b1);assert.deepEqual(f.names(actor),['A.wav','C.wav']);cmd(0x36b5);assert.deepEqual(f.names(actor),['A.wav']);
 const heard=[];world.playNativeEditorSound1000ec30=(a,n,flag)=>heard.push(['play',f.text(n),flag]);world.stopNativeEditorSoundsXSoundStopMine=()=>heard.push(['stop']);
 cmd(0x2ee0);cmd(0x32c8);assert.deepEqual(heard,[['play','A.wav',1],['stop']]);
 s.flag3cb4=0;assert.equal(cmd(0x4e8a),true);assert.equal(s.flag3cb4,1);assert.equal(heap.readPointer(editor,0xf74),null);
 assert.equal(cmd(0x4e86),true);assert.equal(s.flag3cac,1);assert.equal(heap.readPointer(editor,0xf74),null);assert.throws(()=>f.objects.command(editor,0x4e89,'hwnd',0x4e89),/165f4/);});
test('ShowSprite/HideSprite (+2ec/+2f0) and OKToDrag (+308) match the Outline without a Sprite_BMP; with one they show it with its handle and its grab rectangle stops dragging',()=>{const f=interactions(),{editor,world,heap}=f,outline=createNativeEditorOutline(world);
 const actor=f.objects.newInteraction(editor),s=actor.execution;outline.invoke(actor,s.field0,0x2f0);
 s.field3b6c=0;s.flag3b78=0;outline.invoke(actor,s.field0,0x2ec);assert.deepEqual([s.field3b6c,s.flag3b78],[-52000,1]);
 assert.equal(outline.invoke(actor,s.field0,0x308,150,150),1);
 // A Sprite_BMP (10009030(this, 0, 1)): out of the scene until ShowSprite (10008ec0) shows it (+2e0 10009270) and places its 50x32 handle.
 world.getNativeEditorMediaStackBytes=(_o,n)=>new Uint8Array(n);const bmp=createNativeEditorMedia(world).create(actor,0);s.field3cc8=bmp;bmp.execution.field3b6c=0;
 outline.invoke(actor,s.field0,0x2ec);assert.equal(bmp.execution.field3b6c,-90000);assert.equal(heap.bytes(bmp,0x3667,1)[0],1);assert.equal(s.flag3cc0,0);
 const g=[0x3bb0,0x3bb4,0x3bb8,0x3bbc].map(o=>new DataView(heap.bytes(bmp,o,4).buffer,heap.bytes(bmp,o,4).byteOffset,4).getInt32(0,true));assert.deepEqual(g,[-2,-34,48,-2]);
 assert.equal(outline.invoke(actor,s.field0,0x308,10,-10),0);assert.equal(outline.invoke(actor,s.field0,0x308,150,150),1); //10008e50 against +228
 const cmd=id=>{f.heap.writePointer(editor,0xf74,actor);return f.objects.command(editor,id,'hwnd',id);};cmd(0x4e8d);assert.equal(s.field3cd8,-2);
 const freed=[],free=world.freeNativePetConstruction;world.freeNativePetConstruction=p=>{freed.push(p);return free(p);};
 createNativeActorDeletion(world).invoke(actor,s.field0,0,1);assert.ok(freed.includes(bmp)&&freed.includes(actor));assert.equal(heap.stackDiagnostics().frames,0);}); //100084d0 deletes it through its +0(1)
test('deleting an interaction frees its sounds, then runs the Outline destructor body (100084a0/100084d0); New Interaction deletes its allocation when 10008190 throws',()=>{const f=interactions(),{editor,heap,world}=f;
 const actor=f.read({points:BOX,sounds:['Bell.wav','Moo.wav']}),rows=[0,1].map(i=>heap.readPointer(heap.readPointer(actor,0x3ccc),i*4)),data=heap.readPointer(actor,0x3ccc),points=heap.readPointer(actor,0x3c64);
 const freed=[],free=world.freeNativePetConstruction;world.freeNativePetConstruction=p=>{freed.push(p);return free(p);};const draws=f.rand.length;
 createNativeActorDeletion(world).invoke(actor,actor.execution.field0,0,1);for(const p of[...rows,data,points,actor])assert.ok(freed.includes(p));assert.equal(f.rand.length,draws+2);assert.equal(heap.stackDiagnostics().frames,0);
 const allocate=world.allocateNativePetConstruction;let raw=null;world.allocateNativePetConstruction=n=>{if(n===0x3cec)return raw=allocate(n);return raw&&n===1?null:allocate(n);};world.getRawMemoryErrorState=()=>({});world.reportRawMemoryDiagnostic=()=>{};
 freed.length=0;assert.throws(()=>f.objects.newInteraction(editor),e=>e.nativeCode===1);assert.ok(freed.includes(raw));assert.equal(editor.fieldd34,1);assert.equal(heap.stackDiagnostics().frames,0);});
// The Editor reads a saved playscene's file with flag 1 (1000fc80 -> 100101a0(1)); the file carries a flying sprite's
// embedded bitmaps, and 1000620c..10006262 neither keeps nor deletes the XMemory it read each one into (an original
// leak, fixed): reading leaves no allocation behind beyond the path itself.
test('the Editor (flag 1) reads a flying sprite\'s embedded bitmaps and deletes them',async()=>{const f=paths(),{editor,world}=f;world.updateInitGasGuage=()=>{};world.getNativeEditorMenuIconStackBytes??=n=>new Uint8Array(n);
 const tail=Uint8Array.of(0xa7,0x5a,1,0,2,0,0,0,5,6),plain=f.row({points:[[0,75],[1024,75]],memories:0}),input=f.row({points:[[0,75],[1024,75]],memories:2});input.bytes=Uint8Array.from([...input.bytes,...tail,...tail]);
 const count=()=>{const d=f.heap.diagnostics();return[d.heapAllocations,d.globalAllocations];},start=count();f.objects.readPath(editor,plain,1,f.readStrings(plain));const one=count();
 f.objects.readPath(editor,input,1,f.readStrings(input));assert.equal(input.at,input.bytes.length);const two=count(),path=f.list().at(-1);
 assert.equal(f.i32(path,0x3cdc),0);assert.equal(two[1],one[1]);assert.ok(two[0]-one[0]<=one[0]-start[0]); // no XMemory and no buffer of one stays: no more than a path without embedded bitmaps
});
