import {createNativeNurseryResourcesFromPayload} from './native-nursery-resources.js';
import {createNativeEnchantedBoxResourcesFromPayload} from './native-enchanted-box-resources.js';
import {createNativeEnchantedBoxFactory} from './native-enchanted-box-factory.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY} from './native-enchanted-box-resource-inventory.js';
import {createBrowserNativeReadFilePlatform} from './browser-native-read-file-platform.js';
import {guardUiCommands} from './ui-availability.js';
import {initializeNativeSoundPoolLifetime} from './native-sound-pool-lifetime.js';
import {createBrowserNativeTaskDriver} from './browser-native-task-driver.js';
import {initializeNativeShellLabelLifetime} from './native-shell-label-lifetime.js';
import {createNativeCaseIconCache} from './native-case-icon-cache.js';
import {runBrowserNativeCloseConfirmation} from './browser-native-close-confirmation.js';
import {createNativeAdoptionPetInsertion} from './native-adoption-pet-insertion.js';
import {createNativeClothingModulePlatform} from './native-clothing-module-platform.js';
import {createNativeAdoptionDialogs,initializeNativeAdoptionDialogGlobals} from './native-adoption-dialogs.js';
import {createNativeWarningMessage,NATIVE_WARNING_DIALOG} from './native-warning-message.js';
import {createBrowserAdoptionDialogGdi} from './browser-adoption-dialog-gdi.js';
import {createNativeApplicationCleanup} from './native-application-cleanup.js';
import {createNativeModuleLoading} from './native-module-loading.js';
import {createBrowserUuidPlatform} from './browser-uuid-platform.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createBrowserNativePopupPlatform} from './browser-native-popup-platform.js';
import {createNativeOberonPickArea} from './native-oberon-pick-area.js';
import {initializeNativeErrorMessageGlobals} from './native-error-message.js';
import {createBrowserNativeErrorDialog} from './browser-native-error-dialog.js';
import {createBrowserNativePetPersistence} from './browser-native-pet-persistence.js';
import {createBrowserNativeSaveBoundary} from './browser-native-save-boundary.js';
import {createNativePetSaveCoordinator} from './native-pet-save-coordinator.js';
import {nativePetSaveOutputHostServices} from './native-pet-save-output.js';
import {createNativeLnzSaveStreamPlatform} from './native-lnz-save-stream-platform.js';
import {createBrowserPerformanceCounter} from './browser-system-time.js';
import {createBrowserApplicationClientInput} from './browser-application-client-input.js';
import {createNativeLineScanlines} from './native-line-scanlines.js';
import {constructNativeSpriteReference,bindNativeSpriteReferenceGlobals,createNativeReferenceLink} from './native-reference-link.js';
import {createNativeAreaRegistration} from './native-area-registration.js';
import {createNativeWorldCursor} from './native-world-cursor.js';
import {createBrowserCrtTime,nativeUnixTime,nativeUnixSeconds} from './browser-system-time.js';
import {createBrowserNativeRuntimeLoop} from './browser-native-runtime-loop.js';
import {createBrowserDevicePlatform} from './browser-device-platform.js';
import {createNativeAreaSavedState} from './native-area-saved-state.js';
import {createBrowserSystemTime} from './browser-system-time.js';
import {createNativeGotoIconResourcesFromPayload} from './native-goto-icon-resources.js';
import {createNativeSharedWorldRouting} from './native-shared-world-routing.js';
import {createBrowserIntroDialogPlatform} from './browser-intro-dialog-platform.js';
import {createNativeIntroDialog,initializeNativeIntroDialogGlobals} from './native-intro-dialog.js';
import {NATIVE_INTRO_DIALOG} from './native-application-intro-sequence.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {initializeNativeTextureCacheGlobals} from './native-texture-cache-globals.js';
import {createNativeBallGroupMaster} from './native-ball-group-master.js';
import {initializeNativeAdoptionReference} from './native-adoption-sprite-construction.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from './native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from './native-family-room-toy-factory.js';
import {createNativeToyResourcesFromPayload} from './native-toy-resources.js';
import {createNativeStarterToyFactory} from './native-starter-toy-factory.js';
import {createNativeFamilyRoomToyModulePlatform,createNativeStarterToyModulePlatform} from './native-starter-toy-module-platform.js';
import {initializeNativeApplicationIntroGlobals} from './native-application-intro-sequence.js';
import {initializeNativeApplicationRegistrationGlobals} from './native-application-registration.js';
import {loadOriginalCursorFrames,createBrowserCursorFrameHost} from './native-cursor-frame.js';
import {initializeNativeDirectoryWatcherGlobals,createNativeDirectoryWatchers,NATIVE_DIRECTORY_WATCH_THREAD} from './native-directory-watchers.js';
import {createBrowserDirectoryWatchPlatform} from './browser-directory-watch-platform.js';
import {createNativeBannerCrt} from './native-banner-crt.js';
import {createBrowserOptionFilePlatform} from './browser-option-file-platform.js';
import {createNativeEditorGlobals} from './native-editor-globals.js';
import {createNativeEditorResourcesFromPayload} from './native-editor-resources.js';
import {createBrowserAudioPlatform} from './browser-audio-platform.js';
import {createNativeSoundBufferPool} from './native-sound-mixer.js';
import {createNativeGotoMenu} from './native-goto-menu.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {initializeNativeFilmstripCacheLifetime} from './native-filmstrip-cache-destruction.js';
import {createNativeBitmapPaletteTables} from './native-texture-codec.js';
import {createNativeCaseResourcesFromPayload} from './native-case-resources.js';
import {createNativeBannerGlobals} from './native-banner-globals.js';
import {createNativeApplicationScalarOptions} from './native-application-scalar-options.js';
import {createNativeMouseResourcesFromPayload} from './native-mouse-resources.js';
import {createNativeApplicationMathGlobals} from './native-application-math-initialization.js';
import {createNativeBallStaticGlobals} from './native-adoption-ball-update.js';
import {createNativeScreenSurface} from './native-screen-surface.js';
import {createNativeWorldControllerConstruction} from './native-world-controller-construction.js';
import {initializeNativeBehaviorRegistryLifetime} from './native-behavior-registry.js';
import {createNativeCaseStartup} from './native-case-startup.js';
import {createBrowserAcmPlatform} from './browser-acm-platform.js';
import {createNativeIntroResourcesFromPayload} from './native-intro-resources.js';
import {createNativeIntroModulePlatform} from './native-intro-module-platform.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createBrowserApplicationInputPlatform} from './browser-application-input-platform.js';
import {createNativeApplicationIconResources} from './native-application-icon-resources.js';
import {createNativeApplicationUiResources} from './native-application-ui-resources.js';
import {createBrowserApplicationMenuPlatform} from './browser-application-menu-platform.js';
import {createBrowserCursorPlatform} from './browser-cursor-platform.js';
import {createBrowserWindowPlatform} from './browser-window-platform.js';
import {createBrowserMessagePlatform} from './browser-message-platform.js';
import {createBrowserApplicationWindowPlatform} from './browser-application-window-platform.js';
import {createNativeApplicationWindowProcedure} from './native-application-window-procedure.js';
import {createNativeApplicationMessages} from './native-application-messages.js';
import {createNativeApplicationCaseMessages} from './native-application-case-messages.js';
import {createNativeSoundPause} from './native-sound-pause.js';
import {createNativeOberonStorage,bindNativeOberonGlobals,createNativeOberonConstruction} from './native-oberon-construction.js';
import {createNativeApplicationSplashResources,NATIVE_APPLICATION_SPLASH_INVENTORY} from './native-application-splash-resources.js';
import {createBrowserApplicationSplashDialogPlatform} from './browser-application-splash-dialog-platform.js';
import {createNativeApplicationSplashDialog} from './native-application-splash-dialog.js';
import {createBrowserFontPlatform,installBrowserFontPlatform} from './browser-font-platform.js';
import {createNativePaletteGlobals} from './native-palette-state.js';
import {loadNativePaletteResources} from './native-palette-resources.js';
import {createBrowserPalettePlatform,readBrowserSystemColors,installBrowserPalettePlatform} from './browser-palette-platform.js';
import {createBrowserApplicationUiBitmapPlatform} from './browser-application-ui-bitmap-platform.js';
import {createNativeApplicationResourcePlatform} from './native-application-resource-platform.js';
import {loadNativeStateNameResources} from './native-state-name-resources.js';import {createNativeShellMediaResources} from './native-shell-media-resources.js';import {createBrowserShellBitmapPlatform} from './browser-shell-bitmap-platform.js';import {createNativeShellStartup} from './native-shell-startup.js';import {createNativeOptionStorage} from './native-option-storage.js';import {createBrowserOptionPlatform} from './browser-option-platform.js';import {createNativePetRegistry} from './native-pet-registry.js';import {createNativePetRegistryLoading} from './native-pet-registry-loading.js';
import {createBrowserProcessPlatform} from './browser-process-platform.js';import {createBrowserSurfacePlatform} from './browser-surface-platform.js';import {createNativeShellConstruction,bindNativeShellGlobals} from './native-shell-construction.js';import {createNativeShellResourceInitialization} from './native-shell-resource-initialization.js';import {createNativeSoundResourcesFromPayload} from './native-sound-resources.js';import {createNativeResourceDataModulePlatform} from './native-resource-data-module-platform.js';

