import {checkLocalFile,localFileName} from '../../web/petz/browser-local-files-types.js';
import {readEditorPlayscene} from '../../web/petz/browser-playscene-file.js';
import {NATIVE_CASE_SKIN_CROPS} from '../../web/petz/native-case-skin-loading.js';
import {indexedBitmap} from '../../web/petz/editor/preview-model.js';
import {browserPictureKind,browserPictureRgbaBmp,browserPngToBmp} from '../../web/shared/browser-picture-png.js';
import {readPhotoDib} from '../../web/shared/browser-photo-encoding.js';
import {buildPlayscene,pictureSpec,sceneProperties} from './editor-extras-scene.js';
import {buildMusic,musicProperties} from './editor-extras-music.js';

const assetId={type:'string',pattern:'^draft-[0-9]+$'};
const uploadId=pictureSpec.properties.uploadId;
const name={type:'string',pattern:'^[A-Za-z0-9][A-Za-z0-9 _-]{0,48}$',description:'File name without extension.'};
const hex={type:'string',pattern:'^#[A-Fa-f0-9]{6}$'};
const record=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false});
const tool=(name,description,properties,required)=>({name,description,inputSchema:record(properties,required)});
const tools=[
 tool('create_wallpaper','Make a Petz 4 Playpen wallpaper from an opaque indexed texture, 128 or 256 pixels square. Export to Resource/Wallpaper.',{name,textureId:assetId},['name','textureId']),
 tool('inspect_skin','Read the default Case or a staged skin. Returns its most common RGB colors and the game frame rectangles. Use frame 0 for the sheet in pen_place.',{assetId}),
 tool('create_skin','Make an 800 by 600 Case skin. Start from the default, a skin draft or an uploaded BMP or PNG. Swap exact colors, then apply picture patches at top-left sheet coordinates.',{
  name,assetId,uploadId,
  colors:{type:'array',minItems:1,maxItems:256,items:record({from:hex,to:hex},['from','to'])},
  patches:{type:'array',minItems:1,maxItems:64,items:record({
   x:{type:'integer',minimum:0,maximum:799},y:{type:'integer',minimum:0,maximum:599},picture:pictureSpec
  },['x','y','picture'])}
 },['name']),
 tool('create_music','Make a Songz WAV from a PCM recording or up to two minutes of notes. Song names starting with Love are romance songs. Choose one input.',{
  name,uploadId,...musicProperties
 },['name']),
 tool('create_playscene','Build a custom .env room with a backdrop, surfaces, interactions, moving sprites and sounds. Coordinates are [x,y] in a 1024 by 768 room. Polygons close automatically. Picture sources are BMP, PNG or texture drafts. Use music drafts for sounds.',{
  name,...sceneProperties
 },['name','backdrop']),
 tool('inspect_playscene','Check a room draft and list object counts, sounds and pen_place frames. Frame 0 previews the backdrop.',{assetId},['assetId'])
];

// Tool clients can bypass the form, so enforce nested limits before allocating
// pictures, audio buffers or playscene records.
function check(spec,value,key){
 const fail=()=>{throw Error('Invalid '+key+'.');};
 switch(spec.type){
  case 'object':
   if(!value||typeof value!=='object'||Array.isArray(value))fail();
   for(const field of spec.required)if(!Object.hasOwn(value,field))throw Error('Missing '+key+'.'+field+'.');
   for(const [field,item] of Object.entries(value)){
    if(!Object.hasOwn(spec.properties,field))throw Error('Unknown '+key+'.'+field+'.');
    check(spec.properties[field],item,key+'.'+field);
   }
   break;
  case 'array':
   if(!Array.isArray(value)||value.length<spec.minItems||value.length>spec.maxItems)fail();
   value.forEach((item,index)=>check(spec.items,item,key+'['+index+']'));
   break;
  case 'string':
   if(typeof value!=='string'||value.length>spec.maxLength||spec.pattern&&!new RegExp(spec.pattern).test(value))fail();
   break;
  case 'integer':case 'number':
   if(!Number.isFinite(value)||spec.type==='integer'&&!Number.isInteger(value)||value<spec.minimum||value>spec.maximum)fail();
   break;
  case 'boolean':if(typeof value!=='boolean')fail();break;
  default:fail();
 }
}

