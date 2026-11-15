// File > Picture Gallery... (port addition, command 61404; also the camera tab's menu): the pictures a player keeps in
// this browser, the photos and postcards the game saved and the pictures put into picture frames and the Wanted Poster,
// as thumbnails newest first (All, Photos, Frame pictures). A click (Enter, Space, a tap) shows one larger, with
// Previous, Next, Put in a frame..., Download and Delete; Download all gives one ZIP of them all as BMP files. The data
// is browser-picture-gallery.js's; nothing is stored or cached here: a thumbnail is the package's own small JPEG XL
// picture decoded in the codec worker when its cell is near the screen, released when the window closes.
// - Put in a frame...: the frames of the room the player is in, each by its name, where it hangs and the picture it
//   shows; the chosen one gets the picture through its own Select a Picture (game().put, browser-picture-gallery-runtime.js),
//   and the window closes so the frame can be seen. Without a running game the button says why.
// - Delete: a question; a frame picture a frame shows names where (this room, elsewhere) and that those frames will
//   show the game's own picture: this room's at once (game().removePicture), the others at their next build. A
//   photo leaves the game's folder too, so its number is free again, as in the original.
// - choose(): the window as a picker for Select a Picture: Use this picture answers the picture's BMP.
// Keys: arrows, Home and End move in the grid, Enter or Space shows the picture; in the larger view Left and Right
// move, Delete asks, Escape goes back; Escape leaves a question first, then the larger view, then the window. Tab
// stays inside. Text is only ever set as text. Drawn as the other port panels; on a phone-sized page the grid has
// three columns (four sideways: the phone layout keeps a window 480 pixels wide) and every target is 44 pixels.
import {classicPortPanel,classicPushButton} from './browser-classic-dialog-style.js';
import {BROWSER_GAME_TOP} from './browser-game-area.js';
import {createBrowserI18n} from './browser-i18n.js';
const CELL=128,PHONE=1055,STYLED=new WeakSet();
function style(doc){
 if(STYLED.has(doc))return;STYLED.add(doc);const sheet=new doc.defaultView.CSSStyleSheet();
 sheet.replaceSync(`[data-browser-options=picture-gallery] [hidden]{display:none!important}
[data-browser-options=picture-gallery] [data-gallery-grid]{display:grid;grid-template-columns:repeat(4,${CELL+8}px);gap:6px;align-content:start;height:${3*(CELL*3/4+30)}px;overflow:auto;padding:4px;background:#fff;border:2px inset #d4d0c8}
[data-browser-options=picture-gallery] [data-gallery-cell]{display:flex;flex-direction:column;align-items:center;gap:2px;width:${CELL+8}px;padding:2px;border:1px solid transparent;background:none;font:inherit;color:inherit;cursor:pointer;text-align:center}
[data-browser-options=picture-gallery] [data-gallery-cell]:focus-visible,[data-browser-options=picture-gallery] [data-gallery-cell][aria-current=true]{border:1px dotted #000;background:#dde6f3}
[data-browser-options=picture-gallery] [data-gallery-box]{width:${CELL}px;height:${CELL*3/4}px;display:flex;align-items:center;justify-content:center;background:#ece9d8}
[data-browser-options=picture-gallery] [data-gallery-box] canvas{max-width:100%;max-height:100%;image-rendering:pixelated}
[data-browser-options=picture-gallery] [data-gallery-caption]{width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
[data-browser-options=picture-gallery] [data-gallery-view]{height:${3*(CELL*3/4+30)}px;display:flex;flex-direction:column;gap:6px}
[data-browser-options=picture-gallery] [data-gallery-big]{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;background:#ece9d8;border:2px inset #d4d0c8;overflow:hidden}
[data-browser-options=picture-gallery] [data-gallery-big] canvas{max-width:100%;max-height:100%}
[data-browser-options=picture-gallery] [data-gallery-question]{position:absolute;left:12px;right:12px;top:40px;z-index:2;padding:10px;background:#d4d0c8;border:2px outset #fff;box-shadow:2px 2px 4px #0006}
@media(max-width:${PHONE}px){[data-browser-options=picture-gallery] [data-gallery-grid]{grid-template-columns:repeat(3,1fr);height:auto;max-height:60vh}
[data-browser-options=picture-gallery] [data-gallery-cell]{width:auto;min-height:44px}
[data-browser-options=picture-gallery] [data-gallery-box]{width:100%;height:auto;aspect-ratio:4/3}
[data-browser-options=picture-gallery] [data-gallery-view]{height:auto;max-height:70vh}
[data-browser-options=picture-gallery] button{min-height:44px}}
@media(max-width:${PHONE}px) and (orientation:landscape){[data-browser-options=picture-gallery] [data-gallery-grid]{grid-template-columns:repeat(4,1fr)}}`);
 doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];
}
// gallery: createBrowserPictureGallery's. game(): the running game's side (frames, put, removePicture, removePhoto,
// references) or null; running(): whether a game runs; references(): the stored settings' frame pictures when none runs
// (browserPictureFrameReferences); remove(item): deletes one when no game runs; download(file): starts a File's download
// within the press, or answers false when the press's activation is gone; normalize(bytes): a photo's BMP as the BMP
// a frame reads (the picture picker's normalization); decode(bytes): {width, height, rgba} of a picture in an old
// form for its thumbnail (the page's image decoder); notify(text): the page's status line.
export function createBrowserPictureGalleryPanel({container,gallery,game=()=>null,running=()=>false,references=()=>[],remove=null,download=()=>false,normalize=null,decode=null,notify=()=>{},i18n=createBrowserI18n(),onError=()=>{}}={}){
 if(!container?.ownerDocument)throw TypeError('Picture Gallery requires a DOM container.');
 const {t}=i18n,doc=container.ownerDocument;let active=null;
 const node=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const size=n=>n<1048576?t('pictureGallery.size.kb',{size:Math.max(1,Math.round(n/1024))}):t('pictureGallery.size.mb',{size:(n/1048576).toFixed(1)});
 const when=seconds=>{try{return new Date(seconds*1000).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});}catch{return'';}};
 function close(answer=null){const p=active;if(!p)return true;active=null;p.observer?.disconnect();p.listening.abort();p.overlay.remove();if(p.previous?.isConnected)p.previous.focus();p.done?.(answer);return true;}
 function paint(canvas,picture){canvas.width=picture.width;canvas.height=picture.height;canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(picture.rgba.buffer,picture.rgba.byteOffset,picture.rgba.length),picture.width,picture.height),0,0);}
 // choose: the window as Select a Picture's picker (answers the picture's BMP, or null).
 async function open({choose=false}={}){
  close();const previous=doc.activeElement,overlay=node('div'),{dialog,body}=classicPortPanel(doc,t('pictureGallery.title'),()=>close(),t('dialog.closeWindow'));style(doc);
  overlay.dataset.browserOptions='picture-gallery';if(choose)overlay.dataset.portOwned='true'; /*Select a Picture's own window: above that box and taking the input (browser-port-window-stacking.js)*/dialog.style.width='760px';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',t('pictureGallery.title'));dialog.tabIndex=-1;
  Object.assign(overlay.style,{position:'absolute',inset:`${BROWSER_GAME_TOP}px 0 0`,zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'transparent'});
  for(const type of ['pointerdown','pointerup','pointermove','click','wheel','keyup'])overlay.addEventListener(type,e=>e.stopPropagation());
  const p={overlay,dialog,previous,choose,items:[],tab:'all',at:-1,shown:null,observer:null,done:null,busy:false,question:null,listening:new AbortController()};active=p;
  const alive=()=>active===p,tabs=node('div'),bar=node('div'),grid=node('div'),view=node('div'),big=node('div'),details=node('p'),buttons=node('div'),lines=[node('p'),node('p')],bottom=node('div');
  tabs.setAttribute('role','tablist');Object.assign(tabs.style,{display:'flex',gap:'4px',marginBottom:'6px'});Object.assign(bar.style,{display:'flex',gap:'6px',alignItems:'center',marginBottom:'6px'});
  grid.dataset.galleryGrid='';grid.setAttribute('role','list');view.dataset.galleryView='';view.hidden=true;big.dataset.galleryBig='';details.style.margin='0';Object.assign(buttons.style,{display:'flex',flexWrap:'wrap',gap:'6px'});
  for(const line of lines){line.setAttribute('role','status');Object.assign(line.style,{margin:'4px 0 0',minHeight:'13px'});}
  Object.assign(bottom.style,{display:'flex',justifyContent:'flex-end',marginTop:'8px'});
  const say=(text,i=0)=>{if(alive())lines[i].textContent=text??'';};
  const button=(label,action)=>{const b=classicPushButton(doc,label);b.addEventListener('click',()=>{if(!b.disabled&&alive()&&!p.busy)void run(action);});return b;};
  async function run(action){p.busy=true;try{await action();}catch(error){onError(error);say(t('pictureGallery.failed',{message:String(error?.message??error)}));}finally{p.busy=false;}}
  const list=()=>p.items.filter(item=>p.tab==='all'||(p.tab==='photos')===(item.kind==='photo'));
  const label=item=>item.kind==='photo'?item.name:item.name??t('pictureGallery.framePicture');
  // Tabs and the grid; each cell draws its thumbnail when it comes near the screen, at most as many decodes at once as
  // the codec slots (the keeper's queue).
  const tabButtons=['all','photos','frames'].map(id=>{const b=classicPushButton(doc,'');b.setAttribute('role','tab');b.dataset.galleryTab=id;b.addEventListener('click',()=>{p.tab=id;draw();});tabs.append(b);return b;});
  const all=button(t('pictureGallery.downloadAll'),downloadAll);bar.append(all);
  function draw(){
   const counts={all:p.items.length,photos:p.items.filter(i=>i.kind==='photo').length,frames:p.items.filter(i=>i.kind==='frame').length};
   tabButtons.forEach(b=>{b.textContent=t('pictureGallery.tab.'+b.dataset.galleryTab,{count:counts[b.dataset.galleryTab]});b.setAttribute('aria-selected',String(b.dataset.galleryTab===p.tab));});
   all.disabled=!list().length;grid.replaceChildren();p.observer?.disconnect();
   const shown=list();if(!shown.length){const empty=node('p',t(p.items.length?'pictureGallery.emptyTab':'pictureGallery.empty'));empty.style.gridColumn='1 / -1';grid.append(empty);return;}
   p.observer=new doc.defaultView.IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){p.observer.unobserve(e.target);void thumb(e.target);}},{root:grid,rootMargin:'200px'});
   shown.forEach((item,i)=>{const cell=node('button'),box=node('div'),caption=node('span',label(item));cell.type='button';cell.dataset.galleryCell=item.kind+':'+item.key;cell.setAttribute('role','listitem');cell.title=label(item);cell.setAttribute('aria-label',t('pictureGallery.cell',{name:label(item),width:item.width??'?',height:item.height??'?'}));
    box.dataset.galleryBox='';caption.dataset.galleryCaption='';if(item.damaged)caption.textContent=t('pictureGallery.damaged');cell.append(box,caption);cell.item=item;
    cell.addEventListener('click',()=>{if(alive()&&!p.busy)show(list().findIndex(x=>x.kind===item.kind&&x.key===item.key));});cell.addEventListener('focus',()=>{p.at=i;});grid.append(cell);p.observer.observe(cell);});
  }
  async function thumb(cell){
   const item=cell.item,box=cell.firstChild;if(!alive()||!box||item.damaged)return;
   try{const picture=await gallery.thumbnail(item)??(decode?await decode(await gallery.file(item),CELL*2):null);if(!picture||!alive())return;const canvas=node('canvas');paint(canvas,picture);box.replaceChildren(canvas);}
   catch{if(alive())box.replaceChildren(node('span',t('pictureGallery.cannotShow')));}
  }
  // The larger view: the picture itself, decoded from its package (or the page's decoder for an old form).
  async function show(i){
   const shown=list(),item=shown[i];if(!item)return;p.at=i;p.shown=item;grid.hidden=true;bar.hidden=true;tabs.hidden=true;view.hidden=false;
   const canvas=node('canvas');big.replaceChildren(node('span',t('pictureGallery.loading')));details.textContent='';
   // This picture's buttons before anything is awaited: the view is shown at once, and an earlier picture's buttons must not be.
   buttons.replaceChildren(...[button(t('pictureGallery.previous'),()=>show((i-1+shown.length)%shown.length)),button(t('pictureGallery.next'),()=>show((i+1)%shown.length)),
    ...(p.choose?[button(t('pictureGallery.use'),()=>use(item))]:[button(t('pictureGallery.put'),()=>put(item)),button(t('pictureGallery.download'),()=>downloadOne(item)),button(t('pictureGallery.delete'),()=>ask(item))]),button(t('pictureGallery.back'),back)]);
   const where=(await refs()).filter(r=>r.id===item.id);if(!alive()||p.shown!==item)return;
   details.textContent=t(item.kind==='photo'?'pictureGallery.detailsPhoto':'pictureGallery.detailsFrame',{name:label(item),width:item.width??'?',height:item.height??'?',size:size(item.size),date:when(item.time),uses:where.length?t('pictureGallery.inFrames',{count:where.length,here:where.filter(r=>r.here).length}):''});
   try{const bytes=await gallery.bmp(item);if(!alive()||p.shown!==item)return;const blob=new Blob([bytes],{type:'image/bmp'}),bitmap=await doc.defaultView.createImageBitmap(blob);canvas.width=bitmap.width;canvas.height=bitmap.height;canvas.getContext('2d').drawImage(bitmap,0,0);bitmap.close();big.replaceChildren(canvas);}
   catch{if(alive()&&p.shown===item)big.replaceChildren(node('span',t('pictureGallery.cannotShow')));}
  }
  function back(){p.shown=null;view.hidden=true;grid.hidden=false;bar.hidden=false;tabs.hidden=false;const cells=[...grid.querySelectorAll('[data-gallery-cell]')];(cells[p.at]??cells[0])?.focus();}
  async function refs(){try{const owner=game();return owner&&running()?await owner.references():references();}catch{return[];}}
  async function reload(){p.items=await gallery.items();if(!alive())return;draw();}
  // A question over the top of the window: lines of text and its buttons; answers the button chosen (null: Escape).
  function question(text,choices){return new Promise(resolve=>{const box=node('div'),words=node('p',text),row=node('div');box.dataset.galleryQuestion='';box.setAttribute('role','alertdialog');words.style.margin='0 0 8px';Object.assign(row.style,{display:'flex',flexWrap:'wrap',gap:'6px'});
   const done=value=>{box.remove();p.question=null;resolve(value);};p.question=()=>done(null);
   for(const [value,text2]of choices){const b=classicPushButton(doc,text2);b.addEventListener('click',()=>done(value));row.append(b);}
   box.append(words,row);dialog.append(box);row.querySelector('button')?.focus();});}
  async function downloadOne(item){const bytes=await gallery.bmp(item),file=new File([bytes],gallery.name(item),{type:'image/bmp'});if(download(file))say(t('pictureGallery.downloaded',{name:file.name,size:size(file.size)}));else offer(file);}
  async function downloadAll(){
   const controller=new AbortController(),shown=list();say(t('pictureGallery.preparing',{done:0,all:shown.length}),1);
   const made=await gallery.zip(shown,{signal:controller.signal,progress:(done,count)=>say(t('pictureGallery.preparing',{done,all:count}),1)});
   say(made.skipped.length?t('pictureGallery.leftOut',{count:made.skipped.length}):'',1);if(!made.count)return;offer(made.file);
  }
  // A file made after the press's activation is gone: a Save button for a second press.
  function offer(file){const save=classicPushButton(doc,t('pictureGallery.save',{name:file.name}));save.dataset.gallerySave='';save.addEventListener('click',()=>{if(download(file)){save.remove();say(t('pictureGallery.downloaded',{name:file.name,size:size(file.size)}));}});bar.hidden=false;bar.append(save);save.focus();}
  async function use(item){const bytes=await gallery.bmp(item);close(item.kind==='photo'&&normalize?await normalize(bytes):bytes);}
  async function put(item){
   const owner=game();if(!owner||!running()){say(t('pictureGallery.notRunning'));return;}
   const frames=await owner.frames();if(!frames.length){say(t('pictureGallery.noFrame'));return;}
   const same=name=>frames.filter(f=>f.name===name).length>1,where=f=>t(f.hanging?'pictureGallery.onWall':'pictureGallery.onFloor')+(same(f.name)?' '+t('pictureGallery.position',{n:frames.filter(g=>g.name===f.name).indexOf(f)+1}):'');
   const token=await question(t('pictureGallery.chooseFrame'),[...frames.map(f=>[f.token,f.name+', '+where(f)]),[null,t('pictureGallery.cancel')]]);if(!token)return;
   const bytes=await gallery.bmp(item),picture=item.kind==='photo'&&normalize?await normalize(bytes):bytes,done=await owner.put({token,answer:{bytes:picture}});
   if(!done.ok){say(t('pictureGallery.putRefused.'+(['busy','gone','refused'].includes(done.code)?done.code:'refused')));return;}
   close();notify(t('pictureGallery.putDone',{frame:frames.find(f=>f.token===token).name}));
  }
  async function ask(item){
   const where=item.kind==='frame'?(await refs()).filter(r=>r.id===item.id):[],here=where.filter(r=>r.here).length;
   const text=item.kind==='frame'&&where.length?t('pictureGallery.deleteUsed',{name:label(item),here,elsewhere:where.length-here}):t('pictureGallery.deleteAsk',{name:label(item)});
   if(await question(text,[[true,t('pictureGallery.delete')],[false,t('pictureGallery.cancel')]])!==true)return;
   const owner=game(),result=owner&&running()?await(item.kind==='frame'?owner.removePicture({id:item.id}):owner.removePhoto({key:item.key,expectedId:item.id})):await remove(item);
   if(result?.ok===false){say(t('pictureGallery.deleteRefused.'+(result.code==='busy'?'busy':'gone')));return;}
   say(t('pictureGallery.deleted',{name:label(item)}));await reload();if(!list().length)back();else if(p.shown)await show(Math.min(p.at,list().length-1));
  }
  dialog.addEventListener('keydown',event=>{
   if(event.key==='Escape'){event.preventDefault();event.stopPropagation();if(p.question)p.question();else if(p.shown)back();else close();return;}
   if(p.question||p.busy)return;
   if(p.shown){if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();const n=list().length;void show((p.at+(event.key==='ArrowLeft'?n-1:1))%n);}else if(event.key==='Delete'&&!p.choose){event.preventDefault();void run(()=>ask(p.shown));}return;}
   const cells=[...grid.querySelectorAll('[data-gallery-cell]')],columns=Math.max(1,Math.round(grid.clientWidth/(cells[0]?.offsetWidth+6||CELL)));let at=cells.indexOf(doc.activeElement);
   const move={ArrowRight:1,ArrowLeft:-1,ArrowDown:columns,ArrowUp:-columns}[event.key];
   if(move!==undefined&&cells.length){event.preventDefault();cells[Math.max(0,Math.min(cells.length-1,(at<0?0:at)+move))].focus();}
   else if(event.key==='Home'&&cells.length){event.preventDefault();cells[0].focus();}else if(event.key==='End'&&cells.length){event.preventDefault();cells.at(-1).focus();}
   else if(event.key==='Tab'){const focusable=[...dialog.querySelectorAll('button:not([disabled]):not([hidden])')].filter(b=>b.offsetParent!==null);if(!focusable.length)return;const i=focusable.indexOf(doc.activeElement);if(event.shiftKey&&i<=0){event.preventDefault();focusable.at(-1).focus();}else if(!event.shiftKey&&i===focusable.length-1){event.preventDefault();focusable[0].focus();}}
  });
  doc.defaultView.addEventListener('focus',()=>{if(alive()&&!p.busy&&!p.shown&&!p.question)void reload();},{signal:p.listening.signal}); //another tab may have changed the stores
  view.append(big,details,buttons);bottom.append(classicPushButton(doc,t('pictureGallery.close')));bottom.firstChild.addEventListener('click',()=>close());
  body.append(tabs,bar,grid,view,...lines,bottom);overlay.append(dialog);container.append(overlay);
  say(t('pictureGallery.reading'));
  try{await reload();say(running()?'':t('pictureGallery.notRunningLine'));}catch(error){onError(error);say(t('pictureGallery.failed',{message:String(error?.message??error)}));}
  (grid.querySelector('[data-gallery-cell]')??dialog).focus();
  return choose?new Promise(resolve=>{p.done=resolve;}):null;
 }
 return{open,close:()=>close(),choose:()=>open({choose:true})};
}
