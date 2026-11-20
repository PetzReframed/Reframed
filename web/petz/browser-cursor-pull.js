import {browserApplicationPoint} from './browser-application-input-platform.js';
// Page side of the pulled pointer (port addition). While the game's view of the pointer is pulled away from the real
// one (SetCursorPos, browser-application-input-platform.js), the game draws its cursor with an element in its
// container marked data-cursor-pull, whose data-dx and data-dy are the image's corner from the real pointer in the
// container's pixels (native-cursor-frame.js). The game runs on this page or in a worker; this runs on the page in
// both cases and keeps that element at the real pointer plus its offset at every pointer event and at every change
// of the offset, so the drawn hand moves with the mouse as the real pointer does, with no added latency.
export function followBrowserCursorPull(container){
 const doc=container.ownerDocument,options={capture:true,passive:true},names=['pointermove','pointerdown','pointerup'];let point=null;
 function place(){
  const image=point&&container.querySelector(':scope>img[data-cursor-pull]');if(!image||image.hidden)return;
  const p=browserApplicationPoint(container,point),left=`${p.x+Number(image.dataset.dx)}px`,top=`${p.y+Number(image.dataset.dy)}px`;
  if(image.style.left!==left)image.style.left=left;if(image.style.top!==top)image.style.top=top;
 }
 const pointer=e=>{point={clientX:e.clientX,clientY:e.clientY};place();};
 for(const name of names)doc.addEventListener(name,pointer,options);
 const observer=new doc.defaultView.MutationObserver(place);observer.observe(container,{subtree:true,attributes:true,attributeFilter:['data-dx','data-dy','hidden']});
 return{dispose(){for(const name of names)doc.removeEventListener(name,pointer,options);observer.disconnect();}};
}
