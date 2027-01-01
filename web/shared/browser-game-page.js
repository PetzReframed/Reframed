import {BROWSER_GAME_TOP} from './browser-game-area.js';
import {LOADING_PICTURE_CACHE,cacheCustomLoadingScreen,normalizeSelectedLoadingScreen,readCachedCustomLoadingScreen} from './browser-loading-picture.js';
// The game page both games show (Petz 5: petz/native-application-page.js; Oddballz: oddballz/app.js): the page's column,
// the game view with the 1024 by 768 game area in it, the start button with the game's icon over the middle of the game
// area, the loading line that takes its place, and the notices over the game. What a game does when its start button is
// pressed is its own.

const contextMenuGuarded=new WeakSet();
// Suppress the browser or WebView default right-click menu across game and tool
// pages while letting in-game contextmenu and secondary-button handlers run.
export function suppressBrowserContextMenu(target){
 const view=target?.defaultView??target;
 if(!view||typeof view.addEventListener!=='function'||contextMenuGuarded.has(view))return;
 contextMenuGuarded.add(view);
 view.addEventListener('contextmenu',event=>event.preventDefault(),{capture:true});
}

// Page-owned notices sit over the visible game, outside native mount/replaceChildren.
// They never change native geometry, capture input or replace the loading/crash UI.
export function createBrowserGameStatus({status,viewport}){
 const view=status.ownerDocument.defaultView;let timer=null,revision=0;
 Object.assign(status.style,{position:'absolute',zIndex:'19',margin:'0',padding:'10px 14px',boxSizing:'border-box',background:'#d4d0c8',color:'#000',border:'2px outset #fff',borderRadius:'0',boxShadow:'1px 1px 0 #000',font:'16px/22px Tahoma, sans-serif',textAlign:'center',overflowWrap:'anywhere',pointerEvents:'none',transform:'translateX(-50%)'});
 status.dataset.gameStatus='true';viewport.append(status);
 function position(){
  if(status.hidden)return;
  const r=viewport.getBoundingClientRect?.();if(!r)return;
  const visual=view.visualViewport,x=visual?.offsetLeft??0,y=visual?.offsetTop??0,w=visual?.width??view.innerWidth,h=visual?.height??view.innerHeight;
  const left=Math.max(r.left,x),right=Math.min(r.right??r.left+r.width,x+w),top=Math.max(r.top,y),bottom=Math.min(r.bottom??r.top+r.height,y+h),width=right-left,height=bottom-top;
  status.style.visibility=width>24&&height>24?'visible':'hidden';
  status.style.maxWidth=Math.max(1,width-24)+'px';status.style.maxHeight=Math.max(1,height-16)+'px';status.style.overflow='hidden';
  status.style.left=((viewport.scrollLeft??0)+left-r.left+width/2)+'px';
  const noticeHeight=status.offsetHeight||44;
  status.style.top=((viewport.scrollTop??0)+Math.max(top-r.top+8,Math.min(Math.max(56,top-r.top+8),bottom-r.top-noticeHeight-8)))+'px';
 }
 function hide(){revision++;if(timer!==null)view.clearTimeout?.(timer);timer=null;status.hidden=true;}
 function show(text,role='status',{duration=0}={}){
  hide();status.textContent=text;status.setAttribute('role',role);status.setAttribute('aria-live',role==='alert'?'assertive':'polite');status.hidden=false;position();
  if(role!=='alert'&&duration>0&&typeof view.setTimeout==='function'){const current=revision;timer=view.setTimeout(()=>{if(current===revision)hide();},duration);}
 }
 view.addEventListener?.('resize',position);view.addEventListener?.('scroll',position,true);viewport.addEventListener?.('scroll',position);view.visualViewport?.addEventListener('resize',position);view.visualViewport?.addEventListener('scroll',position);
 return Object.freeze({show,hide,position});
}
// Whether the browser keeps what a game's options write: the site's storage is there and takes a write. read answers
// the storage (it may throw: a browser that blocks site data throws at the access); key is a name of the game's own,
// written and taken out again. Both games ask once at a start and say storage.optionsNotKept over the game when not.
export function browserOptionsKept(read,key){
 let storage;
 try{storage=read();storage.setItem(key,'1');}catch{return false;}
 try{storage.removeItem(key);}catch{}
 return true;
}

