import {showcaseOptions} from '../../web/petz/desktop-showcase-storage.js';
import {changedResources} from './editor-assets.js';

// The second instance must never inherit the main window's configuration,
// option storage, save databases, menu callbacks or audio output.
export function trialConfiguration(pet,toy,assetOverrides){
 return {
  desktopBuild:true,desktopAssetEditor:true,assetOverrides,
  assetTrial:{pet:{name:pet.name,bytes:pet.bytes.slice()},toy:toy?.templateId},
  assetDelivery:'rooms',assetBackground:false,frameInterpolation:'off',
  skipPregame:true,pigsBunnies:true,fps:20
 };
}

export function createTrial({container,worker,templates,report,active}){
 let current;
 function stop(){
  const trial=current;
  if(!trial)return;
  current=null;
  trial.abort.abort();
  clearTimeout(trial.timeout);
  trial.resize.disconnect();
  trial.frame.remove();
  void trial.audio.close().catch(()=>{});
  active(false);
 }
 async function run(pet,toy,signal){
  const overrides=new Map();
  if(toy){
   const bytes=await templates.template('toy',toy.templateId);
   overrides.set(toy.templateId,changedResources(toy,bytes));
  }
  signal.throwIfAborted();
  stop();
  const frame=document.createElement('iframe');
  frame.title='Live Petz Test Pen';
  frame.inert=true;
  frame.style.cssText='border:0;width:720px;height:480px;transform-origin:top left;display:block';
  const audio=new AudioContext(),abort=new AbortController();
  const resize=new ResizeObserver(()=>{frame.style.transform='scale('+container.clientWidth/720+')';});
  const trial=current={frame,audio,abort,resize};
  function ended(reason){
   if(current!==trial)return;
   stop();
   report(reason?.message??'Trial ended.');
  }
  signal.addEventListener('abort',()=>ended(),{once:true,signal:abort.signal});
  try{
   container.replaceChildren(frame);
   active(true);resize.observe(container);
   const doc=frame.contentDocument;
   doc.body.style.cssText='overflow:hidden;margin:0;background:#285b5f;font:12px Tahoma,Arial,sans-serif';
   const containerRoot=doc.body.appendChild(doc.createElement('div'));
   containerRoot.style.cssText='width:720px;height:480px;overflow:hidden;position:relative';
   const optionStorage=showcaseOptions({length:0,getItem:()=>null});
   report('Starting an isolated Playpen…');
   trial.timeout=setTimeout(()=>ended(Error('Trial startup timed out.')),60000);
   await audio.suspend();
   abort.signal.throwIfAborted();
   const instance=await worker({
    container:containerRoot,signal:abort.signal,optionStorage,audioContext:audio,
    storageNamespace:'petz.asset-trial',uiConfiguration:trialConfiguration(pet,toy,overrides),
    viewport:()=>({left:0,top:0,right:720,bottom:480}),onFailure:ended,onCloseRequest:()=>ended()
   });
   if(!await instance.initialize())throw Error('The test pen could not initialize.');
   await instance.start();
   abort.signal.throwIfAborted();
   trial.game=instance;
   frame.dataset.trialReady='true';
   clearTimeout(trial.timeout);
   trial.timeout=setTimeout(()=>ended(Error('Five-minute trial finished.')),300000);
   report('Watching '+pet.name+' in a temporary Playpen. Changes here are discarded.');
   return {ready:true,pet:pet.assetId,toy:toy?.assetId};
  }catch(error){
   ended(error);throw error;
  }
 }
 function view(){
  const {frame,game}=current??{};
  if(!game)throw Error('Start a live trial first.');
  const sources=Array.from(frame.contentDocument.querySelectorAll('canvas')).filter(canvas=>canvas.clientWidth&&canvas.clientHeight);
  if(!sources.length)throw Error('The first game frame is not ready yet.');
  const image=document.createElement('canvas');
  image.width=720;image.height=480;
  const ctx=image.getContext('2d');
  for(const canvas of sources){
   const r=canvas.getBoundingClientRect();
   ctx.drawImage(canvas,r.left,r.top,r.width,r.height);
  }
  return {tick:game.currentTick(),data:image.toDataURL('image/png').split(',')[1]};
 }
 return {run,stop,view};
}