import {createNativeRuntimeMemory} from './native-runtime-memory.js';import {createBrowserRuntimeFilesystem} from './browser-runtime-filesystem.js';import {createNativeRuntimeModulePlatform} from './native-runtime-module-platform.js';import {createNativeAreaModulePlatform} from './native-area-module-platform.js';import {createNativeBreedModulePlatform} from './native-breed-module-platform.js';import {createNativeRuntimeCatalogStorage} from './native-runtime-catalog-storage.js';import {createNativeRuntimeInitialization} from './native-runtime-initialization.js';import {createNativeCaseToyResourcesFromPayload} from './native-case-toy-resources.js';import {createNativeFamilyRoomResourcesFromPayload} from './native-family-room-resources.js';import {createNativeAdoptionResourcesFromPayload} from './native-adoption-resources.js';import {createNativeStartupResourcesFromPayload,createNativeResourceModuleRegistry} from './native-texture-resources.js';import {createNativeCaseToyFactory} from './native-case-toy-factory.js';import {createNativeToyModulePlatform} from './native-starter-toy-module-platform.js';import {NATIVE_CASE_TOY_RESOURCE_INVENTORY} from './native-case-toy-resource-inventory.js';import {createNativeResourceLibrary} from './native-resource-library.js';import {createNativeModuleUnloading} from './native-module-unloading.js';import {nativeLoadInfoRows} from './native-breed-load-info.js';

