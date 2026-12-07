import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {createNativeFamilyRoomPictureFrame} from '../../web/petz/native-family-room-picture-frame.js';
import {createNativeWildWestPoster} from '../../web/petz/native-wild-west-poster.js';
import {nativeWildWestAreaTables,NATIVE_WILD_WEST_MODULE_SHA256} from '../../web/petz/native-wild-west-area-construction.js';
import {nativeFantasyCastleTables,NATIVE_FANTASY_CASTLE_MODULE_SHA256} from '../../web/petz/native-fantasy-castle-construction.js';
import {nativeArabiaTables,NATIVE_ARABIA_MODULE_SHA256} from '../../web/petz/native-arabia-construction.js';
import {nativeSouthSeasTables,NATIVE_SOUTH_SEAS_MODULE_SHA256} from '../../web/petz/native-south-seas-construction.js';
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
import {NATIVE_PLAYPEN_AREA_TABLES} from '../../web/petz/native-playpen-area-tables.js';
import {createBrowserOptionCheckpoint} from '../../web/petz/browser-option-checkpoint.js';
import {createNativeCoal,nativeCoalColor,rememberNativeCoalColor} from '../../web/petz/native-coal.js';
import {createNativeCoalBag} from '../../web/petz/native-coal-bag.js';
import {createNativeCarrotSeed} from '../../web/petz/native-carrot-seed.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createNativeAreaActivation} from '../../web/petz/native-area-activation.js';
import {createNativeSnowSceneLifecycle} from '../../web/petz/native-snow-scene-lifecycle.js';
import {createNativeApplicationCleanup} from '../../web/petz/native-application-cleanup.js';

const ansi=s=>new TextEncoder().encode(s+'\0');
const decorationWord=n=>{const b=new Uint8Array(4);new DataView(b.buffer).setInt32(0,n,true);return b;};
function decorationFixture(){
 const f=fixture({checkpoint:true}),make=(name,id,size)=>{
  const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(x=>x.container==='Toyz/'+name+'.toy');
  const a=createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(name==='Coal Bag'?0x3c7c:0x3ca4),module,true),s=a.execution;
  s.field3896.fill(0);s.field3896.set(ansi('\\Resource\\Toyz\\'+name+'.toy'));s.field3696.fill(0);s.field3696.set(ansi(name==='Coal Bag'?'Coal':'Carrot'));s.field3694=id;s.field399c=1;s.flag366a=1;s.flag3669=0;s.field39a8=0;
  [s.field140,s.field144,s.field148,s.field14c]=[id,100,id+10,112];
  if(name==='Coal Bag')s.field3c68=size;else{s.flag3c68=0;s.flag3c70=0;s.field3c90=4;}
  const host=s.field3430;host.flag8=1;host.flag109=0;host.field9.fill(0);host.field9.set(ansi('Decoration '+id));host.field110=null;host.field114=0;
  return a;
 };
 const coal=[make('Coal Bag',200,2),make('Coal Bag',201,0),make('Coal Bag',202,1)],carrot=make('Carrot Seeds',203,0);
 const children=(host,rows)=>{host.field110=f.world.allocateNativePetConstruction(rows.length*4);host.field114=rows.length;rows.forEach((a,i)=>f.heap.writePointer(host.field110,i*4,a));};
 children(f.area,[coal[0],carrot,coal[2]]);children(coal[0].execution.field3430,[coal[1]]);
 const registry=[coal[2],carrot,coal[1],coal[0]];f.world.global66a85c=f.world.allocateNativePetConstruction(registry.length*4);f.world.global66a860=registry.length;registry.forEach((a,i)=>f.heap.writePointer(f.world.global66a85c,i*4,a));
 Object.assign(f.world,createNativeApplicationSplashCrt().hostServices,{getNativeCoalStackBytes:(_a,n)=>new Uint8Array(n),getNativeCarrotSeedStackBytes:(_a,n)=>new Uint8Array(n)});
 return{...f,coal,carrot,children,makeDecoration:make};
}

