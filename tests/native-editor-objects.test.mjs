import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {createNativeEditorOutline,nativeEditorOutlineTables} from '../web/native-editor-outline.js';
import {createNativeEditorObjects} from '../web/native-editor-objects.js';
import {createNativeDrawPortLine} from '../web/native-draw-port-line.js';
import {createNativeWorldRendererSurfaces} from '../web/native-world-renderer-surfaces.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../web/native-reference-link.js';
const module={container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'};
function fixture(points=[[100,100],[200,100],[200,200],[100,200],[100,100]]){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2d:1,field2f8:0,field2fc:0,flag2da:0,flag2db:0,flag2d0:0,flag2d1:0,field2ac:0,field2b0:0,field2b4:640,field2b8:480},cursor=[],rand=[];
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
 heap.writePointer(editor,0xf74,f.actor);assert.equal(f.objects.command(editor,0x4e50),true);assert.equal(s.flag3cac,1);assert.equal(f.objects.command(editor,0x4e71),false);});
test('Draw strokes the dashed outline into a 24-bit port with the original palette and boxes each point',()=>{const f=fixture([[10,10],[40,10],[40,30],[10,30],[10,10]]),surfaces=createNativeWorldRendererSurfaces(f.world),port=surfaces.constructSurface(f.world.allocateNativePetConstruction(0xac));
 surfaces.initializeSurface?.call;port.field14=64;port.field18=48;port.field1c=192;port.field94=f.world.allocateNativePetConstruction(192*48);const palette=new Uint8Array(1024);for(let i=0;i<256;i++)palette.set([i,i+1,i+2,0],i*4);f.world.global662cd8=palette;const fills=[];f.world.fillNativeSurface43f230=(p,r,c)=>fills.push([r.field0,r.field4,r.field8,r.fieldc,c]);
 f.objects.draw(f.actor,null,null,port,0);const px=(x,y)=>Array.from(f.heap.bytes(port.field94).subarray(y*192+x*3,y*192+x*3+3));
 assert.deepEqual(px(11,48-10),[0xf5,0xf6,0xf7]);assert.deepEqual(px(12,37),[0xf5,0xf6,0xf7]);assert.deepEqual(px(21,36),[0xf4,0xf5,0xf6]);
 assert.deepEqual(fills.slice(0,2),[[6,6,14,14,0xf4],[7,7,13,13,0xf5]]);assert.equal(fills.length,8);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('XDrawLine keeps the original zero-slope step: a horizontal line moves two rows in its first two pixels',()=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,global662cd8:new Uint8Array(1024).fill(9)},port=createNativeWorldRendererSurfaces(world).constructSurface(world.allocateNativePetConstruction(0xac));port.field14=32;port.field18=32;port.field1c=96;port.field94=world.allocateNativePetConstruction(96*32);
 createNativeDrawPortLine(world).draw(port,{field0:4,field4:10},{field0:12,field4:10},1);const lit=[];const b=heap.bytes(port.field94);for(let y=0;y<32;y++)for(let x=0;x<32;x++)if(b[y*96+x*3])lit.push([x,y]);
 assert.deepEqual(lit,[[7,20],[8,20],[9,20],[10,20],[11,20],[12,20],[6,21],[5,22]]);});
test('Surface_Above tables share the Outline bodies and its virtual base is at +3cc8',()=>{const t=nativeEditorOutlineTables(module);assert.equal(t.above.vb.field4,0x3b98);assert.equal(t.above.hostvb.field4,0x894);assert.equal(t.above.root.rva,0x1e3e0);assert.equal(t.surface.root.rva,0x1e060);});
