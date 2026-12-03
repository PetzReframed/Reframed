import {createNativeAreaRegistration} from './native-area-registration.js';
import {createNativeOberonAreaLoading} from './native-oberon-area-loading.js';
import {createNativeRestoredAreaLifecycle} from './native-restored-area-lifecycle.js';
import {registerRestoredAreas} from './native-restored-areas.js';
import {restoredExclusiveRooms} from './native-restored-area-tables.js';
import {restoredRoomInventory} from './native-restored-room-inventory.js';
import {isSavedGardenPlant,reserveInactiveRoomObjects} from './native-restored-host-rows.js';
import {isSavedOutletLight} from './native-restored-room-outlets.js';
import {createNativeHostObjectSaving} from './native-host-object-saving.js';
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

export function createNativeRoomSetSwitch({world,heap,setResourceProfile,registerExclusiveModules,runTask}) {
  const manager=world.global66a810,registration=createNativeAreaRegistration(world);
  const names=area=>ansi(heap.bytes(area,0x32a,50));
  const areas=()=>manager.sceneReferences.slice(0,manager.field38).map(ref=>ref.fieldc).filter(Boolean);
  function capture() {
    return {rooms:new Map(areas().map(area=>[names(area),area]).filter(([name])=>variantRooms.has(name))),
      adoption:world.global66aacc,data:world.restoredRoomSet};
  }
  let active=world.restoredRoomSet?'restored':'classic';
  const graphs=new Map([[active,capture()]]), incomplete=new Set();
  const attach=rooms=>{for(const area of rooms)registration.add(manager,area);};
  const detach=rooms=>{for(const area of rooms)registration.removeScene(manager,area);};
  world.registerDormantAreasForDestruction=()=>{
    for(const [profile,graph] of graphs)if(profile!==active)attach(graph.rooms.values());
    attach(incomplete);
  };
  function configure(mode,data) {
    world.restoredRoomSet=mode==='restored'?data:null;
    world.restoredFamilyRoom=mode==='restored';
    setResourceProfile(mode);
    reserveInactiveRoomObjects(world);
  }
  function privateRow(room,row,actor) {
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
    }
  }
  function moveSharedObjects(source,target) {
    const membership=createNativeSceneMembership(world),saving=createNativeHostObjectSaving(world);
    const destination=new Map();
    for(const [name,area] of source.rooms)if(target.rooms.has(name))destination.set(area,[name,target.rooms.get(name)]);
    for(const actor of Array.from(manager.actors).slice(0,manager.actorCount)) {
      const state=actor?.execution,pair=destination.get(state?.field3b58?.fieldc);
      if(!pair||!/[.](toy|clo)$/i.test(ansi(state.field3896)))continue;
      const [name,to]=pair;
      if((name==='Back Yard'||name==='Family Room'||name==='Kitchen')&&
          privateRow(name,saving.snapshot(new Uint8Array(0x2b4),actor),actor))continue;
      membership.moveToArea(manager,actor,to,-1);
    }
  }
  return async function switchRoomSet(mode,data) {
    if(mode!=='classic'&&mode!=='restored')throw Error('Unknown room set');
    const current=world.global66a820,name=names(current);
    if(mode===active)return {roomSet:mode,room:name};
    if(mode==='restored'&&!data)throw Error('Missing restored rooms');
    if(!graphs.has(mode))prepare(mode,data);
    const source=graphs.get(active),target=graphs.get(mode);
    const destination=nativeRoomSwitchDestination(name,mode,current,target.rooms);
    function activate() {
      moveSharedObjects(source,target);
      detach(source.rooms.values());
      attach(target.rooms.values());
      configure(mode,target.data);
      world.global66aacc=target.adoption;
      active=mode;
      world.assignWorldSceneReference(manager.field14,destination);
      createNativeGotoMenu(world).build(world.global658868);
    }
    if(current===destination)activate();
    else await runTask(createNativeWorldUpdate(world.getShlGlobals(),world).transitionOrPauseTask({destination,activate}));
    return {roomSet:mode,room:names(destination)};
  };
}
