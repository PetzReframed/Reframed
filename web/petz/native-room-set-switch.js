import {createNativeAreaRegistration} from './native-area-registration.js';
import {createNativeOberonAreaLoading} from './native-oberon-area-loading.js';
import {createNativeAreaHeadDeletion,nativeAreaOwnedActorOffsets} from './native-area-head-deletion.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeOberonInitialization} from './native-oberon-initialization.js';
import {registerRestoredAreas} from './native-restored-areas.js';
import {restoredExclusiveRooms} from './native-restored-area-tables.js';
import {restoredRoomInventory} from './native-restored-room-inventory.js';
import {isEditionSpecificRoomActor,isSavedGardenPlant,reserveInactiveRoomObjects} from './native-restored-host-rows.js';
import {isSavedOutletLight} from './native-restored-room-outlets.js';
import {nativeRuntimePointerKey} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage} from './native-actor-storage.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeWorldUpdate} from './native-world-update.js';
import {createNativeGotoMenu} from './native-goto-menu.js';
import {isPetz5OnlyRoom} from './native-room-hosts.js';

const counterparts = new Set(Object.values(restoredRoomInventory).filter(row=>row.module)
  .map(row=>row.module[0].slice(5,-4)));
const variantRooms = new Set([...counterparts,...restoredExclusiveRooms]);
function ansi(bytes) {
  if(typeof bytes==='string')return bytes;
  if(!(bytes instanceof Uint8Array))return '';
  const end=bytes.indexOf(0);
  return String.fromCharCode(...(end<0?bytes:bytes.subarray(0,end)));
}

export function nativeRoomSwitchDestination(name,mode,current,rooms) {
  if(rooms.has(name))return rooms.get(name);
  if(variantRooms.has(name)||(mode==='restored'&&isPetz5OnlyRoom(name)))return rooms.get('Family Room');
  return current;
}

// Derived deleting heads destroy these direct owners before destroying their
// Host. A native toy download can be such a fixture as well as a room child.
export function nativeRoomOwnedActors(heap,rooms,adoption) {
  const owned=new Set();
  function keep(actor){if(actor)owned.add(nativeRuntimePointerKey(actor));}
  keep(adoption);
  for(const area of rooms.values()){
    keep(area.field21c);
    for(let i=0;i<area.field684;i++)keep(heap.readPointer(area.field680,4*i));
    for(const offset of nativeAreaOwnedActorOffsets(area))keep(area['field'+offset.toString(16)]);
  }
  return owned;
}

