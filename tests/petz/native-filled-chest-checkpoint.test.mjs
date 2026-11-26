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
import {createNativeApplicationScalarOptions} from '../../web/petz/native-application-scalar-options.js';
import {createNativeHostObjectSaving} from '../../web/petz/native-host-object-saving.js';
import {createNativeBreedLoadInfo, nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeHostSavedObjects} from '../../web/petz/native-host-saved-objects.js';
import {createNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeStarterToyFactory} from '../../web/petz/native-starter-toy-factory.js';
import {authoredNativeFilmstrip, authoredNativeFilmstripGroups} from './authored-native-filmstrip.js';

const ansi=s=>new TextEncoder().encode(s+'\0');
function fixture({checkpoint=false,buttonDown,unrelated=true}={}){
 const stored=new Map(),durable={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,String(v)),removeItem:k=>stored.delete(k)},journal=checkpoint?createBrowserOptionCheckpoint({storage:durable,namespace:'checkpoint'}):null,storage=journal?.storage??durable,heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=createBrowserOptionPlatform({storage,namespace:'checkpoint'}),files=createBrowserOptionFilePlatform({storage,namespace:'checkpoint-files',keysDirectory:'C:\\Petz\\Resource\\Keys'});
 const shell={flag2c:1,flag2d:1,field30:1,field38:'C:\\Petz',flag2da:0,flag2d0:0},ssv={flag10:0},path=new Uint8Array(260);
 const world={...heap.hostServices,...platform.hostServices,...files.hostServices,getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:ssv}),getNativeHostSaveStackBytes:n=>new Uint8Array(n),getNativeModulePathBuffer:()=>path,nextRandom:()=>0};
 createNativeSharedWorldRouting(world,heap).install();
 const options=createNativeOptionStorage(world);world.global6658d0=options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));world.global66a810=manager;world.global66a088={fieldc:null};world.global66a098={fieldc:null};world.global66a338=null;
 const room=name=>{const a=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xaf4));a.field0=NATIVE_AREA_TABLES.root;a.flag8=1;a.flag109=0;a.field9.set(ansi(name));a.field110=null;a.field114=0;return a;};
 const area=room('Family Room'),unvisited=room('Unvisited');unvisited.flag8=0;manager.field34=[{fieldc:area},{fieldc:unvisited},{fieldc:area}];manager.field38=3;manager.field4.fieldc=area;manager.field14.fieldc=area;
 function actor(id){const name=id===100?'Treasure Chest':id===101?'Jingle Ball':'Blue Dog Brush',chest=id===100,ball=id===101,module=(ball?NATIVE_TOY_RESOURCE_INVENTORY:NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY).find(x=>x.container==='Toyz/'+name+'.toy');assert.ok(module,name);const raw=world.allocateNativePetConstruction(chest?0x3c8c:ball?0x3c7c:0x3c74),a=ball?createNativeAdoptionBallConstruction(world).construct(raw,'star',module):createNativeFamilyRoomToyConstruction(world).construct(raw,module),s=a.execution;s.field3896.fill(0);s.field3896.set(ansi('\\Resource\\Toyz\\'+name+'.toy'));s.field3696.fill(0);s.field3696.set(ansi(name));s.field399c=0;s.field3694=id;s.field39a8=0;[s.field140,s.field144,s.field148,s.field14c]=[id,22,id+30,44];const h=s.field3430;h.flag8=1;h.flag109=0;h.field9.fill(0);h.field9.set(ansi(name+' '+id));h.field110=null;h.field114=0;if(chest)s.field3c24=null;if(ball)s.field3c60=null;return a;}

 const parent=actor(100),nested=actor(101),otherActors=unrelated?[actor(102),actor(103)]:[];
 function children(host,actors){const p=world.allocateNativePetConstruction(actors.length*4);actors.forEach((a,i)=>heap.writePointer(p,i*4,a));host.field110=p;host.field114=actors.length;}
 children(area,[parent,...otherActors]);children(parent.execution.field3430,[nested]);
 const actors=[parent,nested,...otherActors];world.global66a85c=world.allocateNativePetConstruction(actors.length*4);actors.forEach((a,i)=>heap.writePointer(world.global66a85c,i*4,a));world.global66a860=actors.length;
 const writer=createNativeOptionWriting(world),write=(name,bytes)=>writer.write(world.global6658d0,name,bytes,bytes.length,3);
 write("Host Family Room's OnceOnly",Uint8Array.of(2,0,0,0));write("Host Unvisited's ListSize",Uint8Array.of(7,0,0,0));write("Window 100's Open",Uint8Array.of(1));
 const read=(name,n)=>{const b=new Uint8Array(n);return options.read(world.global6658d0,name,b,n,3,0)?b:null;};
 return{stored,durable,journal,heap,world,shell,ssv,manager,area,unvisited,parent,nested,otherActors,read,write,platform,files,api:createBrowserWorldCheckpoint(world,buttonDown?{buttonDown}:undefined)};
}

