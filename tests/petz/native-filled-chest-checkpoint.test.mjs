import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {createNativeFamilyRoomPictureFrame} from '../../web/petz/native-family-room-picture-frame.js';
import {createNativeWildWestPoster} from '../../web/petz/native-wild-west-poster.js';
import {nativeWildWestAreaTables,NATIVE_WILD_WEST_MODULE_SHA256} from '../../web/petz/native-wild-west-area-construction.js';
import {nativeFantasyCastleTables,NATIVE_FANTASY_CASTLE_MODULE_SHA256} from '../../web/petz/native-fantasy-castle-construction.js';
import {nativeArabiaTables,NATIVE_ARABIA_MODULE_SHA256} from '../../web/petz/native-arabia-construction.js';
import {createNativeSouthSeasConstruction,nativeSouthSeasTables,NATIVE_SOUTH_SEAS_MODULE_SHA256} from '../../web/petz/native-south-seas-construction.js';
import {nativeSalonTables,NATIVE_SALON_MODULE_SHA256} from '../../web/petz/native-salon-construction.js';
import {nativeBeachTables,NATIVE_BEACH_MODULE_SHA256} from '../../web/petz/native-beach-construction.js';
import {createNativeSnowSceneProps} from '../../web/petz/native-snow-scene-props.js';
import {createNativeCircusProps} from '../../web/petz/native-circus-props.js';
import {createNativeCircusPump} from '../../web/petz/native-circus-pump.js';
import {createNativeCircusWagonShelves} from '../../web/petz/native-circus-wagon-shelves.js';
import {NATIVE_CIRCUS_MODULE_SHA256} from '../../web/petz/native-circus-area-construction.js';
import {NATIVE_SNOW_SCENE_MODULE_SHA256} from '../../web/petz/native-snow-scene-construction.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserWorldCheckpoint} from '../../web/petz/browser-world-checkpoint.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaStorage,NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {createNativeOberonStorage} from '../../web/petz/native-oberon-construction.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeOptionWriting} from '../../web/petz/native-option-writing.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createBrowserOptionFilePlatform} from '../../web/petz/browser-option-file-platform.js';
import {NATIVE_SPECIAL_AREA_TABLES} from '../../web/petz/native-special-area-construction.js';
import {createBrowserOptionCheckpoint} from '../../web/petz/browser-option-checkpoint.js';
import {createNativeCoal} from '../../web/petz/native-coal.js';
import {createNativeCarrotSeed} from '../../web/petz/native-carrot-seed.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createNativeAreaActivation} from '../../web/petz/native-area-activation.js';
import {createNativeSnowSceneLifecycle} from '../../web/petz/native-snow-scene-lifecycle.js';
import {createNativeApplicationCleanup} from '../../web/petz/native-application-cleanup.js';


