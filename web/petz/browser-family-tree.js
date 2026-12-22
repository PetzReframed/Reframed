import {transparentPetPortrait} from './browser-pet-portrait.js';
import {nativePetPortraitCoverage} from './native-pet-portrait-coverage.js';

// Only the viewport is a canvas. Even the eight-generation overview needs no tree-sized bitmap.
export function familyTreeViewport(tree,width,height,scrollX,scrollY,fit){
 const sx=fit?Math.min(1,width/tree.width):1,sy=fit?Math.min(sx,height/tree.height):1;
 // Short rows in an overview leave room for the name without squeezing the portrait.
 const scale=sy<sx*.82?sx:sy;
 const origin=(size,span,scroll)=>fit||size>=span?Math.max(0,Math.round((size-span)/2)):-scroll;
 return {scale,step:sy,left:origin(width,tree.width*scale,scrollX),top:origin(height,tree.height*sy,scrollY)};
}

function label(ctx,text,y,size,bold=false,selected=false){
 ctx.font=`${bold?'bold ':''}${size}px Tahoma,"Microsoft Sans Serif",Arial,sans-serif`;
 if(ctx.measureText(text).width>156){
  while(text.length&&ctx.measureText(text+'...').width>156)text=text.slice(0,-1);
  text+='...';
 }
 if(selected){
  const half=Math.ceil(ctx.measureText(text).width/2)+5;
  ctx.fillStyle='#0a246a';ctx.fillRect(-half,y-size-1,half*2,size+5);
 }
 ctx.fillStyle=selected?'#fff':'#000';ctx.fillText(text,0,y);
}

// The horizontal arm meets the middle of the portrait. Each pair shares a vertical line.
function branch(ctx,{x,y,rise},offset){
 const middle=y+offset,fork=x+104;
 ctx.fillStyle='#404040';
 ctx.fillRect(x,middle-1,105,2);
 ctx.fillRect(fork-1,middle-rise-1,2,rise*2+2);
 for(const dy of [-rise,rise])ctx.fillRect(fork,middle+dy-1,105,2);
}
function card(ctx,node,selected,portrait,half,offset,scale){
 const {x,y,fields,sex}=node,[name,breed,date,adopter]=fields;
 const compact=half<84,owner=adopter&&!/^(?:unknown|\(null\))$/i.test(adopter)?adopter:'';
 const edge=sex?'#f09eb7':'#82caff',background=sex?'#ffe3eb':'#deeeff';
 ctx.save();ctx.translate(x,y);
 // In deep trees, the earlier generations still have room for a full portrait.
 const dense=half<32,room=dense?half*2**node.depth:half;
 if(room<18){
  const height=Math.min(12,room*2);
  ctx.fillStyle=edge;ctx.fillRect(-60,-height/2,120,height);
  ctx.restore();return;
 }
 const h=dense?Math.min(80,Math.floor(2*room-12)):compact?Math.floor(half*2-48):80;
 const w=Math.round(108*h/80);
 const top=Math.round(offset-h/2),left=Math.round(-w/2);
 ctx.fillStyle='#808080';ctx.fillRect(left-5,top-5,w+10,h+10);
 ctx.fillStyle='#d4d0c8';ctx.fillRect(left-4,top-4,w+9,h+9);
 ctx.fillStyle='#404040';ctx.fillRect(left-4,top-4,w+7,h+7);
 ctx.fillStyle=edge;ctx.fillRect(left-3,top-3,w+6,h+6);
 ctx.fillStyle=background;ctx.fillRect(left,top,w,h);
 if(node.bitmap){
  ctx.imageSmoothingEnabled=compact;
  ctx.drawImage(portrait(node.bitmap),left,top,w,h);
 }else label(ctx,name.trim().charAt(0).toUpperCase()||'?',offset+Math.min(8,h/4),Math.min(24,h),true);
 if(dense){
  if(room>=78)label(ctx,name,top+h+32,Math.min(24,Math.round(10/scale)),true,selected);
  ctx.restore();return;
 }
 const baseline=top+h+23;
 label(ctx,name,baseline,13,true,selected);
 label(ctx,breed,baseline+17,12);
 if(!compact){
  label(ctx,date,baseline+32,11);
  if(owner)label(ctx,'Adopter: '+owner,baseline+47,11);
 }
 ctx.restore();
}

export function paintBrowserFamilyTree(canvas,tree,view,readBitmap){
 const {width,height}=canvas,ctx=canvas.getContext('2d'),{left,top,scale,step}=view,ratio=step/scale;
 ctx.save();ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);
 ctx.translate(left,top);ctx.scale(scale,scale);ctx.textAlign='center';
 let scratch;
 function portrait(handle){
  const image=transparentPetPortrait(readBitmap(handle),nativePetPortraitCoverage(handle));
  if(!scratch||scratch.width!==image.width||scratch.height!==image.height)scratch=new OffscreenCanvas(image.width,image.height);
  scratch.getContext('2d').putImageData(new ImageData(image.data,image.width,image.height),0,0);
  return scratch;
 }
 const half=84*ratio,offset=half<32?0:half<84?-19:-31;
 const cards=tree.cards.map(node=>({...node,y:node.y*ratio,rise:node.rise*ratio}));
 for(const node of cards)if(node.rise)branch(ctx,node,offset);
 for(const node of cards){
  const {x,y}=node;
  if((x+90)*scale+left<0||(x-90)*scale+left>width||(y+94)*scale+top<0||(y-94)*scale+top>height)continue;
  card(ctx,node,node===cards[0],portrait,half,offset,scale);
 }
 ctx.restore();
}
