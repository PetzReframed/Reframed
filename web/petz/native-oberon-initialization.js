import {registerRestoredAreas} from './native-restored-areas.js';
import {restoredTravelName,nativeTravelLabel} from './native-restored-area-tables.js';
import {isNativeWildWestAreaTable} from './native-wild-west-area-construction.js';
import {isNativeSceneAreaTable,nativeSceneOfAreaTable} from './native-scene-area-tables.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {isNativeCircusAreaTable} from './native-circus-area-construction.js';
import {createNativeSceneAreaVirtuals} from './native-scene-area-virtuals.js';
import {createNativeNurseryLifecycle} from './native-nursery-lifecycle.js';
import {isNativeNurseryAreaTable,isNativeNurseryDownloadTable} from './native-nursery-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeOberonSceneReferences,NATIVE_OBERON_REFERENCE_VTABLE} from './native-oberon-construction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeAreaConstruction,createNativeAreaStorage,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeCaseStartup} from './native-case-startup.js';
import {createNativeHartConstruction} from './native-hart-construction.js';
import {constructNativeCursor} from './native-cursor-construction.js';
import {createNativeCursorUpdate} from './native-cursor-update.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {createNativeFamilyRoomLifecycle} from './native-family-room-lifecycle.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable,isNativeDownloadAreaDownloadTable} from './native-download-area-construction.js';
import {createNativeAdoptionAreaLifecycle} from './native-adoption-area-lifecycle.js';
import {createNativeSpecialAreaConstruction,NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';
import {createNativeBannerSpriteConstruction} from './native-banner-sprite-construction.js';
import {createNativeOberonAreaLoading} from './native-oberon-area-loading.js';
import {createNativeGotoMenu} from './native-goto-menu.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {createNativeEditorAreaLifecycle} from './native-editor-area-lifecycle.js';
import {createNativePlaypenArea,invokeNativePlaypenArea} from './native-playpen-area.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';

// Oberon::Init4ccac0..4cd195. Constructors own their member unwinds; this
// caller frees only an unfinished root allocation. Published actors survive
// later initialization errors. Goto menu construction retains owned native strings.
const nil=value=>value===null||value===0;
const fail=name=>{throw Error(`Native Oberon initialization requires ${name}.`);};
function ansi(value){
 if(typeof value==='string'){const text=value.split('\0',1)[0];if([...text].some(c=>c.charCodeAt(0)>255))fail('ANSI bytes');return text;}
 const heap=nativeRuntimeMemoryFor(value),bytes=heap?heap.bytes(value):value;
 if(!(bytes instanceof Uint8Array))fail('terminated ANSI storage');
 const end=bytes.indexOf(0);if(end<0)fail('NUL terminator');return String.fromCharCode(...bytes.subarray(0,end));
}
function copyName(destination,source){
 const input=typeof source==='string'?Uint8Array.from([...ansi(source)].map(c=>c.charCodeAt(0)).concat(0)):source;
 const end=input.indexOf(0);if(end<0)fail('NUL terminator');const count=end+1;
 for(let i=0;i<count;){const width=i+4<=(count&~3)?4:1,values=input.slice(i,i+width);if(i+width>destination.length)fail('native ANSI destination extent');destination.set(values,i);i+=width;}
}
export function createNativeOberonInitialization(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 const links=createNativeReferenceLink(world);
 function compare(left,right,callback){
  left=ansi(left);right=ansi(right);
  if(callback!==undefined){if(typeof callback!=='function')fail('compareNativeAreaNames');const value=callback.call(world,left,right);if(value?.then)fail('synchronous compareNativeAreaNames');return value;}
  if([...left,...right].some(c=>c.charCodeAt(0)>=128))fail('CRT ANSI locale comparison');
  return left.toLowerCase()===right.toLowerCase()?0:1;
 }
 //47b130 captures _stricmp, but reloads the translation arrays and count.
 function translate(shell,buffer){
  if(nil(buffer))return 0;
  let index=0;const callback=world.compareNativeAreaNames;
  const at=(storage,i)=>{const h=nativeRuntimeMemoryFor(storage);return h?h.readPointer(storage,i*4):storage[i];};
  while(index<(shell.field378>>>0)){if(compare(buffer,at(shell.field380,index),callback)===0)break;index++;}
  if(index===(shell.field378>>>0))return 0;
  copyName(buffer,at(shell.field374,index));return 1;
 }
 function assign(reference,scene){
  if(reference.fieldc===scene)return scene;
  if(reference.field4!==reference)links.detach(reference);
  reference.fieldc=scene;
  if(!nil(scene)){
   const base=scene.field4,table=reference.field0,relative=(base.field4+4)|0;
   const head=use('resolveNativeOberonSceneHead',(area,offset)=>area[`field${offset.toString(16)}`],scene,relative);
   if(table===NATIVE_OBERON_REFERENCE_VTABLE)links.link(reference,head);
   else call('invokeNativeOberonSceneReferenceVirtual',reference,table,4,head);
  }
  return scene;
 }
 function invoke(area,slot,...args){
  const table=area.field0;
  if(world.invokeNativeOberonAreaVirtual!==undefined)return call('invokeNativeOberonAreaVirtual',area,table,slot,...args);
  if(table===NATIVE_SPECIAL_AREA_TABLES.transitory&&world.desktopSceneAvailable&&slot===0x70)return createNativeAdoptionAreaLifecycle(world).invoke(area,table,slot,...args);
  if(table===NATIVE_SPECIAL_AREA_TABLES.screenSaver||table===NATIVE_SPECIAL_AREA_TABLES.transitory)return createNativeSpecialAreaConstruction(world).invoke(area,table,slot,...args);
  if(isNativePlaypenAreaTable(table))return invokeNativePlaypenArea(world,area,slot,...args);
  if(isNativeNurseryAreaTable(table))return createNativeNurseryLifecycle(world).invoke(area,table,slot,...args);
  if(isNativeSceneAreaTable(table))return createNativeSceneAreaVirtuals(world).invoke(area,table,slot,...args);
  if(isNativeFamilyRoomAreaTable(table))return createNativeFamilyRoomLifecycle(world).invoke(area,table,slot,...args);
  if(isNativeEditorAreaTable(table))return createNativeEditorAreaLifecycle(world).invoke(area,table,slot,...args);
  if([NATIVE_AREA_TABLES.root,NATIVE_AREA_TABLES.crib,NATIVE_DOWNLOAD_AREA_TABLES.root].includes(table)||isNativeAdoptionAreaTable(table))return createNativeAdoptionAreaLifecycle(world).invoke(area,table,slot,...args);
  return call('invokeUnknownNativeOberonAreaVirtual',area,table,slot,...args);
 }
 function select(manager,fallback,saved,translated){
  const count=manager.field38|0;
  let chosen=null;
  if(count>0){
   const rows=nativeOberonSceneReferences(manager.field34);
   for(let i=0;i<count;i++){
    const scene=rows[i].fieldc;
    if(!nil(scene)&&ansi(scene.field32a)===ansi(translated)){
     // The match is found through captured backing; selection reloads it.
     chosen=nativeOberonSceneReferences(manager.field34)[i].fieldc;break;
    }
   }
  }
  // Desktop's saved native name is Fullscreen. Browser startup has no desktop bridge.
  if(chosen?.field0===NATIVE_SPECIAL_AREA_TABLES.transitory&&!world.desktopSceneAvailable)chosen=null;
  if(!nil(chosen)&&compare(saved,'Nursery',world.compareNativeAreaNames)!==0){
   try{assign(manager.field4,chosen);assign(manager.field14,chosen);invoke(chosen,0x70);return;}
   catch(error){
    if(!Number.isInteger(error?.nativeCode))throw error;
    world.global6696c4=world.global6696c0;world.global6696c0=0;
    assign(manager.field4,fallback);assign(manager.field14,fallback);invoke(fallback,0x70);return;
   }
  }
  assign(manager.field4,fallback);assign(manager.field14,fallback);invoke(fallback,0x70);
 }
 // SetArea4ceb10..4cec11 queues a scene reference; activation occurs later.
 function request(manager,name){
  const heap=nativeRuntimeMemoryFor(manager),bytes=call('getNativeOberonAreaRequestStackBytes',0x104);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==0x104)fail('actual0x104 Area request automatic bytes');
  const frame=heap.registerStackStorage(bytes),buffer=heap.bytes(frame,4,256);heap.writePointer(frame,0,manager);
  try{
   copyName(buffer,name);translate(call('getShlGlobals'),buffer);
   if(world.restoredRoomSet)copyName(buffer,restoredTravelName(ansi(buffer)));
   const count=manager.field38|0;let chosen=null;
   if(count>0){const rows=nativeOberonSceneReferences(manager.field34);for(let i=0;i<count;i++){const scene=rows[i].fieldc;if(!nil(scene)&&ansi(buffer)===ansi(scene.field32a)){chosen=nativeOberonSceneReferences(manager.field34)[i].fieldc;break;}}}
   // Skip only registered travel panoramas. Queue the destination through the
   // normal loading/activation path so room exit and pet transfer still run.
   const transition=world.nativeGameplay?.skipTravelIntros===true?nativeSceneOfAreaTable(chosen?.field0):null;
   if(transition?.endsWith('Trn')){
    const destination=createNativeAreaLookup(world).find(manager,nativeTravelLabel(transition.slice(0,-3)));
    if(!nil(destination))chosen=destination;
   }
   assign(manager.field14,chosen);const result=manager.field14.fieldc;heap.releaseStackStorage(frame);
   // Clear departing name tags before the next timer builds the requested scene.
   world.nativePetNameTags?.sceneRequested?.(result);
   if(world.nativeSceneRequested)world.nativeSceneRequested(result);
   return result;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(frame);throw error;}
 }
 function construct(heap,size,body){
  const raw=call('allocateNativePetConstruction',size);if(!nil(raw))heap.bytes(raw).fill(0);
  try{return nil(raw)?null:body(raw);}
  catch(error){if(Number.isInteger(error?.nativeCode)&&!nil(raw))call('freeNativePetConstruction',raw);throw error;}
 }
 const unique=()=>use('mapNativeLoadInfoId',id=>createNativeAlpoIdAllocation(null,world).getUniqueId(id),1000);
 function castDownload(download){
  if(nil(download))return null;
  const heap=nativeRuntimeMemoryFor(download);
  if(heap&&isNativeDownloadAreaDownloadTable(download.field0)){
   const owner=heap.owner(download),offset=heap.bytes(download).byteOffset-owner.byteOffset;
   const layout=isNativeNurseryDownloadTable(download.field0)&&owner.length===0xc84?'nursery':({[0xc78]:'download',[0xc84]:'adoption',[0xc8c]:download.field0?.module?.container==='Area/Haunted Mansion.env'?'hauntedMansion':'familyRoom',[0xcc0]:'kitchen',[0xcb4]:'arabia',[0xd00]:'backYard',[0xca0]:download.field0?.module?.container==='Area/Salon.env'?'salon':'asianTemple',[0xca8]:'fantasyCastle',[0xcac]:'southSeas',[0xcf4]:'snowScene',[0xcc8]:'circus',[0xcb0]:'wildWest',[0x102c]:'editor'})[owner.length];
   if(offset===0xae8&&layout){
    const area=createNativeAreaStorage(heap,owner,layout),table=area.field0;
    if((layout==='download'&&table===NATIVE_DOWNLOAD_AREA_TABLES.root)||(layout==='adoption'&&isNativeAdoptionAreaTable(table))||(layout==='familyRoom'&&isNativeFamilyRoomAreaTable(table))||(layout==='nursery'&&isNativeNurseryAreaTable(table))||((layout==='kitchen'||layout==='arabia'||layout==='backYard'||layout==='asianTemple'||layout==='fantasyCastle'||layout==='salon'||layout==='hauntedMansion'||layout==='southSeas'||layout==='snowScene')&&isNativeSceneAreaTable(table))||(layout==='circus'&&isNativeCircusAreaTable(table))||(layout==='wildWest'&&isNativeWildWestAreaTable(table))||(layout==='editor'&&isNativeEditorAreaTable(table)))return area;
   }
  }
  return call('castUnknownNativeOberonDownloadArea',download,'XDownload','Area');
 }
 function initialize(manager){
  const heap=nativeRuntimeMemoryFor(manager);if(!heap)fail('shared Oberon receiver');
  const bytes=call('getNativeOberonInitializationStackBytes',0x230);if(!(bytes instanceof Uint8Array)||bytes.length!==0x230)fail('actual0x230-byte automatic storage');
  const raw=heap.registerStackStorage(bytes),translated=heap.bytes(raw,0,256),saved=heap.bytes(raw,256,256);
  saved.fill(0);copyName(saved,'Family Room');
  try{
   use('startNativeOberonCrib',()=>createNativeAreaConstruction(world).createCrib());
   use('startNativeOberonCase',()=>createNativeCaseStartup(world,call('getNativeCaseStartupGlobalStorage')).start());
   use('startNativeOberonHart',()=>createNativeHartConstruction(world).createGlobal());
   const cursor=construct(heap,0x3cdc,p=>use('constructNativeOberonCursor',(p,f)=>constructNativeCursor(heap,p,world),p,1));
   world.global66a338=cursor;
   const cursorId=unique();use('initializeNativeOberonCursor',(a,id)=>createNativeCursorUpdate(world).initialize(a,id),world.global66a338,cursorId);
   const banners=createNativeBannerSpriteConstruction(world);
   const banner=construct(heap,0x3ec4,p=>use('constructNativeOberonBanner4b3d10',(p,f)=>banners.construct(p,f),p,1));world.global66a240=banner;
   const bannerId=unique();use('initializeNativeOberonBanner4b3f10',(a,id)=>banners.initialize(a,id),world.global66a240,bannerId);
   const utilities=createNativePetUtilitySprites(null,world);
   world.global66acf8=construct(heap,0x3c6c,p=>use('constructNativeOberonUtility',(p,f)=>utilities.construct(p,f),p,1));
   const utilityId=unique();use('initializeNativeOberonUtility',(a,id,name)=>utilities.initialize(a,id,name),world.global66acf8,utilityId,Uint8Array.of(69,109,112,116,121,0));
   function load(path){
    const download=use('loadNativeOberonArea463600',(type,p,selector)=>createNativeDownloadLoading(world,heap).load(type,p,selector),4,path,0);
    const area=use('castNativeOberonDownloadArea',castDownload,download,'XDownload','Area');
    if(!nil(area))return area;
    const state=call('getRawMemoryErrorState');state.parameter=path.slice(0,0x3ff);state.code=6;
    call('reportRawMemoryDiagnostic',0x63ac58,0x6497f0,0x2f8,6);
    throw Object.assign(Error('Native Oberon Area load failed.'),{nativeCode:state.code});
   }
   const fallback=load('\\Resource\\Area\\Family Room.env');load('\\Resource\\Area\\Adoption Center.env');world.global66a800=load('\\Resource\\Area\\Editor.env');
   const special=createNativeSpecialAreaConstruction(world);
   const screensaver=construct(heap,0xb34,p=>use('constructNativeOberonScreenSaver4b2580',(p,f)=>special.screenSaver(p,f),p,1));invoke(screensaver,0x94);
   const transitory=construct(heap,0xb08,p=>use('constructNativeOberonTransitory4ccef6',special.transitory,p));invoke(transitory,0x94);
   // Port addition: the Playpen, built after the Desktop area as Petz 4's InitOberon 4c8b70 builds it, before the custom
   // scenes load (4ce860), so the name "Playpen" is its own: 4ce860 loads no scene of a name an Area already has.
   const playpen=construct(heap,0xaf4,p=>use('constructNativeOberonPlaypen',raw=>createNativePlaypenArea(world).construct(raw),p));invoke(playpen,0x94);
   if(world.restoredRoomModule)registerRestoredAreas(world,heap);
   use('loadNativeOberonAreas4ce860',m=>createNativeOberonAreaLoading(world).load(m),manager);use('buildNativeOberonGotoMenu408db0',m=>createNativeGotoMenu(world).build(m),world.global658868);
   use('readNativeOberonAreaOption478100',(owner,key,out,n,flag)=>createNativeOptionStorage(world).read(owner,key,out,n,1,flag),world.global6658d0,"Oberon's Area",saved,256,0);
   copyName(translated,saved);use('translateNativeOberonArea47b130',translate,call('getShlGlobals'),translated);
   select(manager,fallback,saved,translated);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{initialize,select,translate,assign,request,castDownload,hostServices:{nativeApplicationInitialize4ccac0:initialize,nativeApplicationInitialize4ceb10:request}};
}