test('Snow decoration checkpoint writes original sidecars in Host replay order rather than actor registry order',()=>{
 const f=decorationFixture();
 f.journal.transaction(()=>{f.api.capture();f.journal.commit();});f.api.accept();
 assert.deepEqual(f.read('Coal IDCurrent Key',4),decorationWord(0));
 assert.deepEqual(f.read('Coal IDTotal Key',4),decorationWord(3));
 for(const[i,size]of[2,0,1].entries()){
  assert.deepEqual(f.read(`Coal ${i}'s Physical`,1),Uint8Array.of(0));
  assert.deepEqual(f.read(`Coal ${i}'s Size`,4),decorationWord(size));
 }
 assert.deepEqual(f.read('Carrot IDTotal Key',4),decorationWord(1),'Carrot location search cannot use Tree minus-one sentinel');
 assert.deepEqual(f.read("Carrot 0's Orientation",4),decorationWord(4));
 const point=new Uint8Array(8),d=new DataView(point.buffer);d.setInt32(0,208,true);d.setInt32(4,106,true);
 assert.deepEqual(f.read("Carrot 0's Location",8),point);
 assert.equal(f.carrot.execution.flag3c70,0);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Snow decoration color checkpoints follow nested replay order and remove stale colors',()=>{
 const f=decorationFixture();f.coal.forEach((actor,i)=>rememberNativeCoalColor(actor,[15,3,17][i]));
 f.api.capture();f.api.accept();for(const [i,color]of[15,3,17].entries())assert.deepEqual(f.read(`Coal ${i}'s Color`,4),decorationWord(color));
 rememberNativeCoalColor(f.coal[0],8);f.coal[1].execution.flag366a=0;f.api.capture();f.api.accept();
 assert.deepEqual(f.read("Coal 0's Color",4),decorationWord(8));assert.deepEqual(f.read("Coal 1's Color",4),decorationWord(17));assert.equal(f.read("Coal 2's Color",4),null);
 f.api.prepareConfirmedClose();assert.equal(f.read("Coal 0's Color",4),null);assert.equal(f.read("Coal 1's Color",4),null);
 assert.equal(nativeCoalColor(f.coal[0]),8);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Coal Bag chosen color checkpoints restore independently of decoration sidecars',()=>{
 const f=fixture({checkpoint:true}),module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row=>row.container==='Toyz/Coal Bag.toy'),bag=createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c84),module),s=bag.execution;
 s.field3696.fill(0);s.field3696.set(ansi('Coal Bag'));s.field3896.fill(0);s.field3896.set(ansi('\\Resource\\Toyz\\Coal Bag.toy'));s.field3694=300;s.field399c=0;s.field39a8=0;
 const host=s.field3430;host.flag8=1;host.flag109=0;host.field9.fill(0);host.field9.set(ansi('Coal Bag 300'));host.field110=null;host.field114=0;
 const rows=[f.parent,f.extra,f.last,bag],list=f.world.allocateNativePetConstruction(rows.length*4);rows.forEach((actor,i)=>f.heap.writePointer(list,i*4,actor));f.area.field110=list;f.area.field114=rows.length;
 const actors=[...rows,f.nested],registry=f.world.allocateNativePetConstruction(actors.length*4);actors.forEach((actor,i)=>f.heap.writePointer(registry,i*4,actor));f.world.global66a85c=registry;f.world.global66a860=actors.length;
 rememberNativeCoalColor(bag,17);f.api.capture();f.api.accept();assert.deepEqual(f.read("Coal Bag 300's Coal Color",4),decorationWord(17));
 rememberNativeCoalColor(bag,2);createNativeCoalBag(f.world).properties(bag,0);assert.equal(nativeCoalColor(bag),17);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('checkpoint sidecars drive unchanged native Coal sequential and Carrot location readers without growing the carrot',()=>{
 const f=decorationFixture();f.api.capture();f.api.accept();
 for(const actor of f.coal){actor.execution.flag3669=1;actor.execution.field3c68=99;createNativeCoal(f.world).properties(actor,0);}
 assert.deepEqual(f.coal.map(a=>[a.execution.flag3669,a.execution.field3c68]),[[0,2],[0,0],[0,1]]);
 assert.deepEqual(f.read('Coal IDTotal Key',4),decorationWord(-1));
 const s=f.carrot.execution,groups=[],points=[];s.flag3c68=1;s.flag3c70=1;s.field3c90=-1;s.flag3669=1;
 f.world.selectNativeToyFilmstrip4351a0=(_f,name)=>groups.push(name);
 const api=createNativeCarrotSeed(f.world,(actor,table,slot,...args)=>{
  if(slot===0x34){args[0].field0=Math.trunc((s.field140+s.field148)/2);args[0].field4=Math.trunc((s.field144+s.field14c)/2);return args[0];}
  if(slot===0x2fc)return api.restored(actor);
  if(slot===0x190){s['field'+(0x3ac4+args[0]*4).toString(16)]=args[1];return;}
  if(slot===0x38){points.push(args.slice(1));return args[0];}
  throw Error('Unexpected Carrot restore virtual '+slot.toString(16));
 });
 api.properties(f.carrot,0,null);
 assert.deepEqual([s.flag3c68,s.flag3c70,s.flag3669,s.flag366a,s.field3c90,s.field3b6c],[0,0,0,1,4,-50000]);
 assert.deepEqual(groups,['UsedBE']);assert.deepEqual(points,[[208,106]]);
 assert.deepEqual(f.read('Carrot IDTotal Key',4),decorationWord(1));
});
test('multiple Carrot location rows retain native first-match ordering across repeated captures',()=>{
 const f=decorationFixture(),second=f.makeDecoration('Carrot Seeds',204,0);second.execution.field3c90=2;
 f.children(f.area,[f.coal[0],second,f.carrot,f.coal[2]]);
 const actors=[second,...f.coal,f.carrot],storage=f.world.allocateNativePetConstruction(actors.length*4);actors.forEach((a,i)=>f.heap.writePointer(storage,i*4,a));f.world.global66a85c=storage;f.world.global66a860=actors.length;
 f.api.capture();f.api.accept();assert.deepEqual(f.read('Carrot IDTotal Key',4),decorationWord(2));
 assert.deepEqual(f.read("Carrot 0's Orientation",4),decorationWord(2));assert.deepEqual(f.read("Carrot 1's Orientation",4),decorationWord(4));
 assert.equal(new DataView(f.read("Carrot 0's Location",8).buffer).getInt32(0,true),209);
 assert.equal(new DataView(f.read("Carrot 1's Location",8).buffer).getInt32(0,true),208);
 // Original lookup chooses the first identical Location; preserve row order,
 // do not silently deduplicate two saved owners or assign a new identity key.
 [second.execution.field140,second.execution.field148]=[203,213];f.api.capture();f.api.accept();
 assert.deepEqual(f.read("Carrot 0's Location",8),f.read("Carrot 1's Location",8));
 assert.deepEqual(f.read('Carrot IDTotal Key',4),decorationWord(2));assert.deepEqual(f.read("Carrot 0's Orientation",4),decorationWord(2));
});
test('repeated snapshots replace dense decoration rows and confirmed Close rebuilds rather than appending',async()=>{
 const f=decorationFixture(),capture=()=>{f.journal.transaction(()=>{f.api.capture();f.journal.commit();});f.api.accept();};
 capture();const prior=[...f.stored];capture();assert.deepEqual([...f.stored],prior,'identical recapture does not grow options');
 f.coal[0].execution.field3c68=1;f.carrot.execution.field3c90=0;f.coal[1].execution.flag366a=0;capture();
 assert.equal(f.read("Coal 2's Size",4),null);assert.deepEqual(f.read('Coal IDTotal Key',4),decorationWord(2));
 await f.journal.transactionAsync(async()=>{
  f.api.prepareConfirmedClose();assert.deepEqual(f.read('Carrot IDTotal Key',4),decorationWord(-1));
  await Promise.resolve();
  createNativeCoal(f.world).saveDecoration(f.coal[0]);createNativeCoal(f.world).saveDecoration(f.coal[2]);createNativeCarrotSeed(f.world).saveDecoration(f.carrot);
  f.journal.commit();
 });
 assert.deepEqual(f.read('Coal IDTotal Key',4),decorationWord(2));assert.deepEqual(f.read('Carrot IDTotal Key',4),decorationWord(1));
 assert.deepEqual(f.read("Coal 0's Size",4),decorationWord(1));assert.deepEqual(f.read("Carrot 0's Orientation",4),decorationWord(0));
 assert.equal(f.read("Carrot 1's Location",8),null);
});
test('Close metadata normalization retains every native session/save gate',()=>{
 for(const gate of ['flag2c','field30','flag2d','screensaver']){
  const f=decorationFixture();f.api.capture();f.api.accept();const before=f.read('Carrot IDTotal Key',4);
  if(gate==='screensaver')f.ssv.flag10=1;else f.shell[gate]=0;
  f.api.prepareConfirmedClose();assert.deepEqual(f.read('Carrot IDTotal Key',4),before,gate);assert.deepEqual(f.read("Carrot 0's Orientation",4),decorationWord(4),gate);
 }
});
test('confirmed cleanup seam forwards controller arguments/this and restores delegate plus journal on failure',async()=>{
 for(const where of ['delegate','later-cleanup','success']){
  const f=decorationFixture();f.journal.transaction(()=>{f.api.capture();f.journal.commit();});f.api.accept();
  const before=f.read('Carrot IDTotal Key',4),error=Error(where),controller={},table={},args=[controller,table,0,1];let calls=0;
  const prior=function(...actual){assert.equal(this,f.world);assert.deepEqual(actual,args);assert.equal(f.shell.flag2d,1);assert.deepEqual(f.read('Carrot IDTotal Key',4),decorationWord(-1));calls++;if(where==='delegate')throw error;return 7;};
  f.world.invokeNativeApplicationCleanupVirtual=prior;f.shell.flag2d=0;
  const operation=()=>f.journal.transactionAsync(async()=>{
   await f.api.duringConfirmedClose(async()=>{assert.deepEqual(f.read('Carrot IDTotal Key',4),before,'not reset before native save flag');await Promise.resolve();f.shell.flag2d=1;assert.equal(f.world.invokeNativeApplicationCleanupVirtual(...args),7);if(where==='later-cleanup')throw error;});
   f.journal.commit();
  });
  if(where==='success')await operation();else{await assert.rejects(operation(),e=>e===error);assert.deepEqual(f.read('Carrot IDTotal Key',4),before);}
  assert.equal(calls,1);assert.equal(f.world.invokeNativeApplicationCleanupVirtual,prior);
 }
 const f=fixture();let called=0;await f.api.duringConfirmedClose(async()=>{assert.equal(Object.hasOwn(f.world,'invokeNativeApplicationCleanupVirtual'),false);called++;});assert.equal(called,1);
});
test('actual Application cleanup yields Save All before the decoration seam and rolls back a later graphics failure',async()=>{
 const f=decorationFixture();f.journal.transaction(()=>{f.api.capture();f.journal.commit();});f.api.accept();
 const durable=f.stored.get('checkpoint:world-checkpoint.v1'),saved=f.read('Carrot IDTotal Key',4),failure=Error('post-controller graphics failure'),controller={field0:{}},app={flag11:0,flag10:0,field14:0,fieldc:2,field1c:controller,field3c:null},intent={kind:'save-test-pet'},responses=[];
 f.shell.flag2d=0;f.shell.field544={};
 Object.assign(f.world,{global6696c0:0,global6597e0:null,global66a968:null,global6656e4:0,getNativeApplicationGlobals:()=>({}),isWindow:()=>1,killTimer:()=>{},resetEvent:()=>{},getTickCount:()=>100});
 for(const name of ['global6597f0','global6597f4','global6597e8','global6597ec','global6597e4','global6597f8'])f.world[name]=null;
 for(const address of [0x416980,0x479ed0,0x4056e0,0x47a420,0x47a8a0])f.world['nativeApplicationCleanup'+address.toString(16)]=()=>{};
 f.world.nativeApplicationCleanup4da0f0=function*(){responses.push(yield intent);};
 f.world.nativeApplicationCleanup4f1f90=()=>{throw failure;};
 let calls=0;const delegate=function(owner,table,slot,flags){assert.equal(this,f.world);assert.equal(owner,controller);assert.equal(table,controller.field0);assert.equal(slot,0);assert.equal(flags,1);assert.equal(f.shell.flag2d,1);assert.deepEqual(f.read('Carrot IDTotal Key',4),decorationWord(-1));calls++;createNativeCarrotSeed(f.world).saveDecoration(f.carrot);};
 f.world.invokeNativeApplicationCleanupVirtual=delegate;
 await assert.rejects(f.journal.transactionAsync(async()=>{
  await f.api.duringConfirmedClose(async()=>{const cleanup=createNativeApplicationCleanup(f.world).cleanup(app);assert.deepEqual(cleanup.next(),{done:false,value:intent});assert.equal(f.shell.flag2d,0);assert.equal(calls,0);assert.deepEqual(f.read('Carrot IDTotal Key',4),saved);await Promise.resolve();cleanup.next(true);});
  f.journal.commit();
 }),e=>e===failure);
 assert.deepEqual(responses,[true]);assert.equal(calls,1);assert.equal(app.field1c,null,'native teardown is not reversible');
 assert.equal(f.world.invokeNativeApplicationCleanupVirtual,delegate);assert.deepEqual(f.read('Carrot IDTotal Key',4),saved);assert.equal(f.stored.get('checkpoint:world-checkpoint.v1'),durable);
});
test('unvisited decoration namespaces stay untouched; a partial mixed namespace defers before writing Hosts',()=>{
 const f=fixture(),row=new Uint8Array(0x2b4);row.set(ansi('\\Resource\\Toyz\\Coal Bag.toy'));row.set(ansi('Coal'),260);new DataView(row.buffer).setInt32(0x208,1,true);
 f.write("Host Unvisited's ListSize",decorationWord(1));f.write("Host Unvisited's AlpoInfo",row);f.write('Coal IDTotal Key',decorationWord(1));f.write("Coal 0's Size",decorationWord(2));
 assert.equal(f.api.capture().captured,true);assert.deepEqual(f.read("Coal 0's Size",4),decorationWord(2));
 f.api.accept();f.api.prepareConfirmedClose();assert.deepEqual(f.read('Coal IDTotal Key',4),decorationWord(1));
 const mixed=decorationFixture();mixed.write("Host Unvisited's ListSize",decorationWord(1));mixed.write("Host Unvisited's AlpoInfo",row);const before=[...mixed.stored];
 assert.equal(mixed.read("Host Family Room's AlpoInfo",3*0x2b4),null);
 assert.deepEqual(mixed.api.capture(),{captured:false,reason:'unloaded-decoration-host'});assert.deepEqual([...mixed.stored],before);assert.equal(mixed.read("Host Family Room's AlpoInfo",3*0x2b4),null);
});
test('failed decoration checkpoint commit does not promote its Close normalization keys',()=>{
 const f=decorationFixture(),set=f.durable.setItem,failure=Error('quota');f.durable.setItem=()=>{throw failure;};
 assert.throws(()=>f.journal.transaction(()=>{f.api.capture();f.journal.commit();}),e=>e===failure);
 f.durable.setItem=set;assert.equal(f.read('Coal IDTotal Key',4),null);f.api.prepareConfirmedClose();assert.equal(f.read('Coal IDTotal Key',4),null);
});
test('previous decoration authority expires on unload, including deferred recapture before Close',()=>{
 for(const partial of [false,true]){
  const f=decorationFixture();f.api.capture();f.api.accept();const size=f.read("Coal 0's Size",4),total=f.read('Carrot IDTotal Key',4);
  f.area.flag8=0;if(!partial)f.world.global66a860=0;
  const result=f.api.capture();assert.equal(result.captured,!partial);
  if(result.captured)f.api.accept();else assert.equal(result.reason,'unloaded-decoration-host');
  if(partial)assert.throws(()=>f.api.prepareConfirmedClose(),/partial unloaded decoration namespace/);else f.api.prepareConfirmedClose();assert.deepEqual(f.read("Coal 0's Size",4),size);assert.deepEqual(f.read('Carrot IDTotal Key',4),total);
 }
});
test('original Carrot append and first-location lookup demonstrate stale metadata in an adversarial partial graph',()=>{
 const f=decorationFixture();f.api.capture();f.api.accept();const s=f.carrot.execution;
 // Synthetic unload, not a normal Go To: original Host.flag8 is not reset by exit.
 f.area.flag8=0;s.field3c90=2;assert.equal(f.api.capture().reason,'unloaded-decoration-host');
 createNativeCarrotSeed(f.world).saveDecoration(f.carrot);
 assert.deepEqual(f.read('Carrot IDTotal Key',4),decorationWord(2));assert.deepEqual(f.read("Carrot 0's Orientation",4),decorationWord(4));assert.deepEqual(f.read("Carrot 1's Orientation",4),decorationWord(2));
 s.field3c90=-1;s.flag3c68=1;s.flag3c70=1;const groups=[];f.world.selectNativeToyFilmstrip4351a0=(_f,name)=>groups.push(name);
 const api=createNativeCarrotSeed(f.world,(actor,table,slot,...args)=>{if(slot===0x34){args[0].field0=208;args[0].field4=106;return args[0];}if(slot===0x2fc)return api.restored(actor);if(slot===0x190){s['field'+(0x3ac4+args[0]*4).toString(16)]=args[1];return;}if(slot===0x38)return args[0];throw Error('Unexpected restore slot '+slot);});
 api.properties(f.carrot,0,null);assert.equal(s.field3c90,4,'native lookup picks stale first match rather than appended orientation2');assert.deepEqual(groups,['UsedBE']);
});
test('confirmed Close rejects a mixed live/unloaded decoration graph before a native writer can append stale rows',async()=>{
 const f=decorationFixture();f.journal.transaction(()=>{f.api.capture();f.journal.commit();});f.api.accept();f.area.flag8=0;f.carrot.execution.field3c90=2;
 assert.equal(f.api.capture().reason,'unloaded-decoration-host');let calls=0;
 f.world.invokeNativeApplicationCleanupVirtual=()=>{calls++;createNativeCarrotSeed(f.world).saveDecoration(f.carrot);};
 const before=f.read('Carrot IDTotal Key',4);
 await assert.rejects(f.journal.transactionAsync(()=>f.api.duringConfirmedClose(async()=>{f.world.invokeNativeApplicationCleanupVirtual({}, {},0,1);f.journal.commit();})),/partial unloaded decoration namespace/);
 assert.equal(calls,0);assert.deepEqual(f.read('Carrot IDTotal Key',4),before);assert.equal(f.read("Carrot 1's Orientation",4),null);
});
test('ordinary Area exit and Snow KillTemp retain initialized decoration Hosts and their actors',()=>{
 const f=decorationFixture(),actors=[...f.coal,f.carrot],before=actors.map(a=>f.heap.bytes(a).slice()),children=f.area.field110;
 // Isolate the room-specific virtuals; execute both original lifecycle bodies.
 // Snow KillTemp owns only its three visual temporary fields, not decorations.
 const snow={fieldae4:null,fieldce0:null,fieldce4:null},table={address:123};f.area.field0=table;f.world.global66ac48=null;
 f.world.invokeNativeAreaActivationVirtual=(receiver,captured,slot)=>{assert.equal(receiver,f.area);assert.equal(captured,table);if(slot===0x90)return createNativeSnowSceneLifecycle(f.world).killTemp(snow);assert.equal(slot,0x80);};
 createNativeAreaActivation(f.world).exit(f.area);
 assert.equal(f.area.flag8,1);assert.equal(f.area.field110,children);assert.equal(f.area.field114,3);
 actors.forEach((a,i)=>{assert.equal(a.execution.field3430.flag8,1);assert.deepEqual(f.heap.bytes(a),before[i]);});
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('separately restored actor-root decorations reject and roll back partial Host writes',()=>{
 const f=decorationFixture();f.journal.transaction(()=>{f.api.capture();f.journal.commit();});f.api.accept();
 const rows=f.read("Host Family Room's AlpoInfo",3*0x2b4),total=f.read('Coal IDTotal Key',4);
 f.children(f.area,[]);
 assert.throws(()=>f.journal.transaction(()=>{f.api.capture();f.journal.commit();}),/decoration outside the saved Area replay graph/);
 assert.deepEqual(f.read("Host Family Room's AlpoInfo",3*0x2b4),rows);assert.deepEqual(f.read('Coal IDTotal Key',4),total);
});
function fixture({checkpoint=false,buttonDown,toyNames}={}){
 const stored=new Map(),durable={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,String(v)),removeItem:k=>stored.delete(k)},journal=checkpoint?createBrowserOptionCheckpoint({storage:durable,namespace:'checkpoint'}):null,storage=journal?.storage??durable,heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=createBrowserOptionPlatform({storage,namespace:'checkpoint'}),files=createBrowserOptionFilePlatform({storage,namespace:'checkpoint-files',keysDirectory:'C:\\Petz\\Resource\\Keys'});
 const shell={flag2c:1,flag2d:1,field30:1,field38:'C:\\Petz',flag2da:0,flag2d0:0},ssv={flag10:0},path=new Uint8Array(260);
 const world={...heap.hostServices,...platform.hostServices,...files.hostServices,getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:ssv}),getNativeHostSaveStackBytes:n=>new Uint8Array(n),getNativeModulePathBuffer:()=>path,nextRandom:()=>0};
 createNativeSharedWorldRouting(world,heap).install();
 const options=createNativeOptionStorage(world);world.global6658d0=options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));world.global66a810=manager;world.global66a088={fieldc:null};world.global66a098={fieldc:null};world.global66a338=null;
 const room=name=>{const a=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xaf4));a.field0=NATIVE_AREA_TABLES.root;a.flag8=1;a.flag109=0;a.field9.set(ansi(name));a.field110=null;a.field114=0;return a;};
 const area=room('Family Room'),unvisited=room('Unvisited');unvisited.flag8=0;manager.field34=[{fieldc:area},{fieldc:unvisited},{fieldc:area}];manager.field38=3;manager.field4.fieldc=area;manager.field14.fieldc=area;
 function actor(id){const name=toyNames?.[id-100]??'Blue Dog Brush',module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(x=>x.container==='Toyz/'+name+'.toy');const a=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module),s=a.execution;assert.equal(s.flag366a,1,'original brush-derived constructor keeps saveability');s.field3896.fill(0);s.field3896.set(ansi('\\Resource\\Toyz\\'+name+'.toy'));s.field3696.fill(0);s.field3696.set(ansi('Brush'));s.field399c=0;s.field3694=id;s.field39a8=0;[s.field140,s.field144,s.field148,s.field14c]=[id,22,id+30,44];const h=s.field3430;h.flag8=1;h.flag109=0;h.field9.fill(0);h.field9.set(ansi('Brush '+id));h.field110=null;h.field114=0;return a;}
 const parent=actor(100),nested=actor(101),extra=actor(102),last=actor(103);
 function children(host,actors){const p=world.allocateNativePetConstruction(actors.length*4);actors.forEach((a,i)=>heap.writePointer(p,i*4,a));host.field110=p;host.field114=actors.length;}
 children(area,[parent,extra,last]);children(parent.execution.field3430,[nested]);
 const actors=[parent,nested,extra,last];world.global66a85c=world.allocateNativePetConstruction(actors.length*4);actors.forEach((a,i)=>heap.writePointer(world.global66a85c,i*4,a));world.global66a860=actors.length;
 const writer=createNativeOptionWriting(world),write=(name,bytes)=>writer.write(world.global6658d0,name,bytes,bytes.length,3);
 write("Host Family Room's OnceOnly",Uint8Array.of(2,0,0,0));write("Host Unvisited's ListSize",Uint8Array.of(7,0,0,0));write("Window 100's Open",Uint8Array.of(1));
 const read=(name,n)=>{const b=new Uint8Array(n);return options.read(world.global6658d0,name,b,n,3,0)?b:null;};
 return{stored,durable,journal,heap,world,shell,ssv,manager,area,unvisited,parent,nested,extra,last,read,write,platform,files,api:createBrowserWorldCheckpoint(world,buttonDown?{buttonDown}:undefined)};
}

