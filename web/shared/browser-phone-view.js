// Phone presentation is independent of the desktop room preferences.
export const PHONE_ZOOM_LEVELS=Object.freeze([1,1.25,1.5,2,3,4]);
export function createBrowserPhoneView({storage=null,key='petz-phone-room-view'}={}){
 const listeners=new Set();let mode='fit';
 try{if(storage?.getItem(key)==='native')mode='native';}catch{}
 return{get mode(){return mode;},set(value){
  if(value!=='fit'&&value!=='native')throw TypeError('Unknown phone room view.');
  if(value===mode)return;mode=value;
  try{storage?.setItem(key,mode);}catch{}
  for(const listener of listeners)listener(mode);
 },subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);}};
}

// Both games share the same mode and zoom controls, while retaining their own input gestures.
export function createBrowserPhoneViewControls({parent,t=(key,fallback)=>fallback,onRoomMode=null,onZoomLevel=null,onChange=null}){
 const doc=parent.ownerDocument;
 const show=(node,on,display='')=>{node.hidden=!on;node.style.display=on?display:'none';};
 const press=(button,on)=>{button.setAttribute('aria-pressed',String(on));Object.assign(button.style,on?{background:'#285b60',color:'#fff'}:{background:'',color:''});};
 const make=(label,host=parent)=>{const button=doc.createElement('button');button.type='button';button.textContent=label;Object.assign(button.style,{minHeight:'44px',flex:'1 1 auto',touchAction:'manipulation'});host.appendChild(button);return button;};
 let phoneView=null;
 const roomButton=onRoomMode?make(''):null,zoomRow=onZoomLevel?doc.createElement('div'):null;
 if(roomButton){roomButton.dataset.phoneRoomMode='true';show(roomButton,false);roomButton.addEventListener('click',()=>onRoomMode(phoneView?.mode==='native'?'fit':'native'));}
 let zoomOut,zoomReset,zoomIn;
 if(zoomRow){
  zoomRow.dataset.phoneZoom='true';zoomRow.setAttribute('role','group');zoomRow.setAttribute('aria-label',t('mobile.zoom','Zoom'));Object.assign(zoomRow.style,{gap:'4px'});parent.appendChild(zoomRow);show(zoomRow,false,'flex');
  zoomOut=make('−',zoomRow);zoomReset=make('100%',zoomRow);zoomIn=make('+',zoomRow);
  zoomOut.setAttribute('aria-label',t('mobile.zoomOut','Zoom Out'));zoomReset.setAttribute('aria-label',t('mobile.zoomReset','Reset Zoom'));zoomIn.setAttribute('aria-label',t('mobile.zoomIn','Zoom In'));
  for(const button of [zoomOut,zoomReset,zoomIn])button.style.minWidth='44px';
  zoomOut.addEventListener('click',()=>onZoomLevel([...PHONE_ZOOM_LEVELS].reverse().find(n=>n<(phoneView?.zoom??1)-0.01)??1));
  zoomReset.addEventListener('click',()=>onZoomLevel(1));
  zoomIn.addEventListener('click',()=>onZoomLevel(PHONE_ZOOM_LEVELS.find(n=>n>(phoneView?.zoom??1)+0.01)??4));
 }
 function setPhoneView(value){
  const resized=Boolean(phoneView)!==Boolean(value);phoneView=value;
  if(roomButton){show(roomButton,Boolean(value)&&value.room!==false);roomButton.textContent=t(value?.mode==='native'?'mobile.nativeRoom':'mobile.scaleToScreen',value?.mode==='native'?'Native Room':'Scale to Screen');press(roomButton,value?.mode==='native');}
  if(zoomRow){show(zoomRow,Boolean(value),'flex');zoomReset.textContent=Math.round((value?.zoom??1)*100)+'%';zoomOut.disabled=(value?.zoom??1)<=1;zoomIn.disabled=(value?.zoom??1)>=4;}
  if(resized)onChange?.();
 }
 return {setPhoneView};
}
