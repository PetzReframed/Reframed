// Lightweight loader and Run screen for the web stock Babyz house (/babyz/).
// Downloads /babyz/house.html with streaming progress behind the Babyz loading
// picture, mounts the house DOM, styles and scripts into this document, and
// auto-starts on same-tab reloads (adoption, switching babies, Play Together,
// Grandma's House, restore) or when skipPregame is enabled.
import {createBrowserI18n} from '../../shared/browser-i18n.js';
import {createBrowserGameFrame} from '../../shared/browser-game-page.js';

export const BABYZ_STARTED_KEY='babyz:started';
export const BABYZ_HOUSE_URL='./house.html';

function readSession(win,key){
 try{return win?.sessionStorage?.getItem(key)??null;}catch{return null;}
}
function writeSession(win,key,value){
 try{
  if(value===null)win?.sessionStorage?.removeItem(key);
  else win?.sessionStorage?.setItem(key,value);
 }catch{}
}
function megabytes(bytes){return (bytes/1048576).toFixed(1);}

function readExpectedBytes(response){
 const raw=response.headers?.get?.('X-Babyz-House-Bytes');
 if(raw&&/^\d+$/.test(raw)){const parsed=Number(raw);if(parsed>0)return parsed;}
 const encoding=response.headers?.get?.('Content-Encoding');
 if(!encoding||encoding==='identity'){
  const length=response.headers?.get?.('Content-Length');
  if(length&&/^\d+$/.test(length)){const parsed=Number(length);if(parsed>0)return parsed;}
 }
 return null;
}

async function readHtmlWithProgress(response,onChunk){
 const total=readExpectedBytes(response);
 if(typeof response.body?.getReader!=='function'){
  const text=await response.text();
  onChunk(text.length,total??text.length);
  return text;
 }
 const reader=response.body.getReader(),decoder=new TextDecoder('utf-8');
 const parts=[];let loaded=0,reported=0;
 for(;;){
  const {done,value}=await reader.read();
  if(done)break;
  loaded+=value.byteLength;
  parts.push(decoder.decode(value,{stream:true}));
  if(loaded-reported>=65536||(total&&loaded>=total)){
   reported=loaded;onChunk(loaded,total);
  }
 }
 parts.push(decoder.decode());
 onChunk(loaded,total);
 return parts.join('');
}

function loadElement(parent,element){
 return new Promise((resolve,reject)=>{
  element.addEventListener('load',()=>resolve(element),{once:true});
  element.addEventListener('error',()=>reject(Error('Failed to load '+(element.getAttribute('href')||element.getAttribute('src')||'house resource'))),{once:true});
  parent.appendChild(element);
 });
}

function isExecutableScript(node){
 if(node.tagName!=='SCRIPT')return false;
 const type=(node.getAttribute('type')||'').trim().toLowerCase();
 return type===''||type==='text/javascript'||type==='application/javascript'||type==='module';
}