// The frame: page (the column), viewport (the game view), workspace (the game area), overlay with start (the start
// button) and progress (the loading line: spinner, then label). The viewport holds the workspace and the overlay; the
// caller puts the viewport in the page and the page in the document. gameLabel names the game area for a screen reader.
// icon: the picture on the start button (a URL), where it is not Petz 5's.
// fill (Oddballz, whose playpen is a window of any size): the page is the whole browser window, without the column's
// width and margins, and the game area fills it instead of being 1024 by 768; it still starts BROWSER_GAME_TOP rows
// above the game view, so what is placed in it (a game window from that row down, the options panels, the failure
// window) is placed as in Petz 5. Such a page is not given shared/browser-mobile-layout.js's fit: its game follows
// the window's size itself.
// The fill page's styles, which the Petz Playpen's page takes too (shared/browser-mobile-layout.js): the page is the
// whole browser window, 100dvh high where the browser knows it (a phone's bars; an unknown value leaves the 100vh
// before it), and the game view is all of it. set(node, styles) puts the styles on the node.
export function fillBrowserGamePage(page,viewport,set=(node,styles)=>Object.assign(node.style,styles)){
 set(page,{maxWidth:'none',padding:'0',margin:'0',height:'100vh'});set(page,{height:'100dvh'});
 set(viewport,{overflow:'hidden',height:'100%',marginBottom:'0'});
}
const decodedLoadingPictures=new Map();
const SPLASH_TIP_INTERVAL_MS=4200;

// Builds a standard bottom-up 24-bit BMP Blob from decoded RGBA pixels without main-thread PNG compression overhead.
function rgbaToBmpBlob(image,BlobCtor){
 const w=image.width|0,h=image.height|0,stride=(w*3+3)&~3,bmp=new Uint8Array(54+stride*h);
 const dv=new DataView(bmp.buffer);
 dv.setUint16(0,0x4d42,true);dv.setUint32(2,bmp.length,true);dv.setUint32(10,54,true);
 dv.setUint32(14,40,true);dv.setInt32(18,w,true);dv.setInt32(22,h,true);
 dv.setUint16(26,1,true);dv.setUint16(28,24,true);dv.setUint32(34,stride*h,true);
 const src=image.rgba;
 for(let y=0;y<h;y++){
  let so=(h-1-y)*w*4,doff=54+y*stride;
  for(let x=0;x<w;x++){bmp[doff++]=src[so+2];bmp[doff++]=src[so+1];bmp[doff++]=src[so];so+=4;}
 }
 return new BlobCtor([bmp],{type:'image/bmp'});
}

async function sourceTagFor(response,bytes,view){
 const etag=response.headers?.get?.('etag');
 if(etag)return etag;
 const subtle=view?.crypto?.subtle??globalThis.crypto?.subtle;
 if(typeof subtle?.digest==='function'){
  const digest=await subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
 }
 let hash=2166136261;
 for(let i=0;i<bytes.length;i++)hash=Math.imul(hash^bytes[i],16777619);
 return `${bytes.length}:${hash>>>0}`;
}

async function openLoadingPictureCache(view){
 try{
  const storage=view?.caches;
  return typeof storage?.open==='function'?await storage.open(LOADING_PICTURE_CACHE):null;
 }catch{return null;}
}

