import {captureFixtureDescriptorOwnership} from './native-fixture-descriptor-retirement.js';
import {captureFixtureFailedAdmissionHeap} from './native-fixture-failed-admission-heap.js';
import {nativePigsBunniesFilePath} from '../../web/petz/native-pigs-bunnies.js';
import {createNativeShellMenuBitmap} from '../../web/petz/native-shell-menu-bitmap.js';
import {loadNativeSavedCatalogForLaunchFixture} from './native-launch-day-fixture.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {NATIVE_DOOR_TABLES} from '../../web/petz/native-adoption-door.js';
import {createNativeApplicationCaseMessages} from '../../web/petz/native-application-case-messages.js';
import {verifyNativeLivePetSave} from './native-live-pet-save-fixture.js';
import {createNativeShellMediaResources} from '../../web/petz/native-shell-media-resources.js';
import {createBrowserShellBitmapPlatform} from '../../web/petz/browser-shell-bitmap-platform.js';
import {createNativeCasePetPopup} from '../../web/petz/native-case-pet-popup.js';
import {createBrowserMenuPlatform} from '../../web/petz/browser-menu-platform.js';
import {createNativeCaseIconCache} from '../../web/petz/native-case-icon-cache.js';
import {createNativeShellStartupMedia} from '../../web/petz/native-shell-startup-media.js';
import {createNativeApplicationConstruction} from '../../web/petz/native-application-construction.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {runNativeFamilyRoomFixture} from './native-family-room-startup-fixture.js';
import {createNativeStartupResourcesFromPayload} from '../../web/petz/native-texture-resources.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativeBreedModulePlatform} from '../../web/petz/native-breed-module-platform.js';
import {createNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeBreedLoadInfo} from '../../web/petz/native-breed-load-info.js';
import {createNativePetRegistryLoading} from '../../web/petz/native-pet-registry-loading.js';
import {nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {nativePetSaveOutputHostServices} from '../../web/petz/native-pet-save-output.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createBrowserCursorPlatform} from '../../web/petz/browser-cursor-platform.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeModuleUnloading} from '../../web/petz/native-module-unloading.js';
import {installNativeWorldFrameScratch} from './native-world-frame-fixture.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeScreenSurface} from '../../web/petz/native-screen-surface.js';
import {createNativeLineScanlines} from '../../web/petz/native-line-scanlines.js';
import {createNativeBallzDrawing} from '../../web/petz/native-ballz-drawing.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createNativeBannerGlobals} from '../../web/petz/native-banner-globals.js';

import {createBrowserPerformanceCounter} from '../../web/shared/browser-system-time.js';
import {createBrowserUuidPlatform} from '../../web/petz/browser-uuid-platform.js';
import {createNativeMouseResourcesFromPayload} from '../../web/petz/native-mouse-resources.js';
import {createNativeWorldControllerConstruction} from '../../web/petz/native-world-controller-construction.js';
import {createNativeApplicationWorldInitialization} from '../../web/petz/native-application-world-initialization.js';
import {createNativeBannerSpriteConstruction} from '../../web/petz/native-banner-sprite-construction.js';
import {createNativeAlpoIdAllocation} from '../../web/petz/native-alpo-id-allocation.js';
import {TEST_PETS} from './test-pets.js';

