// Port addition on the Case's camera button. The camera's options live in
// its Petz Photo dialog 135, which every press of the camera opens (native-photo-dialog.js).
// An alternate press on the camera button (button 2, rectangle +3c94) opens the Picture Gallery, as File >
// Picture Gallery... does (gallery()): the secondary mouse button or the primary one with Alt, released on the
// button, or a finger held on it. The game does not hear that press, so it never takes a photo
// (browser-application-client-input.js alternatePress). Nothing is drawn: the camera button is the game's own and
// an ordinary press on it is the game's. For the alternate press a zone lies over the button, a page element with
// no picture inside the game client. It exists only while a Case runs input: each Case input
// (native-case-phases.js) notes the Case, and the end of each world update (native-world-update.js) places the zone
// over that Case's camera, or hides it when no Case ran input. Placement goes to overlay(record) with the Case
// actor, as the Case search's does (browser-case-search.js), so it moves with the Case as presented and sits at
// stack level 0 in the game client, under every window. The zone takes the pointer only where the frame shows the
// camera button: a toy or pet drawn after the Case over it takes that part (browser-case-controls.js), so an
// alternate press there is the game's. With the gallery's keys hidden or disabled there is no
// zone, and every press on the camera is the game's.
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createUiAvailability} from '../shared/ui-availability.js';
import {browserPictureGalleryKeys} from '../shared/browser-application-menu-platform.js';
import {browserCaseControls} from './browser-case-controls.js';
// A Case's camera button rectangle (+3c94): [left, top, right, bottom].
const cameraButton=actor=>{const b=nativeRuntimeMemoryFor(actor).bytes(actor,0x3c94,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(o=>d.getInt32(o,true));};
export function createNativeCameraOptions(world,{place=()=>{},hide=()=>{}}={}){
 let case_=null,at=null;
 function input(actor){case_=actor;}
 function endUpdate(){
  const actor=case_;case_=null;
  if(!actor){if(at){at=null;hide();}return;}
  const rect=cameraButton(actor);
  if(at&&at.actor===actor&&at.rect.every((v,i)=>v===rect[i]))return;at={actor,rect};place(rect,actor);
 }
 return{input,endUpdate};
}
export function createBrowserCameraOptions(world,{uiConfiguration={},client,overlay,alternatePress,gallery=null}){
 const policy=createUiAvailability(uiConfiguration);if(typeof gallery!=='function'||!browserPictureGalleryKeys().every(policy.allowed))return null;
 // clip: the zone's part the frame shows (a clip-path), clipped: the one last sent with a record.
 let root=null,zone=null,seq=0,x=0,y=0,width=-1,height=-1,placed=null,clip='',clipped='';
 function build(){
  const host=client();if(!host)return false;const doc=host.ownerDocument;
  root=doc.createElement('div');root.dataset.cameraOptions='true';Object.assign(root.style,{position:'absolute',zIndex:'0',width:'0',height:'0',pointerEvents:'none'});
  // The zone takes the pointer only so that the client input can tell a press on the camera button from one beside it.
  zone=doc.createElement('div');zone.dataset.cameraZone='true';Object.assign(zone.style,{position:'absolute',left:'0',top:'0',pointerEvents:'auto',touchAction:'pinch-zoom'});
  alternatePress(zone,()=>gallery());root.appendChild(zone);root.hidden=true;host.appendChild(root);return true;
 }
 const send=styles=>overlay({seq:++seq,element:root,x,y,hidden:placed===null,actor:placed,styles});
 const options=createNativeCameraOptions(world,{
  // Exactly over the camera button.
  place(rect,actor){if(!root&&!build())return;x=rect[0];y=rect[1];const w=rect[2]-rect[0],h=rect[3]-rect[1];if(w!==width||h!==height){width=w;height=h;Object.assign(zone.style,{width:`${w}px`,height:`${h}px`});}placed=actor;const styles=[];if(clip!==clipped){clipped=clip;styles.push([zone,'clipPath',clip]);}send(styles);},
  hide(){if(root){placed=null;send([]);}},
 });
 browserCaseControls(world).add({area:cameraButton,covered(path){clip=path;if(placed&&clip!==clipped){clipped=clip;send([[zone,'clipPath',clip]]);}}});
 world.nativeCameraOptions=options;return options;
}