test('checkpoint saves real Area and nested actor Hosts in native registry/LKV format without destroying or moving objects',()=>{
 const f=fixture(),before=f.heap.diagnostics().heapAllocations,parentRect=[f.parent.execution.field140,f.parent.execution.field144,f.parent.execution.field148,f.parent.execution.field14c];
 assert.equal(f.read("Host Family Room's AlpoInfo",0x81c),null,'OnceOnly alone cannot restore room contents');
 assert.deepEqual(f.api.capture(),{captured:true,areas:1,actors:4});
 assert.equal(new DataView(f.read("Host Family Room's ListSize",4).buffer).getInt32(0,true),3);
 const rows=f.read("Host Family Room's AlpoInfo",3*0x2b4);assert.ok(rows);assert.ok([...f.stored.keys()].some(k=>k.includes(':lkv:')));
 assert.deepEqual([0,1,2].map(i=>new DataView(rows.buffer).getUint16(i*0x2b4+0x20c,true)),[100,102,103]);
 assert.equal(new DataView(f.read("Host Brush 100's AlpoInfo",0x2b4).buffer).getUint16(0x20c,true),101);
 assert.equal(f.area.field114,3);assert.equal(f.parent.execution.field3430.field114,1);assert.equal(f.heap.readPointer(f.parent.execution.field3430.field110,0),f.nested);
 assert.deepEqual([f.parent.execution.field140,f.parent.execution.field144,f.parent.execution.field148,f.parent.execution.field14c],parentRect);
 assert.deepEqual(f.read("Host Unvisited's ListSize",4),Uint8Array.of(7,0,0,0));assert.deepEqual(f.read("Window 100's Open",1),Uint8Array.of(1));
 assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.platform.diagnostics().openKeys,0);assert.equal(f.files.diagnostics().openFiles,0);
});