function image(bytes,maxWidth=1024,maxHeight=768){
 const kind=browserPictureKind(bytes),png=kind==='png';
 if(!['png','bmp'].includes(kind)||bytes.length<(png?24:54))throw Error('Choose a BMP or PNG image.');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 const width=png?view.getUint32(16):view.getInt32(18,true),height=png?view.getUint32(20):Math.abs(view.getInt32(22,true));
 if(width<1||height<1||width>maxWidth||height>maxHeight)throw Error('Use a picture up to '+maxWidth+' by '+maxHeight+'.');
 const rgba=new Uint8ClampedArray(width*height*4);
 if(!png&&view.getUint16(28,true)===8){
  const {indices,colors}=indexedBitmap(bytes);
  const table=colors.map(color=>parseInt(color.slice(1),16));
  for(let i=0;i<indices.length;i++){
   const rgb=table[indices[i]];
   rgba[4*i]=rgb>>16;rgba[4*i+1]=(rgb>>8)&255;rgba[4*i+2]=rgb&255;rgba[4*i+3]=255;
  }
 }else{
  if(!png&&view.getUint32(10,true)!==54)throw Error('Use a standard 24-bit BMP.');
  const {rgb}=readPhotoDib((png?browserPngToBmp(bytes):bytes).subarray(14));
  for(let i=0,j=0;i<rgba.length;i+=4,j+=3){
   rgba[i]=rgb[j];rgba[i+1]=rgb[j+1];rgba[i+2]=rgb[j+2];rgba[i+3]=255;
  }
 }
 return {width,height,rgba};
}

const bitmap=({width,height,rgba})=>browserPictureRgbaBmp(width,height,rgba);
const packed=(rgba,i)=>rgba[i]<<16|rgba[i+1]<<8|rgba[i+2];
const skinFrames=NATIVE_CASE_SKIN_CROPS.map(([part,left,top,right,bottom],index)=>
 ({frame:index+1,part,left,top,width:right-left,height:bottom-top}));

function skinInfo(bytes){
 const {width,height,rgba}=image(bytes);
 // Bound the histogram even for photographic skins with many unique colors.
 const counts=new Map();
 for(let i=0;i<rgba.length;i+=4){
  const rgb=packed(rgba,i);
  if(counts.size<8192||counts.has(rgb))counts.set(rgb,(counts.get(rgb)??0)+1);
 }
 const colors=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,64)
  .map(([rgb,count])=>({color:'#'+rgb.toString(16).padStart(6,'0'),count}));
 return {width,height,colors,frames:skinFrames};
}

function makeSkin(source,{colors=[],patches=[]},picture){
 const {width,height,rgba}=image(source,800,600);
 if(width!==800||height!==600)throw Error('Use an 800 by 600 Case sheet.');
 if(colors.length){
  const map=new Map(colors.map(({from,to})=>[parseInt(from.slice(1),16),parseInt(to.slice(1),16)]));
  if(map.size!==colors.length)throw Error('Choose each source color once.');
  const found=new Set();
  for(let i=0;i<rgba.length;i+=4){
   const color=packed(rgba,i),next=map.get(color);
   if(next===undefined)continue;
   found.add(color);
   rgba[i]=next>>16;rgba[i+1]=(next>>8)&255;rgba[i+2]=next&255;
  }
  if(found.size!==map.size)throw Error('A source color is missing. Check inspect_skin first.');
 }
 for(const {x,y,picture:ref} of patches){
  const patch=picture(ref,width-x,height-y);
  for(let row=0;row<patch.height;row++){
   const start=row*patch.width*4;
   rgba.set(patch.rgba.subarray(start,start+patch.width*4),4*((row+y)*width+x));
  }
 }
 return bitmap({width,height,rgba});
}

export const isExtraKind=kind=>['skin','music','playscene','wallpaper'].includes(kind);