function canonical(temporary,unrelated=true){const f=fixture({checkpoint:true,unrelated}),{world:w,heap:h}=f;w.getNativeAreaConstructionScratch=()=>new Uint8Array(52);w.getScriptCallbackGlobals=()=>({field4fc:3});const area=createNativeSouthSeasConstruction(w).construct(w.allocateNativePetConstruction(0xcac),{container:'Area/South Seas.env',sha256:NATIVE_SOUTH_SEAS_MODULE_SHA256});area.flag8=1;area.flag109=0;area.field9.set(ansi('South Seas'));area.field110=f.area.field110;area.field114=f.area.field114;if(temporary){const link=area.fieldc90,ps=f.parent.execution;link.fieldc=f.parent;createNativeReferenceLink(w).link(link,ps['field'+((ps.field130.field4+0x130)|0).toString(16)]);}area.fieldc8c=null;for(const a of[f.parent,...f.otherActors])a.execution.field3b64=area;f.nested.execution.field3b64=f.parent.execution.field3430;f.manager.field34=[{fieldc:area}];f.manager.field38=1;f.manager.field4.fieldc=area;f.manager.field14.fieldc=area;return{...f,area};}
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

function restoreRuntime(durable) {
  const heap = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size)});
  const journal = createBrowserOptionCheckpoint({storage: durable, namespace: 'checkpoint'});
  const registry = createBrowserOptionPlatform({storage: journal.storage, namespace: 'checkpoint'});
  const manager = createNativeOberonStorage(heap, heap.registerStaticStorage(new Uint8Array(0x64)));
  const shell = {flag18: 0, flag2b: 0, field38: 'C:\\Petz', field278: 2, field378: 0, field4fc: 3};
  const initializers = [
    ['Treasure Chest', 'Tcst_X1', NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY],
    ['Jingle Ball', 'Ball_J1', NATIVE_TOY_RESOURCE_INVENTORY],
  ];
  const modules = initializers.map(([name, stem, inventory]) => ({
    name, stem, path: `\\Resource\\Toyz\\${name}.toy`,
    owner: inventory.find(row => row.container === `Toyz/${name}.toy`),
  }));
  const resting = {left: 0, top: 0, width: 30, height: 22};
  const resources = new Map([
    ['TCST_X1', {bytes: authoredNativeFilmstripGroups([
      ['RestingA', [resting]], ['ContainArea', [{left: 4, top: 4, width: 22, height: 14}]],
    ])}],
    ['BALL_J1', {bytes: authoredNativeFilmstrip('RestingA', {frames: [resting]})}],
    ['BALL_J1_AWAY', {bytes: authoredNativeFilmstrip('AwayA', {frames: [resting]})}],
  ]);
  const loads = [];
  const auto = size => new Uint8Array(size);
  const world = {
    ...heap.hostServices,
    ...registry.hostServices,
    global66a810: manager,
    global66ab54: null,
    getShlGlobals: () => shell,
    getScriptCallbackGlobals: () => shell,
    getAlpoInitializationRegistry: () => ({actors: manager.field4c, count: manager.field50, minimumId: 100}),
    getNativeAreaConstructionScratch: () => auto(52),
    getNativeFilmstripStackBytes: auto,
    getNativeHostLoadStackBytes: auto,
    getNativeStarterToyAssetsScratch: (_actor, size) => auto(size),
    getNativeTreasureChestStackBytes: (_actor, size) => auto(size),
    getNativeRegionAddStackBytes: auto,
    resolveReferenceLinkHead: (actor, offset) => (actor.execution ?? actor)[`field${offset.toString(16)}`],
    mapNativeLoadInfoId: id => id,
    updateInitGasGuage() {},
    loadLibraryA(path) {
      const resource = modules.find(module => `C:\\Petz${module.path}` === path);
      assert.ok(resource, path);
      loads.push(resource.name);
      return resource.owner;
    },
    getProcAddress: (owner, name) => factory(owner).getProcAddress(owner, name),
    invokeNativeDownloadExport: (owner, entry, ...args) => factory(owner).invokeExport(owner, entry, ...args),
    getRawMemoryLibrary: library => libraries.clone(library),
    getRawMemoryLibraryHandles: library => libraries.handles(library),
    findResource(owner, name, type) {
      assert.equal(type.toLowerCase(), 'spr');
      const module = modules.find(entry => entry.owner === owner), key = name.toUpperCase();
      assert.ok(module && (key === module.stem.toUpperCase() || key === `${module.stem.toUpperCase()}_AWAY`));
      return resources.get(key);
    },
    sizeofResource: (_owner, resource) => resource.bytes.length,
    loadResource: (_owner, resource) => resource,
    lockResource: resource => resource.bytes,
    freeResource() {},
    loadNativeStarterToyString(owner, id, out) {
      const module = modules.find(entry => entry.owner === owner);
      assert.ok(module);
      assert.equal(id, 1002);
      out.set(ansi(module.stem));
    },
    loadNativeStarterToySounds() {},
    loadNativeStarterToyBanner() {},
    readNativeHostOption(_receiver, key, cell, size, type, readOnly) {
      assert.deepEqual([size, type], [4, 3]);
      cell.field0 = scalars.read(world.global6658d0, key, cell.field0, readOnly);
    },
    writeNativeHostOption(_actor, key, cell, size, type) {
      assert.deepEqual([size, type], [4, 3]);
      scalars.write(world.global6658d0, key, cell.field0);
    },
  };
  const allocate = world.allocateNativePetConstruction;
  const libraries = createNativeResourceLibrary(world);
  const family = createNativeFamilyRoomToyFactory(world, heap), starter = createNativeStarterToyFactory(world, heap);
  const factory = owner => owner === modules[0].owner ? family : starter;
  const scalars = createNativeApplicationScalarOptions(world);
  const options = createNativeOptionStorage(world);
  world.global6658d0 = options.initialize(heap.registerStaticStorage(auto(0x3000)));
  initializeNativeFilmstripCache(world, heap);
  world.global66a348 = allocate(modules.length * 0x430);
  world.global66a34c = modules.length;
  const info = createNativeBreedLoadInfo(world), rows = nativeLoadInfoRows(world.global66a348);
  modules.forEach(({name, path}, index) => {
    const entry = info.construct(rows[index], 10100 + index, name);
    entry.field308 = 0;
    entry.field202.set(ansi(path));
  });

  const areaModule = {container: 'Area/South Seas.env', sha256: NATIVE_SOUTH_SEAS_MODULE_SHA256};
  const area = createNativeSouthSeasConstruction(world).construct(allocate(0xcac), areaModule);
  area.flag8 = 1;
  area.field10c = 3;
  area.field9.set(ansi('South Seas'));
  manager.field4.fieldc = world.global66a820 = area;
  manager.field34 = [{fieldc: area}];
  manager.field38 = 1;
  return {heap, world, area, manager, registry, options, loads};
}