// Decodes a JPEG XL loading picture once per URL and caches the decoded lossless BMP in CacheStorage keyed by the
// source .jxl ETag/hash so reloads display the picture immediately without re-spawning the JXL WASM worker.
function loadJxlPicture(url,fetchImpl,loadPictureKeeper,view){
 let pending=decodedLoadingPictures.get(url);
 if(!pending){
  pending=(async()=>{
   const response=await fetchImpl(url);
   if(!response.ok)throw Error(`HTTP ${response.status}`);
   const etag=response.headers?.get?.('etag')??null;
   const cache=await openLoadingPictureCache(view);
   if(cache&&etag){
    try{
     const cached=await cache.match(url);
     if(cached&&cached.headers?.get?.('X-Reframed-Source-Tag')===etag){
      const blob=await cached.blob();
      if(blob&&blob.size>54)return{blob,image:null};
     }
    }catch{}
   }
   const bytes=new Uint8Array(await response.arrayBuffer());
   const tag=etag??await sourceTagFor(response,bytes,view);
   if(cache&&!etag){
    try{
     const cached=await cache.match(url);
     if(cached&&cached.headers?.get?.('X-Reframed-Source-Tag')===tag){
      const blob=await cached.blob();
      if(blob&&blob.size>54)return{blob,image:null};
     }
    }catch{}
   }
   const keeper=loadPictureKeeper?await loadPictureKeeper():(await import('./browser-picture-keep.js')).browserPictureKeeper();
   const image=await keeper.chosen(bytes);
   if(!image?.rgba)return{blob:null,image:null};
   const BlobCtor=view?.Blob??globalThis.Blob;
   const blob=typeof BlobCtor==='function'?rgbaToBmpBlob(image,BlobCtor):null;
   const ResponseCtor=view?.Response??globalThis.Response;
   if(cache&&blob&&typeof ResponseCtor==='function'){
    try{await cache.put(url,new ResponseCtor(blob,{headers:{'Content-Type':'image/bmp','X-Reframed-Source-Tag':tag}}));}catch{}
   }
   return{blob,image};
  })();
  decodedLoadingPictures.set(url,pending);
  pending.catch(()=>{if(decodedLoadingPictures.get(url)===pending)decodedLoadingPictures.delete(url);});
 }
 return pending;
}

function paintLoadingPicture(canvas,url,view,loadPictureKeeper,onReady=null,onFallback=null){
 const fetchImpl=typeof view?.fetch==='function'?view.fetch.bind(view):globalThis.fetch?.bind(globalThis);
 if(typeof fetchImpl!=='function'||typeof canvas?.getContext!=='function'){onFallback?.();return;}
 void loadJxlPicture(url,fetchImpl,loadPictureKeeper,view).then(result=>{
  const {blob,image}=result??{};
  if(!blob&&!image?.rgba){onFallback?.();return;}
  const ctx=canvas.getContext('2d');
  if(!ctx){onFallback?.();return;}
  if(image?.rgba){
   const ImageDataCtor=view?.ImageData??globalThis.ImageData;
   if(typeof ImageDataCtor==='function'){
    canvas.width=image.width;canvas.height=image.height;
    ctx.putImageData(new ImageDataCtor(new Uint8ClampedArray(image.rgba.buffer,image.rgba.byteOffset,image.rgba.byteLength),image.width,image.height),0,0);
    canvas.dataset.loaded='true';
   }
  }
  if(blob&&typeof view?.URL?.createObjectURL==='function'){
   const blobUrl=view.URL.createObjectURL(blob);
   view.addEventListener?.('pagehide',()=>{try{view.URL.revokeObjectURL?.(blobUrl);}catch{}},{once:true});
   let finished=false;
   const finish=img=>{
    if(finished)return;finished=true;
    if(!image?.rgba&&img&&img.naturalWidth>0&&img.naturalHeight>0){
     canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
     ctx.drawImage(img,0,0);
     canvas.dataset.loaded='true';
    }
    if(typeof onReady==='function')onReady(blobUrl);
   };
   if(typeof view?.Image==='function'){
    const img=new view.Image();
    img.onload=()=>finish(img);img.onerror=()=>finish(null);img.src=blobUrl;
    if(typeof img.decode==='function')void img.decode().then(()=>finish(img),()=>finish(null));
   }else finish(null);
  }else onFallback?.();
 }).catch(()=>{onFallback?.();});
}

