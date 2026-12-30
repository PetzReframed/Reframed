// Port addition: destination room drop-down on the Adoption Pledge certificate
// (dialog 164, 40f4c0). Defaults to Family Room and remembers the player's
// confirmed choice under petz-port.adoption-room; if a stored room is later
// switched off or unavailable, selection falls back to Family Room.
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {DEFAULT_ADOPTION_DESTINATION,NATIVE_ADOPTION_DESTINATION_CONTROL,listNativeAdoptionDestinations,resolveNativeAdoptionDestination} from './native-adoption-destination.js';

export const BROWSER_ADOPTION_ROOM_KEY='petz-port.adoption-room';

const styledDocuments=new WeakSet();
function installDestinationStyle(doc){
 if(styledDocuments.has(doc)||!doc?.defaultView?.CSSStyleSheet||!Array.isArray(doc.adoptedStyleSheets))return;
 const sheet=new doc.defaultView.CSSStyleSheet();
 sheet.replaceSync(`@container (max-width:500px){
 [data-adoption-destination]>[data-adoption-destination-row]{left:6px!important;right:6px!important;width:auto!important;top:auto!important;bottom:56px!important;height:34px!important;gap:6px!important;font-size:15px!important}
 [data-adoption-destination] select.nd-combo{height:34px!important;font-size:15px!important;background-position:right 2px center!important}
}`);
 doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];
 styledDocuments.add(doc);
}

export function createBrowserAdoptionDestinationSettings(world,{storage=null,policy=world?.nativeUiAvailability??null}={}){
 let fallbackChoice=null;
 const read=()=>{
  try{if(storage)return storage.getItem(BROWSER_ADOPTION_ROOM_KEY);}catch{}
  return fallbackChoice;
 };
 const rooms=()=>listNativeAdoptionDestinations(world,{policy});
 const resolve=()=>resolveNativeAdoptionDestination(world,read(),{policy});
 function save(name){
  const chosen=resolveNativeAdoptionDestination(world,name,{policy});
  fallbackChoice=chosen===DEFAULT_ADOPTION_DESTINATION?null:chosen;
  try{
   if(chosen===DEFAULT_ADOPTION_DESTINATION)storage?.removeItem?.(BROWSER_ADOPTION_ROOM_KEY);
   else storage?.setItem?.(BROWSER_ADOPTION_ROOM_KEY,chosen);
  }catch{}
  return chosen;
 }
 return Object.freeze({rooms,resolve,save,get stored(){return read();}});
}

export function createBrowserAdoptionDestinationExtension(doc,{destination,policy=null,i18n=createBrowserI18n()}={}){
 if(!destination||policy?.hidden?.(NATIVE_ADOPTION_DESTINATION_CONTROL)||policy?.hidden?.('goto'))return null;
 installDestinationStyle(doc);
 const panel=doc.createElement('div'),row=doc.createElement('label'),text=doc.createElement('span'),select=doc.createElement('select'),{t}=i18n;
 panel.dataset.nativeDialogClient='true';
 panel.dataset.adoptionDestination='true';
 Object.assign(panel.style,{position:'absolute',inset:'0',pointerEvents:'none',containerType:'inline-size',zIndex:'1'});
 row.dataset.adoptionDestinationRow='true';
 text.textContent=t('adoption.destination');
 Object.assign(text.style,{flex:'none',whiteSpace:'nowrap'});
 select.className='nd-combo';
 select.dataset.adoptionDestinationSelect='true';
 select.setAttribute('aria-label',t('adoption.destinationLabel'));
 Object.assign(select.style,{flex:'1 1 auto',minWidth:'0',width:'100%'});
 const rooms=destination.rooms(),current=destination.resolve();
 for(const room of rooms){
  const option=doc.createElement('option');
  option.value=room.name;
  option.textContent=room.label;
  if(room.name===current)option.selected=true;
  select.appendChild(option);
 }
 select.value=current;
 const allowed=(!policy||policy.allowed(NATIVE_ADOPTION_DESTINATION_CONTROL)&&policy.allowed('goto'))&&rooms.length>1;
 select.disabled=!allowed;
 let closed=false,selected=current;
 select.addEventListener('change',()=>{selected=select.value;});
 row.appendChild(text);
 row.appendChild(select);
 panel.focusable=()=>closed||select.disabled?[]:[select];
 panel.finish=(result,error)=>{
  closed=true;
  if(!error&&result===1&&!select.disabled)destination.save(select.value||selected);
 };
 panel.mount=api=>{
  const adoptButton=api?.control?.(1);
  const adoptLeft=Number.parseFloat(adoptButton?.style?.left)||179;
  const adoptTop=Number.parseFloat(adoptButton?.style?.top)||401;
  const adoptHeight=Number.parseFloat(adoptButton?.style?.height)||23;
  const left=27,width=Math.max(96,adoptLeft-left-6),top=adoptTop+Math.max(0,Math.trunc((adoptHeight-21)/2));
  Object.assign(row.style,{position:'absolute',left:`${left}px`,top:`${top}px`,width:`${width}px`,height:'21px',display:'flex',alignItems:'center',gap:'4px',pointerEvents:'auto'});
  panel.appendChild(row);
 };
 return panel;
}
