import {EDITOR_PLAYSCENE_LIMITS as limits,EDITOR_PLAYSCENE_SIGNATURE,EDITOR_PLAYSCENE_SOUND_FOLDER} from '../../web/petz/browser-playscene-file.js';

const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
const array=(items,minItems=0,maxItems=limits.objects)=>({type:'array',items,minItems,maxItems});
const record=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false});
const flag={type:'boolean'},percent=integer(0,100);
const point=array(integer(0,1024),2,2),polygon=array(point,3,limits.points-1);
const rect={...array(integer(0,1024),4,4),description:'[left, top, right, bottom] in the 1024 by 768 scene.'};
const songs={...array({type:'string',pattern:'^draft-[0-9]+$'}),description:'IDs of staged music drafts.'};
const surface={footprint:integer(0,4),hole:integer(0,3),rollable:flag,growable:flag,bounciness:percent,sounds:songs};
const wall={hangable:flag,gazeable:flag};
export const pictureSpec={
 ...record({uploadId:{type:'string',pattern:'^upload-[0-9]+$'},textureId:{type:'string',pattern:'^draft-[0-9]+$'}}),
 description:'Supply one uploaded PNG or BMP, or one staged texture ID. PNG alpha composites on white.'
};
const animation={frames:array(pictureSpec,1,limits.frames),rate:percent,
 colorKey:{...integer(-2,255),description:'-1 for opaque, -2 for the top-left pixel or 0 to 255 for a palette color.'}};

export const sceneProperties={
 author:{type:'string',maxLength:128},description:{type:'string',maxLength:4096},
 backdrop:pictureSpec,icon:{...pictureSpec,description:'A menu picture no larger than 32 by 32.'},
 mode:{...integer(0,8),description:'0 stretch, 1 tile, 2 center, 3 bottom, 4 top, 5 to 8 corners.'},
 horizon:{...array(point,2,limits.points),description:'[x,y] points from x=0 to x=1024 left to right. Default y=256.'},
 floor:record(surface),...wall,ledges:array(rect),mouseholes:array(rect),
 below:array(record({points:polygon,...surface},['points'])),above:array(record({points:polygon,...wall},['points'])),
 interactions:array(record({points:polygon,sounds:songs,...animation,rect,
  show:{...integer(0,2),description:'0 toggle on click, 1 while clicked, 2 play once. Supply rect with frames.'}},['points'])),
 paths:array(record({points:array(point,2,limits.points),speed:percent,pause:percent,
  direction:integer(0,3),reverse:flag,...animation},['points','frames'])),
 ambience:array(record({sounds:songs,rate:percent},['sounds']),0,4)
};

