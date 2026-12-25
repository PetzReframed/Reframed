import {isNativeFrameActorTable} from './native-world-frame-actor-drawing.js';
import {createNativeSnowball} from './native-snowball.js';
import {createNativeSurprise} from './native-surprise.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeKitchenProp} from './native-kitchen-props.js';
import {nativeKitchenPropKind,nativeScenePropModule} from './native-kitchen-prop-tables.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {createNativeSpriteHole} from './native-sprite-hole.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {isNativeFootprintTable} from './native-footprint.js';
import {createNativeAlpoGrabbed} from './native-alpo-grabbed.js';
import {isNativeBreedHostVtable} from './native-breed-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage} from './native-actor-storage.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativePetStartupWorldReferences,castNativeStartupAlpoSprite} from './native-pet-startup-world-references.js';
import {nativeFamilyRoomToyKind,isNativeFamilyRoomToyPlainRemoval} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeCaseTable,NATIVE_CASE_TABLES} from './native-case-construction.js';
import {createNativeCaseGeometry} from './native-case-geometry.js';
import {nativeFamilyRoomBackgroundKind,createNativeFamilyRoomBackground,familyRoomWeatherBounds} from './native-family-room-background.js';
import {isNativeAdoptionBackgroundTable} from './native-adoption-background-construction.js';
import {NATIVE_DOOR_TABLES,createNativeAdoptionDoor} from './native-adoption-door.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {createNativeAdoptionGeometry} from './native-adoption-geometry.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeSpriteShel,nativeSpriteShelDrops} from './native-sprite-shel.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeWeatherParticleKind} from './native-weather-particles.js';
import {createNativeToyRagdoll} from './native-toy-ragdoll.js';
import {createNativeKitchenCabinet,isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {createNativeLairPhases} from './native-lair-phases.js';
import {NATIVE_HART_TABLES,createNativeHartConstruction} from './native-hart-construction.js';
// ToySprite::Added4ebdb0 follows base4a7e70 then conditionally refreshes its
// visible Filmstrip. The constructed empty held reference is a real base branch.
export function createNativeToySceneMembership(world){
 let refreshPlayback;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw new Error(`Native toy scene membership requires ${name}.`);const value=world[name].call(world,...args);if(value?.then)throw new Error(`Native toy scene membership requires synchronous ${name}.`);return value;};
 const nil=value=>value===null||value===0;
 // Complete Alpo Added4a7e70..4a7ee3 / Removed4a7ef0..4a7f63.
 // The intrusive Case reference is retired before the holder is reread.
 function baseScene(actor,scene,added){
  const s=actor.execution,key=added?'field3c48':'field3c38';if(nil(s[key]))return;
  const ref=world.getPetStartupCaseReference===undefined?createNativePetStartupWorldReferences(world).caseReference():call('getPetStartupCaseReference');
  const target=ref.fieldc,match=scene===(nil(target)?null:target.execution.field3430),next=ref.field4;
  if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}
  if(match){const args=[added?1:0,actor,s[key],0];if(world.notifyNativeToySceneEvent===undefined)createNativeAlpoDestruction(world).notify(...args);else call('notifyNativeToySceneEvent',...args);}
 }
 function added(actor,scene){
  const s=actor.execution;if(world.invokeNativeToyAlpoAdded===undefined)baseScene(actor,scene,true);else if(!nil(s.field3c3c.fieldc))call('invokeNativeToyAlpoAdded',actor,scene);
  if(nil(s.field3c24)||!s.flag3666)return;
  const get=index=>{const table=s.field0;if(isNativeEnchantedBoxTable(table)||nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table))return s[`field${(0x3ac4+index*4).toString(16)}`];return call('invokeNativeToySceneVirtual',actor,table,0x18c,index);};
  if(get(4)!==-1||get(5)!==-1||scene.field10c===3)return;
  if(world.invokeNativeToySceneVirtual!==undefined)return call('invokeNativeToySceneVirtual',actor,s.field0,0x1f8);
  return refresh(actor);
 }
 // AlpoSprite4a7f70: copy current bounds before testing the dirty flag;
 // a successful Filmstrip step publishes bounds before touching the parent.
 function invokeGeometry(owner,table,slot,...args){
   const state=owner.execution;
   if(world.invokeNativeToySceneVirtual!==undefined)return call('invokeNativeToySceneVirtual',owner,table,slot,...args);
   if(slot===0x1ac&&(isNativeBreedVtable(table)||table===NATIVE_MOUSE_SPRITE_TABLES.root||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)))return; //4ad580 RET4 (MouseSprite 5b7124+1ac too: a toy a Mouse carries fixes its parent)
   if(nativeWeatherParticleKind(table)){
    if(slot===0x28)return {field0:state.field140,field4:state.field144,field8:state.field148,fieldc:state.field14c};
    if(slot===0x2c)return createNativeAlpoDrawPoint(owner,world).setDrawRect(...args);
    if(slot===0x1ac)return; //4ad580 RET4
   }
   if(isNativeEnchantedBoxTable(table)||nativeNurseryPropKind(table)||nativeKitchenPropKind(table)||isNativeKitchenCabinetTable(table)||isNativeFootprintTable(table)||isNativeCaseTable(table)||nativeFamilyRoomBackgroundKind(table)||isNativeAdoptionBackgroundTable(table)||nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)||table===NATIVE_DOOR_TABLES.root||isNativeAdoptionSpriteTable(table)){
    if(slot===0x28)return {field0:state.field140,field4:state.field144,field8:state.field148,fieldc:state.field14c};
    if(slot===0x2c)return createNativeAlpoDrawPoint(owner,world).setDrawRect(...args);
    if(slot===0x1ac&&['circuswagon','circusprop','circusart','circuspump','westprop','westdoor','westposter','westpump','westhandle','westtrough','westwater','westgopher','westhummingbird','feederbird','legacysnowflake','minigamesmoke','prairiedoggame','prairiedogtile','prairiedogcompetitor','prairiedogaway','prairiedoggopher','prairiedoggrid','scarabcrunchgame','scarabcobra','scarabscarab','scarabbutton','scarabbackground','scarabdisplay','scarabsmoke','scarabvase','bonezgame','bonezbonez','boneztile','boneznote','knightgame','knightarm','knightarmhead','knighthead','knightblue','knightrock','knightpaper','knightscissor','knightred','knightscoreboard'].includes(nativeKitchenPropKind(table)))return nativeScenePropModule(nativeKitchenPropKind(table)).factory(world).invoke(owner,table,slot,...args);
    if(slot===0x1ac&&nativeKitchenPropKind(table)?.startsWith('oc'))return nativeScenePropModule(nativeKitchenPropKind(table)).factory(world).invoke(owner,table,slot,...args); //obstacle course game and children (+1ac inherited: nothing)
    if(slot===0x1ac&&isNativeKitchenCabinetTable(table))return createNativeKitchenCabinet(world).fixRects(owner,...args); //Sprite_Cabn 4e0140
    if(slot===0x1ac&&(nativeNurseryPropKind(table)||nativeKitchenPropKind(table)==='window'||nativeKitchenPropKind(table)==='vaselid'||nativeKitchenPropKind(table)==='yardleaf'||nativeKitchenPropKind(table)==='yardprop'||['atmonkey','atweather','atcloudy','fcarmor','fcarm','fcknight','fcbook','snowground','snowlights','snowsmoke','snowtree','snowgeesens','snowgeeseew'].includes(nativeKitchenPropKind(table))||isNativeFootprintTable(table)))return;
    if(slot===0x1ac&&nativeKitchenPropKind(table)==='sink')return createNativeKitchenProp(world,table).invoke(owner,table,slot,...args); //Kitchen Sink 10002270
    if(slot===0x1ac&&nativeKitchenPropKind(table)==='salonclosetcase')return createNativeKitchenProp(world,table).invoke(owner,table,slot,...args); //Sprite_CClo FixRects 4e61e0 (a garment taken from it)
    if(slot===0x1ac&&nativeFamilyRoomToyKind(table)==='hole')return createNativeSpriteHole(world).update(owner,...args); //49be40
    if(slot===0x1ac&&isNativeCaseTable(table))return createNativeCaseGeometry(world).update(owner,...args);
    if(slot===0x1ac&&nativeFamilyRoomBackgroundKind(table)){return createNativeFamilyRoomBackground(world).invoke(owner,table,slot,...args);}
    if(slot===0x1ac&&(isNativeAdoptionBackgroundTable(table)||nativeWeatherParticleKind(table)))return; //4ad580 RET4
    if(slot===0x1ac&&table===NATIVE_DOOR_TABLES.root)return createNativeAdoptionDoor(world).updateGeometry(owner,...args);
    if(slot===0x1ac&&isNativeAdoptionSpriteTable(table))return createNativeAdoptionGeometry(world).update(owner,...args);
    if(slot===0x1ac)return createNativeAdoptionStarterToyInitialization(world).invoke(owner,table,slot,...args);
   }
   if(slot===0x1ac&&isNativeLairTable(table))return createNativeLairPhases(world).geometry(owner,...args); //Sprite_Lair FixRects 49ce20 (a pet or Mouse in it gains or loses a child)
   if(slot===0x1ac&&table===NATIVE_HART_TABLES.root)return createNativeHartConstruction(world).updateGeometry(owner,...args); //Sprite_Hart FixRects 4e8b20
   if(slot===0x28&&table===NATIVE_HART_TABLES.root)return {field0:state.field140,field4:state.field144,field8:state.field148,fieldc:state.field14c}; //420c10 (RunUpdate's 4a7f70)
   if(slot===0x2c&&table===NATIVE_HART_TABLES.root)return createNativeAlpoDrawPoint(owner,world).setDrawRect(...args); //4a8040
   return call('invokeNativeToySceneVirtual',owner,table,slot,...args);
 }
 function refresh(actor){
  const s=actor.execution,invoke=(owner,slot,...args)=>invokeGeometry(owner,owner.execution.field0,slot,...args);
  const source=invoke(actor,0x28),rect={field0:source.field0,field4:source.field4,field8:source.field8,fieldc:source.fieldc};
  if(!s.flag3690)return;
  const film=s.field3c24;s.flag3690=0;
  if(!nil(film)&&(((world.stepNativeToyFilmstrip435da0===undefined?(refreshPlayback??=createNativeFilmstripPlayback(world)).step(film,rect):call('stepNativeToyFilmstrip435da0',film,rect))&255)!==0)){
   // Keep the weather actor's dirty rectangle large enough for the entire window.
   const windowWeather=nativeFamilyRoomBackgroundKind(s.field0)==='weather';
   invoke(actor,0x2c,windowWeather?familyRoomWeatherBounds(world,rect):rect);
   const cast=()=>{const host=s.field3b64;if(nil(host))return null;if(world.castNativeHost===undefined)return castNativeStartupAlpoSprite(host,unknown=>call('castNativeHost',actor,unknown,'AlpoSprite'));let owner=actor;if(isNativeBreedHostVtable(host.field0)||host.field0===NATIVE_CASE_TABLES.host||host.field0===NATIVE_DOOR_TABLES.update){const heap=nativeRuntimeMemoryFor(host);owner=createNativeActorStorage(heap,heap.owner(host));}return call('castNativeHost',owner,host,'AlpoSprite');};
   if(!nil(cast()))invoke(cast(),0x1ac,1);
  }
  return invoke(actor,0x1ac,0);
 }
 // ToySprite::Removed4ebe10 preserves the base notification before playback.
 function removed(actor,scene,first,second){
  const s=actor.execution;
  if(world.invokeNativeToyAlpoRemoved===undefined)baseScene(actor,scene,false);else if(!nil(s.field3c2c.fieldc))call('invokeNativeToyAlpoRemoved',actor,scene,first,second);
  if(nil(s.field3c24)||!s.flag3666)return;
  const invoke=(slot,...args)=>{const table=s.field0;if(slot===0x18c&&(isNativeEnchantedBoxTable(table)||nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)))return s[`field${(0x3ac4+args[0]*4).toString(16)}`];if(slot===0x1a0&&world.invokeNativeToySceneVirtual===undefined&&isNativeFrameActorTable(table))return createNativeAlpoGrabbed(world).invoke(actor,table,slot);if(slot===0x21c&&world.invokeNativeToySceneVirtual===undefined&&(isNativeEnchantedBoxTable(table)||nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)))return s.field3c2c.fieldc;return call('invokeNativeToySceneVirtual',actor,table,slot,...args);};
  if(invoke(0x18c,4)!==-1||invoke(0x18c,5)!==-1)return;
  let grabbed=false;
  if(!nil(invoke(0x21c))){
   const holder=invoke(0x21c);
   if(world.global66a338===undefined)throw new Error('Native toy scene membership requires global66a338.');
   grabbed=holder===world.global66a338||!nil(s.field3320);
  }
  if(world.resetNativeToyFilmstrip435b00===undefined)createNativeFilmstripPlayback(world).reset(s.field3c24,0);else call('resetNativeToyFilmstrip435b00',s.field3c24,0);
  const name=grabbed?first:second;
  const selected=nil(name)?(grabbed?'GrabbedA':'RestingA'):name;
  const restingCoin=selected==='RestingA'&&nativeSpriteShelDrops(s.field0)&&createNativeSpriteShel(world).queueDoubloonRest(actor);
  if(!restingCoin){if(world.selectNativeToyFilmstrip4351a0===undefined)createNativeFilmstripPlayback(world).selectNamed(s.field3c24,selected);else call('selectNativeToyFilmstrip4351a0',s.field3c24,selected);}
  if(grabbed){const holder=invoke(0x21c);if(world.global66a338===undefined)throw new Error('Native toy scene membership requires global66a338.');if(holder===world.global66a338)invoke(0x1a0);}
 }
 function removedBall(actor,scene,first,second){
  const kind=nativeAdoptionBallKind(actor.execution.field0);
  if(!kind)throw new Error('Native toy removal requires a canonical Ball module table.');
  if(kind==='snwb')return createNativeSnowball(world).removed(actor,scene);
  if(kind==='ragdoll')return createNativeToyRagdoll(world).removed(actor,scene,first,second); //Scarecrow Ragdoll and Unicorn module +200
  removed(actor,scene,first,second);
  if(kind==='yarn')for(let i=0;i<10;i++){actor.execution[`field${(0x3c74+i*8).toString(16)}`]=0;actor.execution[`field${(0x3c78+i*8).toString(16)}`]=0;}
 }
 // Clock/Picture 4962d0 and Pillow/Post 4a07b0 retain their distinct removal prefixes.
 function removedFamily(actor,scene,first,second){
  const s=actor.execution,kind=nativeFamilyRoomToyKind(s.field0);
  if(kind==='clock'||isNativePictureFrameTable(s.field0)){
   const physical=()=>world.invokeNativeToySceneVirtual===undefined?s.flag3669:call('invokeNativeToySceneVirtual',actor,s.field0,0x170);
   const resting=(physical()&255)?'RestingA':'HangingA';
   const grabbed=(physical()&255)?'GrabbedA':'MountedA';
   return removed(actor,scene,grabbed,resting);
  }
  if(kind==='surprise')return createNativeSurprise(world,createNativeToyUpdateVirtuals(world)).removed(actor,scene,(a,sc,f,r)=>removed(a,sc,f,r)); //Sprite_Pres 4a13c0: state-chosen names
  if(kind==='pillow'||kind==='post'||kind==='bask'||kind==='surpriselid'){ //Sprite_Bask +200 4a07b0 is the same Case take-out prefix (Sprite_PLid imports it)
   if(!isNativeFamilyRoomToyPlainRemoval(s.field0)&&!nil(s.field3c38)){
    const ref=world.getPetStartupCaseReference===undefined?createNativePetStartupWorldReferences(world).caseReference():call('getPetStartupCaseReference');
    const match=scene===(nil(ref.fieldc)?null:ref.fieldc.host);
    const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}
    if(match){
     if(world.resetNativeToyFilmstrip435b00===undefined)createNativeFilmstripPlayback(world).reset(s.field3c24,0);else call('resetNativeToyFilmstrip435b00',s.field3c24,0);
     for(const name of ['TakeOutA','GrabbedA']){if(world.selectNativeToyFilmstrip4351a0===undefined)createNativeFilmstripPlayback(world).selectNamed(s.field3c24,name);else call('selectNativeToyFilmstrip4351a0',s.field3c24,name);}
     s.flag3666=0;
    }
   }
  }else if(!['vacuum','jackolantern','fleacircus','paintcan','paintbrush','fishfood','goldfishbowl','goldfish','vase','xmastree','xmasbox','xmasornament','xmaslight','bugbarn','legacyroach','medicine','dogbed','skateboard','carpet','plane','surprise','surpriselid','bubblemaker','bubble','redcar','easterbasket','easteregg','menorah','wwfind','flute','tumbleweed','tortoise','balloon','cannon','confetti','stol','sled','coalbag','coal','chest','brush','tbox','snkb','glmp','shel','clot','treat','food','crumb','spra','mist','musicbox','wcan','bfly','ppom','hole'].includes(kind))throw new Error('Native Family Room removal requires a canonical toy.'); //Sprite_TBox, Sprite_Trea, Sprite_Food, Sprite_Crum and Sprite_Hole (5b0040+200) keep ToySprite 4ebe10 like the brush
  return removed(actor,scene,first,second);
 }
 return {added,removed,removedBall,removedFamily,refresh,invokeGeometry,baseScene};
}
