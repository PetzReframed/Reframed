import {createNativeApplicationScalarOptions} from '../../web/petz/native-application-scalar-options.js';
import {createNativeMarbleVase} from '../../web/petz/native-marble-vase.js';
import {createNativeHostObjectSaving} from '../../web/petz/native-host-object-saving.js';
import {createNativeHostSavedObjects} from '../../web/petz/native-host-saved-objects.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createBrowserOptionFilePlatform} from '../../web/petz/browser-option-file-platform.js';
import {createNativeSpriteBowl} from '../../web/petz/native-sprite-bowl.js';
import {createNativeWorldControllerConstruction} from '../../web/petz/native-world-controller-construction.js';
import {createNativeSpriteSeed,NATIVE_SPRITE_SEED_GROUPS} from '../../web/petz/native-sprite-seed.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createNativeCircusCannon} from '../../web/petz/native-circus-cannon.js';
import {createNativeSled} from '../../web/petz/native-sled.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeActorRemoval} from '../../web/petz/native-actor-removal.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {createNativeToyResourcesFromPayload} from '../../web/petz/native-toy-resources.js';
import {createNativeStarterToyModulePlatform,createNativeFamilyRoomToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeStarterToyFactory} from '../../web/petz/native-starter-toy-factory.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../../web/petz/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {nativeAdoptionBallKind} from '../../web/petz/native-adoption-ball-construction.js';
import {nativeStarterToyKind} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeBallStaticGlobals} from '../../web/petz/native-adoption-ball-update.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {createNativeBannerSpriteConstruction} from '../../web/petz/native-banner-sprite-construction.js';
import {createNativeAlpoIdAllocation} from '../../web/petz/native-alpo-id-allocation.js';
import {createNativeTreasureChest} from '../../web/petz/native-treasure-chest.js';

const productionStackNames=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
const ansi=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));
const toyPath=container=>'\\Resource\\'+container.replaceAll('/','\\');

// PETZ_VASE_FLOWERS: every flower module (selector) that goes in the Marble Vase, owner request 2026-11-02.
const VASE_FLOWER_KINDS=[['Daisy Seeds',1],['Tulip Seeds',1],['Carnation Seeds',1],['Rose Seeds',1],['Violet Seeds',1],['Exotic Seeds I',1],['Exotic Seeds II',1],['Sunflower Seeds',1],['Flowers',0]];
// Toy batches. Each batch runs in a fresh shared Family Room world.
export const NATIVE_TOY_SOAK_BATCHES={
 paint:['Paint Can'],
 jackolantern:["Jack O'Lantern"],
 fleacircus:['Flea Circus'],
 fishpair:['Goldfish Bowl','Fish Food'],
 vase:['Marble Vase'],
 legacyglobe:['Snow Globe'],
 vacuum:['Vacuum'],
 feeder:['Feeder'],
 bugs:['Bug Barn','Roach Motel'],
 medicine:['Medicine Bottle'],
 dogbed:['Dogbed'],
 skateboard:['Skateboard'],
 easter:['Easter Basket'],
 catnip:['Catnip Plant'],
 carpets:['Blue Carpet','Green Carpet'],
 wicker:['Wicker Basket'],
 simpleclocks:['Art Deco Clock','School Clock'],
 xmastree:['Xmas Tree'],
 xmasornaments:['Xmas Ornament Box'],
 xmaslights:['Xmas Light Box'],
 plane:['Propeller Plane'],
 redcar:['Red Toy Car'],
 surprise:['Surprise'],
 flute:['Flute'],
 flutebasket:['Flute','Snake Basket'],
 flutecharm:['Flute'],
 menorah:['Menorah'],
 flowerseeds:['Carnation Seeds','Rose Seeds','Violet Seeds'],
 exoticseeds:['Exotic Seeds I','Exotic Seeds II'],
 sunflowerseeds:['Sunflower Seeds'],
 redpillows:['Red Pillow','Red Round Pillow'],
 satinpost:['Satin Pillow','Burlap Scratching Post'],
 scratchposts:['Burlap Scratching Post','Wool Scratching Post'],
 framesblue:['Blue Picture Frame','Brown Picture Frame'],
 framesgreen:['Green Picture Frame','Red Picture Frame'],
 wildwestfinds:['Longhorn Skull','Arrowhead'],
 wildwestfinds2:['Fossil','Rattlesnake Tail'],
 tortoise:['Desert Tortoise'],
 tumbleweed:['Tumbleweedz'],
 birdfeeder:['Bird Feeder'],
 cannon:['Circus Cannon','Confetti Ball'],
 confetti:['Confetti Ball'],
 tallstool:['Tall Stool'],
 stool:['Short Stool'],
 sled:['Sled'],
 sledmotion:['Sled'], //Explicit component-selected startRiding; no naturally chosen pet goal.
 snowball:['Snowballz'],
 coal:['Coal Bag'],
 carrot:['Carrot Seeds'],
 pirateflag:['Pirate Flag'],
 salon:['Sponge','Towel'],
 towelcontact:['Towel'],
 chest:['Treasure Chest','Jingle Ball'],
 hoops:['Gold Hoop','Silver Hoop'],
 flyingbugs:['Mosquito','Beetle','Blue Butterfly','Red Butterfly'],
 feathers:['Purple Feather','Red Feather','Blue Feather'],
 balls:['Rubber Star Ball','Yarn Ball','Tennis Ball','Jingle Ball','Soccer Ball','Rubber Duo Ball','Red And Yellow Circus Ball','Striped Circus Ball','Beach Ball','Hair Ball'],
 chews:['Chewy Sneaker','Leprechaun','Wool Chew Doll'],
 discs:['Green Flying Disk','Yellow Flying Disk'],
 dolls:['Scarecrow Ragdoll','Unicorn'],
 held:['Bone','Fish Bone','Stick','Driftwood','Tug Toy'],
 autoroll:['Auto-Rolling Ball'],
 food:['Cheese','Beef Treat Box','Hearts Mug','Plate of Leftovers','Blue Dog Food Bowl','Green Cat Food Bowl','Brown Water Bowl'],
 sprays:['Water Spray Bottle','Flea Spray Bottle','Perfume Spray Bottle','Love Potion Bottle'],
 dancer:['Yellow Cat Dancer'],
 // Haunted Mansion hourly names with no other original-resource session (family variants of tested modules).
 hourlyvariants:['Bone Treat Box','Candy Hearts','Cotton Candy Treat Box','Healthy Treat Box','Popcorn Treat Box','Stars Mug','Striped Mug','Red Boomerang'],
};
const PAIRS={
 cats:{primaryName:'Pouncer',companionName:'Jeep'},
 dogs:{primaryName:'Chip',primaryBreed:'Scottie',primaryDefinitionPath:String.raw`\Resource\Dogz\Scottie.dog`,companionName:'Lass',companionBreed:'Scottie',companionDefinitionPath:String.raw`\Resource\Dogz\Scottie.dog`},
};