import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {createNativeSouthSeasLifecycle} from '../../web/petz/native-south-seas-lifecycle.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeHostObjectSaving} from '../../web/petz/native-host-object-saving.js';
const ansi=s=>new TextEncoder().encode(s+'\0');
function fixture({checkpoint=false,buttonDown,toyNames}={}){
 const stored=new Map(),durable={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,String(v)),removeItem:k=>stored.delete(k)},journal=checkpoint?createBrowserOptionCheckpoint({storage:durable,namespace:'checkpoint'}):null,storage=journal?.storage??durable,heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=createBrowserOptionPlatform({storage,namespace:'checkpoint'}),files=createBrowserOptionFilePlatform({storage,namespace:'checkpoint-files',keysDirectory:'C:\\Petz\\Resource\\Keys'});
 const shell={flag2c:1,flag2d:1,field30:1,field38:'C:\\Petz',flag2da:0,flag2d0:0},ssv={flag10:0},path=new Uint8Array(260);
 const world={...heap.hostServices,...platform.hostServices,...files.hostServices,getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:ssv}),getNativeHostSaveStackBytes:n=>new Uint8Array(n),getNativeModulePathBuffer:()=>path,nextRandom:()=>0};
 createNativeSharedWorldRouting(world,heap).install();
 const options=createNativeOptionStorage(world);world.global6658d0=options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));world.global66a810=manager;world.global66a088={fieldc:null};world.global66a098={fieldc:null};world.global66a338=null;
 const room=name=>{const a=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xaf4));a.field0=NATIVE_AREA_TABLES.root;a.flag8=1;a.flag109=0;a.field9.set(ansi(name));a.field110=null;a.field114=0;return a;};
 const area=room('Family Room'),unvisited=room('Unvisited');unvisited.flag8=0;manager.field34=[{fieldc:area},{fieldc:unvisited},{fieldc:area}];manager.field38=3;manager.field4.fieldc=area;manager.field14.fieldc=area;
 function actor(id){const name=id===100?'Treasure Chest':id===101?'Jingle Ball':'Blue Dog Brush',chest=id===100,ball=id===101,module=(ball?NATIVE_TOY_RESOURCE_INVENTORY:NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY).find(x=>x.container==='Toyz/'+name+'.toy');assert.ok(module,name);const raw=world.allocateNativePetConstruction(chest?0x3c8c:ball?0x3c7c:0x3c74),a=ball?createNativeAdoptionBallConstruction(world).construct(raw,'star',module):createNativeFamilyRoomToyConstruction(world).construct(raw,module),s=a.execution;s.field3896.fill(0);s.field3896.set(ansi('\\Resource\\Toyz\\'+name+'.toy'));s.field3696.fill(0);s.field3696.set(ansi(name));s.field399c=0;s.field3694=id;s.field39a8=0;[s.field140,s.field144,s.field148,s.field14c]=[id,22,id+30,44];const h=s.field3430;h.flag8=1;h.flag109=0;h.field9.fill(0);h.field9.set(ansi(name+' '+id));h.field110=null;h.field114=0;if(chest)s.field3c24=null;if(ball)s.field3c60=null;return a;}

 const parent=actor(100),nested=actor(101),extra=actor(102),last=actor(103);
 function children(host,actors){const p=world.allocateNativePetConstruction(actors.length*4);actors.forEach((a,i)=>heap.writePointer(p,i*4,a));host.field110=p;host.field114=actors.length;}
 children(area,[parent,extra,last]);children(parent.execution.field3430,[nested]);
 const actors=[parent,nested,extra,last];world.global66a85c=world.allocateNativePetConstruction(actors.length*4);actors.forEach((a,i)=>heap.writePointer(world.global66a85c,i*4,a));world.global66a860=actors.length;
 const writer=createNativeOptionWriting(world),write=(name,bytes)=>writer.write(world.global6658d0,name,bytes,bytes.length,3);
 write("Host Family Room's OnceOnly",Uint8Array.of(2,0,0,0));write("Host Unvisited's ListSize",Uint8Array.of(7,0,0,0));write("Window 100's Open",Uint8Array.of(1));
 const read=(name,n)=>{const b=new Uint8Array(n);return options.read(world.global6658d0,name,b,n,3,0)?b:null;};
 return{stored,durable,journal,heap,world,shell,ssv,manager,area,unvisited,parent,nested,extra,last,read,write,platform,files,api:createBrowserWorldCheckpoint(world,buttonDown?{buttonDown}:undefined)};
}

function canonical(temporary){const f=fixture({checkpoint:true}),{world:w,heap:h}=f;w.getNativeAreaConstructionScratch=()=>new Uint8Array(52);w.getScriptCallbackGlobals=()=>({field4fc:3});const area=createNativeSouthSeasConstruction(w).construct(w.allocateNativePetConstruction(0xcac),{container:'Area/South Seas.env',sha256:NATIVE_SOUTH_SEAS_MODULE_SHA256});area.flag8=1;area.flag109=0;area.field9.set(ansi('South Seas'));area.field110=f.area.field110;area.field114=f.area.field114;if(temporary){const link=area.fieldc90,ps=f.parent.execution;link.fieldc=f.parent;createNativeReferenceLink(w).link(link,ps['field'+((ps.field130.field4+0x130)|0).toString(16)]);}area.fieldc8c=null;for(const a of[f.parent,f.extra,f.last])a.execution.field3b64=area;f.nested.execution.field3b64=f.parent.execution.field3430;f.manager.field34=[{fieldc:area}];f.manager.field38=1;f.manager.field4.fieldc=area;f.manager.field14.fieldc=area;return{...f,area};}
function saved(f,name){const count=f.read("Host "+name+"'s ListSize",4);if(!count)return[];const n=new DataView(count.buffer).getInt32(0,true),rows=f.read("Host "+name+"'s AlpoInfo",n*0x2b4);assert.ok(rows);return Array.from({length:n},(_,i)=>new DataView(rows.buffer).getUint16(i*0x2b4+0x20c,true));}
test('canonical temporary Chest checkpoint excludes parent row while retaining native nested child row; ordinary saved parent is positive control',()=>{for(const temporary of[true,false]){const f=canonical(temporary);assert.equal(f.api.capture().captured,true);assert.deepEqual(saved(f,'South Seas'),temporary?[102,103]:[100,102,103]);assert.deepEqual(saved(f,'Treasure Chest 100'),[101]);assert.equal(f.parent.execution.field3430.field114,1);assert.equal(f.heap.readPointer(f.parent.execution.field3430.field110,0),f.nested);assert.equal(f.heap.stackDiagnostics().frames,0);}});
// Next composition must execute real Close and fresh load; no live-orphan claim from rows alone.

