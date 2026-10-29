import {createNativeApplicationSplashCrt} from '../web/native-application-splash-crt.js';
import {createNativeCircusCannon} from '../web/native-circus-cannon.js';
import {createNativeSled} from '../web/native-sled.js';
import {nativeFamilyRoomToyKind} from '../web/native-family-room-toy-construction.js';
import {createNativeActorRemoval} from '../web/native-actor-removal.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-original.test.mjs';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../web/browser-system-time.js';
import {createNativeWorldUpdate} from '../web/native-world-update.js';
import {createNativeHostToyInitialization} from '../web/native-host-toy-initialization.js';
import {createNativeToyResourcesFromPayload} from '../web/native-toy-resources.js';
import {createNativeStarterToyModulePlatform,createNativeFamilyRoomToyModulePlatform} from '../web/native-starter-toy-module-platform.js';
import {createNativeStarterToyFactory} from '../web/native-starter-toy-factory.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../web/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../web/native-family-room-toy-factory.js';
import {createNativeDownloadRegistry} from '../web/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../web/native-resource-library.js';
import {NATIVE_CASE_TABLES} from '../web/native-case-construction.js';
import {nativeLoadInfoRows} from '../web/native-breed-load-info.js';
import {createNativeFilmstripFrames} from '../web/native-filmstrip-frames.js';
import {nativeAdoptionBallKind} from '../web/native-adoption-ball-construction.js';
import {nativeStarterToyKind} from '../web/native-adoption-starter-toy-construction.js';
import {createNativeToyUpdateVirtuals} from '../web/native-toy-update-virtuals.js';
import {createNativeBallStaticGlobals} from '../web/native-adoption-ball-update.js';
import {isNativeBreedVtable} from '../web/native-breed-startup-values.js';
import {createNativeBannerSpriteConstruction} from '../web/native-banner-sprite-construction.js';
import {createNativeAlpoIdAllocation} from '../web/native-alpo-id-allocation.js';
import {createNativeTreasureChest} from '../web/native-treasure-chest.js';

