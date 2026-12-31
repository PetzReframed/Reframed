import {decodeIntroPicture} from './browser-intro-pages.js';
import {wideRoomArtBase} from './wide-room-art.js';
import {BROWSER_PLAYPEN_MINIMUM} from '../shared/browser-mobile-layout.js';
import {WIDE_ROOM_WIDTH as width,WIDE_ROOM_HEIGHT as height,WIDE_ROOM_WING as wing,wideFamilyWindow,wideKitchenDoor,wideSnowSmoke,wideYardTwig,wideBeachLighting,wideCircusFixtures} from './wide-room-geometry.js';

export function wideRoomPlacement(availableWidth,availableHeight,menuHeight,roomWidth=width,roomHeight=height){
 const artHeight=Math.max(1,availableHeight-menuHeight);
 // Match the Playpen's minimum client (window minus borders, caption and menu).
 // Above that minimum, crop the sides equally and the floor from the bottom.
 const scale=Math.min(1,availableWidth/(BROWSER_PLAYPEN_MINIMUM.width-4),artHeight/(BROWSER_PLAYPEN_MINIMUM.height-50));
 const shownWidth=Math.min(availableWidth,roomWidth*scale);
 const cropLeft=Math.floor((roomWidth-shownWidth/scale)/2);
 return {scale,cropLeft,width:shownWidth,height:Math.min(artHeight,roomHeight*scale)+menuHeight};
}

const DEFAULT_RETRY_DELAYS=[250,750,2000,5000];
const DEFAULT_RECOVERY_DELAYS=[5000,10000,15000,30000];

function retryableStatus(status){
 return status===408||status===429||(typeof status==='number'&&status>=500&&status<600);
}

function retryableError(error){
 if(!error||error.name==='AbortError'||error.reason)return false;
 return error.retryable===true||retryableStatus(error.status)||error instanceof TypeError;
}

