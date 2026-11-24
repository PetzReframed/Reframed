import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeToyResourcesFromPayload} from '../../web/petz/native-toy-resources.js';
import {createNativeStarterToyModulePlatform,createNativeFamilyRoomToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeStarterToyFactory} from '../../web/petz/native-starter-toy-factory.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../../web/petz/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {nativeAdoptionBallKind} from '../../web/petz/native-adoption-ball-construction.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {nativeStarterToyKind} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeModuleUnloading} from '../../web/petz/native-module-unloading.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeBannerSpriteConstruction} from '../../web/petz/native-banner-sprite-construction.js';
import {createNativeAlpoIdAllocation} from '../../web/petz/native-alpo-id-allocation.js';
import {createNativeCaseHostAdd} from '../../web/petz/native-case-host-add.js';

const productionStackNames=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
const ansi=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));
const toyPath=container=>'\\Resource\\'+container.replaceAll('/','\\');

// Case inventory in the saved Family Room world. Pressing a Case row
// (Input4e17a0 → DownloadInfo::Load463600) puts a real toy into the room on
// the cursor; releasing a held toy over the open inventory runs Case Host +14
// (4e2560) through Alpo input4a7451, which remembers an unlisted toy in the
// "Case ListSize"/"Case NameInfo" options.
async function caseWorld({world,heap,shell,provider,libraries,source}){
 for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
 world.getNativeStarterToyAssetsScratch??=(_actor,size)=>heap.registerStackStorage(new Uint8Array(size).fill(0xa5));world.getNativeEdibleInitializationScratch??=world.getNativeStarterToyAssetsScratch;
 world.getNativeHostToyInitializationScratch??=(_host,size)=>new Uint8Array(size);world.getNativeHostToyLimit??=()=>-1;
 const root=fileURLToPath(new URL('../..',import.meta.url));
 const packet=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});assert.equal(packet.status,0,packet.stderr);
 // Production lists the toy platforms ahead of the Case thumbnail platform; the
 // saved-pet world replaces module services after startup, so chain them again.
 const resourceRoot=text(shell.field38)+'\\Resource',starters=await createNativeToyResourcesFromPayload({payload:JSON.parse(packet.stdout),moduleRegistry:provider.moduleRegistry}),family=await createNativeFamilyRoomToyResourcesFromPayload({payload:source.toys,moduleRegistry:provider.moduleRegistry});
 const starterFactory=createNativeStarterToyFactory(world,heap),familyFactory=createNativeFamilyRoomToyFactory(world,heap);
 const platforms=[createNativeStarterToyModulePlatform({provider:starters,factory:starterFactory,resourceRoot}),createNativeFamilyRoomToyModulePlatform({provider:family,factory:familyFactory,resourceRoot})];
 for(const name of['loadLibraryA','loadLibraryExA']){const prior=world[name];world[name]=(path,...rest)=>{const p=platforms.find(p=>p.handlesPath(path));return p?p.hostServices[name](path,...rest):prior.call(world,path,...rest);};}
 for(const name of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[name];world[name]=(module,...rest)=>{const p=platforms.find(p=>p.owns(module));return p?p.hostServices[name](module,...rest):prior.call(world,module,...rest);};}
 world.castNativeHostToyDownload=(value,...rest)=>nativeStarterToyKind(value?.execution?.field0)?starterFactory.castDownload(value,...rest):familyFactory.castDownload(value,...rest);
 const registry=createNativeDownloadRegistry(world,heap),outstanding=()=>platforms[0].diagnostics().outstandingModules; //both platforms report the shared registry's references
 for(const module of starters.modules.filter(m=>m.container==='Toyz/Jingle Ball.toy')){const path=toyPath(module.container);if(!registry.findPath(2,path,0))registry.getToyLoadInfo(module,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));}
 for(const module of family.modules.filter(m=>m.container==='Toyz/Red Cat Food Bowl.toy')){const path=toyPath(module.container);if(!registry.findPath(2,path,0))familyFactory.invokeExport(module,familyFactory.getProcAddress(module,'GetLoadInfo'),registry.toyVector,2,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));}
 const manager=world.global66a810,scene=()=>heap.pointerWords(manager.field4c).slice(0,manager.field50);
 const caseActor=scene().find(a=>a?.execution?.field0===NATIVE_CASE_TABLES.root),s=caseActor.execution,cursor=world.global66a338;
 const rows=()=>Array.from({length:s.field3dcc},(_,i)=>text(nativeLoadInfoRows(s.field3dc8)[i].backing.subarray(0x202,0x202+260)));
 const ids=()=>{const v=createNativeHeapRecordViews(heap,heap.owner(caseActor));v.pointers.add(0x439c);const r=v.record(0x439c,12);return Array.from({length:r.field4},(_,i)=>heap.bytes(r.field0)[i*2]|(heap.bytes(r.field0)[i*2+1]<<8));};
 const listSize=()=>{const raw=heap.registerStackStorage(new Uint8Array(4));try{createNativeOptionStorage(world).read(world.global6658d0,'Case ListSize',raw,4,3,0);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}finally{heap.releaseStackStorage(raw);}};
 const update=createNativeWorldUpdate(shell,world),frame=()=>{const task=update.updateTask();let step=task.next();while(!step.done)step=task.next(true);};
 const mouse=(x,y,down,up)=>{const sh=world.getShlGlobals();sh.field300=sh.field2f8;sh.field304=sh.field2fc;sh.field2f8=x;sh.field2fc=y;sh.flag2da=down;sh.flag2db=up;};
 const cell=index=>{const b=heap.bytes(s.field3e0c,index*16,16),d=new DataView(b.buffer,b.byteOffset,16);return[(d.getInt32(0,true)+d.getInt32(8,true))>>1,(d.getInt32(4,true)+d.getInt32(12,true))>>1];};
 const press=(index,container)=>{const present=new Set(scene()),[x,y]=cell(index);mouse(x,y,1,0);frame();return scene().find(a=>!present.has(a)&&a?.execution?.field0?.module?.container===container);};
 const timer=index=>new DataView(heap.bytes(s.field3e24).buffer,heap.bytes(s.field3e24).byteOffset).getInt32(index*4,true);
 return{manager,scene,caseActor,s,cursor,rows,ids,listSize,frame,mouse,cell,press,timer,outstanding,registry,starters,family,familyFactory};
}

