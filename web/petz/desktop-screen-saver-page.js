import {createBrowserOptionCheckpoint} from './browser-option-checkpoint.js';
import {openBrowserNativePhotoStorage} from '../shared/browser-native-photo-storage.js';
import {browserPictureJxlFile,browserPictureJxlPixels,loadBrowserPictureJxl} from '../shared/browser-picture-jxl.js';

const settingsKey='petz-native.desktop.screensaver.v1';
const retailKey='petz-native.application.v1:80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00';
const closeSaver=view=>view.frameElement?.dataset.petzScreenSaver==='true'
 ?view.parent.location.assign('/__desktop/screensaver/dismiss'):view.location.assign('/__desktop/close');

function nativeOptions(storage){
 const raw=createBrowserOptionCheckpoint({storage}).storage.getItem(retailKey);
 return new Map((raw?JSON.parse(raw).values:[]).filter(row=>row.type===3&&Array.isArray(row.bytes)&&[1,4].includes(row.bytes.length)).map(row=>{
  const bytes=Uint8Array.from(row.bytes);
  return [row.name,bytes.length===1?bytes[0]:new DataView(bytes.buffer).getUint32(0,true)];
 }));
}
export function readScreenSaverSettings(storage){
 const native=nativeOptions(storage),saved=JSON.parse(storage.getItem(settingsKey)??'{}');
 const mode=saved.mode??native.get('SSV MODE'),delay=saved.delay??native.get('SSV SLIDE DELAY')??20;
 return {mode:[0,1,2].includes(mode)?mode:0,delay:Math.min(300,Math.max(1,Math.trunc(delay)||1)),
  sound:saved.sound??Boolean(native.get('SSV PLAY SOUND')??1),adopted:native.get('SSV NUM ADOPTED')??0};
}
function selectedMode(settings,random){return settings.mode===2?Math.floor(random()*2):settings.mode;}
export function screenSaverPresentation(settings,random=Math.random){
 const mode=selectedMode(settings,random);
 return mode===0&&settings.adopted>0?'showcase':'slides';
}
export function previewFrameResources(frame){return [3060+frame%10,3040+frame%10];}

function settingsDialog(view,doc,settings){
 const form=doc.createElement('form');
 form.style.cssText='box-sizing:border-box;min-height:100vh;padding:16px;display:grid;align-content:start;gap:12px;background:ButtonFace;color:ButtonText;font:14px "Segoe UI",sans-serif';
 form.innerHTML='<fieldset><legend>Mode</legend><select name="mode" aria-label="Mode"><option>Showcase</option><option>Slide Show</option><option>RANDOM</option></select></fieldset><fieldset><legend>Other Options</legend><label>Display each picture for: <input name="delay" type="number" min="1" max="300" step="1" size="4"> Seconds</label><p><label><input name="sound" type="checkbox"> Petz 5 Sound Effects</label></p></fieldset><div><button type="submit">OK</button> <button type="button" name="cancel">Cancel</button> <button type="button" name="help">Help</button></div><p role="status"></p>';
 const {mode,delay,sound,cancel,help}=form.elements;
 mode.selectedIndex=settings.mode;delay.value=settings.delay;sound.checked=settings.sound;
 function update(){delay.disabled=mode.selectedIndex===0;sound.disabled=mode.selectedIndex===1;}
 update();mode.onchange=update;
 // The original edit clamps out-of-range values on OK.
 form.noValidate=true;
 form.onsubmit=event=>{event.preventDefault();const seconds=Math.max(1,Math.min(300,Math.trunc(Number(delay.value))||1));
  view.localStorage.setItem(settingsKey,JSON.stringify({mode:mode.selectedIndex,delay:seconds,sound:sound.checked}));closeSaver(view);};
 cancel.onclick=()=>closeSaver(view);
 help.onclick=()=>{form.querySelector('[role=status]').textContent='Petz Showcase displays adopted Petz who can play independently. Slide Show displays pictures from your photo gallery. Random chooses either mode each time the screen saver starts.';};
 view.addEventListener('keydown',event=>{if(event.key==='Escape')closeSaver(view);});
 doc.body.replaceChildren(form);mode.focus();
}

function dismissOnInput(view,doc){
 let first,closing=false;
 function dismiss(event){
  // Keep the report available for copying and downloading. Escape still returns to Petz.
  if(event.key!=='Escape'&&doc.querySelector('dialog.petz-crash-dialog[open]'))return;
  if(event.type==='pointermove'){
   first??=[event.screenX,event.screenY];
   if(Math.abs(event.screenX-first[0])+Math.abs(event.screenY-first[1])<=4)return;
  }
  event.preventDefault();event.stopImmediatePropagation();
  if(!closing){closing=true;closeSaver(view);}
 }
 for(const type of ['pointermove','pointerdown','keydown','wheel'])view.addEventListener(type,dismiss,{capture:true,passive:false});
}