function drawCustomSplashImage(canvas,ctx,img){
 const targetW=812,targetH=792;
 canvas.width=targetW;canvas.height=targetH;
 ctx.fillStyle='#285b60';ctx.fillRect(0,0,targetW,targetH);
 const iw=img.naturalWidth,ih=img.naturalHeight;
 if(iw>0&&ih>0){
  const aspect=iw/ih,splashAspect=targetW/targetH;
  if(Math.abs(aspect-splashAspect)<=0.045){
   ctx.drawImage(img,0,0,targetW,targetH);
  }else{
   const safeH=732,scale=Math.min(targetW/iw,safeH/ih),dw=Math.round(iw*scale),dh=Math.round(ih*scale);
   ctx.drawImage(img,Math.round((targetW-dw)/2),Math.round((safeH-dh)/2),dw,dh);
  }
 }
 canvas.dataset.loaded='true';
}

function paintCustomLoadingPicture(canvas,customLoading,view,onReady=null,onFallback=null){
 const game=customLoading?.game,selected=normalizeSelectedLoadingScreen(customLoading?.name);
 if(!game||!selected||typeof canvas?.getContext!=='function'){onFallback?.();return;}
 void (async()=>{
  let blob=await readCachedCustomLoadingScreen(view,game,selected);
  if(!blob&&typeof customLoading.loadBytes==='function'){
   const bytes=await customLoading.loadBytes(selected);
   if(bytes instanceof Uint8Array&&bytes.length>54){
    await cacheCustomLoadingScreen(view,game,selected,bytes);
    const BlobCtor=view?.Blob??globalThis.Blob;
    if(typeof BlobCtor==='function')blob=new BlobCtor([bytes],{type:'image/bmp'});
   }
  }
  if(!blob||typeof view?.URL?.createObjectURL!=='function'||typeof view?.Image!=='function'){onFallback?.();return;}
  const ctx=canvas.getContext('2d');
  if(!ctx){onFallback?.();return;}
  const blobUrl=view.URL.createObjectURL(blob);
  view.addEventListener?.('pagehide',()=>{try{view.URL.revokeObjectURL?.(blobUrl);}catch{}},{once:true});
  let finished=false;
  const finish=img=>{
   if(finished)return;finished=true;
   if(img&&img.naturalWidth>0&&img.naturalHeight>0){
    drawCustomSplashImage(canvas,ctx,img);
    canvas.dataset.customLoading=selected;
    if(typeof onReady==='function')onReady(blobUrl);
   }else{
    try{view.URL.revokeObjectURL?.(blobUrl);}catch{}
    onFallback?.();
   }
  };
  const img=new view.Image();
  img.onload=()=>finish(img);img.onerror=()=>finish(null);img.src=blobUrl;
  if(typeof img.decode==='function')void img.decode().then(()=>finish(img),()=>finish(null));
 })().catch(()=>{onFallback?.();});
}

function fitSplashTipFont(label,text){
 const len=String(text??'').length;
 const px=len>78?8.5:len>68?9.5:len>58?10:11;
 label.style.fontSize=px===11?'':`${px}px`;
}

