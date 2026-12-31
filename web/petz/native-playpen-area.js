import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAreaStorage,createNativeAreaConstruction,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativeHostSavedObjects} from './native-host-saved-objects.js';
import {createNativeAreaActivation} from './native-area-activation.js';
import {createNativeAreaSavedPets} from './native-area-saved-pets.js';
import {createNativeAreaRestoredPets} from './native-area-restored-pets.js';
import {createNativeApplicationSceneWindow} from './native-application-scene-window.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {createNativeWorldBackdrop} from './native-world-backdrop.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {NATIVE_PLAYPEN_AREA_TABLES as T,NATIVE_PLAYPEN_NAME,isNativePlaypenAreaTable} from './native-playpen-area-tables.js';

const text=b=>{const n=b.indexOf(0);if(n<0)throw Error('Native Playpen requires terminated ANSI text.');return String.fromCharCode(...b.subarray(0,n));};

// The current Area's +fc (UsesBackground) and +9c (LoadBackground). The editor's
// Test Pen shares the table but keeps its own solid backdrop.
export function reloadNativePlaypenWallpaper(world,changed){
 const area=world.global66a820;
 if(!isNativePlaypenAreaTable(area?.field0)||area.field32a&&text(area.field32a)!==NATIVE_PLAYPEN_NAME||!invokeNativePlaypenArea(world,area,0xfc))return;
 if(changed&&!changed(text(world.getNativeRuntimeMemory().bytes(world.getShlGlobals(),0x3f4,0x104))+'.bmp'))return;
 if(world.loadNativePlaypenBackground4ae1b0===undefined)invokeNativePlaypenArea(world,area,0x9c);
 else world.loadNativePlaypenBackground4ae1b0(area);
}

