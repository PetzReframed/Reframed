// File > Picture Gallery... (port addition, command 61404; also an alternate press on the Case's camera button, the
// Petz Photo dialog's Gallery and Select a Picture's Picture Gallery...): the pictures a player keeps in this
// browser, the photos and postcards the game saved and the pictures put into picture frames and the Wanted Poster.
// The data is browser-picture-gallery.js's; no picture is stored or cached here beyond the window's life.
// - Toolbar: search by name; Show (all, photos, frame pictures, favorites, each room photos were taken in); Sort; Add
//   pictures... (BMP, PNG and JPEG XL files from the computer, read by the picture picker's reader and stored as frame
//   pictures: add); Slideshow; Details.
// - Grid: as many columns as fit, and only the rows near the view are in the document (rows are made and dropped as
//   the grid scrolls). A thumbnail is the package's small JPEG XL picture, decoded in the codec worker when its row
//   comes near, at most two at a time, the newest request first, and held while the window is open (the oldest
//   dropped past THUMBS). The grid is one tab stop (an ARIA layout grid: grid, row, gridcell, aria-activedescendant):
//   arrows, Home, End, Ctrl+Home, Ctrl+End, Page Up and Page Down move; Enter opens; Space selects; Shift with a move
//   extends; Ctrl+A selects all; Delete deletes; F marks a favorite; F2 renames; I shows the details. A click or tap
//   selects a picture (alone); a second click or tap on it opens it; its corner box, or Ctrl+click, adds it to or takes
//   it from the selection; Shift+click selects a range.
// - Selection bar: how many are shown or selected, Select all, Clear selection; Download as with its formats in view
//   (JPEG XL, the form the pictures are kept in, first and chosen until the player chooses another; PNG, BMP, GIF); and
//   Download (one file, or one ZIP), Favorite and Delete for the selection (one question for them all); with nothing
//   selected, Download all of what is shown, and Favorite, Delete and Clear selection greyed. The toolbar and the bar
//   share one grid on a computer (the top area, below).
// - Details: the active picture's name, kind, format, size, date, room and the frames that show it, with its actions
//   (Open, Copy Picture, Rename..., Favorite, Put in a frame..., Download, Delete; as a picker, Use this picture).
//   Right-click or Shift+F10 opens actions for one picture. Ctrl+C copies its full-size PNG.
// - Viewer: the picture at fit (a small one enlarged by a whole factor), its place ("12 of 63"), Previous and Next
//   (wrapping), Zoom in, Zoom out and Fit (+, -, 0, Ctrl+wheel, two fingers), dragging to pan, a swipe at fit for
//   the next or previous one, and a slideshow (Play / Pause first in its order; any key or press stops it).
// - Put in a frame...: the frames of the room the player is in; the chosen one gets the picture through its own Select
//   a Picture (game().put, browser-picture-gallery-runtime.js), and the window closes so the frame can be seen.
// - Delete: a question; frame pictures that frames show are counted in it: this room's frames show the game's own
//   picture at once (game().removePicture), the others at their next build. A photo leaves the game's folder too.
// - Another tab: when an action finds its picture changed or deleted there (gallery.watch, or a delete refused as
//   gone), the window says so and then reads its list again by itself; a viewer of a picture that is gone goes back
//   to the grid.
// Escape leaves a question first, then the viewer, then a selection, then the window. Tab stays inside. Text is only
// ever set as text. Drawn as the other port panels; on a phone-sized page the grid has three columns and every target
// is 44 pixels; sideways the grid has four, with the selection bar under it, and the viewer's buttons stand beside the
// picture (the order of the Tab key is the same).
import {classicPortPanel,classicPushButton,classicOptionsFooter} from './browser-classic-dialog-style.js';
import {BROWSER_GAME_TOP} from './browser-game-area.js';
import {createBrowserI18n} from './browser-i18n.js';
import {browserRefusalText} from './browser-refusal.js';
import {browserPictureGalleryView,browserPictureGalleryTitle,browserPictureGalleryRoomCounts,browserPictureGalleryCounts,browserPictureGalleryDeletion,BROWSER_PICTURE_GALLERY_SORTS,BROWSER_PICTURE_GALLERY_FORMATS} from './browser-picture-gallery.js';
export const BROWSER_PICTURE_GALLERY_SORT_KEY='petz-port.gallery-sort',BROWSER_PICTURE_GALLERY_FORMAT_KEY='petz-port.gallery-download',BROWSER_PICTURE_GALLERY_DETAILS_KEY='petz-port.gallery-details';
const CELL=128,GAP=6,PHONE=1055,OVERSCAN=2,SLIDE_MS=4000,ADD_LIMIT=100,DOUBLE_MS=500,ZOOM_MAX=16,STYLED=new WeakSet(),G='[data-browser-options=picture-gallery]';
function style(doc){
 if(STYLED.has(doc))return;STYLED.add(doc);const sheet=new doc.defaultView.CSSStyleSheet();
 sheet.replaceSync(`${G} [hidden]{display:none!important}
${G} [data-gallery-top]{flex:none;display:grid;grid-template-columns:minmax(0,1fr) repeat(6,auto);gap:6px;margin-bottom:8px}
${G} [data-gallery-tools],${G} [data-gallery-bar]{grid-column:1/-1;display:grid;grid-template-columns:subgrid;align-items:center}
${G} [data-gallery-group]{display:flex;gap:6px;align-items:center;min-width:0}
${G} [data-gallery-group=search],${G} [data-gallery-group=pick]{grid-column:1}
${G} [data-gallery-sep]{width:2px;height:23px;box-sizing:border-box;margin:0 3px;border-left:1px solid #808080;border-right:1px solid #fff}
${G} [data-gallery-sep=a]{grid-column:2}
${G} [data-gallery-sep=b]{grid-column:4}
${G} [data-gallery-group=find],${G} [data-gallery-group=format]{grid-column:3}
${G} [data-gallery-group=end],${G} [data-gallery-group=act]{display:contents}
${G} [data-gallery-add-button],${G} [data-gallery-download]{grid-column:5}
${G} [data-gallery-slideshow],${G} [data-gallery-favorite]{grid-column:6}
${G} [data-gallery-details],${G} [data-gallery-delete]{grid-column:7}
${G} [data-gallery-top] .nd-push{justify-self:stretch;white-space:nowrap}
${G} [data-gallery-tools] label{flex:1 1 auto;display:flex;align-items:center;gap:4px;min-width:0}
${G} [data-gallery-tools] select{flex:1 1 auto;min-width:0;height:23px;box-sizing:border-box;background-position:right 3px center}
${G} [data-gallery-search]{flex:1 1 auto;min-width:0;height:23px;box-sizing:border-box;font:inherit;appearance:none;border:2px inset #d4d0c8;border-radius:0;background:#fff;padding:0 3px}
${G} [data-gallery-count]{white-space:nowrap;margin-left:4px}
${G} [data-gallery-formats],${G} [data-gallery-radios]{display:flex;gap:10px;align-items:center;min-height:23px}
${G} [data-gallery-formats] button{gap:4px;white-space:nowrap}
${G} [data-gallery-main]{flex:1 1 auto;min-height:0;display:flex;gap:8px}
${G} [data-gallery-grid]{flex:1 1 auto;min-width:0;position:relative;overflow-y:auto;overflow-x:hidden;background:#fff;border:2px inset #d4d0c8;outline:none}
${G} [data-gallery-rows]{position:relative}
${G} [role=row]{position:absolute;left:${GAP}px;right:0;display:flex;gap:${GAP}px}
${G} [data-gallery-cell]{position:relative;flex:none;box-sizing:border-box;padding:2px;border:1px solid transparent;text-align:center;cursor:default;overflow:hidden;user-select:none}
${G} [data-gallery-cell][aria-selected=true]{background:#316ac5;color:#fff}
${G} [data-gallery-cell][data-active]{border:1px dotted #808080}
${G} [data-gallery-grid]:focus-visible [data-gallery-cell][data-active]{border:1px solid #000;outline:2px solid #000;outline-offset:-3px}
${G} [data-gallery-box]{display:flex;align-items:center;justify-content:center;background:#ece9d8;overflow:hidden}
${G} [data-gallery-box] canvas{max-width:100%;max-height:100%;image-rendering:pixelated}
${G} [data-gallery-alpha]{background:repeating-conic-gradient(#c8c8c8 0 25%,#fff 0 50%) 0 0/16px 16px}
${G} [data-gallery-caption]{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:16px}
${G} [data-gallery-pick]{position:absolute;left:3px;top:3px;width:24px;height:24px;display:flex;align-items:center;justify-content:center;cursor:pointer}
${G} [data-gallery-pick]::before{content:'';width:13px;height:13px;box-sizing:border-box;background:#fff;border:1px solid #404040;box-shadow:inset 1px 1px #808080}
${G} [aria-selected=true] [data-gallery-pick]::before{content:'\\2713';color:#000;font:bold 11px/11px Tahoma,sans-serif;text-align:center}
${G} [data-gallery-star],${G} [data-gallery-used]{position:absolute;top:4px;right:5px;width:16px;height:16px;font:14px/16px Tahoma,sans-serif;text-align:center;color:#b8860b;background:#fff;border:1px solid #808080;box-sizing:border-box;line-height:13px}
${G} [data-gallery-used]{top:23px;color:#000;font-size:11px}
${G} [data-gallery-empty]{position:absolute;left:8px;right:8px;top:8px;margin:0}
${G} [data-gallery-side]{flex:none;width:220px;overflow:auto;box-sizing:border-box;padding:6px 8px;border:2px inset #d4d0c8;background:#ece9d8}
${G} [data-gallery-side] h3{margin:0 0 6px;font:inherit;font-weight:bold;overflow-wrap:anywhere}
${G} [data-gallery-side] dl{margin:0 0 10px;display:grid;grid-template-columns:auto 1fr;gap:3px 8px}
${G} [data-gallery-side] dt{color:#404040}
${G} [data-gallery-side] dd{margin:0;overflow-wrap:anywhere}
${G} [data-gallery-acts]{display:flex;flex-direction:column;gap:4px}
${G} [data-file-menu] button:disabled{color:#808080!important;background:transparent!important}
${G} [data-gallery-view]{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:6px}
${G} [data-gallery-big]{flex:1 1 auto;min-height:0;position:relative;overflow:auto;background-color:#ece9d8;border:2px inset #d4d0c8;touch-action:none;display:flex}
${G} [data-gallery-big] canvas{flex:none;margin:auto;display:block}
${G} [data-gallery-big] span{margin:auto}
${G} [data-gallery-controls]{display:flex;flex-wrap:wrap;gap:6px}
${G} [data-gallery-foot]{flex:none;display:flex;gap:8px;align-items:flex-end;margin-top:6px}
${G} [data-gallery-lines]{flex:1 1 auto;min-width:0}
${G} [data-gallery-lines] p{margin:0;min-height:13px}
${G} [data-gallery-question]{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);width:min(460px,calc(100% - 24px));max-height:calc(100% - 64px);overflow:auto;box-sizing:border-box;z-index:2;padding:10px;background:#d4d0c8;border:2px outset #fff;box-shadow:2px 2px 4px #0006}
${G} [data-gallery-question] input{width:100%;height:21px;box-sizing:border-box;margin-bottom:8px;font:inherit;appearance:none;border:2px inset #d4d0c8;border-radius:0;background:#fff;padding:0 3px}
@media(max-width:${PHONE}px){${G} [data-gallery-main]{flex-direction:column;flex:none}
${G} [data-file-menu] button{min-height:44px}
${G} [data-gallery-top]{display:contents}
${G} [data-gallery-tools],${G} [data-gallery-bar]{flex:none;display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:6px}
${G} [data-gallery-group],${G} [data-gallery-group=end],${G} [data-gallery-group=act]{display:flex;flex:1 1 100%;flex-wrap:wrap;margin:0}
${G} [data-gallery-sep]{display:none}
${G} [data-gallery-group]>button{flex:1 1 auto;min-width:0!important;margin:0}
${G} [data-gallery-group=pick]>button{flex:0 1 auto}
${G} [data-gallery-tools] label{flex:1 1 40%;flex-direction:row!important;align-items:center!important}
${G} [data-gallery-tools] label select{flex:1 1 auto;min-width:0}
${G} [data-gallery-tools] select{height:44px}
${G} [data-gallery-search]{flex:1 1 100%;width:100%;height:44px;font-size:16px}
${G} [data-gallery-count]{flex:1 1 auto;min-width:0;margin-left:4px;white-space:normal}
${G} [data-gallery-formats]{flex:1 1 100%;flex-wrap:wrap;gap:0 10px;min-height:44px}
${G} [data-gallery-radios]{flex:1 1 auto;gap:0 4px;min-height:44px}
${G} [data-gallery-formats] button{flex:1 1 auto;min-width:0!important;padding:0 2px!important;white-space:nowrap!important}
${G} [data-gallery-grid]{flex:none;height:46vh}
${G} [data-gallery-side]{width:auto;overflow:visible}
${G} [data-gallery-acts]{flex-direction:row;flex-wrap:wrap}
${G} [data-gallery-acts] button{flex:1 1 40%}
${G} [data-gallery-view]{flex:none}
${G} [data-gallery-big]{flex:none;height:44vh}
${G} [data-gallery-controls] button{flex:1 1 30%;min-width:0!important;padding:8px 2px!important}
${G} [data-gallery-controls] button:nth-child(n+4){flex:1 1 22%}
${G} [data-gallery-foot]{align-items:center}
${G} [data-gallery-lines]{flex:1 1 160px}
${G} [data-gallery-question]{left:12px;top:52px;width:calc(100% - 24px);transform:none}
${G} [data-gallery-question] button{min-height:44px!important;height:auto!important;min-width:96px!important;padding:8px 12px!important;white-space:normal!important}
${G} [data-gallery-question] input{height:44px;font-size:16px}
${G} [data-gallery-pick]{width:44px;height:44px;left:0;top:0}
${G} [data-gallery-pick]::before{width:20px;height:20px}
${G} [aria-selected=true] [data-gallery-pick]::before{font-size:16px;line-height:18px}
${G} button{min-height:44px}
${G} .nd-push{min-height:44px!important;height:auto!important}
${G} .nd-scroll{scroll-padding-bottom:96px!important}}
@media(max-width:${PHONE}px) and (orientation:landscape){${G} [data-gallery-group=search]{flex:1 1 140px}
${G} [data-gallery-group=find]{flex:2 1 260px}
${G} [data-gallery-search]{flex:1 1 120px;width:auto}
${G} [data-gallery-tools] label{flex:1 1 25%}
${G} [data-gallery-bar]{margin:6px 0 0}
${G} [data-gallery-view]{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px}
${G} [data-gallery-place]{grid-column:1/-1}
${G} [data-gallery-big]{height:auto;min-height:150px}
${G} [data-gallery-controls]{display:grid;grid-template-columns:repeat(3,82px);align-content:start}}`);
 doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];
}
// gallery: createBrowserPictureGallery's. game(): the running game's side (frames, put, removePicture, removePhoto,
// references) or null; running(): whether a game runs; references(): the stored settings' frame pictures when none runs
// (browserPictureFrameReferences); remove(item): deletes one when no game runs; download(file): starts a File's download
// within the press, or answers false when the press's activation is gone; normalize(bytes): a photo's BMP as the BMP
// a frame reads (the picture picker's normalization); decode(bytes): {width, height, rgba} of a picture in an old
// form for its thumbnail (the page's image decoder); add(file): stores a BMP, PNG or JPEG XL file of the player's as a frame
// picture (rejects with the picker's reason for a file it does not take); preferences: {get(key), set(key, value)}
// for the kept choices (sort, download form, details); notify(text): the page's status line. A failure, and the reason
// a file is not added, is said in the window's words: a refusal of the picture and photo stores is the catalog's
// (browser-refusal.js browserRefusalText), any other error its message.
export function createBrowserPictureGalleryPanel({container,gallery,game=()=>null,running=()=>false,references=()=>[],remove=null,download=()=>false,normalize=null,decode=null,add=null,preferences=null,notify=()=>{},i18n=createBrowserI18n(),onError=()=>{},onClose=()=>{},photoAlbum=false}={}){
 if(!container?.ownerDocument)throw TypeError('Picture Gallery requires a DOM container.');
 const {t}=i18n,doc=container.ownerDocument,view=doc.defaultView;let active=null,serial=0;
 const downloadFormats=BROWSER_PICTURE_GALLERY_FORMATS;
 const node=(tag,text)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 const size=n=>n<1048576?t('pictureGallery.size.kb',{size:Math.max(1,Math.round(n/1024))}):t('pictureGallery.size.mb',{size:(n/1048576).toFixed(1)});
 const when=seconds=>{try{return new Date(seconds*1000).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});}catch{return'';}};
 const kept=(key,allowed,fallback)=>{let value=null;try{value=preferences?.get(key)??null;}catch{}return allowed.includes(value)?value:fallback;},keep=(key,value)=>{try{preferences?.set(key,value);}catch{}};
 const phone=()=>view.matchMedia?.(`(max-width:${PHONE}px)`).matches===true;
 function close(answer=null){const p=active;if(!p)return true;active=null;p.stop();p.unwatch?.();p.resize?.disconnect();p.listening.abort();p.overlay.remove();if(p.previous?.isConnected)p.previous.focus();p.done?.(answer);onClose();return true;}
 function paint(canvas,picture){canvas.width=picture.width;canvas.height=picture.height;canvas.getContext('2d').putImageData(new view.ImageData(new Uint8ClampedArray(picture.rgba.buffer,picture.rgba.byteOffset,picture.rgba.length),picture.width,picture.height),0,0);}
 // choose: the window as Select a Picture's picker (answers the picture's BMP, or null).
 async function open({choose=false}={}){
  // It opens as large as the game area lets it; its size grip makes it smaller down to 640 by 480 pixels, or larger
  // where the area has room (the grid and the viewer lay themselves out again: the ResizeObserver below).
  close();const previous=doc.activeElement,overlay=node('div'),{dialog,body}=classicPortPanel(doc,t('pictureGallery.title'),()=>close(),t('dialog.closeWindow'),{minimum:()=>({width:Math.min(640,dialog.offsetWidth),height:Math.min(480,dialog.offsetHeight)})});style(doc);
  overlay.dataset.browserOptions='picture-gallery';if(choose)overlay.dataset.portOwned='true'; /*Select a Picture's own window: above that box and taking the input (browser-port-window-stacking.js)*/
  Object.assign(dialog.style,{width:'1000px',height:'720px',pointerEvents:'auto'});dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',t('pictureGallery.title'));dialog.tabIndex=-1;
  Object.assign(body.style,{display:'flex',flexDirection:'column'});
  Object.assign(overlay.style,{position:'absolute',inset:photoAlbum?'0':`${BROWSER_GAME_TOP}px 0 0`,zIndex:'10000',display:'flex',alignItems:'center',justifyContent:'center',padding:'12px',boxSizing:'border-box',background:'transparent'});
  for(const type of ['pointerdown','pointerup','pointermove','click','wheel','keyup'])overlay.addEventListener(type,e=>e.stopPropagation());
  const p={overlay,dialog,previous,choose,items:[],shown:[],refs:[],frames:[],show:'all',search:'',sort:kept(BROWSER_PICTURE_GALLERY_SORT_KEY,BROWSER_PICTURE_GALLERY_SORTS,'newest'),format:kept(BROWSER_PICTURE_GALLERY_FORMAT_KEY,downloadFormats,downloadFormats[0]),details:kept(BROWSER_PICTURE_GALLERY_DETAILS_KEY,['on','off'],phone()?'off':'on')==='on',
   at:0,anchor:0,selected:new Set(),viewing:false,zoom:null,playing:false,timer:0,done:null,busy:false,question:null,stale:false,stop:()=>{},unwatch:null,resize:null,listening:new AbortController()};active=p;
  const alive=()=>active===p,prefix='gallery'+(++serial)+'-',id=item=>item.kind+':'+item.key,title=item=>browserPictureGalleryTitle(item,t('pictureGallery.framePicture')),current=()=>p.shown[p.at]??null;
  const top=node('div'),tools=node('div'),bar=node('div'),main=node('div'),grid=node('div'),rows=node('div'),side=node('aside'),viewer=node('div'),head=node('p'),big=node('div'),controls=node('div'),lines=[node('p'),node('p')],bottom=node('div'),count=node('span');
  top.dataset.galleryTop='';tools.dataset.galleryTools='';tools.setAttribute('role','toolbar');tools.setAttribute('aria-label',t('pictureGallery.tools'));bar.dataset.galleryBar='';main.dataset.galleryMain='';
  grid.dataset.galleryGrid='';grid.tabIndex=0;grid.setAttribute('role','grid');grid.setAttribute('aria-label',t('pictureGallery.grid'));grid.setAttribute('aria-multiselectable',String(!choose));rows.dataset.galleryRows='';grid.append(rows);
  side.dataset.gallerySide='';side.setAttribute('aria-label',t('pictureGallery.details'));viewer.dataset.galleryView='';viewer.hidden=true;head.style.margin='0';head.dataset.galleryPlace='';head.setAttribute('aria-live','polite');big.dataset.galleryBig='';big.tabIndex=0;big.setAttribute('aria-label',t('pictureGallery.picture'));controls.dataset.galleryControls='';
  count.dataset.galleryCount='';count.setAttribute('role','status');
  const texts=node('div');texts.dataset.galleryLines='';bottom.dataset.galleryFoot='';for(const line of lines){line.setAttribute('role','status');texts.append(line);}
  const say=(text,i=0)=>{if(alive())lines[i].textContent=text??'';};
  const button=(label,action)=>{const b=classicPushButton(doc,label);b.addEventListener('click',()=>{if(!b.disabled&&alive()&&!p.busy)void run(action);});return b;};
  async function run(action){p.busy=true;try{await action();}catch(error){if(error?.name!=='AbortError'){onError(error);say(t('pictureGallery.failed',{message:browserRefusalText(error,t)}));}}finally{p.busy=false;void refresh();}}
  // A listed picture was changed or deleted in another tab: once the action that found it has said so, the list is read again.
  p.changed=()=>{p.stale=true;if(!p.busy)return refresh();};
  p.unwatch=gallery.watch?.(p.changed);
  async function refresh(){
   if(!p.stale||!alive())return;p.stale=false;const was=p.viewing?current():null;try{if(!await reload())return;}catch(error){onError(error);return;}
   if(alive()&&was&&!p.shown.some(item=>id(item)===id(was)&&item.id===was.id)){back();say(t('pictureGallery.deleteRefused.gone'));}
  }
  // ---- the toolbar
  const labelled=(text,control)=>{const label=node('label');label.append(node('span',text),control);return label;};
  const search=node('input');search.type='search';search.dataset.gallerySearch='';search.placeholder=t('pictureGallery.search');search.setAttribute('aria-label',t('pictureGallery.search'));search.maxLength=80;
  search.addEventListener('input',()=>{p.search=search.value;apply();});
  const pick=(key,options,get,set)=>{const s=node('select');s.className='nd-combo';s.setAttribute('aria-label',t(key));s.fill=()=>{s.replaceChildren(...options().map(([value,text])=>{const o=node('option',text);o.value=value;return o;}));s.value=get();};s.addEventListener('change',()=>{set(s.value);s.value=get();});return s;};
  const showBox=pick('pictureGallery.show',()=>{const n=browserPictureGalleryCounts(p.items);return[['all',t('pictureGallery.show.all',{count:n.all})],['photos',t('pictureGallery.show.photos',{count:n.photos})],...(photoAlbum?[]:[['frames',t('pictureGallery.show.frames',{count:n.frames})]]),['favorites',t('pictureGallery.show.favorites',{count:n.favorites})],
    ...browserPictureGalleryRoomCounts(p.items).map(([room,count])=>['room:'+room,t('pictureGallery.show.room',{room,count})])];},()=>p.show,value=>{p.show=value;apply();});
  const sortBox=pick('pictureGallery.sort',()=>BROWSER_PICTURE_GALLERY_SORTS.map(value=>[value,t('pictureGallery.sort.'+value)]),()=>p.sort,value=>{if(BROWSER_PICTURE_GALLERY_SORTS.includes(value)){p.sort=value;keep(BROWSER_PICTURE_GALLERY_SORT_KEY,value);apply();}});
  // Download as: every format in view, one chosen (a radio group: arrows move the choice); kept for the next time.
  const formats=node('div'),formatButtons=downloadFormats.map(value=>{const b=node('button'),box=node('span'),text=node('span',t('pictureGallery.format.'+value));b.type='button';b.className='nd-check nd-radio';b.setAttribute('role','radio');b.dataset.galleryFormat=value;box.className='nd-box';text.className='nd-text';b.append(box,text);b.addEventListener('click',()=>setFormat(value));return b;});
  formats.dataset.galleryFormats='';formats.setAttribute('role','radiogroup');formats.setAttribute('aria-label',t('pictureGallery.format'));const radios=node('div');radios.dataset.galleryRadios='';radios.append(...formatButtons);formats.append(node('span',t('pictureGallery.format')),radios);
  const drawFormats=()=>{for(const b of formatButtons){const on=b.dataset.galleryFormat===p.format;b.setAttribute('aria-checked',String(on));b.tabIndex=on?0:-1;}};
  function setFormat(value){if(!downloadFormats.includes(value))return;p.format=value;keep(BROWSER_PICTURE_GALLERY_FORMAT_KEY,value);drawFormats();}
  formats.addEventListener('keydown',event=>{const move={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[event.key];if(!move)return;event.preventDefault();event.stopPropagation();const n=downloadFormats.length,next=(downloadFormats.indexOf(p.format)+move+n)%n;setFormat(downloadFormats[next]);formatButtons[next].focus();});
  const input=node('input');input.type='file';input.multiple=true;input.accept='.bmp,.png,.jxl,image/bmp,image/png,image/jxl';input.hidden=true;input.dataset.galleryAdd='';input.addEventListener('change',()=>{const files=[...input.files??[]];input.value='';if(files.length&&alive()&&!p.busy)void run(()=>addFiles(files));});
  const addButton=button(t('pictureGallery.add'),async()=>{input.click();}),showButton=button(t('pictureGallery.slideshow'),async()=>{if(p.shown.length){await show(p.at);play(true);}}),detailsButton=button(t('pictureGallery.details'),async()=>{setDetails(!p.details);});
  addButton.dataset.galleryAddButton='';showButton.dataset.gallerySlideshow='';detailsButton.dataset.galleryDetails='';
  // The top area: two rows on one grid of five columns, each group in its column in both rows (the order of the Tab key
  // is the order shown): finding (search; Show and Sort) and the gallery's own buttons (Add pictures..., Slideshow,
  // Details) over selecting (how many, Select all, Clear selection), the Download as formats and the actions on the
  // selection, or on all shown (Download, Favorite, Delete), each button as wide as the one over or under it. The
  // actions stay where they are with nothing selected (Favorite, Delete and Clear selection then greyed). On a
  // phone-sized page each group is a row of its own, and sideways the selection bar stands under the grid.
  const group=(place,...parts)=>{const g=node('div');g.dataset.galleryGroup=place;g.append(...parts);return g;},sep=at=>{const s=node('span');s.dataset.gallerySep=at;s.setAttribute('aria-hidden','true');return s;};
  tools.append(group('search',search),sep('a'),group('find',labelled(t('pictureGallery.show'),showBox),labelled(t('pictureGallery.sort'),sortBox)),sep('b'),group('end',...(choose||!add?[]:[addButton,input]),showButton,detailsButton));
  // ---- the selection bar
  const allButton=button(t('pictureGallery.selectAll'),async()=>{selectAll();grid.focus();}),clearButton=button(t('pictureGallery.clearShort'),async()=>{clearSelection();grid.focus();}),downloadButton=button('',()=>downloadMany(targets(true))),starButton=button('',()=>favorite(targets(false))),deleteButton=button('',()=>ask(targets(false)));
  downloadButton.dataset.galleryDownload='';starButton.dataset.galleryFavorite='';deleteButton.dataset.galleryDelete='';
  clearButton.setAttribute('aria-label',t('pictureGallery.clear'));clearButton.title=t('pictureGallery.clear');
  bar.append(group('pick',...(choose?[]:[allButton,clearButton]),count),...(choose?[]:[sep('a'),group('format',formats),sep('b'),group('act',downloadButton,starButton,deleteButton)]));
  top.append(tools,bar);
  const sideways=view.matchMedia?.(`(max-width:${PHONE}px) and (orientation:landscape)`),placeBar=()=>{if(sideways?.matches)main.after(bar);else top.append(bar);};
  sideways?.addEventListener?.('change',placeBar,{signal:p.listening.signal});
  function drawBar(){
   const n=p.selected.size,shown=p.shown.length;count.textContent=n?t('pictureGallery.selected',{selected:n,shown}):shown===p.items.length?t('pictureGallery.count',{count:shown}):t('pictureGallery.countOf',{shown,count:p.items.length});
   const deletable=p.shown.filter(item=>p.selected.has(id(item))&&!item.favorite).length;
   allButton.disabled=!shown||n===shown;clearButton.disabled=starButton.disabled=!n;deleteButton.disabled=!deletable;downloadButton.disabled=!shown;
   deleteButton.title=n&&!deletable?t('pictureGallery.deleteRefused.favorite'):'';
   downloadButton.textContent=n?t('pictureGallery.downloadSelected',{count:n}):t('pictureGallery.downloadAll');starButton.textContent=n?t('pictureGallery.favoriteSelected',{count:n}):t('pictureGallery.favorite');deleteButton.textContent=n?t('pictureGallery.deleteSelected',{count:deletable}):t('pictureGallery.delete');
  }
  // The pictures an action is for: the selection in the order shown; else the active one (or, for a download, all shown).
  const targets=all=>p.selected.size?p.shown.filter(item=>p.selected.has(id(item))):all?p.shown.slice():current()?[current()]:[];
  // ---- the grid: rows in the document only near the view
  const thumbs=new Map(),wanted=[];let flying=0,layout={columns:4,width:CELL,box:CELL*3/4,row:CELL*3/4+26},made=new Map();
  function measure(){
   const width=Math.max(120,grid.clientWidth-GAP),small=phone(),columns=small?(view.matchMedia('(orientation:landscape)').matches?4:3):Math.max(2,Math.floor(width/(CELL+GAP))),cell=Math.floor(width/columns)-GAP,box=Math.round(cell*3/4); //the columns share the width
   layout={columns,width:cell,box,row:box+(small?30:26)+GAP};
  }
  const rowCount=()=>Math.ceil(p.shown.length/layout.columns);
  function draw(reset=false){
   if(reset){for(const row of made.values())row.remove();made=new Map();}
   measure();const total=rowCount();rows.style.height=total*layout.row+GAP+'px';grid.setAttribute('aria-rowcount',String(total));grid.setAttribute('aria-colcount',String(layout.columns));
   const first=Math.max(0,Math.floor(grid.scrollTop/layout.row)-OVERSCAN),last=Math.min(total-1,Math.ceil((grid.scrollTop+grid.clientHeight)/layout.row)+OVERSCAN);
   for(const [r,row] of made)if(r<first||r>last){row.remove();made.delete(r);}
   for(let r=first;r<=last;r++)if(!made.has(r)){const row=makeRow(r);made.set(r,row);rows.append(row);}
   const empty=rows.querySelector('[data-gallery-empty]');if(p.shown.length)empty?.remove();else if(!empty){const none=node('p',t(p.items.length?'pictureGallery.emptyTab':photoAlbum?'oddballz.photosEmpty':'pictureGallery.empty'));none.dataset.galleryEmpty='';rows.append(none);}
   mark();pump();
  }
  function makeRow(r){
   const row=node('div');row.setAttribute('role','row');row.setAttribute('aria-rowindex',String(r+1));Object.assign(row.style,{top:r*layout.row+GAP+'px',height:layout.row-GAP+'px'});
   for(let c=0;c<layout.columns;c++){const i=r*layout.columns+c,item=p.shown[i];if(!item)break;row.append(makeCell(item,i,c));}
   return row;
  }
  function makeCell(item,i,c){
   const cell=node('div'),box=node('div'),caption=node('div',item.damaged?t('pictureGallery.damaged'):title(item)),key=id(item);
   cell.dataset.galleryCell=key;cell.dataset.index=String(i);cell.id=prefix+i;cell.setAttribute('role','gridcell');cell.setAttribute('aria-colindex',String(c+1));cell.title=title(item);cell.style.width=layout.width+'px';
   box.dataset.galleryBox='';box.style.height=layout.box+'px';if(item.alpha)box.dataset.galleryAlpha=''; /*a Transparent photo: squares show through it*/caption.dataset.galleryCaption='';cell.append(box,caption);
   if(!choose){const mark=node('div');mark.dataset.galleryPick='';mark.setAttribute('aria-hidden','true');cell.append(mark);}
   if(item.favorite){const star=node('span','\u2605');star.dataset.galleryStar='';star.setAttribute('aria-hidden','true');cell.append(star);}
   if(p.refs.some(r=>r.id===item.id&&item.kind==='frame')){const used=node('span','\u25A3');used.dataset.galleryUsed='';used.title=t('pictureGallery.usedMark');used.setAttribute('aria-hidden','true');cell.append(used);}
   const held=thumbs.get(key);if(held?.picture)fill(box,held.picture);else if(!held&&!item.damaged){thumbs.set(key,{item,picture:null,failed:false});wanted.push(key);}else if(held?.failed)box.replaceChildren(node('span',t('pictureGallery.cannotShow')));
   return cell;
  }
  // A thumbnail is shown at its own size, or twice it when that still fits; never larger.
  function fill(box,picture){const canvas=node('canvas');paint(canvas,picture);const twice=picture.width*2<=layout.width-6&&picture.height*2<=layout.box;Object.assign(canvas.style,{width:picture.width*(twice?2:1)+'px',height:picture.height*(twice?2:1)+'px'});box.replaceChildren(canvas);}
  const cellOf=key=>rows.querySelector(`[data-gallery-cell="${view.CSS.escape(key)}"]`);
  // At most two thumbnails are being made at once, the one asked for last first; one whose cell has left the document waits.
  function pump(){
   while(flying<2&&wanted.length){
    let at=wanted.length-1;while(at>=0&&!cellOf(wanted[at]))at--;if(at<0)return;
    const key=wanted.splice(at,1)[0],entry=thumbs.get(key);if(!entry)continue;flying++;
    (async()=>{try{const picture=await gallery.thumbnail(entry.item)??(decode?await decode(await gallery.file(entry.item),160):null);if(!picture)throw Error('no thumbnail');entry.picture=picture;}catch{entry.failed=true;}
     flying--;if(!alive())return;
     if(thumbs.get(key)!==entry){pump();return;}
     const cell=cellOf(key);if(cell)entry.picture?fill(cell.firstChild,entry.picture):cell.firstChild.replaceChildren(node('span',t('pictureGallery.cannotShow')));
     const limit=phone()?200:600;if(thumbs.size>limit)for(const [old,value] of thumbs){if(thumbs.size<=limit)break;if(value.picture&&!cellOf(old))thumbs.delete(old);}
     pump();})();
   }
  }
  // The active cell, the selection and each cell's name for a screen reader.
  function mark(){
   let live=null;
   for(const cell of rows.querySelectorAll('[data-gallery-cell]')){const i=Number(cell.dataset.index),item=p.shown[i];if(!item)continue;const chosen=p.selected.has(id(item));
    cell.setAttribute('aria-selected',String(chosen));if(i===p.at){cell.dataset.active='';live=cell;}else delete cell.dataset.active;
    cell.setAttribute('aria-label',t('pictureGallery.cell',{name:title(item),kind:t('pictureGallery.kind.'+item.kind),width:item.width??'?',height:item.height??'?'})+(item.favorite?', '+t('pictureGallery.favorite'):''));}
   if(live)grid.setAttribute('aria-activedescendant',live.id);else grid.removeAttribute('aria-activedescendant');
   drawBar();
  }
  function reveal(i){const r=Math.floor(i/layout.columns),top=r*layout.row,bottomEdge=top+layout.row+GAP;if(top<grid.scrollTop)grid.scrollTop=top;else if(bottomEdge>grid.scrollTop+grid.clientHeight)grid.scrollTop=bottomEdge-grid.clientHeight;}
  function setActive(i,{extend=false,keepAnchor=false}={}){
   if(!p.shown.length)return;p.at=Math.max(0,Math.min(p.shown.length-1,i));
   if(extend&&!choose){const [a,b]=[Math.min(p.anchor,p.at),Math.max(p.anchor,p.at)];p.selected=new Set(p.shown.slice(a,b+1).map(id));}else if(!keepAnchor)p.anchor=p.at;
   reveal(p.at);draw();describe();
  }
  function toggle(i){const item=p.shown[i];if(!item||choose)return;const key=id(item);if(p.selected.has(key))p.selected.delete(key);else p.selected.add(key);p.at=i;p.anchor=i;mark();describe();}
  function selectAll(){if(choose)return;p.selected=new Set(p.shown.map(id));mark();}
  function clearSelection(){p.selected=new Set();mark();}
  // What is shown, from the list read: filtered and sorted; the active picture and the selection stay with their pictures.
  function apply(){
   dismissMenu();
   const was=current(),key=was?id(was):null;p.shown=browserPictureGalleryView(p.items,{show:p.show,search:p.search,sort:p.sort,fallback:t('pictureGallery.framePicture')});
   const at=key?p.shown.findIndex(item=>id(item)===key):-1;p.at=at>=0?at:Math.min(p.at,Math.max(0,p.shown.length-1));p.anchor=p.at;
   const present=new Set(p.shown.map(id));p.selected=new Set([...p.selected].filter(k=>present.has(k)));
   draw(true);describe();
  }
  async function refs(){try{const owner=game();return owner&&running()?await owner.references():references();}catch{return[];}}
  async function roomFrames(){try{const owner=game();return owner&&running()?await owner.frames():[];}catch{return[];}}
  let revision=0;
  async function reload(){
   const mine=++revision,[items,used,frames]=await Promise.all([gallery.items(),refs(),roomFrames()]);
   if(!alive()||mine!==revision)return false;
   if(p.selected.size||thumbs.size){
    const currentItems=new Map(items.map(item=>[id(item),item]));
    if(p.selected.size)for(const item of p.items)if(currentItems.get(id(item))?.id!==item.id)p.selected.delete(id(item));
    for(const [key,entry] of thumbs){
     const now=currentItems.get(key);
     if(now&&now.id===entry.item.id)entry.item=now;
     else thumbs.delete(key);
    }
    for(let i=wanted.length-1;i>=0;i--)if(!thumbs.has(wanted[i]))wanted.splice(i,1);
   }
   if(p.show.startsWith('room:')&&!items.some(item=>item.room===p.show.slice(5)))p.show='all';
   p.items=items;p.refs=used;p.frames=frames;showBox.fill();apply();if(p.viewing&&current())void show(p.at,true);return true;
  }
  grid.addEventListener('scroll',()=>{if(alive())draw();},{passive:true});
  // A click (or tap) selects the picture; a second one on it within DOUBLE_MS opens it. Its corner box, or Ctrl with the
  // click, adds it to or takes it from the selection; Shift takes the range from the last one clicked.
  let clicked={i:-1,time:0};
  grid.addEventListener('click',event=>{
   const cell=event.target.closest?.('[data-gallery-cell]');if(!cell||!alive()||p.busy||p.question)return;const i=Number(cell.dataset.index),item=p.shown[i];if(!item)return;grid.focus();
   if(!choose&&(event.target.closest('[data-gallery-pick]')||event.ctrlKey||event.metaKey)){clicked={i:-1,time:0};toggle(i);return;}
   if(!choose&&event.shiftKey){clicked={i:-1,time:0};const anchor=p.anchor;p.at=i;const [from,to]=[Math.min(anchor,i),Math.max(anchor,i)];p.selected=new Set(p.shown.slice(from,to+1).map(id));mark();describe();return;}
   const now=view.performance.now(),again=clicked.i===i&&now-clicked.time<DOUBLE_MS;clicked=again?{i:-1,time:0}:{i,time:now};
   p.at=i;p.anchor=i;if(!choose)p.selected=new Set([id(item)]);mark();describe();if(again)void show(i);
  });
  // ---- details: the active picture's facts and its actions
  function setDetails(on){p.details=on;keep(BROWSER_PICTURE_GALLERY_DETAILS_KEY,on?'on':'off');detailsButton.setAttribute('aria-pressed',String(on));describe();if(on&&phone()&&!side.hidden)side.scrollIntoView?.({block:'nearest'});} //on a phone the panel is under the grid
  function describe(){
   const item=current();side.hidden=!(p.details||p.viewing||choose)||!item;detailsButton.setAttribute('aria-pressed',String(p.details));if(side.hidden||!item){side.replaceChildren();return;}
   const facts=node('dl'),acts=node('div'),fact=(key,value)=>{if(value===null||value===undefined||value==='')return;const dt=node('dt',t('pictureGallery.fact.'+key)),dd=node('dd',value);dd.dataset.galleryFact=key;facts.append(dt,dd);};acts.dataset.galleryActs='';
   const here=p.frames.filter(f=>f.picture===item.id).map(f=>f.name),elsewhere=p.refs.filter(r=>r.id===item.id&&!r.here).length+Math.max(0,p.refs.filter(r=>r.id===item.id&&r.here).length-here.length);
   fact('kind',t('pictureGallery.kind.'+item.kind)+(item.alpha?', '+t('pictureGallery.transparent'):''));if(item.kind==='photo'&&item.label)fact('file',item.name);if(item.kind==='frame'&&item.label&&item.name)fact('file',item.name);
   fact('format',item.format==='jxl'?t('pictureGallery.format.jxl'):item.format?.toUpperCase());fact('pixels',t('pictureGallery.pixels',{width:item.width??'?',height:item.height??'?'}));fact('bytes',size(item.size));fact(item.kind==='photo'?'saved':'added',when(item.time));
   if(item.kind==='photo'&&!photoAlbum)fact('room',item.room??t('pictureGallery.noRoom'));
   if(item.kind==='frame')fact('frames',[here.length?t('pictureGallery.framesHere',{names:here.join(', ')}):'',elsewhere?t('pictureGallery.framesElsewhere',{count:elsewhere}):''].filter(Boolean).join('; ')||t('pictureGallery.noFrames'));
   acts.append(...pictureActions(item));
   const name=node('h3',title(item));name.dataset.galleryName='';side.replaceChildren(name,facts,acts);
  }
  function pictureActions(item,context=false){
   // Only the grid's Details pane shares the selection bar's bulk actions.
   const chosen=()=>!context&&!p.viewing&&p.selected.size?targets(false):[item];
   const action=(key,fn)=>{
    if(!context)return button(t('pictureGallery.'+key),fn);
    const b=node('button',t('pictureGallery.'+key));b.type='button';b.tabIndex=-1;b.setAttribute('role','menuitem');
    b.addEventListener('click',()=>{dismissMenu();if(alive()&&!p.busy)void run(fn);});
    return b;
   };
   const list=p.viewing?[]:[action('open',()=>show(p.at))];
   if(choose)return [...list,action('use',()=>use(item))];
   const star=action(item.favorite?'unfavorite':'favorite',()=>favorite(chosen()));
   if(!context)star.setAttribute('aria-pressed',String(item.favorite===true));
   const del=action('delete',()=>ask(chosen()));
   del.disabled=Boolean(item.favorite)&&chosen().length===1&&chosen()[0]===item;
   if(del.disabled)del.title=t('pictureGallery.deleteRefused.favorite');
   list.push(action('copy',()=>copyPicture(item)),action('rename',()=>rename(item)),star);
   if(!photoAlbum)list.push(action('put',()=>put(item)));
   return [...list,action('download',()=>downloadMany(chosen())),del];
  }
  let menu=null;
  function dismissMenu(restore=true){
   if(!menu)return;
   menu.remove();menu=null;
   if(restore)(p.viewing?big:grid).focus({preventScroll:true});
  }
  function pictureMenu(event,cell){
   event.preventDefault();event.stopPropagation();
   if(!alive()||p.busy||p.question)return;
   dismissMenu(false);play(false);clicked={i:-1,time:0};
   if(cell){p.at=p.anchor=Number(cell.dataset.index);mark();describe();}
   const item=current();if(!item)return;
   menu=node('div');menu.dataset.fileMenu='';menu.setAttribute('role','menu');menu.setAttribute('aria-label',title(item));
   const actions=pictureActions(item,true),enabled=actions.filter(b=>!b.disabled);
   menu.append(...actions);dialog.append(menu);
   const rect=dialog.getBoundingClientRect(),anchor=(cell??big).getBoundingClientRect();
   const pointer=event.type==='contextmenu'&&(event.clientX||event.clientY);
   const x=((pointer?event.clientX:anchor.left)-rect.left)*dialog.offsetWidth/rect.width;
   const y=((pointer?event.clientY:anchor.bottom)-rect.top)*dialog.offsetHeight/rect.height;
   menu.style.left=Math.max(0,Math.min(dialog.clientWidth-menu.offsetWidth,x))+'px';
   menu.style.top=Math.max(0,Math.min(dialog.clientHeight-menu.offsetHeight,y))+'px';
   menu.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&enabled.includes(e.target)&&doc.activeElement!==e.target)e.target.focus({preventScroll:true});});
   menu.addEventListener('keydown',e=>{
    e.stopPropagation();
    const i=enabled.indexOf(doc.activeElement),n=enabled.length;
    const next={ArrowUp:(i+n-1)%n,ArrowDown:(i+1)%n,Home:0,End:n-1}[e.key];
    if(Number.isInteger(next)){e.preventDefault();enabled[next].focus();}
    else if(e.key==='Escape'||e.key==='Tab'){e.preventDefault();dismissMenu();}
   });
   enabled[0].focus({preventScroll:true});
  }
  grid.addEventListener('contextmenu',e=>{const cell=e.target.closest('[data-gallery-cell]');if(cell)pictureMenu(e,cell);});
  big.addEventListener('contextmenu',e=>pictureMenu(e));
  overlay.addEventListener('pointerdown',e=>{if(menu&&!menu.contains(e.target))dismissMenu();},true);
  view.addEventListener('resize',()=>dismissMenu(),{signal:p.listening.signal});
  // ---- the viewer
  let shownPicture=null,token=0;
  const zoomOut=button(t('pictureGallery.zoomOut'),async()=>{zoom(1/1.5);}),zoomIn=button(t('pictureGallery.zoomIn'),async()=>{zoom(1.5);}),fitButton=button(t('pictureGallery.fit'),async()=>{p.zoom=null;scale();});
  const playButton=classicPushButton(doc,t('pictureGallery.play'));playButton.dataset.galleryPlay='';playButton.addEventListener('click',()=>{if(alive()&&!p.question)play(!p.playing);});
  const step=d=>{const n=p.shown.length;return n?show((p.at+d+n)%n):null;};
  controls.append(playButton,button(t('pictureGallery.previous'),()=>step(-1)),button(t('pictureGallery.next'),()=>step(1)),zoomOut,zoomIn,fitButton,button(t('pictureGallery.back'),async()=>{back();}));
  const fitScale=()=>{if(!shownPicture)return 1;const f=Math.min((big.clientWidth-8)/shownPicture.width,(big.clientHeight-8)/shownPicture.height);return f>=1?Math.max(1,Math.min(8,Math.floor(f))):Math.max(0.01,f);};
  function scale(){
   const canvas=big.querySelector('canvas');if(!canvas||!shownPicture)return;const k=p.zoom??fitScale();
   Object.assign(canvas.style,{width:Math.max(1,Math.round(shownPicture.width*k))+'px',height:Math.max(1,Math.round(shownPicture.height*k))+'px',imageRendering:k>=2?'pixelated':'auto'});
   big.dataset.galleryZoom=p.zoom===null?'fit':String(Math.round(k*100));fitButton.disabled=p.zoom===null;
  }
  function zoom(factor){if(!shownPicture)return;const fit=fitScale(),next=Math.max(Math.min(fit,1)/2,Math.min(ZOOM_MAX,(p.zoom??fit)*factor));p.zoom=Math.abs(next-fit)<0.001?null:next;scale();}
  // The picture itself, decoded from its package (or the page's decoder for an old form); its thumbnail meanwhile.
  async function show(i,same=false){
   const item=p.shown[i];if(!item)return;const mine=++token;p.at=i;p.anchor=i;p.viewing=true;main.hidden=false;grid.hidden=true;viewer.hidden=false;top.hidden=true;tools.hidden=true;bar.hidden=true;if(!same){p.zoom=null;shownPicture=null;}
   head.textContent=t('pictureGallery.place',{at:i+1,count:p.shown.length,name:title(item)});describe();
   if(item.alpha)big.dataset.galleryAlpha='';else delete big.dataset.galleryAlpha;
   if(!same){const small=thumbs.get(id(item))?.picture;if(small){const canvas=node('canvas');paint(canvas,small);shownPicture=small;big.replaceChildren(canvas);scale();}else big.replaceChildren(node('span',t('pictureGallery.loading')));if(!p.playing&&!big.contains(doc.activeElement)&&!controls.contains(doc.activeElement)&&!side.contains(doc.activeElement))big.focus();}
   try{
    let picture;
    if(item.alpha||item.format==='jxl')picture=await gallery.pixels(item); //its own pixels (a JPEG XL photo decoded in the codec worker)
    else{const bytes=await gallery.bmp(item),bitmap=await view.createImageBitmap(new view.Blob([bytes],{type:'image/bmp'}));picture=bitmap;}
    if(!alive()||mine!==token||!p.viewing){picture.close?.();return;}
    const canvas=node('canvas');if(picture.rgba)paint(canvas,picture);else{canvas.width=picture.width;canvas.height=picture.height;canvas.getContext('2d').drawImage(picture,0,0);}
    shownPicture={width:picture.width,height:picture.height};picture.close?.();big.replaceChildren(canvas);scale();
   }catch{if(alive()&&mine===token&&p.viewing){shownPicture=null;big.replaceChildren(node('span',t('pictureGallery.cannotShow')));}}
   if(alive()&&mine===token&&p.playing){view.clearTimeout(p.timer);p.timer=view.setTimeout(()=>{if(alive()&&p.playing&&p.viewing&&!p.busy&&!p.question)void step(1);},SLIDE_MS);}
  }
  function play(on){p.playing=on&&p.viewing&&p.shown.length>1;view.clearTimeout(p.timer);playButton.textContent=t(p.playing?'pictureGallery.pause':'pictureGallery.play');head.setAttribute('aria-live',p.playing?'off':'polite');if(p.playing)p.timer=view.setTimeout(()=>{if(alive()&&p.playing&&p.viewing)void step(1);},SLIDE_MS);}
  p.stop=()=>{view.clearTimeout(p.timer);p.playing=false;};
  function back(){token++;play(false);p.viewing=false;shownPicture=null;viewer.hidden=true;grid.hidden=false;top.hidden=false;tools.hidden=false;bar.hidden=false;big.replaceChildren();describe();draw(true);reveal(p.at);draw();grid.focus();}
  // Two fingers zoom; one pointer drags a zoomed picture, or at fit swipes to the next or previous one.
  const fingers=new Map();let gesture=null;
  big.addEventListener('pointerdown',event=>{if(p.playing)play(false);if(event.button!==0)return;fingers.set(event.pointerId,[event.clientX,event.clientY]);
   if(fingers.size===2){const [a,b]=[...fingers.values()];gesture={kind:'pinch',span:Math.hypot(a[0]-b[0],a[1]-b[1])||1,from:p.zoom??fitScale()};}else gesture={kind:'drag',x:event.clientX,y:event.clientY,left:big.scrollLeft,top:big.scrollTop,touch:event.pointerType!=='mouse'};
   try{big.setPointerCapture(event.pointerId);}catch{}});
  big.addEventListener('pointermove',event=>{if(!fingers.has(event.pointerId)||!gesture)return;fingers.set(event.pointerId,[event.clientX,event.clientY]);
   if(gesture.kind==='pinch'&&fingers.size===2){const [a,b]=[...fingers.values()],fit=fitScale(),next=Math.max(Math.min(fit,1)/2,Math.min(ZOOM_MAX,gesture.from*Math.hypot(a[0]-b[0],a[1]-b[1])/gesture.span));p.zoom=Math.abs(next-fit)<0.02?null:next;scale();}
   else if(gesture.kind==='drag'&&p.zoom!==null){big.scrollLeft=gesture.left-(event.clientX-gesture.x);big.scrollTop=gesture.top-(event.clientY-gesture.y);}});
  const lift=event=>{if(!fingers.delete(event.pointerId))return;const g=gesture;if(fingers.size===0)gesture=null;else if(g?.kind==='pinch')gesture={kind:'none'};
   if(event.type==='pointerup'&&g?.kind==='drag'&&g.touch&&p.zoom===null&&!p.busy&&!p.question){const dx=event.clientX-g.x,dy=event.clientY-g.y;if(Math.abs(dx)>=60&&Math.abs(dx)>2*Math.abs(dy))void step(dx<0?1:-1);}};
  big.addEventListener('pointerup',lift);big.addEventListener('pointercancel',lift);
  big.addEventListener('wheel',event=>{if(event.ctrlKey){event.preventDefault();zoom(event.deltaY<0?1.25:0.8);}},{passive:false});
  viewer.append(head,big,controls);
  // ---- questions over the top of the window: lines of text, an optional field, its buttons; answers the button chosen
  // (null: Escape), or the field's text for the value true. first: the button that has the focus (the least harmful).
  function question(text,choices,{field=null,first=0}={}){return new Promise(resolve=>{const box=node('div'),words=node('p',text),row=node('div'),entry=field===null?null:node('input');box.dataset.galleryQuestion='';box.setAttribute('role','alertdialog');box.setAttribute('aria-label',text);words.style.margin='0 0 8px';Object.assign(row.style,{display:'flex',flexWrap:'wrap',gap:'6px'});
   const done=value=>{box.remove();p.question=null;resolve(value===true&&entry?entry.value:value);};p.question=()=>done(null);
   if(entry){entry.type='text';entry.maxLength=80;entry.value=field;entry.setAttribute('aria-label',text);entry.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();event.stopPropagation();done(true);}});}
   const made=choices.map(([value,label])=>{const b=classicPushButton(doc,label);b.addEventListener('click',()=>done(value));row.append(b);return b;});
   box.append(words,...(entry?[entry]:[]),row);dialog.append(box);if(entry){entry.focus();entry.select();}else made[first]?.focus();});}
  // ---- actions
  async function copyPicture(item){
   play(false);
   const clipboard=view.navigator.clipboard;
   if(!clipboard?.write||!view.ClipboardItem){say(t('pictureGallery.copyUnavailable'));return;}
   // Start the clipboard write during the gesture, even when decoding takes time.
   const png=gallery.download(item,'png').then(({bytes})=>new view.Blob([bytes],{type:'image/png'}));
   try{
    await Promise.all([png,clipboard.write([new view.ClipboardItem({'image/png':png})])]);
    say(t('pictureGallery.copied',{name:title(item)}));
   }catch{
    await png; // Let the gallery report a missing or unreadable picture separately.
    say(t('pictureGallery.copyUnavailable'));
   }
  }
  const fileOf=async item=>{const made=await gallery.download(item,p.format);return{file:new view.File([made.bytes],gallery.name(item,new Set(),made.extension),{type:made.type}),note:[made.instead?t('pictureGallery.instead'):'',made.flat?t('pictureGallery.flat'):''].filter(Boolean).join(' ')};};
  const downloaded=(file,note='')=>say(t('pictureGallery.downloaded',{name:file.name,size:size(file.size)})+(note?' '+note:''));
  async function downloadMany(list){
   if(!list.length)return;
   if(list.length===1){const {file,note}=await fileOf(list[0]);if(download(file))downloaded(file,note);else offer(file,note);return;}
   say(t('pictureGallery.preparing',{done:0,all:list.length}),1);
   const made=await gallery.zip(list,{format:p.format,progress:(done,all)=>say(t('pictureGallery.preparing',{done,all}),1)});
   say([made.skipped.length?t('pictureGallery.leftOut',{count:made.skipped.length}):'',made.instead?t('pictureGallery.insteadMany',{count:made.instead}):''].filter(Boolean).join(' '),1);if(!made.count)return;offer(made.file);
  }
  // A file made after the press's activation is gone: a Save button for a second press.
  function offer(file,note){for(const old of bottom.querySelectorAll('[data-gallery-save]'))old.remove();const save=classicPushButton(doc,t('pictureGallery.save',{name:file.name}));save.dataset.gallerySave='';save.addEventListener('click',()=>{if(download(file)){save.remove();downloaded(file,note);}});texts.after(save);save.focus();}
  async function use(item){const bytes=await gallery.bmp(item);close(item.kind==='photo'&&normalize?await normalize(bytes):bytes);}
  async function put(item){
   const owner=game();if(!owner||!running()){say(t('pictureGallery.notRunning'));return;}
   const frames=await owner.frames();if(!frames.length){say(t('pictureGallery.noFrame'));return;}
   const same=name=>frames.filter(f=>f.name===name).length>1,where=f=>t(f.hanging?'pictureGallery.onWall':'pictureGallery.onFloor')+(same(f.name)?' '+t('pictureGallery.position',{n:frames.filter(g=>g.name===f.name).indexOf(f)+1}):'');
   const chosen=await question(t('pictureGallery.chooseFrame'),[...frames.map(f=>[f.token,f.name+', '+where(f)]),[null,t('pictureGallery.cancel')]]);if(!chosen)return;
   const bytes=await gallery.bmp(item),picture=item.kind==='photo'&&normalize?await normalize(bytes):bytes,done=await owner.put({token:chosen,answer:{bytes:picture}});
   if(!done.ok){say(t('pictureGallery.putRefused.'+(['busy','gone','refused'].includes(done.code)?done.code:'refused')));return;}
   close();notify(t('pictureGallery.putDone',{frame:frames.find(f=>f.token===chosen).name}));
  }
  async function rename(item){
   const typed=await question(t('pictureGallery.renameAsk'),[[true,t('pictureGallery.ok')],[null,t('pictureGallery.cancel')]],{field:item.label??''});if(typed===null||!alive())return;
   await gallery.annotate(item,{label:typed});await reload();const now=current();say(now?.label?t('pictureGallery.renamed',{name:now.label}):t('pictureGallery.unnamed'));
  }
  // Every one of them a favorite already: the stars go; else each gets one.
  async function favorite(list){
   if(!list.length)return;const on=!list.every(item=>item.favorite);let done=0;
   try{for(const item of list){if(item.favorite!==on)await gallery.annotate(item,{favorite:on});done++;}}finally{if(done)await reload();}
   say(t(on?'pictureGallery.favorited':'pictureGallery.unfavorited',{count:done}));
  }
  async function ask(list){
   if(!list.length)return;const selection=browserPictureGalleryDeletion(list,await gallery.items());let protectedCount=selection.protected;list=selection.items;
   if(!list.length){say(t('pictureGallery.deleteRefused.favorite'));return;}
   const used=(await refs()),inUse=list.filter(item=>item.kind==='frame'&&used.some(r=>r.id===item.id));let text;
   if(list.length===1){const item=list[0],where=used.filter(r=>r.id===item.id),here=where.filter(r=>r.here).length;text=inUse.length?t('pictureGallery.deleteUsed',{name:title(item),here,elsewhere:where.length-here}):t('pictureGallery.deleteAsk',{name:title(item)});}
   else text=inUse.length?t('pictureGallery.deleteUsedMany',{count:list.length,used:inUse.length}):t('pictureGallery.deleteAskMany',{count:list.length});
   if(protectedCount)text+=' '+t('pictureGallery.favoritesKept',{count:protectedCount});
   if(await question(text,[[false,t('pictureGallery.cancel')],[true,t('pictureGallery.delete')]])!==true)return;
   const owner=game(),live=owner&&running();let done=0,refused=null;
   for(const item of list){const result=live?await(item.kind==='frame'?owner.removePicture({id:item.id}):owner.removePhoto({key:item.key,expectedId:item.id})):await remove(item);
    if(result?.ok===false){if(result.code==='favorite'){protectedCount++;continue;}refused=result.code==='busy'?'busy':'gone';if(refused==='busy')break;continue;}done++;p.selected.delete(id(item));thumbs.delete(id(item));}
   const at=p.at;await reload();if(!alive())return;p.at=Math.min(at,Math.max(0,p.shown.length-1));
   if(p.viewing){if(p.shown.length)await show(p.at);else back();}else{draw(true);describe();}
   say(refused?t('pictureGallery.deleteRefused.'+refused):done===1&&list.length===1?t('pictureGallery.deleted',{name:title(list[0])}):t('pictureGallery.deletedMany',{count:done}));
   say([refused&&done?t('pictureGallery.deletedMany',{count:done}):'',protectedCount?t('pictureGallery.favoritesKept',{count:protectedCount}):''].filter(Boolean).join(' '),1);
  }
  // The player's own files: each read and checked by the picture picker's reader and stored as a frame picture.
  async function addFiles(files){
   let done=0;const refused=[];
   for(const file of files.slice(0,ADD_LIMIT)){say(t('pictureGallery.adding',{done:done+refused.length+1,all:Math.min(files.length,ADD_LIMIT)}),1);try{await add(file);done++;}catch(error){refused.push({name:file.name,reason:browserRefusalText(error,t)});}}
   say('',1);if(done){p.show=p.show==='photos'?'all':p.show;await reload();}
   say([done?t('pictureGallery.added',{count:done}):'',refused.length?t('pictureGallery.addRefused',{count:refused.length,name:refused[0].name,reason:refused[0].reason}):'',files.length>ADD_LIMIT?t('pictureGallery.addLimit',{limit:ADD_LIMIT}):''].filter(Boolean).join(' '));
  }
  // ---- keys
  dialog.addEventListener('keydown',event=>{
   const key=event.key,typing=event.target===search||event.target.tagName==='SELECT'||event.target.tagName==='INPUT';
   if(key==='Escape'){event.preventDefault();event.stopPropagation();if(p.question)p.question();else if(p.viewing)back();else if(search.value&&event.target===search){search.value='';p.search='';apply();}else if(p.selected.size)clearSelection();else close();return;}
   if(key==='Tab'){const focusable=[...dialog.querySelectorAll('button:not([disabled]),select:not([disabled]),input:not([type=file]):not([disabled]),[tabindex="0"]')].filter(e=>e.offsetParent!==null&&(!p.question||e.closest('[data-gallery-question]')));if(!focusable.length)return;const i=focusable.indexOf(doc.activeElement);if(event.shiftKey&&i<=0){event.preventDefault();focusable.at(-1).focus();}else if(!event.shiftKey&&(i<0||i===focusable.length-1)){event.preventDefault();focusable[0].focus();}return;}
   if(p.question||p.busy||typing&&!(p.viewing&&event.target===big))return;
   if(current()&&(event.target===grid||p.viewing)){
    if(key==='ContextMenu'||(event.shiftKey&&key==='F10')){
     pictureMenu(event,p.viewing?null:rows.querySelector('[data-active]'));return;
    }
    if(!choose&&(event.ctrlKey||event.metaKey)&&key.toLowerCase()==='c'&&!event.altKey&&!event.shiftKey){
     event.preventDefault();event.stopPropagation();void run(()=>copyPicture(current()));return;
    }
   }
   if(p.viewing){
    if(p.playing&&key!==' '){play(false);if(!['ArrowLeft','ArrowRight'].includes(key))return;}
    const act={ArrowLeft:()=>step(-1),ArrowRight:()=>step(1),'+':()=>zoom(1.5),'=':()=>zoom(1.5),'-':()=>zoom(1/1.5),'0':()=>{p.zoom=null;scale();},' ':()=>play(!p.playing),Home:()=>show(0),End:()=>show(p.shown.length-1)}[key];
    if(act&&!event.ctrlKey&&!event.altKey&&!(event.target.tagName==='BUTTON'&&key===' ')){event.preventDefault();void act();return;}
    if(event.target.tagName==='BUTTON'&&(key===' '||key==='Enter'))return;
   }else if(event.target!==grid)return;
   const item=current();if(!item)return;
   if(p.viewing){if(key==='Delete'&&!choose){event.preventDefault();void run(()=>ask([item]));}else if((key==='f'||key==='F')&&!choose&&!event.ctrlKey){event.preventDefault();void run(()=>favorite([item]));}else if(key==='F2'&&!choose){event.preventDefault();void run(()=>rename(item));}return;}
   const n=p.shown.length,columns=layout.columns,page=Math.max(1,Math.floor(grid.clientHeight/layout.row))*columns,row=p.at-p.at%columns;
   const to={ArrowRight:p.at+1,ArrowLeft:p.at-1,ArrowDown:p.at+columns<n?p.at+columns:p.at,ArrowUp:p.at-columns>=0?p.at-columns:p.at,Home:event.ctrlKey?0:row,End:event.ctrlKey?n-1:Math.min(n-1,row+columns-1),PageDown:Math.min(n-1,p.at+page),PageUp:Math.max(0,p.at-page)}[key];
   if(to!==undefined){event.preventDefault();setActive(to,{extend:event.shiftKey,keepAnchor:event.shiftKey});}
   else if(key==='Enter'){event.preventDefault();void show(p.at);}
   else if(key===' '){event.preventDefault();if(event.shiftKey&&!choose){const [a,b]=[Math.min(p.anchor,p.at),Math.max(p.anchor,p.at)];for(const one of p.shown.slice(a,b+1))p.selected.add(id(one));mark();}else toggle(p.at);}
   else if((key==='a'||key==='A')&&(event.ctrlKey||event.metaKey)){event.preventDefault();if(p.selected.size===n)clearSelection();else selectAll();}
   else if(key==='Delete'&&!choose){event.preventDefault();void run(()=>ask(targets(false)));}
   else if((key==='f'||key==='F')&&!choose&&!event.ctrlKey&&!event.metaKey){event.preventDefault();void run(()=>favorite(targets(false)));}
   else if(key==='F2'&&!choose){event.preventDefault();void run(()=>rename(item));}
   else if((key==='i'||key==='I')&&!event.ctrlKey&&!event.metaKey){event.preventDefault();setDetails(!p.details);}
  });
  view.addEventListener('focus',()=>{if(alive()&&!p.busy&&!p.viewing&&!p.question)void reload().catch(onError);},{signal:p.listening.signal}); //another tab may have changed the stores
  // On a computer the details panel is as wide as the top area's last three columns, so that its left edge stands
  // under Add pictures... and Download (the picker has no such column and keeps the panel's own width).
  function alignSide(){if(choose||phone()){side.style.width='';return;}const a=downloadButton.getBoundingClientRect(),b=deleteButton.getBoundingClientRect();if(a.width&&b.width)side.style.width=Math.round(b.right-a.left)+'px';}
  if(view.ResizeObserver){p.resize=new view.ResizeObserver(()=>{if(p.resizeQueued)return;p.resizeQueued=true;view.requestAnimationFrame(()=>{p.resizeQueued=false;if(!alive())return;alignSide();if(p.viewing)scale();else{const before=layout.columns+':'+layout.width;measure();draw(before!==layout.columns+':'+layout.width);}});});p.resize.observe(grid);p.resize.observe(big);}
  main.append(grid,viewer,side);bottom.append(texts);
  classicOptionsFooter(doc,t,{row:bottom,keep:()=>close(),hint:'pictureGallery.help'});
  body.append(top,main,bottom);placeBar();overlay.append(dialog);container.append(overlay);alignSide();sortBox.fill();drawFormats();showBox.fill();detailsButton.setAttribute('aria-pressed',String(p.details));
  say(t('pictureGallery.reading'));
  try{await reload();say(photoAlbum||running()?'':t('pictureGallery.notRunningLine'));}catch(error){onError(error);say(t('pictureGallery.failed',{message:browserRefusalText(error,t)}));}
  if(alive())grid.focus({preventScroll:true}); //on a phone the toolbar stays in view
  return choose?new Promise(resolve=>{p.done=resolve;}):null;
 }
 return{open,close:()=>close(),choose:()=>open({choose:true}),refresh:()=>active?.changed?.()};
}
