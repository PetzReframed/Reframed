import {folders} from './editor-install.js';
import {paletteFileName} from '../../web/shared/browser-palette-file.js';
import {copyTrialHexOptions} from '../../web/petz/browser-asset-trial-files.js';
import {BROWSER_PET_EDITOR_AGES} from '../../web/petz/browser-pet-editor-options.js';
import {copyPetAtAge,inspectPetAppearance,replacePetLnz} from '../../web/petz/pet-save.js';
import {changedResources} from './editor-assets.js';

export const PEN_SIZE=Object.freeze({width:640,height:400});

function trialBytes({bytes,trialStage}){
 if(!trialStage||trialStage==='saved')return bytes.slice();
 const young=trialStage==='juvenile';
 // Live blending uses the adult coat even at the youngest age. Match Rotate
 // View by giving the temporary actor the selected coat and geometry together.
 if(young){
  const {adult,juvenile}=inspectPetAppearance(bytes).appearance;
  const definition=row=>bytes.subarray(row.offset,row.offset+row.byteLength);
  bytes=replacePetLnz(bytes,[{stage:'adult',before:definition(adult),after:definition(juvenile)}]);
 }
 return copyPetAtAge(bytes,BROWSER_PET_EDITOR_AGES[young?0:1]);
}

export async function trialConfiguration(pet,toy,templates,support=[],items=[],hexOptions){
 const files=[],names=new Set(),assetOverrides=new Map(),garmentByTemplate=new Map();
 const toyFile=toy&&(toy.petz4||toy.previewOnly)?{name:toy.name,bytes:toy.bytes.slice()}:undefined;
 if(toyFile&&toy.adjectives)toyFile.adjectives={...toy.adjectives};
 for(const asset of toy&&!toy.stock&&!toyFile?[toy,...support]:support){
  if(asset.petz4)throw Error('Petz 4 templates are for export only.');
  const {kind,name,templateId,bytes}=asset;
  if(kind==='toy'){
   if(asset!==toy||assetOverrides.has(templateId))throw Error('Select one appearance per item. Pass a toy using toyId.');
   const original=await templates.template(kind,templateId);
   assetOverrides.set(templateId,changedResources(asset,original));
  }else if(kind==='clothes'){
   const original=await templates.template(kind,templateId);
   const resources=changedResources(asset,original);
   const stockFile=templateId?.split('/').pop()??'';
   if(name.toLowerCase()===stockFile.toLowerCase()){
    if(assetOverrides.has(templateId))throw Error('Select one appearance per item. Pass a toy using toyId.');
    assetOverrides.set(templateId,resources);
   }else{
    const key='clothes/'+name.toLowerCase();
    if(names.has(key))throw Error('Use distinct breeds, textures, palettes, voices or garments as trial support files.');
    names.add(key);
    files.push({folder:'clothes',name,bytes:bytes.slice(),...(asset.adjectives?{adjectives:{...asset.adjectives}}:{})});
    const list=garmentByTemplate.get(templateId.toLowerCase())??[];
    list.push('Clothes/'+name);
    garmentByTemplate.set(templateId.toLowerCase(),list);
   }
  }else{
   const folder=folders[kind],key=folder+'/'+name.toLowerCase();
   if(!['cat','dog','pig','bunny','palette','texture','sound'].includes(kind)||names.has(key))throw Error('Use distinct breeds, textures, palettes, voices or appearances as trial support files.');
   if((kind==='palette'||kind==='sound')&&files.some(file=>file.folder===folder))throw Error('Choose one palette and one voice per trial.');
   names.add(key);
   files.push({folder,name,bytes:bytes.slice(),...(asset.transparentIndex===253?{transparentIndex:253}:{})});
  }
 }
 const assetTrial={files};
 if(pet)assetTrial.pet={name:pet.name,bytes:trialBytes(pet)};
 if(toyFile)assetTrial.toyFile=toyFile;
 else if(toy)assetTrial.toy=toy.templateId;
 // A palette staged only for a garment or toy never enables pet swaps.
 const overrides=copyTrialHexOptions(hexOptions,files);
 if(Object.keys(overrides).length)assetTrial.hexOptions=overrides;
 if(items.length){
  const petColors=support.find(file=>file.kind==='palette');
  assetTrial.petPalette=petColors?paletteFileName(petColors.name):'';
  const included=new Set(support);
  function addPalette(draft){
   if(!draft)return draft;
   const {name,bytes}=draft;
   if(!included.has(draft)){
    const key='palettes/'+name.toLowerCase();
    if(names.has(key))throw Error('Choose distinct filenames for different palette drafts.');
    names.add(key);
    included.add(draft);
    files.push({folder:'palettes',name,bytes:bytes.slice()});
   }
   return paletteFileName(name);
  }
  const resolveItem=id=>{
   if(toy&&!toy.stock&&!toyFile&&id.toLowerCase()===('toyz/'+toy.name).toLowerCase())return toy.templateId;
   const custom=garmentByTemplate.get(id.toLowerCase());
   return custom?.length===1?custom[0]:id;
  };
  assetTrial.itemPalettes=items.map(({templateId,palette,addballz})=>({
   templateId:resolveItem(templateId),palette:addPalette(palette),addballz:addPalette(addballz)
  }));
 }
 return {desktopBuild:true,desktopAssetEditor:true,assetOverrides,assetTrial};
}

