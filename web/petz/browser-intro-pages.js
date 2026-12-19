import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {loadIntroChangelog,introHelpLayout,introLogoLayout,introWelcomeSizeLayout} from '../shared/browser-intro-welcome.js';
// The Welcome page's changelog, its port layout and its panel are shared with Oddballz (shared/browser-intro-welcome.js)
// and exported from here as before: the control numbers that module takes by default are this game's.
export {INTRO_CHANGELOG_FILE,INTRO_CHANGE_TYPES,INTRO_CHANGE_MARKS,parseIntroChangelog,loadIntroChangelog,introDateLine,introHelpLayout,INTRO_WELCOME_LOGO_SCALE,introLogoLayout,INTRO_WELCOME_EXTRA_WIDTH,INTRO_WELCOME_EXTRA_HEIGHT,introWelcomeSizeLayout,INTRO_DISCORD_URL,INTRO_GAMES_URL,introGamesAddress,createIntroWelcomeExtension} from '../shared/browser-intro-welcome.js';
// Port addition: editable Intro pages, deployment keys for their How to Order
// and navigation buttons, no Help button, Play for Done, and the Welcome page's Discord button and changelog
// (combined from web/content/changelog/). web/content/intro-page-<n>.md is Intro page n in the Startup
// Screens order (Intro string 1013, "2006 2007 2000"): 1 Welcome to Petz 5,
// 2 the gift page, 3 How To Order. A file may start with front matter ("---",
// "title: ...", "---"); the title is the dialog caption. A line holding only a
// Markdown image, ![text](images/<file>.png|.jpg|.jpeg|.gif|.jxl), replaces the
// page's next picture (picture control 6000, 6001, ...); the image file is in
// web/content/images (a JPEG XL file is decoded with the project's own decoder,
// browser-picture-jxl.js, in the picture keeper's codec worker, which load only when a page names one; the page's start
// does not wait for it: see loadIntroPages). The other lines are paragraphs separated by blank lines:
// the lines of one paragraph join with a space, a line ending in "\" ends with
// a line break instead, and paragraph n goes to the page's n-th text Static.
// A missing file, a blank title, no paragraphs or no image line keeps the
// original caption, texts or picture, except the Welcome page's texts, which never show: its paragraphs and the
// newest changelog entry fill its text area instead (createIntroWelcomeExtension). Text is shown as written (other
// Markdown is not rendered).
export const INTRO_PAGES=Object.freeze({1:2006,2:2007,3:2000});
export const introPageFile=n=>`intro-page-${n}.md`;
export const INTRO_HOW_TO_ORDER_KEYS=Object.freeze(['intro.how_to_order','command.2000']);
const HOW_TO_ORDER=2000,WS_VISIBLE=0x10000000,WS_DISABLED=0x08000000;
const IMAGE_LINE=/^!\[[^\]]*\]\(\s*([^)\s]*)\s*\)$/,IMAGE_PATH=/^images\/[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*\.(?:png|jpe?g|gif|jxl)$/i;
// A .jxl image (a bare codestream or the container format) is decoded by the picture module, fetched with its
// decoder only for such a picture; the module checks the file's header and size before decoding (browserPictureJxlPixels).
// The keeper (browser-picture-keep.js) decodes it in its codec worker, so the page's thread does not wait for it.
const JXL_FILE=/\.jxl$/i;
async function decodeJxl(blob){const {browserPictureKeeper}=await import('../shared/browser-picture-keep.js');return browserPictureKeeper().pixels(new Uint8Array(await blob.arrayBuffer()));}
export function parseIntroPage(text){
 let lines=String(text).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n'),title=null;
 const end=lines[0]?.trim()==='---'?lines.findIndex((line,i)=>i>0&&line.trim()==='---'):-1;
 if(end>0){
  for(const line of lines.slice(1,end)){const m=/^\s*title\s*:(.*)$/i.exec(line);if(m){const value=m[1].trim().replace(/^(["'])(.*)\1$/,'$2').trim();title=value||null;}}
  lines=lines.slice(end+1);
 }
 const images=[];lines=lines.filter(line=>{const m=IMAGE_LINE.exec(line.trim());if(m)images.push(m[1]);return!m;});
 const paragraph=rows=>rows.map((row,i)=>{const t=row.trim(),hard=t.endsWith('\\'),body=hard?t.slice(0,-1).trimEnd():t;return i<rows.length-1?body+(hard?'\n':' '):body;}).join('');
 const texts=lines.join('\n').split(/\n[ \t]*\n/).map(p=>p.split('\n').filter(line=>line.trim())).filter(rows=>rows.length).map(paragraph);
 return{title,texts:texts.length?texts:null,images};
}
// Decodes an image file to RGBA pixels (the first frame of a GIF); src is its images/ path, and a .jxl file is
// decoded by the picture module (decodeJxl), every other one by the browser.
export async function decodeIntroPicture(blob,src=''){
 if(JXL_FILE.test(src))return decodeJxl(blob);
 const bitmap=await createImageBitmap(blob);
 try{const canvas=new OffscreenCanvas(bitmap.width,bitmap.height),g=canvas.getContext('2d');g.drawImage(bitmap,0,0);return{width:bitmap.width,height:bitmap.height,rgba:g.getImageData(0,0,bitmap.width,bitmap.height).data};}
 finally{bitmap.close();}
}
// Reads every page file and its images when the game page loads (no caching),
// so an edit shows after a reload. An image that is not under images/ or that
// cannot be fetched or decoded keeps the original picture, with a warning.
// later (the page's start, app.js): a JPEG XL image is not waited for. Its place holds null, and later(work) is handed a
// function that fetches and decodes it into its place, which the page runs once it has started; until then, and if
// it fails, the original picture is shown.
// The Welcome page (2006) is always among the pages: its texts are blank ([]); its paragraphs and the changelog's newest
// entry (loadIntroChangelog, null without one) are shown by its extension.
export async function loadIntroPages(fetchImpl=globalThis.fetch,decode=decodeIntroPicture,warn=(...a)=>console.warn(...a),{later=null}={}){
 const pages={},welcome=INTRO_PAGES[1];let changelog=null;
 async function picture(name,src){
  if(!IMAGE_PATH.test(src)){warn(`${name}: ${src} is not an images/ PNG, JPG, GIF or JXL file; the original picture stays.`);return null;}
  try{const response=await fetchImpl('/content/'+src,{cache:'no-store'});if(!response.ok)throw Error(`HTTP ${response.status}`);return await decode(await response.blob(),src);}
  catch(error){warn(`${name}: cannot show ${src}; the original picture stays.`,error);return null;}
 }
 await Promise.all([...Object.entries(INTRO_PAGES).map(async([n,dialog])=>{
  const name=introPageFile(n),response=await fetchImpl('/content/'+name,{cache:'no-store'});
  if(response.status===404){if(dialog===welcome)pages[dialog]={title:null,texts:[],paragraphs:[],pictures:[]};return;}
  if(!response.ok)throw Error(`Cannot load ${name}.`);
  const {title,texts,images}=parseIntroPage(await response.text()),deferred=images.map(src=>later!==null&&JXL_FILE.test(src));
  const pictures=await Promise.all(images.map((src,i)=>deferred[i]?null:picture(name,src)));
  if(dialog!==welcome&&title===null&&texts===null&&!pictures.some(Boolean)&&!deferred.some(Boolean))return;
  const page=pages[dialog]=dialog===welcome?{title,texts:[],paragraphs:texts??[],pictures}:{title,texts,pictures};
  images.forEach((src,i)=>{if(deferred[i])later(async()=>{page.pictures[i]=await picture(name,src);});});
 }),loadIntroChangelog(fetchImpl,warn).then(entry=>{changelog=entry;})]);
 pages[welcome].changelog=changelog;
 return pages;
}
// Reuse the public link preview for the listing. A credentialless frame keeps
// the game cross-origin isolated and uses no existing feed cookies.
export function notifyPetzUpdateFeed(view,pages,endpoint){
 if(!endpoint||view.top!==view)return;
 const doc=view.document,latest=pages[INTRO_PAGES[1]]?.changelog?.[0];
 const site=doc.querySelector('meta[property="og:url"]')?.content,name=doc.querySelector('meta[property="og:title"]')?.content;
 if(!site||!name||!latest?.changes.length||new URL(site).href!==view.location.origin+view.location.pathname)return;
 const frame=doc.createElement('iframe');
 if(!('credentialless' in frame))return;
 const ver=latest.date.replaceAll('-','')+String(latest.changes.length).padStart(3,'0'),key='petz-port.update-feed';
 const src=endpoint+'?'+new URLSearchParams({site,name,ver});
 function send(){
  try{
   if(view.localStorage.getItem(key)===src)return;
   frame.hidden=true;
   frame.credentialless=true;
   frame.referrerPolicy='no-referrer';
   frame.setAttribute('sandbox','allow-scripts allow-same-origin');
   frame.src=src;
   doc.body.append(frame);
   view.localStorage.setItem(key,src);
  }catch{} // Storage can be disabled. The directory is optional.
 }
 if(doc.readyState==='complete')send();
 else view.addEventListener('load',send,{once:true});
}
// A 24-bit bottom-up DIB of a picture for a box: a larger picture shrinks to
// fit inside it, keeping its aspect ratio (each pixel averages the pixels it
// covers); a smaller one keeps its size. Transparency shows the face colour
// (COLORREF 0x00bbggrr). INTRO_PICTURE_FACE is the face the dialog is shown with
// (#d4d0c8, the classic dialog style's; the world's COLOR_BTNFACE is a different grey).
export const INTRO_PICTURE_FACE=0x00c8d0d4;
export function introPictureDib({width:pw,height:ph,rgba},boxWidth,boxHeight,face){
 const scale=Math.min(1,boxWidth/pw,boxHeight/ph),w=Math.max(1,Math.round(pw*scale)),h=Math.max(1,Math.round(ph*scale)),stride=(w*3+3)&~3,out=new Uint8Array(40+stride*h),d=new DataView(out.buffer);
 d.setUint32(0,40,true);d.setInt32(4,w,true);d.setInt32(8,h,true);d.setUint16(12,1,true);d.setUint16(14,24,true);d.setUint32(20,stride*h,true);
 const back=[face&255,face>>>8&255,face>>>16&255];
 for(let y=0;y<h;y++){const y0=Math.floor(y*ph/h),y1=Math.max(y0+1,Math.floor((y+1)*ph/h)),row=40+(h-1-y)*stride;
  for(let x=0;x<w;x++){const x0=Math.floor(x*pw/w),x1=Math.max(x0+1,Math.floor((x+1)*pw/w));let r=0,g=0,b=0,a=0;
   for(let sy=y0;sy<y1;sy++)for(let sx=x0;sx<x1;sx++){const i=(sy*pw+sx)*4,alpha=rgba[i+3];r+=rgba[i]*alpha;g+=rgba[i+1]*alpha;b+=rgba[i+2]*alpha;a+=alpha;}
   const n=(y1-y0)*(x1-x0),cover=a/(n*255),mix=(sum,f)=>Math.round(a?sum/a*cover+f*(1-cover):f),o=row+x*3;
   out[o]=mix(b,back[2]);out[o+1]=mix(g,back[1]);out[o+2]=mix(r,back[0]);}}
 return out;
}
// Port WM_PAINT drawing (41a390's place) for an Intro page picture with a
// replacement: the original draw places a DIB of the replacement, centred in
// the picture control inside its 2-pixel inset; every other call is unchanged.
export function createIntroPictureDraw(world,{draw,picture,size}){
 const cache=new WeakMap();
 return function drawIntroPicture(handle,hwnd,dc,id,fill=0,mode=0){
  const shown=picture(hwnd,id),box=shown&&size(hwnd,id);if(!box)return draw(handle,hwnd,dc,id,fill,mode);
  const w=box.width-4,h=box.height-4;let dib=cache.get(shown);
  if(dib?.w!==w||dib.h!==h){dib={w,h,bytes:introPictureDib(shown,w,h,INTRO_PICTURE_FACE)};cache.set(shown,dib);}
  const owned=world.globalAlloc(2,dib.bytes.length);if(owned===null||owned===0)return draw(handle,hwnd,dc,id,fill,mode);
  try{const raw=world.globalLock(owned),target=nativeRuntimeMemoryFor(raw)?.bytes(raw)??raw;if(!(target instanceof Uint8Array)||target.length<dib.bytes.length)throw Error('Intro picture requires its DIB storage.');target.set(dib.bytes);world.globalUnlock(owned);return draw(owned,hwnd,dc,id,fill,mode);}
  finally{world.globalFree(owned);}
 };
}
// Every Intro page's How to Order button (control 2000, which opens the order
// page 2000) is created with WS_DISABLED, and hidden also without WS_VISIBLE.
export function introHowToOrderLayout(template,policy){
 const hidden=INTRO_HOW_TO_ORDER_KEYS.some(key=>policy.hidden(key)),disabled=!hidden&&INTRO_HOW_TO_ORDER_KEYS.some(key=>!policy.allowed(key));
 if(!hidden&&!disabled||!template.controls.some(c=>c.id===HOW_TO_ORDER&&c.className?.ordinal===128))return null;
 return{...template,controls:template.controls.map(c=>c.id===HOW_TO_ORDER&&c.className?.ordinal===128?{...c,style:((hidden?c.style&~WS_VISIBLE:c.style)|WS_DISABLED)>>>0}:c)};
}
// Port key intro.next: the Intro pages' Next button (control 10001), disabled or hidden. The page then looks as
// the original's last page does (419240, WM_INITDIALOG with lParam&1): Next is disabled and an ordinary push
// button, and Done (10002) is the default button. The page after it is not reached from this page.
export const INTRO_NEXT_KEY='intro.next';
const PREVIOUS=10000,NEXT=10001,DONE=10002;
export function introNextLayout(template,policy){
 const hidden=policy.hidden(INTRO_NEXT_KEY),disabled=!hidden&&!policy.allowed(INTRO_NEXT_KEY),button=c=>c.className?.ordinal===128;
 if(!hidden&&!disabled||!template.controls.some(c=>c.id===NEXT&&button(c)))return null;
 return{...template,controls:template.controls.map(c=>!button(c)?c:c.id===NEXT?{...c,style:(((hidden?c.style&~WS_VISIBLE:c.style)&~15)|WS_DISABLED)>>>0}:c.id===DONE?{...c,style:((c.style&~15)|1)>>>0}:c)};
}
// Previous can be hidden or disabled independently without changing the forward/default button.
function introPreviousLayout(template,policy){
 const hidden=policy.hidden('intro.previous'),disabled=!hidden&&!policy.allowed('intro.previous'),previous=c=>c.id===PREVIOUS&&c.className?.ordinal===128;
 if(!hidden&&!disabled||!template.controls.some(previous))return null;
 return{...template,controls:template.controls.map(c=>previous(c)?{...c,style:((hidden?c.style&~WS_VISIBLE:c.style)|WS_DISABLED)>>>0}:c)};
}
// Help removed, the Welcome page's size and logo (with a page that names its own: {id, page} of loadIntroPages) and
// deployment controls on one Intro page template; null keeps the original template.
export function introPageLayout(template,policy,{id=null,page=null}={}){
 const help=introHelpLayout(template)??template,welcome=id===INTRO_PAGES[1],logo=welcome&&page?.pictures?.length?introLogoLayout(help)??help:help,size=welcome?introWelcomeSizeLayout(logo)??logo:logo;
 const order=introHowToOrderLayout(size,policy)??size,next=introNextLayout(order,policy)??order,previous=introPreviousLayout(next,policy)??next;
 return previous===template?null:previous;
}
// Port change: the Intro pages' Done button (control 10002: its template says Exit and the page sets Done
// or Exit while it starts) reads Play, from the browser catalog (intro.play). It changes what is shown only: the
// button's own text (GetWindowTextA) stays what the game set. labels answers every other label.
export function introPageLabels(labels,{entry,i18n=createBrowserI18n()}){
 const play=i18n.t('intro.play');
 return query=>query.entry===entry&&query.controlId===DONE&&query.controlClass===128&&(query.part==='control'||query.part==='initializedControl')?play:labels(query);
}
// What the Files button needs: open, the page's opening of Local Files; availability and keys, the deployment's
// controls of File > Local Files... (browserLocalFilesKeys). Without open there is no Files button.
export function introFilesAccess({availability,keys,open}){
 return typeof open==='function'?{open,hidden:keys.some(key=>availability.hidden(key)),allowed:()=>keys.every(key=>availability.allowed(key))}:null;
}