import {NativeRandom} from './goal-selection.js';
import {createBrowserFramePresenter} from './browser-frame-presenter.js';
import {createNativeApplicationConstruction} from './native-application-construction.js';
import {createNativeApplicationInitialization} from './native-application-initialization.js';
import {createNativeShellProgress} from './native-shell-progress.js';
import {createNativeApplicationSplashCrt} from './native-application-splash-crt.js';
import {decodeNativeBase64} from './native-base64.js';
// Original402570 owns Shell creation using the admitted payload catalog;
// no Shell/UI/graphics initializer is replaced.
// Production composition of one native Application/Oberon and its browser owners.
// The payload is preloaded data; this module performs no asset network requests.
// stop() stops its timer; close() awaits native confirmation, durable saves and cleanup.
export async function createBrowserNativeApplication({payload,container,optionStorage,audioContext,filesystem,petStorage,
 onCloseRequest,onFailure,onImportRequest=null,framePresenter=null,frameRate=null,uiConfiguration={},viewport=()=>({left:0,top:0,right:1024,bottom:768}),storageNamespace='petz-native.application.v1',
 automaticBytes=n=>new Uint8Array(n),unixMilliseconds=()=>Date.now(),monotonicMilliseconds=()=>performance.now(),scheduleTimeout=(fn,ms)=>setTimeout(fn,ms),cancelTimeout=id=>clearTimeout(id)}={}){
 if(!payload||!container?.ownerDocument||!optionStorage?.getItem||!audioContext||typeof viewport!=='function')throw Error('Native application requires preloaded resources, DOM container, option storage and caller-owned AudioContext.');
 const document=container.ownerDocument;
const decode=s=>{const bytes=decodeNativeBase64(s);return typeof bytes==='string'?Uint8Array.from(atob(s),c=>c.charCodeAt(0)):bytes;},random=new NativeRandom(1);
const registry=createNativeResourceModuleRegistry(),providers={case:await createNativeCaseToyResourcesFromPayload({payload:payload.case,moduleRegistry:registry}),family:await createNativeFamilyRoomResourcesFromPayload({payload:payload.family,moduleRegistry:registry}),adoption:await createNativeAdoptionResourcesFromPayload({payload:payload.adoption,moduleRegistry:registry}),nursery:await createNativeNurseryResourcesFromPayload({payload:payload.nursery,moduleRegistry:registry}),enchantedBox:await createNativeEnchantedBoxResourcesFromPayload({payload:payload.enchantedBox,moduleRegistry:registry})},breeds=[];for(const p of payload.breeds)breeds.push({provider:await createNativeStartupResourcesFromPayload({payload:p,breedId:p.breedId,moduleRegistry:registry})});
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),exits=[],world={...heap.hostServices,nativeRuntimeMemory:heap,enablePrimaryActions:true,...createBrowserSystemTime({now:unixMilliseconds}).hostServices,stackCommands:payload.commands,...providers.case.hostServices,registerNativeExitHandler:fn=>exits.push(fn),getNativePetSaveStackBytes:n=>automaticBytes(n),getNativeRuntimeCatalogStackBytes:n=>automaticBytes(n),getNativeLoadInfoStackBytes:n=>automaticBytes(n),stricmp:(a,b)=>{const str=x=>typeof x==='string'?x:String.fromCharCode(...x.subarray(0,x.indexOf(0)));const x=str(a).toLowerCase(),y=str(b).toLowerCase();return x<y?-1:x>y?1:0;}};
 Object.assign(world,createBrowserUuidPlatform().hostServices,createNativeAdoptionPetInsertion(world).hostServices);world.getNativeNullSprite=()=>{if(world.global66acf8===undefined)throw Error('Native Empty sprite singleton is not initialized.');return world.global66acf8;};world.global6656b0=heap.registerStaticStorage(new Uint8Array(16));world.global66a250=heap.registerStaticStorage(new Uint8Array(48));world.global658824=heap.registerStaticStorage(new Uint8Array(1));world.global66a678=0;const interactionReference=()=>constructNativeSpriteReference(createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(16))).record(0,16));bindNativeSpriteReferenceGlobals(world,interactionReference(),interactionReference());const alpoSoundGlobals=heap.registerStaticStorage(new Uint8Array(0x194)),interactionExitGuard=alpoSoundGlobals;Object.defineProperty(world,'global669f30',{configurable:true,get:()=>interactionExitGuard[0],set:value=>{interactionExitGuard[0]=value;}});for(const [flag,name]of[[1,'global66a088'],[2,'global66a098']])world.registerNativeExitHandler(()=>{if(!(world.global669f30&flag)){world.global669f30|=flag;createNativeReferenceLink(world).destroy(world[name],0);}});
 const fs=filesystem??createBrowserRuntimeFilesystem({files:payload.files.map(f=>({path:f.path,bytes:decode(f.encoded)})),directories:['C:\\Petz','C:\\Petz\\Skinz','C:\\Petz\\Adopted Petz','C:\\Petz\\Resource\\Clothes'],currentDirectory:'C:\\Petz'});const persistence=petStorage?await createBrowserNativePetPersistence({store:petStorage,filesystem:fs,now:unixMilliseconds}):null;Object.assign(world,fs.hostServices,nativePetSaveOutputHostServices,createNativeLnzSaveStreamPlatform(world).hostServices,createBrowserPerformanceCounter({now:monotonicMilliseconds}).hostServices,{getNativePetSaveCoordinatorStackBytes:n=>automaticBytes(n),global6587d0:0});const sounds=[];for(const [kind,soundPayload]of Object.entries(payload.sounds))sounds.push(await createNativeSoundResourcesFromPayload({kind,payload:soundPayload,moduleRegistry:registry}));const routing=createNativeSharedWorldRouting(world,heap,{moduleRegistry:registry});for(const b of breeds)b.factory=(await routing.registerStartupProvider(b.provider)).factory;routing.install();
 await createNativeGotoIconResourcesFromPayload({payload:payload.gotoIcons,moduleRegistry:registry});
 const suitcase=await createNativeCaseResourcesFromPayload({payload:payload.suitcase,moduleRegistry:registry});await createNativeMouseResourcesFromPayload({payload:payload.mouse,moduleRegistry:registry});
 const familyToys=await createNativeFamilyRoomToyResourcesFromPayload({payload:payload.familyToys,moduleRegistry:registry}),adoptionToys=await createNativeToyResourcesFromPayload({payload:payload.adoptionToys,moduleRegistry:registry});
 const editor=await createNativeEditorResourcesFromPayload({payload:payload.editor,moduleRegistry:registry});
 Object.assign(world,createNativeEditorGlobals(heap,editor.modules[0]).hostServices);
 const intro=await createNativeIntroResourcesFromPayload({payload:payload.intro,moduleRegistry:registry});
 const enchantedBoxFactory=createNativeEnchantedBoxFactory(world,heap);
 const clothingModules=await createNativeClothingModulePlatform({packets:payload.clothes??[],moduleRegistry:registry,resourceRoot:'C:\\Petz\\Resource'});
 const dataModules=[...new Set([...breeds.map(b=>b.provider),...sounds].flatMap(p=>p.modules))].filter(m=>m.container.endsWith('.dll'));const platforms=[createNativeAreaModulePlatform({provider:providers.nursery,world,resourceRoot:'C:\\Petz\\Resource'}),createNativeToyModulePlatform({provider:providers.enchantedBox,factory:enchantedBoxFactory,resourceRoot:'C:\\Petz\\Resource'},NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY),createNativeFamilyRoomToyModulePlatform({provider:familyToys,factory:createNativeFamilyRoomToyFactory(world,heap),resourceRoot:'C:\\Petz\\Resource'}),createNativeStarterToyModulePlatform({provider:adoptionToys,factory:createNativeStarterToyFactory(world,heap),resourceRoot:'C:\\Petz\\Resource'}),createNativeAreaModulePlatform({provider:editor,world,resourceRoot:'C:\\Petz\\Resource'}),createNativeIntroModulePlatform({provider:intro,resourceRoot:'C:\\Petz\\Resource'}),createNativeResourceDataModulePlatform({provider:breeds[0].provider,modules:dataModules,resourceRoot:'C:\\Petz\\Resource'}),createNativeToyModulePlatform({provider:providers.case,factory:createNativeCaseToyFactory(world,heap),resourceRoot:'C:\\Petz\\Resource'},NATIVE_CASE_TOY_RESOURCE_INVENTORY),createNativeAreaModulePlatform({provider:providers.family,world,resourceRoot:'C:\\Petz\\Resource'}),createNativeAreaModulePlatform({provider:providers.adoption,world,resourceRoot:'C:\\Petz\\Resource'}),createNativeBreedModulePlatform({moduleRegistry:registry,resourceRoot:'C:\\Petz\\Resource',breeds,world}),clothingModules];Object.assign(world,createNativeRuntimeModulePlatform(platforms).hostServices);const application=await loadNativeStateNameResources({fetchImpl:async()=>({ok:true,json:async()=>payload.application})}),media=await createNativeShellMediaResources({payload:payload.media,module:application.module});const presenter=framePresenter??createBrowserFramePresenter(document.defaultView),surface=createBrowserSurfacePlatform(heap,{onDisplayWrite:(canvas,blit)=>presenter.invalidate(canvas,blit)}),mainModule=application.module,hwnd=container,canvas=document.createElement('canvas');const desktop=viewport();if(!['left','top','right','bottom'].every(k=>Number.isInteger(desktop[k]))||desktop.right<=desktop.left||desktop.bottom<=desktop.top)throw Error('Native application requires a positive integer workspace rectangle.');canvas.width=desktop.right-desktop.left;canvas.height=desktop.bottom-desktop.top;surface.bindWindow(hwnd,canvas);surface.setDesktopWindow(hwnd);if(frameRate){presenter.setFrameRate?.(frameRate.fps);frameRate.subscribe(fps=>presenter.setFrameRate?.(fps));}world.nativeFrameMotion=presenter.motion?.(surface);world.nativeBallzPoseFrames=presenter.poses?.({world,heap,surface});Object.assign(world,surface.hostServices,createBrowserProcessPlatform({modules:[{module:mainModule,path:'C:\\Petz\\Petz 5.exe'}],mainModule,workArea:viewport}).hostServices,{createICA:surface.hostServices.createIC,getPettingGoalTime:()=>nativeUnixTime(unixMilliseconds()),nextRandom:()=>random.next(),getNativeShellWorkAreaScratch:()=>new Uint8Array(16)});bindNativeShellGlobals(world,{global668a80:null,global668a84:null,global668a88:null});
