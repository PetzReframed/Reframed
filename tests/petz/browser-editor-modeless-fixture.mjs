import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeApplicationUiResources} from '../../web/petz/native-application-ui-resources.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserWindowPlatform} from '../../web/petz/browser-window-platform.js';
import {createBrowserApplicationMenuPlatform} from '../../web/shared/browser-application-menu-platform.js';
import {createBrowserIntroDialogPlatform} from '../../web/petz/browser-intro-dialog-platform.js';
import {createNativeEditorPage} from '../../web/petz/native-editor-page.js';

// Original templates, menu and recovered ShowPage; the callback is deliberately
// a platform probe, not a substitute for the Editor's native message handlers.
export async function createEditorModelessBrowserCase(payload){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),module={},resources=await createNativeApplicationUiResources({module,payload,memory:heap});
 const owner=document.createElement('div'),mainButton=document.createElement('button'),container=document.createElement('div');owner.id='main-owner';mainButton.textContent='Game input';mainButton.id='main-input';owner.append(mainButton);document.body.append(owner,container);let mainClicks=0;mainButton.addEventListener('click',()=>mainClicks++);
 const parent={},messages=createBrowserMessagePlatform(heap,{getCursorPosition:()=>({x:0,y:0})}),surface=createBrowserSurfacePlatform(heap),windows=createBrowserWindowPlatform(heap),world={...heap.hostServices};
 const raw=world.allocateNativePetConstruction(0xfb0),v=createNativeHeapRecordViews(heap,raw),area=v.record(0,0xfb0);for(const at of[0xdbc,0xf60,0xfac])v.pointers.add(at);area.fielddbc=heap.registerStaticStorage(new Uint8Array([0]));area.fieldfac=heap.registerStaticStorage(new TextEncoder().encode('Editor platform probe\0'));
 const events=[],entry=0x10017010,modalEntry={},destroyInitEntry={};let activeModal=null,pendingModal=null,phase='idle',destroyMessage=0x110,destroyMessages=[];
 const menus=createBrowserApplicationMenuPlatform(resources,{sendMessage:(...args)=>world.sendMessageA(...args)});
 function procedure(h,m,wp,lp){const node=platform.element(h);if([0x30,0x110,2,130,15,0x111,0x211,0x116,0x117,0x212].includes(m))events.push({message:m,children:!!world.getDlgItem(h,10001),visible:windows.hostServices.isWindowVisible(h),published:heap.readPointer(area,0xf60)===h,phase,wp});
  if(m===0x116){world.checkMenuItem(wp,20052,8);world.checkMenuItem(wp,20053,0);}
  if(m===0x110){if(world.checkDlgButton(h,1270,0)!==0)throw Error('Absent checkbox must return zero');world.sendDlgItemMessageA(h,heap.readPointer(area,0xf60)?1376:1379,0x143,0,'First scene');world.sendDlgItemMessageA(h,heap.readPointer(area,0xf60)?1376:1379,0x143,0,'Second scene');const id=heap.readPointer(area,0xf60)?1376:1379;if(world.sendDlgItemMessageA(h,id,0x147,0,0)!==-1)throw Error('CB_ADDSTRING changed selection');world.sendDlgItemMessageA(h,id,0x14e,0,0);return 1;}
  if(m===15){if(heap.readPointer(area,0xf60)!==h)throw Error('Paint ran before ShowPage published HWND');const ps=heap.registerStackStorage(new Uint8Array(64));world.beginPaint(h,ps);world.endPaint(h,ps);heap.releaseStackStorage(ps);}
  if(m===2){if(!node||!world.getDlgItem(h,10001))throw Error('WM_DESTROY needs live children');}
  if(m===130&&world.getDlgItem(h,10001))throw Error('WM_NCDESTROY must follow child retirement');
  return 0;
 }
 const platform=createBrowserIntroDialogPlatform(heap,{container,resourceServices:{...resources.resourceSource.hostServices,...resources.hostServices},messagePlatform:messages,surface,windowPlatform:windows,menuPlatform:menus,viewport:()=>({left:0,top:0,right:1024,bottom:768}),resolveWindowElement:h=>h===parent?owner:null,
  resolveProcedure:p=>p===entry?procedure:p===destroyInitEntry?(h,m)=>{destroyMessages.push(m);if(m===destroyMessage)world.destroyWindow(h);return 1;}:p===modalEntry?(h,m,wp)=>{if(m===0x110)activeModal=h;if(m===0x111&&wp===1)world.endDialog(h,1);return 0;}:null});
 Object.assign(world,resources.hostServices,platform.hostServices,{getShlGlobals:()=>({field518:module,field544:parent,field290:1024,field294:768}),getNativeEditorPageStackBytes:(_a,n)=>new Uint8Array(n)});
 const page=createNativeEditorPage(world);
 function show(index){phase='show'+index;page.show(area,index);phase='idle';return snapshot();}
 function snapshot(){return{mainClicks,ownerInert:owner.inert,dialogs:platform.diagnostics(),stack:heap.stackDiagnostics(),events:events.slice(),menus:resources.diagnostics()};}
 function modal(){pendingModal=world.dialogBoxParamA(module,188,heap.readPointer(area,0xf60),modalEntry,0);return{ownerInert:platform.element(heap.readPointer(area,0xf60)).inert,mainInert:owner.inert};}
 async function closeModal(){world.endDialog(activeModal,1);await pendingModal;return snapshot();}
 function destructionDuringInit(message=0x110){destroyMessage=message;destroyMessages=[];const baseline=platform.diagnostics(),h=world.createDialogParamA(module,252,parent,destroyInitEntry,0);return{nullHandle:h===null,before:baseline,after:platform.diagnostics(),messages:destroyMessages};}
 function close(){phase='close';page.show(area,22);phase='idle';return snapshot();}
 function finish(){close();world.freeNativePetConstruction(raw);messages.dispose();owner.remove();container.remove();return{...snapshot(),heap:heap.diagnostics(),display:surface.displayDiagnostics()};}
 return{show,snapshot,modal,closeModal,destructionDuringInit,close,finish};
}