// Selected component shutdown context only: this is NOT an Application Close invocation.
// Source order: cleanup4011.. sets shell.flag2d=1, controller retires current Area
// through +74/+7c/AreaExit+90 KillTemp, then inherited HostSave and owner deletion.
// Keep the ordinary unlinked parent as the persistent nested positive control.
test('canonical KillTemp then shutdown HostSave preserves the same reachable parent/child row distinction',context=>{
 for(const temporary of[true,false]){
  const checkpoint=canonical(temporary);assert.equal(checkpoint.api.capture().captured,true);
  const expected={area:saved(checkpoint,'South Seas'),child:saved(checkpoint,'Treasure Chest 100')};
  const expectedChildBytes=checkpoint.read("Host Treasure Chest 100's AlpoInfo",0x2b4);checkpoint.journal.commit();
  const checkpointKeys=JSON.parse(checkpoint.stored.get('checkpoint:world-checkpoint.v1')).entries.filter(([,v])=>v!==null).map(([k])=>k).sort();
  const f=canonical(temporary),{world:w,heap:h}=f,root=f.parent.execution.field0;
  const parentOwner=h.owner(f.parent),childOwner=h.owner(f.nested),parentToken=h.token(f.parent),childToken=h.token(f.nested);
  assert.notEqual(parentOwner,childOwner);assert.notEqual(parentToken,childToken);
  // Production browser-native-application installs this exact adjusted-head resolver.
  w.resolveReferenceLinkHead=(actor,offset)=>(actor.execution??actor)[`field${offset.toString(16)}`];
  // Keep real graphics invalidation enabled; this canonical renderer has no prior paints.
  w.getNativeRegionAddStackBytes=n=>new Uint8Array(n);
  w.getShell=()=>({field288:0,field28c:0,field290:768,field294:1024});
  w.global668e30=constructNativeWorldRenderer(w.allocateNativePetConstruction(0xbc),w);
  w.global66a094=null;f.shell.flag2d=1;
  createNativeSouthSeasLifecycle(w).killTemp(f.area);
  assert.equal(f.parent.execution.flag1c8&255,temporary?1:0);
  assert.equal(f.area.fieldc90.fieldc,null);
  createNativeHostObjectSaving(w).save(f.area,1);
  // The actual canonical deleting destructor invokes original destroyHost;
  // its persist=1 decision and synchronous child deletion are not mocked.
  createNativeActorDeletion(w).invoke(f.parent,root,0,1);
  assert.throws(()=>h.bytes(parentOwner),/./,'captured parent allocation is retired');
  assert.throws(()=>h.bytes(childOwner),/./,'captured contained-child allocation is retired');
  const actual={area:saved(f,'South Seas'),child:saved(f,'Treasure Chest 100')};
  assert.deepEqual(actual,expected);
  assert.deepEqual(f.read("Host Treasure Chest 100's AlpoInfo",0x2b4),expectedChildBytes);
  f.journal.commit();const shutdownKeys=JSON.parse(f.stored.get('checkpoint:world-checkpoint.v1')).entries.filter(([,v])=>v!==null).map(([k])=>k).sort();
  assert.equal(h.stackDiagnostics().frames,0);
  context.diagnostic(JSON.stringify({scope:'selected shutdown flag; canonical KillTemp/HostSave/deletion',temporary,parentToken,childToken,rows:actual,checkpointKeys,shutdownKeys}));
 }
});
