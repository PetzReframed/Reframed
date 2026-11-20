import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {installOriginalScene} from './native-scene-travel-fixture.js';
import {createNativeHauntedMansionLifecycle,NATIVE_HAUNTED_MANSION_HOURLY_TOYS} from '../../web/petz/native-haunted-mansion-lifecycle.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
import {createNativeApplicationScalarOptions} from '../../web/petz/native-application-scalar-options.js';
import {createNativeWorldControllerConstruction} from '../../web/petz/native-world-controller-construction.js';
import {createNativeBallStaticGlobals} from '../../web/petz/native-adoption-ball-update.js';

// The Haunted Mansion's hourly toy (RunUpdate 10003be0) over the original
// resources: every name of the three Shell +278 lists (Catz 1000921c, Dogz
// 10009144, Petz 5 100092f8) is drawn in turn through the mansion's own hourly
// body and Host::InitFillToyz (4c0a80) at (140, 550). At minute 1 the same body
// removes a toy still exactly there (Host::RemAlpo 4c21c0 and the module's
// deleting destructor). A second copy then runs through ordinary world updates:
// it stays through minute 0 and is cleared from +c78 at minute 1, removed if
// it is still at (140, 550) and otherwise only forgotten. Synthetic: only the local minute and,
// for the swept draw, the one (rand>>2) value are supplied; the module files,
// their LoadInfo and bodies are original, except the documented correction of
// the source list's nonexistent "Yellow Flying Disc" to Yellow Flying Disk.toy.
// Toy files by their exact names; "GoldFish Bowl" finds Goldfish Bowl.toy through the case-insensitive registry.
const fileName=name=>name==='GoldFish Bowl'?'Goldfish Bowl':name==='Yellow Flying Disc'?'Yellow Flying Disk':name;
const NAMES=[...new Set(NATIVE_HAUNTED_MANSION_HOURLY_TOYS.flat())];
// RealFillOnce's first-visit toys (the Haunted Box is the Enchanted Box packet's and is checked elsewhere).
const FIRST_VISIT=['Scarecrow Ragdoll','Spider Snacks Box','Paw Night Light'];
const containerOf=toy=>toy?.execution?.field0?.module?.container??null;
const ansi=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));

