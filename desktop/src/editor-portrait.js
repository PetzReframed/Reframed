import {readLocalSavedPet,savedPetPortraitDib} from '../../web/petz/browser-rehoming-pet-file.js';
import {checkPose,poseFields} from './editor-pose.js';

const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
const draftId={type:'string',pattern:'^draft-[0-9]+$'};
const stageSchema={type:'string',enum:['adult','juvenile']};
const options={
 ...poseFields,
 assetId:draftId,stage:stageSchema,
 frame:integer(0,65535),animation:integer(0,65535),pitch:integer(-360,360),roll:integer(-360,360),
 eyeClosure:integer(0,100),paletteId:{type:'string'},textureId:{type:'string'},textureIndex:integer(0,255)
};
const viewSpec={
 type:'object',additionalProperties:false,
 properties:{
  ...poseFields,
  yaw:integer(-360,360),pitch:integer(-360,360),roll:integer(-360,360),
  animation:integer(0,65535),frame:integer(0,65535),stage:stageSchema,eyeClosure:integer(0,100),
  label:{type:'string',minLength:1,maxLength:48}
 }
};
const schema=(properties,required=['assetId'])=>({type:'object',properties:{...options,...properties},additionalProperties:false,required});
export const portraitTools=[
 {name:'pet_measure',description:'Render a staged pet at one game pixel per pixel. Returns the visible width and height in pixels and an unzoomed PNG cropped to the pet, excluding the translucent shadow. Defaults to the saved age, animation 0 and frame 0. Use the same pose in pet_scale with height to resize the saved body.',inputSchema:schema({yaw:integer(-360,360)})},
 {name:'pet_portrait',description:'Read the saved 108 by 80 portrait as PNG. Set regenerate to true to render a new portrait into a copy of this pet (or pass replace: true with regenerate: true to update this pet draft in place) with the chosen stage, rotation, pose and optional palette or texture.',inputSchema:schema({regenerate:{type:'boolean'},replace:{type:'boolean',description:'Update this pet draft in place when regenerate is true.'},yaw:integer(-360,360)})},
 {name:'pet_views',description:'Render multiple views of one staged pet (assetId) or compare up to six pets together (assetIds). Supply angles (1 to 6 yaw degrees, default [0, 45, 90]) or views (1 to 12 per-view specs with yaw, pitch, roll, animation, frame, stage, eyeClosure, pose and label). Set contactSheet: true to stitch all tiles onto one labeled PNG grid (defaults to true when using assetIds or more than 6 tiles). Leaves the pen and saved portrait unchanged.',inputSchema:schema({
  assetIds:{type:'array',minItems:1,maxItems:6,uniqueItems:true,items:draftId,description:'Render up to six staged pets together onto a contact sheet.'},
  angles:{type:'array',minItems:1,maxItems:6,items:integer(-360,360)},
  views:{type:'array',minItems:1,maxItems:12,items:viewSpec},
  contactSheet:{type:'boolean',description:'Stitch all views into one labeled PNG grid.'},
  columns:integer(1,6),
  cellSize:integer(64,384),
  background:{type:'string',description:'"transparent" (default) or a six-digit #RRGGBB color for contactSheet.'}
 },[])}
];

// The DIB follows both checksum spans. Store its pixels bottom-up with the
// game's exact palette-4 background key, preserving the header and trailing data.
export function portraitDraft(asset,rgba){
 if(rgba.length!==108*80*4)throw Error('Expected a 108 by 80 portrait.');
 const bytes=asset.bytes.slice(),dib=savedPetPortraitDib(bytes);
 if(!dib)throw Error('Missing saved portrait.');
 for(let y=0;y<80;y++)for(let x=0;x<108;x++){
  const src=4*(y*108+x),dst=40+3*((79-y)*108+x);
  if(rgba[src+3]<128){dib[dst]=128;dib[dst+1]=0;dib[dst+2]=0;}
  else{dib[dst]=rgba[src+2];dib[dst+1]=rgba[src+1];dib[dst+2]=rgba[src];}
 }
 readLocalSavedPet(bytes);
 return {...asset,bytes};
}

export function portraitPixels(asset){
 const dib=savedPetPortraitDib(asset.bytes);
 if(!dib)throw Error('Missing saved portrait.');
 const rgba=new Uint8ClampedArray(108*80*4);
 for(let y=0;y<80;y++)for(let x=0;x<108;x++){
  const src=40+3*((79-y)*108+x),dst=4*(y*108+x);
  rgba[dst]=dib[src+2];rgba[dst+1]=dib[src+1];rgba[dst+2]=dib[src];
  rgba[dst+3]=dib[src]===128&&!dib[src+1]&&!dib[src+2]?0:255;
 }
 return {width:108,height:80,rgba};
}

