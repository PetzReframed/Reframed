import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeEnchantedBoxResourcesFromPayload} from '../../web/petz/native-enchanted-box-resources.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY} from '../../web/petz/native-enchanted-box-resource-inventory.js';
import {createNativeEnchantedBoxFactory} from '../../web/petz/native-enchanted-box-factory.js';
import {isNativeEnchantedBoxTable,isNativeHauntedBoxTable} from '../../web/petz/native-enchanted-box-construction.js';
import {createNativeToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativeModuleUnloading} from '../../web/petz/native-module-unloading.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';

// Taking the Enchanted Box and the Haunted Box out of the Case and putting them back, in the saved
// Family Room world. Pressing a Case row (Case input 4e1a5b, DownloadInfo::Load 463600) casts the
// box's XDownload to ToySprite (its XDownload is its ToySprite, native-enchanted-box-factory.js), then
// calls +2d8 InitToy 4eb890, +220 SetHolder 4a86e0 (the cursor) and +2a8 PlayFoleySound 4a8ce0;
// both classes hold these imported bodies. A box released over the open inventory becomes a Case row first.
const productionStackNames=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
for(const container of ['Toyz/Enchanted Box.toy','Toyz/Haunted Box.toy'])
 test(`the ${container.slice(5,-4)} goes into the Case, comes back out on the cursor and drops in the room`,context=>runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,afterLiveTicks:async({world,heap,shell,provider,libraries,area})=>{
  for(const name of [...productionStackNames,'EnchantedBoxBehavior','EnchantedBoxConstruction','EnchantedBoxDestruction','EnchantedBoxDrawing','EnchantedBoxInitialization','EnchantedBoxPhase','EnchantedBoxProperties','HauntedBoxGhost','HauntedBox'])world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5); //as browser-native-application.js supplies them
  world.getNativeStarterToyAssetsScratch??=(_actor,size)=>heap.registerStackStorage(new Uint8Array(size).fill(0xa5));world.getNativeHostToyInitializationScratch??=(_host,size)=>new Uint8Array(size);world.getNativeHostToyLimit??=()=>-1;
  const root=fileURLToPath(new URL('../..',import.meta.url));
  const packet=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_enchanted_box_resources import native_enchanted_box_resource_packet;print(json.dumps(native_enchanted_box_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:64*1024*1024});assert.equal(packet.status,0,packet.stderr);
  const boxes=await createNativeEnchantedBoxResourcesFromPayload({payload:JSON.parse(packet.stdout),moduleRegistry:provider.moduleRegistry}),factory=createNativeEnchantedBoxFactory(world,heap);
  world.castNativeHostToyDownload=factory.castDownload; //chains to the factories already installed
  const platform=createNativeToyModulePlatform({provider:boxes,factory,resourceRoot:text(shell.field38)+'\\Resource'},NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY);
  for(const name of['loadLibraryA','loadLibraryExA']){const prior=world[name];world[name]=(path,...rest)=>platform.handlesPath(path)?platform.hostServices[name](path,...rest):prior.call(world,path,...rest);}
  for(const name of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[name];world[name]=(module,...rest)=>platform.owns(module)?platform.hostServices[name](module,...rest):prior.call(world,module,...rest);}
  const registry=createNativeDownloadRegistry(world,heap),module=boxes.modules.find(m=>m.container===container),path='\\Resource\\'+container.replaceAll('/','\\');
  if(!registry.findPath(2,path,0))factory.invokeExport(module,factory.getProcAddress(module,'GetLoadInfo'),registry.toyVector,2,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));
  const manager=world.global66a810,scene=()=>heap.pointerWords(manager.field4c).slice(0,manager.field50);
  const caseActor=scene().find(a=>a?.execution?.field0===NATIVE_CASE_TABLES.root),s=caseActor.execution,cursor=world.global66a338;
  const rows=()=>Array.from({length:s.field3dcc},(_,i)=>text(nativeLoadInfoRows(s.field3dc8)[i].backing.subarray(0x202,0x202+260)));
  const update=createNativeWorldUpdate(shell,world),frame=()=>{const task=update.updateTask();let step=task.next();while(!step.done)step=task.next(true);};
  const mouse=(x,y,down,up)=>{const sh=world.getShlGlobals();sh.field300=sh.field2f8;sh.field304=sh.field2fc;sh.field2f8=x;sh.field2fc=y;sh.flag2da=down;sh.flag2db=up;};
  const cell=index=>{const b=heap.bytes(s.field3e0c,index*16,16),d=new DataView(b.buffer,b.byteOffset,16);return[(d.getInt32(0,true)+d.getInt32(8,true))>>1,(d.getInt32(4,true)+d.getInt32(12,true))>>1];};
  assert.equal(s.field3c60,1,'the saved world has the inventory open');
  // A box placed in the room, dragged by the hand and released over the open inventory becomes a new row.
  const ansi=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0)),count=s.field3dcc;
  const placed=createNativeHostToyInitialization(world).initialize(area,ansi(container.slice(5,-4)),0,{field0:320,field4:400});assert.ok(isNativeEnchantedBoxTable(placed.execution.field0));
  for(let i=0;i<20;i++)frame(); //it settles on the floor; the Enchanted Box's RunClicks 100021f0 takes no input for 15 updates (+3ccc)
  const p=placed.execution,px=(p.field140+p.field148)>>1,py=(p.field144+p.field14c)>>1,[x,y]=cell(0);
  mouse(px,py,1,0);frame();for(let i=1;i<=6;i++){mouse(px+((x-px)*i/6|0),py+((y-py)*i/6|0),1,0);frame();} //press the box and drag it to the inventory
  assert.equal(p.field3c38,cursor,'the dragged box is on the cursor');
  mouse(x,y,0,1);frame();mouse(x,y,0,0);frame();createNativeModuleUnloading(world).flush();
  assert.ok(!scene().includes(placed),'the box goes into the Case');assert.equal(s.field3dcc,count+1);assert.equal(rows().at(-1),path);
  // Out again: press its row (scrolled into view through the Case's scroll row +3de4; +3dfc is the rows per page).
  s.field3de4=Math.trunc(count/s.field3dfc);frame();const index=count-Math.imul(s.field3dfc,s.field3de4);assert.ok(index>=0&&index<s.field3e10,{count,index});
  for(let i=0;i<20;i++)frame(); //the row's cool-down timer
  const present=new Set(scene()),[rx,ry]=cell(index);mouse(rx,ry,1,0);frame();
  const box=scene().find(a=>!present.has(a)&&a?.execution?.field0?.module?.container===container);
  assert.ok(box,'pressing the row adds the box to the Family Room');assert.ok(isNativeEnchantedBoxTable(box.execution.field0));
  assert.equal(isNativeHauntedBoxTable(box.execution.field0),container==='Toyz/Haunted Box.toy');assert.equal(box.execution.field3c38,cursor,'the box is on the cursor');
  for(let i=0;i<3;i++){mouse(480+i*4,400,1,0);frame();}
  mouse(480,400,0,1);frame();mouse(480,400,0,0);for(let i=0;i<5;i++)frame();
  assert.ok(scene().includes(box),'the box dropped in the room stays there');assert.notEqual(box.execution.field3c38,cursor);
 }}));
