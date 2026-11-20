import {createNativeFamilyRoomResourcesFromPayload} from '../../web/petz/native-family-room-resources.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from '../../web/petz/native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeFamilyRoomToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeFamilyRoomInitialization} from '../../web/petz/native-family-room-initialization.js';
import {createNativeCaseResourcesFromPayload} from '../../web/petz/native-case-resources.js';
import {createNativeCaseStartup} from '../../web/petz/native-case-startup.js';
import {createBrowserReadonlyFilePlatform} from '../../web/petz/browser-readonly-file-platform.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {createNativeBitmapPaletteTables} from '../../web/petz/native-texture-codec.js';
import {installOriginalCaseCatalog} from './native-case-catalog-fixture.js';
import {createNativeModuleUnloading} from '../../web/petz/native-module-unloading.js';
import {createBrowserOptionFilePlatform} from '../../web/petz/browser-option-file-platform.js';
import {runNativeStartupFixture} from './native-startup-fixture.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from '../../web/petz/native-family-room-picture-frame.js';
import {isNativeLairTable} from '../../web/petz/native-family-room-lair.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserPalettePlatform,installBrowserPalettePlatform} from '../../web/shared/browser-palette-platform.js';
import {loadNativePaletteResources} from '../../web/petz/native-palette-resources.js';
import {createNativePaletteGlobals,createNativePaletteState,installNativePaletteServices} from '../../web/petz/native-palette-state.js';
import {createBrowserWindowPlatform} from '../../web/petz/browser-window-platform.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeDisplaySurface} from '../../web/petz/native-display-surface.js';
import {createNativeAreaSavedState} from '../../web/petz/native-area-saved-state.js';
import {createNativeHartConstruction} from '../../web/petz/native-hart-construction.js';
import {createNativeWorldCursor} from '../../web/petz/native-world-cursor.js';
import {createNativeCursorUpdate} from '../../web/petz/native-cursor-update.js';
import {createNativeAdoptionAreaLifecycle} from '../../web/petz/native-adoption-area-lifecycle.js';
import {createNativeAreaRegistration} from '../../web/petz/native-area-registration.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativeLoadStringA} from '../../web/petz/native-load-string.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createBrowserFontPlatform,installBrowserFontPlatform} from '../../web/petz/browser-font-platform.js';
import {addNativeApplicationPaintRegion} from '../../web/petz/native-application-messages.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
import {createNativePetTerritory} from '../../web/petz/native-pet-territory.js';
import {createNativePetUtilitySprites} from '../../web/petz/native-pet-utility-sprites.js';

