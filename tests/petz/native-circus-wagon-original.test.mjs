import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeCircusWagonShelves} from '../../web/petz/native-circus-wagon-shelves.js';
import {createNativeToyResourcesFromPayload} from '../../web/petz/native-toy-resources.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../../web/petz/native-family-room-toy-resources.js';
import {createNativeStarterToyFactory} from '../../web/petz/native-starter-toy-factory.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeStarterToyModulePlatform,createNativeFamilyRoomToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {nativeStarterToyKind} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeOptionWriting} from '../../web/petz/native-option-writing.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {createNativeCoalBag} from '../../web/petz/native-coal-bag.js';
import {createNativeSpriteTreatBox} from '../../web/petz/native-sprite-treat-box.js';
import {createNativeSpriteBask} from '../../web/petz/native-sprite-bask.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
const module={container:'Area/Circus.env',sha256:'3e38b03c3bc5c99e71a8027bbc93da3d1759b0eeafd5387427b52cfdcd632768'};
const text=b=>String.fromCharCode(...b).split('\0')[0];
// Candidate catalog is supplied only by the test-process loader/PYTHONPATH.
// Actual native first fill, films, fixed-slot placement, save/load and teardown;
// this is a component in a real Family world, not public Circus entry.
test('original Circus Wagon fills five real toys, saves, reloads and retires complete owners',context=>runSavedPetWorldOriginal(false,context,{tickCount:55,afterLiveTicks:async({world,heap,shell,provider,libraries,source,area})=>{
 const frameBaseline=heap.stackDiagnostics().frames;
 world.getNativeStarterToyAssetsScratch=(_a,n)=>new Uint8Array(n).fill(0xa5);
 world.getNativeHostToyInitializationScratch=(_a,n)=>new Uint8Array(n).fill(0xa5);
 const stackNames=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
 for(const n of [...stackNames,'CircusWagon','Stool','Confetti'])world['getNative'+n+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
 for(const n of ['HostLoad','AreaLedge'])world['getNative'+n+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);
 const packet=spawnSync('.venv/Scripts/python.exe',['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{encoding:'utf8',maxBuffer:32*1024*1024});assert.equal(packet.status,0,packet.stderr);
 const resourceRoot=text(shell.field38)+'\\Resource',starters=await createNativeToyResourcesFromPayload({payload:JSON.parse(packet.stdout),moduleRegistry:provider.moduleRegistry}),family=await createNativeFamilyRoomToyResourcesFromPayload({payload:source.toys,moduleRegistry:provider.moduleRegistry}),sf=createNativeStarterToyFactory(world,heap),ff=createNativeFamilyRoomToyFactory(world,heap);
 const platforms=[createNativeStarterToyModulePlatform({provider:starters,factory:sf,resourceRoot}),createNativeFamilyRoomToyModulePlatform({provider:family,factory:ff,resourceRoot})];
 for(const name of ['loadLibraryA','loadLibraryExA']){const prior=world[name];world[name]=(path,...rest)=>{const p=platforms.find(p=>p.handlesPath(path));return p?p.hostServices[name](path,...rest):prior.call(world,path,...rest);};}
 for(const name of ['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[name];world[name]=(m,...rest)=>{const p=platforms.find(p=>p.owns(m));return p?p.hostServices[name](m,...rest):prior.call(world,m,...rest);};}
 world.castNativeHostToyDownload=(value,...rest)=>(nativeStarterToyKind(value?.execution?.field0)||nativeAdoptionBallKind(value?.execution?.field0))?sf.castDownload(value,...rest):ff.castDownload(value,...rest);
 const registry=createNativeDownloadRegistry(world,heap),names=['Gold Hoop','Short Stool','Red And Yellow Circus Ball','Confetti Ball','Coal Bag','Fish Treat Box','Nest Bed'];
 for(const name of names){const container='Toyz/'+name+'.toy',path='\\Resource\\'+container.replaceAll('/','\\'),starter=starters.modules.find(m=>m.container===container),room=family.modules.find(m=>m.container===container);assert.ok(starter||room,container);if(registry.findPath(2,path,0))continue;if(starter)registry.getToyLoadInfo(starter,path,libraries.clone(createBorrowedNativeResourceLibrary([starter])));else ff.invokeExport(room,ff.getProcAddress(room,'GetLoadInfo'),registry.toyVector,2,path,libraries.clone(createBorrowedNativeResourceLibrary([room])));}
 // Replace the minimal startup fixture's scalar Map adapter with the actual registry/LKV owner.
 world.readNativeHostOption=(_a,key,cell,size,type,zero)=>{const bytes=new Uint8Array(4),d=new DataView(bytes.buffer);d.setInt32(0,cell.field0,true);const result=createNativeOptionStorage(world).read(world.global6658d0,key,bytes,size,type,zero);cell.field0=d.getInt32(0,true);return result;};
 world.writeNativeHostOption=(_a,key,cell,size,type)=>{const bytes=new Uint8Array(4);new DataView(bytes.buffer).setInt32(0,cell.field0,true);return createNativeOptionWriting(world).write(world.global6658d0,key,bytes,size,type);};
 const api=createNativeCircusWagonShelves(world),make=()=>{const a=api.construct(world.allocateNativePetConstruction(0x3cac),module);api.initialize(a,3000,{field0:682,field4:130,field8:898,fieldc:230},'Circus_Shelves A',null,4,2);return a;},children=a=>heap.pointerWords(a.execution.field3430.field110).slice(0,8),inspect=a=>children(a).map(c=>c?c.execution.field0.module.container:null);
 const readyShell=new Proxy(shell,{get(o,k){if(k==='flag2c'||k==='flag2d'||k==='field30')return 1;return Reflect.get(o,k);}}),teardownWorld=new Proxy(world,{get(o,k){if(k==='getShlGlobals')return()=>readyShell;const v=Reflect.get(o,k);return typeof v==='function'?v.bind(world):v;}}),shutdown=createNativeCircusWagonShelves(teardownWorld);
 // Explicit ready/shutdown platform context for native Host persistence. The live
 // pet's biology, native RNG, membership and all option backends remain unchanged.
 const first=make();assert.deepEqual(inspect(first),[null,null,'Toyz/Gold Hoop.toy','Toyz/Confetti Ball.toy','Toyz/Confetti Ball.toy','Toyz/Short Stool.toy','Toyz/Red And Yellow Circus Ball.toy',null]);api.fixRects(first,1);const stock=children(first).filter(Boolean);for(const c of stock)assert.ok(c.execution.field148>c.execution.field140);context.diagnostic(JSON.stringify({phase:'first-fill',slots:inspect(first),id:first.execution.field3694}));
 // Real nested container routes: no child virtual/admission override is installed.
 const members=a=>{const h=a.execution.field3430;return h.field110?heap.pointerWords(h.field110).slice(0,h.field114).filter(Boolean):[];};
 const membership=createNativeSceneMembership(world),containers=[];
 for(const[name,slot]of[['Coal Bag',0],['Fish Treat Box',1],['Nest Bed',7]]){const box=api.fillToy(first.execution.field3430,name,0,slot);assert.ok(box,name);containers.push(box);}api.fixRects(first,1);
 for(const box of containers.slice(0,2)){
  const child=members(box)[0];assert.ok(child,box.execution.field0.module.container);
  const previousCount=members(box).length;
  membership.moveToArea(world.global66a810,child,area,-1);
  assert.notEqual(child.execution.field3b64,box.execution.field3430);
  context.diagnostic(JSON.stringify({phase:'nested-match-fields',module:box.execution.field0.module.container,childMatch:child.execution.field3670,containerMatch:box.execution.field3674,containerType:box.execution.field3acc,childType:child.execution.field3acc}));
  if(child.execution.field3670===-1){assert.equal(api.moveInside(first.execution.field3430,child,null),0,'a full shelf does not invent compatible stacking metadata');const containerApi=box.execution.field0.module.container==='Toyz/Coal Bag.toy'?createNativeCoalBag(world):createNativeSpriteTreatBox(world);assert.equal(containerApi.moveInside(box,child,0),1);}else assert.equal(api.moveInside(first.execution.field3430,child,null),1);
  assert.equal(child.execution.field3b64,box.execution.field3430);
  assert.ok(members(box).includes(child));
  assert.ok(members(box).length>=previousCount,'native empty-container removal may replenish before return');
 }
 const basket=containers[2],hoop=stock.find(a=>a.execution.field0.module.container==='Toyz/Gold Hoop.toy');
 assert.equal(createNativeSpriteBask(world).moveInside(basket,hoop,null),1);
 assert.equal(hoop.execution.field3b64,basket.execution.field3430);
 membership.moveToArea(world.global66a810,basket,area,-1);
 assert.equal(api.moveInside(first.execution.field3430,basket,null),1);
 assert.equal(members(basket).length,0,'native PutStuffInShelf ejects basket contents');
 assert.notEqual(hoop.execution.field3b64,basket.execution.field3430);
 const containerState=containers.map(a=>({module:a.execution.field0.module.container,children:members(a).map(c=>({module:c.execution.field0.module.container,saveable:c.execution.flag366a}))}));
 context.diagnostic(JSON.stringify({phase:'nested-native-admission',containers:containerState,hoopParent:heap.token(hoop.execution.field3b64)}));
 const before=children(first).filter(Boolean),nestedBefore=containers.flatMap(members),expected=inspect(first).filter(Boolean).sort();
 shutdown.deleteActor(first);for(const c of [...before,...nestedBefore])assert.throws(()=>heap.bytes(c));
 const second=make();assert.deepEqual(inspect(second).filter(Boolean).sort(),expected);api.fixRects(second,1);for(const saved of containerState){const box=children(second).find(a=>a?.execution.field0.module.container===saved.module);assert.ok(box,saved.module);const current=members(box);if(saved.module==='Toyz/Nest Bed.toy')assert.equal(current.length,0);else{assert.ok(saved.children.every(c=>c.saveable===0),'undecorated dispensed contents are not saved');assert.equal(current.length,1,'native initialization replenishes one fresh child');assert.ok(current.every(c=>c.execution.field0.module.container===saved.module&&c.execution.field3b64===box.execution.field3430));}context.diagnostic(JSON.stringify({phase:'nested-native-restored',module:saved.module,count:current.length}));}context.diagnostic(JSON.stringify({phase:'restored',slots:inspect(second),id:second.execution.field3694}));const restored=children(second).filter(Boolean),restoredNested=restored.flatMap(members);// Ordinary live deletion queues child retirement; source does not free them here.
 api.deleteActor(second);for(const c of restored){assert.equal(c.execution.flag1c8,1);assert.doesNotThrow(()=>heap.bytes(c));createNativeActorDeletion(world).invoke(c,c.execution.field0,0,1);assert.throws(()=>heap.bytes(c));}for(const c of restoredNested){assert.equal(c.execution.flag1c8,1);createNativeActorDeletion(world).invoke(c,c.execution.field0,0,1);assert.throws(()=>heap.bytes(c));}assert.equal(heap.stackDiagnostics().frames,frameBaseline);
}}));