function restoredIdentity(actor) {
  const state = actor.execution;
  return {
    module: state.field0.module.container,
    name: new TextDecoder().decode(state.field3696.subarray(0, state.field3696.indexOf(0))),
    id: state.field3694, selector: state.field399c,
    bounds: [state.field140, state.field144, state.field148, state.field14c],
    properties: Array.from({length: 37}, (_, index) => state[`field${(0x3ac4 + index * 4).toString(16)}`]),
  };
}

test('authored filled Chest checkpoint restores only the reachable inventory in a fresh heap', () => {
  for (const temporary of [true, false]) {
    const source = canonical(temporary, false);
    for (const [actorIndex, actor] of [source.parent, source.nested].entries()) {
      actor.execution.field3ac4 = 6; // ToySprite InitAlpoSprite establishes the same type.
      for (let index = 1; index < 37; index++) actor.execution[`field${(0x3ac4 + index * 4).toString(16)}`] = 40 * actorIndex + index;
    }
    const expected = [source.parent, source.nested].map(restoredIdentity);
    assert.equal(source.api.capture().captured, true);
    assert.deepEqual(saved(source, 'South Seas'), temporary ? [] : [100]);
    assert.deepEqual(saved(source, 'Treasure Chest 100'), [101]);
    const savedBall = source.read("Host Treasure Chest 100's AlpoInfo", 0x2b4);
    assert.equal(source.journal.commit(), true);

    const fresh = restoreRuntime(source.durable);
    const {heap, world, area, manager, registry, options, loads} = fresh;
    assert.notEqual(heap, source.heap);
    const nestedRow = new Uint8Array(0x2b4);
    assert.equal(options.read(world.global6658d0, "Host Treasure Chest 100's AlpoInfo", nestedRow, nestedRow.length, 3, 0), true);
    assert.deepEqual(nestedRow, savedBall);
    createNativeHostSavedObjects(world).load(area);
    if (temporary) {
      assert.deepEqual(loads, [], 'the leftover Ball option row has no reachable Chest');
      assert.equal(area.field114, 0);
      assert.equal(manager.field50, 0);
    } else {
      assert.deepEqual(loads, ['Treasure Chest', 'Jingle Ball']);
      assert.equal(area.field114, 1);
      const chest = heap.readPointer(area.field110, 0), host = chest.execution.field3430;
      assert.equal(host.field114, 1);
      const ball = heap.readPointer(host.field110, 0);
      assert.notEqual(chest, source.parent);
      assert.notEqual(ball, source.nested);
      assert.deepEqual([chest, ball].map(restoredIdentity), expected);
      assert.equal(chest.execution.field3b64, area);
      assert.equal(ball.execution.field3b64, host);
      assert.equal(manager.field50, 2);
      assert.deepEqual(heap.pointerWords(manager.field4c).slice(0, manager.field50), [chest, ball]);
      const frames = createNativeFilmstripFrames(world);
      for (const actor of [chest, ball]) assert.equal(frames.find(actor.execution.field3c24, 'RestingA'), 0);
      assert.equal(frames.find(ball.execution.field3c60, 'AwayA'), 0);
    }
    assert.deepEqual(registry.diagnostics(), {openKeys: 0});
    assert.deepEqual(heap.stackDiagnostics(), {frames: 0, bytes: 0});
  }
});
