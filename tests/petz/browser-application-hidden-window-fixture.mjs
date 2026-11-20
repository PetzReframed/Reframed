import {createNativeApplicationInterfaceConstruction} from '../../web/petz/native-application-interface-construction.js';
import {createBrowserApplicationUiBitmapPlatform} from '../../web/petz/browser-application-ui-bitmap-platform.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserPalettePlatform,readBrowserSystemColors} from '../../web/shared/browser-palette-platform.js';
import {createNativeApplicationMainWindow} from '../../web/petz/native-application-main-window.js';
import {createNativeApplicationUiResources} from '../../web/petz/native-application-ui-resources.js';
import {createBrowserApplicationMenuPlatform} from '../../web/shared/browser-application-menu-platform.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeApplicationConstruction} from '../../web/petz/native-application-construction.js';
import {createNativeShellStorage,createNativeShellOptionsStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeOberonStorage,bindNativeOberonGlobals,createNativeOberonConstruction} from '../../web/petz/native-oberon-construction.js';
import {createNativeApplicationIconResources} from '../../web/petz/native-application-icon-resources.js';
import {createBrowserCursorPlatform} from '../../web/petz/browser-cursor-platform.js';
import {createBrowserWindowPlatform} from '../../web/petz/browser-window-platform.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserApplicationWindowPlatform} from '../../web/petz/browser-application-window-platform.js';
import {createNativeApplicationHiddenWindow,NATIVE_APPLICATION_WINDOW_PROC} from '../../web/petz/native-application-hidden-window.js';
import {createNativeApplicationWindowProcedure} from '../../web/petz/native-application-window-procedure.js';
import {createNativeApplicationMessages} from '../../web/petz/native-application-messages.js';
import {createNativeApplicationCaseMessages} from '../../web/petz/native-application-case-messages.js';
import {createNativeSoundPause} from '../../web/petz/native-sound-pause.js';
// Reaches405f20 through the real402390/403590/4ce4b0/48c830 bodies. Shell and
// options are supplied shared pre-Shell-init state; this is not full402570.
export async function createApplicationHiddenWindowCase(payload,container,uiPayload=null){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),module={},shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764))),options=createNativeShellOptionsStorage(heap.registerStaticStorage(new Uint8Array(0x18c))),soundGlobals={field662058:null},world={...heap.hostServices,global66ab54:null,getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>options,getNativeSoundMixerGlobals:()=>soundGlobals,getNativeApplicationMessageStackBytes:n=>new Uint8Array(n),getNativeApplicationCaseMessageStackBytes:n=>new Uint8Array(n)};
 world.getPettingScene=()=>world.global66ab54;const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));bindNativeOberonGlobals(world,manager);createNativeOberonConstruction(world).construct(manager);
 const app=createNativeApplicationConstruction(world).construct(heap.registerStaticStorage(new Uint8Array(0x48)));world.global6587c0=app;world.global663500=null;world.nativeApplicationDiagnostic=()=>{};shell.field518=module;options.field34=99;
 const icons=await createNativeApplicationIconResources({payload,module}),cursor=createBrowserCursorPlatform(container),messages=createBrowserMessagePlatform(heap,{getCursorPosition:()=>({x:0,y:0})}),placement=createBrowserWindowPlatform(heap),events=[];
 const ui=uiPayload?await createNativeApplicationUiResources({payload:uiPayload,module}):null;let windows;const menus=ui?createBrowserApplicationMenuPlatform(ui,{sendMessage:(...a)=>windows.sendMessage(...a)}):null;const wndproc=createNativeApplicationWindowProcedure(world);windows=createBrowserApplicationWindowPlatform(heap,{container,messagePlatform:messages,windowPlatform:placement,viewport:()=>({left:0,top:0,right:800,bottom:600}),menuPlatform:menus,resolveProcedure:p=>{if(p!==NATIVE_APPLICATION_WINDOW_PROC)throw Error('Unexpected procedure');return(...args)=>{events.push(args[1]);return wndproc.dispatch(...args);};}});
 Object.assign(world,icons.hostServices,cursor.hostServices,placement.hostServices,windows.hostServices,createNativeApplicationMessages(world).hostServices,createNativeApplicationCaseMessages(world).hostServices,createNativeSoundPause(world).hostServices);
 createNativeApplicationHiddenWindow(world).initialize(app);
 if(!app.field3c||options.field34!==0||heap.stackDiagnostics().frames!==0||manager.field38!==0)throw Error('Original hidden creation state differs');
 if(JSON.stringify(events)!==JSON.stringify([0x81,0x83,1,5,3]))throw Error('Native creation message order differs');
 const element=container.lastElementChild;if(getComputedStyle(element).display!=='none'||!world.isWindow(app.field3c))throw Error('Missing owned hidden window');
 let main=null;if(ui){shell.field538=ui.hostServices.loadMenuA(module,120);shell.field278=2;world.getNativeApplicationMainWindowStackBytes=n=>new Uint8Array(n);createNativeApplicationMainWindow(world).initialize(app);const mainHandle=shell.field544;placement.hostServices.showWindow(mainHandle,1);const client=windows.clientElement(mainHandle),r={},point={x:0,y:0};world.getClientRect(mainHandle,r);world.clientToScreen(mainHandle,point);const cr=client.getBoundingClientRect(),wr=client.parentElement.getBoundingClientRect();if(cr.width!==r.right||cr.height!==r.bottom||cr.left-wr.left!==point.x||cr.top-wr.top!==point.y)throw Error('Native client geometry differs from actual DOM');if(client.parentElement.getAttribute('aria-hidden')!=='false')throw Error('Visible native window hidden from accessibility tree');const labels=[...client.parentElement.querySelectorAll('[role=menubar] > button')].map(b=>b.textContent);if(JSON.stringify(labels)!==JSON.stringify(['File','Options','Web','Help']))throw Error('Original menu missing');main={width:cr.width,height:cr.height,labels,caption:client.parentElement.querySelector('span').textContent};}
 let interfaceBitmaps=null;if(ui){const surface=createBrowserSurfacePlatform(heap),colors=createBrowserPalettePlatform({surface,systemColors:readBrowserSystemColors(document)}),bitmap=createBrowserApplicationUiBitmapPlatform(heap,surface,ui);Object.assign(world,surface.hostServices,colors.hostServices,bitmap.hostServices);const object=createNativeApplicationInterfaceConstruction(world).construct(heap.hostServices.allocateNativePetConstruction(0x84),module);interfaceBitmaps=[surface.describeBitmap(object.field10),surface.describeBitmap(object.field14)];if(interfaceBitmaps[0].width!==256||interfaceBitmaps[1].width!==115||interfaceBitmaps.some(b=>b.bitsPerPixel!==1))throw Error('Original interface monochrome ownership differs');}
 const result={main,interfaceBitmaps,messages:events,windows:windows.diagnostics().windows,classes:windows.diagnostics().classes,stackFrames:heap.stackDiagnostics().frames,noticeAllocation:heap.bytes(app.field20).length};icons.dispose();messages.dispose();return result;
}