// The Playscene Editor saves its outlines, copies of the named bitmaps and one
// copy of each WAV (native-editor-save.js). Generate the virtual file names
// here so reopening the room never relies on paths from another computer.
export function buildPlayscene(scene,{get},picture){
 const id=crypto.getRandomValues(new Uint32Array(1))[0]||1,base=id.toString(16);
 const parts=[];
 let size=0,serial=0;
 function put(bytes){
  if(size+bytes.length>limits.fileBytes)throw Error('The playscene exceeds 32 MiB.');
  size+=bytes.length;parts.push(bytes);
 }
 const byte=value=>put(Uint8Array.of(Number(value)));
 const int=n=>put(Uint8Array.of(n,n>>8,n>>16,n>>24));
 const text=value=>{
  if(/[^\t\r\n\x20-\x7e\xa0-\xff]/.test(value))throw Error('Use printable Latin-1 text in a playscene.');
  int(value.length);put(Uint8Array.from(value,c=>c.charCodeAt(0)));
 };
 const memory=bytes=>{int(0x15aa7);int(bytes.length);put(bytes);};
 const list=(items=[],write)=>{int(items.length);items.forEach(write);};
 const imagePath=()=>'C:\\Uploads\\'+base+'-'+(++serial)+'.bmp';
 const tracks=new Map();
 function sounds(ids){
  list(ids,assetId=>{
   if(!tracks.has(assetId)){
    const {bytes}=get(assetId,'music');
    if(bytes.length>limits.soundBytes)throw Error('Each sound in a scene must fit in 16 MiB.');
    tracks.set(assetId,{name:base+'-'+tracks.size+'.wav',bytes});
   }
   text(tracks.get(assetId).name);
  });
 }
 function floor({footprint=0,hole=0,rollable=false,growable=false,bounciness=50,sounds:ids}={}){
  int(footprint);int(hole);byte(rollable);byte(growable);int(bounciness);sounds(ids);
 }
 function wall({hangable=false,gazeable=false}){byte(hangable);byte(gazeable);}
 function outline(points,close=false){
  const polygon=close&&(points[0][0]!==points.at(-1)[0]||points[0][1]!==points.at(-1)[1]);
  int(points.length+Number(polygon));
  for(const [x,y] of polygon?[...points,points[0]]:points){
   if(y>768)throw Error('Scene points must fit in 1024 by 768.');
   int(x);int(y);
  }
  byte(0);
 }
 function box([l,t,r,b],sprite=false){
  if(l>=r||t>=b||b>768)throw Error('Choose a nonempty rectangle inside the scene.');
  if(sprite){int(l);int(t);int(r);int(b);}
  else outline([[l,t],[r,t],[r,b],[l,b]],true);
 }
 function frames(items,settings){
  list(items,()=>text(imagePath()));
  if(settings)settings();
  list(items,item=>memory(picture(item)));
 }
 const horizon=scene.horizon??[[0,256],[1024,256]];
 if(horizon[0][0]!==0||horizon.at(-1)[0]!==1024||horizon.some(([x],i)=>i&&x<horizon[i-1][0]))
  throw Error('The horizon must run from left to right across the scene.');
 int(0x05000000);text(EDITOR_PLAYSCENE_SIGNATURE);byte(0);text('');text(scene.author??'');
 byte(!!scene.icon);
 if(scene.icon)memory(picture(scene.icon,32,32).subarray(14)); // The icon is a packed DIB.
 text(scene.description??'');text(scene.name);int(id);byte(1);
 text(scene.icon?imagePath():'');text(imagePath());
 floor(scene.floor);wall(scene);int(scene.mode??0);outline(horizon);
 list(scene.ledges,rect=>box(rect));list(scene.mouseholes,rect=>box(rect));
 list(scene.below,item=>{floor(item);outline(item.points,true);});
 list(scene.above,item=>{wall(item);outline(item.points,true);});
 list(scene.interactions,item=>{
  if(Boolean(item.frames)!==Boolean(item.rect))throw Error('An interaction with pictures needs a rectangle and frames.');
  if(!item.frames&&!item.sounds?.length)throw Error('An interaction needs sounds or pictures.');
  outline(item.points,true);int(item.colorKey??-1);sounds(item.sounds);int(item.show??0);byte(!!item.frames);
  if(item.frames){box(item.rect,true);int(item.rate??50);frames(item.frames);}
 });
 list(scene.paths,item=>{
  outline(item.points);int(item.speed??50);int(item.pause??0);int(item.direction??0);
  frames(item.frames,()=>{int(item.rate??50);byte(item.reverse??false);int(item.colorKey??-1);});
 });
 for(let i=0;i<4;i++)sounds(scene.ambience?.[i]?.sounds);
 for(let i=0;i<4;i++)int(scene.ambience?.[i]?.rate??50);
 byte(1);memory(picture(scene.backdrop));
 for(const {name,bytes} of tracks.values()){text('more');text(EDITOR_PLAYSCENE_SOUND_FOLDER+name);memory(bytes);}
 text('done');
 const file=new Uint8Array(size);
 let at=0;
 for(const part of parts){file.set(part,at);at+=part.length;}
 return file;
}