// Locate the subjects in the same frame we will crop. A moving toy may have
// already left the position from the last game tick. Only the small overview
// needs a readback, using alpha for transparent captures or RGB for solid ones.
function subjects(ctx,left,top,width,height,background){
 const {data}=ctx.getImageData(left,top,width,height);
 const transparent=background==='transparent',color=transparent?0:parseInt(background.slice(1),16);
 const red=color>>16,green=color>>8&255,blue=color&255;
 let x0=width,y0=height,x1=-1,y1=-1;
 for(let i=0;i<data.length;i+=4){
  if(transparent?data[i+3]===0:Math.abs(data[i]-red)<=3&&Math.abs(data[i+1]-green)<=3&&Math.abs(data[i+2]-blue)<=3)continue;
  const pixel=i/4,x=pixel%width,y=Math.floor(pixel/width);
  x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
 }
 if(x1<0)return null;
 return {x:left+(x0+x1+1)/2,y:top+(y0+y1+1)/2,width:x1-x0+1,height:y1-y0+1};
}

export function createTrial({container:canvas,application,templates,report,active,ready,getBackground}){
 const page=canvas.ownerDocument.defaultView,ctx=canvas.getContext('2d');
 canvas.width=PEN_SIZE.width;
 canvas.height=PEN_SIZE.height;
 let current;
 async function stop(){
  const trial=current;
  if(!trial)return;
  if(!trial.stopping){
   trial.abort.abort();
   clearTimeout(trial.timeout);
   if(trial.frame!==undefined)page.cancelAnimationFrame(trial.frame);
   delete canvas.dataset.trialReady;
   ready?.(false);
   ctx.clearRect(0,0,canvas.width,canvas.height);
   trial.stopping=Promise.resolve().then(()=>trial.started&&trial.game.assetTrial.stop()).finally(()=>{
    current=null;
    active(false);
   });
  }
  await trial.stopping;
 }
 function client(trial){
  const {game}=trial;
  if(application()!==game||game.snapshot()?.assetTrial!==true)throw Error('The live Playpen is no longer available.');
  const visible=canvas.ownerDocument.querySelector('[data-petz-main-window] [data-desktop-client] > canvas:not([data-name-tags])');
  const source=visible&&game.assetTrial.frameSource(visible);
  if(!source?.width||!source.height)throw Error('The Playpen frame is not ready.');
  return source;
 }
 async function run(pet,toy,signal,support,items,hexOptions,lockInput=false){
  if(current)await stop();
  signal.throwIfAborted();
  if(current)throw Error('Another trial is already starting.');
  const game=application();
  if(!game?.assetTrial)throw Error('Return to a running Petz room to start a trial.');
  const trial=current={game,stage:pet?.trialStage,abort:new AbortController()};
  const {signal:session}=trial.abort;
  function ended(message){
   if(session.aborted)return;
   report(message);
   void stop().catch(error=>report(error.message));
  }
  function draw(){
   if(session.aborted)return;
   try{client(trial);}
   catch(error){ended(error.message);return;}
   trial.frame=page.requestAnimationFrame(draw);
  }
  signal.addEventListener('abort',()=>ended('Trial cancelled.'),{once:true,signal:session});
  try{
   active(true,lockInput);
   report('Opening the Test Pen…');
   trial.timeout=setTimeout(()=>ended('Trial startup timed out.'),60000);
   const configuration=await trialConfiguration(pet,toy,templates,support,items,hexOptions);
   trial.background=configuration.assetTrial.background=getBackground();
   session.throwIfAborted();
   trial.started=true;
   await game.assetTrial.run(configuration);
   session.throwIfAborted();
   client(trial);
   canvas.dataset.trialReady='true';
   ready?.(true);
   trial.frame=page.requestAnimationFrame(draw);
   clearTimeout(trial.timeout);
   trial.timeout=setTimeout(()=>ended('Five-minute trial finished.'),300000);
   report('Watching '+(pet??toy).name+' in the Test Pen. Changes here are discarded.');
   const {hexOptions:overrides}=configuration.assetTrial;
   return {ready:true,pet:pet?.assetId,toy:toy?.assetId??toy?.templateId,...(overrides?{hexOptions:overrides}:{})};
  }catch(error){
   if(current===trial)await stop();
   throw error;
  }
 }
 async function view({zoom=1,x,y}={}){
  const trial=current;
  if(!trial||!canvas.dataset.trialReady)throw Error('Start a live trial first.');
  if(zoom===0&&(x!==undefined||y!==undefined))throw Error('Automatic zoom chooses its own center.');
  const transparent=trial.background==='transparent';
  let source,tick;
  if(transparent){
   const captured=await trial.game.assetTrial.capture();
   if(current!==trial||!canvas.dataset.trialReady)throw Error('The live Playpen is no longer available.');
   if(!captured?.width||!captured.height||!(captured.rgba instanceof Uint8ClampedArray))throw Error('The Playpen frame is not ready.');
   const frame=canvas.ownerDocument.createElement('canvas');
   frame.width=captured.width;frame.height=captured.height;
   const frameCtx=frame.getContext('2d'),image=frameCtx.createImageData(captured.width,captured.height);
   image.data.set(captured.rgba);frameCtx.putImageData(image,0,0);
   source=frame;tick=captured.tick;
  }else{
   source=client(trial);
   tick=trial.game.currentTick();
  }
  const scale=Math.min(canvas.width/source.width,canvas.height/source.height);
  const width=Math.round(source.width*scale),height=Math.round(source.height*scale);
  const left=Math.floor((canvas.width-width)/2),top=Math.floor((canvas.height-height)/2);
  function draw(factor,cx,cy){
   ctx.clearRect(0,0,canvas.width,canvas.height);
   if(!transparent){
    ctx.fillStyle=trial.background;
    ctx.fillRect(0,0,canvas.width,canvas.height);
   }
   ctx.imageSmoothingEnabled=factor===1;
   const dx=canvas.width/2+(left-cx)*factor,dy=canvas.height/2+(top-cy)*factor;
   ctx.drawImage(source,Math.round(dx),Math.round(dy),width*factor,height*factor);
  }
  const midX=canvas.width/2,midY=canvas.height/2;
  if(zoom===1)draw(1,midX,midY);
  else if(x!==undefined||y!==undefined)draw(zoom,x??midX,y??midY);
  else{
   draw(1,midX,midY);
   const box=subjects(ctx,left,top,width,height,trial.background);
   if(box){
    const fit=Math.floor(.75*Math.min(canvas.width/box.width,canvas.height/box.height));
    const factor=zoom||Math.min(32,Math.max(1,fit));
    if(factor>1)draw(factor,box.x,box.y);
   }
  }
  return {tick,data:canvas.toDataURL('image/png').split(',')[1]};
 }
 async function playSound(options={}){
  const trial=current;
  if(!trial||!canvas.dataset.trialReady)throw Error('Start a live Test Pen trial first.');
  if(typeof trial.game.assetTrial?.playSound!=='function')throw Error('Live sound playback is unavailable in this game session.');
  const result=await trial.game.assetTrial.playSound(options);
  if(current!==trial||!canvas.dataset.trialReady)throw Error('The live Playpen is no longer available.');
  return result;
 }
 return {run,stop,view,playSound,get stage(){return current?.stage;},get running(){return !!canvas.dataset.trialReady;}};
}