export function mountBabyzLoader(doc,{
 t=createBrowserI18n().t,
 win=doc?.defaultView??globalThis.window??null,
 fetch=globalThis.fetch?.bind(globalThis),
 houseUrl=BABYZ_HOUSE_URL,
 parseHtml=html=>new (win?.DOMParser??DOMParser)().parseFromString(html,'text/html'),
}={}){
 const sheetsBefore=Array.isArray(doc.adoptedStyleSheets)?doc.adoptedStyleSheets.slice():null;
 const frame=createBrowserGameFrame(doc,{
  t,gameLabel:t('babyz.windowTitle'),icon:'/babyz/icons/icon-192.png',
  loadingPicture:'/babyz/loader/loading.webp',fill:true,
 });
 const loaderSheets=sheetsBefore&&Array.isArray(doc.adoptedStyleSheets)
  ?doc.adoptedStyleSheets.filter(sheet=>!sheetsBefore.includes(sheet))
  :[];
 const {page,viewport,overlay,start,progress,setLoading}=frame;
 page.dataset.babyzLoader='true';
 doc.body.dataset.babyzLoaderPage='true';
 page.append(viewport);
 doc.body.append(page);

 const errorBox=doc.createElement('div');
 errorBox.className='babyz-loader-error';
 errorBox.setAttribute('role','alert');
 errorBox.hidden=true;
 const errorText=doc.createElement('p');
 const reloadButton=doc.createElement('button');
 reloadButton.type='button';
 reloadButton.textContent=t('babyz.reload');
 reloadButton.addEventListener('click',()=>win?.location?.reload?.());
 errorBox.append(errorText,reloadButton);
 overlay.append(errorBox);

 let phase='idle';
 const syncOverlay=()=>{
  start.hidden=start.disabled=phase!=='idle';
  errorBox.hidden=phase!=='failed';
  if(phase!=='loading')progress.hidden=true;
  overlay.style.display=start.hidden&&progress.hidden&&errorBox.hidden?'none':'flex';
 };

 function showProgress(text,fraction=null){
  setLoading(text,{splash:true,fraction});
  syncOverlay();
 }

 async function launch(){
  if(phase!=='idle')return false;
  phase='loading';
  writeSession(win,BABYZ_STARTED_KEY,'1');
  doc.body.dataset.babyzLoading='true';
  showProgress(t('babyz.progress.load'),null);

  const mountedNodes=[],mountedHead=[];
  try{
   const response=await fetch(houseUrl,{cache:'no-cache'});
   if(!response.ok)throw Error(`HTTP ${response.status}`);
   const html=await readHtmlWithProgress(response,(loaded,total)=>{
    if(total&&total>0){
     const ratio=Math.min(1,loaded/total);
     showProgress(t('babyz.progress.loadBytes',{
      loaded:megabytes(loaded),total:megabytes(total),percent:Math.floor(ratio*100),
     }),0.78*ratio);
    }else if(loaded>0){
     showProgress(t('babyz.progress.loadOnlyBytes',{loaded:megabytes(loaded)}),null);
    }
   });

   showProgress(t('babyz.progress.prepare'),0.82);
   const parsed=parseHtml(html);
   if(parsed.title)doc.title=parsed.title;

   const stylesheets=[...parsed.head.querySelectorAll('link[rel="stylesheet"][href]')];
   for(const sheet of stylesheets){
    const link=doc.createElement('link');
    link.rel='stylesheet';
    link.href=sheet.getAttribute('href');
    mountedHead.push(link);
    await loadElement(doc.head,link);
   }
   showProgress(t('babyz.progress.prepare'),0.86);

   const classicScripts=[],moduleScripts=[];
   for(const script of [...parsed.body.querySelectorAll('script')]){
    if(!isExecutableScript(script))continue;
    const src=script.getAttribute('src');
    if(!src)continue;
    const type=(script.getAttribute('type')||'').trim().toLowerCase();
    (type==='module'?moduleScripts:classicScripts).push({src,type});
    script.remove();
   }

   for(const node of [...parsed.body.childNodes]){
    const adopted=doc.adoptNode?doc.adoptNode(node):node;
    mountedNodes.push(adopted);
    doc.body.insertBefore(adopted,page);
   }

   const orderedScripts=[...classicScripts,...moduleScripts];
   showProgress(t('babyz.progress.start'),0.88);
   for(const [index,entry] of orderedScripts.entries()){
    const script=doc.createElement('script');
    if(entry.type==='module')script.type='module';
    else script.async=false;
    script.src=entry.src;
    mountedNodes.push(script);
    await loadElement(doc.body,script);
    showProgress(t('babyz.progress.start'),0.88+0.09*((index+1)/Math.max(1,orderedScripts.length)));
   }

   const EventCtor=win?.Event??Event;
   doc.dispatchEvent(new EventCtor('DOMContentLoaded',{bubbles:true}));

   const backdrop=doc.querySelector('section.house-room:not([hidden]) img.backdrop');
   if(backdrop&&!backdrop.complete&&typeof backdrop.decode==='function'){
    await backdrop.decode().catch(()=>{});
   }

   showProgress(t('babyz.progress.start'),1);
   phase='playing';
   delete doc.body.dataset.babyzLoading;
   delete doc.body.dataset.babyzLoaderPage;
   page.remove();
   for(const link of [...doc.head.querySelectorAll('link[data-babyz-loader="true"]')])link.remove();
   if(loaderSheets.length&&Array.isArray(doc.adoptedStyleSheets)){
    doc.adoptedStyleSheets=doc.adoptedStyleSheets.filter(sheet=>!loaderSheets.includes(sheet));
   }
   win?.dispatchEvent?.(new EventCtor('babyz-house-loaded'));
   return true;
  }catch(error){
   for(const node of mountedNodes)node.remove?.();
   for(const node of mountedHead)node.remove?.();
   delete doc.body.dataset.babyzLoading;
   writeSession(win,BABYZ_STARTED_KEY,null);
   phase='failed';
   errorText.textContent=t('babyz.loadError')+' '+String(error?.message??error);
   syncOverlay();
   globalThis.console?.error?.(error);
   return false;
  }
 }

 start.addEventListener('click',()=>{void launch();});
 syncOverlay();

 if(readSession(win,BABYZ_STARTED_KEY)==='1'){
  void launch();
 }else if(typeof fetch==='function'){
  void fetch('/api/runtime-config',{cache:'no-store'})
   .then(response=>response.ok?response.json():null)
   .then(config=>{if(config?.skipPregame===true&&phase==='idle')void launch();})
   .catch(()=>{});
 }

 return Object.freeze({
  start:launch,
  snapshot:()=>({phase,loading:progress.hidden?null:frame.label.textContent}),
 });
}

if(globalThis.document&&!globalThis.document.getElementById('babyz-house')){
 mountBabyzLoader(document);
}
