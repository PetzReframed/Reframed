import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createBrowserI18n} from './browser-i18n.js';
// Port addition: editable Intro pages, deployment keys for their How to Order
// and Next buttons, no Help button, Play for Done, and the Welcome page's Discord button and changelog
// (web/content/changelog.json). web/content/intro-page-<n>.md is Intro page n in the Startup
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
async function decodeJxl(blob){const {browserPictureKeeper}=await import('./browser-picture-keep.js');return browserPictureKeeper().pixels(new Uint8Array(await blob.arrayBuffer()));}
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
// web/content/changelog.json, the history of the port's versions: {"entries":[{"version":"1.1.0","date":null|
// "YYYY-MM-DD","summary":"...","changes":[{"type":"add"|"fix"|"tweak"|"remove","message":"..."}, ...]}, ...]}, newest
// first. Read when the game page loads (no caching), so an edit shows after a reload; the Welcome page shows every
// entry, newest first. A version is MAJOR.MINOR.PATCH (INTRO_VERSION); an entry with another version, or without a
// date (or null), a summary and its list of changes, is left out with one console warning. A change in the old form, a
// plain string, is a tweak. parseIntroChangelog returns the entries kept ({version, date, summary, changes: [{type,
// message}]}), ordered by version, newest first.
export const INTRO_CHANGELOG_FILE='changelog.json';
export const INTRO_VERSION=/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
// A change's type and the mark shown before it, as on the Discord announcement (tools/publish_changelog_discord.py):
// something new, a fix, a change to something that was there, something taken away.
export const INTRO_CHANGE_TYPES=Object.freeze(['add','fix','tweak','remove']);
export const INTRO_CHANGE_MARKS=Object.freeze({add:'\u{1F195}',fix:'\u{1F41B}',tweak:'⚒️',remove:'❌'});
const changeLine=x=>typeof x==='string'?{type:'tweak',message:x.trim()}:typeof x?.message==='string'&&INTRO_CHANGE_TYPES.includes(x.type)?{type:x.type,message:x.message.trim()}:null;
const newer=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);return y[0]-x[0]||y[1]-x[1]||y[2]-x[2];};
export function parseIntroChangelog(text,warn=()=>{}){
 const entries=JSON.parse(text)?.entries,kept=[];
 if(!Array.isArray(entries))throw Error(`${INTRO_CHANGELOG_FILE} needs "entries", newest first.`);
 entries.forEach((entry,i)=>{
  const version=typeof entry?.version==='string'?entry.version.trim():entry?.version;
  if(typeof version!=='string'||!INTRO_VERSION.test(version)){warn(`${INTRO_CHANGELOG_FILE}: entry ${i+1} is left out: its version ${JSON.stringify(version??null)} is not MAJOR.MINOR.PATCH.`);return;}
  const changes=Array.isArray(entry.changes)?entry.changes.map(changeLine):[null];
  if(!(entry.date===null||typeof entry.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(entry.date))||typeof entry.summary!=='string'||changes.includes(null)){warn(`${INTRO_CHANGELOG_FILE}: version ${version} is left out: it needs a date (YYYY-MM-DD or null), a summary and a list of changes.`);return;}
  kept.push({version,date:entry.date,summary:entry.summary.trim(),changes:changes.filter(change=>change.message)});
 });
 return kept.sort((a,b)=>newer(a.version,b.version));
}
// A missing file, or one that is not JSON or has no "entries" list: no version lines, and a console warning; the page
// works as without it.
export async function loadIntroChangelog(fetchImpl=globalThis.fetch,warn=(...a)=>console.warn(...a)){
 try{const response=await fetchImpl('/content/'+INTRO_CHANGELOG_FILE,{cache:'no-store'});if(!response.ok)throw Error(`HTTP ${response.status}`);return parseIntroChangelog(await response.text(),warn);}
 catch(error){warn(`${INTRO_CHANGELOG_FILE}: cannot read it, so the Welcome page shows no version line.`,error);return null;}
}
// An entry's heading: "VERSION <version> - <summary> (<date>)", Unreleased while its date is null.
export const introVersionLine=(entry,i18n=createBrowserI18n())=>`VERSION ${entry.version}${entry.summary?` - ${entry.summary}`:''} (${entry.date??i18n.t('intro.unreleased')})`;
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
const NEXT=10001,DONE=10002;
export function introNextLayout(template,policy){
 const hidden=policy.hidden(INTRO_NEXT_KEY),disabled=!hidden&&!policy.allowed(INTRO_NEXT_KEY),button=c=>c.className?.ordinal===128;
 if(!hidden&&!disabled||!template.controls.some(c=>c.id===NEXT&&button(c)))return null;
 return{...template,controls:template.controls.map(c=>!button(c)?c:c.id===NEXT?{...c,style:(((hidden?c.style&~WS_VISIBLE:c.style)&~15)|WS_DISABLED)>>>0}:c.id===DONE?{...c,style:((c.style&~15)|1)>>>0}:c)};
}
// Port change (the owner's): no Intro page has a Help button. Control 9 of every Intro page is created hidden and
// disabled; the Welcome page shows its Discord button in that place (createIntroWelcomeExtension).
const HELP=9;
export function introHelpLayout(template){
 const help=c=>c.id===HELP&&c.className?.ordinal===128;
 if(!template.controls.some(help))return null;
 return{...template,controls:template.controls.map(c=>help(c)?{...c,style:((c.style&~WS_VISIBLE)|WS_DISABLED)>>>0}:c)};
}
// Port change (the owner's): the Welcome page's own logo (an image line of intro-page-1.md) is drawn at
// INTRO_WELCOME_LOGO_SCALE of its former size. Its picture control (6000) is that much smaller, its top kept and its
// centre too, so the picture is drawn at that size and the text area below it starts higher (createIntroWelcomeExtension).
// The phone layout keeps the same proportion (browser-mobile-layout.js reads it from the page's data-intro-logo-scale).
export const INTRO_WELCOME_LOGO_SCALE=2/3;
export function introLogoLayout(template,scale=INTRO_WELCOME_LOGO_SCALE){
 const logo=c=>c.id===6000&&c.className?.ordinal===130;
 if(scale===1||!template.controls.some(logo))return null;
 return{...template,controls:template.controls.map(c=>logo(c)?{...c,x:Math.round(c.x+c.width*(1-scale)/2),width:Math.round(c.width*scale),height:Math.round(c.height*scale)}:c)};
}
// Port change (the owner's): the Welcome page is wider and taller than its template, by INTRO_WELCOME_EXTRA_WIDTH and
// INTRO_WELCOME_EXTRA_HEIGHT dialog units (about 200 and 180 pixels). Everything on it moves right by half the extra
// width, so it stays centred, and its buttons move down with its bottom edge; the box above them takes the room
// (createIntroWelcomeExtension spans it over the client and centres the row).
export const INTRO_WELCOME_EXTRA_WIDTH=134,INTRO_WELCOME_EXTRA_HEIGHT=111;
export function introWelcomeSizeLayout(template,width=INTRO_WELCOME_EXTRA_WIDTH,height=INTRO_WELCOME_EXTRA_HEIGHT){
 if(!width&&!height)return null;const shift=Math.round(width/2);
 return{...template,width:template.width+width,height:template.height+height,controls:template.controls.map(c=>({...c,x:c.x+shift,y:c.className?.ordinal===128?c.y+height:c.y}))};
}
// Help removed, the Welcome page's size and logo (with a page that names its own: {id, page} of loadIntroPages) and
// both keys on one Intro page template; null keeps the original template.
export function introPageLayout(template,policy,{id=null,page=null}={}){
 const help=introHelpLayout(template)??template,welcome=id===INTRO_PAGES[1],logo=welcome&&page?.pictures?.length?introLogoLayout(help)??help:help,size=welcome?introWelcomeSizeLayout(logo)??logo:logo;
 const order=introHowToOrderLayout(size,policy)??size,next=introNextLayout(order,policy)??order;
 return next===template?null:next;
}
// Port change (the owner's): the Intro pages' Done button (control 10002: its template says Exit and the page sets Done
// or Exit while it starts) reads Play, from the browser catalog (intro.play). It changes what is shown only: the
// button's own text (GetWindowTextA) stays what the game set. labels answers every other label.
export function introPageLabels(labels,{entry,i18n=createBrowserI18n()}){
 const play=i18n.t('intro.play');
 return query=>query.entry===entry&&query.controlId===DONE&&query.controlClass===128&&(query.part==='control'||query.part==='initializedControl')?play:labels(query);
}
// Port addition (the owner's): the Welcome page (Intro dialog 2006). Its bottom row gains, after Play, of the size of
// the page's other buttons and in the dialog's own button style, a Files button (intro.files), which
// opens File > Local Files... through the page as the menu row does (files: introFilesAccess), hidden or greyed by the
// same keys, the window coming over the page; and a Discord push button, an ordinary link (an <a> drawn as the push
// button) the browser opens in a new tab itself, in either runtime. The row's shown buttons are centred, evenly apart.
// Above the buttons, from below the logo, the page's paragraphs (intro-page-1.md) and then every
// changelog entry, newest first (introVersionLine, then its change lines, each after its type's mark in a column of its
// own, INTRO_CHANGE_MARKS), in the page's own text style, in a box as
// wide as the client less 16 pixels on each side, with the dialog's classic scroll bar at its right edge: the wheel, the
// bar's arrows and thumb, the keyboard (the box takes the focus) and touch scroll it, and it never grows the dialog.
// games: only in a deployment with the game chooser on (introGamesAddress), a Games push button after Discord, an
// ordinary link to the chooser's page that opens in this tab; without it the page has no such button.
export const INTRO_DISCORD_URL='https://discord.gg/6YS8SAqZsV';
const PREVIOUS=10000,MARK_WIDTH='1.5em';
// The chooser's address (petz/game_chooser.py GAMES_PAGE) when /api/runtime-config says the chooser is on, else null.
export const INTRO_GAMES_URL='/games/';
export const introGamesAddress=config=>config?.gameChooser===true?INTRO_GAMES_URL:null;
// What the Files button needs: open, the page's opening of Local Files; availability and keys, the deployment's
// controls of File > Local Files... (browserLocalFilesKeys). Without open there is no Files button.
export function introFilesAccess({availability,keys,open}){
 return typeof open==='function'?{open,hidden:keys.some(key=>availability.hidden(key)),allowed:()=>keys.every(key=>availability.allowed(key))}:null;
}
export function createIntroWelcomeExtension(doc,{page=null,files=null,games=null,i18n=createBrowserI18n()}={}){
 const panel=doc.createElement('div'),link=doc.createElement('a'),notes=doc.createElement('div'),button=files&&!files.hidden?doc.createElement('button'):null,chooser=games?doc.createElement('a'):null;let mounted=false,rows=0;
 panel.dataset.nativeDialogClient='true';panel.dataset.introWelcome='true';panel.dataset.introLogoScale=String(page?.pictures?.length?INTRO_WELCOME_LOGO_SCALE:1);
 Object.assign(panel.style,{position:'absolute',inset:'0',pointerEvents:'none'});
 const push={position:'absolute',pointerEvents:'auto',display:'flex',alignItems:'center',justifyContent:'center',textDecoration:'none',whiteSpace:'nowrap'};
 link.href=INTRO_DISCORD_URL;link.target='_blank';link.rel='noopener noreferrer';link.className='nd-push';link.dataset.introDiscord='true';link.textContent=i18n.t('action.discord');Object.assign(link.style,push);
 if(chooser){chooser.href=games;chooser.className='nd-push';chooser.dataset.introGames='true';chooser.textContent=i18n.t('intro.games');Object.assign(chooser.style,push);}
 if(button){button.type='button';button.className='nd-push';button.dataset.introFiles='true';button.textContent=i18n.t('intro.files');Object.assign(button.style,push);button.addEventListener('click',()=>{if(files.allowed())files.open();});}
 notes.dataset.introChangelog='true';notes.className='nd-scroll';notes.tabIndex=0;
 Object.assign(notes.style,{position:'absolute',boxSizing:'border-box',pointerEvents:'auto',overflowX:'hidden',overflowY:'scroll',touchAction:'pan-y',overscrollBehavior:'contain',paddingRight:'4px',outline:'none'});
 const line=(text,parent,style={})=>{const row=doc.createElement('div');row.textContent=text;Object.assign(row.style,{whiteSpace:'pre-wrap',overflowWrap:'anywhere',...style});parent.appendChild(row);rows++;return row;};
 for(const text of page?.paragraphs??[])line(text,notes,{marginBottom:'4px'});
 (page?.changelog??[]).forEach((entry,i)=>{
  const group=doc.createElement('div');group.dataset.introEntry=entry.version;if(i)group.style.marginTop='8px';notes.appendChild(group);
  line(introVersionLine(entry,i18n),group).dataset.introVersion='true';
  for(const change of entry.changes){const row=line('',group,{paddingLeft:MARK_WIDTH,textIndent:`-${MARK_WIDTH}`}),mark=doc.createElement('span'),words=doc.createElement('span');
   mark.textContent=`${INTRO_CHANGE_MARKS[change.type]} `;Object.assign(mark.style,{display:'inline-block',width:MARK_WIDTH,textIndent:'0'});words.textContent=change.message;row.appendChild(mark);row.appendChild(words);Object.assign(row.dataset,{introChange:'true',introChangeType:change.type});}
 });
 panel.focusable=()=>mounted?[...(rows?[notes]:[]),...(button&&!button.disabled?[button]:[]),link,...(chooser?[chooser]:[])]:[];
 panel.mount=api=>{
  const help=api.control(HELP),picture=api.control(6000),px=value=>parseFloat(value)||0,shown=node=>Boolean(node)&&node.style.display!=='none';if(!help)return;
  for(const node of [button,link,chooser].filter(Boolean)){Object.assign(node.style,{left:help.style.left,top:help.style.top,width:help.style.width,height:help.style.height});panel.appendChild(node);}
  mounted=true;if(button)button.disabled=!files.allowed();
  // The shown buttons in one row centred in the client, as far apart as the template's Help and How to Order (less where
  // the client is too narrow). The client's width is its canvas's (the dialog is not in the page yet while it mounts, so
  // nothing can be measured).
  const order=api.control(HOW_TO_ORDER),width=px(help.style.width),span=px(panel.parentElement?.querySelector('canvas')?.style.width);
  const row=[api.control(NEXT),api.control(PREVIOUS),api.control(DONE),button,link,chooser,order].filter(node=>node&&(node===link||node===button||node===chooser||shown(node)));
  const gap=Math.max(2,Math.min(px(order?.style.left)-px(help.style.left)-width,(span-16-row.length*width)/(row.length-1))),start=(span-row.length*width-(row.length-1)*gap)/2;
  row.forEach((node,i)=>{node.style.left=`${Math.round(start+i*(width+gap))}px`;});
  // The box: the client's width less 16 pixels on each side, from just below the logo to 8 pixels above the row.
  if(rows){const top=picture?px(picture.style.top)+px(picture.style.height)+8:8;
   Object.assign(notes.style,{left:'16px',width:`${Math.max(0,span-32)}px`,top:`${top}px`,height:`${Math.max(0,px(help.style.top)-8-top)}px`});panel.appendChild(notes);}
 };
 return panel;
}