test('Haunted Mansion: every hourly name builds its original toy at (140, 550), stays at minute 0 and is removed at minute 1',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,step}=owners;
 // Production services the toy modules use, as the toy soak installs them: CRT sprintf, the
 // scalar Host options (Paint's and the Surprise's OnceOnly fill), the world controller (Bug
 // Barn), the ball statics, per-class automatic stacks and the shared heap.
 world.sprintf??=createNativeApplicationSplashCrt().hostServices.sprintf;world.getNativeRuntimeMemory??=()=>heap;
 const options=createNativeApplicationScalarOptions(world);
 world.readNativeHostOption??=(_a,key,cell,size,type,readOnly)=>{assert.equal(size,4);assert.equal(type,3);cell.field0=options.read(world.global6658d0,key,cell.field0,readOnly);};
 world.writeNativeHostOption??=(_a,key,cell,size,type)=>{assert.equal(size,4);assert.equal(type,3);options.write(world.global6658d0,key,cell.field0);};
 if(world.global66a7c0===undefined){const controller=createNativeWorldControllerConstruction(world);controller.initializeStatic(heap.registerStaticStorage(new Uint8Array(12)));controller.construct(heap.registerStaticStorage(new Uint8Array(4)));}
 for(const[name,value]of Object.entries(createNativeBallStaticGlobals()))world[name]??=value;
 for(const name of['PetColorRestore','SpriteColorRemap','HostLoad'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);
 for(const name of['LegacySnowGlobe','LegacySnowflake','LegacyVacuum','PaintModule','PaintLifecycle','PaintCan','PaintBrush','JackOLantern','FleaCircus','FishFood','GoldfishBowl','Goldfish','MarbleVase','LegacyFeeder','BugBarn','CatnipPlant','MedicineBottle','XmasTree','XmasDecoration','XmasBox','Dogbed','Skateboard','Carpet','EasterBasket','EasterEgg','SimpleClock','PropellerPlane','Surprise','RedToyCar','Menorah','PetUpdate','DownloadedScripts','PetChildFactory','PetChildRestoration','PetDelivery','Stool','Confetti','Cannon','Balloon','BirdFeeder','WildWestFind','Tumbleweed','DesertTortoise','PictureFrame','PictureFrameBitmap','PictureFrameDraw','PictureFrameDestruction'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
 world.getAsyncKeyState??=()=>0; // no keyboard: the Red Toy Car's arrow-key goals stay idle
 world.getNativeStarterToyAssetsScratch??=(_actor,size)=>heap.registerStackStorage(new Uint8Array(size).fill(0xa5));world.getNativeEdibleInitializationScratch??=world.getNativeStarterToyAssetsScratch;
 if(world.global66a348===null||world.global66a348===undefined){world.global66a348=world.allocateNativePetConstruction(1);world.global66a34c=0;world.global66a350=0;}
 // Scripts can name sounds no original module contains; the native catch continuation skips them.
 const missingSounds=new Set(),strict=world.reportSoundPlaybackError;world.reportSoundPlaybackError=(actor,code,detail)=>code==='sound-file-not-found'?void missingSounds.add(detail.filename):strict(actor,code,detail);
 // DownloadInfo::Load (463641) reports a name with no LoadInfo; production collects it as a diagnostic.
 // The first-visit help notice ("HauntedMan Help") is posted to the application window, as production's platform does.
 const posted=[];world.postMessageA??=(...args)=>{posted.push(args.slice(1));return 1;};
 const notFound=[];world.reportNativeDownloadNotFound=(address,path)=>notFound.push(String.fromCharCode(...path.subarray(0,path.indexOf(0))));
 const scene=await installOriginalScene(owners,'hauntedMansion',{toys:[...new Set([...NAMES.map(fileName),...FIRST_VISIT])]});
 // The local minute is the only clock field the hourly toy reads (wMinute, +10).
 let minute=30;const clock=world.getLocalTime;
 world.getLocalTime=function(b,...rest){const r=clock.call(this,b,...rest);new DataView(b.buffer,b.byteOffset,16).setUint16(10,minute,true);return r;};
 scene.travel();for(let n=0;n<10&&world.global66a810.field4.fieldc!==scene.room;n++)step(`go${n}`,{x:100,y:100},false);
 const room=scene.room;assert.ok(world.global66a810.field4.fieldc===room,'Go To enters the Haunted Mansion');assert.ok(owners.actor.execution.field3b64===room,'the pet comes along');
 const m=world.global66a810,contents=()=>owners.heap.pointerWords(m.field4c).slice(0,m.field50).filter(a=>a&&a.execution.field3b64===room);
 const firstVisit=contents().map(containerOf).filter(Boolean);
 for(const name of FIRST_VISIT)assert.ok(firstVisit.includes(`Toyz/${name}.toy`),`the first fill places the ${name}`);
 const life=createNativeHauntedMansionLifecycle(world),shl=world.getShlGlobals(),mode=shl.field278,results=[],beforeHourlyMissing=[...notFound];
 // A natural hourly draw from the shared native RNG, observed through a forwarding hook.
 const drawn=[];world.initializeNativeHostToy=(area,name,...rest)=>{drawn.push(String.fromCharCode(...name.subarray(0,name.indexOf(0))));return createNativeHostToyInitialization(world).initialize(area,name,...rest);};
 minute=0;for(let n=0;n<20&&!room.fieldc78;n++)step(`natural${n}`,{x:900,y:100},false);
 assert.ok(room.fieldc78,'an unforced minute-0 update makes an hourly toy');
 assert.equal(containerOf(room.fieldc78).toLowerCase(),`toyz/${drawn.at(-1)}.toy`.toLowerCase(),'the natural toy is the drawn name');
 assert.ok(NATIVE_HAUNTED_MANSION_HOURLY_TOYS[mode].some(name=>fileName(name).toLowerCase()===drawn.at(-1).toLowerCase()),'from the Shell mode list with its verified filename correction');
 const natural=drawn.slice();
 minute=1;step('natural-remove',{x:900,y:100},false);
 delete world.initializeNativeHostToy;
 const before=new Set(contents()),baseline=before.size;
 try{
  for(const [listMode,list] of NATIVE_HAUNTED_MANSION_HOURLY_TOYS.entries()){
   shl.field278=listMode;
   for(const [index,name] of list.entries()){
    assert.equal(room.fieldc78,null,`no hourly toy is pending before ${name}`);
    const draw=()=>{minute=0;const random=world.nextRandom;world.nextRandom=function(){world.nextRandom=random;return index*4;};try{life.hourly(room);}finally{world.nextRandom=random;}return room.fieldc78;};
    let toy=draw();
    assert.ok(toy,`${name} is built (list ${listMode}, index ${index})`);
    assert.equal(containerOf(toy),`Toyz/${fileName(name)}.toy`,`${name} comes from its own module`);
    assert.ok(contents().includes(toy),`${name} is in the Haunted Mansion`);
    // Still exactly at (140, 550) at minute 1: Host::RemAlpo and the module's deleting destructor.
    minute=1;life.hourly(room);assert.equal(room.fieldc78,null,`${name} is removed at minute 1`);assert.ok(!contents().includes(toy),`${name} leaves the Haunted Mansion`);
    toy=draw();assert.equal(containerOf(toy),`Toyz/${fileName(name)}.toy`,`${name} is built again`);
    step(`${listMode}:${name}:0`,{x:900,y:100},false);
    assert.ok(room.fieldc78===toy,`${name} stays through minute 0`);
    const t=toy.execution,at=[(((t.field140+t.field148)|0)/2)|0,(((t.field144+t.field14c)|0)/2)|0];
    minute=1;step(`${listMode}:${name}:1`,{x:900,y:100},false);
    assert.equal(room.fieldc78,null,`${name} is cleared at minute 1`);
    const kept=contents().includes(toy);
    // A toy that moved off (140, 550) is only forgotten and stays (original); the sweep removes it itself.
    // The fixture's 640x480 screen puts (140, 550) below its bottom edge, so AlpoSprite physics lifts
    // floor toys into the screen in their first update; wall toys and the Red Toy Car stay put.
    if(kept){createNativeSceneMembership(world).remove(room,toy);runNativeSynchronousTask(createNativeActorDeletion(world).invokeTask(toy,toy.execution.field0,0,1));}
    results.push({listMode,name,built:true,removed:!kept,at,left:contents().length-baseline});
   }
  }
 }finally{shl.field278=mode;world.getLocalTime=clock;}
 const added=contents().filter(a=>!before.has(a)).map(a=>containerOf(a)??String(a.execution.field0?.address?.toString(16)));
 context.diagnostic(JSON.stringify({added,natural,firstVisit,notFound,posted,missingSounds:[...missingSounds],results}));
 assert.equal(results.filter(r=>r.built).length,54+53+57,'every hourly entry builds, including the two corrected Yellow Flying Disk selections');
 assert.deepEqual(notFound,beforeHourlyMissing,'all hourly downloads resolve to installed modules');
}));
