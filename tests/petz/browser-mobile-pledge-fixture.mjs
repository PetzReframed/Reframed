import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserWindowPlatform} from '../../web/petz/browser-window-platform.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserIntroDialogPlatform} from '../../web/petz/browser-intro-dialog-platform.js';
import {createBrowserMobileLayout} from '../../web/shared/browser-mobile-layout.js';
import {createBrowserAdoptionDialogGdi} from '../../web/petz/browser-adoption-dialog-gdi.js';
import {createNativeAdoptionDialogs,initializeNativeAdoptionDialogGlobals,NATIVE_ADOPTION_DIALOGS} from '../../web/petz/native-adoption-dialogs.js';
// The pledge's pet name: a role's (tests/petz/test-pets.js).
import {ADOPTION_NAMES} from './test-pets.js';
export function createPledgeCase(raw,dib){
 const page=document.createElement('main'),viewport=document.createElement('div'),container=document.createElement('div');
 Object.assign(page.style,{padding:'16px',maxWidth:'1056px',boxSizing:'border-box',margin:'0 auto'});Object.assign(viewport.style,{position:'relative',width:'100%'});Object.assign(container.style,{position:'relative',width:'1024px',height:'768px'});viewport.append(container);page.append(viewport);document.body.replaceChildren(page);document.body.style.margin='0';
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),messages=createBrowserMessagePlatform(heap,{getCursorPosition:()=>({x:0,y:0})}),surface=createBrowserSurfacePlatform(heap),windows=createBrowserWindowPlatform(heap),resource=Uint8Array.from(raw),module={},draws=[],deletes=[],commands=[];
 const resources={findResource:()=>resource,loadResource:()=>resource,lockResource:()=>resource,freeResource:()=>true};
 const dc=surface.createDisplayContext(),source=Uint8Array.from(dib),d=new DataView(source.buffer),palette=d.getUint16(14,true)===8?(d.getUint32(32,true)||256):0;
 const importDib=(header,pixels)=>{const h=heap.registerStackStorage(header),p=heap.registerStackStorage(pixels);try{return surface.hostServices.createDIBitmap(dc,h,4,p,h,0);}finally{heap.releaseStackStorage(p);heap.releaseStackStorage(h);}};
 const importBackground=()=>importDib(source,source.slice(40+palette*4));
 // Borrowed picture belongs to the fixture, not the pledge. Its diagnostic pattern is not a pet portrait acceptance claim.
 const pw=108,ph=80,pixels=new Uint8Array(pw*ph*3);for(let y=0;y<ph;y++)for(let x=0;x<pw;x++){const i=(y*pw+x)*3;pixels[i]=x*2;pixels[i+1]=y*3;pixels[i+2]=120;}
 const petHeader=new Uint8Array(40),phv=new DataView(petHeader.buffer);phv.setUint32(0,40,true);phv.setInt32(4,pw,true);phv.setInt32(8,ph,true);phv.setUint16(12,1,true);phv.setUint16(14,24,true);const pet=importDib(petHeader,pixels);let api,result=null,error=null,background=null,hwnd=null;
 const shell={field518:module,field540:null,field29c:0,field2a0:0,field2a4:1024,field2a8:768};
 const world={...heap.hostServices,...surface.hostServices,...windows.hostServices,getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>shell,global66a338:{},global6626a8:null,
 playNativeAdoptionDialogSound:()=>1,translateNativeAdoptionPledgeLabel47b0a0:()=>1,
 getLocalTime:out=>{const v=new DataView(out.buffer,out.byteOffset,16);v.setUint16(0,2026,true);v.setUint16(2,10,true);v.setUint16(6,22,true);},
 loadNativeAdoptionPledgeBitmap43d350:(_m,id)=>{if(id!==511)throw Error('Unexpected bitmap');background=importBackground();return background;},
 closeNativeIntroDialog401ef0:(h,value)=>api.hostServices.endDialog(h,value)};
 initializeNativeAdoptionDialogGlobals(world,heap);
 const gdi=createBrowserAdoptionDialogGdi(world,{surface,document});world.nativeAdoptionDialogGdi={...gdi,
 drawBitmap(...a){draws.push({kind:'bitmap',id:a[3],source:a[0]===pet?'borrowed-pet':'original-511',rect:rect(a[1],a[3])});return gdi.drawBitmap(...a);},
 drawText(...a){draws.push({kind:'text',id:a[4],text:a[1],font:a[0]?.css??'400 11px MS Sans Serif',rect:rect(a[2],a[4])});return gdi.drawText(...a);}};
 function rect(h,id){const r=new Uint8Array(16);world.getWindowRect(world.getDlgItem(h,id),r);const v=new DataView(r.buffer);return[0,4,8,12].map(o=>v.getInt32(o,true));}
 const native=createNativeAdoptionDialogs(world);world.global659534=native.createFonts();
 for(const [key,value]of[['global658e10',ADOPTION_NAMES.adopted],['global659104','Alley Cat'],['global659424','Tester']]){world[key].set(Uint8Array.from(value+'\0',c=>c.charCodeAt(0)));}
 api=createBrowserIntroDialogPlatform(heap,{container,resourceServices:resources,messagePlatform:messages,surface,windowPlatform:windows,viewport:()=>({left:0,top:0,right:1024,bottom:768}),resolveProcedure:entry=>{const real=native.resolve(entry).procedure;return(h,m,w,l)=>{hwnd=h;if(m===0x111||m===0x10)commands.push({message:m,command:w&65535});return real(h,m,w,l);};},fallback:{...surface.hostServices,...windows.hostServices}});
 Object.assign(world,api.hostServices);world.deleteObject=handle=>{deletes.push(handle===pet?'borrowed-pet':handle===background?'original-511':'other');return surface.hostServices.deleteObject(handle);};
 const layout=createBrowserMobileLayout({page,viewport,workspace:container});
 api.hostServices.dialogBoxParamA(module,164,null,NATIVE_ADOPTION_DIALOGS.certificate,pet).then(v=>{result=v;},e=>{error=String(e?.stack??e);});
 function geometry(){const r=heap.registerStackStorage(new Uint8Array(16));try{const read=(name,h)=>{world[name](h,r);const v=new DataView(r.buffer,r.byteOffset,16);return[0,4,8,12].map(o=>v.getInt32(o,true));};return{window:read('getWindowRect',hwnd),client:read('getClientRect',hwnd),controls:[1118,1119,1120,1121,1122,1123,1204,1124,1125,1205,1,2].map(id=>{const h=world.getDlgItem(hwnd,id);return{id,window:read('getWindowRect',h),client:read('getClientRect',h)};})};}finally{heap.releaseStackStorage(r);}}
 return{draws,commands,geometry,status(){return{result,error,deletes:[...deletes],backgroundCleared:world.global6590f4===null,pet:surface.describeBitmap(pet),dialogs:api.diagnostics(),stack:heap.stackDiagnostics(),heap:heap.diagnostics(),surface:surface.diagnostics(),display:surface.displayDiagnostics()};},dispose(){if(result===null&&!error)throw Error('Close the native pledge before disposal');native.destroyFonts(world.global659534);world.global659534=null;surface.hostServices.deleteObject(pet);surface.hostServices.deleteDC(dc);layout.dispose();messages.dispose();page.remove();return{dialogs:api.diagnostics(),stack:heap.stackDiagnostics(),heap:heap.diagnostics(),surface:surface.diagnostics(),display:surface.displayDiagnostics()};}};
}