const error={code:0,previousCode:0,parameter:''},diagnostics=[];
Object.assign(world,fs.hostServices,{loadStringA:application.hostServices.loadStringA},createNativeApplicationResourcePlatform({module:mainModule,sources:[application],fallback:registry.hostServices}).hostServices,createNativeApplicationSplashCrt().hostServices,{getCurrentThreadId:()=>1,getNativeApplicationInitializationStackBytes:n=>automaticBytes(n),getNativeShellProgressStackBytes:n=>automaticBytes(n),getRawMemoryErrorState:()=>error,reportRawMemoryDiagnostic:(...a)=>diagnostics.push(a),nativeApplicationDiagnostic:(...a)=>diagnostics.push(a),reportSoundPlaybackError:(...a)=>diagnostics.push(['sound-playback-error',...a]),getNativeRuntimeMemory:()=>heap});
const libraries=createNativeResourceLibrary(world);world.getRawMemoryLibrary=x=>libraries.clone(x);world.getRawMemoryLibraryHandles=x=>libraries.handles(x);
Object.assign(world,createNativeShellProgress(world).hostServices);
world.global6413d8=-1;
Object.assign(world,createNativeBallStaticGlobals());
world.global641488=heap.registerStaticStorage(new Uint8Array(8).fill(255));
for(const address of [0x668a48,0x668a4c,0x668a50,0x668a54])world[`global${address.toString(16)}`]=0; // Original PE zero-fill.
const input=createBrowserApplicationInputPlatform({container});
const icons=await createNativeApplicationIconResources({module:mainModule,payload:payload.icon}),ui=await createNativeApplicationUiResources({module:mainModule,payload:payload.ui,memory:heap}),cursor=createBrowserCursorPlatform(container),placement=createBrowserWindowPlatform(heap),messages=createBrowserMessagePlatform(heap,{now:monotonicMilliseconds,schedule:scheduleTimeout,cancel:cancelTimeout,getCursorPosition:()=>input.cursorPosition()??{x:0,y:0}});
// The alternate clothing-case pointer is in the original zero-filled .data tail.
world.global66ab98=null;
world.global66ab54=null;world.getPettingScene=()=>world.global66ab54;
const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));bindNativeOberonGlobals(world,manager);createNativeOberonConstruction(world).initialize();
world.global66ab54=null;world.getPettingScene=()=>world.global66ab54;world.global663500=null;world.global662260=null;world.global6626b0=0;world.global6626ac=0;const audio=createBrowserAudioPlatform(heap,audioContext),mixerGlobals={field662060:0,field65b390:0,field6620b0:null,field662058:null,field662070:heap.registerStaticStorage(new Uint8Array(24)),field65b4c0:createNativeSoundBufferPool(heap.registerStaticStorage(new Uint8Array(80*0x15c)))},soundFlags={flag668d78:0,flag668d79:0},soundNames={value:''};Object.assign(world,audio.hostServices,{getNativeSoundMixerGlobals:()=>mixerGlobals,getNativeSoundStartupGlobals:()=>soundFlags,getSoundNameBuffer:()=>soundNames,getNativeSoundMixerCapsScratch:()=>new Uint8Array(96)});initializeNativeSoundPoolLifetime(world,heap);const nativeFiles=createBrowserNativeReadFilePlatform({filesystem:fs,fallback:{...world}});Object.assign(world,nativeFiles.hostServices);
for(const name of ['OberonAreaLoading','CatalogDirectoryRefresh','AreaDirectoryRefresh','ApplicationHelp','ApplicationHelpDialog','IntroDialog','IntroDialogClose','IntroBitmap','ApplicationIntro','ApplicationRegistration','PetRegistryRefresh','DirectoryWatcher','OberonAreaRequest','EditorMenuIcon','RegionAdd','GotoMenu','OberonMenuBitmap','ThumbnailBitmap','Filmstrip','AreaCaseRecenter','AreaCaseDoor','CaseSkinLoading','CaseSkinFrame','CaseGeometry','CaseOptions','DownloadFilmstrip','CaseHistory','ApplicationCodec','ApplicationMessage','ApplicationCaseMessage','ApplicationMainWindow','ApplicationSplash','ApplicationSplashBitmap','ApplicationSplashDialog','ApplicationStartupOptions','ShellStartupMedia','ShellMenuBitmap'])world['getNative'+name+'StackBytes']=n=>automaticBytes(n);world.getNativeSwatPlanStackBytes=n=>automaticBytes(n);world.getPersonalityLearningScratch=(_personality,n)=>automaticBytes(n);
let windows;const clientInput=createBrowserApplicationClientInput({container,messagePlatform:messages,inputPlatform:input,sendMessage:(...args)=>windows.sendMessage(...args)});Object.assign(world,clientInput.hostServices);const menus=createBrowserApplicationMenuPlatform(ui,{uiConfiguration,frameRate,importPet:onImportRequest,sendMessage:(...a)=>windows.sendMessage(...a)}),wndproc=createNativeApplicationWindowProcedure(world);
windows=createBrowserApplicationWindowPlatform(heap,{uiConfiguration,container,presenter,messagePlatform:messages,windowPlatform:placement,viewport,menuPlatform:menus,surface,clientInput,getSystemColor:index=>world.getSysColor(index),resolveProcedure:p=>{if(p.address!==0x402390)throw Error('Wrong original WndProc');return guardUiCommands(wndproc.dispatch,menus,uiConfiguration);}});
Object.assign(world,icons.hostServices,ui.hostServices,cursor.hostServices,placement.hostServices,windows.hostServices,messages.hostServices,createNativeApplicationMessages(world).hostServices,createNativeApplicationCaseMessages(world).hostServices,createNativeSoundPause(world).hostServices);
const popups=createBrowserNativePopupPlatform(world,{resources:ui,container,sendMessage:(...args)=>windows.sendMessage(...args)});Object.assign(world,popups.hostServices);Object.assign(world,createNativeOberonPickArea(world).hostServices);
const splash=await createNativeApplicationSplashResources({module:mainModule,payload:payload.splash,memory:heap}),palette=await loadNativePaletteResources({fetchImpl:async()=>({ok:true,json:async()=>payload.palette})});
Object.assign(world,createNativePaletteGlobals(),palette.hostServices,createBrowserApplicationUiBitmapPlatform(heap,surface,ui).hostServices);
installBrowserPalettePlatform(world,createBrowserPalettePlatform({surface,systemColors:readBrowserSystemColors(document)}));
Object.assign(world,createNativeApplicationResourcePlatform({module:mainModule,sources:[application,{resources:NATIVE_APPLICATION_SPLASH_INVENTORY.filter(r=>r.kind!=='file'),hostServices:splash.hostServices},ui.resourceSource],fallback:registry.hostServices}).hostServices);
const quoteFiles=['petz','catz','dogz'].map(n=>({path:`C:\\Petz\\Resource\\${n}splash.txt`,bytes:splash.resourceBytes(mainModule,'file',`${n}splash.txt`)}));for(const file of [...quoteFiles,{path:'C:\\Petz\\Skinz\\Default.bmp',bytes:suitcase.getFileBytes('Skinz/Default.bmp')}])fs.mountFile(file);
Object.assign(world,createBrowserOptionFilePlatform({storage:optionStorage,namespace:storageNamespace+'-files',keysDirectory:'C:\\Petz\\Resource\\Keys',fallback:{...world}}).hostServices);
world.global659218=heap.registerStaticStorage(new Uint8Array(256));world.global6658d0=createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
const shellBitmaps=createBrowserShellBitmapPlatform(heap,surface,media),uiBitmaps=createBrowserApplicationUiBitmapPlatform(heap,surface,ui);Object.assign(world,shellBitmaps.hostServices,{createBitmap:surface.hostServices.createBitmap,loadBitmapA:(m,id)=>id===507?uiBitmaps.hostServices.loadBitmapA(m,id):shellBitmaps.hostServices.loadBitmapA(m,id)});
Object.assign(world,createBrowserOptionPlatform({storage:optionStorage,namespace:storageNamespace}).hostServices);installBrowserFontPlatform(world,createBrowserFontPlatform({surface,payload:payload.fonts}));
const splashProc=createNativeApplicationSplashDialog(world),dialog=createBrowserApplicationSplashDialogPlatform(heap,{container,resources:splash,surface,windowPlatform:placement,messagePlatform:messages,viewport,fallback:{...world},resolveProcedure:p=>{if(p!==0x416a60)throw Error('Wrong splash procedure');return splashProc.dispatch;}});Object.assign(world,dialog.hostServices);
Object.assign(world,input.hostServices);
Object.assign(world,createBrowserAcmPlatform(heap).hostServices);
world.getTickCount=()=>Math.trunc(monotonicMilliseconds())>>>0;world.isdigit=n=>n>=48&&n<=57?1:0;world.global6587fc=null;world.nextMilliseconds=world.getTickCount;world.nextUnixTime=()=>nativeUnixTime(unixMilliseconds());Object.assign(world,{getNativeLnzParserLocale:()=> 'C',getNativeLnzTextureLocale:()=> 'C',getNativeLnzSectionTickCount:world.getTickCount,seedNativeLnzSectionRandom:seed=>random.reseed(seed),nextNativeLnzSectionRandom:()=>random.next(),getNativeLnzPaintColorScratch:()=>new Uint8Array(28),getNativeLnzFlatClothingScratch:()=>new Uint8Array(0x14c),getNativeLnzAddedClothingScratch:()=>new Uint8Array(56),getNativeLnzFurMarkingScratch:()=>new Uint8Array(4),compareNativeTexturePaths:(a,b)=>world.stricmp(a,b)});
const queueBytes=heap.registerStaticStorage(new Uint8Array(0x41)),queueViews=createNativeHeapRecordViews(heap,queueBytes);queueViews.pointers.add(0);const queue=queueViews.record(0,12);Object.defineProperty(queue,'shutdownFlags',{get:()=>queueBytes[64],set:v=>{queueBytes[64]=v;}});world.getNativeResourceLibraryModuleQueue=()=>queue;Object.defineProperty(world,'global6656e4',{get:()=>queue.field4,set:value=>{queue.field4=value;}});createNativeModuleUnloading(world).initialize();
createNativeRuntimeCatalogStorage(world,heap.registerStaticStorage(new Uint8Array(0x281))).initialize();
initializeNativeShellLabelLifetime(world,heap);const caseIconGuard=heap.registerStaticStorage(new Uint8Array(1));Object.defineProperty(world,'global66a918',{get:()=>caseIconGuard[0],set:value=>{caseIconGuard[0]=value;}});createNativeCaseIconCache(world).initialize(heap.registerStaticStorage(new Uint8Array(12)));world.global66a968=heap.registerStaticStorage(new Uint8Array(12));const exitGuard=heap.registerStaticStorage(new Uint8Array(2));for(let i=0;i<2;i++)Object.defineProperty(world,`global${(0x66a990+i).toString(16)}`,{get:()=>exitGuard[i],set:v=>{exitGuard[i]=v;}});
const savedAreas=createNativeAreaSavedState(world,heap.registerStaticStorage(new Uint8Array(0x40)));savedAreas.bind();savedAreas.initializePets();savedAreas.initializeObjects();
const pets=createNativePetRegistry(world,heap.registerStaticStorage(new Uint8Array(0x1c)));pets.bind();pets.initializeDescriptors();pets.initializeInfos();
Object.assign(world,{loadNativeShellString441950:application.hostServices.loadStringA,getSystemMetrics:id=>{if(id!==71&&id!==72)throw Error('Unrecovered system metric');return 13;},localtime:bytes=>{const seconds=nativeUnixSeconds(new DataView(bytes.buffer,bytes.byteOffset,4).getInt32(0,true),unixMilliseconds()),date=new Date(seconds*1000);return{field1c:Math.floor((Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())-Date.UTC(date.getFullYear(),0,1))/86400000)};}});
Object.assign(world,createNativeApplicationMathGlobals(heap),{getShell:world.getShlGlobals,getGlobalBallGroupMaster:()=>world.global663150,getScriptCallbackGlobals:world.getShlGlobals,getCursorFrameMainWindow:world.getShlGlobals,getCursorSprite:()=>world.global66a338,getPettingCursorManager:()=>world.global663238,timeGetTime:()=>Math.trunc(monotonicMilliseconds())>>>0,srand:seed=>random.reseed(seed)});world.global66a0c8=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(20))).record(0,20);world.global662cb0=heap.registerStaticStorage(new Uint8Array(1064));const modulePathBuffer=heap.registerStaticStorage(new Uint8Array(260));world.getNativeModulePathBuffer=()=>modulePathBuffer;world.resolveNativeShellPath479330=(name,destination)=>createNativeModuleLoading(world).resolve(name,destination);
const {initializeNativeRendererMargin}=await import('./native-renderer-margin-initialization.js');initializeNativeRendererMargin(world);
const rendererTableGuards=heap.registerStaticStorage(new Uint8Array(2));for(let i=0;i<2;i++)Object.defineProperty(world,`global${(0x665608+i).toString(16)}`,{get:()=>rendererTableGuards[i],set:value=>{rendererTableGuards[i]=value;}});createNativeScreenSurface(world).initializeGlobals(heap.registerStaticStorage(new Uint8Array(8*12)));world.global663530=heap.registerStaticStorage(new Uint8Array(8385));world.global66561c=0;world.global6443bc=0x3f800000;createNativeLineScanlines(world).initializeGlobals(heap.registerStaticStorage(new Uint8Array(12)),heap.registerStaticStorage(new Uint8Array(96)));
const app=createNativeApplicationConstruction(world).initialize(heap.registerStaticStorage(new Uint8Array(0x48)));
createNativeWorldControllerConstruction(world).initializeStatic(heap.registerStaticStorage(new Uint8Array(12)));initializeNativeBehaviorRegistryLifetime(world,heap);
initializeNativeTextureCacheGlobals(world,heap);world.global663150=createNativeBallGroupMaster(world).construct(heap.registerStaticStorage(new Uint8Array(0x3c)));
initializeNativeAdoptionReference(heap,heap.registerStaticStorage(new Uint8Array(16)),world);
createNativeAlpoEventSound(world).initialize(alpoSoundGlobals);createNativeBannerGlobals(world,heap).initialize();initializeNativeFilmstripCacheLifetime(world,heap);
const hair=payload.breeds[0].modules.flatMap(m=>m.resources).find(r=>r.type==='BMP'&&r.name==='HAIR6'),bitmapPalette=decode(hair.encoded).subarray(54,1078),bitmapTables=createNativeBitmapPaletteTables(bitmapPalette);Object.assign(world,{getNativeBitmapDibPalette:()=>bitmapPalette,getNativeBitmapPaletteLookup:()=>bitmapTables.lookup,getNativeBitmapColorMap:()=>bitmapTables.colorMap});
Object.assign(world,createNativeBannerCrt({locale:'C'}).hostServices,{getNativeBannerLoadScratch:n=>automaticBytes(n),getNativeBannerParseScratch:n=>automaticBytes(n)});
for(const name of ['HostSave','PetCandidateSelection','WorldFrameOutput','AreaWindow','AreaCaseMovement','AreaCaseDoor','AreaCaseRecenter'])world['getNative'+name+'StackBytes']=n=>automaticBytes(n);
world.getNativeWorldSceneOrderScratch=n=>automaticBytes(n);
world.getNativeAreaSystemMetric=windows.hostServices.getSystemMetrics;world.loadNativeAreaSavedRectangle=(...args)=>createNativeOptionStorage(world).read(...args);
for(const name of ['WeatherParticleLoadInfo','Lair','FamilyRoomBackground','PictureFrame','PictureFrameBitmap','ClockProperty','ClockGeometry','AlpoEventSound'])world['getNative'+name+'StackBytes']=(_actor,n)=>automaticBytes(n);
Object.assign(world,createNativeOptionStorage(world).hostServices);
const hostOptions=createNativeApplicationScalarOptions(world);Object.assign(world,{readNativeHostOption:(_actor,key,cell,size,type,readOnly)=>{if(size!==4||type!==3)throw Error('Unrecovered Host option shape');cell.field0=hostOptions.read(world.global6658d0,key,cell.field0,readOnly);},writeNativeHostOption:(_actor,key,cell,size,type)=>{if(size!==4||type!==3)throw Error('Unrecovered Host option shape');hostOptions.write(world.global6658d0,key,cell.field0);}});
const caseGlobals=heap.registerStaticStorage(new Uint8Array(16));createNativeCaseStartup(world,caseGlobals).initialize();Object.assign(world,{resolveReferenceLinkHead:(actor,offset)=>(actor.execution??actor)[`field${offset.toString(16)}`],comparePetLifecycleSceneNames:(_actor,a,b)=>world.stricmp(a,b),getNativeDoorInitializationScratch:(_actor,n)=>automaticBytes(n),mapNativeLoadInfoId:id=>createNativeAlpoIdAllocation(null,world).getUniqueId(id),getAlpoInitializationRegistry:()=>({get actors(){return world.global66a810.actors;},get count(){return world.global66a810.actorCount;},minimumId:100}),getNativeAreaConstructionScratch:()=>new Uint8Array(0x34),getNativeEditorConstructionStackBytes:(_actor,n)=>automaticBytes(n),getNativeEditorAreaInitializationStackBytes:(_actor,n)=>automaticBytes(n),getNativeEditorStringLoadStackBytes:n=>automaticBytes(n),getNativeMouseIdleStackBytes:(_actor,n)=>automaticBytes(n),getNativeMouseInitializationStackBytes:(_actor,n)=>automaticBytes(n),getNativeStarterToyAssetsScratch:(_actor,n)=>automaticBytes(n),getNativeHostToyInitializationScratch:(_host,n)=>automaticBytes(n),getNativeWeatherMakerInitializationScratch:(_actor,n)=>automaticBytes(n),getNativeAdoptionInitializationScratch:(_actor,n)=>automaticBytes(n),getNativeEdibleInitializationScratch:(_actor,n)=>automaticBytes(n),getNativeAdoptionAreaScratch:(_area,n)=>automaticBytes(n),getNativeAreaSurfaceMapScratch:n=>automaticBytes(n),getNativeDownloadAreaLoadingScratch:(_actor,n)=>automaticBytes(n),getNativeDownloadAreaInitializationScratch:(_actor,n)=>automaticBytes(n),getNativeAreaInitializationScratch:(_actor,n)=>automaticBytes(n),getNativeFamilyRoomInitializationScratch:(_actor,n)=>automaticBytes(n),getNativeHartStackBytes:(_actor,n)=>automaticBytes(n),getNativeCursorInitializationStackBytes:(_actor,n)=>automaticBytes(n),getNativeCaseInitializationStackBytes:n=>automaticBytes(n),getNativeApplicationWorldStackBytes:n=>automaticBytes(n),getNativeCaseStartupGlobalStorage:()=>caseGlobals,getNativeCaseStartupStackBytes:n=>automaticBytes(n),getNativeOberonInitializationStackBytes:n=>automaticBytes(n),getNativeBannerSpriteInitializationStackBytes:(_actor,n)=>automaticBytes(n)});
const cursorUrls=[];let cursorFrames;try{cursorFrames=await loadOriginalCursorFrames({ImageClass:document.defaultView.Image,fetchImpl:async()=>({ok:true,json:async()=>payload.cursor.manifest}),imageUrl:frame=>{const url=URL.createObjectURL(new Blob([decode(payload.cursor.images[frame])],{type:'image/png'}));cursorUrls.push(url);return url;}});}catch(error){for(const url of cursorUrls)URL.revokeObjectURL(url);throw error;} // CSS cursor handles retain these URLs for this Application's lifetime.
Object.assign(world,createBrowserCursorFrameHost({element:container,resources:cursorFrames,getMainWindow:world.getShlGlobals}));
initializeNativeApplicationIntroGlobals(world,heap);world.findResourceA=(...args)=>world.findResource(...args);
initializeNativeApplicationRegistrationGlobals(world,heap);
initializeNativeDirectoryWatcherGlobals(world,heap);const watchers=createNativeDirectoryWatchers(world,heap),watchPlatform=createBrowserDirectoryWatchPlatform({filesystem:fs,entry:NATIVE_DIRECTORY_WATCH_THREAD,runThread:owner=>watchers.run(owner),fallbackHostServices:{...world}});Object.assign(world,watchPlatform.hostServices);
initializeNativeIntroDialogGlobals(world,heap);initializeNativeAdoptionDialogGlobals(world,heap);const adoptionDialogs=createNativeAdoptionDialogs(world);world.nativeAdoptionDialogGdi=createBrowserAdoptionDialogGdi(world,{surface,document});const genericStrings=createNativeLoadStringA(world);world.loadStringA=(m,...args)=>m===mainModule?application.hostServices.loadStringA(m,...args):genericStrings.loadStringA(m,...args);const nativeIntro=createNativeIntroDialog(world,heap),introDialogs=createBrowserIntroDialogPlatform(heap,{container,resourceServices:{...world},messagePlatform:messages,surface,windowPlatform:placement,viewport,resolveProcedure:entry=>entry===NATIVE_INTRO_DIALOG?nativeIntro:entry===NATIVE_WARNING_DIALOG?{procedure:createNativeWarningMessage(world).procedure}:adoptionDialogs.resolve(entry),resolveWindowElement:windows.windowElement,fallback:{...world},autoAdvance:()=>uiConfiguration.skipPregame===true&&state==='initializing'});Object.assign(world,introDialogs.hostServices);
const devicePlatform=createBrowserDevicePlatform({fallback:{...world}});Object.assign(world,devicePlatform.hostServices);
const gotoMenu=createNativeGotoMenu(world);ui.bindOwnerDrawMenuText(index=>gotoMenu.text(world.global658868,index));
initializeNativeErrorMessageGlobals(world,heap);const errorDialog=createBrowserNativeErrorDialog({world,container:document.body});world.resolveNativeMessageBox=intent=>errorDialog.messageBox(intent);
let state='prepared',loop=null;
// Original initialization can already run Family Room phases; prepare their
// exact automatic storage before entering402570. Callees initialize the bytes.
Object.assign(world,createNativeWorldCursor(world).hostServices,createBrowserCrtTime(heap,{now:unixMilliseconds}).hostServices);
world.getNativeEnchantedBoxBehaviorStackBytes=n=>automaticBytes(n);world.getNativeDownloadedScriptsStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeSoundFilePlaybackStackBytes=n=>automaticBytes(n);
for(const name of ['PetDelivery','PetUpdate','EnchantedBoxDrawing','WaveFileLoading','SoundNamedPlayback','EnchantedBoxPhase','EnchantedBoxProperties','EnchantedBoxConstruction','EnchantedBoxInitialization','EnchantedBoxDestruction','NurseryInitialization','NurseryLifecycle','NurseryPetTransfer','NurseryProps','PetMating','PetMatePoint','HartMating','MateState','PreStalkingState','RelationshipPredicate','PetPeerRelationshipUpdate','PetChildRestoration','PetChildFactory','TurningToAngle','PetSleepTogetherGeometry','PetViewportReturn','BallzBitmap','MouseContact','MouseInteraction','MouseNavigationState','MouseNavigation','MouseActive','MouseObjectCollision','MousePetProximity','MouseProximity','MouseTargetSelection','MouseActivity','PictureFrameDestruction','ClockDestruction','CaseDestruction','MousePhysics','MouseUpdate','Footprint','Hole','PetOppositeCorner','EnterBasketState','InBasketState','PetBasketHelpers', 'PetSwattingSelection','GroomOther','PetSocialPair','MaltoScriptState','TripAndSkidState','CatFightResponse','CatFightInitiatorState','CatFightEndState','WrestleTransition','WrestlingState','State21','CatStalkingState','State13','EnterDoorState','ExitDoorState','InactiveState','AlpoPhysics','AlpoPhysicsOrder','AlpoPhysicsArea','PictureFrameDraw','CaseDrawing','FamilyRoomToySound','FamilyRoomPhase','ClockUpdate','ClockHands','FamilyRoomToyDrawing','LairPhase','DoorDrawing','DoorUpdate','BannerUpdate','BannerDrawing','FamilyRoomDestruction','AdoptionThumbnail','AdoptionAreaUpdate','AdoptionSpriteInput','AdoptionSpriteDrawing','AdoptionBackgroundDrawing','BackgroundLoadInfo','BackgroundLostPets'])world['getNative'+name+'StackBytes']=(_actor,n)=>automaticBytes(n);
for(const name of ['SurfaceDibExport','PetPicture','FilmstripCacheDestruction','ApplicationCommand','MouseSliderDestruction','AdoptionPetInsertion','AdoptionPetMenu','AdoptionAdoptNow','Genome','WorldControllerRetirement','AreaVectorRetirement','ApplicationClose','PetSavePreparation','PetHistorySnapshot','ApplicationSceneRetirement','ApplicationSettingsSave','State11','State11Actions','TugGoal','SocialApproach','CasePetPopup','CasePetAdmission','GoToPlan','ErrorMessage','WeatherSpawn','SurfaceBrightness','BallzDrawing','BallzLineDrawing','BallzPen','BallzPaint','BallzWhiskers','WhiskerLine','BallzIris','BallzDrawOrder','SurfaceLine','ClippedCircle','FilledCircle','ThinCircle','ThickCircle','CircleTexture','HighlightCircle','WorldAdmissionPrelude','CaseInput','CaseScroll','CaseHistory','SurfaceText','FrameDrawing','FrameActorDrawing','FramePublication','SurfaceFill','SurfaceBlit','DownloadAreaSound','ThumbnailBitmap','DoorChildren','AdoptionIconBounds','PickArea','GotoMenuEnable','GotoAreaSelection'])world['getNative'+name+'StackBytes']=n=>automaticBytes(n);
world.assignWorldSceneReference=(reference,scene)=>createNativeAreaRegistration(world).assign(reference,scene);

 world.getNativeApplicationInputScratch=()=>automaticBytes(32);world.getNativeTimerMessageScratch=()=>automaticBytes(28);

