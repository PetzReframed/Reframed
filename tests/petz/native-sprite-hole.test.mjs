import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeSpriteHole,NATIVE_HOLE_TABLES} from '../../web/petz/native-sprite-hole.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES} from '../../web/petz/native-download-area-construction.js';
import {createNativeGoalTargetTypes} from '../../web/petz/native-goal-target-types.js';

// Sprite_Hole49b8d0..49c236 and DownloadArea +128/+100 (4b06d0/4b0740).
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},api=createNativeSpriteHole(world);
 const make=()=>api.construct(world.allocateNativePetConstruction(0x3c8c),1);return{heap,world,api,make};}
const strip=()=>({field114:{field98:0,field90:0,words:[]}});
test('construction publishes the Sprite_Hole tables, its own head at +3c80 and zeroed hole fields',()=>{
 const f=fixture(),hole=f.make(),s=hole.execution,t=NATIVE_HOLE_TABLES;
 assert.equal(s.field0,t.root);assert.equal(s.field3430.field0,t.host);assert.equal(s.field364c.field0,t.member);assert.equal(s.field3c80.field0,t.head);
 assert.equal(s.field3c80.field4,s.field3c80);assert.equal(s.field3c80.field8,s.field3c80);assert.equal(s.field130,t.vb);assert.equal(s.field3434,t.hostVb);
 assert.deepEqual([s.field3c68,s.field3c6c,s.field3c70,s.field3c74,s.flag3667,s.flag3669,s.field3c60],[0,0,0,0,0,0,null]);
 assert.equal(nativeFamilyRoomToyKind(t.root),'hole');assert.equal(nativeFamilyRoomToyHostKind(t.host),'hole');
 assert.equal(f.api.virtual(hole,0x188),0xcf);assert.equal(createNativeGoalTargetTypes(f.world).invoke(hole,t.root,0x188),0xcf);
 assert.throws(()=>f.api.construct(f.world.allocateNativePetConstruction(0x3c74),1),/0x3c8c/);
});
test('GetHoleTypeName names surfaces1/2/11 D1/G1/S1 and leaves other surfaces unnamed',()=>{
 const f=fixture(),area={field0:NATIVE_DOWNLOAD_AREA_TABLES.root};let surface;f.world.invokeNativeHoleAreaVirtual=(a,t,slot,point)=>{assert.equal(slot,0xb4);return surface;};
 for(const [value,name] of [[1,'D1'],[2,'G1'],[11,'S1']]){surface=value;const out=new Uint8Array(4).fill(0x55);assert.equal(f.api.surfaceName(area,{field0:1,field4:2},out),1);assert.equal(Buffer.from(out.subarray(0,3)).toString('latin1'),name+'\0');}
 for(const value of [0,3,5,12]){surface=value;const out=new Uint8Array(4).fill(0x55);assert.equal(f.api.surfaceName(area,{},out),0);assert.deepEqual([...out],[0x55,0x55,0x55,0x55]);}
});
test('MakeHoleHere allocates, constructs, takes a 2000-range id, initializes with the name, then moves into the area',()=>{
 const f=fixture(),area=f.heap.hostServices.allocateNativePetConstruction(16),events=[];area.field0=NATIVE_DOWNLOAD_AREA_TABLES.root;f.world.global66a810={manager:1};
 f.world.invokeNativeHoleAreaVirtual=()=>2;f.world.allocateNativeHoleId4ac930=n=>{events.push(['id',n]);return 2017;};
 f.world.initializeNativeHole49ba90=(hole,id,point,name)=>events.push(['init',hole.execution.field0===NATIVE_HOLE_TABLES.root,id,point.field0,Buffer.from(name.subarray(0,3)).toString('latin1')]);
 f.world.addNativeHole4cdf00=(manager,hole,scene,index)=>events.push(['add',manager===f.world.global66a810,scene===area,index]);
 const hole=f.api.makeHoleHere(area,{field0:40,field4:50});
 assert.equal(hole.execution.field0,NATIVE_HOLE_TABLES.root);assert.deepEqual(events,[['id',2000],['init',true,2017,40,'G1\0'],['add',true,true,-1]]);assert.equal(f.heap.stackDiagnostics().frames,0);
 const before=f.heap.diagnostics();f.world.invokeNativeHoleAreaVirtual=()=>5;assert.equal(f.api.makeHoleHere(area,{field0:0,field4:0}),null);assert.deepEqual(f.heap.diagnostics(),before);
});
test('49c130 digs by3 to at most100, fills by6 to at least0, and pushes the scaled frame',()=>{
 const f=fixture(),hole=f.make(),s=hole.execution;s.field3c78=20;s.field3c24=strip();
 s.field3ae4=95;assert.equal(f.api.dig(hole,1),0);assert.equal(s.field3ae4,98);assert.deepEqual(s.field3c24.field114.words,[19]);
 assert.equal(f.api.dig(hole,1),1);assert.equal(s.field3ae4,100);assert.equal(f.api.isFull(hole),1);
 s.field3ae4=4;assert.equal(f.api.dig(hole,0),1);assert.equal(s.field3ae4,0);assert.equal(f.api.isFull(hole),0);
});
test('drop test accepts by centre or cursor; a full hole takes droppable sprites (2), an Area-hosted one others (1)',()=>{
 const f=fixture(),hole=f.make(),s=hole.execution,target={execution:{field0:{address:1},flag365e:0}};let center={x:15,y:15};const shell={field2f8:500,field2fc:500};
 Object.assign(s,{field3c68:10,field3c6c:10,field3c70:20,field3c74:20});f.world.getShell=()=>shell;f.world.invokeNativeHoleChildVirtual=(a,t,slot)=>{assert.equal(slot,0x34);return center;};
 s.field3b64=null;assert.equal(f.api.accepts(hole,target),0);
 s.field3b64={field0:NATIVE_DOWNLOAD_AREA_TABLES.root};assert.equal(f.api.accepts(hole,target),1);
 target.execution.flag365e=1;s.field3ae4=79;assert.equal(f.api.accepts(hole,target),1);s.field3ae4=80;assert.equal(f.api.accepts(hole,target),2);
 center={x:20,y:15};assert.equal(f.api.accepts(hole,target),0);shell.field2f8=10;shell.field2fc=19;assert.equal(f.api.accepts(hole,target),2);
});
test('an almost empty hole draws nothing; host history posts0x85d only when fullness changes',()=>{
 const f=fixture(),hole=f.make(),s=hole.execution,posts=[];s.field3ae4=2;assert.equal(f.api.draw(hole,{},{},{},0),undefined);
 f.world.getNativeApplicationGlobals=()=>({field24:0x1234});f.world.postMessageA=(...a)=>posts.push(a);s.field353c=0;
 s.field3ae4=85;f.api.afterHostHistory(hole);f.api.afterHostHistory(hole);s.field3ae4=10;f.api.afterHostHistory(hole);
 assert.deepEqual(posts,[[0x1234,0x85d,0x84a50000,0],[0x1234,0x85d,0x84a50000,0]]);assert.equal(s.field353c,0);
 f.world.getNativeApplicationGlobals=()=>({field24:null});s.field3ae4=90;f.api.afterHostHistory(hole);assert.equal(posts.length,2);assert.equal(s.field353c,1);
});
test('Host +14 centres a child on the hole and copies the hole rectangle into its +3bb0 clip',()=>{
 const f=fixture(),hole=f.make(),child=f.make(),s=hole.execution,seen=[];Object.assign(s,{field3c68:10,field3c6c:-7,field3c70:21,field3c74:4});
 f.world.invokeNativeHoleChildVirtual=(a,t,slot,out,x,y)=>seen.push([a===child,slot,x,y]);f.api.prepareChild(hole,child);
 assert.deepEqual(seen,[[true,0x38,15,-1]]);const c=child.execution;assert.deepEqual([c.field3bb0,c.field3bb4,c.field3bb8,c.field3bbc],[10,-7,21,4]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('+1ac captures the live rectangle and clears the moved flag only when moved or forced',()=>{
 const f=fixture(),hole=f.make(),s=hole.execution;Object.assign(s,{field140:3,field144:4,field148:30,field14c:40});s.field3430.field114=0;
 s.flag3bcc=0;f.api.update(hole,0);assert.deepEqual([s.field3c68,s.field3c6c,s.field3c70,s.field3c74],[3,4,30,40]);
 s.flag3bcc=1;f.api.update(hole,0);assert.equal(s.flag3bcc,0);s.flag3bcc=0;f.api.update(hole,1);assert.equal(s.flag3bcc,0);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('+1ac recentres enumerated children and dirties their rectangles and regions in order',()=>{
 const f=fixture(),hole=f.make(),child=f.make(),s=hole.execution,host=s.field3430,seen=[];Object.assign(s,{field140:0,field144:0,field148:40,field14c:20});
 const children=f.world.allocateNativePetConstruction(4);f.heap.writePointer(children,0,child);host.field110=children;host.field114=1;host.flag109=0;
 f.world.invokeNativeSceneCandidateActorVirtual=(a,t,slot)=>{assert.equal(slot,0x68);return 0;};
 f.world.invokeNativeHoleChildVirtual=(a,t,slot,out,x,y)=>seen.push(['point',x,y]);
 f.world.invokeNativeHoleVirtual=(a,t,slot,...args)=>{if(slot===0x28)return{field0:0,field4:0,field8:40,fieldc:20};if(slot===0x238)return 1;if(slot===0x23c)return seen.push(['clear',args[0]]);seen.push([slot,args[1]]);};
 f.api.update(hole,0);
 assert.deepEqual(seen,[['clear',0],['point',20,10],[0x48,0],[0x44,0]]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('destruction restores ToySprite tables before the Alpo base, retires the +3c80 head and frees the allocation',async()=>{
 const {NATIVE_TOY_BASE_TABLES}=await import('../../web/petz/native-family-room-toy-construction.js'),{constructNativeSpriteReference,createNativeReferenceLink}=await import('../../web/petz/native-reference-link.js');
 const f=fixture(),hole=f.make(),s=hole.execution,seen=[],ref=constructNativeSpriteReference({});ref.fieldc=hole;createNativeReferenceLink(f.world).link(ref,s.field3c80);
 f.world.destroyNativeFamilyToyAlpo=a=>seen.push([a===hole,a.execution.field0===NATIVE_TOY_BASE_TABLES[0]]);
 f.api.destroy(hole,1);assert.deepEqual(seen,[[true,true]]);assert.equal(ref.fieldc,null);assert.throws(()=>f.heap.bytes(hole),/freed/);
});
test('49ba90 initializes LoadInfo, the HoleA filmstrip, depth frame, rectangle, point, adjectives, release, registration and Host',()=>{
 const f=fixture(),hole=f.make(),s=hole.execution,film=strip(),events=[];film.field112=7;
 Object.assign(f.world,{getNativeHoleStackBytes:(a,n)=>new Uint8Array(n).fill(0xa5),mapNativeLoadInfoId:id=>{events.push(['loadinfo',id]);return id;},
  constructNativeHoleFilmstrip:(raw,library)=>{events.push(['film',library===s.field4]);return film;},
  loadNativeHoleFilmstrip:(strip,path)=>events.push(['load',Buffer.from(path.subarray?path.subarray(0,path.indexOf(0)):path).toString('latin1')]),
  findNativeHoleFrame:(strip,name)=>{events.push(['find',name]);return 3;},countNativeHoleFrames:(strip,index)=>{events.push(['count',index]);return 26;},
  getNativeHoleRectangle:(strip,out,name)=>{events.push(['rect',name]);return out;},registerNativeHole:a=>events.push(['register']),initializeNativeHoleHost:(host,...a)=>events.push(['host',host===s.field3430,...a]),
  invokeNativeHoleVirtual:(a,t,slot,...args)=>{if(slot===0x18c){events.push(['get',args[0]]);return 40;}events.push([slot,...args.filter(x=>typeof x==='number')]);}});
 f.api.initialize(hole,2017,{field0:12,field4:34},Uint8Array.from([0x47,0x31,0]));
 assert.deepEqual(events,[['loadinfo',2017],[0x1f4,4],['film',true],['load',String.raw`\Art\Sprites\Hole\Hole_G1.spr`],['find','HoleA'],['count',3],['get',8],['rect','HoleA'],[0x2c],[0x38,12,34],
  [0x190,2,16],[0x190,6,1],[0x190,7,-1],[0x190,9,0],[0x190,25,60],[0x1cc],['register'],['host',true,1,0,0]]);
 assert.deepEqual([s.field3c78,s.field3b6c,s.flag3b78,film.field112,film.field114.words[0]],[20,-40000,1,0,8]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Plan 21 Area +100 reaches MakeHoleHere on DownloadArea-derived areas and stays null on the base Area/Crib',async()=>{
 const {createNativePlanDig}=await import('../../web/petz/native-plan-dig.js'),f=fixture(),area=f.heap.hostServices.allocateNativePetConstruction(16),calls=[];area.field0=NATIVE_DOWNLOAD_AREA_TABLES.root;
 f.world.invokeNativeHoleAreaVirtual=(a,t,slot,point)=>{calls.push([a===area,slot,point.field0]);return 5;};f.world.invokeUnknownNativeDigPlanAreaVirtual=()=>assert.fail('unrecovered Area +100');
 const dig=createNativePlanDig(f.world);assert.equal(dig.areaVirtual(area,area.field0,0x100,{field0:9,field4:8}),null);assert.deepEqual(calls,[[true,0xb4,9]]);
 for(const address of[0x5b590c,0x5b7c54])assert.equal(dig.areaVirtual({field0:{address}},{address},0x100,{field0:0,field4:0}),null);assert.equal(calls.length,1);
});
// A pet digs in a custom playscene: the Editor Area's own +128 (Area_Editor::GetHoleTypeName 1000e480) names the hole by
// the hole kind the author chose for the point (the scene's +c88 here), not by the surface map.
test('the Editor Area names a hole by the hole kind of the point: S1, D1, G1, and none for kind 0',async()=>{const {nativeEditorAreaTables}=await import('../../web/petz/native-editor-area-construction.js');
 const f=fixture(),area=f.world.allocateNativePetConstruction(0x102c);f.heap.bytes(area).fill(0);area.field0=nativeEditorAreaTables({container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'}).root;
 const kind=n=>new DataView(f.heap.bytes(area).buffer,f.heap.bytes(area).byteOffset).setInt32(0xc88,n,true);
 for(const [value,name] of [[1,'S1'],[2,'D1'],[3,'G1']]){kind(value);const out=new Uint8Array(4).fill(0x55);assert.equal(f.api.surfaceName(area,{field0:1,field4:2},out),1);assert.equal(Buffer.from(out.subarray(0,3)).toString('latin1'),name+'\0');}
 for(const value of [0,4]){kind(value);const out=new Uint8Array(4).fill(0x55);assert.equal(f.api.surfaceName(area,{field0:1,field4:2},out),0);assert.deepEqual([...out],[0x55,0x55,0x55,0x55]);}
 kind(2);f.world.global66a810={manager:1};const events=[];f.world.allocateNativeHoleId4ac930=()=>2017;f.world.initializeNativeHole49ba90=(hole,id,point,name)=>events.push(Buffer.from(name.subarray(0,3)).toString('latin1'));f.world.addNativeHole4cdf00=(m,hole,scene)=>events.push(scene===area);
 assert.equal(f.api.makeHoleHere(area,{field0:40,field4:50}).execution.field0,NATIVE_HOLE_TABLES.root);assert.deepEqual(events,['D1\0',true]);kind(0);assert.equal(f.api.makeHoleHere(area,{field0:40,field4:50}),null);
});
test('Plan 21 Area +100 reaches MakeHoleHere in a custom playscene: the Editor Area keeps DownloadArea::MakeHoleHere 4b0740',async()=>{
 const {createNativePlanDig}=await import('../../web/petz/native-plan-dig.js'),{nativeEditorAreaTables}=await import('../../web/petz/native-editor-area-construction.js'),f=fixture(),area=f.world.allocateNativePetConstruction(0x102c);f.heap.bytes(area).fill(0);
 area.field0=nativeEditorAreaTables({container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'}).root;f.world.invokeUnknownNativeDigPlanAreaVirtual=()=>assert.fail('unrecovered Area +100');
 assert.equal(createNativePlanDig(f.world).areaVirtual(area,area.field0,0x100,{field0:9,field4:8}),null); // hole kind 0: no hole here
});