// Robustness soak: the saved test pair enters the shared Family Room, each toy of
// one batch goes into the Case on the cursor and comes back out of its row
// (the Suitcase path) onto the floor. Feathers instead verify the original Case
// refusal, then are picked up again and dropped on the floor. Non-grabbable flying bugs
// enter through native host placement and remain free to fly away. The towelcontact
// batch uses native host placement and real mouse pickup/contact/release only,
// observing default restoration without synthetic dye or pet-state changes. The world runs ordinary updates
// with only platform time advancing. No goal, plan or trait is assigned. The run
// stops at the first thrown native error (an unknown slot or missing route) and
// records which goals and plans the pets ran with which targets.
async function soak(context,species,batch,updates,{singleCat=false}={}){
 const names=NATIVE_TOY_SOAK_BATCHES[batch],holdLast=batch==='hoops'&&process.env.PETZ_TOY_SOAK_HOLD==='1';let outcome=null;
 await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,...PAIRS[species],...(singleCat?{companionName:null}:{}),...(process.env.PETZ_POST_FULL_VIEWPORT==='1'?{displaySize:[1024,768]}:{}),afterLiveTicks:async owners=>{
  const {world,heap,shell,actor:first,companionActor:second,provider,libraries,source,filesystem}=owners;
  world.sprintf??=createNativeApplicationSplashCrt().hostServices.sprintf;
  world.getNativeRuntimeMemory??=()=>heap; // Production exposes the same shared heap to color restoration.
  world.getNativePetColorRestoreStackBytes??=n=>new Uint8Array(n).fill(0xa5);
  world.getNativeSpriteColorRemapStackBytes??=n=>new Uint8Array(n).fill(0xa5);
  world.getNativeHostLoadStackBytes??=n=>new Uint8Array(n).fill(0xa5);
  installNativeReproductionFixturePlatform(context,owners);
  // Paint's OnceOnly child fill and actual Host destruction must share the same
  // native registry. The minimal startup fixture's independent Map cannot see
  // native RemoveOption during a real Case roundtrip. Use production services.
  if(batch==='paint'||batch==='surprise'){const options=createNativeApplicationScalarOptions(world);world.readNativeHostOption=(_a,key,cell,size,type,readOnly)=>{assert.equal(size,4);assert.equal(type,3);cell.field0=options.read(world.global6658d0,key,cell.field0,readOnly);};world.writeNativeHostOption=(_a,key,cell,size,type)=>{assert.equal(size,4);assert.equal(type,3);options.write(world.global6658d0,key,cell.field0);};}
  if(batch==='paint')world.invokeUnknownNativePetEventDispatchVirtual=(actor,table,slot)=>{throw Error(`Unimplemented Paint event receiver ${table?.module?.container??'EXE'}:${(table?.rva??table?.address??0).toString(16)} slot ${slot.toString(16)}`);};
  for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
  if(batch==='bugs'&&world.global66a7c0===undefined){const controller=createNativeWorldControllerConstruction(world);controller.initializeStatic(heap.registerStaticStorage(new Uint8Array(12)));controller.construct(heap.registerStaticStorage(new Uint8Array(4)));}
  for(const name of['LegacySnowGlobe','LegacySnowflake','LegacyVacuum','PaintModule','PaintLifecycle','PaintCan','PaintBrush','JackOLantern','FleaCircus','FishFood','GoldfishBowl','Goldfish','MarbleVase','LegacyFeeder','BugBarn','CatnipPlant','MedicineBottle','XmasTree','XmasDecoration','XmasBox','Dogbed','Skateboard','Carpet','EasterBasket','EasterEgg','SimpleClock','PropellerPlane','Surprise','RedToyCar','Menorah','PetUpdate','DownloadedScripts','PetChildFactory','PetChildRestoration','PetDelivery','Stool','Confetti','Cannon','Balloon','BirdFeeder','WildWestFind','Tumbleweed','DesertTortoise','PictureFrame','PictureFrameBitmap','PictureFrameDraw','PictureFrameDestruction'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  for(const name of['LegacyDogbedBehavior','LegacySkateboardBehavior','PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot','SnowballGoal','SledBehavior','AreaLedge'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);
  // Production's Oberon initialization constructs the global banner (66a240); the minimal startup fixture leaves it null.
  if(world.global66a240===null||world.global66a240===undefined){
   world.getNativeBannerSpriteInitializationStackBytes??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
   const raw=world.allocateNativePetConstruction(0x3ec4);heap.bytes(raw).fill(0);const banners=createNativeBannerSpriteConstruction(world);
   world.global66a240=banners.construct(raw,1);banners.initialize(world.global66a240,createNativeAlpoIdAllocation(null,world).getUniqueId(1000));
  }
  // Scripts can name sounds no original module contains; the native catch continuation skips them.
  const missingSounds=new Set(),strict=world.reportSoundPlaybackError;world.reportSoundPlaybackError=(actor,code,detail)=>{if(code!=='sound-file-not-found')return strict(actor,code,detail);missingSounds.add(detail.filename);};
  const start=world.nextUnixTime()*1000;let elapsed=0;const now=()=>start+elapsed;
  Object.assign(world,createBrowserSystemTime({now}).hostServices,createBrowserCrtTime(heap,{now}).hostServices);world.getPettingGoalTime=()=>world.nextUnixTime();
  world.timeGetTime=()=>(10000+elapsed)>>>0;
  world.getAsyncKeyState??=()=>0; // No keyboard input: the Red Toy Car's arrow-key goals stay idle.
  for(const[name,value]of Object.entries(createNativeBallStaticGlobals()))world[name]??=value; // production's static initializer
  world.getNativeStarterToyAssetsScratch??=(_actor,size)=>heap.registerStackStorage(new Uint8Array(size).fill(0xa5));world.getNativeEdibleInitializationScratch??=world.getNativeStarterToyAssetsScratch;
  world.getNativeHostToyInitializationScratch??=(_host,size)=>new Uint8Array(size);world.getNativeHostToyLimit??=()=>-1;
  if(world.global66a348===null||world.global66a348===undefined){world.global66a348=world.allocateNativePetConstruction(1);world.global66a34c=0;world.global66a350=0;}
  const root=fileURLToPath(new URL('../..',import.meta.url));
  const packet=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024});assert.equal(packet.status,0,packet.stderr);
  const resourceRoot=text(shell.field38)+'\\Resource',starters=await createNativeToyResourcesFromPayload({payload:JSON.parse(packet.stdout),moduleRegistry:provider.moduleRegistry}),family=await createNativeFamilyRoomToyResourcesFromPayload({payload:source.toys,moduleRegistry:provider.moduleRegistry});
  const starterFactory=createNativeStarterToyFactory(world,heap),familyFactory=createNativeFamilyRoomToyFactory(world,heap);
  const platforms=[createNativeStarterToyModulePlatform({provider:starters,factory:starterFactory,resourceRoot}),createNativeFamilyRoomToyModulePlatform({provider:family,factory:familyFactory,resourceRoot})];
  for(const name of['loadLibraryA','loadLibraryExA']){const prior=world[name];world[name]=(path,...rest)=>{const p=platforms.find(p=>p.handlesPath(path));return p?p.hostServices[name](path,...rest):prior.call(world,path,...rest);};}
  for(const name of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[name];world[name]=(module,...rest)=>{const p=platforms.find(p=>p.owns(module));return p?p.hostServices[name](module,...rest):prior.call(world,module,...rest);};}
  world.castNativeHostToyDownload=(value,...rest)=>(nativeStarterToyKind(value?.execution?.field0)||nativeAdoptionBallKind(value?.execution?.field0))?starterFactory.castDownload(value,...rest):familyFactory.castDownload(value,...rest);
  const registry=createNativeDownloadRegistry(world,heap);
  for(const name of (batch==='easter'?[...names,'Easter Egg']:batch==='vase'&&process.env.PETZ_VASE_CONTENTS==='1'?[...names,'Daisy Seeds']:batch==='vase'&&process.env.PETZ_VASE_FLOWERS==='1'?[...names,...VASE_FLOWER_KINDS.map(([n])=>n),'Catnip Plant','Carrot Seeds']:names)){
   const container=`Toyz/${name}.toy`,path=toyPath(container),starter=starters.modules.find(m=>m.container===container),room=family.modules.find(m=>m.container===container);
   assert.ok(starter||room,`${name} is in a toy packet`);if(registry.findPath(2,path,0))continue;
   if(starter)registry.getToyLoadInfo(starter,path,libraries.clone(createBorrowedNativeResourceLibrary([starter])));
   else familyFactory.invokeExport(room,familyFactory.getProcAddress(room,'GetLoadInfo'),registry.toyVector,2,path,libraries.clone(createBorrowedNativeResourceLibrary([room])));
  }
  const scene=()=>heap.pointerWords(world.global66a810.field4c).slice(0,world.global66a810.field50);
  const caseActor=scene().find(a=>a?.execution?.field0===NATIVE_CASE_TABLES.root),cs=caseActor.execution,cursor=world.global66a338;
  const live=a=>{try{heap.bytes(a);return true;}catch{return false;}};
  const written=[];
  async function commitNativeWrite(intent){assert.equal(intent.kind,'write');written.push(intent.relativePath);}
  async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12,'bounded native writes per operation');await commitNativeWrite(step.value);const t=world.nextUnixTime();filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:t,ctime:t}});step=task.next(true);}return step.value;}
  if(singleCat){
   const registry=world.global66a810,activePets=()=>heap.pointerWords(registry.field4c).slice(0,registry.field50).filter(a=>a&&isNativeBreedVtable(a.execution?.field0));
   const others=activePets().filter(a=>a!==first);assert.equal(others.length,1,'one native startup cat remains before selected isolation');
   const {createNativePetDestruction}=await import('../../web/petz/native-pet-destruction.js');await finish(createNativePetDestruction(world).deletePetTask(others[0],1));
   assert.equal(live(others[0]),false,'native pet departure frees the startup cat');assert.deepEqual(activePets(),[first],'only the selected original cat remains');
  }
  if(process.env.PETZ_POST_FULL_VIEWPORT==='1'){assert.ok(singleCat&&batch==='scratchposts');context.diagnostic(JSON.stringify({postDisplayGeometry:{requested:[1024,768],shell:{...shell.field2ac}}}));}
  const update=createNativeWorldUpdate(shell,world),frame=async()=>{await finish(update.updateTask());elapsed+=100;};
  // The left button's previous byte (+2db) follows the last update's button (+2da), as the input prelude (403370) shifts it.
  const mouse=(x,y,down)=>{const sh=world.getShlGlobals();sh.field300=sh.field2f8;sh.field304=sh.field2fc;sh.field2f8=x;sh.field2fc=y;sh.flag2db=sh.flag2da;sh.flag2da=down;};
  const cell=index=>{const b=heap.bytes(cs.field3e0c,index*16,16),d=new DataView(b.buffer,b.byteOffset,16);return[(d.getInt32(0,true)+d.getInt32(8,true))>>1,(d.getInt32(4,true)+d.getInt32(12,true))>>1];};
  const drag=async(from,to,steps)=>{for(let i=1;i<=steps;i++){mouse(from[0]+((to[0]-from[0])*i/steps|0),from[1]+((to[1]-from[1])*i/steps|0),1);await frame();}};
  const drop=async([x,y])=>{mouse(x,y,0);await frame();mouse(x,y,0);await frame();mouse(20,20,0);};
  // Case rows: the row whose path names the toy, its visible cell, and the slider knob (button 7, rect +3ce4)
  // that scrolls the inventory while it is held (4e4880 follows the cursor along the ToyzA track).
  const rowOf=name=>{const want=('\\'+name+'.toy').toLowerCase();return nativeLoadInfoRows(cs.field3dc8).findIndex(r=>text(r.backing.subarray(0x202,0x202+260)).toLowerCase().endsWith(want));};
  const visible=row=>{const c=row-Math.imul(cs.field3dfc,cs.field3de4);return c>=0&&c<cs.field3e10?c:-1;};
  async function reveal(row){
   if(visible(row)>=0)return;
   let x=(cs.field3ce4+cs.field3cec)>>1;const y=(cs.field3ce8+cs.field3cf0)>>1;
   mouse(x,y,1);await frame();
   const dir=row<Math.imul(cs.field3dfc,cs.field3de4)?-1:1;
   // Long strokes: the knob is grabbed within 60 pixels of the cursor. Fewer updates give a pet in front
   // of the Case less chance to take the click, which releases the knob (4e17a0); see the Case inventory test.
   for(let n=0;n<8&&visible(row)<0;n++){x+=dir*40;mouse(x,y,1);await frame();}
   mouse(x,y,0);await frame();mouse(x,y,0);await frame();
   assert.ok(visible(row)>=0,`the slider reveals Case row ${row} (scroll ${cs.field3de4}/${cs.field3e40}, rows ${cs.field3dcc})`);
  }
  // Each toy goes into the Case on the cursor and comes back out of its new row onto the floor.
  const toys=new Map(),pets=new Map([[first,species==='cats'?'male cat':'male dog'],...(second?[[second,species==='cats'?'female cat':'female dog']]:[])]);
  if(singleCat){assert.equal(second,null);assert.equal(pets.size,1);context.diagnostic('Controlled selected-priority100 mechanics: single native cat, startup peer retired, one attempt per post; not autonomous willingness.');}
  // Flute batches observe through forwarding hooks; the original group and event bodies still run.
  const fluteObservation=batch==='flute'||batch==='flutebasket'||batch==='flutecharm'?{groups:[],events:[]}:null;
  if(fluteObservation){const playback=(await import('../../web/petz/native-filmstrip-playback.js')).createNativeFilmstripPlayback(world),alpo=(await import('../../web/petz/native-alpo-destruction.js')).createNativeAlpoDestruction(world);world.selectNativeFluteGroup=(film,name)=>{fluteObservation.groups.push({tick:shell.field368,name});return playback.selectNamed(film,name);};world.notifyNativeFluteEvent=(...a)=>{fluteObservation.events.push(a[0]);return alpo.notify(...a);};}
  // Catnip and Flute batches observe Pet+510 HandleCatnipped through forwarding hooks; the original body still runs.
  const catnipped=['catnip','flute','flutebasket','flutecharm'].includes(batch)?[]:null;
  if(catnipped){const {createNativePetHandleCatnipped}=await import('../../web/petz/native-pet-handle-catnipped.js'),{createNativePersonalityTraitDescriptor}=await import('../../web/petz/native-personality-trait-descriptor.js'),{nativePetzInfoTraits}=await import('../../web/petz/native-petz-info-storage.js');let row=null;
   world.readNativeCatnipAttitude5303e0=(p,i,v)=>{const r=createNativePersonalityTraitDescriptor(world).read(p,i,v);row.attitude=v.field4;return r;};
   world.handleCatnippedTask=function*(actor,quiet){const s=actor.execution;row={tick:shell.field368,pet:pets.get(actor)??s.field0?.module?.container??'other pet',quiet,catnip:s.field3f34?toys.get(s.field3f34)??'other':null};catnipped.push(row);const goals=()=>s.field3d50.field14.slice(0,3).map(g=>[g.field4,g.field38,g.field28]);row.before=goals();yield* createNativePetHandleCatnipped(world).handleTask(actor,quiet);row.after=goals();row.blink=s.flag3e35;const rows=nativePetzInfoTraits(s.field4b64.field9b0.field0);row.biorhythms=[0,3,4,5].map(i=>rows[i].field4);};}
  let failure=null,ticks=0,contact=null,cannonInteraction=null,chestInteraction=null,coalInteraction=null,birdFeederInteraction=null,easterInteraction=null,paintChild=null,surpriseInteraction=null;
  try{
   for(const[i,name]of names.entries()){
    const made=createNativeHostToyInitialization(world).initialize(owners.area,ansi(name),0,{field0:batch==='cannon'?(i===1?250:450):batch==='chest'?(i===1?850:650):320,field4:400}),[cx,cy]=cell(0);
    assert.ok(made,`${name} is constructed`);
    if(batch==='paint')context.diagnostic(JSON.stringify({paintInitial:{id:made.execution.field3694,children:made.execution.field3430.field114,hostPersist:made.execution.field3430.flag10a,shutdown:shell.flag2d}}));
    if(batch==='towelcontact'||batch==='chest'||(batch==='cannon'&&i===0)||(batch==='flutebasket'&&i===1)){toys.set(made,name);continue;} // Native host placement only; pickup below uses mouse input.
    if(batch==='flyingbugs'){assert.equal(heap.bytes(made)[0x3667],0);assert.equal(made.execution.field39a8&2,0);toys.set(made,name);continue;} // Native host placement; these flying bugs cannot be grabbed or put in Case.
    createNativeToyUpdateVirtuals(world)(made,made.execution.field0,0x220,cursor,0);mouse(cx,cy,1);await frame();await drop([cx,cy]);
    // Feather/Flag LoadInfo flags lack bit2; Salon and Snowball constructors also disable
    // put-away permission. Preserve the native Case refusal, then pick the
    // same live actor up and move it away with ordinary input.
    if(batch==='tortoise'||batch==='tumbleweed'||batch==='feathers'||batch==='pirateflag'||batch==='salon'||batch==='snowball'||batch==='sled'||batch==='sledmotion'){
     if(batch!=='tortoise'&&batch!=='tumbleweed'&&batch!=='salon'&&batch!=='snowball')assert.equal(made.execution.field39a8&2,0);else assert.equal(made.execution.flag365d,0);assert.ok(scene().includes(made),`${name} is refused by the Case`);assert.equal(rowOf(name),-1);
     const s=made.execution,point=[(s.field140+s.field148)>>1,(s.field144+s.field14c)>>1];mouse(...point,1);await frame();
     assert.equal(s.field3c38,cursor,`${name} can be picked up after Case refusal`);
     const to=[400+i*90,340+(i%3)*35];await drag(point,to,6);await drop(to);assert.notEqual(s.field3c38,cursor,`${name} is dropped`);toys.set(made,name);continue;
    }
    const row=rowOf(name);assert.ok(!scene().includes(made),`${name} goes into the Case`);assert.ok(row>=0,`${name} has a Case row`);
    await reveal(row);const present=new Set(scene()),press=cell(visible(row));mouse(...press,1);await frame();
    const toy=scene().find(a=>!present.has(a)&&a?.execution?.field0?.module?.container===`Toyz/${name}.toy`);
    assert.ok(toy,`pressing the row adds a ${name}`);assert.equal(toy.execution.field3c38,cursor,`${name} comes out on the cursor`);
    const left=Math.max(80,cs.field148+40),to=batch==='scratchposts'&&(singleCat||process.env.PETZ_POST_VISIBLE==='1')?[left+i*130,300]:holdLast&&i===names.length-1?[450,280]:[left+Math.round(i*(600-left)/Math.max(1,names.length-1)),340+(i%3)*35];await drag(press,to,6);
    if((holdLast||batch==='cannon')&&i===names.length-1){assert.equal(toy.execution.field3c38,cursor,'the player holds the final hoop during ordinary updates');toys.set(toy,name);continue;}
    if(batch==='plane')to[0]+=140; // Release while the cursor is moving: native throw speed uses this event's delta.
    await drop(to);
    if(batch==='plane'){assert.equal(toy.execution.flag3669,0,'fast real mouse drag and release launches the Plane');const bytes=heap.bytes(toy),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);assert.ok(d.getFloat64(0x3bd0,true)>=20,'native launch computes flying speed');assert.ok(toy.execution.field3c84&&toy.execution.field3c88&&toy.execution.field3c60,'both original direction films and Away film loaded');context.diagnostic('Plane actual mouse throw launched at speed '+d.getFloat64(0x3bd0,true));}
    assert.notEqual(toy.execution.field3c38,cursor,`${name} is dropped`);toys.set(toy,name);
   }
   if(batch==='scratchposts'&&process.env.PETZ_POST_CLEAR_TOYS==='1'){
    assert.ok(singleCat,'room preparation is restricted to selected single-cat acceptance');
    const {createNativeCaseHostAdd}=await import('../../web/petz/native-case-host-add.js'),admission=createNativeCaseHostAdd(world),returned=[];
    // Disclosed native Case +14 admission, not a mouse-pickup claim. Its real
    // permission gate, inventory row insertion and queued retirement all run.
    const candidates=scene().filter(a=>a&&a.execution.field3b64===owners.area&&a.execution.field3ac4===6&&!toys.has(a)&&!a.execution.field3c38);
    for(const toy of candidates){
     if(!live(toy))continue;
     const s=toy.execution,entry={id:s.field3694,module:s.field0?.module?.container??null,name:text(s.field3696)};
     entry.accepted=!!admission.add(cs.field3430,toy,owners.area);
     if(entry.accepted){for(let n=0;n<8&&live(toy);n++)await frame();assert.equal(live(toy),false,'accepted competing toy retires through the native queue');}
     returned.push(entry);
    }
    context.diagnostic(JSON.stringify({postRoomPreparation:'native Case admission of unheld competing direct toys',returned,remaining:scene().filter(a=>a&&a.execution.field3b64===owners.area).map(a=>({id:a.execution.field3694,module:a.execution.field0?.module?.container??null,name:text(a.execution.field3696),type:a.execution.field3ac4,held:!!a.execution.field3c38}))}));
   }
   if(batch==='dancer'&&process.env.PETZ_DANCER_LIFECYCLE==='1'){
    const {acceptCatDancerLifecycle}=await import('./native-cat-dancer-lifecycle-acceptance.mjs');
    await acceptCatDancerLifecycle({world,heap,area:owners.area,wand:[...toys.keys()][0],frame,scene,context});
    toys.clear();
   }
   if(batch==='dancer'&&process.env.PETZ_DANCER_LIFECYCLE!=='1'){
    // Real mouse only: hold the wand and shake it; the native wire swings the Pom-Pom,
    // its UsedA film plays, and after release the spring settles it.
    const wand=[...toys.keys()][0],s=wand.execution,pom=s.field3c68,p=pom.execution,f=(a,o)=>{const b=heap.bytes(a);return new DataView(b.buffer,b.byteOffset,b.length).getFloat64(o,true);};
    assert.ok(pom&&live(pom),'InitToyHostStuff makes the Pom-Pom');assert.equal(heap.token(p.field3b64),heap.token(s.field3430),'the Pom-Pom lives in the wand Host');assert.equal(s.field3430.field10c,3,'the wand Host is open on the floor');assert.ok(p.field3c24,'original PPom_Y1 film');assert.ok(scene().includes(pom),'InitToy registers the Pom-Pom with Oberon (4cdca0)');
    const positions=new Set(),frames=new Set(),start=[(s.field140+s.field148)>>1,(s.field144+s.field14c)>>1];
    mouse(...start,1);await frame();assert.equal(s.field3c38,cursor,'real mouse press picks up the wand');
    let x=start[0];for(let n=0;n<24;n++){x+=n%8<4?35:-35;mouse(x,start[1],1);await frame();positions.add(`${p.field140},${p.field144}`);frames.add(p.field3c24.field112);}
    await drop([x,start[1]]);assert.notEqual(s.field3c38,cursor,'real release drops the wand');
    let settled=null;for(let n=0;n<120&&settled===null;n++){await frame();positions.add(`${p.field140},${p.field144}`);frames.add(p.field3c24.field112);if(f(wand,0x3c88)===0)settled=n;}
    assert.ok(positions.size>4,'the native wire moves the Pom-Pom draw rectangle');assert.ok(frames.size>1,'original UsedA frames advance');assert.notEqual(settled,null,'the spring settles after release');
    context.diagnostic(JSON.stringify({dancerSwing:{positions:positions.size,frames:[...frames],settledAfter:settled,hostOpen:s.field3430.field10c,anchor:[f(wand,0x3c98),f(wand,0x3ca0)],pom:[f(wand,0x3c70),f(wand,0x3c78)]}}));
    // The cursor can also take the Pom-Pom from the open wand Host; pulling it past the wire's reach drags the wand.
    const pomPoint=[(p.field140+p.field148)>>1,(p.field144+p.field14c)>>1];mouse(...pomPoint,1);await frame();const pomHeld=p.field3c38===cursor,wandBefore=[s.field140,s.field144];let wandMoved=false,afterRelease=null;
    if(pomHeld){const to=[pomPoint[0]+260,pomPoint[1]-40];await drag(pomPoint,to,10);wandMoved=s.field140!==wandBefore[0]||s.field144!==wandBefore[1];await drop(to);for(let n=0;n<120&&f(wand,0x3c88)!==0;n++)await frame();afterRelease={held:p.field3c38===cursor,dropped:p.field3c48!==null&&p.field3c48!==0,speed:f(wand,0x3c88),pom:[f(wand,0x3c70),f(wand,0x3c78)],host:heap.token(p.field3b64)===heap.token(s.field3430)};}else{mouse(...pomPoint,0);await frame();}
    context.diagnostic(JSON.stringify({dancerPomGrab:{pomHeld,wandMoved,wandBefore,wandAfter:[s.field140,s.field144],afterRelease}}));
    assert.ok(pomHeld,'a real press takes the Pom-Pom from the open wand Host');assert.ok(wandMoved,'a held Pom-Pom past the reach drags the wand');assert.deepEqual([afterRelease.held,afterRelease.host,afterRelease.speed],[false,true,0],'released Pom-Pom stays on the wire and settles');
    // A hosted Pom-Pom cannot be taken through the pet pickup primitive: +358
    // rejects a nonpet Alpo Host. Keep this separate from natural pet selection.
    const {createNativePetPickupAttachment}=await import('../../web/petz/native-pet-pickup-attachment.js'),heldBefore=first.execution.field32fc;
    createNativePetPickupAttachment(world).attach(first,pom,0,0,-1,0,1,0);
    assert.equal(first.execution.field32fc,heldBefore,'pet pickup refuses the still-hosted Pom-Pom');
    assert.equal(heap.token(p.field3b64),heap.token(s.field3430),'refused pet pickup preserves the wire Host');
    // Return the wand after directly pulling its Pom-Pom, then take a fresh
    // wand out. The old child must retire with its owner, not remain on the floor.
    const wandPoint=[(s.field140+s.field148)>>1,(s.field144+s.field14c)>>1],casePoint=cell(0);
    mouse(...wandPoint,1);await frame();assert.equal(s.field3c38,cursor,'real press takes the wand after Pom-Pom release');
    await drag(wandPoint,casePoint,12);await drop(casePoint);await frame();
    assert.equal(live(wand),false,'Case return retires the old wand');assert.equal(live(pom),false,'Case return retires its directly dragged Pom-Pom');
    toys.delete(wand);
    const row=rowOf('Yellow Cat Dancer');assert.ok(row>=0);await reveal(row);const present=new Set(scene()),press=cell(visible(row));mouse(...press,1);await frame();
    const restored=scene().find(a=>!present.has(a)&&nativeFamilyRoomToyKind(a?.execution?.field0)==='danc');assert.ok(restored,'Case row supplies another wand');
    const restoredPom=restored.execution.field3c68;assert.ok(restoredPom&&live(restoredPom));assert.equal(heap.token(restoredPom.execution.field3b64),heap.token(restored.execution.field3430));
    await drag(press,[450,400],8);await drop([450,400]);toys.set(restored,'Yellow Cat Dancer');toys.set(restoredPom,'Pom-Pom');
    context.diagnostic(JSON.stringify({dancerCaseReturn:{oldWandRetired:!live(wand),oldPomRetired:!live(pom),newPomHosted:true}}));
   }
   if(batch==='vase'&&process.env.PETZ_VASE_CONTENTS==='1'){
    const vase=[...toys.keys()][0],box=createNativeHostToyInitialization(world).initialize(owners.area,ansi('Daisy Seeds'),0,{field0:850,field4:400});toys.set(box,'Daisy Seeds');
    for(let n=0;n<12;n++){mouse(20,20,0);await frame();}
    const plant=scene().find(a=>nativeFamilyRoomToyKind(a.execution?.field0)==='seed'&&a.execution.field0.module.container==='Toyz/Daisy Seeds.toy');assert.ok(plant,'actual seed box supplies selector1');
    const api=createNativeSpriteSeed(world),s=plant.execution;api.setLive(plant);let growth=0;while(s.field3c78>0&&growth++<10000)api.afterHistory(plant);assert.equal(s.field3c78,0);assert.equal(s.field3c7c,100);
    createNativeToyUpdateVirtuals(world)(plant,s.field0,0x220,cursor,0);api.grabbed(plant);assert.equal(s.flag3c70,0,'native pickup uproots selected mature flower');
    createNativeMarbleVase(world).moveInside(vase,plant,cursor);for(let n=0;n<5;n++){mouse(20,20,0);await frame();}
    assert.equal(heap.token(s.field3b64),heap.token(vase.execution.field3430),'native Host admission places flower into Vase');const old=[s.field140,s.field144,s.field148,s.field14c];
    const vs=vase.execution,heldPoint=[vs.field140+5,vs.field14c-10];mouse(...heldPoint,1);await frame();assert.equal(vs.field3c38,cursor,'actual mouse picks up filled Vase');await drag(heldPoint,[650,380],10);assert.notDeepEqual([s.field140,s.field144,s.field148,s.field14c],old);assert.equal(heap.token(s.field3b64),heap.token(vs.field3430));await drop([650,380]);
    context.diagnostic(JSON.stringify({vaseSelectedGrowth:true,nativeGrowthUpdates:growth,selectedNativeAdmission:true,realFilledCarry:true}));
   }
   if(batch==='vase'&&process.env.PETZ_VASE_FLOWERS==='1'){
    // Owner request 2026-11-02: every flower goes in the Vase. Original art and cursor drops; growth to bloom is component-selected.
    const vase=[...toys.keys()][0],vs=vase.execution,api=createNativeSpriteSeed(world),verdicts=[],placed=[];
    const press=async(a,label,points=[[.5,.5],[.5,.3],[.4,.6],[.6,.6],[.3,.4],[.7,.4],[.5,.8],[.2,.5],[.8,.5]])=>{const s=a.execution;for(const[fx,fy]of points){const at=[s.field140+((s.field148-s.field140)*fx|0),s.field144+((s.field14c-s.field144)*fy|0)];mouse(...at,1);await frame();if(s.field3c38===cursor)return at;mouse(...at,0);await frame();mouse(20,20,0);await frame();}assert.fail(`real press picks up ${label}`);};
    const release=async(a,name,picked=false)=>{const s=a.execution,at=picked?[(s.field140+s.field148)>>1,(s.field144+s.field14c)>>1]:await press(a,name);if(picked){mouse(...at,1);await frame();assert.equal(s.field3c38,cursor);}const mouth=[(vs.field3c68+vs.field3c70)>>1,(vs.field3c6c+vs.field3c74)>>1];await drag(at,mouth,8);const width=s.field148-s.field140,vaseWidth=vs.field148-vs.field140;await drop(mouth);for(let n=0;n<3;n++)await frame();return{name,width,vaseWidth,originalWidthRule:width<vaseWidth+10,inside:heap.token(s.field3b64)===heap.token(vs.field3430)};};
    for(const[i,[name,selector]]of VASE_FLOWER_KINDS.entries()){
     const plant=createNativeHostToyInitialization(world).initialize(owners.area,ansi(name),selector,{field0:430+(i%5)*95,field4:selector?470:520+(i>4?40:0)});assert.ok(plant,`${name} selector ${selector}`);const s=plant.execution;
     if(selector===1){api.setLive(plant);let n=0;while(s.field3c78>0&&n++<20000)api.afterHistory(plant);assert.equal(s.field3c78,0,`${name} reaches full bloom`);}
     for(let n=0;n<4;n++){mouse(20,20,0);await frame();}
     // A bloom is picked by the native grab (SetDead, GrabbedB), as in the contents mode; the carry and release are real input.
     if(selector===1){createNativeToyUpdateVirtuals(world)(plant,s.field0,0x220,cursor,0);api.grabbed(plant);}
     const row=await release(plant,name,selector===1);verdicts.push(row);assert.ok(row.inside,`${name} released over the mouth goes in the Vase`);
     if(selector===1)assert.deepEqual([s.flag3c68,s.flag3c70],[0,0],`${name} is a picked, unrooted flower`);placed.push(plant);
    }
    const catnip=createNativeHostToyInitialization(world).initialize(owners.area,ansi('Catnip Plant'),0,{field0:900,field4:520});for(let n=0;n<4;n++){mouse(20,20,0);await frame();}
    const refused=await release(catnip,'Catnip Plant');assert.equal(refused.inside,false,'Catnip Plant keeps the original refusal');toys.set(catnip,'Catnip Plant');
    assert.equal(vs.field3430.field114,VASE_FLOWER_KINDS.length);
    // The Vase Host saved, then loaded into a fresh Vase of the same Host name: each row passes Vase admission again.
    // (The first Vase stays live, so Host::Load's EnsureUniqueId may renumber the copies; the browser check covers same-id reload.)
    // The startup fixture's fopen returns NULL; Host AlpoInfo above 2048 bytes is a .lkv file, so the production browser file platform keeps it.
    {const prior={},stored=new Map();for(const n of['createDirectoryA','fopen','fread','fwrite','fseek','ftell','fgetc','fclose'])if(typeof world[n]==='function')prior[n]=world[n].bind(world);
     Object.assign(world,createBrowserOptionFilePlatform({storage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,String(v)),removeItem:k=>stored.delete(k)},namespace:'vase-flowers',keysDirectory:text(shell.field38)+'\\Resource\\Keys',fallback:prior}).hostServices);}
    createNativeHostObjectSaving(world).save(vs.field3430,1);
    const listSize=new Uint8Array(4);assert.ok(createNativeOptionStorage(world).read(world.global6658d0,`Host ${text(vs.field3430.field9)}'s ListSize`,listSize,4,3,0));assert.equal(listSize[0],VASE_FLOWER_KINDS.length,'Host::Save lists every flower');
    const again=createNativeHostToyInitialization(world).initialize(owners.area,ansi('Marble Vase'),0,{field0:700,field4:420}),host=again.execution.field3430;toys.set(again,'Marble Vase (restored)');
    const name=vs.field3430.field9.subarray(0,vs.field3430.field9.indexOf(0)+1);host.field9.fill(0);host.field9.set(name);host.flag8=1;
    // The startup fixture's own readNativeHostOption keeps a separate Map; Host::Load reads ListSize from the option storage Host::Save wrote.
    const fixtureRead=world.readNativeHostOption;world.readNativeHostOption=undefined;try{createNativeHostSavedObjects(world).load(host);}finally{world.readNativeHostOption=fixtureRead;}for(let n=0;n<5;n++){mouse(20,20,0);await frame();}
    const restored=heap.pointerWords(host.field110).slice(0,host.field114);
    assert.deepEqual(restored.map(a=>a.execution.field0.module.container).sort(),VASE_FLOWER_KINDS.map(([n])=>`Toyz/${n}.toy`).sort(),'every flower is restored inside the Vase (Host order follows depth)');
    for(const a of restored)if(nativeFamilyRoomToyKind(a.execution.field0)==='seed')assert.equal(a.execution.flag3c70,0,'Vase admission keeps a restored flower unrooted');
    const as=again.execution,old=restored.map(a=>a.execution.field140),at=await press(again,'restored Vase',[[.5,.85],[.5,.95],[.3,.8],[.7,.8],[.15,.8]]);await drag(at,[at[0]+120,at[1]+60],8);await drop([at[0]+120,at[1]+60]);
    assert.ok(restored.every((a,i)=>a.execution.field140!==old[i]&&heap.token(a.execution.field3b64)===heap.token(as.field3430)),'carrying the restored Vase moves every flower');
    // A picked Carrot is no flower: it keeps the original width rule either way.
    const carrot=createNativeHostToyInitialization(world).initialize(owners.area,ansi('Carrot Seeds'),1,{field0:900,field4:470}),cs2=carrot.execution;api.setLive(carrot);{let n=0;while(cs2.field3c78>0&&n++<20000)api.afterHistory(carrot);}
    for(let n=0;n<4;n++){mouse(20,20,0);await frame();}createNativeToyUpdateVirtuals(world)(carrot,cs2.field0,0x220,cursor,0);api.grabbed(carrot);
    const carrotRow=await release(carrot,'Carrot Seeds',true);assert.equal(carrotRow.inside,carrotRow.originalWidthRule,'the Carrot keeps the original width rule');if(!carrotRow.inside)toys.set(carrot,'Carrot');
    context.diagnostic(JSON.stringify({vaseFlowers:verdicts,catnip:refused,carrot:carrotRow,restored:restored.length}));
   }
   if(['xmasornaments','xmaslights'].includes(batch)&&['1','return'].includes(process.env.PETZ_XMAS_DISPENSE)){
    const box=[...toys.keys()][0],light=batch==='xmaslights',wanted=light?'xmaslight':'xmasornament';
    for(let color=0;color<(process.env.PETZ_XMAS_DISPENSE==='return'?1:light?4:3);color++){
     for(let settle=0;settle<20;settle++){mouse(20,20,0);await frame();}
     let decoration,point;
     for(let attempt=0;attempt<12&&!decoration;attempt++){
      mouse(20,20,0);for(let settle=0;settle<(attempt?8:1);settle++)await frame();
      const bytes=heap.bytes(box,0x3c68+color*16,16),d=new DataView(bytes.buffer,bytes.byteOffset,16),before=new Set(scene());point=[(d.getInt32(0,true)+d.getInt32(8,true))>>1,(d.getInt32(4,true)+d.getInt32(12,true))>>1];
      mouse(...point,1);await frame();decoration=scene().find(a=>!before.has(a)&&nativeFamilyRoomToyKind(a?.execution?.field0)===wanted);
      if(!decoration){context.diagnostic(JSON.stringify({xmasMissedColor:color,attempt,point,selection:heap.token(world.global66a098.fieldc),grabbing:heap.token(world.global66a088.fieldc)}));mouse(...point,0);await frame();}
     }
     assert.ok(decoration,`real Box color ${color} click creates selector1 ${wanted}`);assert.equal(decoration.execution.field3c68,color);assert.ok(decoration.execution.field3c24,'original color-specific film loaded');assert.equal(decoration.execution.field3c60,null,'source secondary has no Away film');
     assert.equal(decoration.execution.field3c38,cursor,'native color click starts holding the new decoration');const destination=[650+color*65,420];await drag(point,destination,8);await drop(destination);assert.notEqual(decoration.execution.field3c38,cursor);
     context.diagnostic(JSON.stringify({xmasColor:color,kind:wanted,parentIsBox:decoration.execution.field3b64===box.execution.field3430,held:decoration.execution.field3c38===cursor,rect:[decoration.execution.field140,decoration.execution.field144,decoration.execution.field148,decoration.execution.field14c]}));
     toys.set(decoration,`${wanted} ${color}`);
    }

    // Immediate release over the matching box uses native child retirement.
    mouse(20,20,0);for(let i=0;i<10;i++)await frame();let returning;
    for(let attempt=0;attempt<12&&!returning;attempt++){
     const bytes=heap.bytes(box,0x3c68,16),d=new DataView(bytes.buffer,bytes.byteOffset,16),point=[(d.getInt32(0,true)+d.getInt32(8,true))>>1,(d.getInt32(4,true)+d.getInt32(12,true))>>1],before=new Set(scene());
     mouse(...point,1);await frame();returning=scene().find(a=>!before.has(a)&&nativeFamilyRoomToyKind(a?.execution?.field0)===wanted);mouse(...point,0);for(let i=0;i<5;i++)await frame();
    }
    assert.ok(returning,'real color click supplies the return-check child');assert.ok(!scene().includes(returning),'release over matching box retires the child');context.diagnostic(wanted+': matching-color return deletes the loaded original film and actor');
   }
   if(batch==='flowerseeds'){
    const boxes=[...toys.keys()];let index=0;
    for(const box of boxes){
     const host=box.execution.field3430,children=()=>heap.pointerWords(host.field110).slice(0,host.field114),seed=children().find(a=>nativeFamilyRoomToyKind(a?.execution?.field0)==='seed');
     assert.ok(seed,'each original seed box dispenses its own live child');assert.equal(seed.execution.field0.module,box.execution.field0.module);assert.ok(seed.execution.field3c24);assert.ok(seed.execution.field3c60);
     const s=seed.execution,point=[(s.field140+s.field148)>>1,(s.field144+s.field14c)>>1];mouse(...point,1);await frame();assert.equal(s.field3c38,cursor,'real press takes the dispensed seed');
     const destination=[700+index*100,420];await drag(point,destination,8);await drop(destination);assert.notEqual(s.field3c38,cursor);
     const replacement=children().find(a=>nativeFamilyRoomToyKind(a?.execution?.field0)==='seed');assert.ok(replacement&&replacement!==seed,'box replaces the taken seed through native download construction');assert.ok(replacement.execution.field3c24);assert.equal(replacement.execution.field0.module,s.field0.module);
     toys.set(seed,toys.get(box)+' dispensed seed');context.diagnostic(toys.get(box)+': real seed extraction, floor drop and replacement child passed');
     if(process.env.PETZ_TOY_SOAK_SEED_RESTORE==='1'){
      // Explicit original initializer restoration and native timer component steps;
      // this is separate from natural browser planting/watering acceptance.
      const stored=s.field3b08,baseline=heap.stackDiagnostics().frames,frames=createNativeFilmstripFrames(world);
      const fixedBloom=['Toyz/Carnation Seeds.toy','Toyz/Violet Seeds.toy'].includes(s.field0.module.container),bloom=NATIVE_SPRITE_SEED_GROUPS.bloom.map(group=>fixedBloom?group.replace('Bloom','Planted'):group);
      for(const group of new Set([...NATIVE_SPRITE_SEED_GROUPS.used,...bloom,...NATIVE_SPRITE_SEED_GROUPS.planted]))assert.ok(frames.find(s.field3c24,group)>=0,box.execution.field0.module.container+': original growth group '+group);
      createNativeFamilyRoomToyInitialization(world).properties(seed,s.field0,0,owners.area);
      assert.deepEqual([s.flag3c68,s.flag3c70,s.field3c78,s.field3c7c,s.field3c80],[0,1,1,80,0]);assert.equal(s.field3b08,stored);
      const delay=s.field3c84;assert.ok(delay>=1280&&delay<=1439);const api=createNativeSpriteSeed(world);
      for(let step=0;step<delay;step++)api.afterHistory(seed);
      assert.deepEqual([s.flag3c70,s.field3c78,s.field3c7c,s.flag3667,s.field3b6c],[1,0,100,1,-10000]);assert.equal(heap.stackDiagnostics().frames,baseline);
      context.diagnostic(toys.get(box)+': original restored stage1 grows to full bloom after '+delay+' native component updates; original growth groups verified');
     }
     index++;
    }
   }
   if(batch==='exoticseeds'||batch==='sunflowerseeds'){
    // Legacy P4/P3 compatible owners: real extraction and floor drop. The Family Room
    // floor is outside Area region 2, so the spent legacy timer keeps retesting
    // without rooting (natural Back Yard planting is browser acceptance). Then the
    // original initializer restores each plant, SetRush(3) is the Watering Can's
    // seed call (+2f8), and ordinary world updates grow it to full bloom.
    const plants=[];let index=0;const exotic=batch==='exoticseeds',stages=exotic?2:5,groups=exotic?['UsedAA','UsedAB','UsedAC','BloomAA','PlantedAA','PlantedAB','PlantedAC']:[...NATIVE_SPRITE_SEED_GROUPS.used,...NATIVE_SPRITE_SEED_GROUPS.planted];
    for(const box of [...toys.keys()]){
     const host=box.execution.field3430,children=()=>heap.pointerWords(host.field110).slice(0,host.field114),seed=children().find(a=>nativeFamilyRoomToyKind(a?.execution?.field0)==='seed');
     assert.ok(seed,'each original legacy box dispenses its own live flower');assert.equal(seed.execution.field0.module,box.execution.field0.module);assert.ok(seed.execution.field3c24&&seed.execution.field3c60,'original converted film and Away film loaded');
     const s=seed.execution,point=[(s.field140+s.field148)>>1,(s.field144+s.field14c)>>1];assert.equal(s.field3c74,stages);mouse(...point,1);await frame();assert.equal(s.field3c38,cursor,'real press takes the dispensed flower seed');
     const destination=[700+index*120,420];await drag(point,destination,8);await drop(destination);assert.notEqual(s.field3c38,cursor);assert.equal(s.flag3c68,1);assert.ok(s.field3c84>=896&&s.field3c84<=1007,'legacy drop timer');
     const replacement=children().find(a=>nativeFamilyRoomToyKind(a?.execution?.field0)==='seed');assert.ok(replacement&&replacement!==seed,'box replaces the taken flower through native download construction');assert.ok(replacement.execution.field3c24);
     toys.set(seed,toys.get(box)+' dropped flower');plants.push(seed);index++;
    }
    let spent=0;for(;spent<1100&&plants.some(p=>p.execution.field3c84!==0);spent++){mouse(20,20,0);await frame();}
    for(let n=0;n<5;n++){mouse(20,20,0);await frame();}
    for(const p of plants){const s=p.execution;assert.equal(heap.token(s.field3b64),heap.token(world.global66a820),'dropped flower rests in the Family Room');assert.deepEqual([s.flag3c68,s.flag3c70,s.field3c84],[1,0,0],'outside region2 the spent timer never roots');}
    const frames=createNativeFilmstripFrames(world),seen=new Map(plants.map(p=>[p,new Set()]));let growth=0;
    for(const p of plants){const s=p.execution;for(const group of groups)assert.ok(frames.find(s.field3c24,group)>=0,'original group '+group);
     createNativeFamilyRoomToyInitialization(world).properties(p,s.field0,0,owners.area);assert.deepEqual([s.flag3c68,s.flag3c70,s.field3c78,s.field3c7c,s.field3c80],[0,1,1,exotic?50:80,0]);assert.ok(s.field3c84>=896&&s.field3c84<=1007,'legacy restore timer');
     assert.equal(createNativeToyUpdateVirtuals(world)(p,s.field0,0x2f8,3),1);assert.ok(s.field3c84<=279,'legacy rushed timer');}
    for(;growth<400&&plants.some(p=>p.execution.field3c78!==0);growth++){mouse(20,20,0);await frame();for(const p of plants)seen.get(p).add(p.execution.field3c78);}
    for(const p of plants){const s=p.execution;assert.deepEqual([s.flag3c70,s.field3c78,s.field3c7c,s.flag3667,s.field3b6c],[1,0,100,1,-10000],'watered plant reaches full bloom through ordinary updates');assert.ok(seen.get(p).has(0));}
    context.diagnostic(JSON.stringify({legacySeedBatch:batch,dropped:plants.length,spentTimerUpdates:spent,refusedOutsideRegion2:true,restoredWateredGrowthUpdates:growth}));
   }
   if(batch==='framesblue'||batch==='framesgreen'){
    let i=0;
    for(const [frameActor,name]of toys){
     const s=frameActor.execution,point=[(s.field140+s.field148)>>1,(s.field144+s.field14c)>>1],mount=[380+i*300,20];
     mouse(...point,1);await frame();assert.equal(s.field3c38,cursor,`${name} can be picked up from the floor`);
     await drag(point,mount,8);for(let n=0;n<3;n++){mouse(...mount,1);await frame();}
     await drop(mount);
     assert.equal(s.flag3669,0,`${name} hangs in original Family Room region3 through real release`);assert.equal(s.field3b6c,-50000); // World scene ordering consumes the transient depth-change flag.
     const heldAt=[(s.field140+s.field148)>>1,(s.field144+s.field14c)>>1];mouse(...heldAt,1);await frame();assert.equal(s.field3c38,cursor,`${name} can be picked up from the wall`);
     const floor=[450+i*200,340];await drag(heldAt,floor,8);for(let n=0;n<3;n++){mouse(...floor,1);await frame();}await drop(floor);assert.equal(s.flag3669,1,`${name} falls normally outside hanging region3`);
     context.diagnostic(`${name}: actual floor pickup, wall mounting, wall pickup and floor release passed`);i++;
    }
   }
   if(batch==='birdfeeder'){
    const feeder=[...toys.keys()][0],s=feeder.execution,point=[(s.field140+s.field148)>>1,(s.field144+s.field14c)>>1],mount=[450,55];mouse(...point,1);await frame();assert.equal(s.field3c38,cursor,'real cursor picks up feeder');await drag(point,mount,8);for(let i=0;i<3;i++){mouse(...mount,1);await frame();}await drop(mount);assert.equal(s.flag3669,0,'real cursor release mounts in original Family Room hanging region3');const birds=[s.field3c9c,s.field3ca0];assert.ok(birds.every(a=>a&&live(a)),'mount creates both separately owned hummingbirds');const positions=new Set(),framesSeen=new Set();for(let i=0;i<100;i++){await frame();for(const bird of birds){assert.ok(live(bird));positions.add(`${bird.execution.field3c60},${bird.execution.field3c64}`);framesSeen.add(bird.execution.field3c24.field112);}}assert.ok(positions.size>20);assert.ok(framesSeen.size>1);const heldAt=[(s.field140+s.field148)>>1,(s.field144+s.field14c)>>1];mouse(...heldAt,1);await frame();assert.equal(s.field3c38,cursor);assert.equal(s.field3c9c,null);assert.equal(s.field3ca0,null);assert.ok(birds.every(a=>a.execution.flag3c7d===1));await drag(heldAt,[450,340],8);await drop([450,340]);let departure=0;while(birds.some(live)&&departure++<300)await frame();assert.ok(birds.every(a=>!live(a)),'ordinary flight retires both released birds');birdFeederInteraction={inputOnly:true,mounted:true,birds:2,positions:positions.size,frames:framesSeen.size,departure,retired:true};
   }
   if(batch==='cannon'){
    const [cannon,child]=[...toys.keys()],s=cannon.execution,api=createNativeCircusCannon(world),mid=r=>[(r.field0+r.field8)>>1,(r.field4+r.fieldc)>>1],named=name=>api.frameRect(cannon,{},name,true),point=a=>[(a.execution.field140+a.execution.field148)>>1,(a.execution.field144+a.execution.field14c)>>1];
    assert.equal(s.field3c68,4);const from=[shell.field2f8,shell.field2fc];assert.equal(child.execution.field3c38,cursor,'real Case input supplies held original Confetti');
    const inside=mid(named('LoadLoc'));await drag(from,inside,10);const v=createNativeToyUpdateVirtuals(world),held=v(child,child.execution.field0,0x34,{}),release=[inside[0]+inside[0]-held.field0,inside[1]+inside[1]-held.field4];await drag(inside,release,3);
    assert.equal(api.dropTest(cannon,child),2,'actual held Confetti passes original Cannon loading interface and geometry');await drop(release);
    assert.equal(child.execution.field3b64,s.field3430,'real release admits Confetti to Cannon');assert.equal(s.field3c68,1);assert.equal(s.field3430.field10c,0,'loaded child becomes hidden through original Host policy');
    const fuse=mid(named('FuseLoc'));mouse(...fuse,1);await frame();assert.equal(s.field3c68,2,'real fuse click enters firing state');mouse(...fuse,0);await frame();
    const stages=new Set([s.field3c68]);let launched=false,exploded=false,retired=false;for(let n=0;n<240;n++){mouse(20,20,0);await frame();stages.add(s.field3c68);if(live(child)){if(child.execution.field3b64!==s.field3430)launched=true;if(child.execution.field3c78===2)exploded=true;}else retired=true;if(retired&&s.field3c68===4)break;}
    assert.ok(launched,'native fire removes Confetti from Cannon');assert.ok(exploded,'launch interface triggers original explosion film');assert.ok(retired,'completed explosion retires Confetti');assert.equal(s.field3c68,4,'Cannon finishes forty-update cooldown');assert.equal(s.field3430.field10c,3,'empty Cannon restores child visibility policy');cannonInteraction={inputOnly:true,loaded:true,fired:true,launched,exploded,retired,states:[...stages]};
   }
   if(batch==='chest'){
    for(let n=0;n<55;n++){mouse(20,20,0);await frame();}
    const [chest,child]=[...toys.keys()],s=chest.execution,api=createNativeTreasureChest(world),named=name=>api.frameRect(chest,{},name,true),mid=r=>[(r.field0+r.field8)>>1,(r.field4+r.fieldc)>>1],point=a=>[(a.execution.field140+a.execution.field148)>>1,(a.execution.field144+a.execution.field14c)>>1];
    async function settled(){for(let n=0;n<80&&s.field3c24.field114.field98<s.field3c24.field114.field90;n++){mouse(20,20,0);await frame();}assert.ok(s.field3c24.field114.field98>=s.field3c24.field114.field90,'native Chest animation finishes');}
    async function latch(policy){await settled();const at=mid(named('LatchLoc'));mouse(...at,1);await frame();mouse(...at,0);await frame();for(let n=0;n<80&&s.field3430.field10c!==policy;n++){mouse(20,20,0);await frame();}assert.equal(s.field3430.field10c,policy,'real latch click changes native Host policy');if(policy===2)for(let n=0;n<4;n++){mouse(20,20,0);await frame();}}
    await latch(2);
    const start=point(child);mouse(...start,1);await frame();assert.equal(child.execution.field3c38,cursor,'real mouse picks up original Jingle Ball');
    const inside=mid(named('ContainArea'));await drag(start,inside,8);const held=point(child),release=[inside[0]+inside[0]-held[0],inside[1]+inside[1]-held[1]];await drag(inside,release,3);for(let n=0;n<3;n++){mouse(...release,1);await frame();}
    assert.equal(api.dropTest(chest,child),2,'actual held geometry passes original admission gates');
    await drop(release);
    assert.equal(child.execution.field3b64,s.field3430,'real release transfers child to Chest Host');assert.equal(s.field3430.field114,1);
    await latch(0);await settled();assert.equal(child.execution.field3b64,s.field3430);
    const grab=[s.field148-12,s.field144+20];mouse(...grab,1);await frame();assert.equal(s.field3c38,cursor,'real mouse picks up closed loaded Chest');
    const virtual=createNativeToyUpdateVirtuals(world),read=(a,slot)=>{const out=virtual(a,a.execution.field0,slot,{});return[out.field0??out.x,out.field4??out.y];};
    const chestBefore=read(chest,0x3c),childBefore=read(child,0x34),moved=[grab[0]+130,grab[1]-80];await drag(grab,moved,8);for(let n=0;n<3;n++){mouse(...moved,1);await frame();}
    const chestAfter=read(chest,0x3c),childAfter=read(child,0x34),delta=chestAfter.map((x,i)=>x-chestBefore[i]);assert.ok(delta.some(x=>x!==0));assert.deepEqual(childAfter.map((x,i)=>x-childBefore[i]),delta,'contained child follows actual loaded-Chest motion');
    const casePoint=cell(0);await drag(moved,casePoint,12);await drop(casePoint);assert.ok(scene().includes(chest),'native Case refuses the same Chest');assert.equal(s.flag365d,0);assert.equal(child.execution.field3b64,s.field3430);
    const again=[s.field148-12,s.field144+20];mouse(...again,1);await frame();assert.equal(s.field3c38,cursor,'Chest remains pickable after Case refusal');await drag(again,[760,350],12);await drop([760,350]);assert.notEqual(s.field3c38,cursor);await latch(2);assert.equal(child.execution.field3b64,s.field3430);
    chestInteraction={mouseLatchCycles:3,children:s.field3430.field114,open:s.field3430.field10c,movedChild:delta,caseRefused:true,inputOnly:true};
   }
   if(batch==='easter'){
    const basket=[...toys.keys()][0],host=basket.execution.field3430,children=()=>heap.pointerWords(host.field110).slice(0,host.field114),point=a=>[(a.execution.field140+a.execution.field148)>>1,(a.execution.field144+a.execution.field14c)>>1];
    assert.equal(children().length,1,'Basket initializes its real Egg dependency');
    async function takeEgg(){const egg=children()[0];assert.equal(nativeFamilyRoomToyKind(egg.execution.field0),'easteregg');const from=point(egg);mouse(...from,1);await frame();assert.equal(egg.execution.field3c38,cursor,'real mouse takes the contained Egg');assert.equal(children().length,1);assert.notEqual(children()[0],egg,'native Host removal replenishes the Basket');return{egg,from};}
    const first=await takeEgg();await drag(first.from,[700,450],10);await drop([700,450]);assert.equal(first.egg.execution.field3b64,owners.area);assert.notEqual(first.egg.execution.field3c38,cursor);toys.set(first.egg,'dispensed Easter Egg');
    const second=await takeEgg();await drag(second.from,[850,100],10);await drop([850,100]);
    let armed=false,breaking=false,steps=0;const frames=new Set();for(;steps<180&&live(second.egg);steps++){const s=second.egg.execution;armed||=!!s.flag3c6c;breaking||=!!s.flag3c6d;if(s.flag3c6d)frames.add(s.field3c24.field112);mouse(20,20,0);await frame();}
    assert.ok(armed||breaking,'high real release activates native Egg fall/break state');assert.ok(breaking,'ground impact starts the original Trans and Smash film');assert.ok(frames.size>1,'original breaking film advances');assert.equal(live(second.egg),false,'completed break retires the Egg');assert.equal(children().length,1);assert.ok(live(children()[0]));
    easterInteraction={inputOnly:true,extracted:2,replenished:2,lowDrop:true,highDrop:true,armed,breaking,frames:[...frames],steps,brokenRetired:true};
   }
   if(batch==='paint'){const can=[...toys.keys()][0],host=can.execution.field3430;assert.equal(host.field114,1,'original Can fills exactly one Brush');paintChild=heap.readPointer(host.field110,0);assert.equal(nativeFamilyRoomToyKind(paintChild.execution.field0),'paintbrush');assert.equal(paintChild.execution.field3b64,host);assert.equal(paintChild.execution.field3c6c,can.execution.field3c7c,'Brush inherits actual parent color');}
   if(batch==='coal'){
    const bag=[...toys.keys()][0],host=bag.execution.field3430,children=()=>heap.pointerWords(host.field110).slice(0,host.field114),point=a=>[(a.execution.field140+a.execution.field148)>>1,(a.execution.field144+a.execution.field14c)>>1];
    assert.equal(children().length,1,'native Coal Bag initializes one selector1 child');const coal=children()[0];
    assert.equal(nativeFamilyRoomToyKind(coal.execution.field0),'coal');assert.equal(coal.execution.field3b64,host);
    const press=point(coal);mouse(...press,1);await frame();assert.equal(coal.execution.field3c38,cursor,'real mouse extracts contained Coal');
    const replacement=children()[0];assert.notEqual(replacement,coal,'empty bag naturally dispenses replacement');assert.equal(children().length,1);
    const floor=[700,420];await drag(press,floor,10);await drop(floor);assert.notEqual(coal.execution.field3c38,cursor);assert.equal(coal.execution.field3b64,owners.area);
    const grab=point(coal);mouse(...grab,1);await frame();assert.equal(coal.execution.field3c38,cursor);
    const target=[(bag.execution.field3c68+bag.execution.field3c70)>>1,(bag.execution.field3c6c+bag.execution.field3c74)>>1];await drag(grab,target,12);await drop(target);
    for(let n=0;n<5&&live(coal);n++){mouse(20,20,0);await frame();}
    assert.equal(live(coal),false,'returned adjective46 Coal is retired by native bag Host14');assert.deepEqual(children(),[replacement]);
    coalInteraction={extracted:true,replenished:true,returnedRetired:true,children:1,inputOnly:true};
   }
   if(batch==='surprise'){ //Real mouse lifts the lid, takes the Bubble Maker out and lets it blow original bubbles.
    const present=[...toys.keys()][0],host=present.execution.field3430,kids=()=>heap.pointerWords(host.field110).slice(0,host.field114).filter(Boolean),kind=a=>nativeFamilyRoomToyKind(a.execution.field0),inScene=k=>scene().filter(a=>a&&live(a)&&kind(a)===k);
    surpriseInteraction={initial:{state:host.field10c,children:kids().map(kind),caseRows:['Surprise','Bubble Maker','Surprise Lid'].map(rowOf)}};
    assert.equal(host.field10c,0,'the filled present starts closed');assert.deepEqual(kids().map(kind).sort(),['bubblemaker','surpriselid'],'original fill: Bubble Maker, then lid');
    const groups=[],playback=(await import('../../web/petz/native-filmstrip-playback.js')).createNativeFilmstripPlayback(world),owner=new Map();world.selectNativeSurpriseGroup=(film,name)=>{groups.push({tick:shell.field368,who:owner.get(film)??'?',name});return playback.selectNamed(film,name);}; //observes; the original group body runs
    const point=a=>[(a.execution.field140+a.execution.field148)>>1,(a.execution.field144+a.execution.field14c)>>1],lid=kids().find(a=>kind(a)==='surpriselid'),maker=kids().find(a=>kind(a)==='bubblemaker');
    owner.set(present.execution.field3c24,'present');owner.set(maker.execution.field3c24,'maker');
    const lidAt=point(lid);mouse(...lidAt,1);await frame();assert.equal(lid.execution.field3c38,cursor,'clicking the closed present lifts its lid');
    const lidTo=[lidAt[0]+170,lidAt[1]+70];await drag(lidAt,lidTo,6);await drop(lidTo);assert.equal(host.field10c,3,'removing the lid opens the present');assert.notEqual(lid.execution.field3c38,cursor);
    const makerAt=point(maker);mouse(...makerAt,1);await frame();assert.equal(maker.execution.field3c38,cursor,'the open present gives up its Bubble Maker');
    const makerTo=[makerAt[0]-170,makerAt[1]+60];await drag(makerAt,makerTo,6);await drop(makerTo);assert.notEqual(maker.execution.field3c38,cursor);assert.ok(!kids().includes(maker),'the Bubble Maker is on the floor');
    owner.set(maker.execution.field3c24,'maker');let most=0;const bubbleFrames=new Set(),makerFrames=new Set(),seen=new Set();
    for(let n=0;n<160;n++){mouse(20,20,0);await frame();const b=inScene('bubble');most=Math.max(most,b.length);for(const x of b){seen.add(x);owner.set(x.execution.field3c24,'bubble');bubbleFrames.add(x.execution.field3c24.field112);}makerFrames.add(maker.execution.field3c24.field112);}
    const popped=[...seen].filter(x=>!live(x)).length;
    surpriseInteraction={...surpriseInteraction,lidLifted:true,opened:host.field10c,makerTakenOut:true,bubblesBlown:seen.size,mostAtOnce:most,bubblesRetired:popped,makerFrames:makerFrames.size,bubbleFrames:bubbleFrames.size,groups:[...new Set(groups.map(g=>g.who+':'+g.name))],inputOnly:true};
    assert.ok(seen.size>0,'the Bubble Maker blows original bubbles');assert.ok(makerFrames.size>1&&bubbleFrames.size>1,'original Bubble Maker and bubble frames advance');
    delete world.selectNativeSurpriseGroup;
   }
   if(batch==='flute'){ //Case retrieval holds the toy without RunClicksGrabbed; a real floor pickup plays it.
    const flute=[...toys.keys()][0],s=flute.execution,grab=[(s.field140+s.field148)>>1,(s.field144+s.field14c)>>1];mouse(...grab,1);await frame();assert.equal(s.field3c38,cursor,'real mouse picks up the Flute');
    const to=[grab[0]+60,grab[1]];await drag(grab,to,4);for(let n=0;n<40;n++){mouse(...to,1);await frame();}await drop(to);assert.notEqual(s.field3c38,cursor);
   }
   if(batch==='flutebasket'){ //Real mouse carries the Flute over the Snake Basket; its update calls CSnakeBasket +0/+4.
    const [flute,basket]=[...toys.keys()],b=basket.execution,point=a=>[(a.execution.field140+a.execution.field148)>>1,(a.execution.field144+a.execution.field14c)>>1],seen=fluteObservation;
    const grab=point(flute);mouse(...grab,1);await frame();assert.equal(flute.execution.field3c38,cursor,'real mouse picks up the Flute');
    const over=point(basket);await drag(grab,over,8);const arms=[];let last=b.field3c6c,pop=null;
    for(let n=0;n<300&&!arms.length;n++){mouse(...over,1);await frame();if(b.field3c6c>last)arms.push({update:n,countdown:b.field3c6c});last=b.field3c6c;}
    assert.ok(arms.length,'a held Flute over the Snake Basket arms its countdown');const tunes=seen.groups.length;
    const away=[150,420];await drag(over,away,6);await drop(away);
    for(let n=0;n<120&&!pop;n++){mouse(20,20,0);await frame();if(b.field3c6c>last)arms.push({update:'after',countdown:b.field3c6c});if(last>=0&&b.field3c6c===-1&&b.flag3667===0)pop={update:n};last=b.field3c6c;}
    assert.ok(pop,'the armed Snake Basket pops out');fluteObservation.basket={arms,pop,tunesWhileHeld:tunes};
   }
   if(batch==='flutecharm'){ //Real pickups beside the male pet: each plays a tune and rolls the original 15% charm (+2b8) for pets within 200.
    const flute=[...toys.keys()][0],s=flute.execution,point=a=>[(a.execution.field140+a.execution.field148)>>1,(a.execution.field144+a.execution.field14c)>>1];let pickups=0,moved=false;
    for(let n=0;n<80&&!catnipped.length;n++){const at=point(flute);mouse(...at,1);await frame();
     if(s.field3c38===cursor){pickups++;const [x,y]=point(first),to=moved?at:[x+(x<320?70:-70),y];if(!moved)await drag(at,to,4);moved=true;await drop(to);}else{mouse(20,20,0);await frame();}
     for(let i=0;i<3;i++){mouse(20,20,0);await frame();}}
    assert.ok(catnipped.length,'a real Flute pickup charms a nearby pet');fluteObservation.charm={pickups,tunes:fluteObservation.groups.length};
   }
   if(fluteObservation){assert.ok(fluteObservation.groups.some(g=>g.name==='Playing')&&fluteObservation.events.includes(8),'a real Flute pickup plays a tune and tells the pets');context.diagnostic(JSON.stringify({flute:fluteObservation}));}
   if(batch==='towelcontact'){
    // Allow ordinary entrance to finish. No goals, model colors or holder fields
    // are assigned: the contact is controlled solely through the input prelude.
    for(let n=0;n<55;n++){mouse(20,20,0);await frame();}
    const towel=[...toys.keys()][0],center=a=>[(a.execution.field140+a.execution.field148)>>1,(a.execution.field144+a.execution.field14c)>>1];
    assert.equal(first.execution.field3b64,owners.area,'ordinary pet entrance completed');
    assert.equal(world.restoreNativeTowelPetColor,undefined);assert.equal(world.invokeNativePetColorRestoreVirtual,undefined);assert.equal(world.selectNativeFamilyRoomToyFrame,undefined);
    const petRegistry=world.getNativePetRegistry(),priorAssign=petRegistry.assignInfo,priorRestore=world.getNativePetColorRestoreStackBytes,priorPicture=world.getNativePetPictureStackBytes,events=[],portraits=new Map([first,second].map(a=>[a,heap.readPointer(a.execution.field4b64,0x1404)]));let restores=0,pictures=0,assignments=0;
    world.getNativePetColorRestoreStackBytes=(...args)=>{restores++;events.push('restore');return priorRestore.apply(world,args);};
    world.getNativePetPictureStackBytes=(...args)=>{pictures++;events.push('portrait');return priorPicture.apply(world,args);};
    petRegistry.assignInfo=function(...args){const result=priorAssign.apply(this,args);assignments++;events.push('registry');return result;};
    try{
     const start=center(towel);mouse(...start,1);await frame();assert.equal(towel.execution.field3c38,cursor,'real mouse press picks up native Towel');
     let attempts=0;for(;attempts<100&&assignments===0;attempts++){const target=center(first);mouse(...target,1);await frame();assert.equal(towel.execution.field3c38,cursor,'Towel remains held during real mouse contact');}
     assert.ok(restores>0,'actual Towel overlap reaches default color restore');assert.ok(pictures>0,'default restore invokes native portrait');assert.ok(assignments>0,'default restore assigns registry info');assert.deepEqual(events.slice(0,3),['restore','portrait','registry']);
     const changed=[first,second].filter(a=>heap.readPointer(a.execution.field4b64,0x1404)!==portraits.get(a));assert.ok(changed.length>0,'native portrait owner is replaced');
     for(const a of changed){const node=a.execution.field3080,lnz=node.field184;assert.ok(node.field78e9.every(x=>x===0));assert.ok(node.field7aec.every(x=>x===-1));assert.deepEqual([...lnz.fieldd7d4],[...lnz.fielddfd4]);assert.equal(lnz.field35c0,lnz.field35c4);const index=petRegistry.descriptorRows().findIndex(r=>(r.field0&65535)===(a.execution.field3694&65535));assert.equal(petRegistry.infoRows()[index].fieldc,a.execution.field4b64);}
     await drag(center(towel),[650,300],8);await drop([650,300]);assert.notEqual(towel.execution.field3c38,cursor,'real release drops the Towel');contact={restores,pictures,assignments,attempts,changedPets:changed.length,events:events.slice(0,12),inputOnly:true,syntheticDye:false};
    }finally{world.getNativePetColorRestoreStackBytes=priorRestore;world.getNativePetPictureStackBytes=priorPicture;petRegistry.assignInfo=priorAssign;}
   }
  }catch(error){failure=error;}
  // Observation: each pet's top goal/plan with its two targets, and who holds each toy.
  const label=a=>a===null||a===undefined||a===0?'-':toys.get(a)??pets.get(a)??(a===cursor?'cursor':a===world.global66acf8?'empty':isNativeBreedVtable(a?.execution?.field0)?'other pet':a?.execution?.field0?.module?.container?.replace(/^.*\/|\.toy$/g,'')??'other');
  const goals=new Map(),holds=new Map(),trace=[];let sledMotion=null;
  if(!failure&&batch==='sledmotion')try{const sled=[...toys.keys()][0],bytes=heap.bytes(sled),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);createNativeSled(world).startRiding(sled,1);assert.equal(sled.execution.flag3669,0);sledMotion={selectedByComponent:true,initialSpeed:data.getFloat64(0x3bd0,true),positions:new Set(),frames:new Set(),stoppedAt:null};}catch(error){failure=error;}
  const planeFlight=batch==='plane'&&!failure?{positions:new Set(),frames:new Set(),films:new Set(),pausedUpdates:0,landedAt:null}:null;
  // Red Toy Car: ordinary updates after the real drop run its own goal list (horn, drive, turn, reverse).
  const carDrive=batch==='redcar'&&!failure?{positions:new Set(),frames:new Set(),goals:new Set(),groups:new Set(),maxSpeed:0}:null;
  const count=(map,key)=>map.set(key,(map.get(key)??0)+1);
  if(!failure)try{for(;ticks<updates;ticks++){
   await frame();
   if(carDrive){const car=[...toys.keys()][0],s=car.execution,b=heap.bytes(car),speed=new DataView(b.buffer,b.byteOffset,b.length).getFloat64(0x3c88,true);carDrive.positions.add(`${s.field140},${s.field144}`);carDrive.frames.add(s.field3c24.field112);carDrive.goals.add(s.field3c70);carDrive.groups.add(String.fromCharCode(...s.field3c24.field10).split('\0')[0]);carDrive.maxSpeed=Math.max(carDrive.maxSpeed,Math.abs(speed));}
   if(planeFlight){const s=[...toys.keys()][0].execution;planeFlight.positions.add(`${s.field140},${s.field144}`);planeFlight.frames.add(s.field3c24.field112);planeFlight.films.add(s.field3c24===s.field3c84?'left':'right');if(s.field3c68>=0)planeFlight.pausedUpdates++;if(s.flag3669&&planeFlight.landedAt===null)planeFlight.landedAt=ticks;}
   if(sledMotion){const sled=[...toys.keys()][0],s=sled.execution;sledMotion.positions.add(`${s.field140},${s.field144}`);sledMotion.frames.add(s.field3c24.field112);if(s.flag3669&&sledMotion.stoppedAt===null)sledMotion.stoppedAt=ticks;}
   for(const[a,who]of pets){if(!live(a))continue;const g=a.execution.field3d50?.field14?.[0];if(!g)continue;
    const key=`${who} ${g.field4}/${g.field44} ${label(g.field14)}|${label(g.field24)}`;count(goals,key);const carried=a.execution.field330c;if(carried&&toys.has(carried))count(holds,`${toys.get(carried)} carried by ${who}`);}
   for(const[t,name]of toys){if(!live(t))continue;const h=t.execution.field3c38;if(h&&h!==0)count(holds,`${name} by ${label(h)}`);}
   if(ticks%500===0)trace.push(`${ticks}:${[...pets].map(([a])=>live(a)?`${a.execution.field3d50?.field14?.[0]?.field4}`:'gone').join(',')}`);
   if(![...pets.keys()].some(live))break;
  }}catch(error){failure=error;}
  if(!failure&&carDrive)try{assert.ok(carDrive.positions.size>1,'native Red Toy Car driving moves its real draw rectangle');assert.ok(carDrive.frames.size>1,'original Red Toy Car SPR frames advance');assert.ok(carDrive.maxSpeed>0,'native goal ramps the car speed');}catch(error){failure=error;}
  if(!failure&&planeFlight)try{assert.ok(planeFlight.positions.size>1,'native Plane flight moves its real draw rectangle');assert.ok(planeFlight.frames.size>1,'original Plane SPR frames advance');}catch(error){failure=error;}
  if(!failure&&planeFlight)try{
   const plane=[...toys.keys()][0],s=plane.execution;let caught=false;
   for(let attempt=0;attempt<80;attempt++){
    const point=[(s.field140+s.field148)>>1,(s.field144+s.field14c)>>1];
    if(point[0]<30||point[0]>990||point[1]<30||point[1]>730){mouse(20,20,0);await frame();continue;}
    mouse(...point,1);await frame();
    if(s.field3c38===cursor){caught=true;break;}
    mouse(...point,0);await frame();
   }
   assert.ok(caught,'real native mouse input catches the flying Plane');
   planeFlight.caughtByPlayer=true;const point=[(s.field140+s.field148)>>1,(s.field144+s.field14c)>>1];
   await drag(point,[600,500],12);mouse(600,500,1);await frame();await drop([600,500]);
   assert.notEqual(s.field3c38,cursor);assert.equal(s.flag3669,1,'gentle player drop ends flight');
  }catch(error){failure=error;}
  if(!failure&&batch==='scratchposts'&&species==='cats')try{
   // Selected acquaintance through the same native learn body used by Plan42;
   // no trait or RNG override. This is not an autonomous investigation claim.
   const {createNativePetSharpenTarget}=await import('../../web/petz/native-pet-sharpen-target.js'),api=createNativePetSharpenTarget(world),found=new Set(),baseline=heap.stackDiagnostics().frames;
   const {createNativeHeapRecordViews}=await import('../../web/petz/native-actor-storage.js'),{constructNativeSpriteReference,createNativeReferenceLink}=await import('../../web/petz/native-reference-link.js'),{createNativePersonalityStartup}=await import('../../web/petz/native-personality-startup.js');
   const raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw);for(const n of[0,4,8,12])views.pointers.add(n);
   const reference=constructNativeSpriteReference(views.record(0,16)),links=createNativeReferenceLink(world),people=createNativePersonalityStartup(world);
   try{for(const post of toys.keys()){links.assign(reference,post);for(const pet of pets.keys())if(live(pet)){people.learn(pet.execution.field3d44,reference);assert.equal(people.knows(pet.execution.field3d44,reference),true);}}}
   finally{links.destroy(reference,0);heap.releaseStackStorage(raw);}
   const selectedCounts=new Map();for(let n=0;n<100&&found.size<2;n++)for(const pet of pets.keys())if(live(pet)){const target=api.select(pet);if(toys.has(target))found.add(toys.get(target));const name=label(target);selectedCounts.set(name,(selectedCounts.get(name)??0)+1);}
   for(const post of toys.keys()){assert.equal(post.execution.field3b50,100);assert.ok(post.execution.field3678,'post owns its approach boundary');}
   context.diagnostic(JSON.stringify({postAdmission:[...toys].map(([a,name])=>({name,sharpenability:a.execution.field3b50,ledge:!!a.execution.field3678,physical:a.execution.flag3665}))}));
   context.diagnostic(JSON.stringify({selectedCounts:[...selectedCounts]}));assert.equal(found.size,2,'acquainted original cats select both posts through the native selector');
   assert.equal(heap.stackDiagnostics().frames,baseline);
   context.diagnostic(JSON.stringify({selectedNativeAcquaintance:true,selectedSharpenQueries:true,posts:[...found],naturalScratch:[...goals].filter(([key])=>key.includes(' 83/78 '))}));
   if(process.env.PETZ_POST_SCRATCH){const acceptance=await import('./native-scratching-post-acceptance.mjs');if(process.env.PETZ_POST_SCRATCH==='1')await acceptance.acceptScratchingPosts({world,heap,pets:[...pets.keys()],toys,frame,context,...(singleCat?{priority:100,maxAttempts:1,continuation:process.env.PETZ_POST_CONTINUE==='1'}:{})});await acceptance.restoreScratchingPosts({world,heap,area:owners.area,toys,frame,context});}
  }catch(error){failure=error;}
  if(!failure&&batch==='feeder'&&process.env.PETZ_FEEDER_USE==='1')try{
   // Selected native consumption/use, with original RNG and film queues; not autonomous feeding.
   const feeder=[...toys.keys()][0],s=feeder.execution,v=createNativeToyUpdateVirtuals(world),baseline=heap.stackDiagnostics().frames,amounts=[],frames=new Set();
   assert.ok(!s.field3c38);assert.equal(s.field3c68,1);assert.equal(s.field3c80,20);
   let done=0;for(let n=0;n<5&&!done;n++){const before=s.field3c6c;done=v(feeder,s.field0,0x254);const expected=Math.max(0,before-20);assert.equal(done,Number(expected===0));assert.ok(s.field3c6c===expected||(done&&s.field3c6c===100),'only original empty nudge can refill');amounts.push(s.field3c6c);}
   assert.equal(done,1,'five native twenty-unit bites reach empty');
   for(let n=0;n<65;n++){await frame();frames.add(s.field3c24.field112);}
   let uses=0;while(s.field3c6c===0&&uses<12){v(feeder,s.field0,0x274);uses++;for(let n=0;n<65;n++){await frame();frames.add(s.field3c24.field112);}}
   assert.equal(s.field3c6c,100,'bounded actual 90-percent native use refills the feeder');assert.equal(s.field3c70,0);assert.equal(heap.stackDiagnostics().frames,baseline);
   context.diagnostic(JSON.stringify({feederSelectedComponent:true,amounts,uses,frames:[...frames],nativeRandomUnchanged:true}));
  }catch(error){failure=error;}
  if(!failure&&batch==='catnip'&&process.env.PETZ_CATNIP_GROWTH==='1')try{
   // Explicitly selected native eating component, not a claim of autonomous pet consumption.
   const plant=[...toys.keys()][0],s=plant.execution,v=createNativeToyUpdateVirtuals(world),bowl=createNativeSpriteBowl(world),baseline=heap.stackDiagnostics().frames;
   assert.ok(!s.field3c38,'plant is unheld after ordinary Case/drop updates');assert.equal(s.field3c6c,100);
   const frames=[];for(let bite=1;bite<=10;bite++){const done=v(plant,s.field0,0x254);assert.equal(s.field3c6c,100-bite*10);assert.equal(done,Number(bite===10));frames.push(s.field3c70);}
   assert.equal(s.field3c70,5);let growthUpdates=0;const stages=[];
   while(s.field3c70!==0&&growthUpdates<7200){const before=s.field3c70;bowl.afterHistory(plant);growthUpdates++;if(s.field3c70!==before)stages.push(s.field3c70);}
   assert.deepEqual(stages,[4,3,2,1,0]);assert.equal(s.field3c6c,100);assert.equal(heap.stackDiagnostics().frames,baseline);
   context.diagnostic(JSON.stringify({catnipSelectedComponent:true,bites:10,frames,growthUpdates,stages,amount:s.field3c6c,nativeRandomUnchanged:true}));
  }catch(error){failure=error;}
  if(!failure&&batch==='chest')try{const [chest,child]=[...toys.keys()],baseline=heap.stackDiagnostics().frames;createNativeActorRemoval(world).invoke(chest,chest.execution.field0,0x6c,1);for(let n=0;n<5&&(live(chest)||live(child));n++){mouse(20,20,0);await frame();}assert.equal(live(chest),false,'native removal frees Chest owner');assert.equal(live(child),false,'native Host teardown retires contained child');assert.equal(heap.stackDiagnostics().frames,baseline);chestInteraction.nativeRetired=true;}catch(error){failure=error;}
  if(!failure&&batch==='coal')try{const bag=[...toys.keys()][0],host=bag.execution.field3430,child=heap.readPointer(host.field110,0),baseline=heap.stackDiagnostics().frames;createNativeActorRemoval(world).invoke(bag,bag.execution.field0,0x6c,1);for(let n=0;n<5&&(live(bag)||live(child));n++){mouse(20,20,0);await frame();}assert.equal(live(bag),false,'native removal retires Bag owner');assert.equal(live(child),false,'native Host destruction retires replacement Coal');assert.equal(heap.stackDiagnostics().frames,baseline);coalInteraction.nativeRetired=true;}catch(error){failure=error;}
  if(!failure&&sledMotion)try{assert.ok(sledMotion.positions.size>1,'real SmoothPolarOffset changes native geometry');assert.ok(sledMotion.frames.size>1,'original SPR frames advance');assert.notEqual(sledMotion.stoppedAt,null,'ordinary updates stop the selected ride');}catch(error){failure=error;}
  if(!failure&&(['xmastree','xmasornaments','xmaslights'].includes(batch)||batch==='legacyglobe'||batch==='vacuum'||batch==='paint'||batch==='jackolantern'||batch==='fleacircus'||batch==='fishpair'||batch==='vase'||batch==='feeder'||batch==='bugs'||batch==='catnip'||batch==='medicine'||batch==='dogbed'||batch==='skateboard'||batch==='carpets'||batch==='easter'||batch==='wicker'||batch==='simpleclocks'||batch==='plane'||batch==='redcar'||batch==='menorah'||batch==='flowerseeds'||batch==='exoticseeds'||batch==='sunflowerseeds'||batch==='redpillows'||batch==='satinpost'||batch==='scratchposts'||batch==='framesblue'||batch==='framesgreen'||batch==='snowball'||batch==='sled'||batch==='sledmotion'||batch==='stool'||batch==='tallstool'||batch==='confetti'||batch==='cannon'||batch==='birdfeeder'||batch==='wildwestfinds'||batch==='wildwestfinds2'||batch==='tortoise'||batch==='tumbleweed'||batch==='dancer'))try{const baseline=heap.stackDiagnostics().frames;for(const toy of toys.keys())if(live(toy)){const stoolLedges=(batch==='stool'||batch==='tallstool')?[toy.execution.field3c68,toy.execution.field3c6c]:null,stoolArea=world.global66a820,ledgeCount=stoolLedges?stoolArea.field65c:0;createNativeActorRemoval(world).invoke(toy,toy.execution.field0,0x6c,1);for(let n=0;n<5&&live(toy);n++){mouse(20,20,0);await frame();}assert.equal(live(toy),false,'native removal retires the toy and its original film');if(stoolLedges){assert.equal(stoolArea.field65c,ledgeCount-2,'both Stool ledges leave the actual Area vector');for(const ledge of stoolLedges)assert.throws(()=>heap.bytes(ledge),/freed/,'native membership removal frees each Ledge owner');}}assert.equal(heap.stackDiagnostics().frames,baseline);}catch(error){failure=error;}
  if(!failure&&paintChild){for(let i=0;i<5&&live(paintChild);i++){mouse(20,20,0);await frame();}assert.equal(live(paintChild),false,'retiring Can also retires its deferred Brush owner');}
  outcome={species,batch,holdLast,planeFlight:planeFlight?{...planeFlight,positions:planeFlight.positions.size,frames:planeFlight.frames.size,films:[...planeFlight.films]}:null,carDrive:carDrive?{...carDrive,positions:carDrive.positions.size,frames:carDrive.frames.size,goals:[...carDrive.goals],groups:[...carDrive.groups]}:null,contact,cannonInteraction,chestInteraction,coalInteraction,birdFeederInteraction,easterInteraction,surpriseInteraction,sledMotion:sledMotion?{...sledMotion,positions:sledMotion.positions.size,frames:sledMotion.frames.size}:null,ticks,failure:failure?String(failure.message).slice(0,400):null,written,missingSounds:[...missingSounds],present:[...pets].filter(([a])=>live(a)).map(([,w])=>w),toysLive:[...toys].filter(([t])=>live(t)).map(([,n])=>n)};
  context.diagnostic(JSON.stringify(outcome));context.diagnostic('trace '+trace.join(' '));
  context.diagnostic('goals '+JSON.stringify([...goals].filter(([k])=>[...toys.values()].some(n=>k.includes(n))).sort((a,b)=>b[1]-a[1])));
  context.diagnostic('all goals '+JSON.stringify([...goals].sort((a,b)=>b[1]-a[1]).slice(0,40)));
  context.diagnostic('holds '+JSON.stringify([...holds].sort((a,b)=>b[1]-a[1])));
  if(catnipped)context.diagnostic('catnipped '+JSON.stringify(catnipped));
  if(failure)context.diagnostic(failure.stack.split('\n').slice(0,25).join(' | '));
  return{commitNativeWrite,primaryRetired:!live(first),companionRetired:!live(second)};
 }});
 return outcome;
}
const updates=Number(process.env.PETZ_TOY_SOAK_UPDATES??3000);
const selected=new Set((process.env.PETZ_TOY_SOAK_BATCH??Object.keys(NATIVE_TOY_SOAK_BATCHES).join(',')).split(','));
test('scratching posts: single original cat completes selected Plan78 and native persistence',async context=>{
 // Controlled mechanics only: original AddGoal51b7e1 explicitly recognizes
 // priority100 (CMP [EBX+38],64), also used by native ledge/basket goals.
 // One attempt per post; ordinary priority99 observations remain separate.
 if(process.env.PETZ_POST_SINGLE!=='1'||process.env.PETZ_POST_CONTINUE==='1'){context.skip('Set PETZ_POST_SINGLE=1 and PETZ_POST_SCRATCH=1 for isolated selected-plan acceptance');return;}
 assert.equal(process.env.PETZ_POST_SCRATCH,'1');
 const outcome=await soak(context,'cats','scratchposts',100,{singleCat:true});if(!outcome)return;
 assert.equal(outcome.failure,null,'single original cat completes both scratching plans and lifecycle');
});
test('scratching posts: single original cat continues native reassessment to successful action completion',async context=>{
 if(process.env.PETZ_POST_CONTINUE!=='1'){context.skip('Set PETZ_POST_CONTINUE=1, PETZ_POST_SINGLE=1 and PETZ_POST_SCRATCH=1');return;}
 assert.equal(process.env.PETZ_POST_SINGLE,'1');assert.equal(process.env.PETZ_POST_SCRATCH,'1');
 const outcome=await soak(context,'cats','scratchposts',100,{singleCat:true});if(!outcome)return;
 assert.equal(outcome.failure,null,'ordinary reassessment completes both scratching actions and lifecycle');
});
test('Cat Dancer: native Cleanup and direct parent deletion retire both owned actors',async context=>{
 if(process.env.PETZ_DANCER_LIFECYCLE!=='1'){context.skip('Set PETZ_DANCER_LIFECYCLE=1 for original-resource lifecycle acceptance');return;}
 const outcome=await soak(context,'cats','dancer',0);if(!outcome)return;
 assert.equal(outcome.failure,null,'both actual retirement routes preserve Dancer ownership');
});
for(const species of Object.keys(PAIRS))for(const batch of Object.keys(NATIVE_TOY_SOAK_BATCHES))
 test(`toy soak: saved test ${species} with ${batch}`,async context=>{
  if(process.env.PETZ_TOY_SOAK!=='1'||!selected.has(batch)||(process.env.PETZ_TOY_SOAK_SPECIES&&process.env.PETZ_TOY_SOAK_SPECIES!==species)){context.skip('Set PETZ_TOY_SOAK=1 (with PETZ_TOY_SOAK_BATCH, PETZ_TOY_SOAK_SPECIES and PETZ_TOY_SOAK_UPDATES) for the toy soak');return;}
  const outcome=await soak(context,species,batch,updates);if(!outcome)return;
  assert.equal(outcome.failure,null,'no native boundary during the toy soak');
 });