export function createBrowserWideRoom({page,viewport,workspace,setting,refresh,install,onViewport=()=>{},decode=decodeIntroPicture,retryDelays=DEFAULT_RETRY_DELAYS,recoveryDelays=DEFAULT_RECOVERY_DELAYS}){
 const doc=page.ownerDocument,view=doc.defaultView;
 const scheduleTimeout=typeof view.setTimeout==='function'?view.setTimeout.bind(view):globalThis.setTimeout;
 const cancelTimeout=typeof view.clearTimeout==='function'?view.clearTimeout.bind(view):globalThis.clearTimeout;
 let selected=null,revision=0,requested=null,request=null,active=false,painted=false,ready=true,traveling=false,installing=false;
 let visible=null,phoneNative=false,recoveryTimer=null,pendingRecovery=null;
 const allowsWide=()=>setting.enabled&&!phoneNative;
 function reportViewport(next){
  if(JSON.stringify(next)===JSON.stringify(visible))return;
  visible=next;onViewport();
 }
 function clearPresented(){
  delete workspace.dataset.wideRoomPresentedKey;
  delete workspace.dataset.wideRoomPresentedRevision;
 }
 function cover(loading){
  if(loading)workspace.dataset.wideRoomLoading='true';
  else delete workspace.dataset.wideRoomLoading;
 }
 function show(next){
  if(active===next)return;
  active=next;
  if(next){workspace.style.setProperty('--room-origin-x',wing+'px');workspace.dataset.wideRoom='true';}
  else{clearPresented();delete workspace.dataset.wideRoom;delete workspace.dataset.wideRoomReduced;workspace.style.removeProperty('--room-origin-x');}
  refresh();
  if(view.__REFRAMED_DESKTOP_PETZ__===true&&view.__REFRAMED_PETZ_ROOM_RESIZE__===true)
   view.location.assign('/__desktop/room-layout/'+(next?'wide':'classic'));
 }
 function wait(ms,signal){
  if(signal?.aborted)return Promise.reject(signal.reason??new DOMException('Aborted','AbortError'));
  if(ms<=0)return Promise.resolve();
  return new Promise((resolve,reject)=>{
   const onAbort=()=>{cancelTimeout(timer);reject(signal.reason??new DOMException('Aborted','AbortError'));};
   const timer=scheduleTimeout(()=>{signal?.removeEventListener?.('abort',onAbort);resolve();},ms);
   timer?.unref?.();
   signal?.addEventListener?.('abort',onAbort,{once:true});
  });
 }
 function clearRecovery(){
  if(recoveryTimer!==null){cancelTimeout(recoveryTimer);recoveryTimer=null;}
  if(pendingRecovery){view.removeEventListener?.('online',onOnline);pendingRecovery=null;}
 }
 function startRecovery(){
  if(!pendingRecovery||request)return;
  const {key,version,attempt}=pendingRecovery;
  if(!allowsWide()||selected!==key||revision!==version||active||traveling||!ready){clearRecovery();return;}
  if(recoveryTimer!==null){cancelTimeout(recoveryTimer);recoveryTimer=null;}
  const controller=new AbortController();request=controller;
  void load(key,version,controller,{background:true,attempt}).finally(()=>{if(request===controller)request=null;});
 }
 function onOnline(){startRecovery();}
 function scheduleRecovery(key,version,attempt){
  if(!allowsWide()||selected!==key||revision!==version||active||traveling||!ready||!recoveryDelays.length){clearRecovery();return;}
  if(!pendingRecovery)view.addEventListener?.('online',onOnline);
  pendingRecovery={key,version,attempt};
  const delay=recoveryDelays[Math.min(attempt,recoveryDelays.length-1)];
  if(recoveryTimer!==null)cancelTimeout(recoveryTimer);
  recoveryTimer=scheduleTimeout(()=>{recoveryTimer=null;startRecovery();},delay);
  recoveryTimer?.unref?.();
 }
 async function load(key,version,controller,{background=false,attempt=0}={}){
  let accepted=false,transient=false;
  const localAbort=new AbortController();
  const forwardAbort=()=>localAbort.abort(controller.signal.reason);
  if(controller.signal.aborted)localAbort.abort(controller.signal.reason);
  else controller.signal.addEventListener('abort',forwardAbort,{once:true});
  try{
   async function picture(file,w,h){
    const url='/content/images/wide-'+file+'.jxl';
    const delays=background?[]:retryDelays;
    for(let index=0;;index++){
     try{
      const response=await view.fetch(url,{signal:localAbort.signal});
      if(!response.ok)throw Object.assign(Error('Missing room art'),{status:response.status});
      const image=await decode(await response.blob(),url);
      if(image.width!==w||image.height!==h)throw Error('Invalid room art dimensions');
      return image.rgba;
     }catch(error){
      if(localAbort.signal.aborted||!retryableError(error)||index>=delays.length)throw error;
      await wait(delays[index],localAbort.signal);
     }
    }
   }
   const window=wideFamilyWindow(key),door=wideKitchenDoor(key),smoke=wideSnowSmoke(key),twig=wideYardTwig(key),light=wideBeachLighting(key),circus=wideCircusFixtures(key);
   const [backdrop,fixture]=await Promise.all([
    picture(key,width,height),
    window?picture(key+'-window',window.width,window.height*window.states):
     door?picture(door.file,door.width,door.height):smoke?picture(smoke.file,smoke.width,smoke.height):twig?picture(twig.file,twig.width,twig.height):light?picture(light.file,light.width,light.height):circus?picture(circus.file,circus.width,circus.height):null,
   ]);
   if(controller.signal.aborted)return;
   clearRecovery();
   if(background){cover(true);show(true);}
   installing=true;
   accepted=fixture?await install(key,backdrop,version,fixture)===true:await install(key,backdrop,version)===true;
  }catch(error){
   transient=retryableError(error);
   /* An unavailable or invalid variant falls back to the original room. */
  }finally{
   controller.signal.removeEventListener('abort',forwardAbort);
   localAbort.abort();
  }
  if(controller.signal.aborted)return;
  if(!accepted){
   installing=false;
   if(background){
    if(active){
     try{await install?.(key,null,version);}catch{/* The runtime may already have closed. */}
     if(!controller.signal.aborted){painted=false;cover(false);show(false);}
    }
    if(transient)scheduleRecovery(key,version,attempt+1);
    else clearRecovery();
    return;
   }
   try{await install?.(key,null,version);}catch{/* The runtime may already have closed. */}
   if(!controller.signal.aborted){
    painted=false;cover(false);show(false);
    if(transient)scheduleRecovery(key,version,0);
   }
  }
 }
 function sync(force=false){
  if(traveling&&allowsWide())return;
  const next=allowsWide()&&wideRoomArtBase(selected)?selected:null;
  if(next===requested&&!force)return;
  clearRecovery();clearPresented();request?.abort();request=null;installing=false;
  if(!next){
   // Classic also releases supports retained in rooms that are not current.
   if((active||requested||!allowsWide())&&install)void Promise.resolve(install(null,null,allowsWide()&&revision?revision:undefined)).then(()=>refresh(),()=>{});
   requested=null;painted=false;cover(false);show(false);return;
  }
  // The native presenter keeps the last complete wide frame while the next one loads.
  // On first entry there is no wide frame to retain, so cover the client before resizing.
  cover(!painted);show(true);
  if(!ready){requested=undefined;return;}
  requested=next;
  const controller=new AbortController();request=controller;
  void load(next,revision,controller).finally(()=>{if(request===controller)request=null;});
 }
 setting.subscribe(()=>sync(!setting.enabled));
 return {retry(){startRecovery();},
  setPhoneNative(value){if(phoneNative===value)return;phoneNative=value;sync(true);},
  phoneDimensions:()=>active?{width:width+4,height:height+50}:null,
  phoneViewport(next,scale=1){
   if(active&&(view.devicePixelRatio||1)*scale<1)workspace.dataset.wideRoomReduced='true';else delete workspace.dataset.wideRoomReduced;
   reportViewport(next?{...next,wide:active}:null);
  },frame({key,revision:next=0,transition=false,presented=false},canInstall=true){
  if(presented){
   if(installing&&active&&requested===key&&next===revision){
    painted=true;installing=false;cover(false);
    workspace.dataset.wideRoomPresentedKey=key;
    workspace.dataset.wideRoomPresentedRevision=String(next);
   }
   return;
  }
  ready=canInstall;
  if(transition){
   clearRecovery();clearPresented();traveling=true;selected=null;requested=undefined;revision=next;
   request?.abort();request=null;installing=false;return;
  }
  const replaced=key===selected&&next!==revision;
  traveling=false;selected=key;revision=next;sync(replaced);
 },active:()=>active,viewport:()=>visible,arrange({width:availableWidth,height:availableHeight,phone,style}){
  const client=workspace.querySelector('[data-petz-main-window] [data-desktop-client]');
  if(!active&&!client){reportViewport(null);return null;}
  const roomWidth=active?width:client.clientWidth,roomHeight=active?height:client.clientHeight;
  if(!(roomWidth>0&&roomHeight>0)){reportViewport(null);return null;}
  const menu=client?.parentElement.querySelector('[data-desktop-menu]');
  const menuHeight=menu?menu.offsetHeight:22;
  if(!active&&!phone&&availableWidth>=roomWidth&&availableHeight>=roomHeight+menuHeight){reportViewport(null);return null;}
  if(client){client.scrollLeft=0;client.scrollTop=0;}
  const desktop=view.__REFRAMED_DESKTOP_PETZ__===true;
  const fit=wideRoomPlacement(availableWidth,Math.max(1,availableHeight-(phone?64:0)),menuHeight,roomWidth,roomHeight);
  // Nearest-neighbour scaling (style.css) keeps sprite edges sharp when the room is enlarged, but on a
  // reduction it drops whole rows and columns and breaks text. Below one screen pixel per room pixel
  // (a page zoomed out, or a window under the Playpen's minimum) the room is smoothed instead.
  if(active&&(view.devicePixelRatio||1)*fit.scale<1)workspace.dataset.wideRoomReduced='true';
  else delete workspace.dataset.wideRoomReduced;
  reportViewport({left:fit.cropLeft,top:0,right:fit.cropLeft+Math.min(roomWidth,Math.floor(fit.width/fit.scale)),
   bottom:Math.min(roomHeight,Math.floor((fit.height-menuHeight)/fit.scale)),wide:active});
  // Keep File and the remaining toolbar at the visible left edge when only the
  // margins are clipped. Its popup children use the same origin as their buttons.
  // Scaling creates a stacking context, so keep its dropdowns above the client canvas.
  if(menu)style(menu,{marginLeft:fit.cropLeft+'px',width:fit.width+'px',transformOrigin:'left bottom',
   transform:fit.scale===1?'none':`scale(${1/fit.scale})`,zIndex:'1'});
  style(page,{maxWidth:'none',margin:'0 auto',padding:'0'});
  if(desktop)style(page,{position:'fixed',inset:'0',overflow:'hidden',background:'#202020'});
  const left=Math.floor((availableWidth-fit.width)/2);
  // The crop already consumes the available height. Extra margin would create
  // page scrollbars, changing the visual viewport and repeatedly recropping it.
  style(viewport,{width:fit.width+'px',height:fit.height+'px',overflow:'hidden',margin:desktop?'0':`0 0 0 ${left}px`,background:'ButtonFace'});
  if(desktop)style(viewport,{position:'absolute',left:left+'px',top:Math.floor((availableHeight-fit.height)/2)+'px',right:'auto',bottom:'auto'});
  const box=workspace.getBoundingClientRect(),c=client?.clientWidth&&client.clientHeight?client.getBoundingClientRect():null;
  const x=((c?box.left-c.left:-2)-fit.cropLeft)*fit.scale,y=(c?box.top-c.top:-26-menuHeight)*fit.scale+menuHeight;
  style(workspace,{width:(roomWidth+4)+'px',height:(roomHeight+50)+'px',position:'absolute',
   left:x+'px',top:y+'px',marginTop:'0',
   transformOrigin:'0 0',transform:fit.scale===1?'none':'scale('+fit.scale+')'});
  // File Manager centers and sizes its window inside its own overlay. Limit that
  // overlay to the visible room, expressed in the workspace's unscaled coordinates.
  const files=workspace.querySelector(':scope > [data-browser-options="local-files"]');
  if(files)style(files,{left:-x/fit.scale+'px',top:-y/fit.scale+'px',right:'auto',bottom:'auto',
   width:fit.width/fit.scale+'px',height:fit.height/fit.scale+'px'});
  return {mobile:availableWidth<1056,...fit};
 }};
}