export function createNativeRoomSetSwitch({world,heap,setResourceProfile,registerExclusiveModules,runTask,onFatal}) {
  const manager=world.global66a810,registration=createNativeAreaRegistration(world);
  const names=area=>ansi(heap.bytes(area,0x32a,50));
  const areas=()=>manager.sceneReferences.slice(0,manager.field38).map(ref=>ref.fieldc).filter(Boolean);
  function capture() {
    return {rooms:new Map(areas().map(area=>[names(area),area]).filter(([name])=>variantRooms.has(name))),
      adoption:world.global66aacc,data:world.restoredRoomSet};
  }
  let active=world.restoredRoomSet?'restored':'classic',fault=null;
  function fatal(error) {
    fault=error;
    onFatal?.(error);
    throw error;
  }
  const graphs=new Map([[active,capture()]]), incomplete=new Set();
  const originalOrder=new Map(areas().map((area,i)=>[names(area),i]));
  // Preserve the original controller traversal, including its destructor
  // order, across remove/add operations for counterpart rooms.
  function restoreOrder(){
    const ordered=areas().sort((a,b)=>(originalOrder.get(names(a))??Infinity)-(originalOrder.get(names(b))??Infinity));
    const references=manager.sceneReferences;
    for(let i=0;i<ordered.length;i++)if(references[i].fieldc!==ordered[i])
      registration.assign(references[i],ordered[i]);
  }
  const attach=rooms=>{for(const area of rooms)registration.add(manager,area);};
  const detach=rooms=>{for(const area of rooms)registration.removeScene(manager,area);};
  let dormantActors=new WeakSet();
  world.isDormantRoomActor=actor=>dormantActors.has(nativeRuntimePointerKey(actor));
  const actors=()=>manager.actors.slice(0,manager.actorCount).filter(Boolean)
    .map(pointer=>pointer.execution?pointer:createNativeActorStorage(heap,pointer));
  function rememberDormantActors() {
    dormantActors=new WeakSet();
    const dormant=new Set(Array.from(incomplete,nativeRuntimePointerKey));
    for(const [profile,graph] of graphs)if(profile!==active)
      for(const area of graph.rooms.values())dormant.add(nativeRuntimePointerKey(area));
    const registered=actors();
    const parents=new Map(registered.map(actor=>[nativeRuntimePointerKey(actor.execution.field3430),actor]));
    for(const actor of registered) {
      let parent=actor.execution.field3b64;
      const seen=new Set();
      while(parent&&!seen.has(parent)){
        const key=nativeRuntimePointerKey(parent);
        if(dormant.has(key)){dormantActors.add(nativeRuntimePointerKey(actor));break;}
        seen.add(parent);
        parent=parents.get(key)?.execution.field3b64;
      }
    }
  }
  world.destroyDormantRoomAreas=()=>{
    const previousAdoption=world.global66aacc;
    const destroy=area=>{
      const head=area['field'+(area.field4.field4+4).toString(16)];
      createNativeAreaHeadDeletion(world).invoke(area,head,head.field0,8,1);
    };
    world.retiringDormantRoom=true;
    try {
      for(const [profile,graph] of graphs)if(profile!==active) {
        world.global66aacc=graph.adoption;
        for(const area of graph.rooms.values())destroy(area);
      }
      for(const area of incomplete)destroy(area);
    } finally {
      world.global66aacc=previousAdoption;
      world.retiringDormantRoom=false;
    }
  };
  function configure(mode,data) {
    world.restoredRoomSet=mode==='restored'?data:null;
    world.restoredFamilyRoom=mode==='restored';
    setResourceProfile(mode);
    reserveInactiveRoomObjects(world);
  }
  function privateRow(room,row,actor) {
    if(actor)return (active==='classic'||room==='Back Yard')&&isEditionSpecificRoomActor(room,row,actor);
    return room==='Back Yard'?isSavedGardenPlant(row,world,actor):isSavedOutletLight(room,row,world);
  }
  function prepare(mode,data) {
    const source=graphs.get(active);
    detach(source.rooms.values());
    const previous=new Set(areas());
    const oldFilter=world.nativeSwitchLoadRoomRow;
    try {
      configure(mode,data);
      if(mode==='restored')registerExclusiveModules();
      world.nativeSwitchLoadRoomRow=(host,privateName,row)=>{
        const room=ansi(host.field9);
        return !counterparts.has(room)||privateName!==null||(mode==='classic'&&privateRow(room,row));
      };
      // Family Room and Adoption Center have explicit startup loads even on
      // installations whose Go To catalog omits their rows.
      const downloads=createNativeDownloadLoading(world,heap),oberon=createNativeOberonInitialization(world);
      for(const name of ['Family Room','Adoption Center']){
        const value=downloads.load(4,'\\Resource\\Area\\'+name+'.env',0);
        if(!oberon.castDownload(value))throw Error('Could not load '+name);
      }
      createNativeOberonAreaLoading(world).load(manager);
      if(mode==='restored')registerRestoredAreas(world,heap);
      const target=capture();
      if(!target.rooms.has('Family Room'))throw Error('Room switch requires a Family Room');
      graphs.set(mode,target);
    } finally {
      const created=areas().filter(area=>!previous.has(area));
      if(!graphs.has(mode))for(const area of created)incomplete.add(area);
      detach(created);
      world.nativeSwitchLoadRoomRow=oldFilter;
      configure(active,source.data);
      world.global66aacc=source.adoption;
      attach(source.rooms.values());
      restoreOrder();
      if(graphs.has(mode))rememberDormantActors();
    }
  }
  function moveSharedObjects(source,target) {
    const membership=createNativeSceneMembership(world);
    const row=new Uint8Array(0x2b4),fields=new DataView(row.buffer);
    const owned=nativeRoomOwnedActors(heap,source.rooms,source.adoption);
    for(const [name,area] of source.rooms){
      const to=target.rooms.get(name);
      if(!to)continue;
      // Host child order also determines drawing order for equal-depth toys.
      for(let i=0;i<area.field114;i++){
        const pointer=heap.readPointer(area.field110,i*4);
        if(!pointer||owned.has(nativeRuntimePointerKey(pointer)))continue;
        const actor=pointer.execution?pointer:createNativeActorStorage(heap,pointer);
        const state=actor.execution;
        if(!/[.](toy|clo)$/i.test(ansi(state.field3896)))continue;
        if(name==='Back Yard'||name==='Family Room'||name==='Kitchen'){
          row.set(state.field3896.subarray(0,260));
          fields.setInt32(0x208,state.field399c,true);
          if(privateRow(name,row,actor))continue;
        }
        membership.rebindEquivalentArea(actor,to);
      }
    }
  }
  return async function switchRoomSet(mode,data) {
    if(fault)throw fault;
    if(mode!=='classic'&&mode!=='restored')throw Error('Unknown room set');
    const current=world.global66a820,name=names(current);
    if(mode===active)return {roomSet:mode,room:name};
    if(mode==='restored'&&!data)throw Error('Missing restored rooms');
    if(!graphs.has(mode)){
      try{prepare(mode,data);}catch(error){fatal(error);}
    }
    const source=graphs.get(active),target=graphs.get(mode);
    const destination=nativeRoomSwitchDestination(name,mode,current,target.rooms);
    function activate() {
      world.restoreWideRoomAreas?.();
      moveSharedObjects(source,target);
      detach(source.rooms.values());
      attach(target.rooms.values());
      restoreOrder();
      configure(mode,target.data);
      world.global66aacc=target.adoption;
      active=mode;
      world.assignWorldSceneReference(manager.field14,destination);
      createNativeGotoMenu(world).build(world.global658868);
    }
    let leaving=false;
    try {
      if(current===destination){leaving=true;activate();}
      else await runTask(createNativeWorldUpdate(world.getShlGlobals(),world)
        .transitionOrPauseTask({destination,activate,leaving(){leaving=true;}}));
      // Native entry has now moved the live pets, Case, cursor and held objects.
      rememberDormantActors();
    } catch(error) {
      if(leaving)fatal(error);
      throw error;
    }
    return {roomSet:mode,room:names(destination)};
  };
}
