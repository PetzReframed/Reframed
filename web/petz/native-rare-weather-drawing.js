import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';

const scenery=new Set(['snowtree','snowsmoke','snowgeesens','snowgeeseew','snowlights','bhcloud','bhplane','ssship','yardprop']);

// Soft banks at different distances drift across the floor. The horizon
// stays at the same height when widescreen adds more foreground.
function density(x,y,wind){
 const far=(y-232-38*Math.sin((x+wind)/152)-14*Math.sin((x+wind)/67))/147;
 const near=(y-414-36*Math.cos((x+wind*1.6)/121)-19*Math.sin((x+wind*1.6)/77))/56;
 return .07+.57*Math.max(0,1-y/690)+.28/(1+far*far)+.21/(1+near*near);
}

// Shade each freshly restored rectangle before foreground actors. The
// cached backdrop stays untouched, so overlapping rectangles never compound.
export function rareWeatherShader(surface,destination,mode,night,light,wind=0,bounds=null){
 const handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle);
 const bitmap=surface.bitmapPixels(handle),origin=surface.bitmapOriginForSurface(destination);
 if(info.bitsPerPixel!==24)throw Error('Outdoor weather requires a 24-bit room surface.');
 const fog=mode==='fog';
 const red=fog?(night?108:210):24+light*165;
 const green=fog?(night?133:223):39+light*170;
 const blue=fog?(night?161:229):71+light*180;
 const minX=Math.max(-origin.x,bounds?.field0??-origin.x),minY=Math.max(-origin.y,bounds?.field4??-origin.y);
 const maxX=Math.min(info.width-origin.x,bounds?.field8??info.width),maxY=Math.min(info.height-origin.y,bounds?.fieldc??info.height);
 const rowStart=y=>(info.topDown?y+origin.y:info.height-1-y-origin.y)*info.stride;
 function shade(rect,copy=null,before=null){
  // Wave interpolation uses private top-down BGR copies of the entire water strip.
  const pixels=copy??bitmap;
  const left=copy?rect.field0:Math.max(minX,rect.field0),right=copy?rect.field8:Math.min(maxX,rect.field8);
  const top=copy?rect.field4:Math.max(minY,rect.field4),bottom=copy?rect.fieldc:Math.min(maxY,rect.fieldc);
  for(let y=top;y<bottom;y++){
   let i=copy?(y-top)*(right-left)*3:rowStart(y)+(left+origin.x)*3;
   const storm=.14+.34*Math.max(0,1-y/780);
   // Interpolate fog opacity on a fixed grid so adjacent dirty rectangles
   // agree exactly without evaluating the waves for every pixel.
   for(let x=left;x<right;){
    const grid=x&~31,end=fog?Math.min(grid+32,right):right;
    const a=fog?Math.round(density(grid,y,wind)*256):Math.round(storm*256);
    const delta=fog?Math.round(density(grid+32,y,wind)*256)-a:0;
    for(;x<end;x++,i+=3){
     if(before){
      const j=((y-top)*(right-left)+x-left)*3;
      if(pixels[i]===before[j]&&pixels[i+1]===before[j+1]&&pixels[i+2]===before[j+2])continue;
     }
     const alpha=a+((delta*(x-grid)+16)>>5),keep=256-alpha;
     pixels[i]=(pixels[i]*keep+blue*alpha+128)>>8;
     pixels[i+1]=(pixels[i+1]*keep+green*alpha+128)>>8;
     pixels[i+2]=(pixels[i+2]*keep+red*alpha+128)>>8;
    }
   }
  }
 }
 // Tree tips and other scenery can be separate foreground masks. Only
 // shade pixels the sprite paints, leaving transparent holes untouched.
 shade.beforeFixture=(table,rect)=>{
  if(!scenery.has(nativeKitchenPropKind(table)))return null;
  const left=Math.max(minX,rect.field0),right=Math.min(maxX,rect.field8);
  const top=Math.max(minY,rect.field4),bottom=Math.min(maxY,rect.fieldc);
  if(left>=right||top>=bottom)return null;
  const stride=(right-left)*3,before=new Uint8Array(stride*(bottom-top));
  for(let y=top;y<bottom;y++){
   const i=rowStart(y)+(left+origin.x)*3;
   before.set(bitmap.subarray(i,i+stride),(y-top)*stride);
  }
  return ()=>shade(rect,null,before);
 };
 return shade;
}