test('Case inventory places Jingle Ball and a food bowl in the Family Room and takes them back',context=>runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,afterLiveTicks:async(live)=>{
 const {world,heap,area}=live,{scene,s,cursor,rows,ids,listSize,frame,mouse,cell,press,timer,outstanding}=await caseWorld(live);
 // Shl+278 = 2 lists every default toy, and the saved world has the inventory open.
 assert.equal(s.field3c60,1);assert.ok(rows().includes('\\Resource\\Toyz\\Jingle Ball.toy'));
 const before=outstanding(),count=s.field3dcc,stored=listSize(),visible=row=>row-Math.imul(s.field3dfc,s.field3de4);
 // Drag-out: press the Jingle Ball row.
 const index=visible(rows().indexOf('\\Resource\\Toyz\\Jingle Ball.toy'));assert.ok(index>=0&&index<s.field3e10);
 const jingle=press(index,'Toyz/Jingle Ball.toy');
 assert.ok(jingle,'pressing the row adds a Jingle Ball to the Family Room');
 assert.equal(nativeAdoptionBallKind(jingle.execution.field0),'star');assert.equal(jingle.execution.field3c38,cursor,'the new toy is on the cursor');
 assert.equal(outstanding(),before+1);assert.ok(timer(index)>0,'the row cools down');
 // Drag-in: release it over the open inventory.
 const [x,y]=cell(index),id=jingle.execution.field3694&0xffff;mouse(x,y,1,0);frame();mouse(x,y,0,1);frame();
 assert.ok(ids().includes(id),'Case Host +14 records the returned toy');assert.ok(!scene().includes(jingle),'the returned toy leaves the Family Room');
 assert.equal(s.field3dcc,count,'a listed toy is not remembered twice');assert.equal(listSize(),stored);
 mouse(x,y,0,0);frame();createNativeModuleUnloading(world).flush();
 assert.equal(outstanding(),before,'returning the toy releases its module');
 // A Red Cat Food Bowl from the room, carried into the Case, becomes a new remembered row.
 const bowl=createNativeHostToyInitialization(world).initialize(area,ansi('Red Cat Food Bowl'),0,{field0:320,field4:400});assert.equal(nativeFamilyRoomToyKind(bowl.execution.field0),'bowl');
 createNativeToyUpdateVirtuals(world)(bowl,bowl.execution.field0,0x220,cursor,0);
 mouse(x,y,1,0);frame();mouse(x,y,0,1);frame();
 assert.ok(!scene().includes(bowl),'the bowl goes into the Case');assert.equal(s.field3dcc,count+1);
 assert.equal(rows().at(-1),'\\Resource\\Toyz\\Red Cat Food Bowl.toy');assert.equal(listSize(),Math.max(stored,0)+1,'Case ListSize gains the bowl row');
 mouse(x,y,0,0);frame();createNativeModuleUnloading(world).flush();assert.equal(outstanding(),before,'the stored bowl and its new thumbnail leave no module reference');
 // The remembered bowl comes back out of the Case and stays where it is dropped.
 const row=visible(count);assert.ok(row>=0&&row<s.field3e10);
 const placed=press(row,'Toyz/Red Cat Food Bowl.toy');assert.ok(placed,'pressing the bowl row adds a bowl to the Family Room');
 assert.equal(placed.execution.field3c38,cursor);
 assert.ok(s.field148<480,'the drop point is clear of the Case');mouse(480,400,1,0);frame();mouse(480,400,0,1);frame();mouse(480,400,0,0);for(let i=0;i<5;i++)frame();
 assert.ok(scene().includes(placed),'the bowl dropped in the room stays there');assert.notEqual(placed.execution.field3c38,cursor);
 assert.equal(s.field3dcc,count+1);assert.equal(outstanding(),before+1);
 // The Music Box default row now builds the module's own ToySprite: the Family Room
 // toy platform (listed before the Case thumbnails) carries the whole module.
 mouse(480,400,0,0);frame();
 const musicRow=visible(rows().indexOf('\\Resource\\Toyz\\Music Box.toy')),box=press(musicRow,'Toyz/Music Box.toy');
 assert.ok(box,'pressing the Music Box row adds a Music Box');assert.equal(nativeFamilyRoomToyKind(box.execution.field0),'musicbox');assert.equal(box.execution.field3c38,cursor);
 mouse(480,400,1,0);frame();mouse(480,400,0,1);frame();mouse(480,400,0,0);for(let i=0;i<5;i++)frame();
 assert.ok(scene().includes(box),'the Music Box dropped in the room stays there');
}}));