export function createBrowserGameFrame(doc,{t,gameLabel,icon=null,loadingPicture=null,loadingBarBottom=null,loadingBarInset=null,loadLabel='Load',loadPictureKeeper=null,loadingTips=null,loadingTipStorage=null,loadingTipKey=null,customLoading=null,fill=false}){
 const view=doc.defaultView;
 suppressBrowserContextMenu(view);
 const page=doc.createElement('main'),start=doc.createElement('button'),viewport=doc.createElement('div'),workspace=doc.createElement('div'),overlay=doc.createElement('div'),progress=doc.createElement('p');
 // When a loading picture is provided, the start button itself displays that framed picture with a "Load" label
 // on its bottom bar so starting the game transitions straight into loading progress without a layout jump.
 // Without a loading picture, the button falls back to the raised game icon. In both cases the localized run word
 // remains the button's text and accessible name, with no child nodes inside the button.
 const runFace=()=>{
  start.className='run-button run-icon';start.title=t('action.run');start.textContent=t('action.run');
  overlay.style.zIndex='1';
  if(loadingPicture){start.setAttribute('aria-label',t('action.run'));start.dataset.runSplash='true';start.dataset.runBarLabel=loadLabel;}
 };
 start.type='button';runFace();if(icon)start.style.setProperty?.('--run-icon',`url(${icon})`);
 if(loadingPicture){
  if(loadingBarBottom)start.style.setProperty?.('--loading-bar-bottom',loadingBarBottom);
  if(loadingBarInset)start.style.setProperty?.('--loading-bar-inset',loadingBarInset);
 }
 progress.setAttribute('role','status');progress.setAttribute('aria-live','polite');progress.hidden=true;
 // Native scene maps and backdrop coordinates cover1024x768. Keep that logical
 // desktop fixed; the outer viewport scrolls when the browser is narrower.
 // The game area is at the top; failures open a page-owned top-layer report dialog.
 // The viewport (the game view) shows the workspace from row BROWSER_GAME_TOP down: the workspace sits that far above
 // the viewport's top, whose overflow clips the main window's caption strip, so the menu bar is the game's top edge.
 Object.assign(page.style,{maxWidth:'1056px',boxSizing:'border-box',padding:'16px',margin:'0 auto'});Object.assign(viewport.style,{overflow:'auto',width:'100%',position:'relative',marginBottom:'8px'});viewport.dataset.gameView='true';Object.assign(workspace.style,{position:'relative',width:'1024px',height:'768px',marginTop:-BROWSER_GAME_TOP+'px',background:'#285b60',overflow:'hidden'});workspace.setAttribute('aria-label',gameLabel);
 if(fill){fillBrowserGamePage(page,viewport);Object.assign(workspace.style,{width:'100%',height:`calc(100% + ${BROWSER_GAME_TOP}px)`});}
 Object.assign(overlay.style,{position:'absolute',inset:'0',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:'16px',pointerEvents:'none',zIndex:'1',containerType:'size'});
 Object.assign(start.style,{pointerEvents:'auto',font:'bold 20px Tahoma, sans-serif',padding:'12px 48px',cursor:'pointer'});
 Object.assign(progress.style,{margin:'0',padding:'8px 14px',maxWidth:'90%',background:'#000b',color:'#fff',font:'14px Tahoma, sans-serif',borderRadius:'4px',textAlign:'center'});
 // Loading indicator (port addition, key toolbar.loading_indicator): in compact mode (scene travel) a 16 px ring sits
 // before the loading text; in splash mode the game's 406 by 396 JPEG XL loading picture frames a classic bottom
 // progress bar filled in yellow behind centered black status text. Both keep compositor-only animations and keep
 // spinner and label as progress's first two children.
 const spinner=doc.createElement('span'),label=doc.createElement('span');spinner.className='petz-loading-indicator';spinner.setAttribute('aria-hidden','true');label.className='petz-loading-label';progress.append(spinner,label);
 if(loadingPicture){
  const picture=doc.createElement('canvas'),bar=doc.createElement('span'),barFill=doc.createElement('span');
  picture.className='petz-loading-picture';picture.width=812;picture.height=792;picture.setAttribute('aria-hidden','true');picture.dataset.loadingSrc=loadingPicture;
  bar.className='petz-loading-bar';bar.setAttribute('aria-hidden','true');
  barFill.className='petz-loading-fill';
  bar.append(barFill);progress.append(picture,bar);
  if(loadingBarBottom)progress.style.setProperty?.('--loading-bar-bottom',loadingBarBottom);
  if(loadingBarInset)progress.style.setProperty?.('--loading-bar-inset',loadingBarInset);
  const onSplashReady=blobUrl=>{
   if(start.dataset.runSplashLoaded==='true')return;
   start.style.setProperty?.('--run-splash-image',`url(${blobUrl})`);
   start.dataset.runSplashLoaded='true';
  };
  const onSplashFallback=()=>{
   if(!start.dataset.runSplashLoaded)start.dataset.runSplashLoaded='fallback';
  };
  const paintDefault=()=>paintLoadingPicture(picture,loadingPicture,view,loadPictureKeeper,onSplashReady,onSplashFallback);
  if(normalizeSelectedLoadingScreen(customLoading?.name)){
   paintCustomLoadingPicture(picture,customLoading,view,onSplashReady,paintDefault);
  }else paintDefault();
 }
 const tips=Array.isArray(loadingTips)&&loadingTips.length?loadingTips:null;
 let tipIndex=-1,tipTimer=null;
 function stopTipTimer(){
  if(tipTimer!==null){view?.clearInterval?.(tipTimer);tipTimer=null;}
 }
 function nextSplashTip(){
  if(!tips)return '';
  if(tipIndex<0){
   let stored=NaN;
   if(loadingTipStorage&&loadingTipKey){
    try{stored=Number.parseInt(loadingTipStorage.getItem(loadingTipKey)??'',10);}catch{}
   }
   if(Number.isInteger(stored)&&stored>=0&&stored<tips.length){
    tipIndex=stored;
   }else{
    tipIndex=Math.floor(Math.random()*tips.length)%tips.length;
   }
   if(loadingTipStorage&&loadingTipKey){
    try{loadingTipStorage.setItem(loadingTipKey,String((tipIndex+1)%tips.length));}catch{}
   }
  }else{
   tipIndex=(tipIndex+1)%tips.length;
   if(loadingTipStorage&&loadingTipKey){
    try{loadingTipStorage.setItem(loadingTipKey,String((tipIndex+1)%tips.length));}catch{}
   }
  }
  return tips[tipIndex];
 }
 function ensureTipTimer(){
  if(!tips||tipTimer!==null||typeof view?.setInterval!=='function')return;
  tipTimer=view.setInterval(()=>{
   if(progress.hidden||progress.dataset.loadingMode!=='splash'){stopTipTimer();return;}
   const tip=nextSplashTip();
   label.textContent=tip;fitSplashTipFont(label,tip);
  },SPLASH_TIP_INTERVAL_MS);
  tipTimer?.unref?.();
 }
 function setLoading(text,{splash=Boolean(loadingPicture),fraction=null,bottom=false}={}){
  const useSplash=Boolean(splash&&loadingPicture);
  if(useSplash&&tips){
   const wasSplash=!progress.hidden&&progress.dataset.loadingMode==='splash'&&tipIndex>=0;
   if(!wasSplash)stopTipTimer();
   const tip=wasSplash?tips[tipIndex]:nextSplashTip();
   label.textContent=tip;fitSplashTipFont(label,tip);
   progress.dataset.loadingStatus=text;
  }else{
   stopTipTimer();
   label.textContent=text;label.style.fontSize='';
   delete progress.dataset.loadingStatus;
  }
  progress.dataset.loadingMode=useSplash?'splash':'compact';
  if(typeof fraction==='number'&&Number.isFinite(fraction)){
   progress.dataset.loadingProgress='determinate';
   progress.style.setProperty?.('--loading-progress',String(Math.max(0,Math.min(1,fraction))));
  }else{
   progress.dataset.loadingProgress='indeterminate';
   progress.style.removeProperty?.('--loading-progress');
  }
  overlay.style.zIndex=useSplash?'1':'20';
  overlay.style.justifyContent=!useSplash&&bottom?'flex-end':'center';
  progress.hidden=false;
  if(useSplash&&tips)ensureTipTimer();
 }
 // The page's CSP blocks <style> elements, so the rules are a constructed sheet adopted by the document.
 // On a small screen the rows of the File, Options, Web and Help menus are 44-pixel touch targets (the bar itself keeps its height).
 // The start button: the game icon on a raised key that lifts under the pointer and goes down when pressed.
 // A menu bar's buttons (shared/browser-application-menu-platform.js gives them their look) have the pointer, the
 // disabled look and the focus outline of the page's plain buttons, at no weight (:where) so a page's own rules stand.
 if(typeof view.CSSStyleSheet==='function'){const css=new view.CSSStyleSheet();css.replaceSync('.petz-loading-indicator{display:inline-block;box-sizing:border-box;width:16px;height:16px;margin:0 8px 0 0;vertical-align:-3px;border:2px solid #fff6;border-top-color:#fff;border-radius:50%;will-change:transform;animation:petz-loading-turn .9s linear infinite}.petz-loading-indicator[hidden]{display:none}@keyframes petz-loading-turn{to{transform:rotate(360deg)}}@keyframes petz-loading-pulse{to{opacity:.3}}@keyframes petz-loading-sweep{from{transform:translateX(-15%)}to{transform:translateX(210%)}}@media (prefers-reduced-motion:reduce){.petz-loading-indicator{border-color:#fff;will-change:opacity;animation:petz-loading-pulse 1.2s ease-in-out infinite alternate}}'
  +'.petz-loading-picture,.petz-loading-bar{display:none}'
  +'[data-loading-mode="splash"]{box-sizing:border-box;position:relative;width:min(406px,100%,calc((100dvh - 32px) * 406 / 396));width:min(406px,100%,calc((100cqh - 24px) * 406 / 396));max-width:100%!important;aspect-ratio:406/396;padding:0!important;border:1px solid #000;border-radius:0!important;background:#285b60!important;overflow:hidden;box-shadow:0 6px 24px rgba(0,0,0,.45)}'
  +'[data-loading-mode="splash"] .petz-loading-indicator{display:none}'
  +'[data-loading-mode="splash"] .petz-loading-picture{display:block;width:100%;height:100%;opacity:0;transition:opacity .12s ease-out;user-select:none;pointer-events:none}'
  +'[data-loading-mode="splash"] .petz-loading-picture[data-loaded="true"]{opacity:1}'
  +'[data-loading-mode="splash"] .petz-loading-bar{display:block;position:absolute;left:var(--loading-bar-inset,4.9%);right:var(--loading-bar-inset,4.9%);bottom:var(--loading-bar-bottom,1.5%);height:17px;box-sizing:border-box;background:#fff;border:1px solid #000;border-radius:3px;overflow:hidden;z-index:1;pointer-events:none}'
  +'[data-loading-mode="splash"] .petz-loading-fill{display:block;width:100%;height:100%;background:#ff0;transform-origin:left center;transform:scaleX(var(--loading-progress,0));transition:transform .12s linear}'
  +'[data-loading-mode="splash"][data-loading-progress="indeterminate"] .petz-loading-fill{width:34%;transform:none;transition:none;will-change:transform;animation:petz-loading-sweep 1.2s ease-in-out infinite alternate}'
  +'[data-loading-mode="splash"] .petz-loading-indicator[hidden] ~ .petz-loading-bar .petz-loading-fill{animation:none}'
  +'[data-loading-mode="splash"] .petz-loading-label{position:absolute;left:calc(var(--loading-bar-inset,4.9%) + 6px);right:calc(var(--loading-bar-inset,4.9%) + 6px);bottom:var(--loading-bar-bottom,1.5%);height:17px;line-height:17px;display:block;color:#000;font:11px/17px Tahoma,"MS Sans Serif",sans-serif;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;z-index:2;pointer-events:none}'
  +'@media (prefers-reduced-motion:reduce){[data-loading-mode="splash"] .petz-loading-picture,[data-loading-mode="splash"] .petz-loading-fill{transition:none}[data-loading-mode="splash"][data-loading-progress="indeterminate"] .petz-loading-fill{width:100%;transform:none;will-change:opacity;animation:petz-loading-pulse 1.2s ease-in-out infinite alternate}}'
  +(view.__REFRAMED_DESKTOP__===true?'':'@media(max-width:1055px){[role=menubar] [role=menu] [role^=menuitem]{min-height:44px}}')
  +'.run-button.run-icon{width:140px;height:128px;padding:0!important;font-size:0!important;color:transparent;background:var(--run-icon,url(/icons/icon-96.png)) center/96px 96px no-repeat,linear-gradient(#fffef4,#efe9cf)!important;image-rendering:pixelated;border:2px solid #1b1b1b;border-radius:16px;box-shadow:0 6px 0 #173b3d,0 12px 20px rgba(0,0,0,.3);transition:transform .08s,box-shadow .08s,filter .08s}.run-button.run-icon:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 8px 0 #173b3d,0 16px 24px rgba(0,0,0,.32);filter:brightness(1.05)}.run-button.run-icon:active:not(:disabled){transform:translateY(5px);box-shadow:0 1px 0 #173b3d,0 3px 6px rgba(0,0,0,.3)}.run-button.run-icon:focus-visible{outline:3px solid #ff0;outline-offset:4px}.run-button.run-icon:disabled{filter:grayscale(.7);opacity:.75;cursor:default}'
  +'.run-button.run-icon[data-run-splash="true"]{position:relative;box-sizing:border-box;width:min(406px,100%,calc((100dvh - 32px) * 406 / 396));width:min(406px,100%,calc((100cqh - 24px) * 406 / 396));height:auto;aspect-ratio:406/396;border:1px solid #000;border-radius:0;overflow:hidden;background:var(--run-splash-image,none) center/100% 100% no-repeat,var(--run-icon,url(/icons/icon-96.png)) center/0 0 no-repeat,#285b60!important;image-rendering:auto;box-shadow:0 6px 24px rgba(0,0,0,.45);opacity:0;transition:opacity .12s ease-out,transform .08s,box-shadow .08s,filter .08s}'
  +'.run-button.run-icon[data-run-splash="true"][data-run-splash-loaded="true"],.run-button.run-icon[data-run-splash="true"][data-run-splash-loaded="fallback"]{opacity:1}'
  +'.run-button.run-icon[data-run-splash="true"][data-run-splash-loaded="true"]:disabled,.run-button.run-icon[data-run-splash="true"][data-run-splash-loaded="fallback"]:disabled{opacity:.75}'
  +'.run-button.run-icon[data-run-splash="true"]:hover:not(:disabled),.run-button.run-icon[data-run-splash="true"]:active:not(:disabled){transform:none;box-shadow:0 6px 24px rgba(0,0,0,.45);filter:none}'
  +'.run-button.run-icon[data-run-splash="true"]::after{content:attr(data-run-bar-label);position:absolute;left:var(--loading-bar-inset,4.9%);right:var(--loading-bar-inset,4.9%);bottom:var(--loading-bar-bottom,1.5%);height:17px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;background:#fff;color:#000;border:1px solid #000;border-radius:3px;font:bold 11px/1 Tahoma,"MS Sans Serif",sans-serif;letter-spacing:.02em;text-align:center;transition:background-color .08s}'
  +'.run-button.run-icon[data-run-splash="true"]:hover:not(:disabled)::after{background:#ff0}'
  +'.run-button.run-icon[data-run-splash="true"]:active:not(:disabled)::after{background:#e6d800}'
  +'@media(prefers-reduced-motion:reduce){.run-button.run-icon,.run-button.run-icon[data-run-splash="true"]::after{transition:none}}'
  +':where([role=menubar]) button{cursor:pointer;border-radius:8px}:where([role=menubar]) button:disabled{opacity:.5;cursor:wait}:where([role=menubar]) button:focus-visible{outline:3px solid #c99257;outline-offset:3px}');doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,css];}
 overlay.append(start,progress);viewport.append(workspace,overlay);
 return{page,viewport,workspace,overlay,start,progress,spinner,label,runFace,setLoading};
}