for(const name of ['MatePlan', 'GoalManagerRequest', 'PetGoalNotification', 'PetLocomotion', 'PetSocial', 'SocialRectangle', 'PersonalityTraitScoring', 'SpriteAttitudes', 'PersonalityGoalScoring', 'GoalCatnapFilter', 'GoalDefendToyFilter', 'GoalDigUpFilter', 'GoalEatFilter', 'GoalFollowFilter', 'GoalGiftFilter', 'GoalGravityFilter', 'GoalGroomFilter', 'GoalGroomCapturedFilter', 'GoalHoardFilter', 'GoalHairballFilter', 'GoalIdleFilter', 'GoalBasketFilter', 'GoalHoopFilter', 'GoalMotheringFilter', 'GoalNaughtyFilter', 'GoalNestingFilter', 'GoalNewbornFilter', 'GoalNurseFilter', 'GoalPlayFetchFilter', 'GoalPlaySpriteFilter', 'GoalPropUsedFilter', 'GoalSharpenFilter', 'GoalSinkDrinkFilter', 'GoalSleepFilter', 'GoalSniffFilter', 'GoalSnubFilter', 'GoalSprayFilter', 'GoalStealFilter', 'GoalSuckleFilter', 'GoalSunFilter', 'GoalSwitchFilter', 'GoalTossFilter', 'GoalTugFilter', 'GoalWatchCloudsFilter', 'GoalWatchFilter', 'PetBiorhythmGoals', 'PetEventDispatch', 'CatMomentState', 'GoalStalkFilter', 'GoalRunawayFilter', 'PetNoseTarget', 'GoalRollFilter', 'GoalRideFilter', 'GoalRunAroundFilter', 'GoalPutToBedFilter', 'PetFetchPartner', 'GoalPushWithNoseFilter', 'PetPlaySelection', 'PetPlayTargets', 'PetChewSelection', 'PersonalityPreferredTarget', 'SpriteHolderQuery', 'PetTargetGate', 'PetCaseOpen', 'GoalLureMouseFilter', 'GoalMarkTerritoryFilter', 'PetCaseZSort', 'PetFoodPreference', 'GoalFierceInfantFilter', 'PetGoalTargetConfig', 'PetGoalTargetInfo', 'PetGoalTargetReadiness', 'PersonalityAffinity', 'GoalChewFilter', 'GoalChaseFilter', 'GoalClimbFilter', 'GoalCursorAffection', 'GoalBuryFilter', 'GoalLedgeFilter', 'GoalCandidateFilter', 'GoalManagerCandidates', 'PersonalityWillingness', 'GoalManagerSelection', 'PetGoalPause', 'ScriptSpriteAttachment', 'PetVocalization', 'SoundWave', 'WaveConversion', 'PetPeerReaction', 'PetTargetReaction', 'PetCursorReaction', 'PetGoalSocialFilter', 'WorldAdmission', 'BallzClip', 'DoorOpening', 'CaseIconCache', 'FamilyRoomWatchFire', 'PickUpPlan', 'InvestigatePlan', 'LonelyPlan', 'EmotionalGoal', 'NaughtyMessPlan', 'BasketPlan', 'CursorAffectionPlan', 'BatEyesPlan', 'CursorMove', 'State62', 'State63', 'State8', 'PersonalityPairWrite', 'EnterPetDoorPlan', 'DoorSelection', 'PetRegistryIdentity', 'PetReinforcement', 'PersonalityReinforcement', 'StalkAttackPlan', 'GivingGiftsPlan', 'DropSpriteState', 'PushWithNosePlan', 'PersonalityPeerDeparture', 'AdoptionKitFaceoffPlan', 'AmbushPlan', 'RunawayFlirtPlan', 'ChaseFlirtPlan', 'LookAtLoverPlan', 'SleepTogetherPlan', 'SleepOnSpritePlan', 'CatNapPlan', 'SleepGoal', 'CatNapGoal', 'CircleTogetherPlan', 'SleepwalkGoal', 'DropZonePlan', 'GenomeGamete', 'LnzAppearanceInheritance', 'LnzAppearanceSelection', 'LnzAppearanceRawLoad', 'LnzAppearanceDescriptor', 'LnzOffspringAppearance', 'LnzMaterializedWriting', 'LnzMaterializedMetadata', 'LnzMaterializedSections', 'LnzFurWriting', 'LnzClothingWriting', 'PhenotypeKitten', 'LnzMate', 'PhenotypeMixReset', 'PhenotypeMixTongue', 'PhenotypeBaseOffset', 'PhenotypeExtraOffset', 'PhenotypeClothingAdjustment', 'PhenotypeBallAppearance', 'PhenotypeCopyLinez', 'PhenotypeTextureLookup', 'PhenotypeCopyBall', 'PhenotypeFurMark', 'PhenotypeMixGeometry', 'PhenotypeMixWhiskers', 'PhenotypeMixFur', 'PhenotypeMixPaint', 'PhenotypeMixTraits', 'PhenotypeColorArea', 'PhenotypeMixSpot', 'CaptureSpritePlan', 'AdoptedFileMove', 'BreedFrame', 'BreedInitialization', 'DibFromBitmap', 'FilmstripFrame', 'FilmstripPlayback'])world['getNative'+name+'StackBytes']=n=>automaticBytes(n);