// The slider knob (button 7, rect +3ce4) scrolls the inventory while it is held:
// Case RunClicks (4e17a0) calls 4e4880 whenever the cursor is within 60 pixels of
// the knob, and 4e4880 centres the knob on the cursor and sets the scroll row
// +3de4 = (x - start) * +3e40 / (end - start). A player drags in small steps.
// A pet in front of the Case (later in the Host list, so its RunClicks 4d2860
// runs first) claims UserStop 66a0a4 when one of its balls is under the cursor;
// 4e17a0 then releases every pressed button, the knob included, and the player
// must press it again.
test('Case slider follows a 4-pixel drag across every scroll row and back',context=>runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,afterLiveTicks:async live=>{
 const {world,heap,libraries,area}=live,{scene,caseActor,s,cursor,rows,frame,mouse,cell,registry,family,familyFactory}=await caseWorld(live);
 // A drag held over a pet pets it, which reads the global banner (66a240) that
 // production's Oberon initialization constructs; the minimal startup leaves it null.
 if(world.global66a240===null||world.global66a240===undefined){
  world.getNativeBannerSpriteInitializationStackBytes??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  const raw=world.allocateNativePetConstruction(0x3ec4);heap.bytes(raw).fill(0);const banners=createNativeBannerSpriteConstruction(world);
  world.global66a240=banners.construct(raw,1);banners.initialize(world.global66a240,createNativeAlpoIdAllocation(null,world).getUniqueId(1000));
 }
 for(const name of['Beef Treat Box','Hearts Mug','Plate of Leftovers','Blue Dog Food Bowl','Green Cat Food Bowl','Brown Water Bowl','Chewy Sneaker','Leprechaun','Wool Chew Doll','Green Flying Disk']){
  if(s.field3e40>=3)break;
  const module=family.modules.find(m=>m.container===`Toyz/${name}.toy`),path=toyPath(module.container);
  if(!registry.findPath(2,path,0))familyFactory.invokeExport(module,familyFactory.getProcAddress(module,'GetLoadInfo'),registry.toyVector,2,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));
  const toy=createNativeHostToyInitialization(world).initialize(area,ansi(name),0,{field0:320,field4:400}),[x,y]=cell(0);
  createNativeToyUpdateVirtuals(world)(toy,toy.execution.field0,0x220,cursor,0);mouse(x,y,1,0);frame();mouse(x,y,0,1);frame();mouse(x,y,0,0);frame();
  assert.ok(!scene().includes(toy),`${name} goes into the Case`);
 }
 assert.ok(s.field3e40>=3,'the inventory has several scroll rows');
 const stop=world.global66a098;let stopped=stop.fieldc;const claims=[];
 Object.defineProperty(stop,'fieldc',{configurable:true,get:()=>stopped,set:value=>{if(value!==null&&value!==0)claims.push(value);stopped=value;}});
 const knob=()=>[(s.field3ce4+s.field3cec)>>1,(s.field3ce8+s.field3cf0)>>1],shown=new Set(),scrolled=[];
 const note=()=>{scrolled.push(s.field3de4);for(let r=0;r<s.field3dcc;r++){const c=r-Math.imul(s.field3dfc,s.field3de4);if(c>=0&&c<s.field3e10)shown.add(rows()[r]);}};
 let [x,y]=knob(),released=0;
 // Press the knob once no other sprite is under the cursor there.
 const press=()=>{for(let n=0;n<200;n++){[x,y]=knob();claims.length=0;mouse(x,y,0,0);frame();if(claims.some(a=>a!==caseActor))continue;mouse(x,y,1,0);frame();if(s.field3d30===1)return;mouse(x,y,0,1);frame();}assert.fail('the knob can be pressed again');};
 const drag=dir=>{
  claims.length=0;x+=dir*4;mouse(x,y,1,1);frame();note();
  if(s.field3d30!==1){assert.ok(claims.some(a=>a!==caseActor),'only another sprite under the cursor releases the held knob');released++;mouse(x,y,0,1);frame();press();}
 };
 press();while(x>s.field140)drag(-1);assert.equal(s.field3de4,0);
 scrolled.length=0;shown.clear();note();
 while(x<s.field148)drag(1);
 const pages=Array.from({length:s.field3e40},(_,i)=>i);
 assert.deepEqual([...new Set(scrolled)],pages,'every scroll row, in order, on the way right');
 assert.ok(scrolled.every((v,i)=>i===0||v>=scrolled[i-1]),'the scroll never moves back while dragging right');
 assert.deepEqual([...shown].sort(),[...rows()].sort(),'every Case row is shown');
 scrolled.length=0;
 while(x>s.field140)drag(-1);
 assert.deepEqual([...new Set(scrolled)],pages.slice().reverse(),'every scroll row, in order, on the way left');
 mouse(x,y,0,1);frame();mouse(x,y,0,0);frame();assert.equal(s.field3d30,0);assert.equal(s.field3de4,0);
 context.diagnostic(`rows ${s.field3dcc}, scroll rows ${s.field3e40}, knob released by a pet ${released} times`);
}}));

