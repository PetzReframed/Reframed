import {createNativeLineScanlines} from '../../web/petz/native-line-scanlines.js';
import {createNativeBallzDrawing} from '../../web/petz/native-ballz-drawing.js';
import {createBrowserFontPlatform,installBrowserFontPlatform} from '../../web/petz/browser-font-platform.js';
import {createNativeScreenSurface} from '../../web/petz/native-screen-surface.js';
import {createNativeCursorUpdate} from '../../web/petz/native-cursor-update.js';
import {createNativeWorldCursor} from '../../web/petz/native-world-cursor.js';
import {createNativeAreaSavedState} from '../../web/petz/native-area-saved-state.js';
import {createNativeHartConstruction} from '../../web/petz/native-hart-construction.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {nativeWeatherParticleKind} from '../../web/petz/native-weather-particles.js';
import {nativeWeatherSpriteKind} from '../../web/petz/native-weather-sprite-construction.js';
import {nativeAdoptionBackgroundKind} from '../../web/petz/native-adoption-background-construction.js';
import {createBrowserWindowPlatform} from '../../web/petz/browser-window-platform.js';
import {createNativeWorldFramePublication} from '../../web/petz/native-world-frame-publication.js';
import {nativeWorldFrameOutputVector} from '../../web/petz/native-world-frame-output.js';
import {createBrowserSystemTime} from '../../web/shared/browser-system-time.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeDisplaySurface} from '../../web/petz/native-display-surface.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeLoadStringA} from '../../web/petz/native-load-string.js';
import {createNativeResourceDataModulePlatform} from '../../web/petz/native-resource-data-module-platform.js';
import {createNativeModuleUnloading} from '../../web/petz/native-module-unloading.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserPalettePlatform,installBrowserPalettePlatform} from '../../web/shared/browser-palette-platform.js';
import {loadNativePaletteResources} from '../../web/petz/native-palette-resources.js';
import {createNativePaletteGlobals,createNativePaletteState,installNativePaletteServices} from '../../web/petz/native-palette-state.js';
import {createNativeAdoptionAreaLifecycle} from '../../web/petz/native-adoption-area-lifecycle.js';
import {createNativeAreaRegistration} from '../../web/petz/native-area-registration.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeAdoptionAreaInitialization} from '../../web/petz/native-adoption-area-initialization.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createNativeToyResourcesFromPayload} from '../../web/petz/native-toy-resources.js';
import {createNativeStarterToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createNativeStarterToyFactory} from '../../web/petz/native-starter-toy-factory.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {nativeStarterToyKind} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from '../../web/petz/native-adoption-ball-construction.js';
import {nativeStackStorage} from '../../web/petz/native-stack-storage.js';