const productionStackNames=[...readFileSync(new URL('../web/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
const ansi=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));
const toyPath=container=>'\\Resource\\'+container.replaceAll('/','\\');

// Toy batches. Each batch runs in a fresh shared Family Room world.
export const NATIVE_TOY_SOAK_BATCHES={
 redpillows:['Red Pillow','Red Round Pillow'],
 satinpost:['Satin Pillow','Burlap Scratching Post'],
 framesblue:['Blue Picture Frame','Brown Picture Frame'],
 framesgreen:['Green Picture Frame','Red Picture Frame'],
 wildwestfinds:['Longhorn Skull','Arrowhead'],
 wildwestfinds2:['Fossil','Rattlesnake Tail'],
 tortoise:['Desert Tortoise'],
 tumbleweed:['Tumbleweedz'],
 birdfeeder:['Bird Feeder'],
 cannon:['Circus Cannon','Confetti Ball'],
 confetti:['Confetti Ball'],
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
async function soak(context,species,batch,updates){
 const names=NATIVE_TOY_SOAK_BATCHES[batch],holdLast=batch==='hoops'&&process.env.PETZ_TOY_SOAK_HOLD==='1';let outcome=null;
 await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,...PAIRS[species],afterLiveTicks:async owners=>{
  const {world,heap,shell,actor:first,companionActor:second,provider,libraries,source,filesystem}=owners;
  world.sprintf??=createNativeApplicationSplashCrt().hostServices.sprintf;
  world.getNativeRuntimeMemory??=()=>heap; // Production exposes the same shared heap to color restoration.
  world.getNativePetColorRestoreStackBytes??=n=>new Uint8Array(n).fill(0xa5);
  world.getNativeHostLoadStackBytes??=n=>new Uint8Array(n).fill(0xa5);
  installNativeReproductionFixturePlatform(context,owners);
  for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
  for(const name of['PetUpdate','DownloadedScripts','PetChildFactory','PetChildRestoration','PetDelivery','Stool','Confetti','Cannon','Balloon','BirdFeeder','WildWestFind','Tumbleweed','DesertTortoise','PictureFrame','PictureFrameBitmap','PictureFrameDraw','PictureFrameDestruction'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot','SnowballGoal','SledBehavior','AreaLedge'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);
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
  for(const[name,value]of Object.entries(createNativeBallStaticGlobals()))world[name]??=value; // production's static initializer
  world.getNativeStarterToyAssetsScratch??=(_actor,size)=>heap.registerStackStorage(new Uint8Array(size).fill(0xa5));world.getNativeEdibleInitializationScratch??=world.getNativeStarterToyAssetsScratch;
  world.getNativeHostToyInitializationScratch??=(_host,size)=>new Uint8Array(size);world.getNativeHostToyLimit??=()=>-1;
  if(world.global66a348===null||world.global66a348===undefined){world.global66a348=world.allocateNativePetConstruction(1);world.global66a34c=0;world.global66a350=0;}
  const root=fileURLToPath(new URL('..',import.meta.url));
  const packet=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from petz.import_assets import load_project_assets;from petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024});assert.equal(packet.status,0,packet.stderr);
  const resourceRoot=text(shell.field38)+'\\Resource',starters=await createNativeToyResourcesFromPayload({payload:JSON.parse(packet.stdout),moduleRegistry:provider.moduleRegistry}),family=await createNativeFamilyRoomToyResourcesFromPayload({payload:source.toys,moduleRegistry:provider.moduleRegistry});
  const starterFactory=createNativeStarterToyFactory(world,heap),familyFactory=createNativeFamilyRoomToyFactory(world,heap);
  const platforms=[createNativeStarterToyModulePlatform({provider:starters,factory:starterFactory,resourceRoot}),createNativeFamilyRoomToyModulePlatform({provider:family,factory:familyFactory,resourceRoot})];
  for(const name of['loadLibraryA','loadLibraryExA']){const prior=world[name];world[name]=(path,...rest)=>{const p=platforms.find(p=>p.handlesPath(path));return p?p.hostServices[name](path,...rest):prior.call(world,path,...rest);};}
  for(const name of['freeLibrary','getProcAddress','invokeNativeDownloadExport']){const prior=world[name];world[name]=(module,...rest)=>{const p=platforms.find(p=>p.owns(module));return p?p.hostServices[name](module,...rest):prior.call(world,module,...rest);};}
  world.castNativeHostToyDownload=(value,...rest)=>(nativeStarterToyKind(value?.execution?.field0)||nativeAdoptionBallKind(value?.execution?.field0))?starterFactory.castDownload(value,...rest):familyFactory.castDownload(value,...rest);
  const registry=createNativeDownloadRegistry(world,heap);
  for(const name of names){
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
  const toys=new Map(),pets=new Map([[first,species==='cats'?'male cat':'male dog'],[second,species==='cats'?'female cat':'female dog']]);
  let failure=null,ticks=0,contact=null,cannonInteraction=null,chestInteraction=null,coalInteraction=null,birdFeederInteraction=null;
  try{
   for(const[i,name]of names.entries()){
    const made=createNativeHostToyInitialization(world).initialize(owners.area,ansi(name),0,{field0:batch==='cannon'?(i===1?250:450):batch==='chest'?(i===1?850:650):320,field4:400}),[cx,cy]=cell(0);
    assert.ok(made,`${name} is constructed`);
    if(batch==='towelcontact'||batch==='chest'||(batch==='cannon'&&i===0)){toys.set(made,name);continue;} // Native host placement only; pickup below uses mouse input.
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
    const left=Math.max(80,cs.field148+40),to=holdLast&&i===names.length-1?[450,280]:[left+Math.round(i*(600-left)/Math.max(1,names.length-1)),340+(i%3)*35];await drag(press,to,6);
    if((holdLast||batch==='cannon')&&i===names.length-1){assert.equal(toy.execution.field3c38,cursor,'the player holds the final hoop during ordinary updates');toys.set(toy,name);continue;}
    await drop(to);
    assert.notEqual(toy.execution.field3c38,cursor,`${name} is dropped`);toys.set(toy,name);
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
  const count=(map,key)=>map.set(key,(map.get(key)??0)+1);
  if(!failure)try{for(;ticks<updates;ticks++){
   await frame();
   if(sledMotion){const sled=[...toys.keys()][0],s=sled.execution;sledMotion.positions.add(`${s.field140},${s.field144}`);sledMotion.frames.add(s.field3c24.field112);if(s.flag3669&&sledMotion.stoppedAt===null)sledMotion.stoppedAt=ticks;}
   for(const[a,who]of pets){if(!live(a))continue;const g=a.execution.field3d50?.field14?.[0];if(!g)continue;
    const key=`${who} ${g.field4}/${g.field44} ${label(g.field14)}|${label(g.field24)}`;count(goals,key);const carried=a.execution.field330c;if(carried&&toys.has(carried))count(holds,`${toys.get(carried)} carried by ${who}`);}
   for(const[t,name]of toys){if(!live(t))continue;const h=t.execution.field3c38;if(h&&h!==0)count(holds,`${name} by ${label(h)}`);}
   if(ticks%500===0)trace.push(`${ticks}:${[...pets].map(([a])=>live(a)?`${a.execution.field3d50?.field14?.[0]?.field4}`:'gone').join(',')}`);
   if(![...pets.keys()].some(live))break;
  }}catch(error){failure=error;}
  if(!failure&&batch==='chest')try{const [chest,child]=[...toys.keys()],baseline=heap.stackDiagnostics().frames;createNativeActorRemoval(world).invoke(chest,chest.execution.field0,0x6c,1);for(let n=0;n<5&&(live(chest)||live(child));n++){mouse(20,20,0);await frame();}assert.equal(live(chest),false,'native removal frees Chest owner');assert.equal(live(child),false,'native Host teardown retires contained child');assert.equal(heap.stackDiagnostics().frames,baseline);chestInteraction.nativeRetired=true;}catch(error){failure=error;}
  if(!failure&&batch==='coal')try{const bag=[...toys.keys()][0],host=bag.execution.field3430,child=heap.readPointer(host.field110,0),baseline=heap.stackDiagnostics().frames;createNativeActorRemoval(world).invoke(bag,bag.execution.field0,0x6c,1);for(let n=0;n<5&&(live(bag)||live(child));n++){mouse(20,20,0);await frame();}assert.equal(live(bag),false,'native removal retires Bag owner');assert.equal(live(child),false,'native Host destruction retires replacement Coal');assert.equal(heap.stackDiagnostics().frames,baseline);coalInteraction.nativeRetired=true;}catch(error){failure=error;}
  if(!failure&&sledMotion)try{assert.ok(sledMotion.positions.size>1,'real SmoothPolarOffset changes native geometry');assert.ok(sledMotion.frames.size>1,'original SPR frames advance');assert.notEqual(sledMotion.stoppedAt,null,'ordinary updates stop the selected ride');}catch(error){failure=error;}
  if(!failure&&(batch==='redpillows'||batch==='satinpost'||batch==='framesblue'||batch==='framesgreen'||batch==='snowball'||batch==='sled'||batch==='sledmotion'||batch==='stool'||batch==='confetti'||batch==='cannon'||batch==='birdfeeder'||batch==='wildwestfinds'||batch==='wildwestfinds2'||batch==='tortoise'||batch==='tumbleweed'))try{const baseline=heap.stackDiagnostics().frames;for(const toy of toys.keys())if(live(toy)){const stoolLedges=batch==='stool'?[toy.execution.field3c68,toy.execution.field3c6c]:null,stoolArea=world.global66a820,ledgeCount=stoolLedges?stoolArea.field65c:0;createNativeActorRemoval(world).invoke(toy,toy.execution.field0,0x6c,1);for(let n=0;n<5&&live(toy);n++){mouse(20,20,0);await frame();}assert.equal(live(toy),false,'native removal retires the toy and its original film');if(stoolLedges){assert.equal(stoolArea.field65c,ledgeCount-2,'both Stool ledges leave the actual Area vector');for(const ledge of stoolLedges)assert.throws(()=>heap.bytes(ledge),/freed/,'native membership removal frees each Ledge owner');}}assert.equal(heap.stackDiagnostics().frames,baseline);}catch(error){failure=error;}
  outcome={species,batch,holdLast,contact,cannonInteraction,chestInteraction,coalInteraction,birdFeederInteraction,sledMotion:sledMotion?{...sledMotion,positions:sledMotion.positions.size,frames:sledMotion.frames.size}:null,ticks,failure:failure?String(failure.message).slice(0,400):null,written,missingSounds:[...missingSounds],present:[...pets].filter(([a])=>live(a)).map(([,w])=>w),toysLive:[...toys].filter(([t])=>live(t)).map(([,n])=>n)};
  context.diagnostic(JSON.stringify(outcome));context.diagnostic('trace '+trace.join(' '));
  context.diagnostic('goals '+JSON.stringify([...goals].filter(([k])=>[...toys.values()].some(n=>k.includes(n))).sort((a,b)=>b[1]-a[1])));
  context.diagnostic('all goals '+JSON.stringify([...goals].sort((a,b)=>b[1]-a[1]).slice(0,40)));
  context.diagnostic('holds '+JSON.stringify([...holds].sort((a,b)=>b[1]-a[1])));
  if(failure)context.diagnostic(failure.stack.split('\n').slice(0,25).join(' | '));
  return{commitNativeWrite,primaryRetired:!live(first),companionRetired:!live(second)};
 }});
 return outcome;
}
const updates=Number(process.env.PETZ_TOY_SOAK_UPDATES??3000);
const selected=new Set((process.env.PETZ_TOY_SOAK_BATCH??Object.keys(NATIVE_TOY_SOAK_BATCHES).join(',')).split(','));
for(const species of Object.keys(PAIRS))for(const batch of Object.keys(NATIVE_TOY_SOAK_BATCHES))
 test(`toy soak: saved test ${species} with ${batch}`,async context=>{
  if(process.env.PETZ_TOY_SOAK!=='1'||!selected.has(batch)||(process.env.PETZ_TOY_SOAK_SPECIES&&process.env.PETZ_TOY_SOAK_SPECIES!==species)){context.skip('Set PETZ_TOY_SOAK=1 (with PETZ_TOY_SOAK_BATCH, PETZ_TOY_SOAK_SPECIES and PETZ_TOY_SOAK_UPDATES) for the toy soak');return;}
  const outcome=await soak(context,species,batch,updates);if(!outcome)return;
  assert.equal(outcome.failure,null,'no native boundary during the toy soak');
 });