function png({width,height,rgba}){
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d'),data=ctx.createImageData(width,height);
 data.data.set(rgba);ctx.putImageData(data,0,0);
 return {type:'image',mimeType:'image/png',data:canvas.toDataURL('image/png').split(',')[1]};
}

function tileCanvas({width,height,rgba}){
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d'),data=ctx.createImageData(width,height);
 data.data.set(rgba);ctx.putImageData(data,0,0);
 return canvas;
}

function stitchContactSheet(tiles,{columns,cellSize,background}){
 const labelBar=22,gap=2,rows=Math.ceil(tiles.length/columns);
 const tileW=cellSize,tileH=cellSize+labelBar;
 const width=columns*tileW+(columns+1)*gap,height=rows*tileH+(rows+1)*gap;
 if(width>2048||height>2048)throw Error('Contact sheet exceeds 2048 pixels. Reduce cellSize, columns or view count.');
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d');
 if(background!=='transparent'){
  ctx.fillStyle=background;
  ctx.fillRect(0,0,width,height);
 }
 tiles.forEach((tile,index)=>{
  const col=index%columns,row=Math.floor(index/columns);
  const left=gap+col*(tileW+gap),top=gap+row*(tileH+gap);
  if(background!=='transparent'){
   ctx.fillStyle=background;
   ctx.fillRect(left,top,tileW,cellSize);
  }
  ctx.drawImage(tileCanvas(tile.image),left,top,tileW,cellSize);
  ctx.fillStyle='#1f2633';
  ctx.fillRect(left,top+cellSize,tileW,labelBar);
  ctx.fillStyle='#f4f6fa';
  ctx.font='12px sans-serif';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillText(tile.label,left+tileW/2,top+cellSize+labelBar/2,tileW-8);
 });
 return {width,height,rows,image:{type:'image',mimeType:'image/png',data:canvas.toDataURL('image/png').split(',')[1]}};
}

function defaultLabel(petName,spec,multiPet){
 const parts=[];
 if(multiPet)parts.push(petName);
 if(spec.label)parts.push(spec.label);
 else{
  parts.push((spec.yaw??0)+'°');
  if(spec.pitch)parts.push('p'+spec.pitch);
  if(spec.roll)parts.push('r'+spec.roll);
  if(spec.stage)parts.push(spec.stage);
  if(spec.animation)parts.push('a'+spec.animation+':'+(spec.frame??0));
  else if(spec.frame)parts.push('f'+spec.frame);
 }
 return parts.join(' · ').slice(0,56);
}

function validateViewSpec(view){
 if(!view||typeof view!=='object'||Array.isArray(view))throw Error('Each view must be an object.');
 for(const [key,value] of Object.entries(view)){
  if(!Object.hasOwn(viewSpec.properties,key))throw Error('Unexpected view option '+key+'.');
  const prop=viewSpec.properties[key];
  if(prop.type==='integer'&&(!Number.isSafeInteger(value)||value<prop.minimum||value>prop.maximum))throw Error('Out of range view option: '+key);
  if(prop.enum&&!prop.enum.includes(value))throw Error('Invalid view option: '+key);
  if(key==='label'&&(typeof value!=='string'||!value.length||value.length>48))throw Error('Use a short non-empty view label.');
 }
 checkPose(view);
}

