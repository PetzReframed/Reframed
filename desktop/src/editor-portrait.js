import {readLocalSavedPet,savedPetPortraitDib} from '../../web/petz/browser-rehoming-pet-file.js';
import {poseFields} from './editor-pose.js';

const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});

const options={
 ...poseFields,
 assetId:{type:'string',pattern:'^draft-[0-9]+$'},stage:{type:'string',enum:['adult','juvenile']},
 frame:integer(0,65535),animation:integer(0,65535),pitch:integer(-360,360),roll:integer(-360,360),
 eyeClosure:integer(0,100),paletteId:{type:'string'},textureId:{type:'string'},textureIndex:integer(0,255)
};
const schema=properties=>({type:'object',properties:{...options,...properties},additionalProperties:false,required:['assetId']});
export const portraitTools=[
 {name:'pet_measure',description:'Render a staged pet at one game pixel per pixel. Returns the visible width and height in pixels and an unzoomed PNG cropped to the pet, excluding the translucent shadow. Defaults to the saved age, animation 0 and frame 0. Use the same pose in pet_scale with height to resize the saved body.',inputSchema:schema({yaw:integer(-360,360)})},
 {name:'pet_portrait',description:'Read the saved 108 by 80 portrait as PNG. Set regenerate to true to render a new portrait into a copy of this pet with the chosen stage, rotation, pose and optional palette or texture. The original draft stays intact.',inputSchema:schema({regenerate:{type:'boolean'},yaw:integer(-360,360)})},
 {name:'pet_views',description:'Render one to six PNGs of the same pose at different yaw angles. Defaults to 0, 45 and 90 degrees. Leaves the pen and saved portrait unchanged.',inputSchema:schema({angles:{type:'array',minItems:1,maxItems:6,items:integer(-360,360)}})}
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

export async function petPictures(tool,args,{get,stage},pet,signal){
 const {assetId,paletteId,textureId,angles=[0,45,90],regenerate=false,...pose}=args;
 const asset=get(assetId,'pet');
 if(pose.stage!==undefined&&!['adult','juvenile'].includes(pose.stage))throw Error('Choose adult or juvenile.');
 if(typeof regenerate!=='boolean')throw Error('Use true or false for regenerate.');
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
 }else if(tool==='pet_portrait'){
  const copy=regenerate?portraitDraft(asset,(await render(108,80,pose.yaw)).rgba):asset;
  images=[png(portraitPixels(copy))];
  result=regenerate?stage(copy):{assetId,width:108,height:80};
 }else{
  if(!Array.isArray(angles)||!angles.length||angles.length>6)throw Error('Supply one to six yaw angles.');
  for(const yaw of angles)images.push(png(await render(256,256,yaw)));
  result={assetId,angles};
 }
 return {content:[{type:'text',text:JSON.stringify(result)},...images]};
}
