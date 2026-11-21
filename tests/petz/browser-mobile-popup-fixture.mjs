import {createBrowserNativePopupPlatform} from '/web/petz/browser-native-popup-platform.js';
import {createBrowserMobileLayout} from '/web/shared/browser-mobile-layout.js';
export function createCase(){
 document.body.replaceChildren();document.body.style.margin='0';
 const page=document.createElement('main'),viewport=document.createElement('div'),workspace=document.createElement('div');
 Object.assign(page.style,{boxSizing:'border-box',width:'100%'});Object.assign(viewport.style,{width:'100%',position:'relative'});Object.assign(workspace.style,{position:'relative',width:'1024px',height:'768px',background:'#eee'});
 document.body.append(page);page.append(viewport);viewport.append(workspace);
 const labels=["Blinky", "Calypso", "Circus", "Country", "Dance", "Happy", "Leopardy", "LoveAccordian", "LovePiano", "LoveStrings", "Lullaby", "Patio", "Plinky", "Pop", "Rap", "Rock", "Spy", "TYenchbx_jingle", "TYhbox_tune"],rows=labels.map((text,i)=>({id:57344+i,text,type:0,state:i===0?8:0,children:null})),sent=[],posted=[],shell={field540:'window',flag554:0};
 const world={getShlGlobals:()=>shell,postMessageA:(...a)=>posted.push(a)};
 const api=createBrowserNativePopupPlatform(world,{container:workspace,resources:{menuItems:()=>rows},sendMessage:(...a)=>{sent.push(a);if(a[1]===0x11f&&a[2]===0xffff0000)shell.flag554=0;}});
 const layout=createBrowserMobileLayout({page,viewport,workspace});let original=null;
 function open(){shell.flag554=1;api.hostServices.trackPopupMenu('tracks',0,20,20,0,'window',0);original=workspace.querySelector('[role=menu]');layout.refresh();}
 function state(){const p=workspace.querySelector('[role=menu]'),rect=e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height};};return{open:api.diagnostics().open,same:p===original,posted:posted.slice(),sent:sent.slice(),hold:shell.flag554,panel:p?{...rect(p),scroll:p.scrollTop,max:p.scrollHeight-p.clientHeight}:null,rows:p?[...p.querySelectorAll('button')].map(e=>({id:+e.dataset.commandId,text:e.textContent,font:parseFloat(getComputedStyle(e).fontSize),labelFonts:[...e.querySelectorAll('span')].filter(x=>x.textContent).map(x=>parseFloat(getComputedStyle(x).fontSize)),checked:e.getAttribute('aria-checked'),...rect(e)})):[]};}
 return{open,state,dispose(){api.cancel();layout.dispose();page.remove();return{open:api.diagnostics().open,panels:document.querySelectorAll('[role=menu]').length};}};
}