export function inspectExtra({kind,name,bytes}){
 if(kind==='wallpaper'){
  const {width,height,indices}=indexedBitmap(bytes);
  if(width!==height||![128,256].includes(width)||indices.includes(253))throw Error('Use an opaque indexed texture of 128 or 256 pixels square.');
  if(/^logo\.bmp$/i.test(name))throw Error('Logo is reserved by the Playpen.');
  return {width,height};
 }
 if(kind==='playscene'){
  if(localFileName(name,kind)!==name)throw Error('Invalid playscene name.');
  const {files,...scene}=readEditorPlayscene(bytes);
  const pictures=files.filter(file=>file.kind==='picture');
  if(!scene.backdrop)throw Error('This scene has no backdrop.');
  pictures.unshift(pictures.pop());
  const frames=pictures.map(({name,start,length},frame)=>({frame,name,start,length}));
  return {...scene,frames};
 }
 if(kind==='skin'||kind==='music')return checkLocalFile(kind==='skin'?'skinz':'songz',name,bytes).info;
 throw Error('Unsupported asset kind.');
}

export function renderExtra(asset,{frame=0}={}){
 const {bytes,kind}=asset;
 if(!Number.isInteger(frame)||frame<0)throw Error('Choose a picture frame.');
 if(kind==='wallpaper'){
  if(frame)throw Error('A wallpaper has one frame.');
  return {...image(bytes),frame,frames:1,source:'wallpaper'};
 }
 if(kind==='playscene'){
  const {frames}=inspectExtra(asset),file=frames[frame];
  if(!file)throw Error('Choose a picture from inspect_playscene.');
  return {...image(bytes.subarray(file.start,file.start+file.length)),frame,frames:frames.length,source:frame?'picture':'backdrop'};
 }
 if(kind!=='skin')throw Error('Use Play Sound for songs.');
 if(frame>skinFrames.length)throw Error('Choose a Case frame from inspect_skin.');
 const sheet=image(bytes),frames=skinFrames.length+1;
 if(!frame)return {...sheet,frame,frames,source:'sheet'};
 const {left,top,width,height,part}=skinFrames[frame-1];
 const rgba=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++){
  const start=((top+y)*sheet.width+left)*4;
  rgba.set(sheet.rgba.subarray(start,start+width*4),y*width*4);
 }
 return {width,height,rgba,frame,frames,source:part};
}

export function createExtraTools(context){
 function picture({uploadId,textureId},w,h){
  if(!!uploadId===!!textureId)throw Error('Choose one image upload or texture draft.');
  return image(uploadId?context.upload(uploadId):context.get(textureId,'texture').bytes,w,h);
 }
 async function call(action,args){
  const spec=tools.find(item=>item.name===action);
  if(!spec)throw Error('Unknown asset tool.');
  check(spec.inputSchema,args,action);
  const {assetId,uploadId}=args;
  const skin=async()=>assetId?context.get(assetId,'skin').bytes:context.skin();
  if(action==='inspect_skin')return skinInfo(await skin());
  if(action==='inspect_playscene')return inspectExtra(context.get(assetId,'playscene'));
  const kind=action.slice('create_'.length),name=localFileName(args.name,kind==='wallpaper'?'texture':kind);
  let bytes;
  if(kind==='wallpaper'){
   if(context.target!=='petz4')throw Error('Choose Petz 4 for Playpen wallpaper.');
   bytes=context.get(args.textureId,'texture').bytes.slice();
  }else if(kind==='skin'){
   if(uploadId&&assetId)throw Error('Use a skin draft or an uploaded sheet.');
   if(!uploadId&&!args.colors&&!args.patches)throw Error('Choose colors, picture patches or an uploaded sheet.');
   if(name.toLowerCase()==='default.bmp')throw Error('Choose a new name for your skin.');
   bytes=makeSkin(uploadId?context.upload(uploadId):await skin(),args,picture);
  }else if(kind==='music')bytes=buildMusic(args,context);
  else bytes=buildPlayscene(args,context,(ref,w,h)=>bitmap(picture(ref,w,h)));
  const asset={kind,name,bytes},info=inspectExtra(asset);
  const result=await context.stage(asset);
  return {assetId:result.assetId,kind,name,size:bytes.length,info};
 }
 return {tools,call};
}