function fallbackNotice(view,doc){
 const box=doc.createElement('dialog');
 box.style.cssText='position:fixed;margin:auto;max-width:min(380px,90vw);font:14px "Segoe UI",sans-serif;background:ButtonFace;color:ButtonText';
 box.innerHTML='<p>You can not run the Showcase screen saver until you have adopted at least one Petz. Mothers who have dependent children or who are expecting don’t count as they are too busy to come out in the screen saver.</p><p>The Slide Show is automatically used instead.</p><p>Please run Petz 5 and adopt a Petz.</p><button type="button" autofocus>OK</button>';
 doc.body.append(box);box.showModal();
 const timer=view.setInterval(()=>{
  const x=Math.max(0,view.innerWidth-box.offsetWidth-20),y=Math.max(0,view.innerHeight-box.offsetHeight-20);
  box.style.margin='0';box.style.left=(10+Math.floor(Math.random()*x))+'px';box.style.top=(10+Math.floor(Math.random()*y))+'px';
 },10000);
 const done=()=>{view.clearInterval(timer);closeSaver(view);};
 box.querySelector('button').onclick=done;box.addEventListener('cancel',done);
 view.addEventListener('pagehide',()=>view.clearInterval(timer),{once:true});
}

async function picture(doc,bytes){
 if(!browserPictureJxlFile(bytes))return doc.defaultView.createImageBitmap(new Blob([bytes]));
 await loadBrowserPictureJxl();
 const {width,height,rgba}=browserPictureJxlPixels(bytes),canvas=doc.createElement('canvas');
 canvas.width=width;canvas.height=height;
 canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer,rgba.byteOffset,rgba.byteLength),width,height),0,0);
 return canvas;
}
async function resource(view,doc,id){
 const response=await view.fetch('/petz/screensaver/'+id+'.jxl');
 if(!response.ok)throw Error('Missing screen saver bitmap '+id);
 return picture(doc,new Uint8Array(await response.arrayBuffer()));
}
function mountCanvas(doc,width,height){
 const canvas=doc.createElement('canvas');canvas.width=width;canvas.height=height;
 canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;background:black;image-rendering:pixelated;cursor:none';
 doc.body.replaceChildren(canvas);return canvas.getContext('2d');
}
async function preview(view,doc){
 const ctx=mountCanvas(doc,152,112);
 ctx.drawImage(await resource(view,doc,3008),0,0);
 const frames=await Promise.all(Array.from({length:10},(_,frame)=>Promise.all(previewFrameResources(frame).map(id=>resource(view,doc,id)))));
 let index=0;
 const timer=view.setInterval(()=>{
  const [left,right]=frames[index];index=(index+1)%frames.length;
  ctx.drawImage(left,0,112-left.height);ctx.drawImage(right,left.width,112-right.height);
 },70);
 view.addEventListener('pagehide',()=>view.clearInterval(timer),{once:true});
}
async function slides(view,doc,seconds){
 const ctx=mountCanvas(doc,view.innerWidth,view.innerHeight);
 const store=await openBrowserNativePhotoStorage(),photos=(await store.catalog()).filter(photo=>!photo.damaged);
 const fallback=await resource(view,doc,503);
 let active=true,timer;
 view.addEventListener('pagehide',()=>{active=false;view.clearTimeout(timer);store.close();},{once:true});
 async function advance(){
  const index=Math.floor(Math.random()*(photos.length+1));let image=fallback;
  if(index<photos.length){try{const stored=await store.read(photos[index].key);if(stored)image=await picture(doc,stored.bytes);}catch{/* A removed or unreadable photo uses the built-in Petz picture. */}}
  if(active){
   const width=ctx.canvas.width=view.innerWidth,height=ctx.canvas.height=view.innerHeight;
   const framed=image!==fallback,margin=framed?10:20;
   const x=margin+Math.floor(Math.random()*Math.max(1,width-image.width-2*margin));
   const y=(framed?margin:0)+Math.floor(Math.random()*Math.max(1,height-image.height-2*margin));
   ctx.fillStyle='black';ctx.fillRect(0,0,width,height);
   if(framed){ctx.fillStyle='#404040';ctx.fillRect(x-margin,y-margin,image.width+2*margin,image.height+2*margin);}
   ctx.drawImage(image,x,y);
   timer=view.setTimeout(advance,seconds*1000);
  }
  if(image!==fallback)image.close?.();
 }
 await advance();
}
export async function startDesktopScreenSaver(view,doc){
 const query=new URLSearchParams(view.location.search);
 if(query.get('preview')==='1'){await preview(view,doc);return 'handled';}
 const settings=readScreenSaverSettings(view.localStorage);
 if(query.get('screensaver')==='settings'){settingsDialog(view,doc,settings);return 'handled';}
 const mode=selectedMode(settings,Math.random),presentation=screenSaverPresentation({...settings,mode});
 const notice=mode===0&&settings.adopted===0&&(nativeOptions(view.localStorage).get('SSV SHOWCASE MSG')??1)!==0;
 if(!notice)dismissOnInput(view,doc);
 if(presentation==='slides')await slides(view,doc,settings.delay);
 if(notice)fallbackNotice(view,doc);
 return presentation;
}