// Bone, Stick, Milk Bottle and Tug Toy keep EdibleSprite's RunClicksGrabbed 4ec6b0
// and RunClicksDropped 4ec7a0. Real mouse input picks each one up in the Family
// Room, carries it, drops it gently (adjective 10 = 40, cursor link 3358 cleared)
// and throws it (speed above 30: adjective 10 = 3 and a spin drift target).
// Pressing the row it then has in the Case puts a new one on the cursor: Input
// 4e17a0 moves it into the Case's Host, then into the room, and leaving the Case
// Host (ToySprite3D::RemInHostExtraCode 4edbe0) turns it at once (+110 SetXYZRotation
// 47f530, now) to its grabbed X/Y/Z (+31c/+320/+324: 494610 = 0, Milk 49d1c0 = 64,
// Stick 4a3d70 = -96), where Init3D 4ec320 left its resting turn (Z rand%17-8).
test('Bone, Stick, Milk Bottle and Tug Toy are carried, dropped and thrown through EdibleSprite clicks',context=>runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,afterLiveTicks:async live=>{
 const {world,heap,libraries,area}=live,{scene,cursor,frame,mouse,registry,starters,s,cell,press}=await caseWorld(live);
 for(const module of starters.modules.filter(m=>['Bone','Stick','Milk Bottle','Tug Toy'].some(n=>m.container===`Toyz/${n}.toy`))){const path=toyPath(module.container);if(!registry.findPath(2,path,0))registry.getToyLoadInfo(module,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));}
 const center=t=>[(t.execution.field140+t.execution.field148)>>1,(t.execution.field144+t.execution.field14c)>>1];
 const adjective=(t,i)=>t.execution['field'+(0x3ac4+i*4).toString(16)];
 const speed=t=>{const b=heap.bytes(t,0x3bd0,8);return new DataView(b.buffer,b.byteOffset,8).getFloat64(0,true);};
 const turn=t=>['0x350','0x1e0','0x298'].map(k=>[t.fudgers[k].field20,t.fudgers[k].field10]); //X, Y, Z: current and target
 const grabbedZ={bone:0,stick:-96,milk:64,tug:0};
 const kinds={Bone:'bone',Stick:'stick','Milk Bottle':'milk','Tug Toy':'tug'};
 for(const [name,kind] of Object.entries(kinds)){
  const toy=createNativeHostToyInitialization(world).initialize(area,ansi(name),0,{field0:610,field4:380});
  assert.equal(nativeStarterToyKind(toy.execution.field0),kind,name);assert.ok(scene().includes(toy),name);
  for(let i=0;i<30;i++){mouse(100,100,0,0);frame();} //let it land
  // Pick up: press on the toy.
  let [x,y]=center(toy);mouse(x,y,1,0);frame();
  assert.equal(toy.execution.field3c38,cursor,`${name} is held by the cursor`);assert.equal(toy.execution.field3358.fieldc,cursor,`${name} links its holder at 3358 (4ec6b0)`);
  // Carry: small steps with the button held (Shl 2da).
  for(let i=1;i<=6;i++){mouse(x-i*4,y-i*2,1,0);frame();}
  assert.equal(toy.execution.field3c38,cursor,`${name} stays held while carried`);
  const [cx]=center(toy);assert.ok(Math.abs(cx-(x-24))<80,`${name} follows the cursor`);
  // Gentle drop.
  mouse(x-24,y-12,0,1);frame();
  assert.notEqual(toy.execution.field3c38,cursor,`${name} is released`);assert.equal(toy.execution.field3358.fieldc,null,`${name} clears 3358 (4ec7a0)`);
  assert.equal(toy.execution.field3ca0,0);assert.ok(speed(toy)<=30);assert.equal(adjective(toy,10),40,`${name} slow release sets adjective 10 to 40`);
  mouse(x-24,y-12,0,0);for(let i=0;i<10;i++)frame();assert.ok(scene().includes(toy),`${name} stays in the room`);
  // Throw: pick up again and fling it upwards.
  [x,y]=center(toy);mouse(x,y,1,0);frame();assert.equal(toy.execution.field3c38,cursor,`${name} is picked up again`);
  mouse(x,y-50,1,0);frame();mouse(x,y-130,0,1);frame();
  assert.notEqual(toy.execution.field3c38,cursor,`${name} is thrown`);
  assert.ok(speed(toy)>30,`${name} leaves the hand fast (${speed(toy)})`);assert.equal(adjective(toy,10),3,`${name} fast release sets adjective 10 to 3`);
  mouse(x,y-130,0,0);for(let i=0;i<200&&speed(toy)!==0;i++)frame();assert.equal(speed(toy),0,`${name} comes to rest`);assert.ok(scene().includes(toy),`${name} lands in the room`);
  // Put it back: carry it over the open inventory and release (Case Host +14).
  const rows=s.field3dcc;[x,y]=center(toy);mouse(x,y,1,0);frame();assert.equal(toy.execution.field3c38,cursor,`${name} is picked up from where it landed`);
  const [ix,iy]=cell(0);mouse(ix,iy,1,0);frame();mouse(ix,iy,0,1);frame();mouse(ix,iy,0,0);frame();
  assert.ok(!scene().includes(toy),`${name} goes back into the Case`);assert.equal(s.field3dcc,rows+1,`${name} becomes a remembered row`);
  // Take one out of the Case with that row (the wheel over the cells scrolls to it), then put it back.
  const shown=()=>(rows-Math.imul(s.field3dfc,s.field3de4))|0;
  for(let n=0;n<40&&!(shown()>=0&&shown()<s.field3e10);n++){world.nativeMouseWheelDelta=shown()<0?120:-120;mouse(ix,iy,0,0);frame();}
  const row=shown();assert.ok(row>=0&&row<s.field3e10,`the ${name} row is visible`);
  const out=press(row,`Toyz/${name}.toy`);assert.ok(out,`pressing the ${name} row adds one`);assert.equal(out.execution.field3c38,cursor,`the new ${name} is on the cursor`);
  assert.deepEqual(turn(out),[[0,0],[0,0],[grabbedZ[kind],grabbedZ[kind]]],`the ${name} from the Case is turned to its grabbed X/Y/Z`);
  const [rx,ry]=cell(row);mouse(rx,ry,1,0);frame();mouse(rx,ry,0,1);frame();mouse(rx,ry,0,0);frame();
  assert.ok(!scene().includes(out),`the ${name} from the Case goes back in`);assert.equal(s.field3dcc,rows+1);
 }
}}));