for(const name of ['BrushUpdate', 'PetPickupApproach', 'BounceDock', 'PickupState', 'PickupAttachment', 'Pouncing', 'SnagPouncing', 'SnagHanging', 'State65', 'EditorCustomScene', 'PetLocomotionAdjustment', 'MusicBoxAction'])world['getNative'+name+'StackBytes']=(_actor,n)=>automaticBytes(n);
world.getNativeSoundPlaybackFxScratch=(_actor,n)=>automaticBytes(n);
async function initialize(){
 if(state!=='prepared')throw Error('Native application initialization requires its prepared owner.');state='initializing';
 try{const result=await createNativeApplicationInitialization(world).initializeAsync(app,mainModule,null,Uint8Array.of(0),1);
 if(result!==true){state='failed';return result;}
 state='initialized';return true;
 }catch(error){state='failed';throw error;}
}
function start(){if(state!=='initialized')throw Error('Native application timer requires successful initialization.');loop??=createBrowserNativeRuntimeLoop({world,application:app,shell:world.getShlGlobals(),messagePlatform:messages});loop.start();}
function stop(){if(loop?.diagnostics().running)loop.stop();}
world.postQuitMessage=messages.hostServices.postQuitMessage;
const saveBoundary=createBrowserNativeSaveBoundary({container,messages,input:clientInput,isRunning:()=>Boolean(loop?.diagnostics().running),start:()=>{if(state==='initialized')start();},stop});
const nativeTasks=createBrowserNativeTaskDriver({messages,boundary:saveBoundary,persistence,resolveRetry:errorDialog.resolveRetry,resolveMessageBox:errorDialog.messageBox,resolveDialog:async intent=>{const inert=container.inert;container.inert=false;try{return await introDialogs.hostServices.dialogBoxParamA(intent.module,intent.id,intent.parent,intent.procedure,intent.param);}finally{container.inert=inert;}}, //the save boundary keeps input and timers suspended; only the modal dialog is interactive
 handleError:error=>wndproc.handleError(error),onFailure:error=>{
 state='failed';try{stop();}catch(stopError){diagnostics.push(['native-task-stop-failure',stopError]);}if(!messages.diagnostics().faulted)messages.suspend();
 if(typeof onFailure==='function')onFailure(error);else document.defaultView.reportError(error);
}});world.queueNativeApplicationTask=nativeTasks.queue;

