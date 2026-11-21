import {createBrowserNativePopupPlatform} from '/web/petz/browser-native-popup-platform.js';
import {createBrowserMobileLayout} from '/web/shared/browser-mobile-layout.js';
import {createNativeApplicationUiResources} from '/web/petz/native-application-ui-resources.js';
export async function createCase(){
 const data=await(await fetch('/paint-source.json')).json(),module={},resources=await createNativeApplicationUiResources({module,payload:data.ui}),menu=resources.hostServices.createPopupMenu();
 // The original Paint Can popup uses these fourteen MENUITEMINFO rows (native-paint-can.js).
 for(let i=0;i<14;i++){const bytes=new Uint8Array(44),d=new DataView(bytes.buffer);for(const[o,v]of[[0,44],[4,0x13],[8,0x100],[16,100+i]])d.setUint32(o,v,true);if(!resources.hostServices.insertMenuItemA(menu,i,1,bytes))throw Error('Original paint row rejected');}
 document.body.replaceChildren();document.body.style.margin='0';
 const page=document.createElement('main'),viewport=document.createElement('div'),workspace=document.createElement('div');Object.assign(page.style,{boxSizing:'border-box',width:'100%'});Object.assign(viewport.style,{width:'100%',position:'relative'});Object.assign(workspace.style,{position:'relative',width:'1024px',height:'768px',background:'#eee'});document.body.append(page);page.append(viewport);viewport.append(workspace);
 const commands=[],sent=[],shell={field540:'window',flag554:0},palette=Uint8Array.from(data.palette),world={getShlGlobals:()=>shell,global662cd8:palette,global6587ec:0,global6587ed:0,getCapture:()=>null,releaseCapture(){}};
 const api=createBrowserNativePopupPlatform(world,{container:workspace,resources,sendMessage:(...args)=>{sent.push(args);if(args[1]===0x111)commands.push(args);}}),layout=createBrowserMobileLayout({page,viewport,workspace});let original=null;
 function open(){shell.flag554=1;api.hostServices.showNativeBrowserPopup407cc0({},menu,0,20,20,0,'window',0);original=workspace.querySelector('[role=menu]');layout.refresh();}
 const rect=e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height};};
 function state(){const p=workspace.querySelector('[role=menu]');return{open:api.diagnostics().open,same:p===original,posted:commands.slice(),sent:sent.slice(),hold:shell.flag554,panel:p?{...rect(p),scroll:p.scrollTop,max:p.scrollHeight-p.clientHeight}:null,rows:p?[...p.querySelectorAll('button')].map(e=>{const swatch=e.querySelector('span');return{id:+e.dataset.commandId,paintColor:+e.dataset.paintColor,text:e.getAttribute('aria-label'),font:parseFloat(getComputedStyle(e).fontSize),labelFonts:[],swatch:rect(swatch),colors:[...swatch.style.background.matchAll(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/g)].map(m=>m.slice(1).map(Number)),...rect(e)};}):[]};}
 return{open,state,dispose(){api.cancel();layout.dispose();resources.hostServices.destroyMenu(menu);page.remove();return{open:api.diagnostics().open,panels:document.querySelectorAll('[role=menu]').length,menus:resources.diagnostics().menus};}};
}