// Auto-Rolling Ball (Sprite_Ball_A1, a module-only ToySprite3D): pressing its Case row puts a
// real ball on the cursor; dropped on the floor it propels itself (DoPhysics 10001ae0), turns its
// 3D orientation into the three fudgers every update (100014f0) and plays its roll sounds.
test('Auto-Rolling Ball comes out of the Case and rolls by itself in the Family Room',context=>runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,afterLiveTicks:async live=>{
 const {world,heap,libraries}=live,{scene,cursor,frame,mouse,registry,starters,s,cell,press,rows,timer}=await caseWorld(live);
 for(const module of starters.modules.filter(m=>m.container==='Toyz/Auto-Rolling Ball.toy')){const path=toyPath(module.container);if(!registry.findPath(2,path,0))registry.getToyLoadInfo(module,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));}
 const visible=row=>row-Math.imul(s.field3dfc,s.field3de4),index=visible(rows().indexOf('\\Resource\\Toyz\\Auto-Rolling Ball.toy'));assert.ok(index>=0&&index<s.field3e10);
 const ball=press(index,'Toyz/Auto-Rolling Ball.toy');
 assert.ok(ball,'pressing the row adds an Auto-Rolling Ball');assert.equal(nativeStarterToyKind(ball.execution.field0),'autoroll');
 assert.equal(ball.execution.field3c38,cursor);assert.ok(timer(index)>0);
 // Out of the Case Host (4edbe0) at its grabbed X/Y/Z, ordinals 4418/4421/4425 = 494610 (0); held, its own
 // update (100014f0) leaves the fudgers alone (+21c is the cursor).
 assert.deepEqual(['0x350','0x1e0','0x298'].map(k=>[ball.fudgers[k].field20,ball.fudgers[k].field10]),[[0,0],[0,0],[0,0]],'the ball comes out turned to its grabbed X/Y/Z');
 const data=()=>{const b=heap.bytes(ball);return new DataView(b.buffer,b.byteOffset,b.length);};
 const adjective=i=>ball.execution['field'+(0x3ac4+i*4).toString(16)];
 assert.deepEqual([2,6,7,36].map(adjective),[1,3,9,100]);
 // Carry it clear of the Case and set it down gently.
 for(let i=1;i<=8;i++){mouse(320+i*30,300,1,0);frame();}
 mouse(560,300,0,1);frame();mouse(560,300,0,0);
 assert.notEqual(ball.execution.field3c38,cursor,'the ball is released');
 const centre=()=>[(ball.execution.field140+ball.execution.field148)>>1,(ball.execution.field144+ball.execution.field14c)>>1];
 for(let i=0;i<40&&data().getUint8(0x3d0c);i++)frame();
 assert.equal(data().getUint8(0x3d0c),0,'once landed the ball leaves Alpo physics');
 const start=centre(),fudgers=()=>['0x350','0x1e0','0x298'].map(k=>ball.fudgers[k].field10),before=fudgers();
 let moved=0,maxRamp=0;
 for(let i=0;i<120;i++){frame();const [x,y]=centre();moved=Math.max(moved,Math.abs(x-start[0])+Math.abs(y-start[1]));maxRamp=Math.max(maxRamp,data().getFloat64(0x3ca8,true));}
 assert.ok(moved>40,`the ball rolls on its own (${moved})`);assert.ok(maxRamp>0.5&&maxRamp<=8,'the speed ramp grows to at most 8');
 assert.notDeepEqual(fudgers(),before,'its orientation drives the fudgers');
 const m=Array.from({length:9},(_,i)=>data().getFloat64(0x3cb8+i*8,true));
 for(let r=0;r<3;r++)assert.ok(Math.abs(Math.hypot(m[r*3],m[r*3+1],m[r*3+2])-1)<1e-6,'the orientation stays orthonormal');
 assert.ok(scene().includes(ball));
}}));