// The Playpen (port addition, docs petz/world/playpen.md): Petz 4's Area_Playpen (constructor 4ac720, 0x6a4 bytes
// there), rebuilt in Petz 5's Area slot layout. It is a base Area with the slots Area_Playpen overrides:
// - +30 RealInitArea (4ac8a0): the name "Playpen", then the base Area's 4ad790, which registers it with Oberon and
//   loads the toys kept under its name.
// - +78/+7c RealGoToArea/RealExitArea (4ac920/4aca00): the base Area's 4aefd0/4af3c0. The Windows un-zoom around them
//   does not apply in the browser; setNativePlaypenStage(active) sizes the stage to the page instead.
// - +9c LoadBackground: Petz 5's own Area::LoadBackground 4ae1b0, reached because +fc (UsesBackground) answers true.
// - +a4 DoPhysics: 2D physics (the sprite's +2c4, as in Petz 4's 4accf0), answered in native-alpo-physics-area.js.
// - +4c GetMaxWindowSize (4acac0, the same body as Area_Transitory 4b1f70) and +60 AdjustMaximizedOrigin (4acb30).
// - +ec GetHasClimbableWalls answers false (native-area-permissions.js): Petz 4's cats climb the Playpen's edges, a
//   later stage.
// Left out: MoveMyWindow/ShowMyWindow/HandleWindozMessage with "Playpen's AreaRect" (the window place it keeps), and
// the About text (string 7860). Every other slot is the base Area's.
export function createNativePlaypenArea(world){
 const fail=n=>{throw Error(`Native Playpen requires ${n}.`);},nil=x=>x===null||x===0||x===undefined;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 const links=createNativeReferenceLink(world);
 // Area_Playpen::Area_Playpen 4ac720 with Petz 5's Area constructor: the XSmartObject head and vbtable first, then the
 // base body, then the Playpen's own tables. A native failure of the base body leaves the head unlinked.
 function construct(raw){
  const heap=nativeRuntimeMemoryFor(raw);if(!heap)fail('shared allocation');
  const area=createNativeAreaStorage(heap,raw,'area'),head=area.fieldae8;
  area.field4=T.vbtable;head.field8=head;head.field4=head;head.field0=NATIVE_AREA_TABLES.linkHead;
  try{use('constructNativePlaypenAreaBase',(a,flag)=>createNativeAreaConstruction(world).construct(a,flag),area,0);}
  catch(error){if(Number.isInteger(error?.nativeCode)){head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(head);}throw error;}
  area.field0=T.root;head.field0=T.head;return area;
 }
 // RealInitArea's base body asks the Host and the Area for what their own classes answer: the Playpen's are the base
 // Area's (an Area Host, OnceOnly 519180 RET, the Host options, +f4 RET and +c Host::LoadToyz 4c15d0).
 const services={
  castNativeHost(actor,host,type){if(isNativePlaypenAreaTable(host.field0)&&host===actor)return type==='Area'?host:null;return call('castNativeHost',actor,host,type);},
  setNativeHostOnceOnly(actor,host,value,explicit,table){if(isNativePlaypenAreaTable(table))return;return call('setNativeHostOnceOnly',actor,host,value,explicit,table);},
  initNativeHostOptions(actor,host){if(isNativePlaypenAreaTable(host.field0))return createNativeHostInitialization(actor,scoped).initOptions(host);return call('initNativeHostOptions',actor,host);},
  initializeNativeAreaVirtual(area,slot){if(isNativePlaypenAreaTable(area.field0)){if(slot===0xf4)return;if(slot===0xc)return createNativeHostSavedObjects(world).load(area);}return call('initializeNativeAreaVirtual',area,slot);},
 };
 const scoped=new Proxy(world,{get(target,key){if(services[key])return services[key];const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(world):value;}});
 function initialize(area){area.field32a.set(ansi(NATIVE_PLAYPEN_NAME));return createNativeAreaConstruction(scoped).initialize(area);}
 // Area::LoadBackground 4ae1b0 with +fc true: a local Petz5Filmstrip (434980, no library list) loads
 // \Resource\Wallpaper\<Shell +3f4>.bmp (4361b0, not compressed, both flags set) and XStage::LoadTilePort 48df40 copies it
 // into the stage's tile port, which the frame drawing repeats over the whole window (48e040). The typed catch 4ae253
 // clears the error (6696c0 into 6696c4), loads bitmap 508 instead and makes +3f4 "Logo" (string 0x1b5a). Port
 // deviation: bitmap 508 is not in the application's resources, so the catch loads \Resource\Wallpaper\Logo.bmp, which
 // is that bitmap with a file header.
 function loadBackground(){
  const shell=call('getShlGlobals'),stage=world.global668e30,heap=nativeRuntimeMemoryFor(shell);if(!heap||nativeRuntimeMemoryFor(stage)!==heap)fail('the Shell and the stage in the runtime heap');
  const raw=call('allocateNativePetConstruction',0x150);
  if(nil(raw)){const e=call('getRawMemoryErrorState');e.parameter='336';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Playpen filmstrip allocation failed.'),{nativeCode:e.code});}
  heap.bytes(raw).fill(0);
  const bitmaps=createNativeTextureBitmap(world),load=(film,path)=>use('loadNativeAreaBitmap4361b0',(b,p,c,s,t)=>bitmaps.load(b,p,c,s,t),film,ansi(path),0,1,1);let film=null;
  try{
   film=use('constructNativeAreaBitmap434980',(p,libraries)=>bitmaps.construct(p,libraries),raw,null);
   const name=heap.bytes(shell,0x3f4,0x104);
   // A disabled wallpaper is still installed. Show Logo without replacing the saved choice.
   const file=text(name)+'.bmp',shown=world.nativeContentSwitch?.has('wallpapers',file)?'Logo.bmp':file;
   try{load(film,'\\Resource\\Wallpaper\\'+shown);}
   catch(error){
    if(!Number.isInteger(error?.nativeCode))throw error;
    world.global6696c4=world.global6696c0;world.global6696c0=0;
    load(film,'\\Resource\\Wallpaper\\Logo.bmp');
    use('loadNativeShellString441950',(module,id,out,size)=>createNativeLoadStringA(world).loadStringA(module,id,out,size),shell.field518,0x1b5a,name,0x104);
   }
   use('setNativeAreaMediaBackdrop48df40',(s,b)=>createNativeWorldBackdrop(world).set(s,b),stage,film);
   const done=film;film=null;bitmaps.destroy(done,0);call('freeNativePetConstruction',raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(film)bitmaps.destroy(film,0);call('freeNativePetConstruction',raw);}throw error;}
 }
 return{construct,initialize,loadBackground};
}
// The Playpen's stage, sized to the page as the Playpen is entered and put back to the room size as it is left (as the
// Desktop does through resizeFullscreenStage): browser-native-stage.js. Without that host service the room size stays.
const stage=(world,active)=>{if(typeof world.setNativePlaypenStage==='function')world.setNativePlaypenStage(active);};
// The Playpen's virtual slots (the table above); a slot it does not answer is an explicit failure.
export function invokeNativePlaypenArea(world,area,slot,...args){
 const shell=()=>world.getShlGlobals(),activation=()=>createNativeAreaActivation(world);
 const enter=area=>world.enterNativeArea4aefd0===undefined?activation().enter(area):world.enterNativeArea4aefd0(area);
 const exit=area=>world.exitNativeArea4af3c0===undefined?activation().exit(area):world.exitNativeArea4af3c0(area);
 switch(slot){
  case 0x94:return invokeNativePlaypenArea(world,area,0x30); //Area::InitArea: the live +30
  case 0x30:return createNativePlaypenArea(world).initialize(area);
  case 0x70:return invokeNativePlaypenArea(world,area,0x78); //GoToArea 4ad4b0 and ExitArea 4ad4c0 call the live +78/+7c
  case 0x74:return invokeNativePlaypenArea(world,area,0x7c);
  // The base entry ends in FixSpritesOffscreen (4ce3a0), which holds the toys kept here and the pets brought along to
  // the client of the stage just applied, as a resize does (docs petz/world/playpen.md#a-smaller-playpen): a page
  // smaller than at the last visit, or at the Close before a start here, leaves no toy or pet out of view.
  case 0x78:stage(world,true);world.nativePlaypenResize=true;try{enter(area);}finally{world.nativePlaypenResize=false;}return;
  case 0x7c:exit(area);stage(world,false);return;
  case 0x54:return 2; //the room mode Shell +274 takes, as the base Area's
  case 0x3c:case 0x40:return 1; //the Case and the pets come along (MoveCase, MovePetz)
  case 0x44:{const s=shell();return Number(s!==null&&Boolean(s.flag2c));}
  case 0x58:case 0x8c:case 0x90:return; //MoveMyWindow (its window place is left out), and the base Area's InitTemp/KillTemp RETs
  case 0x5c:return activation().distribute(area);
  case 0x80:return createNativeAreaSavedPets(world).save(area); //HidePetz
  case 0x84:return createNativeAreaRestoredPets(world).restore(area); //MovePetz
  case 0x9c:return createNativePlaypenArea(world).loadBackground();
  case 0xfc:return 1; //UsesBackground (Petz 4's +40)
  case 0x108:return createNativeApplicationSceneWindow(world).invoke(area,slot); //the base Area's ShowWind 4ae970
  case 0x48:{const [width,height]=args,s=shell();invokeNativePlaypenArea(world,area,0x50,width,height); //GetMinWindowSize 4ae660
   width.field0=Math.min(width.field0,(s.field2a4-s.field29c)|0);height.field0=Math.min(height.field0,(s.field2a8-s.field2a0)|0);return;}
  case 0x50:{const [width,height]=args;width.field0=560;height.field0=440;return;} //GetMinWindowSizeAbsolute, as the base Area's
  case 0x4c:{const [width,height]=args,s=shell(),w=(s.field2a4-s.field29c)|0,h=(s.field2a8-s.field2a0)|0; //GetMaxWindowSize 4acac0: the work area
   if(w<=width.field0)width.field0=w;if(!(height.field0<h))height.field0=h;return;}
  case 0x60:{const [x,y]=args,s=shell();x.field0=s.field29c;y.field0=s.field2a0;return;} //AdjustMaximizedOrigin 4acb30: the work area's corner
  default:throw Error('Unknown Playpen Area slot +'+slot.toString(16));
 }
}