// Full original resource construction and transition, shared by Node and browser checks.
export async function runNativeFamilyRoomFixture({source,inputs,assert,digest,mode=0,createDisplayContext=null,displaySize=null,windowElement={style:{}},createWindowHandle=null,afterEnter=null,installAudioPlatform=null,observeAllocation=null,initialOptionValues=[],exportOptionValues=null,expectedCasePaths=null,pigsBunnies=false}){
 const [displayWidth,displayHeight]=displaySize??[640,480];assert.ok(Number.isInteger(displayWidth)&&displayWidth>0&&Number.isInteger(displayHeight)&&displayHeight>0,'positive fixture display dimensions');
 let result;await runNativeStartupFixture({source,assert,digest,installAudioPlatform,observeAllocation,pigsBunnies},true,true,async({world,heap,provider,libraries,shell,actor,names,petRegistry})=>{
 if(displaySize)Object.assign(shell.field2ac,{left:0,top:0,right:displayWidth,bottom:displayHeight});
 const family=await createNativeFamilyRoomResourcesFromPayload({payload:inputs.family,moduleRegistry:provider.moduleRegistry}),toys=await createNativeFamilyRoomToyResourcesFromPayload({payload:inputs.toys,moduleRegistry:provider.moduleRegistry}),caseResources=await createNativeCaseResourcesFromPayload({payload:inputs.case,moduleRegistry:provider.moduleRegistry}),root=String.fromCharCode(...shell.field38.subarray(0,shell.field38.indexOf(0))),files=createBrowserReadonlyFilePlatform({files:[{path:root+'\\Skinz\\Default.bmp',bytes:caseResources.getFileBytes('Skinz/Default.bmp')}]}),values=new Map(initialOptionValues),options=createBrowserOptionPlatform({namespace:'family-diagnostic',storage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)}});
 Object.assign(world,files.hostServices,options.hostServices);world.global6658d0=heap.registerStaticStorage(new Uint8Array(0x3000));const optionReader=createNativeOptionStorage(world);optionReader.initialize(world.global6658d0);Object.assign(world,optionReader.hostServices);
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)},optionFiles=createBrowserOptionFilePlatform({storage,namespace:'family-diagnostic-files',keysDirectory:root+'\\Resource\\Keys',fallback:files.hostServices});Object.assign(world,optionFiles.hostServices);const modulePath=heap.registerStaticStorage(new Uint8Array(260));world.getNativeModulePathBuffer=()=>modulePath;
 const palette=Uint8Array.from(atob(inputs.palette.resources.find(x=>x.kind==='BMP').encoded),c=>c.charCodeAt(0)).subarray(54,1078),tables=createNativeBitmapPaletteTables(palette);world.getNativeBitmapDibPalette=()=>palette;world.getNativeBitmapPaletteLookup=()=>tables.lookup;world.getNativeBitmapColorMap=()=>tables.colorMap;
 for(const name of ['CaseStartup','CaseInitialization','CaseSkinLoading','CaseSkinFrame','CaseGeometry','CaseOptions','DownloadFilmstrip'])world['getNative'+name+'StackBytes']=n=>new Uint8Array(n).fill(0xa5);
 for(const name of ['Lair','FamilyRoomBackground','PictureFrame','PictureFrameBitmap','ClockProperty','ClockGeometry'])world['getNative'+name+'StackBytes']=(_actor,n)=>new Uint8Array(n).fill(0xa5);
 const automatic=[],scratch=(_receiver,n)=>{const raw=heap.registerStackStorage(new Uint8Array(n).fill(0xa5));automatic.push(raw);return raw;};
 for(const name of ['DoorInitialization','FamilyRoomInitialization','StarterToyAssets','HostToyInitialization','DownloadAreaLoading','DownloadAreaInitialization','AreaInitialization'])world['getNative'+name+'Scratch']=scratch;
 world.getNativeAreaSurfaceMapScratch=n=>scratch(null,n);world.getNativeAreaSystemMetric=i=>inputs.metrics[i];world.loadNativeAreaSavedRectangle=()=>false;
 world.global66a0c8=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(20))).record(0,20);
 world.global66a348=null;world.global66a34c=0;world.global66a350=0;world.global66ab98=null;const exits=[];world.registerNativeExitHandler=fn=>{exits.push(fn);return 0;};
 createNativeAlpoEventSound(world).initialize(heap.registerStaticStorage(new Uint8Array(0x194)));
 createNativePetTerritory(world).bind(heap.registerStaticStorage(new Uint8Array(48)));
 world.global66b3e8=heap.registerStaticStorage(new Uint8Array(32));
 world.getNativeAlpoEventSoundStackBytes=(_actor,size)=>new Uint8Array(size).fill(0xa5);
 const queueViews=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(12)));queueViews.pointers.add(0);const queue=queueViews.record(0,12);queue.shutdownFlags=0;world.getNativeResourceLibraryModuleQueue=()=>queue;const unloading=createNativeModuleUnloading(world);unloading.initialize();
 const factory=createNativeFamilyRoomToyFactory(world,heap),platform=createNativeFamilyRoomToyModulePlatform({provider:toys,factory,resourceRoot:root+'\\Resource'});Object.assign(world,platform.hostServices,factory.hostServices);
 const registry=createNativeDownloadRegistry(world,heap);for(const module of toys.modules.slice(0,6))registry.getToyLoadInfo(module,'\\Resource\\'+module.container.replaceAll('/','\\'),libraries.clone(createBorrowedNativeResourceLibrary([module])));
 const catalog=await installOriginalCaseCatalog({world,heap,provider,libraries,shell},inputs.caseToys);
 const caseStartup=createNativeCaseStartup(world,heap.registerStaticStorage(new Uint8Array(16)));caseStartup.initialize();caseStartup.start();
 world.getPettingScene=()=>world.global66ab54;
 const vector={field0:null,field4:0,field8:0};createNativeBreedLoadInfo(world,heap).getLoadInfo(vector,4,'\\Resource\\Area\\Family Room.env',libraries.clone(family.library));
 assert.equal(vector.field4,1);const member=createNativeFamilyRoomInitialization(world).getSprite(family.modules[0],nativeLoadInfoRows(vector.field0)[0],libraries.clone(family.library));const area=createNativeAreaStorage(heap,heap.owner(member),'familyRoom');
 assert.equal(area.fieldae8,member);assert.equal(family.diagnostics().outstandingLoads,0);assert.equal(toys.diagnostics().outstandingLoads,0);unloading.flush();assert.equal(catalog.toys.diagnostics().outstandingLoads,0);

 assert.equal(area.field114,[6,4,8][mode]);assert.equal(area.field684,[2,0,2][mode]);assert.equal(area.field65c,2);
 const actors=Array.from({length:area.field114},(_,i)=>heap.readPointer(area.field110,i*4));
 assert.deepEqual(actors.filter(actor=>!isNativeLairTable(actor.execution.field0)).map(actor=>isNativePictureFrameTable(actor.execution.field0)?'picture':nativeFamilyRoomToyKind(actor.execution.field0)),[['clock','picture','pillow','post'],['clock','picture','pillow','brush'],['clock','picture','pillow','post','pillow','brush']][mode]);
 for(const actor of actors){assert.equal(actor.execution.field3b64,area);assert.ok(actor.execution.field3c24.field110>0);}
 if(expectedCasePaths===null){assert.equal(world.global66ab54.execution.field3dcc,[7,6,8][mode]);assert.equal(world.global66ab54.execution.field3dd8,[7,6,8][mode]);}else{const c=world.global66ab54.execution;assert.equal(c.field3dcc,expectedCasePaths.length);assert.equal(c.field3dd8,expectedCasePaths.length);const actual=nativeLoadInfoRows(c.field3dc8).slice(0,c.field3dcc).map(r=>String.fromCharCode(...r.field202.subarray(0,r.field202.indexOf(0))));assert.deepEqual(actual.sort(),[...expectedCasePaths].sort(),'Case catalog matches prior durable filenames plus original mode defaults');}
 const ownedToyModules=actors.filter(actor=>!isNativeLairTable(actor.execution.field0));for(const actor of ownedToyModules)assert.ok(libraries.handles(actor.execution.field4).includes(actor.execution.field0.module));assert.equal(platform.diagnostics().outstandingModules,ownedToyModules.length);assert.equal(catalog.platform.diagnostics().outstandingModules,ownedToyModules.length);assert.equal(files.diagnostics().openFiles,0);assert.equal(optionFiles.diagnostics().openFiles,0);
  const paletteResources=await loadNativePaletteResources({fetchImpl:async()=>({ok:true,json:async()=>inputs.palette})}),surface=createBrowserSurfacePlatform(heap),window=createWindowHandle?createWindowHandle({world,heap,surface}):{};const publish=image=>{world.lastFamilyFrame=image.data.slice();};const display=createDisplayContext?createDisplayContext(publish):{canvas:{width:displayWidth,height:displayHeight},createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),putImageData:publish};if(displaySize)assert.deepEqual([display.canvas.width,display.canvas.height],displaySize,'canvas matches explicit client geometry');surface.bindWindow(window,display);surface.setDesktopWindow(window);Object.assign(world,surface.hostServices,paletteResources.hostServices,createNativePaletteGlobals());world.global662cb0=heap.registerStaticStorage(new Uint8Array(1064));world.global662cd8=heap.bytes(world.global662cb0,0x28,1024); /*theirIdealBitmap 662cb0: the header, then the palette 662cd8, as browser-native-application.js*/installBrowserPalettePlatform(world,createBrowserPalettePlatform({surface,systemColors:inputs.colors}));installBrowserFontPlatform(world,createBrowserFontPlatform({surface,payload:inputs.fonts}));const paletteState=createNativePaletteState(world,world);installNativePaletteServices(world,paletteState);paletteState.ensurePalette();paletteState.initializeTables();
  // Window repaint follows WM_PAINT 403590: only405340 adds the client rectangle; publication stays in world updates.
  world.global668e30=constructNativeWorldRenderer(world.allocateNativePetConstruction(0xbc),world);world.global6626b0=world.getDC(window);shell.field540=window;const windows=createBrowserWindowPlatform(heap);windows.bindWindow(window,{element:windowElement,rect:{left:0,top:0,right:displayWidth,bottom:displayHeight},viewport:()=>({left:0,top:0,right:displayWidth,bottom:displayHeight}),repaint:()=>{const renderer=world.global668e30;if(renderer===null||renderer===0)return;const raw=heap.registerStackStorage(new Uint8Array(16)),paint=createNativeHeapRecordViews(heap,raw).record(0,16);paint.field0=-shell.field2bc|0;paint.field4=-shell.field2c0|0;paint.field8=(displayWidth-shell.field2bc)|0;paint.fieldc=(displayHeight-shell.field2c0)|0;try{addNativeApplicationPaintRegion(world,renderer,paint,0);}finally{heap.releaseStackStorage(raw);}}});Object.assign(world,windows.hostServices);if(displaySize){const client={};assert.ok(world.getClientRect(window,client));assert.deepEqual(client,{left:0,top:0,right:displayWidth,bottom:displayHeight},'window client matches explicit canvas geometry');}world.getNativeAreaWindowStackBytes=n=>new Uint8Array(n).fill(0xa5);world.global663500=createNativeWorldRendererSurfaces(world).constructSurface(world.allocateNativePetConstruction(0xac));createNativeDisplaySurface(world).initialize(world.global663500);
  const cursor=createNativeWorldCursor(world);Object.assign(world,cursor.hostServices);world.global663238=cursor.constructManager(world.allocateNativePetConstruction(0x13c));cursor.initializeManager(world.global663238);world.getNativeCursorInitializationStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);createNativeCursorUpdate(world).initialize(world.global66a338,world.mapNativeLoadInfoId(1000));
  for(const name of ['BackgroundLoadInfo','WeatherParticleLoadInfo','BackgroundLostPets','Hart'])world['getNative'+name+'StackBytes']=(_actor,n)=>new Uint8Array(n).fill(0xa5);world.getNativeWeatherMakerInitializationScratch=(_actor,n)=>new Uint8Array(n).fill(0xa5);world.getNativeWorldSceneOrderScratch=n=>new Uint8Array(n).fill(0xa5);world.getNativeWorldFrameOutputStackBytes=n=>new Uint8Array(n).fill(0xa5);
  world.loadStringA=createNativeLoadStringA(world).loadStringA;Object.assign(world,createBrowserSystemTime({now:()=>123000}).hostServices,createNativeAdoptionAreaLifecycle(world).hostServices);world.assignWorldSceneReference=(reference,scene)=>createNativeAreaRegistration(world).assign(reference,scene);const saved=createNativeAreaSavedState(world,heap.registerStaticStorage(new Uint8Array(0x40)));saved.bind();saved.initializePets();saved.initializeObjects();createNativeHartConstruction(world).createGlobal();
  Object.assign(world,createBrowserCrtTime(heap,{now:()=>123000}).hostServices);
  for(const name of ['PictureFrameDraw','CaseDrawing','FamilyRoomToySound','FamilyRoomPhase','ClockUpdate','ClockHands','FamilyRoomToyDrawing','LairPhase','DoorDrawing','DoorUpdate'])world['getNative'+name+'StackBytes']=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  for(const name of ['CaseInput','CaseHistory','AreaCaseMovement','AreaCaseRecenter','AreaCaseDoor','SurfaceText','FrameDrawing','FrameActorDrawing','FramePublication','SurfaceFill','SurfaceBlit','DownloadAreaSound','BallzDrawing','BallzLineDrawing','SurfaceLine','BallzPen','BallzPaint','BallzWhiskers','WhiskerLine','BallzIris','ClippedCircle','FilledCircle','ThinCircle','ThickCircle','CircleTexture','HighlightCircle','BallzDrawOrder'])world['getNative'+name+'StackBytes']=n=>new Uint8Array(n).fill(0xa5);
  world.assignWorldSceneReference(world.global66a810.field14,area);createNativeWorldUpdate(shell,world).transitionOrPause();assert.equal(world.global66a810.field4.fieldc,area);

 assert.equal(area.field114,[14,12,16][mode]);assert.equal(shell.field274,2);assert.equal(world.global66a138,0);assert.equal(actor.execution.field3b64,area);assert.equal(actor.execution.field4928,20);assert.equal(world.global66ab54.execution.field3b64,area);assert.equal(world.global66a0ec,0);assert.equal(world.global66a114,0);
 for(const source of [provider,family,toys,catalog.toys])assert.equal(source.diagnostics().outstandingLoads,0);
 assert.equal(files.diagnostics().openFiles,0);assert.equal(optionFiles.diagnostics().openFiles,0);
 // Original Oberon owns the initialized Empty singleton (4ccd0f), not a null alias.
 const utilities=createNativePetUtilitySprites(null,world);world.global66acf8=utilities.construct(world.allocateNativePetConstruction(0x3c6c),1);utilities.initialize(world.global66acf8,world.mapNativeLoadInfoId(1000),Uint8Array.of(69,109,112,116,121,0));
 if(exportOptionValues)exportOptionValues(()=>new Map(values));
 if(afterEnter)await afterEnter({world,heap,provider,libraries,shell,actor,area,window,names,petRegistry,surface,scratchFrames:()=>automatic.length});
 // A callback may route the startup pet through native departure (for example Nursery transfer).
 const actorRetired=(()=>{try{heap.bytes(actor);return false;}catch{return true;}})();
 result={mode,children:area.field114,lairs:area.field684,ledges:area.field65c,defaultToys:world.global66ab54.execution.field3dcc,petInActiveArea:!actorRetired&&actor.execution.field3b64===area,entranceDelay:actorRetired?null:actor.execution.field4928,...(actorRetired?{actorRetired}:{})};
 assert.equal(world.releaseDC(window,world.global6626b0),1);
 for(const raw of automatic.reverse())heap.releaseStackStorage(raw);assert.equal(heap.stackDiagnostics().frames,0);
 },mode);return result;
}