// A Hermit Crab in the Case. Sprite_Crab's InitToyResources
// (497730) loads no _Away strip, so +3c60 keeps the ToySprite constructor's 0
// (4eb872), yet its LoadInfo flags (3) let Case Host +14 (4e2560) take it. Pressing
// its row adds the crab to the Case Host first; ToySprite::Added (4ebdb0) refreshes
// (4a7f70) and the Case FixRects (4e26c0) asks every Case child for +2cc
// (4ebbe0), whose GetCommentIndex (435010) reads the missing strip's +148: the
// original's access violation. The port refuses the crab at the Case (petz/world/bugs/original/case-takes-a-hermit-crab-and-crashes.md):
// dropped on it or handed to Case Host +14 it stays in the room, as a balloon does.
// A crab row from an older save still comes out onto the cursor.
test('a Hermit Crab is refused by the Case and an old crab row still comes out onto the cursor',context=>runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,afterLiveTicks:async live=>{
 const {world,heap,libraries,area}=live,{scene,cursor,frame,mouse,registry,starters,s,cell,press,rows,caseActor}=await caseWorld(live);
 // The crab is a ball-module class; route its download cast to the starter factory as production does.
 {const starterFactory=createNativeStarterToyFactory(world,heap),prior=world.castNativeHostToyDownload;world.castNativeHostToyDownload=(value,...rest)=>nativeAdoptionBallKind(value?.execution?.field0)?starterFactory.castDownload(value,...rest):prior(value,...rest);}
 for(const module of starters.modules.filter(m=>m.container==='Toyz/Hermit Crab.toy')){const path=toyPath(module.container);if(!registry.findPath(2,path,0))registry.getToyLoadInfo(module,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));}
 const crab=createNativeHostToyInitialization(world).initialize(area,ansi('Hermit Crab'),0,{field0:320,field4:400});
 assert.equal(nativeAdoptionBallKind(crab.execution.field0),'crab');assert.equal(crab.execution.field3c60,null,'Sprite_Crab has no away strip');
 assert.equal(crab.execution.field39a8&2,2,'its LoadInfo flags would let the Case take it');
 createNativeToyUpdateVirtuals(world)(crab,crab.execution.field0,0x220,cursor,0);
 const count=s.field3dcc,[x,y]=cell(0);mouse(x,y,1,0);frame();mouse(x,y,0,1);frame();mouse(x,y,0,0);frame();
 assert.ok(scene().includes(crab),'the crab dropped on the Case stays in the room');assert.notEqual(crab.execution.field3c38,cursor,'it is released');
 assert.equal(s.field3dcc,count,'no Case row is added');assert.ok(!rows().includes('\\Resource\\Toyz\\Hermit Crab.toy'));
 assert.equal(createNativeCaseHostAdd(world).add(s.field3430,crab,0),0,'Case Host +14 (Cleanup, baskets, holes) refuses it too');assert.ok(scene().includes(crab));
 // An older save's crab row (as the Unlock cheat once added it).
 createNativeCaseHostAdd(world).addToList(caseActor,crab);assert.equal(rows().at(-1),'\\Resource\\Toyz\\Hermit Crab.toy');assert.equal(s.field3dcc,count+1);
 const row=count-Math.imul(s.field3dfc,s.field3de4);assert.ok(row>=0&&row<s.field3e10,'its row is visible');
 const back=press(row,'Toyz/Hermit Crab.toy');
 assert.ok(back,'pressing the Hermit Crab row adds a crab');assert.equal(back.execution.field3c38,cursor,'the crab comes out on the cursor');
 assert.equal(back.execution.field3c60,null);assert.notEqual(back.execution.field3b64,s.field3430,'it leaves the Case Host for the room');
 mouse(480,400,1,0);frame();mouse(480,400,0,1);frame();mouse(480,400,0,0);for(let i=0;i<5;i++)frame();
 assert.ok(scene().includes(back),'the crab dropped in the room stays there');assert.notEqual(back.execution.field3c38,cursor);
 // The row's crab cannot go back in either.
 createNativeToyUpdateVirtuals(world)(back,back.execution.field0,0x220,cursor,0);
 mouse(x,y,1,0);frame();mouse(x,y,0,1);frame();mouse(x,y,0,0);frame();
 assert.ok(scene().includes(back),'the crab from the old row is refused too');assert.equal(s.field3dcc,count+1);
}}));