export async function petPictures(tool,args,{get,stage,replace},pet,signal){
 const {assetId,assetIds,paletteId,textureId,angles,views,contactSheet,columns,cellSize,background='transparent',regenerate=false,replace:replaceInPlace=false,...pose}=args;
 if(pose.stage!==undefined&&!['adult','juvenile'].includes(pose.stage))throw Error('Choose adult or juvenile.');
 if(typeof regenerate!=='boolean')throw Error('Use true or false for regenerate.');
 if(typeof replaceInPlace!=='boolean')throw Error('Use true or false for replace.');
 if(tool!=='pet_views'){
  if(!assetId)throw Error('Missing assetId.');
  const asset=get(assetId,'pet');
  const palette=(paletteId??asset.paletteDraft)===undefined?null:get(paletteId??asset.paletteDraft,'palette');
  const texture=textureId===undefined?null:get(textureId,'texture');
  async function render(width,height,yaw=0){
   const result=await pet.renderPet(asset,{eyeClosure:0,...pose,width,height,yaw,palette,texture});
   signal.throwIfAborted();
   get(assetId);
   return result;
  }
  let result,images=[];
  if(tool==='pet_measure'){
   const {width,height,data:rgba,globalFrame}=await pet.measurePet(asset,{eyeClosure:0,...pose,palette,texture});
   signal.throwIfAborted();
   get(assetId);
   images=[png({width,height,rgba})];
   result={assetId,width,height,animation:pose.animation??0,frame:pose.frame??0,globalFrame};
  }else{
   if(replaceInPlace&&!regenerate)throw Error('Set regenerate to true when using replace on pet_portrait.');
   const copy=regenerate?portraitDraft(asset,(await render(108,80,pose.yaw)).rgba):asset;
   images=[png(portraitPixels(copy))];
   if(regenerate){
    if(replaceInPlace){
     if(!replace)throw Error('In-place draft replacement is unavailable.');
     result=replace(assetId,copy);
    }else result=stage(copy);
   }else result={assetId,width:108,height:80};
  }
  return {content:[{type:'text',text:JSON.stringify(result)},...images]};
 }
 if((assetId===undefined)===(assetIds===undefined))throw Error('Choose either assetId or assetIds.');
 if(angles!==undefined&&views!==undefined)throw Error('Choose either angles or views.');
 if(contactSheet!==undefined&&typeof contactSheet!=='boolean')throw Error('Use a boolean for contactSheet.');
 if(background!=='transparent'&&(typeof background!=='string'||!/^#[0-9a-fA-F]{6}$/.test(background)))
  throw Error('Expected "transparent" or a six-digit #RRGGBB background color.');
 const petIds=assetIds!==undefined?assetIds:[assetId];
 if(!Array.isArray(petIds)||!petIds.length||petIds.length>6||new Set(petIds).size!==petIds.length)
  throw Error('Choose one to six distinct staged pets.');
 const assets=petIds.map(id=>get(id,'pet'));
 let specs;
 if(views!==undefined){
  if(!Array.isArray(views)||!views.length||views.length>12)throw Error('Supply one to twelve views.');
  views.forEach(validateViewSpec);
  specs=views;
 }else{
  const list=angles??[0,45,90];
  if(!Array.isArray(list)||!list.length||list.length>6||list.some(a=>!Number.isSafeInteger(a)||a<-360||a>360))
   throw Error('Supply one to six yaw angles.');
  specs=list.map(yaw=>({yaw}));
 }
 const totalTiles=assets.length*specs.length;
 if(totalTiles>24)throw Error('Render at most 24 tiles in one pet_views call.');
 const useSheet=contactSheet??(assetIds!==undefined||totalTiles>6);
 if(!useSheet&&totalTiles>6)throw Error('Set contactSheet to true when rendering more than six views.');
 if(!useSheet&&(columns!==undefined||cellSize!==undefined||background!=='transparent'))
  throw Error('columns, cellSize and background require contactSheet: true.');
 const tileSize=cellSize??(useSheet&&totalTiles>6?192:256);
 const texture=textureId===undefined?null:get(textureId,'texture');
 const tiles=[],multiPet=assets.length>1;
 for(let petIndex=0;petIndex<assets.length;petIndex++){
  const id=petIds[petIndex],asset=assets[petIndex];
  const palette=(paletteId??asset.paletteDraft)===undefined?null:get(paletteId??asset.paletteDraft,'palette');
  const petName=asset.name.replace(/\.pet$/i,'');
  for(const spec of specs){
   const merged={eyeClosure:0,...pose,...spec,width:tileSize,height:tileSize,palette,texture};
   const image=await pet.renderPet(asset,merged);
   signal.throwIfAborted();
   get(id);
   tiles.push({
    assetId:id,name:petName,
    yaw:merged.yaw??0,pitch:merged.pitch??0,roll:merged.roll??0,
    animation:merged.animation??0,frame:merged.frame??0,
    ...(merged.stage?{stage:merged.stage}:{}),
    label:defaultLabel(petName,spec,multiPet),
    image
   });
  }
 }
 if(!useSheet){
  const images=tiles.map(tile=>png(tile.image));
  const result=views===undefined
   ?{assetId,angles:specs.map(s=>s.yaw??0)}
   :{assetId,views:tiles.map(({image,...meta})=>meta)};
  return {content:[{type:'text',text:JSON.stringify(result)},...images]};
 }
 const cols=columns??(multiPet?Math.min(6,specs.length):Math.min(4,totalTiles));
 const sheet=stitchContactSheet(tiles,{columns:cols,cellSize:tileSize,background});
 const result={
  ...(assetIds!==undefined?{assetIds}:{assetId}),
  contactSheet:true,width:sheet.width,height:sheet.height,columns:cols,rows:sheet.rows,cellSize:tileSize,
  cells:tiles.map(({image,...meta},index)=>({index,...meta}))
 };
 return {content:[{type:'text',text:JSON.stringify(result)},sheet.image]};
}
