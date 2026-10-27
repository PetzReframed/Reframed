import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-original.test.mjs';
import {createNativeToyResourcesFromPayload} from '../web/native-toy-resources.js';
import {createNativeStarterToyModulePlatform,createNativeFamilyRoomToyModulePlatform} from '../web/native-starter-toy-module-platform.js';
import {createNativeStarterToyFactory} from '../web/native-starter-toy-factory.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../web/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../web/native-family-room-toy-factory.js';
import {createNativeDownloadRegistry} from '../web/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../web/native-resource-library.js';
import {NATIVE_CASE_TABLES} from '../web/native-case-construction.js';
import {nativeLoadInfoRows} from '../web/native-breed-load-info.js';
import {nativeAdoptionBallKind} from '../web/native-adoption-ball-construction.js';
import {nativeFamilyRoomToyKind} from '../web/native-family-room-toy-construction.js';
import {createNativeWorldUpdate} from '../web/native-world-update.js';
import {createNativeHostToyInitialization} from '../web/native-host-toy-initialization.js';
import {createNativeToyUpdateVirtuals} from '../web/native-toy-update-virtuals.js';
import {createNativeOptionStorage} from '../web/native-option-storage.js';
import {createNativeModuleUnloading} from '../web/native-module-unloading.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';

const productionStackNames=[...readFileSync(new URL('../web/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
const ansi=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));
const toyPath=container=>'\\Resource\\'+container.replaceAll('/','\\');

// Case inventory in the saved Family Room world. Pressing a Case row
// (Input4e17a0 → DownloadInfo::Load463600) puts a real toy into the room on
// the cursor; releasing a held toy over the open inventory runs Case Host +14
// (4e2560) through Alpo input4a7451, which remembers an unlisted toy in the
// "Case ListSize"/"Case NameInfo" options.
test('Case inventory places Jingle Ball and a food bowl in the Family Room and takes them back',context=>runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,afterLiveTicks:async({world,heap,shell,provider,libraries,source,area})=>{
 for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
 world.getNativeStarterToyAssetsScratch??=(_actor,size)=>heap.registerStackStorage(new Uint8Array(size).fill(0xa5));world.getNativeEdibleInitializationScratch??=world.getNativeStarterToyAssetsScratch;
 world.getNativeHostToyInitializationScratch??=(_host,size)=>new Uint8Array(size);world.getNativeHostToyLimit??=()=>-1;
 const root=fileURLToPath(new URL('..',import.meta.url));
 const packet=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from petz.import_assets import load_project_assets;from petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});assert.equal(packet.status,0,packet.stderr);
 // Production lists the toy platforms ahead of the Case thumbnail platform; the
 // saved-pet world replaces module services after startup, so chain them again.
 const resourceRoot=text(shell.field38)+'\\Resource',starters=await createNativeToyResourcesFromPayload({payload:JSON.parse(packet.stdout),moduleRegistry:provider.moduleRegistry}),family=await createNativeFamilyRoomToyResourcesFromPayload({payload:source.toys,moduleRegistry:provider.moduleRegistry});
 const starterFactory=createNativeStarterToyFactory(world,heap),familyFactory=createNativeFamilyRoomToyFactory(world,heap);
 const platforms=[createNativeStarterToyModulePlatform({provider:starters,factory:starterFactory,resourceRoot}),createNativeFamilyRoomToyModulePlatform({provider:family,factory:familyFactory,resourceRoot})];
 for(const name of['loadLibraryA','loadLibraryExA']){const prior=world[name];world[name]=(path,...rest)=>{const p=platforms.find(p=>p.handlesPath(path));return p?p.hostServices[name](path,...rest):prior.call(world,path,...rest);};}
 for(const name of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[name];world[name]=(module,...rest)=>{const p=platforms.find(p=>p.owns(module));return p?p.hostServices[name](module,...rest):prior.call(world,module,...rest);};}
 world.castNativeHostToyDownload=familyFactory.castDownload;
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
 // Music Box is a Case default whose toy class the port does not build: its
 // Case module offers only GetLoadInfo/GetFilmstrip, so the press loads nothing.
 const inert=visible(rows().indexOf('\\Resource\\Toyz\\Music Box.toy')),known=scene().length;
 assert.equal(press(inert,'Toyz/Music Box.toy'),undefined);assert.equal(scene().length,known);assert.equal(timer(inert),0);
}}));
