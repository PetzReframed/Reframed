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
// The tab is part of the game picture: when the game darkens its picture (the brightness level 43e770
// applies at frame publication, the room's day and night fade), the tab gets the same level with that
// frame, as the Case search does (browser-case-search.js). The photo is the game's own surface, never
// the page, so the tab and its shade are not in it.
// Deployment key photo.options: hidden or disabled, there is no tab (the original behaviour).
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createUiAvailability} from './ui-availability.js';
import {nativeSurfaceBrightnessIndex} from './native-surface-brightness.js';
import {browserSurfaceShade} from './browser-case-search.js';
export const BROWSER_CAMERA_OPTIONS_CONTROL='photo.options';
export const BROWSER_CAMERA_OPTIONS_TAB=9;
export function createNativeCameraOptions(world,{place=()=>{},hide=()=>{},shade=()=>{}}={}){
 let case_=null,at=null,level=8;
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
 // Frame publication: the brightness level (renderer +b8, raw float bits) 43e770 has just applied to the game picture.
 function setShade(bits){const index=nativeSurfaceBrightnessIndex(bits);if(index>=0&&index!==level){level=index;shade(index);}}
 return{input,endUpdate,request,shade:setShade,level:()=>level};
}
const BLUE='#0b609e',EDGE='1px solid #58c2f3',DOTS=['0px 0px #fff','4px 0px #fff','8px 0px #fff','1px 1px #0d2f3f','5px 1px #0d2f3f','9px 1px #0d2f3f'].join(',');
export function createBrowserCameraOptions(world,{uiConfiguration={},client,overlay,i18n}){
 const policy=createUiAvailability(uiConfiguration);if(!policy.allowed(BROWSER_CAMERA_OPTIONS_CONTROL))return null;
 let root=null,tab=null,seq=0,x=0,y=0,width=-1,applied='',placed=null;const filterFor=browserSurfaceShade(()=>root,'camera');
 function shadeStyles(){const f=filterFor(options.level());if(f===applied)return[];applied=f;return[[tab,'filter',f]];}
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
  place(rect,actor){if(!root&&!build())return;x=rect[0];y=rect[1];const w=rect[2]-rect[0];if(w!==width){width=w;tab.style.width=`${w}px`;}placed=actor;overlay({seq:++seq,element:root,x,y,hidden:false,actor,styles:shadeStyles()});},
  hide(){if(root){placed=null;overlay({seq:++seq,element:root,x,y,hidden:true,actor:null,styles:[]});}},
  // Shown with the frame whose picture has that level, in step with the game's darkening.
  shade(){if(!root)return;const styles=shadeStyles();if(styles.length)overlay({seq:++seq,element:root,x,y,hidden:placed===null,actor:placed,styles});},
 });
 world.nativeCameraOptions=options;return options;
}
