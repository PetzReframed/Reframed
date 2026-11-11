// Port addition (owner choice, 2026-11-11): the camera's options while Auto Save Photos is on. The
// camera's options live in its Petz Photo dialog 135 (Format, Include Background In Photo, Auto Save
// Photos), but with Auto Save on (Shell +3e4) DoPhotoDialog 418900 saves at once and never opens it,
// and General Options no longer shows the two check boxes. So while Auto Save is on, a small tab in the
// Case's button style sits on top of the Case's camera button (button 2, rectangle +3c94) and follows
// the Case. Pressing it asks for a photo exactly as the camera button and Space do (DlgGlobals +29,
// the type +38 = 0), marked to open the Petz Photo dialog instead of auto-saving
// (native-photo-dialog.js); there the player can turn Auto Save off (Save keeps it), change Format or
// the background, and save or cancel the photo. With Auto Save off the tab is gone: the camera button
// opens the dialog itself.
// It exists only while a Case runs input: each Case input (native-case-phases.js) notes the Case, and
// the end of each world update (native-world-update.js) places the tab over that Case's camera, or
// hides it when no Case ran input or Auto Save is off. Placement goes to overlay(record) with the Case
// actor, as the Case search's does (browser-case-search.js), so it moves with the Case as presented and
// sits at stack level 0 in the game client, under every window. The button keeps the pointer from the
// game (browser-application-client-input.js leaves buttons alone). On a phone-sized page
// (browser-mobile-layout.js) the button grows upward into a 44-pixel target with the tab at its foot.
// Deployment key photo.options: hidden or disabled, there is no tab (the original behaviour).
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createUiAvailability} from './ui-availability.js';
export const BROWSER_CAMERA_OPTIONS_CONTROL='photo.options';
export const BROWSER_CAMERA_OPTIONS_TAB=9;
export function createNativeCameraOptions(world,{place=()=>{},hide=()=>{}}={}){
 let case_=null,at=null;
 const autoSave=()=>{const shell=world.getShlGlobals?.();return Boolean(shell&&nativeRuntimeMemoryFor(shell).bytes(shell,0x3e4,1)[0]);};
 function input(actor){case_=actor;}
 function endUpdate(){
  const actor=case_;case_=null;
  if(!actor||!autoSave()){if(at){at=null;hide();}return;}
  const b=nativeRuntimeMemoryFor(actor).bytes(actor,0x3c94,16),d=new DataView(b.buffer,b.byteOffset,16),rect=[0,4,8,12].map(o=>d.getInt32(o,true));
  if(at&&at.actor===actor&&at.rect.every((v,i)=>v===rect[i]))return;at={actor,rect};place(rect,actor);
 }
 // The tab's press: a photo request (DlgGlobals +29, as 402fb0 and the Space bar set it) that opens the dialog.
 function request(){const d=world.getNativeApplicationGlobals();world.browserPhotoDialogRequested=true;d.field38=0;d.flag29=1;}
 return{input,endUpdate,request};
}
const BLUE='#0b609e',EDGE='1px solid #58c2f3',DOTS=['0px 0px #fff','4px 0px #fff','8px 0px #fff','1px 1px #0d2f3f','5px 1px #0d2f3f','9px 1px #0d2f3f'].join(',');
export function createBrowserCameraOptions(world,{uiConfiguration={},client,overlay,i18n}){
 const policy=createUiAvailability(uiConfiguration);if(!policy.allowed(BROWSER_CAMERA_OPTIONS_CONTROL))return null;
 let root=null,tab=null,seq=0,x=0,y=0,width=-1;
 function build(){
  const host=client();if(!host)return false;const doc=host.ownerDocument,label=i18n.t('photo.options');
  root=doc.createElement('div');root.dataset.cameraOptions='true';Object.assign(root.style,{position:'absolute',zIndex:'0',width:'0',height:'0',pointerEvents:'none'});
  const button=doc.createElement('button'),dots=doc.createElement('span');button.type='button';button.dataset.cameraOptionsButton='true';button.setAttribute('aria-label',label);button.title=label;tab=doc.createElement('span');
  // The button is exactly the tab; a phone-sized page pads it into a larger target (browser-mobile-layout.js).
  Object.assign(button.style,{position:'absolute',left:'0',bottom:'0',display:'block',margin:'0',padding:'0',border:'0',background:'transparent',outline:'none',pointerEvents:'auto'});
  Object.assign(tab.style,{position:'relative',display:'block',width:'0',height:`${BROWSER_CAMERA_OPTIONS_TAB}px`,boxSizing:'border-box',background:BLUE,borderTop:EDGE,borderLeft:EDGE,pointerEvents:'none'});
  Object.assign(dots.style,{position:'absolute',left:'50%',top:'3px',width:'1px',height:'1px',marginLeft:'-5px',boxShadow:DOTS,pointerEvents:'none'});
  button.addEventListener('click',()=>options.request());tab.appendChild(dots);button.appendChild(tab);root.appendChild(button);root.hidden=true;host.appendChild(root);return true;
 }
 const options=createNativeCameraOptions(world,{
  // Flush on top of the camera button, as wide as it.
  place(rect,actor){if(!root&&!build())return;x=rect[0];y=rect[1];const w=rect[2]-rect[0];if(w!==width){width=w;tab.style.width=`${w}px`;}overlay({seq:++seq,element:root,x,y,hidden:false,actor,styles:[]});},
  hide(){if(root)overlay({seq:++seq,element:root,x,y,hidden:true,actor:null,styles:[]});},
 });
 world.nativeCameraOptions=options;return options;
}