function savePet(actor,options){return nativeTasks.runWhenIdle(()=>savePetReady(actor,options));}
async function savePetReady(actor,{resolveRetry=errorDialog.resolveRetry}={}){
 if(state!=='initialized'||!persistence)throw Error('Native pet saving requires initialized durable storage.');
 if(typeof resolveRetry!=='function')throw Error('Native pet saving requires an owned retry dialog.');
 if(!manager.actors.slice(0,manager.actorCount).includes(actor)||actor.execution.field39a8&0x200)throw Error('Native pet saving requires a live writable pet.');
 const shell=world.getShlGlobals();if(!shell.flag2c||!shell.field30)throw Error('Native pet saving requires the active native synchronization gate.');
 const id=actor.execution.field3694&65535,descriptor=pets.descriptorRows().find(row=>(row.field0&65535)===id);
 if(id<3000||id>3999||!descriptor||!actor.execution.field4b64)throw Error('Native pet saving requires its registered descriptor and PetzInfo.');
 try{return await saveBoundary.run(()=>persistence.save(createNativePetSaveCoordinator(world).save(descriptor,actor.execution.field4b64,1),{resolveRetry}));}catch(error){if(heap.stackDiagnostics().frames){state='failed';try{stop();}catch(stopError){diagnostics.push(['save-stop-failure',stopError]);}if(!messages.diagnostics().faulted)messages.suspend();}throw error;}
}
function savePets(){return nativeTasks.runWhenIdle(savePetsReady);}
async function savePetsReady(){const actors=manager.actors.slice(0,manager.actorCount).filter(actor=>actor!==null&&actor!==0&&actor.execution.field3694>=3000&&actor.execution.field3694<=3999&&!(actor.execution.field39a8&0x200)&&actor.execution.field4b64);let saved=0;for(const actor of actors){if(!await savePet(actor))return{saved,cancelled:true};saved++;}return{saved,cancelled:false};}
let closingOperation=null,closingRequest=null;
if(typeof onCloseRequest==='function')world.queueNativeApplicationClose=request=>messages.deferCloseContinuation(request,value=>{void onCloseRequest(value);});
function close(request=null){return nativeTasks.runWhenIdle(()=>closeReady(request));}
function closeReady(request=null){
 request??=messages.pendingCloseContinuation();
 if(closingOperation){if(request&&request!==closingRequest)throw Error('Native application close requires its active command continuation.');return closingOperation;}
 if(state!=='initialized'||!persistence)throw Error('Native application close requires initialized durable storage.');
 if(request)messages.claimCloseContinuation(request);closingRequest=request;
 const operation=saveBoundary.run(async()=>{
  state='closing';
  try{
   const confirmed=await runBrowserNativeCloseConfirmation({world,application:app,request,resolveMessageBox:errorDialog.messageBox,runContinuation:callback=>messages.runCloseContinuation(request,callback)});
   if(!confirmed){state='initialized';return false;}
   const threads=['global6597e4','global6597e8','global6597ec','global6597f0','global6597f4','global6597f8'].map(name=>world[name]?.field18).filter(h=>h!==null&&h!==undefined&&h!==0);
   const joined=Promise.all(threads.map(handle=>watchPlatform.joinThread(handle)));joined.catch(()=>{});
   await persistence.save(createNativeApplicationCleanup(world).cleanup(app),{resolveRetry:errorDialog.resolveRetry,resolveMessageBox:errorDialog.messageBox});
   await joined;watchPlatform.dispose();
   while(exits.length){const result=exits.pop()();if(result?.then)throw Error('Native CRT exit callback must be synchronous.');}
   clientInput.dispose();loop?.dispose();messages.dispose();
   icons.dispose();for(const url of cursorUrls)URL.revokeObjectURL(url);surface.unbindWindow(hwnd);container.replaceChildren();state='closed';return true;
  }catch(error){state='failed';messages.dispose();try{clientInput.dispose();}catch(disposeError){diagnostics.push(['close-input-dispose-failure',disposeError]);}throw error;}
 });
 closingOperation=operation.finally(()=>{if(request)messages.retireCloseContinuation(request);closingRequest=null;closingOperation=null;});return closingOperation;
}
// The requested (else current) scene name lets the page say what the first update builds.
const sceneName=scene=>{const v=scene?.field32a;return typeof v==='string'?v.split(' ',1)[0]:v instanceof Uint8Array?String.fromCharCode(...v.subarray(0,v.indexOf(0)<0?v.length:v.indexOf(0))):null;};
const snapshot=()=>['closed','closing','failed'].includes(state)?({state,stack:heap.stackDiagnostics(),heap:heap.diagnostics(),audio:audio.diagnostics(),mixers:mixerGlobals.field662060,watchers:watchPlatform.diagnostics(),windows:windows.diagnostics(),display:surface.displayDiagnostics(),graphics:surface.diagnostics(),messages:messages.diagnostics(),input:clientInput.diagnostics()}):({state,phase:app.fieldc,tick:world.getShlGlobals()?.field368??null,scenes:manager.field38,scene:sceneName(manager.field14?.fieldc)??sceneName(manager.field4?.fieldc),actors:manager.actorCount,mixers:mixerGlobals.field662060,audio:audio.diagnostics(),watchers:watchPlatform.diagnostics(),intro:introDialogs.diagnostics(),stack:heap.stackDiagnostics(),display:surface.displayDiagnostics(),messages:messages.diagnostics(),input:clientInput.diagnostics(),loop:loop?.diagnostics()??null});
return Object.freeze({initialize,start,stop,savePet,savePets,close,snapshot,diagnostics,owners:Object.freeze({world,heap,application:app,manager,filesystem:fs,messages,windows,surface,input,clientInput,audio,mixerGlobals,desktopWindow:hwnd,desktopCanvas:canvas})});
}