test('button drag, held pointer and pending scene change defer before any writes; hover does not',()=>{
 for(const state of['left','right','held','actor-held','transition','not-ready','screen-saver']){const f=fixture();if(state==='left')f.shell.flag2da=1;if(state==='right')f.shell.flag2d0=1;if(state==='held')f.world.global66a088.fieldc=f.parent;if(state==='actor-held'){f.world.global66a338=f.extra;f.parent.execution.field3c38=f.extra;}if(state==='transition')f.manager.field14.fieldc=f.unvisited;if(state==='not-ready')f.shell.flag2c=0;if(state==='screen-saver')f.ssv.flag10=1;const before=[...f.stored];assert.equal(f.api.capture().captured,false,state);assert.deepEqual([...f.stored],before,state);}
 const f=fixture();f.world.global66a098.fieldc=f.parent;f.manager.field14.fieldc=null;assert.equal(f.api.capture().captured,true,'hover and absent pending transition allow capture');
});

test('preflight rejects a forged registered actor table before saving any room',()=>{
 const f=fixture(),before=[...f.stored];f.last.execution.field0={...f.last.execution.field0};assert.throws(()=>f.api.capture(),/registered embedded Host owner/);assert.deepEqual([...f.stored],before);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('raw registered Circus owners checkpoint through their canonical Host casts without losing native identity',()=>{
 const f=fixture(),module={container:'Area/Circus.env',sha256:NATIVE_CIRCUS_MODULE_SHA256},props=createNativeCircusProps(f.world),raws=[];
 for(const [kind,size]of[['prop',0x3c6c],['art',0x3c7c],['pump',0x3c84],['wagon',0x3cac]]){
  const raw=f.world.allocateNativePetConstruction(size),actor=kind==='pump'?createNativeCircusPump(f.world).construct(raw,module):kind==='wagon'?createNativeCircusWagonShelves(f.world).construct(raw,module):props.construct(kind,raw,module),host=actor.execution.field3430;
  assert.equal(raw.execution,actor.execution);assert.notEqual(raw,actor);assert.equal(f.world.castNativeHost(raw,host,'AlpoSprite'),actor);
  host.flag8=1;host.flag109=0;host.field9.fill(0);host.field9.set(ansi('Circus '+kind));host.field110=null;host.field114=0;raws.push(raw);f.write(`Host Circus ${kind}'s ListSize`,Uint8Array.of(7,0,0,0));
 }
 const all=[f.parent,f.nested,f.extra,f.last,...raws],registry=f.world.allocateNativePetConstruction(all.length*4);all.forEach((a,i)=>f.heap.writePointer(registry,i*4,a));f.world.global66a85c=registry;f.world.global66a860=all.length;
 assert.deepEqual(f.api.capture(),{captured:true,areas:1,actors:8});
 for(const kind of['prop','art','pump','wagon'])assert.equal(f.read(`Host Circus ${kind}'s ListSize`,4),null,'native empty HostSave removes stale size');
 assert.equal(f.heap.stackDiagnostics().frames,0);
 const before=[...f.stored],cast=f.world.castNativeHost;f.world.castNativeHost=(a,h,t)=>h===raws[0].execution.field3430?f.parent:cast(a,h,t);
 assert.throws(()=>f.api.capture(),/canonical registered actor Host/);assert.deepEqual([...f.stored],before);
});

test('native snapshot failures propagate for the caller to abort its transaction',()=>{
 const f=fixture(),error=Object.assign(Error('snapshot failure'),{nativeCode:5});f.world.invokeNativeHostSaveVirtual=()=>{throw error;};assert.throws(()=>f.api.capture(),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('canonical registered ScreenSaver and Transitory Areas save through inherited Host without widening RTTI',()=>{
 const f=fixture();
 for(const[kind,size,table]of[['screenSaver',0xb34,NATIVE_SPECIAL_AREA_TABLES.screenSaver],['transitory',0xb08,NATIVE_SPECIAL_AREA_TABLES.transitory]]){
  const area=createNativeAreaStorage(f.heap,f.world.allocateNativePetConstruction(size),kind);area.field0=table;area.flag8=1;area.flag109=0;area.field9.set(ansi(kind));area.field110=null;area.field114=0;f.manager.field34.push({fieldc:area});f.manager.field38++;
 }
 assert.deepEqual(f.api.capture(),{captured:true,areas:3,actors:4});
 const before=[...f.stored],last=f.manager.field34.at(-1).fieldc,clone={...last.field0};Object.defineProperty(last,'field0',{get:()=>clone});assert.throws(()=>f.api.capture(),/unknown Host RTTI/);assert.deepEqual([...f.stored],before);
});

// The Playpen (port addition, docs petz/world/playpen.md) is a base Area: the checkpoint saves its Host as any room's.
test('the registered Playpen is saved through the base Area Host, under its own name',()=>{
 const f=fixture(),area=createNativeAreaStorage(f.heap,f.world.allocateNativePetConstruction(0xaf4),'area');
 area.field0=NATIVE_PLAYPEN_AREA_TABLES.root;area.flag8=1;area.flag109=0;area.field9.set(ansi('Playpen'));area.field110=null;area.field114=0;f.manager.field34.push({fieldc:area});f.manager.field38++;
 f.write("Host Playpen's ListSize",Uint8Array.of(7,0,0,0));
 assert.deepEqual(f.api.capture(),{captured:true,areas:2,actors:4});
 assert.equal(f.read("Host Playpen's ListSize",4),null,'an empty room: Host::Save removes the stale list');
 assert.equal(new DataView(f.read("Host Family Room's ListSize",4).buffer).getInt32(0,true),3,'the other rooms are saved as before');
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('refresh during a held-object interval sees the previous complete room and Case generation',()=>{
 const f=fixture({checkpoint:true});
 function caseRows(n){const count=new Uint8Array(4);new DataView(count.buffer).setInt32(0,n,true);f.write('Case ListSize',count);const names=new Uint8Array(n*260);for(let i=0;i<n;i++)names.set(ansi('\\Resource\\Toyz\\Toy '+i+'.toy'),i*260);f.write('Case NameInfo',names);}
 const checkpoint=()=>f.journal.transaction(()=>{const result=f.api.capture();if(result.captured)f.journal.commit();return result;});
 const fresh=()=>{const store=createBrowserOptionCheckpoint({storage:f.durable,namespace:'checkpoint'}).storage,key='checkpoint:80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00',record=JSON.parse(store.getItem(key)),value=name=>record.values.find(r=>r.name===name.toUpperCase()),bytes=name=>{const row=value(name);if(row.type!==1)return Uint8Array.from(row.bytes);const path=String.fromCharCode(...row.bytes.slice(0,-1)).toLowerCase();return Uint8Array.from(JSON.parse(store.getItem('checkpoint-files:lkv:'+path)));};return{count:new DataView(bytes('Case ListSize').buffer).getInt32(0,true),names:bytes('Case NameInfo'),room:bytes("Host Family Room's AlpoInfo")};};
 caseRows(7);assert.equal(checkpoint().captured,true);const before=fresh(),generation=f.stored.get('checkpoint:world-checkpoint.v1');
 // Model the transient interval after native input has attached a held actor:
 // all changes are in the working heap/options, never in the durable profile.
 f.world.global66a088.fieldc=f.parent;f.parent.execution.field140=999;f.heap.writePointer(f.area.field110,0,null);caseRows(8);
 assert.deepEqual(checkpoint(),{captured:false,reason:'pointer-capture'});assert.equal(f.stored.get('checkpoint:world-checkpoint.v1'),generation);assert.deepEqual(fresh(),before);
 f.world.global66a088.fieldc=null;f.heap.writePointer(f.area.field110,0,f.parent);assert.equal(checkpoint().captured,true);
 const after=fresh();assert.equal(after.count,8);assert.equal(after.names.length,2080);assert.equal(new DataView(after.room.buffer).getInt32(0x210,true),999);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('legacy OnceOnly with missing content keys is indistinguishable from a legitimately empty native save',()=>{
 const f=fixture(),before=[...f.stored];f.area.field114=0;f.parent.execution.field3430.field114=0;
 assert.equal(f.api.capture().captured,true);assert.deepEqual([...f.stored],before,'native empty HostSave deletes absent content keys and leaves OnceOnly unchanged');
});

test('unchanged native HostSave LKV truncate-and-rewrite performs no second durable publication',()=>{
 const f=fixture({checkpoint:true}),writes=[],truncated=[],set=f.durable.setItem,open=f.world.fopen;
 f.durable.setItem=(key,value)=>{writes.push(key);return set(key,value);};
 f.world.fopen=(path,mode)=>{const file=open(path,mode);if(mode==='wb'){const key='checkpoint-files:lkv:'+path.toLowerCase();truncated.push(key);assert.equal(f.journal.storage.getItem(key),'[]','real native large-option fopen truncates its staged LKV');}return file;};
 assert.equal(f.api.capture().captured,true);assert.equal(f.journal.commit(),true);assert.deepEqual(writes,['checkpoint:world-checkpoint.v1']);assert.equal(truncated.length,1);
 const generation=f.stored.get('checkpoint:world-checkpoint.v1'),before=f.heap.diagnostics().heapAllocations;
 writes.length=0;truncated.length=0;
 assert.equal(f.api.capture().captured,true);assert.equal(truncated.length,1);assert.equal(f.journal.dirty,true,'native temporary truncation marks working storage dirty');
 assert.equal(f.journal.commit(),false,'identical final bytes suppress publication');assert.deepEqual(writes,[]);assert.equal(f.journal.dirty,false);assert.equal(f.stored.get('checkpoint:world-checkpoint.v1'),generation);
 f.parent.execution.field140++;assert.equal(f.api.capture().captured,true);assert.equal(f.journal.commit(),true);assert.deepEqual(writes,['checkpoint:world-checkpoint.v1']);assert.notEqual(f.stored.get('checkpoint:world-checkpoint.v1'),generation);
 assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.files.diagnostics().openFiles,0);
});

test('saveable SnowLites are excluded by native ToyMatch without changing their live flags or room rows',()=>{
 const f=fixture({checkpoint:true});assert.equal(f.api.capture().captured,true);f.journal.commit();
 const expected=f.read("Host Family Room's AlpoInfo",3*0x2b4),generation=f.stored.get('checkpoint:world-checkpoint.v1');
 const module={container:'Area/Snow Scene.env',sha256:NATIVE_SNOW_SCENE_MODULE_SHA256};
 const lights=createNativeSnowSceneProps(f.world).construct('lights',f.world.allocateNativePetConstruction(0x3c74),module),s=lights.execution;
 assert.equal(s.flag366a,1,'original Lights constructor preserves inherited saveability');
 const members=[f.parent,f.extra,f.last,lights],storage=f.world.allocateNativePetConstruction(members.length*4);
 members.forEach((a,i)=>f.heap.writePointer(storage,i*4,a));const old=f.area.field110;f.area.field110=storage;f.area.field114=members.length;f.world.freeNativePetConstruction(old);
 const registry=[f.parent,f.nested,f.extra,f.last,lights],p=f.world.allocateNativePetConstruction(registry.length*4);
 registry.forEach((a,i)=>f.heap.writePointer(p,i*4,a));const previous=f.world.global66a85c;f.world.global66a85c=p;f.world.global66a860=registry.length;f.world.freeNativePetConstruction(previous);
 const before=f.heap.diagnostics();assert.equal(f.api.capture().captured,true);
 assert.deepEqual(f.read("Host Family Room's AlpoInfo",3*0x2b4),expected);assert.deepEqual(f.read("Host Family Room's ListSize",4),Uint8Array.of(3,0,0,0));
 assert.equal(f.journal.commit(),false,'temporary non-Toy actor adds no durable inventory rows');assert.equal(f.stored.get('checkpoint:world-checkpoint.v1'),generation);
 assert.equal(s.flag366a,1);assert.equal(f.area.field114,4);assert.equal(f.heap.readPointer(f.area.field110,12),lights);
 assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
});

function wildWestFixture(){const f=fixture({checkpoint:true}),area=createNativeAreaStorage(f.heap,f.world.allocateNativePetConstruction(0xcb0),'wildWest');area.field0=nativeWildWestAreaTables({container:'Area/Wild West.env',sha256:NATIVE_WILD_WEST_MODULE_SHA256}).root;area.flag8=1;area.flag109=0;area.field9.set(ansi('Family Room'));area.field110=f.area.field110;area.field114=f.area.field114;area.fieldc90=f.parent;area.fieldc98=f.extra;area.fieldc9c=f.last;f.parent.execution.field3b64=area;f.extra.execution.field3b64=area;f.last.execution.field3b64=area;f.manager.field34=[{fieldc:area}];f.manager.field38=1;f.manager.field4.fieldc=area;f.manager.field14.fieldc=area;return{...f,area};}

for(const [scene,layout,size,linkKey,tables,sha256] of [
 ['Fantasy Castle','fantasyCastle',0xca8,'fieldc8c',nativeFantasyCastleTables,NATIVE_FANTASY_CASTLE_MODULE_SHA256],
 ['Arabia','arabia',0xcb4,'fieldc98',nativeArabiaTables,NATIVE_ARABIA_MODULE_SHA256],
 ['South Seas','southSeas',0xcac,'fieldc90',nativeSouthSeasTables,NATIVE_SOUTH_SEAS_MODULE_SHA256],
])test(scene+' checkpoint follows KillTemp exact linked owner and direct Area parent without changing live ownership',()=>{
 for(const mode of ['temporary','exported','carried','unlinked','other-area-table','native-unsaveable']){
  const f=fixture({checkpoint:true}),area=createNativeAreaStorage(f.heap,f.world.allocateNativePetConstruction(size),layout);
  area.field0=mode==='other-area-table'?NATIVE_AREA_TABLES.root:tables({container:'Area/'+scene+'.env',sha256}).root;
  area.flag8=1;area.field9.set(ansi('Family Room'));area.field110=f.area.field110;area.field114=f.area.field114;area[linkKey].fieldc=mode==='unlinked'?null:f.parent;
  for(const a of[f.parent,f.extra,f.last])a.execution.field3b64=area;
  if(mode==='exported')f.parent.execution.field3b64=f.unvisited;
  if(mode==='carried')f.parent.execution.field3b64=f.extra.execution.field3430;
  f.manager.field34=[{fieldc:area}];f.manager.field38=1;f.manager.field4.fieldc=area;f.manager.field14.fieldc=area;
  if(mode==='native-unsaveable')f.parent.execution.flag366a=0;
  const before=f.heap.bytes(f.parent).slice(),link=area[linkKey].fieldc,diagnostics=f.heap.diagnostics();
  assert.equal(f.api.capture().captured,true);
  const count=f.read("Host Family Room's ListSize",4)[0],rows=f.read("Host Family Room's AlpoInfo",count*0x2b4);
  assert.deepEqual(Array.from({length:count},(_,i)=>new DataView(rows.buffer).getUint16(i*0x2b4+0x20c,true)),['temporary','native-unsaveable'].includes(mode)?[102,103]:[100,102,103],mode);
  assert.deepEqual(f.heap.bytes(f.parent),before);assert.equal(area[linkKey].fieldc,link);assert.equal(area.field114,3);assert.deepEqual(f.heap.diagnostics(),diagnostics);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('Salon exact Sponge/Towel owners are omitted even when exported or carried, while unrelated brushes survive',()=>{
 for(const mode of['in-room','exported','carried','cleared','other-area-table']){
  const f=fixture({checkpoint:true,toyNames:['Sponge','Blue Dog Brush','Towel','Wood Cat Brush']}),area=createNativeAreaStorage(f.heap,f.world.allocateNativePetConstruction(0xca0),'salon');
  area.field0=mode==='other-area-table'?NATIVE_AREA_TABLES.root:nativeSalonTables({container:'Area/Salon.env',sha256:NATIVE_SALON_MODULE_SHA256}).root;
  area.flag8=1;area.field9.set(ansi('Family Room'));area.field110=f.area.field110;area.field114=f.area.field114;
  area.fieldc6c=mode==='cleared'?null:f.parent;area.fieldc70=mode==='cleared'?null:f.extra;
  for(const actor of[f.parent,f.extra,f.last])actor.execution.field3b64=area;
  if(mode==='exported')for(const actor of[f.parent,f.extra])actor.execution.field3b64=f.unvisited;
  if(mode==='carried')for(const actor of[f.parent,f.extra])actor.execution.field3b64=f.last.execution.field3430;
  f.manager.field34=[{fieldc:area}];f.manager.field38=1;f.manager.field4.fieldc=area;f.manager.field14.fieldc=area;
  const before=[f.parent,f.extra,f.last].map(a=>f.heap.bytes(a).slice()),diagnostics=f.heap.diagnostics();
  assert.equal(f.api.capture().captured,true);
  const count=f.read("Host Family Room's ListSize",4)[0],rows=f.read("Host Family Room's AlpoInfo",count*0x2b4);
  assert.deepEqual(Array.from({length:count},(_,i)=>new DataView(rows.buffer).getUint16(i*0x2b4+0x20c,true)),['cleared','other-area-table'].includes(mode)?[100,102,103]:[103],mode);
  [f.parent,f.extra,f.last].forEach((a,i)=>assert.deepEqual(f.heap.bytes(a),before[i]));assert.deepEqual(f.heap.diagnostics(),diagnostics);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('Beach cleanup distinguishes direct themes/shell adjectives, unconditional crab ownership, and unrelated toys',()=>{
 for(const mode of['direct','carried','cleared-slots','other-adjective','other-area-table','unavailable-shell','query-error']){
  const f=fixture({checkpoint:true}),area=createNativeAreaStorage(f.heap,f.world.allocateNativePetConstruction(0xcb4),'beach');
  area.field0=mode==='other-area-table'?NATIVE_AREA_TABLES.root:nativeBeachTables({container:'Area/Beach.env',sha256:NATIVE_BEACH_MODULE_SHA256}).root;
  area.flag8=1;area.field9.set(ansi('Family Room'));area.field110=f.area.field110;area.field114=f.area.field114;
  const children=(host,actors)=>{const old=host.field110,p=f.world.allocateNativePetConstruction(actors.length*4);actors.forEach((a,i)=>{f.heap.writePointer(p,i*4,a);a.execution.field3b64=host;});host.field110=p;host.field114=actors.length;if(old)f.world.freeNativePetConstruction(old);};
  // Use the same toy class for every role: eligibility must follow source
  // slots, Host membership and adjective 2, never resource names/classes.
  children(f.parent.execution.field3430,[]);
  children(area,[f.parent,f.nested,f.extra,f.last]);
  area.fieldc6c.fieldc=mode==='cleared-slots'?null:f.parent;
  area.fieldca4=mode==='cleared-slots'?null:f.extra;
  f.last.execution.field3acc=mode==='other-adjective'?25:26;
  if(mode==='unavailable-shell'){f.last.execution.flag1c8=1;Object.defineProperty(f.last.execution,'field3acc',{get(){throw Error('unavailable shell must not reach adjective read');}});}
  if(mode==='carried'){children(area,[f.nested]);children(f.nested.execution.field3430,[f.parent,f.extra,f.last]);}
  f.manager.field34=[{fieldc:area}];f.manager.field38=1;f.manager.field4.fieldc=area;f.manager.field14.fieldc=area;
  const actors=[f.parent,f.nested,f.extra,f.last],before=actors.map(a=>f.heap.bytes(a).slice()),diagnostics=f.heap.diagnostics();
  if(mode==='query-error'){
   const error={nativeCode:19},stored=[...f.stored];Object.defineProperty(f.last.execution,'flag1c8',{get(){throw error;}});
   assert.throws(()=>f.api.capture(),e=>e===error);assert.deepEqual([...f.stored],stored);assert.deepEqual(f.heap.diagnostics(),diagnostics);actors.forEach((a,i)=>assert.deepEqual(f.heap.bytes(a),before[i]));continue;
  }
  const ids=name=>{const size=f.read('Host '+name+"'s ListSize",4),count=size?new DataView(size.buffer).getInt32(0,true):0,rows=count?f.read('Host '+name+"'s AlpoInfo",count*0x2b4):null;return Array.from({length:count},(_,i)=>new DataView(rows.buffer).getUint16(i*0x2b4+0x20c,true));};
  assert.equal(f.api.capture().captured,true);
  assert.deepEqual(ids('Family Room'),mode==='other-area-table'?[100,101,102,103]:mode==='cleared-slots'?[100,101,102]:mode==='other-adjective'?[101,103]:[101],mode);
  if(mode==='carried')assert.deepEqual(ids('Brush 101'),[100,103],'carried theme and shell survive, exact owned crab does not');
  actors.forEach((a,i)=>assert.deepEqual(f.heap.bytes(a),before[i]));assert.deepEqual(f.heap.diagnostics(),diagnostics);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('checkpoint filters exact Wild West temporary owners while exported finds and unrelated same-class toys remain saveable',()=>{
 const f=wildWestFixture(),flags=[f.parent,f.extra,f.last].map(a=>a.execution.flag366a),parents=[f.parent,f.extra,f.last].map(a=>a.execution.field3b64),before=f.heap.diagnostics();
 assert.deepEqual(f.api.capture(),{captured:true,areas:1,actors:4});assert.equal(f.read("Host Family Room's ListSize",4)[0],1);assert.equal(new DataView(f.read("Host Family Room's AlpoInfo",0x2b4).buffer).getUint16(0x20c,true),103,'unrelated class-identical toy and c9c survive');
 assert.deepEqual([f.parent,f.extra,f.last].map(a=>a.execution.flag366a),flags);assert.deepEqual([f.parent,f.extra,f.last].map(a=>a.execution.field3b64),parents);assert.equal(f.area.field114,3);assert.equal(f.area.fieldc90,f.parent);assert.equal(f.area.fieldc98,f.extra);assert.deepEqual(f.heap.diagnostics(),before);
 f.parent.execution.field3b64=f.unvisited;assert.equal(f.api.capture().captured,true);assert.equal(f.read("Host Family Room's ListSize",4)[0],2);const rows=f.read("Host Family Room's AlpoInfo",2*0x2b4);assert.deepEqual([0,1].map(i=>new DataView(rows.buffer).getUint16(i*0x2b4+0x20c,true)),[100,103],'exported slot owner remains eligible even while source c90 retains it');
});

test('failed filtered checkpoint rolls back storage and leaves native eligibility, ownership and dispatch unchanged',()=>{
 const f=wildWestFixture();f.journal.transaction(()=>{f.api.capture();f.journal.commit();});const generation=f.stored.get('checkpoint:world-checkpoint.v1'),bytes=f.read("Host Family Room's AlpoInfo",0x2b4).slice(),error={nativeCode:19};
 const original=f.world.invokeNativeHostSaveVirtual;f.world.invokeNativeHostSaveVirtual=(a,t,slot,...args)=>{assert.equal(a,f.last);assert.equal(t,a.execution.field0);if(slot===0x178)return a.execution.flag366a;throw error;};const installed=f.world.invokeNativeHostSaveVirtual;
 assert.throws(()=>f.journal.transaction(()=>{f.api.capture();f.journal.commit();}),e=>e===error);assert.equal(f.stored.get('checkpoint:world-checkpoint.v1'),generation);assert.deepEqual(f.read("Host Family Room's AlpoInfo",0x2b4),bytes);assert.equal(f.world.invokeNativeHostSaveVirtual,installed);assert.equal(f.parent.execution.flag366a,1);assert.equal(f.extra.execution.flag366a,1);assert.equal(f.area.fieldc90,f.parent);assert.equal(f.area.fieldc98,f.extra);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 if(original===undefined)delete f.world.invokeNativeHostSaveVirtual;else f.world.invokeNativeHostSaveVirtual=original;assert.equal(f.api.capture().captured,true);assert.equal(f.journal.commit(),false);
});

function pictureFixture(kind){
 const f=fixture({checkpoint:true});f.world.getNativeWildWestPosterStackBytes=(_a,n)=>new Uint8Array(n);
 const actor=kind==='poster'?createNativeWildWestPoster(f.world).construct(f.world.allocateNativePetConstruction(0x402c),{container:'Area/Wild West.env',sha256:NATIVE_WILD_WEST_MODULE_SHA256}):createNativeFamilyRoomPictureFrame(f.world).construct(f.world.allocateNativePetConstruction(0x402c),NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY[1]),s=actor.execution;
 s.field3694=-2;s.field3696.fill(0);s.field3696.set(ansi('Picture'));s.flag366a=1;s.field39a8=0;s.field3b64=f.area;
 const host=s.field3430;host.flag8=1;host.flag109=0;host.field9.fill(0);host.field9.set(ansi('Picture'));host.field110=null;host.field114=0;
 f.heap.writePointer(f.world.global66a85c,0,actor);f.world.global66a860=1;
 const filename=f.heap.bytes(actor,0x3c78,260),setPath=value=>{filename.fill(0);filename.set(ansi(value));};setPath('C:\\Petz\\Pictures\\first.bmp');
 const capture=()=>f.journal.transaction(()=>{f.api.capture();f.journal.commit();});
 const fresh=()=>{const storage=createBrowserOptionCheckpoint({storage:f.durable,namespace:'checkpoint'}).storage,heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=createBrowserOptionPlatform({storage,namespace:'checkpoint'}),world={...heap.hostServices,...platform.hostServices},options=createNativeOptionStorage(world),owner=options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000))),bytes=new Uint8Array(260),found=options.read(owner,"Picture -2's PictFile",bytes,260,1,0);assert.equal(platform.diagnostics().openKeys,0);return found?bytes.slice(0,bytes.indexOf(0)+1):null;};
 return{...f,actor,s,setPath,capture,fresh};
}

test('picture checkpoint survives abrupt refresh through native option reading without invoking destruction',()=>{
 for(const kind of ['frame','poster']){
  const f=pictureFixture(kind);f.shell.flag2d=0;const before=f.heap.diagnostics(),parent=f.s.field3b64,table=f.s.field0,flag=f.s.flag366a;
  assert.equal(f.fresh(),null);f.capture();assert.deepEqual(f.fresh(),ansi('C:\\Petz\\Pictures\\first.bmp'),kind);
  f.setPath('');f.capture();assert.deepEqual(f.fresh(),Uint8Array.of(0),'empty filename overwrites prior selection');
  assert.equal(f.s.field3b64,parent);assert.equal(f.s.field0,table);assert.equal(f.s.flag366a,flag);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('ordinary picture eligibility preserves native save flags while Wanted Poster filename always persists',()=>{
 for(const kind of ['frame','poster'])for(const mode of ['unsaveable','temporary']){
  const f=pictureFixture(kind);f.capture();const previous=f.fresh();
  if(mode==='unsaveable')f.s.flag366a=0;if(mode==='temporary')f.s.field39a8|=0x200;
  f.setPath('second.bmp');f.capture();assert.deepEqual(f.fresh(),kind==='poster'?ansi('second.bmp'):previous,kind+' '+mode);
 }
});

test('invalid picture bytes fail preflight and failed publication retains the previous complete picture and room generation',()=>{
 const f=pictureFixture('poster');f.capture();const before=f.stored.get('checkpoint:world-checkpoint.v1'),previous=f.fresh();
 f.heap.bytes(f.actor,0x3c78,260).fill(65);assert.throws(f.capture,/terminated picture/);assert.equal(f.stored.get('checkpoint:world-checkpoint.v1'),before);
 f.setPath('second.bmp');f.s.field3696.fill(65);assert.throws(f.capture,/terminated picture/);f.s.field3696.fill(0);f.s.field3696.set(ansi('Picture'));
 const set=f.durable.setItem;f.durable.setItem=()=>{throw Error('quota');};assert.throws(f.capture,/quota/);assert.equal(f.stored.get('checkpoint:world-checkpoint.v1'),before);assert.deepEqual(f.fresh(),previous);
 f.durable.setItem=set;f.capture();assert.deepEqual(f.fresh(),ansi('second.bmp'));assert.equal(f.heap.stackDiagnostics().frames,0);
});

// Clock495d00 persists this exact byte only during destruction in the EXE.
test('active mounted clock checkpoint retains native Physical option and all live owner bytes',()=>{
 const f=fixture({checkpoint:true}),module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Cuckoo Clock.toy'),actor=createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3cac),module),s=actor.execution;
 s.field3696.fill(0);s.field3696.set(ansi('Clock'));s.field3694=-2;s.field39a8=0;s.flag366a=1;s.flag3669=0;s.field3430.flag8=0;
 const registry=f.world.allocateNativePetConstruction(20);for(let i=0;i<4;i++)f.heap.writePointer(registry,i*4,f.heap.readPointer(f.world.global66a85c,i*4));f.heap.writePointer(registry,16,actor);f.world.global66a85c=registry;f.world.global66a860=5;
 f.shell.flag2d=0;const key="Clock -2's Physical",before=f.heap.bytes(actor).slice();f.write(key,Uint8Array.of(1));f.journal.transaction(()=>{f.api.capture();f.journal.commit();});assert.deepEqual(f.read(key,1),Uint8Array.of(0));assert.deepEqual(f.heap.bytes(actor),before);
 s.flag3669=1;f.journal.transaction(()=>{f.api.capture();f.journal.commit();});assert.deepEqual(f.read(key,1),Uint8Array.of(1));
 const restored=createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3cac),module);restored.execution.field3696.fill(0);restored.execution.field3696.set(ansi('Clock'));restored.execution.field3694=-2;assert.equal(restored.execution.flag3669,0);f.world.getNativeClockPropertyStackBytes=(_a,n)=>new Uint8Array(n);createNativeFamilyRoomToyInitialization(f.world).clockProperties(restored,0,null);assert.equal(restored.execution.flag3669,1,'fresh native clock properties read the committed floor-state byte');
 for(const gate of['not-saveable','borrowed']){s.flag3669=0;s.flag366a=gate==='not-saveable'?0:1;s.field39a8=gate==='borrowed'?0x200:0;f.api.capture();assert.deepEqual(f.read(key,1),Uint8Array.of(1),gate);}
 s.flag366a=1;s.field39a8=0;f.shell.flag2c=0;f.api.capture();assert.deepEqual(f.read(key,1),Uint8Array.of(1),'disabled world does not overwrite the prior checkpoint');
 assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.platform.diagnostics().openKeys,0);
});


test('frame live checkpoint restores floor and wall Physical through the actual native property reader',()=>{
 const f=pictureFixture('frame'),key="Picture -2's Physical";f.shell.flag2d=0;f.write(key,Uint8Array.of(0));
 for(const physical of[1,0]){
  f.s.flag3669=physical;const before=f.heap.bytes(f.actor).slice();f.capture();assert.deepEqual(f.read(key,1),Uint8Array.of(physical));assert.deepEqual(f.heap.bytes(f.actor),before);
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),storage=createBrowserOptionCheckpoint({storage:f.durable,namespace:'checkpoint'}).storage,platform=createBrowserOptionPlatform({storage,namespace:'checkpoint'}),groups=[],world={...heap.hostServices,...platform.hostServices,getNativePictureFrameStackBytes:(_a,n)=>new Uint8Array(n),selectNativePictureFrameSequence:(_film,group)=>groups.push(group),invokeNativePictureFrameVirtual:(_a,_t,slot)=>{assert.equal(slot,0x2ec);}},api=createNativeFamilyRoomPictureFrame(world);
  world.global6658d0=createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
  const actor=api.construct(world.allocateNativePetConstruction(0x402c),NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY[1]);actor.execution.field3694=-2;actor.execution.field3696.fill(0);actor.execution.field3696.set(ansi('Picture'));api.initializeProperties(actor,0,null);
  assert.equal(actor.execution.flag3669,physical);assert.deepEqual(groups,physical?[]:['HangingA']);if(!physical)assert.equal(actor.execution.field3b6c,-50000);assert.equal(heap.stackDiagnostics().frames,0);assert.equal(platform.diagnostics().openKeys,0);
 }
 for(const gate of['unsaveable','temporary']){f.s.flag3669=1;f.s.flag366a=gate==='unsaveable'?0:1;f.s.field39a8=gate==='temporary'?0x200:0;f.capture();assert.deepEqual(f.read(key,1),Uint8Array.of(0));}
});
test('a native button flag left set after a popup release only blocks capture while that button is physically down',()=>{for(const[flag,id]of[['flag2da',1],['flag2d0',2]]){let held=false;const f=fixture({buttonDown:x=>x===id&&held});f.shell[flag]=1;assert.equal(f.api.capture().captured,true,flag);held=true;const before=[...f.stored];assert.deepEqual(f.api.capture(),{captured:false,reason:'pointer-capture'});assert.deepEqual([...f.stored],before);}});

import {createNativeCaseCleanup} from '../../web/petz/native-case-cleanup.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
test('explicit Salon duplicate cleanup removes restored rows from the next native checkpoint',()=>{
 const f=fixture({checkpoint:true,toyNames:['Sponge','Towel','Sponge','Towel']}),area=createNativeAreaStorage(f.heap,f.world.allocateNativePetConstruction(0xca0),'salon');
 area.field0=nativeSalonTables({container:'Area/Salon.env',sha256:NATIVE_SALON_MODULE_SHA256}).root;area.flag8=1;area.field9.set(ansi('Family Room'));
 area.field10c=3;
 const actors=[f.parent,f.nested,f.extra,f.last];area.field110=f.world.allocateNativePetConstruction(16);area.field114=4;
 actors.forEach((a,i)=>{f.heap.writePointer(area.field110,i*4,a);a.execution.field3b64=area;a.execution.flag365d=0;a.execution.field3430.field114=0;});
 area.fieldc6c=f.parent;area.fieldc70=f.nested;
 f.manager.field34=[{fieldc:area}];f.manager.field38=1;f.manager.field4.fieldc=area;f.manager.field14.fieldc=area;
 f.world.global66a820=area;
 const caseActor={execution:{field0:NATIVE_CASE_TABLES.root,field3430:{},field3c60:1}};f.world.setNativeCaseSize4e2b90=()=>{};
 createNativeCaseCleanup(f.world).cleanUpPlaypen(caseActor,1,true);
 assert.deepEqual(actors.map(a=>a.execution.flag1c8),[0,0,1,1]);
 assert.equal(f.api.capture().captured,true);
 assert.equal(f.read("Host Family Room's ListSize",4),null);
 assert.equal(f.read("Host Family Room's AlpoInfo",4*0x2b4),null,'neither temporary pair nor unavailable extras can be restored');
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

import {createNativeNurseryPropConstruction} from '../../web/petz/native-nursery-prop-construction.js';
import {NATIVE_NURSERY_MODULE_SHA256} from '../../web/petz/native-nursery-construction.js';
function windowCheckpointFixture(kind='window'){
 const f=fixture({checkpoint:true}),module={container:'Area/Nursery.env',sha256:NATIVE_NURSERY_MODULE_SHA256};
 const actor=createNativeNurseryPropConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c74),module,kind),s=actor.execution;
 s.field3696.fill(0);s.field3696.set(ansi('Window'));s.field3694=-2;s.flag3c60=1;s.flag366a=0;s.field39a8=0x200;s.field3430.flag8=0;
 const registry=f.world.allocateNativePetConstruction(20);for(let i=0;i<4;i++)f.heap.writePointer(registry,i*4,f.heap.readPointer(f.world.global66a85c,i*4));f.heap.writePointer(registry,16,actor);f.world.global66a85c=registry;f.world.global66a860=5;
 const key="Window -2's Open",capture=()=>f.journal.transaction(()=>{const result=f.api.capture();assert.equal(result.captured,true);f.journal.commit();});
 const fresh=()=>{const storage=createBrowserOptionCheckpoint({storage:f.durable,namespace:'checkpoint'}).storage,heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=createBrowserOptionPlatform({storage,namespace:'checkpoint'}),world={...heap.hostServices,...platform.hostServices},reader=createNativeOptionStorage(world),root=reader.initialize(heap.registerStaticStorage(new Uint8Array(0x3000))),out=new Uint8Array(1);return reader.read(root,key,out,1,3,0)?out:null;};
 return{...f,actor,s,key,capture,fresh};
}
test('live Nursery Window checkpoint restores exact signed-key byte without changing actor bytes',()=>{
 const f=windowCheckpointFixture();f.shell.flag2d=0;const owner=f.heap.owner(f.actor),before=f.heap.bytes(f.actor).slice();f.capture();assert.deepEqual(f.fresh(),Uint8Array.of(1));assert.equal(f.heap.owner(f.actor),owner);assert.deepEqual(f.heap.bytes(f.actor).slice(),before);
 f.api.accept();f.s.flag3c60=0;f.journal.transaction(()=>{f.api.capture({unchangedStorage:true});f.journal.commit();});assert.deepEqual(f.fresh(),Uint8Array.of(0));assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Mobile and forged Window table do not write the Window option',()=>{
 for(const kind of ['mobile','forged']){const f=windowCheckpointFixture(kind==='mobile'?'mobile':'window');if(kind==='forged')f.s.field0={...f.s.field0};f.world.castNativeHost=(actor)=>actor;f.capture();assert.equal(f.fresh(),null);}
});
test('Window malformed key and failed publication retain complete previous generation and native state',()=>{
 const f=windowCheckpointFixture();f.capture();const generation=f.stored.get('checkpoint:world-checkpoint.v1');f.s.flag3c60=0;const before=f.heap.bytes(f.actor).slice();
 const set=f.durable.setItem;f.durable.setItem=()=>{throw Error('quota');};assert.throws(f.capture,/quota/);assert.equal(f.stored.get('checkpoint:world-checkpoint.v1'),generation);assert.deepEqual(f.fresh(),Uint8Array.of(1));assert.deepEqual(f.heap.bytes(f.actor).slice(),before);f.durable.setItem=set;
 f.s.field3696.fill(65);assert.throws(f.capture,/terminated Nursery Window/);assert.equal(f.stored.get('checkpoint:world-checkpoint.v1'),generation);f.s.field3696.fill(0);f.s.field3696.set(ansi('Window'));f.capture();assert.deepEqual(f.fresh(),Uint8Array.of(0));
});
test('a capture leaves pointer numbering as it found it, whether or not it had anything to save',()=>{
 const f=fixture({checkpoint:true}),numbered=()=>f.heap.token(f.world.allocateNativePetConstruction(4));
 // The Area is numbered by the game long before any capture (the scene manager stores it).
 const holder=f.world.allocateNativePetConstruction(8);f.heap.writePointer(holder,0,f.area);f.heap.writePointer(holder,4,f.unvisited);
 const first=numbered();
 assert.deepEqual(f.api.capture(),{captured:true,areas:1,actors:4});f.api.accept();
 assert.equal(numbered(),first+1,'the numbers of the save vectors and frame went back to the counter');
 assert.deepEqual(f.api.capture({unchangedStorage:true}),{captured:true,areas:1,actors:4});assert.equal(numbered(),first+2,'a capture that reuses the last one');
 f.shell.flag2c=0;assert.equal(f.api.capture().captured,false);f.shell.flag2c=1;assert.equal(numbered(),first+3,'a refused capture');
 assert.ok(f.read("Host Family Room's AlpoInfo",3*0x2b4),'and the room was saved');
});