export async function runNativeAdoptionWorldFixture({context,runAlley,assert,inputs,createDisplayContext,windowElement={style:{}},mode=0,installAudioPlatform=null,topLevelTicks=0,beforeWorldUpdates=null}){
 let result;await runAlley(context,true,true,async({world,heap,provider,libraries,shell,adoption,names,actor,petRegistry})=>{
 const toys=await createNativeToyResourcesFromPayload({payload:inputs.toys,moduleRegistry:provider.moduleRegistry});
 world.global66a348=null;world.global66a34c=0;world.global66a350=0;
 const factory=createNativeStarterToyFactory(world,heap),platform=createNativeStarterToyModulePlatform({provider:toys,factory,resourceRoot:String.fromCharCode(...shell.field38.subarray(0,shell.field38.indexOf(0)))+'\\Resource'});
 Object.assign(world,platform.hostServices,factory.hostServices);
 const cursorHost=createNativeWorldCursor(world);Object.assign(world,cursorHost.hostServices);world.global663238=cursorHost.constructManager(world.allocateNativePetConstruction(0x13c));cursorHost.initializeManager(world.global663238);world.getNativeCursorInitializationStackBytes=(_actor,size)=>new Uint8Array(size).fill(0xa5);createNativeCursorUpdate(world).initialize(world.global66a338,world.mapNativeLoadInfoId(1000));
 world.invokeUnknownNativePetDrawingVirtual=(actor,table,slot)=>{throw Error('Reached actual ENV paint root='+JSON.stringify(table)+' slot='+slot.toString(16));};world.getNativeAdoptionBackgroundDrawingStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeAdoptionSpriteDrawingStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeDoorDrawingStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeSurfaceTextStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeFrameDrawingStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeFrameActorDrawingStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeFramePublicationStackBytes=size=>new Uint8Array(size).fill(0xa5);world.getNativeAdoptionAreaUpdateStackBytes=(_area,size)=>new Uint8Array(size).fill(0xa5);
 world.getNativeDownloadAreaSoundStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeDoorUpdateStackBytes=(_actor,size)=>new Uint8Array(size).fill(0xa5);world.getNativeAdoptionSpriteInputStackBytes=(_actor,size)=>new Uint8Array(size).fill(0xa5);
 const automatic=[];const scratch=(_actor,size)=>{const raw=heap.registerStackStorage(new Uint8Array(size).fill(0xa5));automatic.push(raw);return raw;};
 world.getNativeStarterToyAssetsScratch=scratch;world.getNativeEdibleInitializationScratch=scratch;
 // EXE loader-zero g_CClo; Salon.env alone publishes the Clothes Closet sprite.
 world.global66ab98=null;
 const registry=createNativeDownloadRegistry(world,heap);
 for(const module of toys.modules.slice(0,4)){
  const path=`\\Resource\\${module.container.replaceAll('/','\\')}`;registry.getToyLoadInfo(module,path,libraries.clone(createBorrowedNativeResourceLibrary([module])));
 }
 world.getNativeAreaSurfaceMapScratch=n=>scratch(null,n);world.getNativeAdoptionAreaScratch=scratch;world.getNativeHostToyInitializationScratch=scratch;
 world.getNativeAdoptionInitializationScratch=scratch;world.getNativeDoorInitializationScratch=scratch;
 world.getNativeDownloadAreaLoadingScratch=scratch;world.getNativeDownloadAreaInitializationScratch=scratch;world.getNativeAreaInitializationScratch=scratch;
 const rectBytes=heap.registerStaticStorage(new Uint8Array(20));world.global66a0c8=createNativeHeapRecordViews(heap,rectBytes).record(0,20);
 world.getNativeAreaSystemMetric=index=>inputs.metrics[index];
 const savedRectangles=new Map();world.loadNativeAreaSavedRectangle=(_registry,name,out)=>{const row=savedRectangles.get(name);if(!row)return false;for(const field of ['field0','field4','field8','fieldc','flag10','flag11'])out[field]=row[field];return true;};
 const vector={field0:null,field4:0,field8:0},parser=createNativeBreedLoadInfo(world,heap),path='\\Resource\\Area\\Adoption Center.env';
 parser.getLoadInfo(vector,4,path,libraries.clone(adoption.library));assert.equal(vector.field4,1);
 // runAlley pins this shared generator state after original pet and Adpt startup.
 let rngState=2491596360;const draws=[],lnzDraws=[],seeds=[];
 const next=world.nextRandom,nextLnz=world.nextNativeLnzSectionRandom,seedLnz=world.seedNativeLnzSectionRandom;
 const sampleFrom=(next,output,args)=>{const sample=next.apply(world,args);rngState=(Math.imul(rngState,214013)+2531011)>>>0;assert.equal(sample,(rngState>>>16)&32767);output.push(sample);return sample;};
 world.nextRandom=(...args)=>sampleFrom(next,draws,args);
 world.nextNativeLnzSectionRandom=(...args)=>sampleFrom(nextLnz,lnzDraws,args);
 world.seedNativeLnzSectionRandom=seed=>{rngState=seed>>>0;seeds.push(seed);return seedLnz.call(world,seed);};
 const member=createNativeAdoptionAreaInitialization(world).getSprite(adoption.modules[0],nativeLoadInfoRows(vector.field0)[0],libraries.clone(adoption.library));
 world.nextRandom=next;world.nextNativeLnzSectionRandom=nextLnz;world.seedNativeLnzSectionRandom=seedLnz;
 // Integration checkpoints for the recovered constructor/property consumers,
 // with every emitted value checked against the independent MSVCRT recurrence.
 const expectedRng=[
  {general:170,lnz:27,seeds:[14338,14337,10],rngState:2761073084},
  {general:171,lnz:27,seeds:[14338,14337,10],rngState:3935873423},
  {general:340,lnz:54,seeds:[14338,14337,10,9363,9362,10],rngState:3935873423},
 ][mode];
 assert.deepEqual({general:draws.length,lnz:lnzDraws.length,seeds,rngState},expectedRng);
 assert.ok(member);
 const area=createNativeAreaStorage(heap,heap.owner(member),'adoption');
 assert.equal(area.fieldae8,member);assert.equal(area.field0.module,adoption.modules[0]);
 assert.equal(shell.field278,mode);
 assert.equal(area.flagc6c,Number(((draws.at(-1)>>2)%100)<25));assert.equal(area.fieldc70,(shell.field368+2400)|0);
 const children=Array.from(heap.pointerWords(area.field110)).slice(0,area.field114).filter(Boolean);
 const selected=mode===0?['milk','yarn']:mode===1?['bone','star']:['milk','yarn','bone','star'];
 const actual=children.filter(child=>nativeStarterToyKind(child.execution.field0)||nativeAdoptionBallKind(child.execution.field0));
 assert.deepEqual(actual.map(child=>nativeStarterToyKind(child.execution.field0)||nativeAdoptionBallKind(child.execution.field0)),selected);
 assert.equal(children.length,selected.length+1);assert.ok(children.includes(world.global66aacc));
 assert.equal(world.global66aacc.execution.field3b64,area);
 for(const toy of actual){
  const s=toy.execution,kind=nativeStarterToyKind(s.field0)||nativeAdoptionBallKind(s.field0),index=['milk','yarn','bone','star'].indexOf(kind);
  assert.equal(s.field0.module,toys.modules[index]);assert.equal(s.field3b64,area);assert.equal(s.field3b58.fieldc,area);
  assert.equal(s.field3b58.field4.field8,s.field3b58);assert.equal(s.field3b58.field8.field4,s.field3b58);
  assert.equal(s.field3c60.field110,1);
  if(kind==='milk'||kind==='bone'){assert.ok(s.field3080);assert.ok(s.field3c9c);assert.ok(s.field339c>0);}
  else{
   assert.equal(s.field3c24.field110,1);
   const queue=nativeStackStorage(s.field3c24.field114);assert.ok(queue.field90>0);assert.equal(queue.field98,0);
   if(kind==='yarn')for(let i=0;i<20;i++)assert.equal(s[`field${(0x3c74+i*4).toString(16)}`],0);
  }
 }
 assert.equal(platform.diagnostics().outstandingModules,selected.length);
 assert.equal(toys.diagnostics().outstandingLoads,0);assert.equal(names.diagnostics().outstandingLoads,0);assert.equal(adoption.diagnostics().outstandingLoads,0);
 {
 const data=inputs.palette,resources=await loadNativePaletteResources({fetchImpl:async()=>({ok:true,json:async()=>data.packet})}),surface=createBrowserSurfacePlatform(heap),window={};surface.bindWindow(window,createDisplayContext(image=>{world.lastAdoptionFrame=new Uint8ClampedArray(image.data);}));surface.setDesktopWindow(window);
 Object.assign(world,surface.hostServices,resources.hostServices,createNativePaletteGlobals());world.global662cb0=heap.registerStaticStorage(new Uint8Array(1064));world.global662cd8=heap.bytes(world.global662cb0,0x28,1024); /*theirIdealBitmap 662cb0: the header, then the palette 662cd8, as browser-native-application.js*/installBrowserPalettePlatform(world,createBrowserPalettePlatform({surface,systemColors:data.colors}));installBrowserFontPlatform(world,createBrowserFontPlatform({surface,payload:inputs.fonts}));const palette=createNativePaletteState(world,world);installNativePaletteServices(world,palette);palette.ensurePalette();palette.initializeTables();
 world.global668e30=constructNativeWorldRenderer(world.allocateNativePetConstruction(0xbc),world);world.global6626b0=world.getDC(window);shell.field540=window;const windows=createBrowserWindowPlatform(heap);windows.bindWindow(window,{element:windowElement,rect:{left:0,top:0,right:640,bottom:480},viewport:()=>({left:0,top:0,right:640,bottom:480}),repaint:()=>createNativeWorldFramePublication(world).publish(world.global668e30,nativeWorldFrameOutputVector(world.global66a810))});Object.assign(world,windows.hostServices);world.getNativeAreaWindowStackBytes=n=>new Uint8Array(n).fill(0xa5);world.global663500=createNativeWorldRendererSurfaces(world).constructSurface(world.allocateNativePetConstruction(0xac));createNativeDisplaySurface(world).initialize(world.global663500);
 const vector={field0:null,field4:0,field8:0};createNativeBreedLoadInfo(world,heap).getLoadInfo(vector,0,`\\Resource\\${provider.modules[0].container.replaceAll('/','\\')}`,libraries.clone(provider.library));world.global66a598=vector.field0;world.global66a59c=vector.field4;
 const base=String.fromCharCode(...shell.field38.subarray(0,shell.field38.indexOf(0))),platform=createNativeResourceDataModulePlatform({provider,modules:[provider.modules[0]],resourceRoot:`${base}\\Resource`});Object.assign(world,platform.hostServices);
 const views=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(12)));views.pointers.add(0);const queue=views.record(0,12);world.getNativeResourceLibraryModuleQueue=()=>queue;const exits=[];world.registerNativeExitHandler=cb=>{exits.push(cb);return 0;};const unloading=createNativeModuleUnloading(world);unloading.initialize();
 world.getNativeThumbnailBitmapStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeAdoptionThumbnailStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 world.getNativeWorldSceneOrderScratch=n=>new Uint8Array(n).fill(0xa5);world.getNativeWorldFrameOutputStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeBackgroundLoadInfoStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeWeatherMakerInitializationScratch=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeWeatherParticleLoadInfoStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 world.loadStringA=createNativeLoadStringA(world).loadStringA;
 Object.assign(world,createBrowserSystemTime().hostServices);
 const snapshot=inputs.options;
 world.regOpenKeyExA=(key,path,reserved,access,out)=>{assert.deepEqual([key,path,reserved,access],[0x80000002,'Software\\StudioMythos\\Petz 5\\4.00.00',0,0xf003f]);if(snapshot.open===0)out.field0=snapshot;return snapshot.open;};
 world.regQueryValueExA=(handle,name,reserved,type,out,size)=>{assert.equal(handle,snapshot);assert.equal(name,'Day-Night Mode');assert.equal(size[0],4);if(snapshot.query===0)out.set(snapshot.bytes.slice(0,snapshot.size));size[0]=snapshot.size;return snapshot.query;};world.regCloseKey=handle=>{assert.equal(handle,snapshot);return snapshot.close;};
 const options=createNativeOptionStorage(world);world.global6658d0=options.initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));Object.assign(world,options.hostServices);


 world.invokeUnknownNativeAdoptionAreaLifecycle=(receiver,table,slot,...args)=>{throw new Error(`ACTIVATION SLOT ${slot.toString(16)} TABLE ${table?.address?.toString(16)??table?.rva?.toString(16)} MODULE ${table?.module?.container}`);};
 Object.assign(world,createNativeAdoptionAreaLifecycle(world).hostServices);
 world.assignWorldSceneReference=(reference,scene)=>createNativeAreaRegistration(world).assign(reference,scene);
 world.getNativeBackgroundLostPetsStackBytes=(_actor,size)=>new Uint8Array(size).fill(0xa5);
 world.getNativeHartStackBytes=(_actor,size)=>new Uint8Array(size).fill(0xa5);for(const name of ['AlpoPhysics','AlpoPhysicsOrder','AlpoPhysicsArea'])world['getNative'+name+'StackBytes']=(_actor,size)=>new Uint8Array(size).fill(0xa5);
 const savedState=createNativeAreaSavedState(world,heap.registerStaticStorage(new Uint8Array(0x40)));savedState.bind();savedState.initializePets();savedState.initializeObjects();
 createNativeHartConstruction(world).createGlobal();
 world.invokeNativeWorldSceneChangeVirtual=(actor,table,slot,...args)=>{throw Error(`SCENE CHANGE ${slot.toString(16)} ${JSON.stringify(table,(_key,value)=>_key==='module'?value?.container:value)}`);};
 const previousArea=world.global66a810.field4.fieldc;
 world.assignWorldSceneReference(world.global66a810.field14,area);
 createNativeWorldUpdate(shell,world).transitionOrPause();
 assert.equal(world.global66a810.field24.fieldc,previousArea);
 assert.equal(world.global66a138,0);assert.equal(shell.field274,0);
 assert.equal(world.global66a810.field4.fieldc,area);
 assert.ok(area.field698);assert.ok(area.field69c);assert.ok(area.field690);
 assert.ok(world.global668e30.field4);assert.equal(world.global668e30.flag10,1);
 const weather=area.field9b8;assert.ok(weather);
 const activeChildren=Array.from(heap.pointerWords(area.field110)).slice(0,area.field114).filter(Boolean);
 const particles=[];
 for(const [maker,kind,count] of [[weather.field0,'snow',64],[weather.field4,'rain',256]]){
  assert.equal(nativeWeatherSpriteKind(maker.execution.field0),kind);
  assert.equal(maker.execution.field3c64,count);assert.equal(maker.execution.field3c78,count);
  const members=Array.from(heap.pointerWords(maker.execution.field3c60)).slice(0,count);
  assert.equal(new Set(members).size,count);
  for(const particle of members){
   const state=particle.execution;assert.equal(nativeWeatherParticleKind(state.field0),kind);
   assert.equal(state.field3b64,area);assert.equal(state.field3b58.fieldc,area);
   assert.equal(state.field3b58.field4.field8,state.field3b58);assert.equal(state.field3b58.field8.field4,state.field3b58);
   assert.ok(activeChildren.includes(particle));assert.ok(state.field3c24);
  }
  particles.push(...members);
 }
 assert.equal(new Set(particles).size,320);
 const background=heap.readPointer(area,0xc74);assert.equal(nativeAdoptionBackgroundKind(background.execution.field0),'background');
 const post=background.execution.field3c6c;assert.equal(nativeAdoptionBackgroundKind(post.execution.field0),'post');
 assert.equal(post.execution.field3c74,background);
 for(const child of [background,post,world.global66a338]){assert.equal(child.execution.field3b64,area);assert.ok(activeChildren.includes(child));}
 assert.equal(toys.diagnostics().outstandingLoads,0);assert.equal(names.diagnostics().outstandingLoads,0);
 assert.equal(adoption.diagnostics().outstandingLoads,0);assert.equal(provider.diagnostics().outstandingLoads,0);
 if(beforeWorldUpdates)await beforeWorldUpdates({world,heap,provider,libraries,shell,adoption,names,actor,petRegistry,area,breedCatalog:vector});
 const dispatch=world.dispatchWorldSpriteUpdateTask;world.dispatchWorldSpriteUpdateTask=function*(actor,receiver,slot,...args){try{return yield* dispatch.call(this,actor,receiver,slot,...args);}catch(error){error.message+=` [root=${JSON.stringify(actor.execution.field0,(_key,value)=>_key==='module'?value?.container:value)} host=${JSON.stringify(receiver.field0,(_key,value)=>_key==='module'?value?.container:value)} slot=${slot}]`;throw error;}};
 world.global663328=createNativeScreenSurface(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(96)));world.global663530=heap.registerStaticStorage(new Uint8Array(8385));world.global66561c=0;world.global668e20=128;world.global6443bc=0x3f800000;createNativeWorldRendererSurfaces(world).initialize(world.global668e30,1,1);world.getNativeSurfaceFillStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeSurfaceBlitStackBytes=n=>new Uint8Array(n).fill(0xa5);for(const name of ['BallzDrawing','BallzLineDrawing','SurfaceLine','BallzPen','BallzPaint','BallzWhiskers','WhiskerLine','BallzIris','ClippedCircle','FilledCircle','ThinCircle','ThickCircle','CircleTexture','HighlightCircle','BallzDrawOrder'])world[`getNative${name}StackBytes`]=size=>new Uint8Array(size).fill(0xa5);createNativeLineScanlines(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(12)),heap.registerStaticStorage(new Uint8Array(96)));Object.assign(world,createNativeBallzDrawing(world).hostServices);createNativeWorldUpdate(shell,world).updateWorld();assert.ok(world.lastAdoptionFrame);assert.equal(world.lastAdoptionFrame.length,640*480*4);assert.ok(world.lastAdoptionFrame.some((v,i)=>i%4!==3&&v!==0));let coloredPixels=0;for(let i=0;i<world.lastAdoptionFrame.length;i+=4)if(world.lastAdoptionFrame[i]||world.lastAdoptionFrame[i+1]||world.lastAdoptionFrame[i+2])coloredPixels++;result={mode,particles:particles.length,toys:selected,rgbaBytes:world.lastAdoptionFrame.length,coloredPixels};for(const source of [toys,names,adoption,provider])assert.equal(source.diagnostics().outstandingLoads,0);assert.equal(world.global66a810.field4.fieldc,area);const petAreaBeforeTicks=actor.execution.field3b64;for(let tick=0;tick<topLevelTicks;tick++){
 const previousTick=shell.field368,previousCountdown=shell.field370;

 try{createNativeWorldUpdate(shell,world).update();}catch(error){error.message+=` [Adoption top-level tick ${previousTick+1}]`;throw error;}
 assert.equal(shell.field368,(previousTick+1)|0);
 if(previousCountdown>1)assert.equal(shell.field370,previousCountdown-1);
 assert.equal(world.global66a810.field4.fieldc,area);
 for(const source of [toys,names,adoption,provider])assert.equal(source.diagnostics().outstandingLoads,0);
 }
 result.topLevelTicks=topLevelTicks;result.nativeTick=shell.field368;result.admissionCountdown=shell.field370;
 result.adoptedDescriptors=world.global66aa04;
 result.petInActiveArea=actor.execution.field3b64===area;
 result.petAreaUnchanged=actor.execution.field3b64===petAreaBeforeTicks;
 result.activeChildren=Array.from(heap.pointerWords(area.field110)).slice(0,area.field114).filter(Boolean).length;
 assert.equal(world.releaseDC(window,world.global6626b0),1);
 }
 automatic.reverse().forEach(raw=>heap.releaseStackStorage(raw));
},mode,null,installAudioPlatform);return result;
}