// Opt-in (mice): the end of production startup before any pet is admitted.
// Oberon (4ccac0) builds the global banner (4b3d10/4b3f10); then world
// initialization (4f21e0) builds the world controller's five MouseSprites (two
// Mice, three Cockroaches; 4cab10/4cb110, IDs 1000+10i) into the current Area,
// the Family Room, and activates their state machines (+20(1)) through its own
// body. Oberon itself, the behavior registry (50bc70) and the Host-saving
// enumeration (4c9720) stay the fixture's own startup.
async function installStartupMice({world,heap,provider,source}){
 await createNativeMouseResourcesFromPayload({payload:source.mouse,moduleRegistry:provider.moduleRegistry});
 // Production's automatic-stack providers (each takes its size last).
 // Its source text: read from disk in Node and fetched in a page, so the fixture loads in both (native-wasm-kernels.js).
 const page=new URL('../../web/petz/browser-native-application.js',import.meta.url);
 const application=page.protocol==='file:'?await (await import('node:fs/promises')).readFile(page,'utf8'):await (await fetch(page)).text();
 for(const name of new Set([...[...application.matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1))),...[...application.matchAll(/getNative(\w+)StackBytes[=:]/g)].map(m=>m[1])]))world[`getNative${name}StackBytes`]??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
 world.getNativeApplicationWorldStackBytes??=n=>new Uint8Array(n).fill(0xa5);
 if(world.global66a240===null||world.global66a240===undefined){const raw=world.allocateNativePetConstruction(0x3ec4);heap.bytes(raw).fill(0);const banners=createNativeBannerSpriteConstruction(world);world.global66a240=banners.construct(raw,1);banners.initialize(world.global66a240,createNativeAlpoIdAllocation(null,world).getUniqueId(1000));}
 const controllers=createNativeWorldControllerConstruction(world),controller=heap.registerStaticStorage(new Uint8Array(4));
 if(world.global66a7c0===undefined)controllers.initializeStatic(heap.registerStaticStorage(new Uint8Array(12)));controllers.construct(controller);
 const own=['50bc70','4ccac0','4c9720'];for(const address of own)world[`nativeApplicationInitialize${address}`]=()=>{};
 try{createNativeApplicationWorldInitialization(world).initialize(controller);}finally{for(const address of own)delete world[`nativeApplicationInitialize${address}`];}
 // The Family Room fixture also routes Area virtuals through the Adoption lifecycle
 // (invokeNativeAreaActivationVirtual), which production does not install. With
 // Mice the production routes are needed: RealExitArea (4af3c0) sends each Mouse
 // to ResetMouse (+468), and Area entry's mouse distribution (4af9b0) to Lair Host +14.
 delete world.invokeNativeAreaActivationVirtual;
}
export async function runNativeSavedPetWorldFixture({source,savedBytes,savedStat,assert,digest,audio,tickCount=55,createDisplayContext=null,displaySize=null,createWindowHandle=null,writable=false,inspectSavedBytes=null,afterLiveTicks=null,beforeCompanionAdmission=null,missingTextures=null,familyMode=1,launchDay=null,companion=null,observeAllocation=null,mice=false,initialOptionValues=[],exportOptionValues=null,expectedCasePaths=null,pigsBunnies=false,petName=TEST_PETS.maleCat.name,definitionPath='\\Resource\\Catz\\B+W Shorthair.cat',buildPet=null}){
 // buildPet (native-built-pet-fixture.js): no saved pet is read. The hook runs once the breed catalog and the
 // empty pet registry stand, makes its pet through the port's adoption path, and its return value is this
 // fixture's result. That world is not torn down: it ends with the test process.
 const publications=[],original=buildPet?null:savedBytes.slice();let result,disposeFixtureRegistries;
 await runNativeFamilyRoomFixture({initialOptionValues,exportOptionValues,expectedCasePaths,pigsBunnies,source,inputs:source,assert,digest,mode:familyMode,installAudioPlatform:audio.install,observeAllocation,createWindowHandle,displaySize,createDisplayContext:publish=>{const display=createDisplayContext??(observe=>({canvas:{width:displaySize?.[0]??640,height:displaySize?.[1]??480},createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),putImageData:observe}));return display((image,x,y)=>{publications.push({visible:image.data.some((v,i)=>i%4!==3&&v!==0),x,y});publish(image);});},afterEnter:async({world,heap,provider,libraries,shell,petRegistry,names,actor:alley,area,surface,scratchFrames})=>{
  const fixtureRoot=String.fromCharCode(...shell.field38.subarray(0,shell.field38.indexOf(0))),breedPath=path=>nativePigsBunniesFilePath('C:\\Petz'+path,pigsBunnies).slice(7);
  assert.equal(world.nativePigsBunnies,pigsBunnies);assert.equal(fixtureRoot,pigsBunnies?'C:\\Petz':'C:\\Petz5');
  // Shell startup 4795c0 (native-shell-startup.js), which this world does not run, puts string 0x1c02 into Shell +240
  // before it loads the adopted pets, then the remembered "Last User Name Entered", which a new home does not have.
  // That is the owner name Adopt Now's naming dialog offers (40fef0), a newborn takes as its owner (the child
  // factory) and Rename shows for a pet without one: a pet built here gets it as a player's pet does.
  assert.ok(names.hostServices.loadStringA(shell.field518,0x1c02,shell.field240,50)>0,'string 0x1c02 for Shell +240');
  // Caller-owned getNative*Scratch frames (for example Nursery installation) end with the outer fixture.
  const stackFrames=heap.stackDiagnostics().frames,scratchBaseline=scratchFrames(),stackBaseline=()=>stackFrames+scratchFrames()-scratchBaseline;
  const bw=await createNativeStartupResourcesFromPayload({payload:source.primary,breedId:source.primary.breedId,moduleRegistry:provider.moduleRegistry});
  // Download-owned Small libraries contain the breed only; shared texture and body lookup must also see the actual
  // species/common resource modules: the loader (native-memory-loading.js) searches a pet's own library, then the
  // shell's general libraries, which the game loads as Petz 5 Rez, Dogz 5 Rez, Catz 5 Rez (479b90). Here they are
  // the common library and the species library of each pet of this world, in the game's order; a companion of the
  // other species adds its own once its provider is made below.
  const generalModules=providers=>{const bySpecies=new Map(providers.map(p=>[p.species,p.modules[1]])),modules=[bw.modules[2],...['dog','cat'].filter(s=>bySpecies.has(s)).map(s=>bySpecies.get(s))];world.freeNativePetConstruction(shell.field51c);shell.field51c=heap.pointerWords(world.allocateNativePetConstruction(4*modules.length));modules.forEach((module,i)=>{shell.field51c[i]=module;});shell.field520=modules.length;shell.field524=modules.length;};
  generalModules([bw]);
  const routing=createNativeSharedWorldRouting(world,heap,{moduleRegistry:provider.moduleRegistry});await routing.registerStartupProvider(provider);const {factory}=await routing.registerStartupProvider(bw);routing.registerExistingActor(alley);routing.registerResourceProvider(names);routing.install();
  let companionProvider,companionFactory;
  // A same-breed companion shares the primary's breed module and catalog row, as in the original.
  const sameBreed=companion&&source.companion.breedId===source.primary.breedId;
  if(companion&&sameBreed){companionProvider=bw;companionFactory=factory;}
  else if(companion){companionProvider=await createNativeStartupResourcesFromPayload({payload:source.companion,breedId:source.companion.breedId,moduleRegistry:provider.moduleRegistry});companionFactory=(await routing.registerStartupProvider(companionProvider)).factory;if(companionProvider.species!==bw.species)generalModules([bw,companionProvider]);}
  const platform=createNativeBreedModulePlatform({moduleRegistry:provider.moduleRegistry,resourceRoot:fixtureRoot+'\\Resource',breeds:[{provider:bw,factory},...(companion&&!sameBreed?[{provider:companionProvider,factory:companionFactory}]:[])],world});Object.assign(world,platform.hostServices);
  const moduleQueue={shutdownFlags:0},exitHandlers=[];world.getNativeResourceLibraryModuleQueue=()=>moduleQueue;world.registerNativeExitHandler=f=>exitHandlers.push(f);const unloading=createNativeModuleUnloading(world);unloading.initialize();
  if(world.global647d28===undefined)createNativeBannerGlobals(world,heap).initialize();
  const breedWorld=Object.assign(Object.create(world),bw.hostServices),catalog={field0:null,field4:0,field8:0};
  // A pet built here copies its catalog row's type into its save header (LoadInfo +310). The game's catalog scan
  // (4bbb70) gives Dogz rows type 1 and Catz rows type 0; rows for saved pets keep this fixture's 0.
  createNativeBreedLoadInfo(world,heap).getLoadInfo(catalog,buildPet&&/\.dog$/i.test(definitionPath)?1:0,breedPath(definitionPath),createNativeResourceLibrary(breedWorld).clone(bw.library));
  if(companion&&!sameBreed)createNativeBreedLoadInfo(world,heap).getLoadInfo(catalog,0,breedPath(companion.definitionPath),createNativeResourceLibrary(Object.assign(Object.create(world),companionProvider.hostServices)).clone(companionProvider.library));
  world.global66a598=catalog.field0;world.global66a59c=catalog.field4;world.global66a5a0=catalog.field8;
  for(const name of ['BreedInitialization','BreedFrame'])world['getNative'+name+'StackBytes']=n=>new Uint8Array(n);
  shell.field278=2;world.getShell=()=>shell;world.getNativePetSaveStackBytes=n=>new Uint8Array(n).fill(0xa5);world.nextMilliseconds=()=>123;world.timeGetTime=()=>world.nextMilliseconds()>>>0;
  // CRT platform boundary for legacy breed mapping. This fixture reaches only
  // ASCII names; preserve C-locale byte comparison instead of locale collation.
  world.stricmp??=(a,b)=>{const bytes=x=>typeof x==='string'?Uint8Array.from(x+'\0',c=>c.charCodeAt(0)):x,x=bytes(a),y=bytes(b),lower=c=>c>=65&&c<=90?c+32:c;for(let i=0;;i++){assert.ok(i<x.length&&i<y.length,'bounded CRT names');assert.ok(x[i]<128&&y[i]<128,'fixture ASCII CRT boundary');const left=lower(x[i]),right=lower(y[i]);if(left!==right)return left-right;if(left===0)return 0;}};
  Object.assign(world,nativePetSaveInputHostServices,nativePetSaveOutputHostServices,createNativeLnzSaveStreamPlatform(world).hostServices);
  Object.assign(world,createBrowserCursorPlatform({style:{}}).hostServices);
  const text=b=>typeof b==='string'?b:String.fromCharCode(...b.subarray(0,b.indexOf(0)));
  const files=createBrowserRuntimeFilesystem({files:[...(buildPet?[]:[{path:`${fixtureRoot}\\Adopted Petz\\${petName}.pet`,bytes:savedBytes,stat:savedStat}]),...(companion?[{path:`${fixtureRoot}\\Adopted Petz\\${companion.name}.pet`,bytes:companion.bytes,stat:companion.stat}]:[])],directories:[`${fixtureRoot}\\Adopted Petz`],currentDirectory:fixtureRoot});for(const name of ['getCurrentDirectoryA','setCurrentDirectoryA','findFirstFileA','findNextFileA','findClose','getNativePetSaveFileOpenProtection','constructNativePetSaveFileInput','readNativePetSaveStream','peekNativePetSaveStream','closeNativePetSaveFileInput','destroyNativePetSaveFileInput','nativePetSaveFstat'])world[name]=files.hostServices[name];world.getNativeModulePathBuffer=()=>new Uint8Array(1024);
  world.getNativePetRegistryIdentityStackBytes=n=>new Uint8Array(n).fill(0xa5);
  // The LnZ age average's '#### WARNING' printfs (flags 0x40), which production collects as diagnostics: a young
  // bunny's kit and adult LnZ differ, so its geometry cannot be built without the report.
  world.reportNativeLnzAverageWarning??=()=>{};
  // Production platform services reached by duplicate-GUID repair (4d96ac → identity reconcile).
  world.queryPerformanceCounter??=createBrowserPerformanceCounter({now:()=>123}).queryPerformanceCounter;for(const[name,service]of Object.entries(createBrowserUuidPlatform().hostServices))world[name]??=service;if(world.global6656b0===undefined)world.global6656b0=heap.registerStaticStorage(new Uint8Array(16));
  if(launchDay)loadNativeSavedCatalogForLaunchFixture({world,heap,shell,petRegistry,launchDay,assert});else createNativePetRegistryLoading(world,petRegistry).load();assert.equal(files.diagnostics().openInputs,0);assert.equal(files.diagnostics().activeSearches,0);
  if(buildPet){result=await buildPet({world,heap,shell,petRegistry,provider,libraries,area,filesystem:files});return;}
  const primaryIndex=petRegistry.descriptorRows().findIndex(row=>text(row.field2)===petName);assert.ok(primaryIndex>=0);
  const info=petRegistry.infoRows()[primaryIndex].fieldc,header=petRegistry.descriptorRows()[primaryIndex];assert.equal(text(header.field2),petName);assert.equal(text(info.field5bbb4.field8),petName);
  const genome=info.field5bb88,ancestry=info.field5bbb4,relationships=info.field5bb7c,attitudes=info.field5bb80,guid=heap.bytes(ancestry,0x1c,16).slice();
  world.getNativeWorldAdmissionStackBytes=n=>new Uint8Array(n).fill(0xa5);
  world.getNativeRunawayPetCommandStackBytes=n=>new Uint8Array(n).fill(0xa5);
  // missingTextures collects the texture paths a pet names but the install lacks (a Petz 4 import); the original 4098f0 report is a RET.
  world.reportNativeLnzTextureLoadFailure=(_flags,_message,path)=>{const name=String.fromCharCode(...path.subarray(0,path.indexOf(0)));if(missingTextures){missingTextures.push(name);return;}throw Error('Saved texture missing: '+name);};
  let menus,caseActor;
  if(writable){
   world.getNativeBallzClipStackBytes=n=>new Uint8Array(n).fill(0xa5);
   world.getNativeInactiveStateStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);
   world.getNativeDoorOpeningStackBytes=n=>new Uint8Array(n).fill(0xa5);
   shell.flag2b=0;world.getNativeApplicationCaseMessageStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeCasePetAdmissionStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeCasePetPopupStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeCaseIconCacheStackBytes=n=>new Uint8Array(n).fill(0xa5);
   const media=await createNativeShellMediaResources({payload:source.shellMedia,module:shell.field518});const menuWorld=Object.assign(Object.create(world),createBrowserShellBitmapPlatform(heap,surface,media,world).hostServices,{getSystemMetrics:i=>source.metrics[i],getNativeShellMenuBitmapStackBytes:n=>new Uint8Array(n).fill(0xa5)});
   world.getNativeShellMenuBitmapStackBytes=n=>new Uint8Array(n).fill(0xa5);
   world.loadNativeShellMenuBitmap4d6bf0=(...args)=>createNativeShellMenuBitmap(menuWorld,heap).load(...args);
   menus=createBrowserMenuPlatform();Object.assign(world,menus.hostServices);
   world.global66a9a8=heap.registerStaticStorage(new Uint8Array(50));world.global66a968=heap.registerStaticStorage(new Uint8Array(12));createNativeShellStartupMedia(menuWorld).initializeBitmaps(world.global66a968);createNativeCaseIconCache(world).initialize(heap.registerStaticStorage(new Uint8Array(12)));
   if(!world.global6587e0)createNativeApplicationConstruction(world).initialize(heap.registerStaticStorage(new Uint8Array(0x48)));
   caseActor=heap.pointerWords(world.global66a810.field4c).slice(0,world.global66a810.field50).find(a=>a?.execution?.field0===NATIVE_CASE_TABLES.root);assert.ok(caseActor);
  }
  // Saved roster selection is enabled outside the Adoption Center (mode zero).
  // Registry appends (for example newborn descriptors) may reallocate rows; reacquire by index.
  const admit=()=>{const header=petRegistry.descriptorRows()[primaryIndex];
   if(writable){createNativeCasePetPopup(world).show(caseActor,0);assert.equal(caseActor.execution.field3dc0,0);assert.ok(menus.items(shell.field75c).some(row=>row.id===header.field0));}
   shell.field274=2;shell.field368=1;
   if(writable){const output=heap.registerStackStorage(new Uint8Array(4));try{assert.equal(createNativeApplicationCaseMessages(world).dispatch(world.global66a810,shell.field540,0x111,header.field0,0,output),1);}finally{heap.releaseStackStorage(output);}return;}
   shell.field348=header.field0;shell.field34a=0;shell.field370=80;
   createNativeWorldUpdate(shell,world).updateAdmission();
   assert.equal(shell.field348,0);assert.ok(shell.field370>=40&&shell.field370<=180);
  };
  if(mice)await installStartupMice({world,heap,provider,source});
  admit();
  const registry=world.global66a810,actors=heap.pointerWords(registry.field4c).slice(0,registry.field50),loaded=actors.find(a=>a?.execution?.field0===factory.tables.root&&a.execution.field4b64===info);
  assert.ok(loaded);assert.equal(loaded.execution.flag490e,writable?0:1);assert.equal(loaded.execution.field39a8&0x200,writable?0:0x200);assert.equal(info.field5bb88,genome);assert.equal(info.field5bbb4,ancestry);assert.equal(info.field5bb7c,relationships);assert.equal(info.field5bb80,attitudes);assert.deepEqual(heap.bytes(ancestry,0x1c,16),guid);
  world.getNativeRegionAddStackBytes=n=>new Uint8Array(n);world.getNativeHostSaveStackBytes=n=>new Uint8Array(n);world.getNativeHostLoadStackBytes=n=>new Uint8Array(n);
  world.global663328=createNativeScreenSurface(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(96)));world.global663530=heap.registerStaticStorage(new Uint8Array(8385));world.global66561c=0;world.global668e20=128;world.global6443bc=0x3f800000;
  createNativeWorldRendererSurfaces(world).initialize(world.global668e30,1,1);installNativeWorldFrameScratch(world);createNativeLineScanlines(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(12)),heap.registerStaticStorage(new Uint8Array(96)));Object.assign(world,createNativeBallzDrawing(world).hostServices);
  world.getNativeDoorChildrenStackBytes=size=>new Uint8Array(size).fill(0xa5);
  world.getNativeBrushUpdateStackBytes=(_actor,size)=>new Uint8Array(size).fill(0xa5);
  world.getNativeFamilyRoomWatchFireStackBytes=size=>new Uint8Array(size).fill(0xa5);
  world.getNativePickUpPlanStackBytes=size=>new Uint8Array(size).fill(0xa5);
  world.getNativeCaptureSpritePlanStackBytes=size=>new Uint8Array(size).fill(0xa5);
  world.getNativePetPickupApproachStackBytes=(_actor,size)=>new Uint8Array(size).fill(0xa5);
  world.getNativeBounceDockStackBytes=(_actor,size)=>new Uint8Array(size).fill(0xa5);
  world.getNativePickupStateStackBytes=(_actor,size)=>new Uint8Array(size).fill(0xa5);
  world.getNativePickupAttachmentStackBytes=(_actor,size)=>new Uint8Array(size).fill(0xa5);
  for(const name of ['AlpoPhysics','AlpoPhysicsArea','AlpoPhysicsOrder'])world[`getNative${name}StackBytes`]=(_receiver,size)=>new Uint8Array(size).fill(0xa5);
  const verifyMembership=()=>{let child=loaded;for(let depth=0;depth<4;depth++){const host=child.execution.field3b64;assert.ok(host,'admitted actor retains actual scene ownership');assert.ok(heap.pointerWords(host.field110).slice(0,host.field114).includes(child),'Host vector owns its attached child');if(host===area)return;assert.ok(writable,'preview remains directly in room');const parent=createNativeActorStorage(heap,heap.owner(host));assert.ok([NATIVE_DOOR_TABLES.root,NATIVE_CASE_TABLES.root].includes(parent.execution.field0),'native entrance ancestry is Door/Case');assert.equal(parent.execution.field3430,host);child=parent;}assert.ok(false,'entrance ancestry must reach Family Room');};
  verifyMembership();
  assert.ok(Number.isSafeInteger(tickCount)&&tickCount>=1);
  const traits=info.field9b0.field0,beforePublications=publications.length,beforeWorld=shell.field368;
  world.getNativePetGoalSocialFilterStackBytes=n=>new Uint8Array(n).fill(0xa5);
  world.getNativePetPeerReactionStackBytes=n=>new Uint8Array(n).fill(0xa5);
  world.getNativePetPaintReactionStackBytes=n=>new Uint8Array(n).fill(0xa5);
  world.getNativeFootprintStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  world.getNativeEnterDoorStateStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  world.getNativeGoToPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);
  const beforeTick=loaded.execution.field3e1c,update=createNativeWorldUpdate(shell,world);
  const savedUpdateHosts=[],savedDispatch=world.dispatchWorldSpriteUpdateTask;world.dispatchWorldSpriteUpdateTask=function*(a,r,p,...rest){if(a===loaded&&p===8){savedUpdateHosts.push(a.execution.field3b64);if(writable&&savedUpdateHosts.length===2){assert.notEqual(a.execution.field3b64,area);assert.ok(!heap.pointerWords(area.field110).slice(0,area.field114).includes(loaded),'Door transfer removes prior Area ownership');}}return yield* savedDispatch.call(this,a,r,p,...rest);};
  for(let tick=0;tick<tickCount;tick++){try{update.update();}catch(error){error.message=`Saved ${petName} tick ${tick+1}: ${error.message}; rendererBrightness=${world.global668e30.fieldb8}, sharedBrightness=${world.global6443bc}`;throw error;}assert.equal(loaded.execution.field3e1c,beforeTick+tick+1+(writable?1:0),String(tick+1));assert.equal(info.field5bb7c,relationships);assert.equal(info.field9b0.field0,traits);assert.equal(info.field5bb88,genome);verifyMembership();assert.equal(heap.stackDiagnostics().frames,stackBaseline());}
  world.dispatchWorldSpriteUpdateTask=savedDispatch;if(writable){assert.equal(savedUpdateHosts[0],area);assert.notEqual(savedUpdateHosts[1],area);verifyMembership();}assert.equal(savedUpdateHosts.length,tickCount+(writable?1:0));
  assert.equal(shell.field368,beforeWorld+tickCount);assert.ok(publications.length>beforePublications);assert.ok(publications.slice(beforePublications).some(({visible})=>visible));assert.equal(provider.diagnostics().outstandingLoads,0);assert.equal(bw.diagnostics().outstandingLoads,0);assert.equal(audio.outstandingLoads,0);
  const saved=writable?verifyNativeLivePetSave({world,heap,actor:loaded,descriptor:header,original,assert,inspectSavedBytes}):{};
  let companionActor=null,companionHeader=null;
  if(beforeCompanionAdmission)await beforeCompanionAdmission({world,heap,shell,petRegistry,filesystem:files});
  if(companion){assert.ok(writable);createNativeCasePetPopup(world).show(caseActor,0);companionHeader=petRegistry.descriptorRows().find(row=>text(row.field2)===companion.name);assert.ok(companionHeader);const out=heap.registerStackStorage(new Uint8Array(4));try{const task=createNativeApplicationCaseMessages(world).dispatchTask(world.global66a810,shell.field540,0x111,companionHeader.field0,0,out);let step=task.next();while(!step.done){assert.equal(step.value.kind,'dialog');step=task.next(world.dialogBoxParamA(step.value.module,step.value.id,step.value.parent,step.value.procedure,step.value.param));}assert.equal(step.value,1);}finally{heap.releaseStackStorage(out);}companionActor=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a?.execution?.field0===companionFactory.tables.root&&text(a.execution.field4b64.field5bbb4.field8)===companion.name);assert.ok(companionActor);}
  const completion=afterLiveTicks?await afterLiveTicks({world,heap,actor:loaded,descriptor:header,info,original,area,companionActor,companionHeader,provider,libraries,shell,petRegistry,names,filesystem:files,source,modulePlatforms:[platform]}):null;
  async function retire(actor){const task=createNativeActorDeletion(world).invokeTask(actor,actor.execution.field0,0,1);let step=task.next();while(!step.done){const intent=step.value;assert.equal(intent.kind,'write');assert.equal(typeof completion?.commitNativeWrite,'function','Fixture needs a real write completion for asynchronous teardown');await completion.commitNativeWrite(intent);const now=world.nextUnixTime();files.mountFile({path:fixtureRoot+intent.relativePath,bytes:intent.bytes,stat:{mtime:now,ctime:now}});step=task.next(true);}}

  const descriptorOwnership=captureFixtureDescriptorOwnership({world,heap,libraries,modules:[bw.modules[0],...(companion&&!sameBreed?[companionProvider.modules[0]]:[])],platform,unloading});
  disposeFixtureRegistries=()=>descriptorOwnership.dispose();

  // A callback may already have retired the companion through native pairing (4d0220 prelude).
  if(companionActor){if(!completion?.companionRetired)await retire(companionActor);unloading.flush();assert.equal(companionProvider.diagnostics().outstandingLoads,0);}

  // Native scene transfer (for example Nursery entry) may already have departed the primary pet.
  const primaryRetired=Boolean(completion?.primaryRetired);if(primaryRetired)assert.throws(()=>heap.bytes(loaded),/freed/);
  const privateOwners=primaryRetired?[]:[loaded,...[4,0x20,0x24,0x28,0x3d44,0x3d48,0x3d50,0x3d54,0x3c28,0x3d58,0x4afc,0x4b0c,0x4aec,0x4adc].map(n=>loaded.execution['field'+n.toString(16)])].filter(p=>p!==null&&p!==0).map(p=>heap.owner(p));
  assert.ok(publications.length>0);assert.deepEqual(heap.bytes(ancestry,0x1c,16),guid);
  if(!primaryRetired)await retire(loaded);unloading.flush();
  for(const owner of privateOwners)assert.throws(()=>heap.bytes(owner),/freed/);assert.ok(!heap.pointerWords(area.field110).slice(0,area.field114).includes(loaded));assert.ok(!heap.pointerWords(registry.field4c).slice(0,registry.field50).includes(loaded));
  assert.throws(()=>heap.bytes(loaded),/freed/);assert.equal(petRegistry.infoRows()[primaryIndex].fieldc,info);assert.equal(info.field1408.field4,petRegistry.infoRows()[primaryIndex]);assert.equal(info.field5bb7c,relationships);assert.deepEqual(heap.bytes(ancestry,0x1c,16),guid);descriptorOwnership.verify();assert.equal(heap.stackDiagnostics().frames,stackBaseline());
  const beforeFailure=captureFixtureFailedAdmissionHeap(heap,moduleQueue),allocate=world.allocateNativePetConstruction,exportSprite=world.invokeNativeDownloadExport,signal=Object.assign(Error('GlobalPetStateMachine allocation fault'),{nativeCode:31});let armed=false,failedActor=null;
  world.global6696c0=31;world.global6696c4=0;
  world.invokeNativeDownloadExport=(...args)=>{const actor=exportSprite(...args);failedActor=actor;armed=true;return actor;};
  world.allocateNativePetConstruction=n=>{if(armed&&n===0x54){armed=false;throw signal;}return allocate(n);};
  if(writable){let caught;try{admit();}catch(error){caught=error;}assert.equal(caught,signal);}else admit();
  world.allocateNativePetConstruction=allocate;world.invokeNativeDownloadExport=exportSprite;unloading.flush();
  assert.ok(failedActor);assert.throws(()=>heap.bytes(failedActor),/freed/);if(writable){assert.equal(world.global6696c0,31);assert.equal(world.global6696c4,0);}else{assert.equal(world.global6696c0,0);assert.equal(world.global6696c4,31);}beforeFailure.verify();
  assert.equal(petRegistry.infoRows()[primaryIndex].fieldc,info);assert.equal(info.field5bb7c,relationships);assert.deepEqual(heap.bytes(ancestry,0x1c,16),guid);assert.equal(heap.stackDiagnostics().frames,stackBaseline());descriptorOwnership.verify();
  admit();
  const retry=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a?.execution?.field0===factory.tables.root&&a.execution.field4b64===info);assert.ok(retry);assert.equal(info.field5bb7c,relationships);
  await retire(retry);unloading.flush();descriptorOwnership.verify();assert.equal(heap.stackDiagnostics().frames,stackBaseline());
  assert.deepEqual(savedBytes,original);result={...saved,ticks:tickCount,petTicks:savedUpdateHosts.length,publications:publications.length-beforePublications,disposed:true,failureBalanced:true,retried:true};
 }});
 if(buildPet)return result;
 // Terminal fixture registry disposal follows all outer startup cleanup. This is not Application Close.
 assert.equal(typeof disposeFixtureRegistries,'function');disposeFixtureRegistries();
 assert.equal(audio.outstandingLoads,0);assert.ok(audio.played>0);assert.ok(audio.details.uploads.length>0);assert.ok(audio.details.uploads.every(upload=>upload.nonzero));
 return {...result,audioPlays:audio.played};
}
