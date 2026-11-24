import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {observePlayerInteraction,putOtherPetsAway} from './native-player-interaction-fixture.js';
import {verifyNativeLivePetSave} from './native-live-pet-save-fixture.js';
import {createNativeToyResourcesFromPayload} from '../../web/petz/native-toy-resources.js';
import {createNativeStarterToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeStarterToyFactory} from '../../web/petz/native-starter-toy-factory.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {nativeStarterToyKind} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {createNativePetStateLocomotion} from '../../web/petz/native-pet-state-locomotion.js';
import {createNativeEdibleToyClicks} from '../../web/petz/native-edible-toy-clicks.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';

const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));

// The player takes the Milk Bottle out of the Case with a real press and holds
// it to the pet's mouth. Social awareness (576cd0) offers the held bottle every
// fifth update as event 20 (bottle, cursor); the suckle filter (54ebc0) accepts
// it, Plan 94 brings the pet to the bottle, and State 67 suckles from the hand.
// Only the Shell's mouse fields change; production world updates do the rest.
// The startup fixture's young cat is put out through the Door first: with her in
// the room, idleWithPet toward her (goal 44, Plan 30, allowed once the two know
// each other) took over from the suckle goal and kept the cat walking after her
// for the rest of the offer.
test('original writable male cat suckles from a Milk Bottle taken from the Case and held by hand',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,actor,descriptor,original,s,rect,step,settle,shell,provider,libraries}=owners;
 world.getNativeStarterToyAssetsScratch??=(_actor,size)=>heap.registerStackStorage(new Uint8Array(size).fill(0xa5));world.getNativeEdibleInitializationScratch??=world.getNativeStarterToyAssetsScratch;
 world.getNativeHostToyInitializationScratch??=(_host,n)=>new Uint8Array(n);world.getNativeHostToyLimit??=()=>-1;
 const root=fileURLToPath(new URL('../..',import.meta.url));
 const packet=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});assert.equal(packet.status,0,packet.stderr);
 const starters=await createNativeToyResourcesFromPayload({payload:JSON.parse(packet.stdout),moduleRegistry:provider.moduleRegistry}),factory=createNativeStarterToyFactory(world,heap);
 const platform=createNativeStarterToyModulePlatform({provider:starters,factory,resourceRoot:text(shell.field38)+'\\Resource'});
 for(const name of['loadLibraryA','loadLibraryExA']){const prior=world[name];world[name]=(path,...rest)=>platform.handlesPath(path)?platform.hostServices[name](path,...rest):prior.call(world,path,...rest);}
 for(const name of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[name];world[name]=(module,...rest)=>platform.owns(module)?platform.hostServices[name](module,...rest):prior.call(world,module,...rest);}
 {const prior=world.castNativeHostToyDownload;world.castNativeHostToyDownload=(value,...rest)=>nativeStarterToyKind(value?.execution?.field0)?factory.castDownload(value,...rest):prior.call(world,value,...rest);}
 const registry=createNativeDownloadRegistry(world,heap);
 for(const module of starters.modules.filter(m=>m.container==='Toyz/Milk Bottle.toy')){const path='\\Resource\\Toyz\\Milk Bottle.toy';if(!registry.findPath(2,path,0))registry.getToyLoadInfo(module,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));}
 const manager=world.global66a810,scene=()=>heap.pointerWords(manager.field4c).slice(0,manager.field50);
 const caseActor=scene().find(a=>a?.execution?.field0===NATIVE_CASE_TABLES.root),c=caseActor.execution;
 const rows=()=>Array.from({length:c.field3dcc},(_,i)=>text(nativeLoadInfoRows(c.field3dc8)[i].backing.subarray(0x202,0x202+260)));
 const cell=index=>{const b=heap.bytes(c.field3e0c,index*16,16),d=new DataView(b.buffer,b.byteOffset,16);return{x:(d.getInt32(0,true)+d.getInt32(8,true))>>1,y:(d.getInt32(4,true)+d.getInt32(12,true))>>1};};
 const centre=t=>({x:(t.execution.field140+t.execution.field148)>>1,y:(t.execution.field144+t.execution.field14c)>>1});
 settle(300);const away=putOtherPetsAway(owners);settle(300);
 // The Milk Bottle is not a Case default. A bottle in the room (Host::InitFillToyz,
 // as a starter toy brought home) is picked up and put into the Case with real
 // input, which remembers it as a new row (Case Host +14); that row then gives
 // the player a fresh bottle on the cursor.
 const r0=rect(),placed=createNativeHostToyInitialization(world).initialize(world.global66a820,Uint8Array.from([...'Milk Bottle'].map(ch=>ch.charCodeAt(0)).concat(0)),0,{field0:(r0.left+r0.right)/2>400?150:610,field4:380});
 assert.equal(nativeStarterToyKind(placed.execution.field0),'milk');
 for(let i=0;i<30;i++)step(`land${i}`,{x:100,y:100},{});
 let point=centre(placed);step('grab',point,{left:true});assert.ok(world.global66a088.fieldc===placed,'the cursor picks up the room bottle: '+JSON.stringify({point,pet:rect()}));
 const count=c.field3dcc,inventory=cell(0);
 for(let i=1;i<=12;i++){point={x:point.x+Math.trunc((inventory.x-point.x)/(13-i)),y:point.y+Math.trunc((inventory.y-point.y)/(13-i))};step(`carry${i}`,point,{left:true});}
 step('store',inventory,{});
 assert.ok(!scene().includes(placed),'the bottle goes into the Case');assert.equal(rows().at(-1),'\\Resource\\Toyz\\Milk Bottle.toy','the Case remembers the Milk Bottle');
 const index=count-Math.imul(c.field3dfc,c.field3de4);assert.ok(index>=0&&index<c.field3e10,'the new row is visible');
 const listening=()=>{const d=createNativePetStateLocomotion(world).invoke(actor,s.field0,0x908);return d===null||d===0||d.flag17===0;};
 for(let wait=0;wait<900&&!listening();wait++)step(`listen${wait}`,rect(),{});
 assert.ok(listening(),'the pet runs a goal that listens to the player');
 const present=new Set(scene());point=cell(index);step('hover',point,{});step('take',point,{left:true});
 const bottle=scene().find(a=>!present.has(a)&&nativeStarterToyKind(a?.execution?.field0)==='milk');
 assert.ok(bottle,'the Case press brings a Milk Bottle into the room');assert.equal(world.global66a088.fieldc,bottle,'the cursor holds the bottle');
 const b=bottle.execution,edible=createNativeEdibleToyClicks(world,createNativeToyUpdateVirtuals(world));
 // Hold the bottle in front of the pet's head, moving the mouse in small steps,
 // then keep it at the pet's mouth while she suckles.
 const cursor=world.global66a338,traits=nativePetzInfoTraits(s.field4b64.field9b0.field0),fullBefore=traits[1].field4;
 const goals=new Set(),states=new Set(),visits=[];let targeted=-1,suckled=-1,drinking=-1,sucking=0,tick=0,visit=null;
 // The bottle is held, and let go, clear of the Case: State 67 puts a let-go bottle in her mouth through
 // AttachSprite (4b6c90), which refuses a sprite in the Case's Host (+358) or on the other side of the Case than
 // the pet (+354, the Case as a shelf), and a toy let go over the open Case goes back into it. The hand leads her
 // right of the Case by her own width (as the spray rig keeps its bottle right of it), stays still only while she
 // suckles there, and lets go only there.
 const view=typeof shell.field2ac==='object'?shell.field2ac.right:shell.field2b4,clearOfCase=()=>rect().left>c.field148;
 const head=()=>{const r=rect(),facing=createNativePetStateLocomotion(world).invoke(actor,s.field0,0x374,actor)>0,clear=Math.min(c.field148+45+(r.right-r.left),view-40);return{x:Math.max(facing?r.right-10:r.left+10,clear),y:r.top+30};};
 const observe=label=>{
  const state=actor.stateMachine.field4;states.add(state);
  for(const g of s.field3d50.field14)if(g.field4>0){goals.add(g.field4);if(g.field40.field4===94&&g.field14===bottle&&g.field24===cursor&&targeted<0)targeted=tick;}
  if(state===67||state===68){if(suckled<0&&state===67)suckled=tick;if(state===67)sucking++;if(!visit||visit.state!==state)visits.push(visit={state,from:label,hands:[]});if(state===67)visit.hands.push(edible.handDistance(bottle,actor));visit.completed=s.field4b68;}
  else if(visit){visit.to=label;visit.next=state;visit.goals=s.field3d50.field14.filter(g=>g.field4>0).map(g=>`${g.field4}/${g.field40.field4}`);visit.hands=visit.hands.filter((_,i,all)=>i%20===0||i===all.length-1);visit=null;}
  if(b.field3ca0===actor&&drinking<0)drinking=tick;
 };
 const limit=Number(process.env.PETZ_SUCKLE_UPDATES??1500),hold=Number(process.env.PETZ_SUCKLE_HOLD??150);
 for(;tick<limit;tick++){
  const want=actor.stateMachine.field4===67&&edible.handDistance(bottle,actor)<=40&&clearOfCase()?point:head();
  point={x:point.x+Math.max(-12,Math.min(12,want.x-point.x)),y:point.y+Math.max(-12,Math.min(12,want.y-point.y))};
  step(`offer${tick}`,point,{left:true});
  observe(`offer${tick}`);
  if(world.global66a088.fieldc!==bottle)break;
  if(sucking>=hold&&actor.stateMachine.field4===67&&clearOfCase())break;
 }
 const offered={targeted,suckled,drinking,sucking,fullness:traits[1].field4};
 // The suckle filter accepts only event 20 with the cursor as second target, which
 // social awareness posts for the sprite in the hand: these goal targets come from it.
 assert.ok(targeted>=0,'the suckle goal runs Plan 94 with the bottle and the cursor as its targets');
 assert.ok(suckled>=0,'the pet enters State 67 (suckle) at the hand-held bottle');
 assert.ok(drinking>=0,'State 67 stores the pet at the bottle (3ca0), so the held update aligns it to the pet');
 assert.equal(actor.stateMachine.field4,67,'still suckling when the player lets go');
 // Let go mid-suckle: a cat takes the bottle in her mouth (+394) and goes on in State 68.
 step('release',point,{});observe('release');let mouth=-1,kept=-1;
 for(let n=0;n<200&&mouth<0;n++){step(`alone${n}`,point,{});observe(`alone${n}`);if(actor.stateMachine.field4===68&&b.field3c38===actor)mouth=n;}
 for(let n=0;n<Number(process.env.PETZ_SUCKLE_ALONE??100)&&actor.stateMachine.field4===68;n++){step(`drink${n}`,point,{});observe(`drink${n}`);kept=n;}
 const alone={mouth,kept,state:actor.stateMachine.field4,holder:b.field3c38===actor?'pet':b.field3c38===cursor?'cursor':b.field3c38===null||b.field3c38===0?'none':'other',release:point,caseRight:c.field148};
 // Take the bottle back from her: State 68 sees the cursor holding it (+330) and ends with 4.
 let back=-1;if(actor.stateMachine.field4===68){const c=centre(bottle);step('retake',c,{left:true});observe('retake');for(let n=0;n<10&&back<0;n++){step(`back${n}`,c,{left:true});observe(`back${n}`);if(actor.stateMachine.field4!==68)back=n;}step('drop',c,{});observe('drop');}
 for(let n=0;n<30;n++){step(`after${n}`,point,{});observe(`after${n}`);}
 context.diagnostic(JSON.stringify({away,offered,alone,back,visits,goals:[...goals],states:[...states],fullness:[fullBefore,traits[1].field4]}));
 assert.ok(mouth>=0,'released mid-suckle, the cat holds the bottle in her mouth in State 68');
 assert.ok(back>=0,'taking the bottle back with the cursor ends State 68');
 assert.ok(traits[1].field4>fullBefore,'the milk raises the fullness trait (Pet +4d8 on every tenth suckle)');
 assert.ok(b.field3ca0===0||b.field3ca0===null,'the bottle has no drinking pet afterwards');
 assert.equal(verifyNativeLivePetSave({world,heap,actor,descriptor,original,assert}).reloaded,true);
 return{commitNativeWrite:async intent=>{assert.equal(intent.kind,'write');assert.equal(intent.relativePath,`\\Adopted Petz\\${BUILT_PETS.maleCat.name}.pet`);}};
// The test male cat at age 20.
},{familyMode:2,primaryPet:{...BUILT_PETS.maleCat,age:20}}));
